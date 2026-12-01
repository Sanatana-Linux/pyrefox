import { Div } from "./base/elements";

export class SidebarResizer extends Div {
  constructor(type: string) {
    super({ classList: ["sb2-resizer"] });
    this.setAttribute("type", type);
  }
}
