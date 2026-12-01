import { SidebarEvents, sendEvents } from "./events";
import { BrowserElements } from "../browser_elements";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import {
  hideGeometryHint,
  showFloatingGeometryHint,
} from "../utils/geometry_hint";
import type { WebPanelController } from "./web_panel";
import type { XULElement } from "../xul/base/xul_element";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

export class SidebarMover {
  ro: ResizeObserver | null;

  constructor() {
    this.ro = null;
    this.#setupListeners();
    setTimeout(() => this.#setupResizeObserver(), 1000);
  }

  #setupResizeObserver() {
    this.ro = new ResizeObserver(() => {
      elements().sidebarBoxArea.updatePosition();
    });
    this.ro.observe(BrowserElements.tabbrowserTabbox.element);
  }

  destroy(): void {
    if (this.ro) {
      this.ro.disconnect();
      this.ro = null;
    }
  }

  #setupListeners() {
    // SidebarToolbar assigns toolbarTitleWrapper without declaring it.
    const toolbarTitleWrapper = (
      elements().sidebarToolbar as unknown as { toolbarTitleWrapper: XULElement }
    ).toolbarTitleWrapper;

    let isDragging = false;
    let hasMoved = false;
    let dragStartX: number, dragStartY: number, startRect: DOMRect;
    let webPanelController: WebPanelController | null;
    // Vaporfox: the theme read pointerId from mouse events, where it is
    // undefined. pointerdown fires before mousedown, so record it there.
    // 0 is Gecko's id for the mouse.
    let pointerId = 0;

    toolbarTitleWrapper.addEventListener("pointerdown", (e: MouseEvent) => {
      pointerId = (e as PointerEvent).pointerId;
    });
    toolbarTitleWrapper.addEventListener("mousedown", startDrag);

    document.addEventListener(
      "click",
      (e: MouseEvent) => {
        if (controllers().sidebarController.pinned()) return;
        if (isDragging) {
          e.stopImmediatePropagation();
          e.preventDefault();

          if (hasMoved) {
            elements().webPanelsBrowser.setProperty("pointer-events", "");
            toolbarTitleWrapper.releasePointerCapture(
              pointerId,
            );
          }
          toolbarTitleWrapper.setProperty("cursor", "grab");

          isDragging = false;
          hasMoved = false;

          document.removeEventListener("mousemove", drag);
          document.removeEventListener("mouseup", stopDrag);
        }
        hideGeometryHint();
      },
      true,
    );

    function startDrag(e: MouseEvent) {
      if (controllers().sidebarController.pinned()) return;
      isDragging = true;
      hasMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      startRect = elements().sidebarBox.getBoundingClientRect();
      webPanelController = controllers().webPanelsController.getActive();
      showFloatingGeometryHint();

      toolbarTitleWrapper.setProperty("cursor", "grabbing");

      document.addEventListener("mousemove", drag);
      document.addEventListener("mouseup", stopDrag);
    }

    function drag(e: MouseEvent) {
      if (!isDragging) return;

      const deltaX = e.clientX - dragStartX;
      const deltaY = e.clientY - dragStartY;

      if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
        hasMoved = true;
        toolbarTitleWrapper.setPointerCapture(pointerId);
        elements().webPanelsBrowser.setProperty("pointer-events", "none");
        controllers().sidebarGeometry.calculateAndSetFloatingGeometry(
          webPanelController!,
          {
            top: startRect.top + deltaY,
            left: startRect.left + deltaX,
          },
        );
        showFloatingGeometryHint();
      }
    }

    function stopDrag() {
      if (hasMoved) {
        const geometry = webPanelController!.getFloatingGeometry();
        sendEvents(SidebarEvents.EDIT_SIDEBAR_FLOATING_GEOMETRY, {
          uuid: webPanelController!.getUUID(),
          geometry,
        });
        controllers().webPanelsController.saveSettings();
      }
    }
  }
}
