// Keyboard handling. Port of aph-browser/aph's branding/src/palette/70-keys-init.js
// (MPL-2.0); see README.md.
//
// Two handlers: one on the input while the palette is open (navigation and
// commit), one on the window (the Ctrl+K toggle and Ctrl+L omnibox).
//
// Changes from the original: the mode cycle reads MODE_CHIPS instead of two
// parallel arrays that had to stay in sync by hand, and the dead
// window-level fallback branch is gone (the input owns focus whenever the
// palette is open, so it always sees these keys first).
import { MODE_CHIPS, parseMode } from "./modes";
import type { Palette } from "./control";

const EDITABLE_TAGS = new Set(["input", "textarea", "select"]);

// Keyboard focus sitting in editable text that is not our own input.
function isEditableFocused(doc: Document, ownInput: Element): boolean {
  const active = doc.activeElement;
  if (!active || active === ownInput) return false;
  if (EDITABLE_TAGS.has((active.localName ?? "").toLowerCase())) return true;
  if ((active as HTMLElement).isContentEditable) return true;
  return !!active.closest?.("[contenteditable]");
}

// Firefox's stock Ctrl+K focuses the search field, which is exactly the
// binding this palette takes over. Treating those fields as blockers would
// surrender Ctrl+K on every new tab, because a new tab focuses the urlbar.
const isSearchFieldFocused = (doc: Document): boolean =>
  !!doc.activeElement?.closest?.("#urlbar, #searchbar");

function cycleMode(palette: Palette, direction: 1 | -1): void {
  const { mode } = parseMode(palette.dom.input.value);
  const index = Math.max(
    0,
    MODE_CHIPS.findIndex((chip) => chip.mode === mode),
  );
  const next = (index + direction + MODE_CHIPS.length) % MODE_CHIPS.length;
  palette.setMode(MODE_CHIPS[next]!.prefix);
}

// Esc with a mode prefix and a query clears back to the prefix; a second Esc
// closes. Returns true when it handled the key.
function escapeClearsToPrefix(palette: Palette): boolean {
  const value = palette.dom.input.value;
  if (value.length > 1 && /^[>@#?]/.test(value)) {
    palette.setQuery(value[0]!);
    return true;
  }
  const colon = /^([a-zA-Z]\s*:)\s*\S/.exec(value.trim());
  if (colon) {
    palette.setQuery(`${colon[1]} `);
    return true;
  }
  return false;
}

// Keys handled while the palette has focus.
export function handlePaletteKey(palette: Palette, e: KeyboardEvent): void {
  const mod = e.ctrlKey || e.metaKey;
  const plain = !e.altKey && !e.shiftKey;
  const key = e.key.toLowerCase();
  const take = () => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Ctrl+N/J and Ctrl+P move the selection. Ctrl+K stays the toggle.
  if (mod && plain && (key === "n" || key === "j")) {
    take();
    palette.moveSelection(1);
    return;
  }
  if (mod && plain && key === "p") {
    take();
    palette.moveSelection(-1);
    return;
  }
  // Ctrl+W closes the highlighted tab and leaves the palette open.
  if (mod && plain && key === "w" && !palette.inPrompt()) {
    if (palette.selectedItem()?.tabRef) {
      take();
      palette.closeSelectedTab();
    }
    return;
  }
  if (e.altKey && !mod && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    if (palette.inPrompt()) return;
    take();
    cycleMode(palette, e.key === "ArrowRight" ? 1 : -1);
    return;
  }
  // Alt/Ctrl + 1-9 runs the Nth visible row.
  if ((e.altKey || mod) && /^[1-9]$/.test(e.key) && !palette.inPrompt()) {
    take();
    palette.selectIndex(Number(e.key) - 1);
    palette.choose(e.shiftKey);
    return;
  }

  switch (e.key) {
    case "ArrowDown":
      take();
      palette.moveSelection(e.ctrlKey ? 10 : 1);
      return;
    case "ArrowUp":
      take();
      // Terminal-style recall: empty input plus Up restores the last query.
      if (!palette.recallLastQuery()) palette.moveSelection(e.ctrlKey ? -10 : -1);
      return;
    case "PageDown":
      take();
      palette.moveSelection(10);
      return;
    case "PageUp":
      take();
      palette.moveSelection(-10);
      return;
    case "Home":
      take();
      palette.selectIndex(0);
      return;
    case "End":
      take();
      palette.selectIndex(Number.MAX_SAFE_INTEGER);
      return;
    case "Tab":
      if (palette.inPrompt()) return;
      take();
      palette.autocomplete();
      return;
    case "Enter":
      take();
      palette.choose(e.altKey || e.shiftKey);
      return;
    case "Escape":
      take();
      if (!palette.inPrompt() && escapeClearsToPrefix(palette)) return;
      palette.close();
      return;
    default:
  }
}

// Window-level: the shortcuts that open the palette.
export function handleWindowKey(palette: Palette, doc: Document, e: KeyboardEvent): void {
  if (e.repeat) return;
  const mod = e.ctrlKey || e.metaKey;
  if (!mod || e.altKey || e.shiftKey) return;

  if (e.code === "KeyL") {
    e.preventDefault();
    e.stopPropagation();
    palette.openEditURL();
    return;
  }
  if (e.code !== "KeyK") return;
  // Never steal keystrokes from editable text, except the browser's own
  // search fields, which is where the binding being taken over lives.
  if (!palette.isOpen() && isEditableFocused(doc, palette.dom.input) && !isSearchFieldFocused(doc)) {
    return;
  }
  e.preventDefault();
  e.stopPropagation();
  palette.toggle();
}
