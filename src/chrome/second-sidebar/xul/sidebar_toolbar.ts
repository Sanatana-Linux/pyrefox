import { Div, HBox, Label, Toolbar } from "./base/elements";
import { ToolbarButton } from "./base/toolbar_button";
// ToolbarButton.setDisabled returns boolean (theme bug kept in base/), so it is not
// structurally a XULElement; the casts below are type-only.
import type { XULElement } from "./base/xul_element";
import { isLeftMouseButton } from "../utils/buttons";
import { useAvailableIcon } from "../utils/icons";

const ICONS = {
  BACK: "chrome://browser/skin/back.svg",
  FORWARD: "chrome://browser/skin/forward.svg",
  RELOAD: "chrome://global/skin/icons/reload.svg",
  HOME: "chrome://browser/skin/home.svg",
  MORE: "chrome://global/skin/icons/more.svg",
  PINNED:
    "chrome://activity-stream/content/data/content/assets/glyph-unpin-16.svg",
  PINNED_ALT: "chrome://newtab/content/data/content/assets/glyph-unpin-16.svg",
  FLOATING:
    "chrome://activity-stream/content/data/content/assets/glyph-pin-16.svg",
  FLOATING_ALT: "chrome://newtab/content/data/content/assets/glyph-pin-16.svg",
  CLOSE: "chrome://global/skin/icons/close.svg",
};

type HBoxT = InstanceType<typeof HBox>;
type LabelT = InstanceType<typeof Label>;

export class SidebarToolbar extends Toolbar {
  declare autoHideBackButton: boolean;
  declare autoHideForwardButton: boolean;
  declare backButton: ToolbarButton;
  declare forwardButton: ToolbarButton;
  declare reloadButton: ToolbarButton;
  declare homeButton: ToolbarButton;
  declare navButtons: HBoxT;
  declare toolbarTitle: LabelT;
  declare toolbarTitleWrapper: InstanceType<typeof Div>;
  declare moreButton: ToolbarButton;
  declare pinButton: ToolbarButton;
  declare closeButton: ToolbarButton;
  declare sidebarButtons: HBoxT;

  constructor() {
    super({ id: "sb2-toolbar" });
    this.setMode("icons").setAttribute("fullscreentoolbar", "true");

    // Settings
    this.autoHideBackButton = false;
    this.autoHideForwardButton = false;

    // Navigation buttons
    this.backButton = this.#createButton("Back", ICONS.BACK);
    this.forwardButton = this.#createButton("Forward", ICONS.FORWARD);
    this.reloadButton = this.#createButton("Reload", ICONS.RELOAD);
    this.homeButton = this.#createButton("Home", ICONS.HOME);
    this.navButtons = this.#createNavButtons();

    // Title
    this.toolbarTitle = this.#createToolbarTitle();
    this.toolbarTitleWrapper = this.#createToolbarTitleWrapper(
      this.toolbarTitle,
    );

    // Sidebar buttons
    this.moreButton = this.#createMenuButton("More", ICONS.MORE);
    this.pinButton = this.#createButton();
    this.closeButton = this.#createButton("Unload", ICONS.CLOSE);
    this.sidebarButtons = this.#createSidebarButtons();
  }

  /**
   *
   * @param {string} tooltipText?
   * @param {string?} iconUrl
   * @returns {ToolbarButton}
   */
  #createButton(tooltipText: string | null = null, iconUrl: string | null = null) {
    const button = new ToolbarButton({
      classList: ["sb2-toolbar-button", "toolbarbutton-1"],
    });
    // Vaporfox: the theme always set both, so the pin button (created with no
    // icon) got image="null" and Gecko tried to load chrome://browser/content/null.
    if (iconUrl) {
      button.setIcon(iconUrl);
    }
    if (tooltipText) {
      button.setTooltipText(tooltipText);
    }
    return button;
  }

  #createMenuButton(tooltipText: string, iconUrl: string) {
    return this.#createButton(tooltipText, iconUrl).setType("menu");
  }

  /**
   *
   * @returns {HBox}
   */
  #createNavButtons() {
    const toolbarButtons = new HBox({ id: "sb2-toolbar-nav-buttons" })
      .appendChild(this.backButton)
      .appendChild(this.forwardButton)
      .appendChild(this.reloadButton)
      .appendChild(this.homeButton);

    this.appendChild(toolbarButtons);
    return toolbarButtons;
  }

  #createToolbarTitle() {
    return new Label({ id: "sb2-toolbar-title" });
  }

  /**
   *
   * @param {Label} toolbarTitle
   * @returns {Div}
   */
  #createToolbarTitleWrapper(toolbarTitle: LabelT) {
    const toolbarTitleWrapper = new Div({
      id: "sb2-toolbar-title-wrapper",
    });
    toolbarTitleWrapper.appendChild(toolbarTitle);
    this.appendChild(toolbarTitleWrapper);
    return toolbarTitleWrapper;
  }

  /**
   *
   * @returns {HBox}
   */
  #createSidebarButtons() {
    const toolbarButtons = new HBox({ id: "sb2-toolbar-sidebar-buttons" })
      .appendChild(this.moreButton)
      .appendChild(this.pinButton)
      .appendChild(this.closeButton);

    this.appendChild(toolbarButtons);
    return toolbarButtons;
  }

  /**
   *
   * @param {ToolbarButton} button
   * @param {function(MouseEvent):void} callback
   * @returns {SidebarToolbar}
   */
  #addButtonClickListener(button: ToolbarButton, callback: (event: MouseEvent) => void) {
    button.addEventListener("click", (event: Event) => {
      // Vaporfox: the theme tested the function itself, so every button
      // fired on middle and right clicks too.
      if (isLeftMouseButton(event as MouseEvent)) {
        callback(event as MouseEvent);
      }
    });
    return this;
  }

  setAutoHideBackButton(value: boolean) {
    this.autoHideBackButton = value;
    return this;
  }

  getAutoHideBackButton() {
    return this.autoHideBackButton;
  }

  setAutoHideForwardButton(value: boolean) {
    this.autoHideForwardButton = value;
    return this;
  }

  getAutoHideForwardButton() {
    return this.autoHideForwardButton;
  }

  setTitle(title: string) {
    this.toolbarTitle.setText(title);
    return this;
  }

  /**
   *
   * @param {boolean} pinned
   * @returns {SidebarToolbar}
   */
  async changePinButton(pinned: boolean) {
    this.pinButton
      .setIcon(
        pinned
          ? await useAvailableIcon(ICONS.PINNED, ICONS.PINNED_ALT)
          : await useAvailableIcon(ICONS.FLOATING, ICONS.FLOATING_ALT),
      )
      .setTooltipText(pinned ? "Unpin" : "Pin");
    return this;
  }

  /**
   *
   * @param {boolean} value
   * @returns {SidebarToolbar}
   */
  toggleBackButton(value: boolean) {
    this.backButton.setDisabled(value);
    value && this.autoHideBackButton
      ? this.backButton.hide()
      : this.backButton.show();
    return this;
  }

  /**
   *
   * @param {boolean} value
   * @returns {SidebarToolbar}
   */
  toggleForwardButton(value: boolean) {
    this.forwardButton.setDisabled(value);
    value && this.autoHideForwardButton
      ? this.forwardButton.hide()
      : this.forwardButton.show();
    return this;
  }

  listenBackButtonClick(callback: (event: MouseEvent) => void) {
    return this.#addButtonClickListener(this.backButton, callback);
  }

  listenForwardButtonClick(callback: (event: MouseEvent) => void) {
    return this.#addButtonClickListener(this.forwardButton, callback);
  }

  listenReloadButtonClick(callback: (event: MouseEvent) => void) {
    return this.#addButtonClickListener(this.reloadButton, callback);
  }

  listenHomeButtonClick(callback: (event: MouseEvent) => void) {
    return this.#addButtonClickListener(this.homeButton, callback);
  }

  listenPinButtonClick(callback: (event: MouseEvent) => void) {
    return this.#addButtonClickListener(this.pinButton, callback);
  }

  listenCloseButtonClick(callback: (event: MouseEvent) => void) {
    return this.#addButtonClickListener(this.closeButton, callback);
  }
}
