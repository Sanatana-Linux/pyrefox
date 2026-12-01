import { MenuItem, MenuPopup, MenuSeparator } from "./base/elements";

export class SidebarMainMenuPopup extends MenuPopup {
  declare settingsItem: InstanceType<typeof MenuItem>;
  declare customizeItem: InstanceType<typeof MenuItem>;

  constructor() {
    super({
      id: "sb2-main-menupopup",
      classList: ["sb2-menupopup"],
    });

    this.settingsItem = new MenuItem().setLabel("Sidebar settings");
    this.customizeItem = new MenuItem().setLabel("Customize Toolbar...");
    this.#compose();
  }

  #compose() {
    this.appendChildren(
      this.settingsItem,
      new MenuSeparator(),
      this.customizeItem,
    );
  }

  /**
   *
   * @param {function(MouseEvent):void} callback
   */
  listenSettingsItemClick(callback: () => void) {
    this.settingsItem.addEventListener("command", () => {
      callback();
    });
  }

  /**
   *
   * @param {function(MouseEvent):void} callback
   */
  listenCustomizeItemClick(callback: (event: Event) => void) {
    this.customizeItem.addEventListener("command", (event: Event) => {
      callback(event);
    });
  }
}
