import { XULElement, type XULElementParams } from "./xul_element";

export class ToolbarButton extends XULElement {
  constructor({
    id = null,
    classList = [],
    element,
  }: Pick<XULElementParams, "id" | "classList" | "element"> = {}) {
    super({ tag: "toolbarbutton", id, classList, element });
  }

  setIcon(url: string): this {
    return this.setAttribute("image", url);
  }

  getIcon(): string | null {
    return this.getAttribute("image");
  }

  setLabel(text: string): this {
    this.setAttribute("label", text);
    return this;
  }

  // Vaporfox: the theme returned true here, which broke chaining.
  setBadged(value: boolean): this {
    if (value) {
      this.setAttribute("badged", true);
    } else {
      this.removeAttribute("badged");
    }
    return this;
  }

  setType(value: string): this {
    return this.setAttribute("type", value);
  }

  setTooltipText(text: string): this {
    return this.setAttribute("tooltiptext", text);
  }

  isOpen(): boolean {
    return this.getAttributeBool("open");
  }

  setOpen(value: boolean): this {
    if (value) {
      this.setAttribute("open", value);
    } else {
      this.removeAttribute("open");
    }
    return this;
  }

  setUnloaded(value: boolean): this {
    if (value) {
      this.setAttribute("unloaded", value);
    } else {
      this.removeAttribute("unloaded");
    }
    return this;
  }

  // Vaporfox: the theme returned true here, which broke chaining.
  setDisabled(value: boolean): this {
    if (value) {
      this.setAttribute("disabled", true);
    } else {
      this.removeAttribute("disabled");
    }
    return this;
  }

  isDisabled(): boolean {
    return this.getAttributeBool("disabled");
  }

  // Vaporfox: the theme returned true here, which broke chaining.
  setChecked(value: boolean): this {
    if (value) {
      this.setAttribute("checked", true);
    } else {
      this.removeAttribute("checked");
    }
    return this;
  }

  isChecked(): boolean {
    return this.getAttributeBool("checked");
  }

  getImageXUL(): Element | null {
    return this.element.querySelector("image");
  }

  getBadgeStackXUL(): Element | null {
    return this.element.querySelector(".toolbarbutton-badge-stack");
  }
}
