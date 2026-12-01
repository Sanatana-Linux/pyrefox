import { MenuSeparator } from "./base/elements";
import { PopupPanel } from "./popup_panel";
import { ToolbarButton } from "./base/toolbar_button"; // eslint-disable-line no-unused-vars
import { WebPanelSettings } from "../settings/web_panel_settings"; // eslint-disable-line no-unused-vars
import { onLeftClick } from "../utils/buttons";
import {
  createPopupSet,
  createSubviewButton,
  createSubviewIconicButton,
  createZoomButtons,
  updateZoomButtons,
} from "../utils/xul";

const ICONS = {
  CHECK: "chrome://global/skin/icons/check.svg",
  CLOSE: "chrome://global/skin/icons/close.svg",
  MINUS: "chrome://global/skin/icons/minus.svg",
  PLUS: "chrome://global/skin/icons/plus.svg",
};

// The WebPanelSettings fields this popup reads.
interface MoreSettings {
  uuid: string;
  mobile: boolean;
  temporary: boolean;
  alwaysOnTop: boolean;
  zoom: number;
}

export class WebPanelPopupMore extends PopupPanel {
  declare openInNewTabButton: ToolbarButton;
  declare copyPageUrlButton: ToolbarButton;
  declare temporaryButton: ToolbarButton;
  declare mobileButton: ToolbarButton;
  declare alwaysOnTopButton: ToolbarButton;
  declare zoomOutButton: ToolbarButton;
  declare zoomInButton: ToolbarButton;
  declare resetZoomButton: ToolbarButton;
  declare settings: WebPanelSettings & MoreSettings;

  constructor() {
    super({ id: "sb2-web-panel-more" });

    this.openInNewTabButton = createSubviewButton("Open in New Tab");
    this.copyPageUrlButton = createSubviewButton("Copy Page URL");
    this.temporaryButton = this.#createFlagButton("Temporary");
    this.mobileButton = this.#createFlagButton("Mobile View");
    this.alwaysOnTopButton = this.#createFlagButton("Always On Top");
    // Vaporfox: the theme passed the tooltip as a bare string, so it was dropped.
    this.zoomOutButton = createSubviewIconicButton(ICONS.MINUS, { tooltipText: "Zoom Out" });
    this.zoomInButton = createSubviewIconicButton(ICONS.PLUS, { tooltipText: "Zoom In" });
    this.resetZoomButton = createSubviewButton("100%", {
      id: "sb2-zoom-button",
      tooltipText: "Reset Zoom",
    });

    this.compose({
      compact: true,
      body: [
        createPopupSet("", [
          this.openInNewTabButton,
          this.copyPageUrlButton,
          this.mobileButton,
          new MenuSeparator(),
          this.alwaysOnTopButton,
          new MenuSeparator(),
          this.temporaryButton,
          new MenuSeparator(),
          createZoomButtons(
            this.zoomOutButton,
            this.resetZoomButton,
            this.zoomInButton,
          ),
        ]),
      ],
    });
  }

  /**
   *
   * @param {function(MouseEvent):void} callback
   */
  listenPopupShowing(callback: (event: Event) => void) {
    this.addEventListener("popupshowing", (event: Event) => {
      callback(event);
    });
  }

  /**
   *
   * @param {function(string):void} callback
   */
  listenOpenInNewTabButtonClick(callback: (event: MouseEvent, uuid: string) => void) {
    onLeftClick(this.openInNewTabButton, (event: MouseEvent) => {
      callback(event, this.settings.uuid);
    });
  }

  /**
   *
   * @param {function(string):void} callback
   */
  listenCopyPageUrlButtonClick(callback: (uuid: string) => void) {
    onLeftClick(this.copyPageUrlButton, () => {
      callback(this.settings.uuid);
    });
  }

  listenMobileButtonClick(callback: (uuid: string, checked: boolean) => void) {
    this.#listenFlagButtonClick(this.mobileButton, callback);
  }

  listenTemporaryButtonClick(callback: (uuid: string, checked: boolean) => void) {
    this.#listenFlagButtonClick(this.temporaryButton, callback);
  }

  listenAlwaysOnTopButtonClick(callback: (uuid: string, checked: boolean) => void) {
    this.#listenFlagButtonClick(this.alwaysOnTopButton, callback);
  }

  #createFlagButton(label: string) {
    return createSubviewButton(label).setAttribute("role", "checkbox");
  }

  /**
   *
   * @param {ToolbarButton} button
   * @param {function(string, boolean):void} callback
   */
  #listenFlagButtonClick(
    button: ToolbarButton,
    callback: (uuid: string, checked: boolean) => void,
  ) {
    onLeftClick(button, () => {
      const checked = !button.isChecked();
      this.#setFlagButtonChecked(button, checked);
      callback(this.settings.uuid, checked);
    });
  }

  /**
   *
   * @param {ToolbarButton} button
   * @param {boolean} checked
   */
  #setFlagButtonChecked(button: ToolbarButton, checked: boolean) {
    button.setChecked(checked);
    button.setAttribute("aria-checked", checked);
    button.setIcon(checked ? ICONS.CHECK : ICONS.CLOSE);
  }

  /**
   *
   * @param {function(string):number} callback
   */
  listenZoomInButtonClick(callback: (uuid: string) => number) {
    onLeftClick(this.zoomInButton, () => {
      const zoom = callback(this.settings.uuid);
      this.#updateZoomButtons(zoom);
    });
  }

  /**
   *
   * @param {function(string):number} callback
   */
  listenZoomOutButtonClick(callback: (uuid: string) => number) {
    onLeftClick(this.zoomOutButton, () => {
      const zoom = callback(this.settings.uuid);
      this.#updateZoomButtons(zoom);
    });
  }

  /**
   *
   * @param {function(string):number} callback
   */
  listenResetZoomButtonClick(callback: (uuid: string) => number) {
    onLeftClick(this.resetZoomButton, () => {
      const zoom = callback(this.settings.uuid);
      this.#updateZoomButtons(zoom);
    });
  }

  /**
   *
   * @param {number} zoom
   */
  #updateZoomButtons(zoom: number) {
    updateZoomButtons(
      zoom,
      this.zoomOutButton,
      this.resetZoomButton,
      this.zoomInButton,
    );
  }

  /**
   *
   * @param {WebPanelSettings} settings
   */
  setDefaults(settings: WebPanelSettings & MoreSettings) {
    this.#setFlagButtonChecked(this.mobileButton, settings.mobile);
    this.#setFlagButtonChecked(this.temporaryButton, settings.temporary);
    this.#setFlagButtonChecked(this.alwaysOnTopButton, settings.alwaysOnTop);
    this.#updateZoomButtons(settings.zoom);

    this.settings = settings;
  }
}
