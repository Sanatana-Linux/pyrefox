import { Div, Span } from "./base/elements";

export class NotificationBadge extends Div {
  declare span: InstanceType<typeof Span>;

  constructor() {
    super({ classList: ["sb2-notification-badge"] });
    this.span = new Span();
    this.appendChild(this.span);
  }

  /**
   *
   * @param {number?} value
   * @returns {NotificationBadge}
   */
  setValue(value: number | null) {
    if (value && value > 0) {
      this.setAttribute("value", value);
      if (value < 100) {
        // textContent stringifies a number the same way String() does.
        this.span.setText(String(value)).setFontSize("80%");
      } else {
        this.span.setText("99+").setFontSize("60%");
      }
    } else {
      this.removeAttribute("value");
    }
    return this;
  }
}
