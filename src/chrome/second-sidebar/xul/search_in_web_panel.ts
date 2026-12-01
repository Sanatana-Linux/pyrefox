import { MenuItem } from "./base/elements";
import { ellipsis } from "../utils/string";

export class SearchInWebPanelMenuItem extends MenuItem {
  constructor() {
    super({ id: "context-searchinwebpanel" });
  }

  setSearchQuery(query: string) {
    this.setLabel(`Search "${ellipsis(query, 18)}" in Second Sidebar`);
    return this;
  }
}
