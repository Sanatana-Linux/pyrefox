import { Menu, MenuItem, MenuPopup, MenuSeparator } from "./base/elements";
import { SidebarControllers } from "../sidebar_controllers";
import { WebPanelController } from "../controllers/web_panel";
type MenuItemT = InstanceType<typeof MenuItem>;
// A XUL <menupopup>; Gecko sets triggerNode to the element that opened it.
interface MenuPopupXUL extends HTMLElement {
  triggerNode: Element;
}

export class WebPanelMenuPopup extends MenuPopup {
  declare unloadItem: MenuItemT;
  declare muteItem: MenuItemT;
  declare resetMenu: InstanceType<typeof Menu>;
  declare resetMenuPopup: InstanceType<typeof MenuPopup>;
  declare resetPositionItem: MenuItemT;
  declare resetWidthItem: MenuItemT;
  declare resetHeightItem: MenuItemT;
  declare resetAllItem: MenuItemT;
  declare editItem: MenuItemT;
  declare deleteItem: MenuItemT;
  declare customizeItem: MenuItemT;
  declare webPanelController: ReturnType<
    typeof SidebarControllers.webPanelsController.get
  >;

  constructor() {
    super({
      id: "sb2-web-panel-button-menupopup",
      classList: ["sb2-menupopup"],
    });

    this.unloadItem = new MenuItem().setLabel("Unload web panel");
    this.muteItem = new MenuItem();
    this.resetMenu = new Menu().setLabel("Reset web panel");
    this.resetMenuPopup = new MenuPopup();
    this.resetPositionItem = new MenuItem().setLabel("Reset position");
    this.resetWidthItem = new MenuItem().setLabel("Reset width");
    this.resetHeightItem = new MenuItem().setLabel("Reset height");
    this.resetAllItem = new MenuItem().setLabel("Reset all");
    this.editItem = new MenuItem().setLabel("Edit web panel");
    this.deleteItem = new MenuItem().setLabel("Delete web panel");
    this.customizeItem = new MenuItem().setLabel("Customize Toolbar...");
    this.#compose();

    this.addEventListener("popupshowing", () => {
      this.webPanelController = SidebarControllers.webPanelsController.get(
        (this.element as MenuPopupXUL).triggerNode.id,
      );

      if (!this.webPanelController) {
        this.unloadItem.setDisabled(true);
        this.muteItem.setDisabled(true);
        this.resetMenu.setDisabled(true);
        this.editItem.setDisabled(true);
        this.deleteItem.setDisabled(true);
        return;
      }

      // unloading
      this.unloadItem.setDisabled(this.webPanelController.isUnloaded());
      // muting
      if (this.webPanelController.isUnloaded()) {
        this.muteItem.hide();
      } else {
        this.muteItem.show();
        this.muteItem.setLabel(
          `${this.webPanelController.isMuted() ? "Unmute" : "Mute"} web panel`,
        );
      }
      // resetting
      const activeWebPanelController =
        SidebarControllers.webPanelsController.getActive();
      const sidebarClosed = SidebarControllers.sidebarController.closed();
      const webPanelMismatch =
        !activeWebPanelController ||
        this.webPanelController.getUUID() !==
          activeWebPanelController.getUUID();
      const webPanelPinned = this.webPanelController.pinned();
      this.resetMenu.setDisabled(
        sidebarClosed || webPanelMismatch || webPanelPinned,
      );
    });
  }

  #compose() {
    this.appendChildren(
      this.unloadItem,
      this.muteItem,
      new MenuSeparator(),
      this.resetMenu.appendChild(
        this.resetMenuPopup.appendChildren(
          this.resetPositionItem,
          this.resetWidthItem,
          this.resetHeightItem,
          new MenuSeparator(),
          this.resetAllItem,
        ),
      ),
      this.editItem,
      this.deleteItem,
      new MenuSeparator(),
      this.customizeItem,
    );
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenUnloadItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.unloadItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenMuteItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.muteItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenResetPositionItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.resetPositionItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenResetWidthItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.resetWidthItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenResetHeightItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.resetHeightItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenResetAllItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.resetAllItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenEditItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.editItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenDeleteItemClick(
    callback: (webPanelController: WebPanelMenuPopup["webPanelController"]) => void,
  ) {
    this.deleteItem.addEventListener("command", () => {
      callback(this.webPanelController);
    });
  }

  /**
   *
   * @param {function(WebPanelController):void} callback
   */
  listenCustomizeItemClick(callback: (event: Event) => void) {
    this.customizeItem.addEventListener("command", (event: Event) => {
      callback(event);
    });
  }
}
