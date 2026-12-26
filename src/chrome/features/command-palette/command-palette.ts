// Command palette: Ctrl+K opens a filterable overlay over commands, open tabs,
// workspaces, bookmarks and history, with a URL/search fallback so Enter always
// does something. Ctrl+L focuses the URL bar (stock binding, untouched);
// Ctrl+Alt+L opens the palette pre-filled with the current URL.
//
// Port of aph-browser/aph's branding/src/palette/ (MPL-2.0); see README.md for
// what was kept, dropped and changed.
//
// Module layout: fuzzy (matching), modes (prefixes and copy), frecency
// (ranking memory), nav (URL and search), places (bookmarks and history),
// tabs / commands / workspace-rows (row producers), items (aggregation),
// ranker (scoring and grouping), ui (DOM), control (state), keys (input).
import type { Feature } from "../../feature";
import { createPalette, type Palette } from "./control";
import { PALETTE_CSS } from "./css";
import { handlePaletteKey } from "./keys";

const PREF = "pyrefox.commandPalette.enabled";

export interface PaletteApi {
  open(): void;
  toggle(): void;
  openMode(prefix: string): void;
  openEditURL(): void;
}

interface PaletteWindow extends Window {
  PyrefoxPalette?: PaletteApi;
}

export function paletteApi(win: Window): PaletteApi | null {
  return (win as PaletteWindow).PyrefoxPalette ?? null;
}

// XUL key elements in #mainKeyset fire even while a remote content document
// has focus, unlike capture-phase window keydown handlers.
function installPaletteKeys(win: Window, palette: () => Palette): () => void {
  const doc = win.document as Document & { createXULElement(tag: string): Element };
  const keyset = doc.getElementById("mainKeyset") || doc.querySelector("keyset");
  const keys: Element[] = [];

  const makeKey = (id: string, key: string, modifiers: string, handler: () => void): Element | null => {
    if (!keyset) return null;
    const k = doc.createXULElement("key");
    k.id = id;
    k.setAttribute("key", key);
    k.setAttribute("modifiers", modifiers);
    k.addEventListener("command", handler);
    keyset.appendChild(k);
    keys.push(k);
    return k;
  };

  makeKey("pyrefox-palette-toggle", "K", "accel", () => palette().toggle());
  makeKey("pyrefox-palette-edit-url", "L", "accel,alt", () => palette().openEditURL());

  // Stock Ctrl+K focuses the search field; disable it so our key wins.
  const stock = doc.getElementById("key_search");
  const hadDisabled = stock?.hasAttribute("disabled") ?? false;
  const prevDisabled = stock?.getAttribute("disabled") ?? null;
  stock?.setAttribute("disabled", "true");

  return () => {
    for (const k of keys) k.remove();
    keys.length = 0;
    if (stock && stock.isConnected) {
      if (hadDisabled && prevDisabled !== null) stock.setAttribute("disabled", prevDisabled);
      else stock.removeAttribute("disabled");
    }
  };
}

export const commandPalette: Feature = {
  name: "commandPalette",
  init(win) {
    if (!Services.prefs.getBoolPref(PREF, true)) return;

    const doc = win.document;
    // The overlay is built on first use: most windows never open the palette,
    // and building it eagerly would cost every window a DOM subtree.
    let palette: Palette | null = null;
    const ensure = (): Palette =>
      (palette ??= createPalette(win, (e) => handlePaletteKey(palette!, e)));

    const style = doc.createElement("style");
    style.textContent = PALETTE_CSS;
    (doc.body ?? doc.documentElement).appendChild(style);

    const removeKeys = installPaletteKeys(win, ensure);

    (win as PaletteWindow).PyrefoxPalette = {
      open: () => ensure().open(),
      toggle: () => ensure().toggle(),
      openMode: (prefix: string) => ensure().openMode(prefix),
      openEditURL: () => ensure().openEditURL(),
    };

    win.addEventListener(
      "unload",
      () => {
        removeKeys();
        palette?.destroy();
        palette = null;
        style.remove();
        delete (win as PaletteWindow).PyrefoxPalette;
      },
      { once: true },
    );
  },
};