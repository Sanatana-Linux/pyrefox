// Port of the theme's JS/autocompletePopupStyler.uc.js (aminomancer). Sets
// `anchored-on-panel` on #PopupAutoComplete when it opens on a panel whose
// background matches its own, so CSS can give it a brighter background.
import type { Feature } from "../feature";

interface PopupElement extends Element {
  anchorNode?: Element | null;
}
interface StylerWindow extends Window {
  gBrowserInit?: { delayedStartupFinished?: boolean };
}

export const autocompletePopupStyler: Feature = {
  name: "autocompletePopupStyler",
  init(window) {
    const win = window as StylerWindow;
    let popup: PopupElement | null = null;

    const onShowing = () => {
      if (!popup) return;
      const content = popup.anchorNode
        ?.closest("panel")
        ?.shadowRoot?.querySelector('[part="content"]');
      const same =
        !!content && win.getComputedStyle(content).backgroundColor === win.getComputedStyle(popup).backgroundColor;
      popup.toggleAttribute("anchored-on-panel", same);
    };
    const attach = () => {
      popup = win.document.getElementById("PopupAutoComplete") as PopupElement | null;
      popup?.addEventListener("popupshowing", onShowing);
    };

    let waiting: MozObserver | null = null;
    if (win.gBrowserInit?.delayedStartupFinished) {
      attach();
    } else {
      waiting = (subject, topic) => {
        if (subject !== win) return;
        Services.obs.removeObserver(waiting!, topic);
        waiting = null;
        attach();
      };
      Services.obs.addObserver(waiting, "browser-delayed-startup-finished");
    }

    win.addEventListener(
      "unload",
      () => {
        if (waiting) Services.obs.removeObserver(waiting, "browser-delayed-startup-finished");
        popup?.removeEventListener("popupshowing", onShowing);
      },
      { once: true },
    );
  },
};
