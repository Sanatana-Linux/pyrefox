import { SidebarEvents, sendEvents } from "./events";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import {
  hideGeometryHint,
  showFloatingGeometryHint,
} from "../utils/geometry_hint";
import type { WebPanelController } from "./web_panel";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

export class SidebarResizer {
  static MIN_WIDTH = 200;
  static MIN_HEIGHT = 200;

  constructor() {
    this.#setupListeners();
  }

  #setupListeners() {
    const els = elements();
    [
      els.sidebarResizerTop,
      els.sidebarResizerLeft,
      els.sidebarResizerRight,
      els.sidebarResizerBottom,
      els.sidebarResizerTopLeft,
      els.sidebarResizerTopRight,
      els.sidebarResizerBottomLeft,
      els.sidebarResizerBottomRight,
    ].forEach((resizer) => {
      // Vaporfox: the theme read pointerId from mouse events, where it is
      // undefined. pointerdown fires before mousedown, so record it there.
      resizer.addEventListener("pointerdown", (e: MouseEvent) => {
        pointerId = (e as PointerEvent).pointerId;
      });
      resizer.addEventListener("mousedown", initResize);
    });

    // 0 is Gecko's id for the mouse.
    let pointerId = 0;
    let startX: number, startY: number;
    let startRect: DOMRect;
    let currentResizer: Element | null = null;
    let webPanelController: WebPanelController | null;

    document.addEventListener(
      "click",
      (e: MouseEvent) => {
        if (controllers().sidebarController.pinned()) return;
        if (currentResizer) {
          e.stopImmediatePropagation();
          e.preventDefault();
          elements().webPanelsBrowser.setProperty("pointer-events", "");
          currentResizer.releasePointerCapture(pointerId);
          currentResizer = null;
          hideGeometryHint();

          document.removeEventListener("mousemove", resize);
          document.removeEventListener("mouseup", stopResize);
        }
      },
      true,
    );

    function initResize(e: MouseEvent) {
      elements().webPanelsBrowser.setProperty("pointer-events", "none");
      currentResizer = e.target as Element;
      currentResizer.setPointerCapture(pointerId);
      startX = e.clientX;
      startY = e.clientY;
      startRect = elements().sidebarBox.getBoundingClientRect();
      webPanelController = controllers().webPanelsController.getActive();
      showFloatingGeometryHint();

      document.addEventListener("mousemove", resize);
      document.addEventListener("mouseup", stopResize);
    }

    function resize(e: MouseEvent) {
      if (!currentResizer) return;

      const webPanelController =
        controllers().webPanelsController.getActive()!;
      const centered = webPanelController.getAnchor() === "center";
      const type = currentResizer.getAttribute("type")!;

      let top = startRect.top;
      let left = startRect.left;
      let width = startRect.width;
      let height = startRect.height;

      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;
      const deltaWidth = centered ? deltaX * 2 : deltaX;
      const deltaHeight = centered ? deltaY * 2 : deltaY;

      // calculate new position and size
      if (type.startsWith("top")) {
        top += deltaY;
        height -= deltaHeight;
      }
      if (type.startsWith("bottom")) {
        if (centered) top -= deltaY;
        height += deltaHeight;
      }
      if (type.endsWith("left")) {
        left += deltaX;
        width -= deltaWidth;
      }
      if (type.endsWith("right")) {
        if (centered) left -= deltaX;
        width += deltaWidth;
      }

      // check minimal bounds
      if (width < SidebarResizer.MIN_WIDTH) {
        if (left != startRect.left) {
          left += width - SidebarResizer.MIN_WIDTH;
        }
        width = SidebarResizer.MIN_WIDTH;
      }
      if (height < SidebarResizer.MIN_HEIGHT) {
        if (top != startRect.top) {
          top += height - SidebarResizer.MIN_HEIGHT;
        }
        height = SidebarResizer.MIN_HEIGHT;
      }

      controllers().sidebarGeometry.calculateAndSetFloatingGeometry(
        webPanelController,
        {
          top,
          left,
          width: width !== startRect.width ? width : null,
          height: height !== startRect.height ? height : null,
        },
      );
      showFloatingGeometryHint();
    }

    function stopResize() {
      const geometry = webPanelController!.getFloatingGeometry();
      sendEvents(SidebarEvents.EDIT_SIDEBAR_FLOATING_GEOMETRY, {
        uuid: webPanelController!.getUUID(),
        geometry,
      });
      controllers().webPanelsController.saveSettings();
    }
  }
}
