import { Splitter } from "./base/elements";

export class SidebarSplitter extends Splitter {
  // The theme's subclasses pass { id }, but this constructor has always ignored it.
  // The parameter is accepted and left unused so the runtime behaviour stays the same.
  constructor(_params?: { id?: string }) {
    super({ id: "sb2-splitter", classList: ["sidebar-splitter"] });
    this.setResizeBefore("sibling").setResizeAfter("none").hide();
  }
}
