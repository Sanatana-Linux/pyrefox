import { MenuItem } from "./base/elements";

export class OpenLinkAsWebPanelMenuItem extends MenuItem {
  constructor() {
    super({ id: "context-openlinkaswebpanel" });
    this.setLabel("Open Link in Second Sidebar");
  }
}
