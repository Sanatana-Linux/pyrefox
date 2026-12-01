import { Label } from "./base/elements";
import { Tooltip } from "./base/tooltip";

export class WebPanelTooltip extends Tooltip {
  declare titleLabel: InstanceType<typeof Label>;
  declare urlLabel: InstanceType<typeof Label>;

  constructor() {
    super({
      id: "sb2-web-panel-tooltip",
    });

    this.titleLabel = new Label({
      id: "sb2-web-panel-tooltip-title",
    });
    this.urlLabel = new Label({
      id: "sb2-web-panel-tooltip-url",
    });

    this.#compose();
  }

  #compose() {
    this.appendItems(this.titleLabel, this.urlLabel);
  }

  setTitle(title: string) {
    this.titleLabel.setText(title);
    return this;
  }

  setUrl(url: string) {
    this.urlLabel.setText(url);
    return this;
  }

  /**
   *
   * @returns {WebPanelTooltip}
   */
  hideContent() {
    this.titleLabel.hide();
    this.urlLabel.hide();
    return this;
  }

  showTitle() {
    this.titleLabel.show();
    return this;
  }

  showUrl() {
    this.urlLabel.show();
    return this;
  }
}
