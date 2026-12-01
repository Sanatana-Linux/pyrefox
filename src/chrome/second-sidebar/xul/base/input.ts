import { XULElement, type XULElementParams } from "./xul_element";

export class Input extends XULElement {
  constructor({ id = null, classList = [] }: Pick<XULElementParams, "id" | "classList"> = {}) {
    super({ tag: "input", id, classList, isXUL: false });
  }

  setType(type: string): this {
    (this.element as HTMLInputElement).type = type;
    return this;
  }

  setValue(value: string): this {
    (this.element as HTMLInputElement).value = value;
    return this;
  }

  getValue(): string {
    return (this.element as HTMLInputElement).value;
  }

  setBackgroundImage(image: string): this {
    this.element.style.backgroundImage = `url("${image}")`;
    return this;
  }

  setPlaceholder(placeholder: string): this {
    (this.element as HTMLInputElement).placeholder = placeholder;
    return this;
  }
}
