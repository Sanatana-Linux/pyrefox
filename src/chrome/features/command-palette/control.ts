// Palette state: open, close, render, choose. Port of aph-browser/aph's
// branding/src/palette/60-control.js (MPL-2.0); see README.md.
//
// Changes from the original: the drill-down view stack and the icon-pick mode
// are gone (five workspaces fit in one flat list, so nothing needs a nested
// view), and the rename prompt is one optional spec instead of a third mode
// with its own branch in every function.
import { recordUse } from "./frecency";
import { createItemSource, type ItemSource } from "./items";
import {
  PLACEHOLDER,
  emptyMessage,
  footerHintFor,
  parseMode,
  placeholderFor,
  type Mode,
} from "./modes";
import { searchEngineName } from "./nav";
import { closeRowTab } from "./tabs";
import { buildPalette, createPainter, type PaletteCallbacks, type PaletteDom } from "./ui";
import type { PaletteItem } from "./types";
import type { PromptSpec } from "./workspace-rows";

interface UrlWindow extends Window {
  gBrowser?: { selectedBrowser?: { currentURI?: MozURI | null } | null } | null;
}

function isPrivateWindow(win: Window): boolean {
  try {
    const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
      "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
    ) as { PrivateBrowsingUtils: { isWindowPrivate(w: Window): boolean } };
    return PrivateBrowsingUtils.isWindowPrivate(win);
  } catch {
    return false;
  }
}

export interface Palette {
  readonly dom: PaletteDom;
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  openMode(prefix: string): void;
  openEditURL(): void;
  startPrompt(spec: PromptSpec): void;
  inPrompt(): boolean;
  setQuery(value: string): void;
  setMode(prefix: string): void;
  render(): void;
  moveSelection(delta: number): void;
  selectIndex(index: number): void;
  selectedItem(): PaletteItem | null;
  autocomplete(): void;
  recallLastQuery(): boolean;
  closeSelectedTab(): boolean;
  choose(useTemp?: boolean): void;
  destroy(): void;
}

export function createPalette(win: Window, onKeyDown: (e: KeyboardEvent) => void): Palette {
  const doc = win.document;

  let items: PaletteItem[] = [];
  let selected = 0;
  // Rename prompt: the input becomes a text field and Enter commits.
  let prompt: PromptSpec | null = null;
  // Ctrl+L: Enter navigates the current tab instead of opening a new one.
  let editCurrentTab = false;
  // Who had focus before the palette took it (a page input, an editor, a video
  // player). Restored on close so Esc never dumps focus on <body>.
  let returnFocusTo: Element | null = null;
  // Last query committed with Enter; empty + ArrowUp brings it back.
  let lastCommittedQuery = "";

  let notifyPlaces: (() => void) | null = null;
  const source: ItemSource = createItemSource({
    win,
    isPrivate: isPrivateWindow(win),
    prompt: (spec) => palette.startPrompt(spec),
    setQuery: (value) => palette.setQuery(value),
    isEditingCurrentTab: () => editCurrentTab,
    onUpdate: () => notifyPlaces?.(),
  });

  const callbacks: PaletteCallbacks = {
    onInput: () => palette.render(),
    onKeyDown,
    onDismiss: () => palette.close(),
    onPickMode: (prefix) => palette.setMode(prefix),
    onActivate: (index) => {
      if (index < 0) return;
      selected = index;
      palette.choose();
    },
    onHover: (index) => {
      if (index < 0 || index === selected) return;
      selected = index;
      paint();
    },
  };

  const dom = buildPalette(doc, callbacks);
  const painter = createPainter(doc, dom, callbacks);

  function focusInput(select = false): void {
    // Deferred: the overlay is still display:none when open() returns, and
    // focus() on a hidden element is a no-op.
    win.setTimeout(() => {
      dom.input.focus();
      if (select) dom.input.select();
    }, 0);
  }

  function footerText(mode: Mode): string {
    if (prompt) return "Enter saves \u00B7 Esc cancels";
    const current = items[selected];
    if (current?.kind === "tab" && current.tabRef) {
      return "Enter switch \u00B7 Ctrl+W close \u00B7 Alt+\u2190/\u2192 mode";
    }
    if (current && ["go", "search", "bookmark", "history"].includes(current.kind ?? "")) {
      return "Enter open \u00B7 Alt+Enter temp container";
    }
    return footerHintFor(mode, items.length);
  }

  function paint(): void {
    const { mode, q } = parseMode(dom.input.value);
    painter({
      items,
      selected,
      mode,
      chipsHidden: !!prompt,
      emptyText: emptyMessage(mode, q, searchEngineName(win)),
      footerText: footerText(mode),
    });
  }

  const palette: Palette = {
    dom,

    isOpen: () => !dom.overlay.hidden,

    inPrompt: () => !!prompt,

    render() {
      items = prompt
        ? [
            {
              title: prompt.title,
              sub: "Empty clears back to the default name",
              hint: "Enter saves \u00B7 Esc cancels",
              hl: { t: new Set(), s: new Set(), h: new Set() },
              run: () => {},
            },
          ]
        : source.rowsFor(dom.input.value);
      selected = 0;
      paint();
    },

    open() {
      // Already open: never wipe the typed query (redundant open() calls
      // arrive from the sidebar pill and the shortcut at once).
      if (palette.isOpen()) {
        focusInput();
        return;
      }
      const active = doc.activeElement;
      returnFocusTo = active && active !== dom.input && !dom.overlay.contains(active) ? active : null;
      prompt = null;
      editCurrentTab = false;
      source.invalidate();
      dom.overlay.hidden = false;
      dom.input.value = "";
      dom.input.placeholder = PLACEHOLDER;
      palette.render();
      focusInput();
    },

    close() {
      prompt = null;
      editCurrentTab = false;
      source.invalidate();
      if (dom.overlay.hidden) return;
      // Restored before any row runs, so a tab switch afterwards takes focus
      // naturally instead of having it yanked back to the old tab.
      const target = returnFocusTo as (Element & { focus?(): void }) | null;
      returnFocusTo = null;
      if (target?.isConnected) target.focus?.();
      dom.overlay.hidden = true;
    },

    toggle() {
      if (palette.isOpen()) palette.close();
      else palette.open();
    },

    setQuery(value) {
      dom.input.value = value;
      palette.render();
      dom.input.focus();
    },

    // Swap the mode prefix while keeping whatever has been typed.
    setMode(prefix) {
      const { q } = parseMode(dom.input.value);
      palette.setQuery(prefix ? (prefix.endsWith(":") ? `${prefix} ${q}` : `${prefix}${q}`) : q);
    },

    openMode(prefix) {
      palette.open();
      palette.setMode(prefix);
    },

    // Ctrl+L: the palette as an omnibox, pre-filled with the current URL.
    openEditURL() {
      const spec = (win as UrlWindow).gBrowser?.selectedBrowser?.currentURI?.spec ?? "";
      const url = spec === "about:newtab" || spec === "about:blank" ? "" : spec;
      palette.open();
      editCurrentTab = true;
      dom.input.value = url;
      palette.render();
      focusInput(!!url);
    },

    startPrompt(spec) {
      if (dom.overlay.hidden) {
        const active = doc.activeElement;
        returnFocusTo = active && active !== dom.input ? active : null;
        dom.overlay.hidden = false;
      }
      prompt = spec;
      dom.input.placeholder = spec.title;
      dom.input.value = spec.initial;
      palette.render();
      focusInput(true);
    },

    moveSelection(delta) {
      if (!items.length) return;
      selected = (selected + delta + items.length) % items.length;
      paint();
    },

    selectIndex(index) {
      if (index < 0 || index >= items.length) return;
      selected = index;
      paint();
    },

    selectedItem: () => items[selected] ?? null,

    // Tab: fill the highlighted row's title into the input.
    autocomplete() {
      const item = items[selected];
      if (item) palette.setQuery(item.title);
    },

    recallLastQuery() {
      if (dom.input.value.trim() || !lastCommittedQuery) return false;
      palette.setQuery(lastCommittedQuery);
      return true;
    },

    closeSelectedTab() {
      const item = items[selected];
      if (!item || !closeRowTab(win, item)) return false;
      source.invalidate();
      palette.render();
      return true;
    },

    // Alt+Enter (or Shift+Enter) forces a disposable container when the row
    // supports one. In prompt mode Enter commits the input instead.
    choose(useTemp = false) {
      if (prompt) {
        const { commit } = prompt;
        const value = dom.input.value;
        prompt = null;
        palette.close();
        commit(value);
        return;
      }

      const item = items[selected];
      if (!item) {
        palette.close();
        return;
      }

      const typed = dom.input.value.trim();
      if (typed) lastCommittedQuery = typed;
      recordUse(item);
      if (!item.keepOpen) palette.close();

      try {
        if (useTemp && item.runInTemp) item.runInTemp();
        else item.run();
      } catch (e) {
        console.error("[pyrefox] commandPalette: row failed:", e);
      }

      // keepOpen rows mutate live state (pin, mute, rename), so the cached
      // pools are stale the moment they run.
      if (item.keepOpen) {
        source.invalidate();
        palette.render();
      }
    },

    destroy() {
      dom.overlay.remove();
    },
  };

  notifyPlaces = () => {
    if (palette.isOpen() && !prompt) palette.render();
  };
  return palette;
}
