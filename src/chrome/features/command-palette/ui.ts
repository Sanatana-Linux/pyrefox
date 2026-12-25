// Overlay construction and painting. Port of aph-browser/aph's
// branding/src/palette/50-ui.js (MPL-2.0); see README.md.
//
// Rows, section headers and the empty state are pooled: they are created once
// and reconfigured in place on each paint, so a keystroke never tears down and
// rebuilds a hundred elements.
//
// Changes from the original: no innerHTML anywhere (chrome document), the row
// element keeps its parts in a WeakMap instead of a `_aph` expando, and the
// per-row listeners read an index held on the pooled row rather than closing
// over a stale item.
import { MODE_CHIPS, type Mode } from "./modes";
import { displayURL } from "./nav";
import type { PaletteItem } from "./types";

export const IDS = {
  overlay: "pyrefox-palette-overlay",
  box: "pyrefox-palette",
  input: "pyrefox-palette-input",
  chips: "pyrefox-palette-chips",
  list: "pyrefox-palette-list",
  footer: "pyrefox-palette-footer",
} as const;

interface RowParts {
  image: HTMLImageElement;
  glyph: HTMLElement;
  title: HTMLElement;
  hint: HTMLElement;
  sub: HTMLElement;
  key: HTMLElement;
  index: number;
}

export interface PaletteDom {
  overlay: HTMLElement;
  input: HTMLInputElement;
  chips: HTMLElement;
  list: HTMLElement;
  footer: HTMLElement;
}

export interface PaintState {
  items: readonly PaletteItem[];
  selected: number;
  mode: Mode;
  // Hide the chip bar while a prompt owns the input.
  chipsHidden: boolean;
  emptyText: string;
  footerText: string;
}

export interface PaletteCallbacks {
  onInput(value: string): void;
  onKeyDown(event: KeyboardEvent): void;
  onDismiss(): void;
  onPickMode(prefix: string): void;
  onActivate(index: number): void;
  onHover(index: number): void;
}

const HTML = "http://www.w3.org/1999/xhtml";

export function buildPalette(doc: Document, cb: PaletteCallbacks): PaletteDom {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string) => {
    const node = doc.createElementNS(HTML, tag) as HTMLElementTagNameMap[K];
    if (className) node.className = className;
    return node;
  };

  const overlay = el("div");
  overlay.id = IDS.overlay;
  overlay.hidden = true;

  const box = el("div");
  box.id = IDS.box;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Command palette");

  const input = el("input");
  input.id = IDS.input;
  input.setAttribute("autocomplete", "off");
  input.setAttribute("spellcheck", "false");
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", IDS.list);
  input.setAttribute("aria-autocomplete", "list");
  input.addEventListener("input", () => cb.onInput(input.value));
  input.addEventListener("keydown", cb.onKeyDown, true);

  const chips = el("div");
  chips.id = IDS.chips;
  for (const chip of MODE_CHIPS) {
    const button = el("button", "pyrefox-palette-chip");
    button.type = "button";
    button.dataset.mode = chip.mode;
    button.textContent = chip.label;
    // mousedown, not click: a click would land after the input lost focus.
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      cb.onPickMode(chip.prefix);
    });
    chips.appendChild(button);
  }

  const list = el("div");
  list.id = IDS.list;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Results");

  const footer = el("div");
  footer.id = IDS.footer;

  box.append(input, chips, list, footer);
  overlay.appendChild(box);
  overlay.addEventListener("mousedown", (event) => {
    if (event.target === overlay) cb.onDismiss();
  });
  (doc.body ?? doc.documentElement).appendChild(overlay);

  return { overlay, input, chips, list, footer };
}

// Letter avatar for tabs with no favicon: first alphanumeric character of the
// title, tinted by a stable hash of the URL so each site stays recognisable.
function avatarLetter(item: PaletteItem): string {
  const match = /[a-zA-Z0-9]/.exec(item.title ?? "");
  if (match) return match[0].toUpperCase();
  const host = /:\/\/([^/:?#.]+)/.exec(item.sub ?? "");
  return host ? host[1]![0]!.toUpperCase() : "";
}

function avatarHue(item: PaletteItem): number {
  const seed = item.sub || item.title || "";
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 360;
  return hash;
}

// Highlight the matched characters. Clearing first matters: pooled rows are
// reconfigured in place, so leftover marks would concatenate into garbage.
function paintText(doc: Document, el: HTMLElement, text: string, marks?: Set<number>): void {
  if (!marks?.size) {
    el.textContent = text;
    return;
  }
  el.textContent = "";
  let buffer = "";
  let marked: boolean | null = null;
  const flush = () => {
    if (!buffer) return;
    if (marked) {
      const mark = doc.createElementNS(HTML, "span");
      mark.className = "pyrefox-palette-mark";
      mark.textContent = buffer;
      el.appendChild(mark);
    } else {
      el.appendChild(doc.createTextNode(buffer));
    }
    buffer = "";
  };
  for (let i = 0; i < text.length; i++) {
    const hit = marks.has(i);
    if (marked === null) marked = hit;
    else if (hit !== marked) {
      flush();
      marked = hit;
    }
    buffer += text[i];
  }
  flush();
}

// Painter: owns the element pools for one window's palette.
export function createPainter(doc: Document, dom: PaletteDom, cb: PaletteCallbacks) {
  const parts = new WeakMap<HTMLElement, RowParts>();
  const rows: HTMLElement[] = [];
  const headers: HTMLElement[] = [];
  let empty: HTMLElement | null = null;

  const make = (tag: "div" | "span" | "img", className: string) => {
    const node = doc.createElementNS(HTML, tag) as HTMLElement;
    node.className = className;
    return node;
  };

  function makeRow(): HTMLElement {
    const row = make("div", "pyrefox-palette-item");
    row.setAttribute("role", "option");
    const image = make("img", "pyrefox-palette-icon-img") as HTMLImageElement;
    image.alt = "";
    image.draggable = false;
    const glyph = make("span", "pyrefox-palette-icon");
    const body = make("div", "pyrefox-palette-body");
    const title = make("span", "pyrefox-palette-title");
    const hint = make("span", "pyrefox-palette-hint");
    const sub = make("div", "pyrefox-palette-sub");
    const key = make("span", "pyrefox-palette-key");
    body.append(title, hint, sub);
    row.append(image, glyph, body, key);
    parts.set(row, { image, glyph, title, hint, sub, key, index: -1 });

    row.addEventListener("mousedown", (event) => {
      event.preventDefault();
      cb.onActivate(parts.get(row)!.index);
    });
    row.addEventListener("mousemove", () => cb.onHover(parts.get(row)!.index));
    return row;
  }

  function configureIcon(item: PaletteItem, p: RowParts): void {
    if (item.image) {
      p.image.src = item.image;
      p.image.hidden = false;
      p.glyph.hidden = true;
      return;
    }
    p.image.hidden = true;
    const letter = item.kind === "tab" ? avatarLetter(item) : "";
    const glyph = letter || item.icon || "";
    p.glyph.hidden = !glyph;
    p.glyph.textContent = glyph;
    p.glyph.className = `pyrefox-palette-icon${letter ? " pyrefox-palette-avatar" : ""}`;
    p.glyph.style.background = letter ? `hsl(${avatarHue(item)} 45% 35% / 0.55)` : "";
  }

  function configureRow(row: HTMLElement, item: PaletteItem, i: number, state: PaintState): void {
    const p = parts.get(row)!;
    p.index = i;
    const selected = i === state.selected;
    row.id = `pyrefox-palette-row-${i}`;
    row.className = `pyrefox-palette-item${selected ? " selected" : ""}`;
    row.setAttribute("aria-selected", String(selected));

    configureIcon(item, p);
    paintText(doc, p.title, item.title, item.hl?.t);

    p.hint.hidden = !item.hint;
    p.hint.className = `pyrefox-palette-hint${item.wsId ? " pyrefox-palette-ws-badge" : ""}`;
    if (item.wsId) p.hint.dataset.ws = item.wsId;
    else delete p.hint.dataset.ws;
    if (item.hint) paintText(doc, p.hint, item.hint, item.hl?.h);
    else p.hint.textContent = "";

    p.sub.hidden = !item.sub;
    if (item.sub) {
      // Bare URLs render tidied, but only when no highlight is active: marks
      // are computed on the raw text and must stay aligned with it.
      const marks = item.hl?.s;
      const bare = /^https?:\/\/\S+$/i.test(item.sub.trim());
      if (!marks?.size && bare) paintText(doc, p.sub, displayURL(item.sub));
      else paintText(doc, p.sub, item.sub, marks);
    } else {
      p.sub.textContent = "";
    }

    // Alt+1..9 quick-pick badge on the first nine rows.
    const quickPick = i < 9 && state.items.length > 1;
    p.key.hidden = !quickPick;
    p.key.textContent = quickPick ? `\u2325${i + 1}` : "";
  }

  return function paint(state: PaintState): void {
    dom.list.textContent = "";

    dom.chips.hidden = state.chipsHidden;
    for (const chip of Array.from(dom.chips.children)) {
      const active = (chip as HTMLElement).dataset.mode === state.mode;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", String(active));
    }

    if (!state.items.length) {
      empty ??= make("div", "pyrefox-palette-empty");
      empty.textContent = state.emptyText;
      dom.list.appendChild(empty);
    } else {
      while (rows.length < state.items.length) rows.push(makeRow());
      const fragment = doc.createDocumentFragment();
      let lastSection: string | null = null;
      let headerIndex = 0;
      let selectedRow: HTMLElement | null = null;

      // An indexed loop, not forEach: assigning selectedRow inside a callback
      // puts it outside the control flow TypeScript tracks, so the later
      // optional-chained call narrows to never.
      for (let i = 0; i < state.items.length; i++) {
        const item = state.items[i]!;
        const section = item.section ?? "";
        if (section && section !== lastSection) {
          lastSection = section;
          if (headers.length <= headerIndex) headers.push(make("div", "pyrefox-palette-section"));
          const header = headers[headerIndex++]!;
          header.textContent = section;
          fragment.appendChild(header);
        }
        const row = rows[i]!;
        configureRow(row, item, i, state);
        fragment.appendChild(row);
        if (i === state.selected) selectedRow = row;
      }

      dom.list.appendChild(fragment);
      // Instant by design: smooth scrolling here fights the keyboard.
      selectedRow?.scrollIntoView({ block: "nearest", behavior: "auto" });
    }

    dom.input.setAttribute("aria-activedescendant", `pyrefox-palette-row-${state.selected}`);
    dom.footer.textContent = state.footerText;
  };
}
