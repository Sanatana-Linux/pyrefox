import { ContextMenuItemsController } from "./controllers/context_menu_items";
import { Shortcuts } from "./controllers/shortcuts";
import { SidebarController } from "./controllers/sidebar";
import { SidebarGeometry } from "./controllers/sidebar_geometry";
import { SidebarMainCollapser } from "./controllers/sidebar_main_collapser";
import { SidebarMainController } from "./controllers/sidebar_main";
import { SidebarMainSettingsController } from "./controllers/sidebar_main_settings";
import { SidebarMover } from "./controllers/sidebar_mover";
import { SidebarResizer } from "./controllers/sidebar_resizer";
import { SidebarSplitterController } from "./controllers/sidebar_splitter";
import { SidebarToolbarCollapser } from "./controllers/sidebar_toolbar_collapser";
import { WebPanelDeleteController, WebPanelEditController, WebPanelMoreController, WebPanelNewController, WebPanelTooltipController } from "./controllers/web_panel_dialogs";
import { WebPanelsController } from "./controllers/web_panels";
export class SidebarControllers {
  declare static sidebarMainController: SidebarMainController;
  declare static sidebarMainCollapser: SidebarMainCollapser;
  declare static sidebarMainSettingsController: SidebarMainSettingsController;
  declare static sidebarController: SidebarController;
  declare static sidebarGeometry: SidebarGeometry;
  declare static sidebarToolbarCollapser: SidebarToolbarCollapser;
  declare static sidebarMover: SidebarMover;
  declare static sidebarResizer: SidebarResizer;
  declare static sidebarSplitterController: SidebarSplitterController;
  declare static webPanelTooltipController: WebPanelTooltipController;
  declare static webPanelsController: WebPanelsController;
  declare static webPanelsShortcuts: Shortcuts;
  declare static webPanelNewController: WebPanelNewController;
  declare static webPanelEditController: WebPanelEditController;
  declare static webPanelMoreController: WebPanelMoreController;
  declare static webPanelDeleteController: WebPanelDeleteController;
  declare static contextMenuItemsController: ContextMenuItemsController;

  static create(): void {
    this.sidebarMainController = new SidebarMainController();
    this.sidebarMainCollapser = new SidebarMainCollapser();
    this.sidebarMainSettingsController = new SidebarMainSettingsController();
    this.sidebarController = new SidebarController();
    this.sidebarGeometry = new SidebarGeometry();
    this.sidebarToolbarCollapser = new SidebarToolbarCollapser();
    this.sidebarMover = new SidebarMover();
    this.sidebarResizer = new SidebarResizer();
    this.sidebarSplitterController = new SidebarSplitterController();
    this.webPanelTooltipController = new WebPanelTooltipController();
    this.webPanelsController = new WebPanelsController();
    this.webPanelsShortcuts = new Shortcuts();
    this.webPanelNewController = new WebPanelNewController();
    this.webPanelEditController = new WebPanelEditController();
    this.webPanelMoreController = new WebPanelMoreController();
    this.webPanelDeleteController = new WebPanelDeleteController();
    this.contextMenuItemsController = new ContextMenuItemsController();
  }

  static destroy(): void {
    for (const key of Object.getOwnPropertyNames(this)) {
      const ctrl = (this as unknown as Record<string, { destroy?: unknown } | undefined>)[key];
      if (ctrl && typeof ctrl.destroy === "function") {
        ctrl.destroy();
      }
    }
  }
}
