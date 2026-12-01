import { PanelMultiView } from "./base/elements";
import { Panel } from "./base/panel";
import { PopupBody } from "./popup_body";
import { PopupFooter } from "./popup_footer";
import { PopupHeader } from "./popup_header";
import type { XULElement, XULElementParams } from "./base/xul_element";

interface PopupComposeParams {
  role?: string | null;
  title?: string | null;
  compact?: boolean;
  body?: XULElement[];
  footer?: XULElement[];
  trailing?: XULElement[];
}

/**
 * Shared scaffold for the sidebar's `sb2-popup` panels.
 *
 * Subclasses build their child elements, then call `compose(...)` to assemble
 * the standard `PanelMultiView > (PopupHeader) + PopupBody + (PopupFooter)`
 * structure. This replaces the hand-rolled assembly that was duplicated across
 * every popup.
 */
export class PopupPanel extends Panel {
  constructor({ id = null, classList = [] }: Pick<XULElementParams, "id" | "classList"> = {}) {
    super({ id, classList: ["sb2-popup", ...classList] });
    this.setType("arrow");
  }

  /**
   * Assemble the popup body/footer (and optional header).
   * @param {object} params
   * @param {string?} params.role
   * @param {string?} params.title          adds a PopupHeader when set
   * @param {boolean} params.compact
   * @param {XULElement[]} params.body
   * @param {XULElement[]} params.footer
   * @param {XULElement[]} params.trailing  extra children appended after the footer
   * @returns {PopupPanel}
   */
  compose({
    role = null,
    title = null,
    compact = false,
    body = [],
    footer = [],
    trailing = [],
  }: PopupComposeParams = {}): this {
    if (role !== null) {
      this.setRole(role);
    }
    const bodyElement = new PopupBody({ compact }).appendChildren(...body);
    const footerElement = footer.length
      ? new PopupFooter().appendChildren(...footer)
      : null;
    this.appendChild(
      new PanelMultiView().appendChildren(
        ...(title !== null ? [new PopupHeader(title)] : []),
        bodyElement,
        ...(footerElement ? [footerElement] : []),
        ...trailing,
      ),
    );
    return this;
  }
}
