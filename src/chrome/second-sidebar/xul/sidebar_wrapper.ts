import { Div } from "./base/elements";

export class SidebarWrapper extends Div {
  constructor() {
    super({ id: "sb2-wrapper" });
  }

  setPosition(position: string) {
    return this.setAttribute("position", position);
  }

  getPosition() {
    return this.getAttribute("position");
  }
}
