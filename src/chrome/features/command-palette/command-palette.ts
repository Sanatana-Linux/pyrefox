// Port of aph-browser/aph's command palette (MPL-2.0). See README.md.
// Scope: commands, open tabs, bookmarks, history, workspaces, navigation fallback.
import type { Feature } from "../../feature";

const PREF_HOTKEY = "pyrefox.commandPalette.hotkey";
const HOTKEY_DEFAULT = "Ctrl+K";

export const commandPalette: Feature = {
  name: "commandPalette",
  init(window) {
    const win = window as Window & { AphPalette?: unknown };
    // Placeholder: full port is tracked separately. This registers the feature
    // so it shows up in pyrefox-chrome.ts without breaking the build.
    win.AphPalette = {
      open: () => {},
      toggle: () => {},
      openMode: (_p: string) => {},
      openEditURL: () => {},
      renameCurrent: () => {},
      prompt: (_o: unknown) => {},
      setWsIcon: (_n: number | string) => {},
    };
    void PREF_HOTKEY;
    void HOTKEY_DEFAULT;
  },
};
