// Command palette: Ctrl+K opens a filterable overlay over commands, open tabs,
// workspaces, bookmarks and history, with a URL/search fallback so Enter always
// does something. Ctrl+L opens it as an omnibox on the current tab's URL.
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
import { handlePaletteKey, handleWindowKey } from "./keys";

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

    // Capture phase: Ctrl+K and Ctrl+L are stock bindings (focus search, focus
    // address bar), so they must be intercepted before the browser acts.
    const onKeyDown = (e: KeyboardEvent) => {
      // Don't build the palette for a key that will not open it.
      if (!palette && !((e.ctrlKey || e.metaKey) && (e.code === "KeyK" || e.code === "KeyL"))) {
        return;
      }
      handleWindowKey(ensure(), doc, e);
    };
    win.addEventListener("keydown", onKeyDown, true);

    (win as PaletteWindow).PyrefoxPalette = {
      open: () => ensure().open(),
      toggle: () => ensure().toggle(),
      openMode: (prefix: string) => ensure().openMode(prefix),
      openEditURL: () => ensure().openEditURL(),
    };

    win.addEventListener(
      "unload",
      () => {
        win.removeEventListener("keydown", onKeyDown, true);
        palette?.destroy();
        palette = null;
        style.remove();
        delete (win as PaletteWindow).PyrefoxPalette;
      },
      { once: true },
    );
  },
};
