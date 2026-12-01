import { BrowserElements } from "../browser_elements";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import { WindowWrapper } from "../wrappers/window";
import { XULElement } from "../xul/base/xul_element";
import { gNavToolboxWrapper } from "../wrappers/services";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;
const FULLSCREEN_ANIMATE_ATTRIBUTE = "fullscreenShouldAnimate";
const ANIMATE_ATTRIBUTE = "shouldAnimate";
const TRIGGER_WIDTH = 16;
const HIDE_DELAY = 500;
const SHOW_DELAY = 200;

export class SidebarMainCollapser {
  window: WindowWrapper;
  lastOpenedWebPanel: string | null;
  showSidebarTimer: ReturnType<typeof setTimeout> | null;
  hideSidebarTimer: ReturnType<typeof setTimeout> | null;
  _hasOpenButtons: boolean;
  _openButtonObserver: MutationObserver | null;

  constructor() {
    this.window = new WindowWrapper();
    this.lastOpenedWebPanel = null;
    this.showSidebarTimer = null;
    this.hideSidebarTimer = null;
    this._hasOpenButtons = false;
    this._openButtonObserver = null;
    this.#setupListeners();
    this.#setupOpenButtonObserver();
  }

  // The DOM accepts this object as an EventListenerObject (handleEvent); the
  // cast only satisfies XULElement's callback-typed signature.
  get #listener(): (event: Event) => void {
    return this as unknown as (event: Event) => void;
  }

  #setupListeners() {
    BrowserElements.root.addEventListener("click", this.#listener);
    BrowserElements.root.addEventListener("mousemove", this.#listener);
    BrowserElements.root.addEventListener("dragover", this.#listener);
    BrowserElements.root.addEventListener("dragleave", this.#listener);
    BrowserElements.root.addEventListener("drop", this.#listener);
    BrowserElements.root.addEventListener("mouseleave", this.#listener);
    window.addEventListener("fullscreen", () => this.onWindowFullscreen());
    elements().sidebarCollapseButton.addEventListener("click", () =>
      this.onSidebarCollapseButtonClick(),
    );

    gNavToolboxWrapper.addEventListener("customizationready", () => {
      elements().sidebarMain.removeAttribute("overlay");
    });

    gNavToolboxWrapper.addEventListener("aftercustomization", () => {
      const { autoHideSidebar, autoHideSidebarBehavior } =
        controllers().sidebarController;
      if (autoHideSidebar && autoHideSidebarBehavior === "overlay") {
        elements().sidebarMain.setAttribute("overlay", true as unknown as string);
      }
    });
  }

  #setupOpenButtonObserver() {
    this._openButtonObserver = new MutationObserver(() => {
      this._hasOpenButtons = elements().sidebarMain.querySelectorAll(
        "toolbarbutton:not(.sb2-main-web-panel-button)[open]",
      ).length > 0;
    });
    this._openButtonObserver.observe(elements().sidebarMain.element, {
      attributes: true,
      attributeFilter: ["open"],
      subtree: true,
    });
  }

  shouldAnimate(animate: boolean): void {
    elements().sidebarMain.toggleAttribute(ANIMATE_ATTRIBUTE, animate);
  }

  /**
   *
   * @param {boolean} animate
   */
  fullScreenShouldAnimate(animate: boolean): void {
    elements().sidebarMain.toggleAttribute(
      FULLSCREEN_ANIMATE_ATTRIBUTE,
      animate,
    );
  }

  onWindowFullscreen() {
    // Gecko-only Window.fullScreen.
    if ((window as unknown as { fullScreen: boolean }).fullScreen) {
      // Show sidebar and then immediately hide with fullscreen animation
      this.uncollapse({ animate: false, delay: 0 });
      setTimeout(() => {
        this.collapse({ animate: false, fullScreenAnimate: true, delay: 0 });
      }, 0);
    } else {
      if (controllers().sidebarController.autoHideSidebar) {
        // Show sidebar and then immediately hide with fullscreen animation
        this.uncollapse({ animate: false, delay: 0 });
        setTimeout(() => {
          this.collapse({
            animate: false,
            fullScreenAnimate: true,
            delay: 0,
          });
        });
      } else {
        this.uncollapse({ delay: 0 });
      }
    }
  }

  onSidebarCollapseButtonClick() {
    if (controllers().sidebarController.autoHideSidebar) {
      return;
    }
    if (this.collapsed()) {
      this.uncollapse({
        delay: 0,
        restoreLastOpenedWebPanel:
          controllers().sidebarController.sidebarWidgetHideWebPanel,
      });
      elements().sidebarCollapseButton.setOpen(true);
    } else {
      this.collapse({
        delay: 0,
        saveLastOpenedWebPanel:
          controllers().sidebarController.sidebarWidgetHideWebPanel,
      });
      elements().sidebarCollapseButton.setOpen(false);
    }
  }

  /**
   *
   * @param {MouseEvent} event
   */
  handleEvent(event: MouseEvent): void {
    const window = this.window;
    if (
      (!window.fullScreen &&
        !controllers().sidebarController.autoHideSidebar) ||
      window.document.fullscreenElement
    ) {
      return;
    }

    if (this._hasOpenButtons) {
      return;
    }

    if (event.type === "mouseleave") {
      // Gecko-only Event.explicitOriginalTarget.
      const original = (
        event as MouseEvent & { explicitOriginalTarget?: Element | null }
      ).explicitOriginalTarget;
      if (original?.id === "main-window") {
        this.collapse();
      }
      return;
    }

    if (
      event.type === "click" &&
      !this.isEventInsidePanel(event) &&
      !this.isEventInsideSidebarMain(event)
    ) {
      this.collapse({ delay: 0 });
      return;
    }

    const position = elements().sidebarWrapper.getPosition();
    const isLeft = position === "left";
    const isRight = position === "right";
    const collapsed = this.collapsed();
    const rootRect = window.document.documentElement.getBoundingClientRect();
    const sidebarRect = elements().sidebarMain.getBoundingClientRect();
    const leftEdge = window.mozInnerScreenX;
    const rightEdge = leftEdge + rootRect.width;

    const isInUncollapseArea =
      (collapsed &&
        ((isRight && event.screenX > rightEdge - TRIGGER_WIDTH) ||
          (isLeft && event.screenX < leftEdge + TRIGGER_WIDTH))) ||
      (!collapsed &&
        ((isRight && event.screenX > rightEdge - sidebarRect.width) ||
          (isLeft && event.screenX < leftEdge + sidebarRect.width)));

    if (isInUncollapseArea) {
      this.uncollapse();
    } else if (!this.isPanelOpened()) {
      this.collapse();
    }
  }

  /**
   *
   * @returns {boolean}
   */
  isPanelOpened() {
    return (
      elements().sidebarMainMenuPopup.isPanelOpen() ||
      elements().sidebarMainPopupSettings.isPanelOpen() ||
      elements().webPanelMenuPopup.isPanelOpen() ||
      elements().webPanelPopupNew.isPanelOpen() ||
      elements().webPanelPopupEdit.isPanelOpen() ||
      elements().webPanelPopupDelete.isPanelOpen()
    );
  }

  /**
   *
   * @param {MouseEvent} event
   */
  isEventInsidePanel(event: MouseEvent): boolean {
    const el = event.target as Node;
    return (
      elements().sidebarMainMenuPopup.element.contains(el) ||
      elements().sidebarMainPopupSettings.element.contains(el) ||
      elements().webPanelMenuPopup.element.contains(el) ||
      elements().webPanelPopupNew.element.contains(el) ||
      elements().webPanelPopupEdit.element.contains(el) ||
      elements().webPanelPopupDelete.element.contains(el)
    );
  }

  isEventInsideSidebarMain(event: MouseEvent): boolean {
    return elements().sidebarMain.element.contains(event.target as Node);
  }

  collapsed() {
    return controllers().sidebarMainController.collapsed();
  }

  /**
   *
   * @param {object} params
   * @param {boolean} params.animate
   * @param {boolean} params.fullScreenAnimate
   * @param {number} params.delay
   * @param {boolean} params.saveLastOpenedWebPanel
   */
  collapse({
    animate = controllers().sidebarController.hideSidebarAnimated,
    fullScreenAnimate = false,
    delay = HIDE_DELAY,
    saveLastOpenedWebPanel = false,
  }: {
    animate?: boolean;
    fullScreenAnimate?: boolean;
    delay?: number;
    saveLastOpenedWebPanel?: boolean;
  } = {}): void {
    clearTimeout(this.showSidebarTimer ?? undefined);
    this.showSidebarTimer = null;
    if (!this.hideSidebarTimer) {
      this.hideSidebarTimer = setTimeout(() => {
        this.shouldAnimate(animate);
        this.fullScreenShouldAnimate(fullScreenAnimate);
        controllers().sidebarMainController.collapse();
        if (saveLastOpenedWebPanel) {
          const webPanelController =
            controllers().webPanelsController.getActive();
          if (webPanelController) {
            this.lastOpenedWebPanel = webPanelController.getUUID();
            controllers().sidebarController.close();
          }
        }
        this.hideSidebarTimer = null;
      }, delay);
    }
  }

  /**
   *
   * @param {object} animate
   * @param {boolean} params.animate
   * @param {boolean} params.fullScreenAnimate
   * @param {number} params.delay
   * @param {boolean} params.restoreLastOpenedWebPanel
   */
  uncollapse({
    animate = controllers().sidebarController.hideSidebarAnimated,
    fullScreenAnimate = false,
    delay = SHOW_DELAY,
    restoreLastOpenedWebPanel = false,
  }: {
    animate?: boolean;
    fullScreenAnimate?: boolean;
    delay?: number;
    restoreLastOpenedWebPanel?: boolean;
  } = {}): void {
    clearTimeout(this.hideSidebarTimer ?? undefined);
    this.hideSidebarTimer = null;
    if (!this.showSidebarTimer) {
      this.showSidebarTimer = setTimeout(() => {
        this.shouldAnimate(animate);
        this.fullScreenShouldAnimate(fullScreenAnimate);
        controllers().sidebarMainController.uncollapse();
        if (restoreLastOpenedWebPanel && this.lastOpenedWebPanel) {
          const webPanelController = controllers().webPanelsController.get(
            this.lastOpenedWebPanel,
          );
          webPanelController?.switchWebPanel({ forceOpen: true });
          this.lastOpenedWebPanel = null;
        }
        this.showSidebarTimer = null;
      }, delay);
    }
  }

  destroy() {
    BrowserElements.root.removeEventListener("click", this.#listener);
    BrowserElements.root.removeEventListener("mousemove", this.#listener);
    BrowserElements.root.removeEventListener("dragover", this.#listener);
    BrowserElements.root.removeEventListener("dragleave", this.#listener);
    BrowserElements.root.removeEventListener("drop", this.#listener);
    BrowserElements.root.removeEventListener("mouseleave", this.#listener);
    if (this._openButtonObserver) {
      this._openButtonObserver.disconnect();
      this._openButtonObserver = null;
    }
    clearTimeout(this.showSidebarTimer ?? undefined);
    clearTimeout(this.hideSidebarTimer ?? undefined);
    this.showSidebarTimer = null;
    this.hideSidebarTimer = null;
  }
}
