import { XULElement, type XULElementParams } from "./xul_element";

interface MenuListElement extends HTMLElement {
  value: string;
  menupopup: Element;
  appendItem(label: string, value: string): void;
  removeAllItems(): void;
}

export class MenuList extends XULElement {
  constructor({ id = null, classList = [] }: Pick<XULElementParams, "id" | "classList"> = {}) {
    super({ tag: "menulist", id, classList });
  }

  setValue(value: string): this {
    (this.element as MenuListElement).value = value;
    return this;
  }

  getValue(): string {
    return (this.element as MenuListElement).value;
  }

  appendItem(label: string, value: string): this {
    (this.element as MenuListElement).appendItem(label, value);
    return this;
  }

  removeAllItems(): this {
    (this.element as MenuListElement).removeAllItems();
    return this;
  }

  getLastMenuItemXUL(): ChildNode | null {
    return (this.element as MenuListElement).menupopup.lastChild;
  }
}
