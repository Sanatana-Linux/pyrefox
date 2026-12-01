import { SidebarEvents, sendEvents } from "./events";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import {
  hideGeometryHint,
  showPinnedGeometryHint,
} from "../utils/geometry_hint";
import type { Controllers, Elements } from "./types";

// Resolved per call: sidebar_controllers imports this module, so the class is
// not initialised yet when this module body runs.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

export class SidebarSplitterController {
  constructor() {
    this.#setupListeners();
  }

  #setupListeners() {
    let resizing = false;

    elements().sidebarSplitter.addEventListener("mousedown", () => {
      resizing = true;
      showPinnedGeometryHint();
    });

    elements().sidebarSplitter.addEventListener("mousemove", () => {
      if (resizing) showPinnedGeometryHint();
    });

    elements().sidebarSplitter.addEventListener("mouseup", () => {
      const width = elements().sidebarBox.getAttribute("width");
      const webPanelController = controllers().webPanelsController.getActive()!;
      sendEvents(SidebarEvents.EDIT_SIDEBAR_PINNED_GEOMETRY, {
        uuid: webPanelController.getUUID(),
        width: width + "px",
      });
      controllers().webPanelsController.saveSettings();
    });

    elements().sidebarSplitter.addEventListener("click", () => {
      resizing = false;
      hideGeometryHint();
    });
  }
}
