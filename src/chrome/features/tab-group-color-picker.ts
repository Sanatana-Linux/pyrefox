// Port of the theme's JS/tabGroupColorPicker.uc.js. The theme ships this as a
// disabled placeholder: opening a native <input type="color"> from inside the
// tab-group editor popup locks up chrome input on Firefox 152+. Parity keeps
// the same behaviour: right-clicking a swatch logs a warning and does nothing.
import type { Feature } from "../feature";

const INIT_ATTR = "data-tab-group-color-picker-initialized";

function wire(container: HTMLElement): void {
  if (container.dataset.colorPickerReady === "true") return;
  container.dataset.colorPickerReady = "true";
  for (const label of container.querySelectorAll(".tab-group-editor-swatch")) {
    label.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.warn(
        "[TabGroupColorPicker] Native color picker is disabled to avoid input lock-up. " +
          "Edit the --tab-group-color-* CSS variables manually if needed.",
      );
    });
  }
}

export const tabGroupColorPicker: Feature = {
  name: "tabGroupColorPicker",
  init(win) {
    const doc = win.document;
    if (doc.documentElement.hasAttribute(INIT_ATTR)) return;
    const popupSet = doc.getElementById("mainPopupSet");
    if (!popupSet) return;
    const existing = popupSet.querySelector<HTMLElement>(".tab-group-editor-swatches");
    if (existing) wire(existing);
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node instanceof Element && node.classList.contains("tab-group-editor-swatches")) {
            wire(node as HTMLElement);
            return;
          }
        }
      }
    });
    observer.observe(popupSet, { childList: true, subtree: true });
    doc.documentElement.setAttribute(INIT_ATTR, "true");
    win.addEventListener(
      "unload",
      () => {
        observer.disconnect();
        doc.documentElement.removeAttribute(INIT_ATTR);
      },
      { once: true },
    );
  },
};
