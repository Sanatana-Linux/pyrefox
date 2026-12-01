import { Tab } from "./base/tab";
import { WebPanelBrowser } from "./web_panel_browser";

// A XUL <tab>; Gecko exposes its <browser> as linkedBrowser.
interface TabXUL extends HTMLElement {
  linkedBrowser: HTMLElement;
}
type TabAttrModifiedEvent = CustomEvent<{ changed?: string[] } | null>;

export class WebPanelTab extends Tab {
  constructor(element: HTMLElement) {
    super({ element });
  }

  static fromTab(tab: { getXUL(): HTMLElement } | null) {
    if (!tab) return null;
    return new WebPanelTab(tab.getXUL());
  }

  get linkedBrowser() {
    return new WebPanelBrowser((this.element as TabXUL).linkedBrowser);
  }

  get uuid(): string | null {
    return this.getAttribute("uuid");
  }

  set uuid(uuid: string) {
    this.setAttribute("uuid", uuid);
  }

  isEmpty() {
    return !this.uuid;
  }

  addTabBrowserInsertedListener(callback: () => void) {
    this.addEventListener("TabBrowserInserted", () => callback());
  }

  addTabCloseListener(callback: () => void) {
    this.addEventListener("TabClose", () => callback());
  }

  /**
   *
   * @param {function(boolean, boolean, boolean, boolean, boolean, boolean):void} callback
   */
  addTabAttrModifiedListener(
    callback: (
      soundplaying: boolean,
      muted: boolean,
      image: boolean,
      busy: boolean,
      progress: boolean,
      label: boolean,
    ) => void,
  ) {
    this.addEventListener("TabAttrModified", (event: Event) => {
      const changed = (event as TabAttrModifiedEvent).detail?.changed ?? [];
      const soundplaying = changed.includes("soundplaying");
      const muted = changed.includes("muted");
      const image = changed.includes("image");
      const busy = changed.includes("busy");
      const progress = changed.includes("progress");
      const label = changed.includes("label");
      callback(soundplaying, muted, image, busy, progress, label);
    });
  }
}
