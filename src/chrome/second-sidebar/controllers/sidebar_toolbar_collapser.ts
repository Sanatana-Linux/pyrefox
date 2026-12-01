import { BrowserElements } from "../browser_elements";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import { XULElement } from "../xul/base/xul_element";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

export class SidebarToolbarCollapser {
  showToolbarTimer: ReturnType<typeof setTimeout> | null;
  hideToolbarTimer: ReturnType<typeof setTimeout> | null;

  constructor() {
    this.#setupListeners();

    this.showToolbarTimer = null;
    this.hideToolbarTimer = null;
  }

  // The DOM accepts this object as an EventListenerObject (handleEvent); the
  // cast only satisfies XULElement's callback-typed signature.
  get #listener(): (event: Event) => void {
    return this as unknown as (event: Event) => void;
  }

  #setupListeners() {
    BrowserElements.root.addEventListener("mousemove", this.#listener);
    BrowserElements.root.addEventListener("mousedown", this.#listener);
  }

  handleEvent(event: MouseEvent): void {
    const webPanelController = controllers().webPanelsController.getActive();
    if (!webPanelController || !webPanelController.getHideToolbar()) {
      controllers().sidebarController.uncollapseToolbar();
      return;
    }

    const target = new XULElement({ element: event.target as HTMLElement });
    const toolbarRect = elements().sidebarToolbar.getBoundingClientRect();
    const threshold = elements().sidebarBox.screenY + toolbarRect.height;
    const hideDelay = 500;
    const showDelay = 200;

    const isInsideSidebarBox =
      elements().sidebarBox.contains(target) ||
      elements().webPanelsBrowser.activeWebPanelContains(target);
    const isInSidebarBoxUncollapseArea =
      isInsideSidebarBox &&
      !target.hasClass("sb2-resizer") &&
      event.screenY < threshold;
    // SidebarToolbar assigns moreButton in its constructor without declaring it.
    const toolbar = elements().sidebarToolbar as unknown as {
      moreButton: { isOpen(): boolean };
    };
    const isPopupMoreOpen = toolbar.moreButton.isOpen();
    const isMovingWhilePopupMoreOpen =
      event.type === "mousemove" && isPopupMoreOpen;

    if (isInSidebarBoxUncollapseArea || isMovingWhilePopupMoreOpen) {
      clearTimeout(this.hideToolbarTimer ?? undefined);
      this.hideToolbarTimer = null;
      if (!this.showToolbarTimer) {
        this.showToolbarTimer = setTimeout(() => {
          controllers().sidebarController.uncollapseToolbar();
          this.showToolbarTimer = null;
        }, showDelay);
      }
    } else {
      clearTimeout(this.showToolbarTimer ?? undefined);
      this.showToolbarTimer = null;
      if (!this.hideToolbarTimer) {
        this.hideToolbarTimer = setTimeout(() => {
          controllers().sidebarController.collapseToolbar();
          this.hideToolbarTimer = null;
        }, hideDelay);
      }
    }
  }

  clearTimers(): void {
    clearTimeout(this.showToolbarTimer ?? undefined);
    this.showToolbarTimer = null;
    clearTimeout(this.hideToolbarTimer ?? undefined);
    this.hideToolbarTimer = null;
  }

  destroy(): void {
    BrowserElements.root.removeEventListener("mousemove", this.#listener);
    BrowserElements.root.removeEventListener("mousedown", this.#listener);
    this.clearTimers();
  }
}
