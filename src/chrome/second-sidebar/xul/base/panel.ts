import { XULElement, type XULElementParams } from "./xul_element";
// Type-only: the theme imported Widget at runtime without using it.
import type { Widget } from "./widget";

// XUL <panel> popup API (nsXULPopupElement).
interface PanelElement extends HTMLElement {
  state: string;
  hidePopup(): void;
  openPopup(anchor: Element | null | undefined, position: string): void;
  openPopupAtScreen(screenX: number, screenY: number): void;
  moveToAnchor(anchor: Element | null | undefined, position: string): void;
}

export class Panel extends XULElement {
  constructor({ id = null, classList = [] }: Pick<XULElementParams, "id" | "classList"> = {}) {
    super({ tag: "panel", id, classList: [...classList, "panel-no-padding"] });
    this.setAttribute("level", "top");
  }

  setType(type: string): this {
    return this.setAttribute("type", type);
  }

  setRole(role: string): this {
    return this.setAttribute("role", role);
  }

  hidePopup(): this {
    (this.element as PanelElement).hidePopup();
    return this;
  }

  openPopup(target: XULElement | Widget, position: string = "start_before"): this {
    (this.element as PanelElement).openPopup(target.getXUL(), position);
    return this;
  }

  openPopupAtScreen(screenX: number, screenY: number): this {
    (this.element as PanelElement).openPopupAtScreen(screenX, screenY);
    return this;
  }

  moveToAnchor(target: XULElement | Widget, position: string = "start_before"): this {
    (this.element as PanelElement).moveToAnchor(target.getXUL(), position);
    return this;
  }

  isPanelOpen(): boolean {
    return this.getAttributeBool("panelopen");
  }

  getState(): string {
    return (this.element as PanelElement).state;
  }
}
