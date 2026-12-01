import { MenuItem } from "./base/elements";

export class OpenLinkAsTempWebPanelMenuItem extends MenuItem {
  constructor() {
    super({ id: "context-openlinkastempwebpanel" });
    this.setLabel("Preview Link in Second Sidebar");
  }
}
