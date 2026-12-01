import { BrowserElements } from "../browser_elements";
import { ScriptSecurityManagerWrapper, gCustomizeModeWrapper, gNavToolboxWrapper } from "../wrappers/services";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import { SidebarMainPatcher } from "../patchers/sidebar_main_patcher";
import { XULElement } from "../xul/base/xul_element";
import { isRightMouseButton } from "../utils/buttons";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

export class SidebarMainController {
  root: XULElement;
  // Set on the first right-click, before the settings item can be chosen.
  mouseX!: number;
  mouseY!: number;

  constructor() {
    this.root = new XULElement({ element: document.documentElement });
    SidebarMainPatcher.patch();
    this.#setupListeners();
  }

  #setupListeners() {
    elements().sidebarMain.addEventListener("mousedown", (event: MouseEvent) => {
      if (isRightMouseButton(event)) {
        this.mouseX = event.screenX;
        this.mouseY = event.screenY;
      }
    });

    elements().sidebarMainMenuPopup.listenSettingsItemClick(() => {
      controllers().sidebarMainSettingsController.openPopup(
        this.mouseX,
        this.mouseY,
      );
    });

    elements().sidebarMainMenuPopup.listenCustomizeItemClick(() => {
      gCustomizeModeWrapper.enter();
    });

    gNavToolboxWrapper.addEventListener("customizationready", () => {
      controllers().sidebarController.close();
      BrowserElements.tabbrowserTabbox.appendChild(
        BrowserElements.customizationContainer,
      );
    });

    gNavToolboxWrapper.addEventListener("aftercustomization", () => {
      const springs = document.querySelectorAll("#sb2-main toolbarspring");
      for (const spring of springs) {
        spring.removeAttribute("context");
      }
    });

    elements().sidebarMain.addEventListener("dragover", (event: DragEvent) => {
      event.preventDefault();
    });

    elements().sidebarMain.addEventListener("dragleave", (event: DragEvent) => {
      event.preventDefault();
    });

    elements().sidebarMain.addEventListener("drop", (event: DragEvent) => {
      event.preventDefault();
      const url =
        event.dataTransfer!.getData("URL") ||
        event.dataTransfer!.getData("text/uri-list");
      if (!url) return;
      controllers().webPanelNewController.createWebPanel(
        url,
        ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID,
        true,
      );
    });
  }

  getPadding(): string {
    const value = this.root.getProperty("--sb2-main-padding");
    if (value.includes("--tab-margin-inline-inner")) {
      return "default";
    }
    return value.match(/var\(--space-([^)]+)\)/)![1];
  }

  setPadding(value: string): void {
    const css =
      value === "default"
        ? "var(--tab-margin-inline-inner, var(--space-medium, 12px))"
        : `var(--space-${value})`;
    this.root.setProperty("--sb2-main-padding", css);
  }

  collapsed(): boolean {
    const zeros = ["0px", ""];
    const marginRight = elements().sidebarMain.getProperty("margin-right");
    const marginLeft = elements().sidebarMain.getProperty("margin-left");
    return !zeros.includes(marginRight) || !zeros.includes(marginLeft);
  }

  collapse(): void {
    const position = elements().sidebarWrapper.getPosition();
    elements().sidebarMain.setProperty(
      position === "right" ? "margin-right" : "margin-left",
      -elements().sidebarMain.getBoundingClientRect().width + "px",
    );
    elements().sidebarCollapseButton.setOpen(false);
  }

  uncollapse(): void {
    elements().sidebarMain.setProperty("margin-right", "0px");
    elements().sidebarMain.setProperty("margin-left", "0px");
    elements().sidebarCollapseButton.setOpen(true);
  }
}
