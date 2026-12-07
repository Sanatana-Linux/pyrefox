import { debugLog } from "../utils/log";
interface UrlbarT {
  view?: unknown;
  _afterTabSelectAndFocusChange?: unknown;
}
interface PanelWindow extends Window {
  gURLBar: UrlbarT;
}
interface LazyChromeUtils {
  defineLazyGetter(target: unknown, name: string, getter: () => unknown): void;
}

export class UrlbarInputPatcher {
  static patch(): void {
    debugLog("Patching #urlbar-input...");
    this.#defineLazyGetter();
    this.#patchTabSwitchFocusChange();
    debugLog("#urlbar-input was patched");
  }

  static #defineLazyGetter(): void {
    const childWindow = window[1];
    const urlbarInput = childWindow.document.querySelector("#urlbar-input");
    (ChromeUtils as unknown as LazyChromeUtils).defineLazyGetter(urlbarInput, "editor", () => null);
  }

  static #patchTabSwitchFocusChange(): void {
    const urlbar = (window[1] as PanelWindow).gURLBar;
    const afterTabSelectAndFocusChange = urlbar._afterTabSelectAndFocusChange;
    if (typeof afterTabSelectAndFocusChange !== "function") return;

    urlbar._afterTabSelectAndFocusChange = function (this: UrlbarT, ...args: unknown[]) {
      // The hidden urlbar may have no view. Its focus handler must not
      // interrupt tab removal before the temporary panel is deleted.
      if (!this.view) return;
      return afterTabSelectAndFocusChange.apply(this, args);
    };
  }
}
