import { Header, ToolbarSeparator, VBox } from "./base/elements";

export class PopupHeader extends VBox {
  constructor(text: string) {
    super({ classList: ["sb2-popup-header"] });
    this.appendChildren(new Header(1).setText(text), new ToolbarSeparator());
  }
}
