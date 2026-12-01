import { BrowserElements } from "../browser_elements";
import { Div, Toggle, ToolbarSeparator, VBox } from "./base/elements";
import { PopupDiscardConfirmation } from "./popup_discard_confirmation";
import { PopupPanel } from "./popup_panel";
import { SidebarControllers } from "../sidebar_controllers";
import { WebPanelController } from "../controllers/web_panel";
import { fetchIconURL } from "../utils/icons";
import { isLeftMouseButton } from "../utils/buttons";
import {
  applyContainerColor,
  fillContainerMenuList,
} from "../utils/containers";
import {
  createCancelButton,
  createInput,
  createMenuList,
  createPopupGroup,
  createPopupRow,
  createPopupSet,
  createSaveButton,
  createSubviewButton,
  createSubviewIconicButton,
  createZoomButtons,
  updateZoomButtons,
} from "../utils/xul";


const ICONS = {
  UNDO: "chrome://global/skin/icons/undo.svg",
  MINUS: "chrome://global/skin/icons/minus.svg",
  PLUS: "chrome://global/skin/icons/plus.svg",
};

const SECOND = 1000;
const MINUTE = 60 * SECOND;

type ToggleT = InstanceType<typeof Toggle>;
type InputT = ReturnType<typeof createInput>;
type MenuListT = ReturnType<typeof createMenuList>;
type ButtonT = ReturnType<typeof createSubviewIconicButton>;
type Flag = (uuid: string, value: boolean) => void;
type Choice = (uuid: string, value: string) => void;

interface EditCallbacks {
  // Reverters call these without a timeout, so it is optional.
  url: (uuid: string, url: string, timeout?: number) => void;
  title: (uuid: string, dynamic: boolean, title: string) => void;
  faviconURL: (uuid: string, dynamic: boolean, url: string, timeout?: number) => void;
  selectorEnabled: Flag;
  selector: (uuid: string, selector: string, timeout?: number) => void;
  mobile: Flag;
  alwaysOnTop: Flag;
  pinned: Flag;
  anchor: Choice;
  offsetXType: Choice;
  offsetYType: Choice;
  widthType: Choice;
  heightType: Choice;
  userContextId: (uuid: string, value: string | number) => void;
  temporary: Flag;
  loadOnStartup: Flag;
  loadLastUrl: Flag;
  unloadOnClose: Flag;
  shortcut: Choice;
  hideToolbar: Flag;
  hideSoundIcon: Flag;
  hideNotificationBadge: Flag;
  periodicReload: (uuid: string, value: number) => void;
  zoomOut: (uuid: string) => number;
  zoomIn: (uuid: string) => number;
  zoom: (uuid: string, value: number) => number;
}

export class WebPanelPopupEdit extends PopupPanel {
  declare urlInput: InputT;
  declare dynamicTitleToggle: ToggleT;
  declare titleInput: InputT;
  declare titleResetButton: ButtonT;
  declare dynamicFaviconToggle: ToggleT;
  declare faviconURLInput: InputT;
  declare faviconResetButton: ButtonT;
  declare alwaysOnTopToggle: ToggleT;
  declare selectorToggle: ToggleT;
  declare selectorInput: InputT;
  declare pinnedMenuList: MenuListT;
  declare floatingAnchorMenuList: MenuListT;
  declare offsetXTypeMenuList: MenuListT;
  declare offsetYTypeMenuList: MenuListT;
  declare widthTypeMenuList: MenuListT;
  declare heightTypeMenuList: MenuListT;
  declare containerMenuList: MenuListT;
  declare temporaryToggle: ToggleT;
  declare mobileToggle: ToggleT;
  declare loadOnStartupToggle: ToggleT;
  declare loadLastUrlToggle: ToggleT;
  declare unloadOnCloseToggle: ToggleT;
  declare shortcutInput: InputT;
  declare shortcutResetButton: ButtonT;
  declare hideToolbarToggle: ToggleT;
  declare hideSoundIconToggle: ToggleT;
  declare hideNotificationBadgeToggle: ToggleT;
  declare periodicReloadMenuList: MenuListT;
  declare zoomOutButton: ButtonT;
  declare resetZoomButton: ButtonT;
  declare zoomInButton: ButtonT;
  declare cancelButton: ReturnType<typeof createCancelButton>;
  declare saveButton: ReturnType<typeof createSaveButton>;
  declare discardConfirmation: PopupDiscardConfirmation;
  declare backdrop: InstanceType<typeof VBox>;
  declare zoom: number;
  declare faviconRequestId: number;
  declare faviconRequestPending: boolean;
  declare applyingFaviconRequest: boolean;
  declare editSessionActive: boolean;
  declare uuid: string;
  declare webPanelController: WebPanelController;
  declare settings: ReturnType<WebPanelController["dumpSettings"]>;
  declare closeOnPopupHidden: ((event: Event) => void) | null;
  declare escapeOnKeyDown: ((event: KeyboardEvent) => void) | null;
  declare onUrlChange: EditCallbacks["url"];
  declare onTitleChange: EditCallbacks["title"];
  declare onFaviconURLChange: EditCallbacks["faviconURL"];
  declare onSelectorEnabledChange: EditCallbacks["selectorEnabled"];
  declare onSelectorChange: EditCallbacks["selector"];
  declare onTemporaryChange: EditCallbacks["temporary"];
  declare onMobileChange: EditCallbacks["mobile"];
  declare onPinnedChange: EditCallbacks["pinned"];
  declare onAlwaysOnTopChange: EditCallbacks["alwaysOnTop"];
  declare onFloatingAnchorChange: EditCallbacks["anchor"];
  declare onOffsetXTypeChange: EditCallbacks["offsetXType"];
  declare onOffsetYTypeChange: EditCallbacks["offsetYType"];
  declare onWidthTypeChange: EditCallbacks["widthType"];
  declare onHeightTypeChange: EditCallbacks["heightType"];
  declare onUserContextIdChange: EditCallbacks["userContextId"];
  declare onLoadOnStartupChange: EditCallbacks["loadOnStartup"];
  declare onLoadLastUrlChange: EditCallbacks["loadLastUrl"];
  declare onUnloadOnCloseChange: EditCallbacks["unloadOnClose"];
  declare onShortcutChange: EditCallbacks["shortcut"];
  declare onHideToolbar: EditCallbacks["hideToolbar"];
  declare onHideSoundIcon: EditCallbacks["hideSoundIcon"];
  declare onHideNotificationBadge: EditCallbacks["hideNotificationBadge"];
  declare onPeriodicReload: EditCallbacks["periodicReload"];
  declare onZoomOut: EditCallbacks["zoomOut"];
  declare onZoomIn: EditCallbacks["zoomIn"];
  declare onZoom: EditCallbacks["zoom"];

  constructor() {
    super({
      id: "sb2-web-panel-edit",
      classList: ["sb2-popup-with-header"],
    });
    this.setRole("group")
      .setAttribute("no-open-on-anchor", "true")
      .setAttribute("noautohide", "true")
      .setAttribute("consumeoutsideclicks", "false")
      .setAttribute("level", "parent");

    this.urlInput = createInput({ placeholder: "URL" });
    this.dynamicTitleToggle = new Toggle({
      id: "sb2-popup-dynamic-title-toggle",
    });
    this.titleInput = createInput({ placeholder: "Title" });
    this.titleResetButton = createSubviewIconicButton(ICONS.UNDO, {
      tooltipText: "Reset title",
    });
    this.dynamicFaviconToggle = new Toggle({
      id: "sb2-popup-dynamic-favicon-toggle",
    });
    this.faviconURLInput = createInput({ placeholder: "Favicon URL" });
    this.faviconResetButton = createSubviewIconicButton(ICONS.UNDO, {
      tooltipText: "Request favicon",
    });
    this.alwaysOnTopToggle = new Toggle({
      id: "sb2-popup-always-on-top-toggle",
    });
    this.selectorToggle = new Toggle({ id: "sb2-popup-css-selector-toggle" });
    this.selectorInput = createInput({
      id: "sb2-popup-css-selector-input",
      placeholder: ".class-name, #id, tag-name, etc",
    });
    this.pinnedMenuList = this.#createPinTypeMenuList();
    this.floatingAnchorMenuList = this.#createFloatingAnchorMenuList();
    this.offsetXTypeMenuList = this.#createDimensionTypeMenuList();
    this.offsetYTypeMenuList = this.#createDimensionTypeMenuList();
    this.widthTypeMenuList = this.#createDimensionTypeMenuList();
    this.heightTypeMenuList = this.#createDimensionTypeMenuList();
    this.containerMenuList = createMenuList({ id: "sb2-container-menu-list" });
    this.temporaryToggle = new Toggle();
    this.mobileToggle = new Toggle();
    this.loadOnStartupToggle = new Toggle();
    this.loadLastUrlToggle = new Toggle();
    this.unloadOnCloseToggle = new Toggle();
    this.shortcutInput = createInput({
      placeholder: "Click here and press keys...",
    });
    this.shortcutResetButton = createSubviewIconicButton(ICONS.UNDO, {
      tooltipText: "Reset shortcut",
    });
    this.hideToolbarToggle = new Toggle();
    this.hideSoundIconToggle = new Toggle();
    this.hideNotificationBadgeToggle = new Toggle();
    this.periodicReloadMenuList = this.#createPeriodicReloadMenuList();
    this.zoomOutButton = createSubviewIconicButton(ICONS.MINUS, {
      tooltipText: "Zoom Out",
    });
    this.resetZoomButton = createSubviewButton("100%", {
      id: "sb2-zoom-button",
      tooltipText: "Reset Zoom",
    });
    this.zoomInButton = createSubviewIconicButton(ICONS.PLUS, {
      tooltipText: "Zoom In",
    });
    this.cancelButton = createCancelButton();
    this.saveButton = createSaveButton();
    this.discardConfirmation = new PopupDiscardConfirmation({
      onDiscard: () => this.#discardChangesAndClose(),
    });
    this.backdrop = new VBox({ id: "sb2-web-panel-edit-backdrop" }).hide();
    this.#setupListeners();
    this.#compose();
    BrowserElements.root.appendChild(this.backdrop);

    this.zoom = 1;
    this.faviconRequestId = 0;
    this.faviconRequestPending = false;
    this.applyingFaviconRequest = false;
    this.editSessionActive = false;
  }

  #setupListeners() {
    this.urlInput.addEventListener("input", () => this.#cancelFaviconRequest());
    this.faviconURLInput.addEventListener("input", () => {
      if (!this.applyingFaviconRequest) {
        this.#cancelFaviconRequest();
      }
    });

    this.backdrop.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    this.backdrop.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isLeftMouseButton(event as MouseEvent)) {
        this.#requestClose();
      }
    });
    this.backdrop.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });

    this.addEventListener("popupshown", (event) => {
      if (event.target === this.getXUL()) {
        this.backdrop.show();
        SidebarControllers.webPanelsShortcuts.disable();
      }
    });
    this.addEventListener("popuphidden", (event) => {
      if (event.target === this.getXUL()) {
        this.backdrop.hide();
        SidebarControllers.webPanelsShortcuts.enable();
      }
    });

    this.titleResetButton.addEventListener("click", (event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        this.titleInput
          // The theme passes the title through unchanged; cast is type-only.
          .setValue(this.webPanelController.getTabTitle() as string)
          .dispatchEvent(new Event("input", { bubbles: true }));
      }
    });

    this.faviconResetButton.addEventListener("click", async (event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        const requestId = ++this.faviconRequestId;
        this.faviconRequestPending = true;
        this.saveButton.setAttribute("disabled", true);
        try {
          const faviconURL = await fetchIconURL(this.urlInput.getValue());
          if (requestId !== this.faviconRequestId) {
            return;
          }
          this.applyingFaviconRequest = true;
          try {
            this.faviconURLInput
              .setValue(faviconURL)
              .dispatchEvent(new Event("input", { bubbles: true }));
          } finally {
            this.applyingFaviconRequest = false;
          }
        } catch (error) {
          if (requestId === this.faviconRequestId) {
            console.error("Failed to request favicon:", error);
          }
        } finally {
          if (requestId === this.faviconRequestId) {
            this.faviconRequestPending = false;
            this.saveButton.removeAttribute("disabled");
          }
        }
      }
    });

    this.shortcutResetButton.addEventListener("click", (event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        this.shortcutInput
          .setValue("")
          .removeAttribute("error")
          .dispatchEvent(new Event("input", { bubbles: true }));
      }
    });

    this.shortcutInput.addEventListener("keypress", (e: Event) => {
      const event = e as KeyboardEvent;
      event.preventDefault();

      const parts =
        SidebarControllers.webPanelsShortcuts.getShortcutPartsFromEvent(event);
      const shortcut = parts.join("+");
      const isBisy =
        SidebarControllers.webPanelsShortcuts.isWebPanelShortcutBusy(
          this.uuid,
          shortcut,
          event,
        );

      if (isBisy) {
        this.shortcutInput
          .setValue(`Shortcut ${shortcut} is busy`)
          .setAttribute("error", true)
          .dispatchEvent(new Event("error", { bubbles: true }));
        return;
      }

      this.shortcutInput.removeAttribute("error");
      this.shortcutInput
        .setValue(parts.join("+"))
        .dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  /**
   *
   * @returns {MenuList}
   */
  #createPinTypeMenuList() {
    const pinTypeMenuList = createMenuList({
      id: "sb2-popup-pin-type-menu-list",
    });
    // The theme stores booleans; XUL stringifies them. Casts are type-only.
    pinTypeMenuList.appendItem("Pinned", true as unknown as string);
    pinTypeMenuList.appendItem("Floating", false as unknown as string);
    return pinTypeMenuList;
  }

  /**
   *
   * @returns {MenuList}
   */
  #createFloatingAnchorMenuList() {
    const menuList = createMenuList();
    menuList.appendItem("Default", "default");
    menuList.appendItem("Top-left", "topleft");
    menuList.appendItem("Top-right", "topright");
    menuList.appendItem("Bottom-left", "bottomleft");
    menuList.appendItem("Bottom-right", "bottomright");
    menuList.appendItem("Center", "center");
    return menuList;
  }

  /**
   *
   * @returns {MenuList}
   */
  #createDimensionTypeMenuList() {
    const menuList = createMenuList();
    menuList.appendItem("Absolute", "absolute");
    menuList.appendItem("Relative", "relative");
    return menuList;
  }

  /**
   *
   * @returns {MenuList}
   */
  #createPeriodicReloadMenuList() {
    const menuList = createMenuList();
    menuList.appendItem("Never", 0 as unknown as string);
    menuList.appendItem("5 seconds", 5 * SECOND as unknown as string);
    menuList.appendItem("10 seconds", 10 * SECOND as unknown as string);
    menuList.appendItem("30 seconds", 30 * SECOND as unknown as string);
    menuList.appendItem("1 minute", MINUTE as unknown as string);
    menuList.appendItem("2 minutes", 2 * MINUTE as unknown as string);
    menuList.appendItem("5 minutes", 5 * MINUTE as unknown as string);
    menuList.appendItem("10 minutes", 10 * MINUTE as unknown as string);
    menuList.appendItem("30 minutes", 30 * MINUTE as unknown as string);
    menuList.appendItem("60 minutes", 60 * MINUTE as unknown as string);
    menuList.appendItem("90 minutes", 90 * MINUTE as unknown as string);
    return menuList;
  }

  #compose() {
    this.compose({
      title: "Edit Web Panel",
      body: [
        createPopupSet("", [
          createPopupRow(this.urlInput),
          new ToolbarSeparator(),
          createPopupGroup("Multi-Account Container", this.containerMenuList),
          new ToolbarSeparator(),
          createPopupGroup("Temporary", this.temporaryToggle),
          new ToolbarSeparator(),
          createPopupGroup("Mobile View", this.mobileToggle),
          new ToolbarSeparator(),
          createPopupGroup(
            "Zoom",
            createZoomButtons(
              this.zoomOutButton,
              this.resetZoomButton,
              this.zoomInButton,
            ),
          ),
        ]),
        createPopupSet("Title", [
          createPopupGroup("Dynamic", this.dynamicTitleToggle),
          new Div({ id: "sb2-popup-title-items" }).appendChildren(
            new ToolbarSeparator(),
            createPopupRow(this.titleInput, this.titleResetButton),
          ),
        ]),
        createPopupSet("Favicon", [
          createPopupGroup("Dynamic", this.dynamicFaviconToggle),
          new Div({ id: "sb2-popup-favicon-items" }).appendChildren(
            new ToolbarSeparator(),
            createPopupRow(this.faviconURLInput, this.faviconResetButton),
          ),
        ]),
        createPopupSet("Position and size", [
          createPopupGroup("Mode", this.pinnedMenuList),
          new Div({
            id: "sb2-popup-floating-items",
          }).appendChildren(
            new ToolbarSeparator(),
            createPopupGroup("Always on top", this.alwaysOnTopToggle),
            new ToolbarSeparator(),
            createPopupGroup("Position anchor", this.floatingAnchorMenuList),
            new ToolbarSeparator(),
            createPopupGroup("Horizontal offset", this.offsetXTypeMenuList),
            new ToolbarSeparator(),
            createPopupGroup("Vertical offset", this.offsetYTypeMenuList),
            new ToolbarSeparator(),
            createPopupGroup("Width", this.widthTypeMenuList),
            new ToolbarSeparator(),
            createPopupGroup("Height", this.heightTypeMenuList),
          ),
        ]),
        createPopupSet("Loading", [
          createPopupGroup(
            "Load into memory at startup",
            this.loadOnStartupToggle,
          ),
          new ToolbarSeparator(),
          createPopupGroup("Restore last opened page", this.loadLastUrlToggle),
          new ToolbarSeparator(),
          createPopupGroup(
            "Unload from memory after closing",
            this.unloadOnCloseToggle,
          ),
          new ToolbarSeparator(),
          createPopupGroup("Periodic reload", this.periodicReloadMenuList),
        ]),
        createPopupSet("Keyboard shortcut", [
          createPopupRow(this.shortcutInput, this.shortcutResetButton),
        ]),
        createPopupSet("CSS selector", [
          createPopupGroup("Enable", this.selectorToggle),
          new Div({ id: "sb2-popup-css-selector-items" }).appendChildren(
            new ToolbarSeparator(),
            createPopupRow(this.selectorInput),
          ),
        ]),
        createPopupSet("Hide elements", [
          createPopupGroup("Hide toolbar", this.hideToolbarToggle),
          new ToolbarSeparator(),
          createPopupGroup("Hide sound icon", this.hideSoundIconToggle),
          new ToolbarSeparator(),
          createPopupGroup(
            "Hide notification badge",
            this.hideNotificationBadgeToggle,
          ),
        ]),
      ],
      footer: [this.cancelButton, this.saveButton],
      trailing: [this.discardConfirmation],
    });
  }

  /**
   *
   * @param {object} callbacks
   * @param {function(string, string, number):void} callbacks.url
   * @param {function(string, boolean string):void} callbacks.title
   * @param {function(string, boolean, string, number):void} callbacks.faviconURL
   * @param {function(string, boolean):void} callbacks.selectorEnabled
   * @param {function(string, string, number):void} callbacks.selector
   * @param {function(string, boolean):void} callbacks.mobile
   * @param {function(string, boolean):void} callbacks.pinned
   * @param {function(string, boolean):void} callbacks.alwaysOnTop
   * @param {function(string, string):void} callbacks.anchor
   * @param {function(string, string):void} callbacks.offsetXType
   * @param {function(string, string):void} callbacks.offsetYType
   * @param {function(string, string):void} callbacks.widthType
   * @param {function(string, string):void} callbacks.heightType
   * @param {function(string, string):void} callbacks.userContextId
   * @param {function(string, boolean):void} callbacks.temporary
   * @param {function(string, boolean):void} callbacks.loadOnStartup
   * @param {function(string, boolean):void} callbacks.loadLastUrl
   * @param {function(string, boolean):void} callbacks.unloadOnClose
   * @param {function(string, string):void} callbacks.shortcut
   * @param {function(string, boolean):void} callbacks.hideToolbar
   * @param {function(string, boolean):void} callbacks.hideSoundIcon
   * @param {function(string, boolean):void} callbacks.hideNotificationBadge
   * @param {function(string, number):void} callbacks.periodicReload
   * @param {function(string):number} callbacks.zoomOut
   * @param {function(string):number} callbacks.zoomIn
   * @param {function(string, number):number} callbacks.zoom
   */
  listenChanges({
    url,
    title,
    faviconURL,
    selectorEnabled,
    selector,
    mobile,
    alwaysOnTop,
    pinned,
    anchor,
    offsetXType,
    offsetYType,
    widthType,
    heightType,
    userContextId,
    temporary,
    loadOnStartup,
    loadLastUrl,
    unloadOnClose,
    shortcut,
    hideToolbar,
    hideSoundIcon,
    hideNotificationBadge,
    periodicReload,
    zoomOut,
    zoomIn,
    zoom,
  }: EditCallbacks) {
    this.onUrlChange = url;
    this.onTitleChange = title;
    this.onFaviconURLChange = faviconURL;
    this.onSelectorEnabledChange = selectorEnabled;
    this.onSelectorChange = selector;
    this.onTemporaryChange = temporary;
    this.onMobileChange = mobile;
    this.onPinnedChange = pinned;
    this.onAlwaysOnTopChange = alwaysOnTop;
    this.onFloatingAnchorChange = anchor;
    this.onOffsetXTypeChange = offsetXType;
    this.onOffsetYTypeChange = offsetYType;
    this.onWidthTypeChange = widthType;
    this.onHeightTypeChange = heightType;
    this.onUserContextIdChange = userContextId;
    this.onLoadOnStartupChange = loadOnStartup;
    this.onLoadLastUrlChange = loadLastUrl;
    this.onUnloadOnCloseChange = unloadOnClose;
    this.onShortcutChange = shortcut;
    this.onHideToolbar = hideToolbar;
    this.onHideSoundIcon = hideSoundIcon;
    this.onHideNotificationBadge = hideNotificationBadge;
    this.onPeriodicReload = periodicReload;
    this.onZoomOut = zoomOut;
    this.onZoomIn = zoomIn;
    this.onZoom = zoom;

    this.urlInput.addEventListener("input", () => {
      url(this.settings.uuid, this.urlInput.getValue(), 1000);
    });
    this.dynamicTitleToggle.addEventListener("toggle", () => {
      title(
        this.settings.uuid,
        this.dynamicTitleToggle.getPressed(),
        this.titleInput.getValue(),
      );
    });
    this.titleInput.addEventListener("input", () => {
      title(
        this.settings.uuid,
        this.dynamicTitleToggle.getPressed(),
        this.titleInput.getValue(),
      );
    });
    this.dynamicFaviconToggle.addEventListener("toggle", () => {
      faviconURL(
        this.settings.uuid,
        this.dynamicFaviconToggle.getPressed(),
        this.faviconURLInput.getValue(),
        1000,
      );
    });
    this.faviconURLInput.addEventListener("input", () => {
      faviconURL(
        this.settings.uuid,
        this.dynamicFaviconToggle.getPressed(),
        this.faviconURLInput.getValue(),
        1000,
      );
    });
    this.selectorToggle.addEventListener("toggle", () => {
      selectorEnabled(this.settings.uuid, this.selectorToggle.getPressed());
    });
    this.selectorInput.addEventListener("input", () => {
      selector(this.settings.uuid, this.selectorInput.getValue(), 1000);
    });
    this.alwaysOnTopToggle.addEventListener("toggle", () => {
      alwaysOnTop(this.settings.uuid, this.alwaysOnTopToggle.getPressed());
    });
    this.pinnedMenuList.addEventListener("command", () => {
      pinned(this.settings.uuid, this.pinnedMenuList.getValue() === "true");
    });
    this.floatingAnchorMenuList.addEventListener("command", () => {
      anchor(this.settings.uuid, this.floatingAnchorMenuList.getValue());
    });
    this.offsetXTypeMenuList.addEventListener("command", () => {
      offsetXType(this.settings.uuid, this.offsetXTypeMenuList.getValue());
    });
    this.offsetYTypeMenuList.addEventListener("command", () => {
      offsetYType(this.settings.uuid, this.offsetYTypeMenuList.getValue());
    });
    this.widthTypeMenuList.addEventListener("command", () => {
      widthType(this.settings.uuid, this.widthTypeMenuList.getValue());
    });
    this.heightTypeMenuList.addEventListener("command", () => {
      heightType(this.settings.uuid, this.heightTypeMenuList.getValue());
    });
    this.containerMenuList.addEventListener("command", () => {
      userContextId(this.settings.uuid, this.containerMenuList.getValue());
    });
    this.temporaryToggle.addEventListener("toggle", () => {
      temporary(this.settings.uuid, this.temporaryToggle.getPressed());
    });
    this.mobileToggle.addEventListener("toggle", () => {
      mobile(this.settings.uuid, this.mobileToggle.getPressed());
    });
    this.loadOnStartupToggle.addEventListener("toggle", () => {
      loadOnStartup(this.settings.uuid, this.loadOnStartupToggle.getPressed());
    });
    this.loadLastUrlToggle.addEventListener("toggle", () => {
      loadLastUrl(this.settings.uuid, this.loadLastUrlToggle.getPressed());
    });
    this.unloadOnCloseToggle.addEventListener("toggle", () => {
      unloadOnClose(this.settings.uuid, this.unloadOnCloseToggle.getPressed());
    });
    this.shortcutInput.addEventListener("input", () => {
      shortcut(this.settings.uuid, this.shortcutInput.getValue());
    });
    this.shortcutInput.addEventListener("error", () => {
      shortcut(this.settings.uuid, this.settings.shortcut);
    });
    this.hideToolbarToggle.addEventListener("toggle", () => {
      hideToolbar(this.settings.uuid, this.hideToolbarToggle.getPressed());
    });
    this.hideSoundIconToggle.addEventListener("toggle", () => {
      hideSoundIcon(this.settings.uuid, this.hideSoundIconToggle.getPressed());
    });
    this.hideNotificationBadgeToggle.addEventListener("toggle", () => {
      hideNotificationBadge(
        this.settings.uuid,
        this.hideNotificationBadgeToggle.getPressed(),
      );
    });
    this.periodicReloadMenuList.addEventListener("command", () => {
      // The menulist value is a string; the dialog controller converts it with
      // Number() as well, so converting here changes nothing at runtime.
      periodicReload(
        this.settings.uuid,
        Number(this.periodicReloadMenuList.getValue()),
      );
    });
    this.zoomOutButton.addEventListener("click", (event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        this.zoom = zoomOut(this.settings.uuid);
        this.#updateZoomButtons(this.zoom);
      }
    });
    this.zoomInButton.addEventListener("click", (event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        this.zoom = zoomIn(this.settings.uuid);
        this.#updateZoomButtons(this.zoom);
      }
    });
    this.resetZoomButton.addEventListener("click", (event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        this.zoom = zoom(this.settings.uuid, 1);
        this.#updateZoomButtons(this.zoom);
      }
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
   * @param {function():void} callback
   */
  listenCancelButtonClick(callback: () => void) {
    this.cancelButton.addEventListener("click", (event: Event) => {
      if (isLeftMouseButton(event as MouseEvent)) {
        callback();
      }
    });
  }

  /**
   *
   * @param {function(string):void} callback
   */
  listenSaveButtonClick(callback: (uuid: string) => void) {
    this.saveButton.addEventListener("click", (event: Event) => {
      if (isLeftMouseButton(event as MouseEvent) && !this.faviconRequestPending) {
        this.#endEditSession();
        callback(this.settings.uuid);
      }
    });
  }

  hidePopup() {
    this.#requestClose();
    return this;
  }

  // @ts-expect-error -- theme override: params differ from Panel.openPopup
  openPopup(webPanelController: WebPanelController) {
    if (this.editSessionActive) {
      this.#cancelChanges();
    }
    this.#endEditSession();
    const settings = webPanelController.dumpSettings();
    this.uuid = settings.uuid;
    this.urlInput.setValue(settings.url);
    this.dynamicTitleToggle.setPressed(settings.dynamicTitle);
    this.titleInput.setValue(settings.title);
    this.dynamicFaviconToggle.setPressed(settings.dynamicFavicon);
    this.faviconURLInput.setValue(settings.faviconURL);
    this.selectorToggle.setPressed(settings.selectorEnabled);
    this.selectorInput.setValue(settings.selector);
    this.alwaysOnTopToggle.setPressed(settings.alwaysOnTop);
    // XUL stringifies these values; the casts are type-only.
    this.pinnedMenuList.setValue(settings.pinned as unknown as string);
    this.floatingAnchorMenuList.setValue(settings.floatingGeometry.anchor);
    this.offsetXTypeMenuList.setValue(settings.floatingGeometry.offsetXType);
    this.offsetYTypeMenuList.setValue(settings.floatingGeometry.offsetYType);
    this.widthTypeMenuList.setValue(settings.floatingGeometry.widthType);
    this.heightTypeMenuList.setValue(settings.floatingGeometry.heightType);

    fillContainerMenuList(this.containerMenuList);
    this.containerMenuList.setValue(settings.userContextId as string);
    applyContainerColor(
      settings.userContextId,
      this.containerMenuList.getXUL(),
    );

    this.temporaryToggle.setPressed(settings.temporary);
    this.mobileToggle.setPressed(settings.mobile);
    this.loadOnStartupToggle.setPressed(settings.loadOnStartup);
    this.loadLastUrlToggle.setPressed(settings.loadLastUrl);
    this.unloadOnCloseToggle.setPressed(settings.unloadOnClose);
    this.shortcutInput.setValue(settings.shortcut).removeAttribute("error");
    this.hideToolbarToggle.setPressed(settings.hideToolbar);
    this.hideSoundIconToggle.setPressed(settings.hideSoundIcon);
    this.hideNotificationBadgeToggle.setPressed(settings.hideNotificationBadge);
    this.periodicReloadMenuList.setValue(settings.periodicReload as unknown as string);
    this.#updateZoomButtons(settings.zoom);
    this.zoom = settings.zoom;

    this.webPanelController = webPanelController;
    this.settings = settings;
    this.editSessionActive = true;

    this.closeOnPopupHidden = (event) => {
      if (event.target !== this.getXUL() || this.getState() !== "closed") {
        return;
      }
      this.#cancelChanges();
      this.#endEditSession();
    };
    this.escapeOnKeyDown = (event) => {
      if (event.key !== "Escape" || !this.editSessionActive) {
        return;
      }
      if (this.#hasOpenPopupAboveEditor()) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (this.discardConfirmation.isVisible()) {
        this.discardConfirmation.hide();
        return;
      }
      this.#requestClose();
    };
    this.addEventListener("popuphidden", this.closeOnPopupHidden);
    window.addEventListener("keydown", this.escapeOnKeyDown, true);

    return super.openPopup(webPanelController.button);
  }

  #requestClose() {
    if (this.editSessionActive && this.#hasChanges()) {
      this.discardConfirmation.show();
      return;
    }
    super.hidePopup();
  }

  #discardChangesAndClose() {
    this.#cancelFaviconRequest();
    this.#cancelChanges();
    this.#endEditSession();
    super.hidePopup();
  }

  #endEditSession() {
    this.editSessionActive = false;
    this.#removeCloseListeners();
    this.#cancelFaviconRequest();
    this.backdrop.hide();
    this.discardConfirmation.hide({ restoreFocus: false });
  }

  #cancelFaviconRequest() {
    if (this.faviconRequestPending) {
      this.faviconRequestId++;
      this.faviconRequestPending = false;
    }
    this.saveButton.removeAttribute("disabled");
  }

  #removeCloseListeners() {
    if (this.closeOnPopupHidden) {
      this.removeEventListener("popuphidden", this.closeOnPopupHidden);
      this.closeOnPopupHidden = null;
    }
    if (this.escapeOnKeyDown) {
      window.removeEventListener("keydown", this.escapeOnKeyDown, true);
      this.escapeOnKeyDown = null;
    }
  }

  #hasOpenPopupAboveEditor() {
    return Array.from(document.querySelectorAll("menupopup, panel")).some(
      (popup) =>
        popup !== this.getXUL() &&
        // XUL popups expose `state`; the cast is type-only.
        ["open", "showing", "hiding"].includes(
          (popup as Element & { state: string }).state,
        ),
    );
  }

  #hasChanges() {
    return this.faviconRequestPending || this.#getChangeReverters().length > 0;
  }

  #cancelChanges() {
    for (const revert of this.#getChangeReverters()) {
      revert();
    }
  }

  #getChangeReverters() {
    const reverters: (() => void)[] = [];

    if (
      this.dynamicTitleToggle.getPressed() !== this.settings.dynamicTitle ||
      this.titleInput.getValue() !== this.settings.title
    ) {
      reverters.push(() =>
        this.onTitleChange(
          this.settings.uuid,
          this.settings.dynamicTitle,
          this.settings.title,
        ),
      );
    }
    if (
      this.dynamicFaviconToggle.getPressed() !== this.settings.dynamicFavicon ||
      this.faviconURLInput.getValue() !== this.settings.faviconURL
    ) {
      reverters.push(() =>
        this.onFaviconURLChange(
          this.settings.uuid,
          this.settings.dynamicFavicon,
          this.settings.faviconURL,
        ),
      );
    }
    if (this.selectorToggle.getPressed() !== this.settings.selectorEnabled) {
      reverters.push(() =>
        this.onSelectorEnabledChange(
          this.settings.uuid,
          this.settings.selectorEnabled,
        ),
      );
    }
    if (this.selectorInput.getValue() !== this.settings.selector) {
      reverters.push(() =>
        this.onSelectorChange(this.settings.uuid, this.settings.selector),
      );
    }
    // URL and selector updates share a debounce timer. Restore the URL last so
    // a selector rollback cannot cancel the navigation back to the saved URL.
    if (this.urlInput.getValue() !== this.settings.url) {
      reverters.push(() =>
        this.onUrlChange(this.settings.uuid, this.settings.url),
      );
    }
    if ((this.pinnedMenuList.getValue() === "true") !== this.settings.pinned) {
      reverters.push(() =>
        this.onPinnedChange(this.settings.uuid, this.settings.pinned),
      );
    }
    if (this.alwaysOnTopToggle.getPressed() !== this.settings.alwaysOnTop) {
      reverters.push(() =>
        this.onAlwaysOnTopChange(this.settings.uuid, this.settings.alwaysOnTop),
      );
    }
    if (
      this.floatingAnchorMenuList.getValue() !==
      this.settings.floatingGeometry.anchor
    ) {
      reverters.push(() =>
        this.onFloatingAnchorChange(
          this.settings.uuid,
          this.settings.floatingGeometry.anchor,
        ),
      );
    }
    if (
      this.offsetXTypeMenuList.getValue() !==
      this.settings.floatingGeometry.offsetXType
    ) {
      reverters.push(() =>
        this.onOffsetXTypeChange(
          this.settings.uuid,
          this.settings.floatingGeometry.offsetXType,
        ),
      );
    }
    if (
      this.offsetYTypeMenuList.getValue() !==
      this.settings.floatingGeometry.offsetYType
    ) {
      reverters.push(() =>
        this.onOffsetYTypeChange(
          this.settings.uuid,
          this.settings.floatingGeometry.offsetYType,
        ),
      );
    }
    if (
      this.widthTypeMenuList.getValue() !==
      this.settings.floatingGeometry.widthType
    ) {
      reverters.push(() =>
        this.onWidthTypeChange(
          this.settings.uuid,
          this.settings.floatingGeometry.widthType,
        ),
      );
    }
    if (
      this.heightTypeMenuList.getValue() !==
      this.settings.floatingGeometry.heightType
    ) {
      reverters.push(() =>
        this.onHeightTypeChange(
          this.settings.uuid,
          this.settings.floatingGeometry.heightType,
        ),
      );
    }
    if (
      String(this.containerMenuList.getValue()) !==
      String(this.settings.userContextId)
    ) {
      reverters.push(() =>
        this.onUserContextIdChange(
          this.settings.uuid,
          this.settings.userContextId,
        ),
      );
    }
    if (this.temporaryToggle.getPressed() !== this.settings.temporary) {
      reverters.push(() =>
        this.onTemporaryChange(this.settings.uuid, this.settings.temporary),
      );
    }
    if (this.mobileToggle.getPressed() !== this.settings.mobile) {
      reverters.push(() =>
        this.onMobileChange(this.settings.uuid, this.settings.mobile),
      );
    }
    if (this.loadOnStartupToggle.getPressed() !== this.settings.loadOnStartup) {
      reverters.push(() =>
        this.onLoadOnStartupChange(
          this.settings.uuid,
          this.settings.loadOnStartup,
        ),
      );
    }
    if (this.loadLastUrlToggle.getPressed() !== this.settings.loadLastUrl) {
      reverters.push(() =>
        this.onLoadLastUrlChange(this.settings.uuid, this.settings.loadLastUrl),
      );
    }
    if (this.unloadOnCloseToggle.getPressed() !== this.settings.unloadOnClose) {
      reverters.push(() =>
        this.onUnloadOnCloseChange(
          this.settings.uuid,
          this.settings.unloadOnClose,
        ),
      );
    }

    const shortcutValue = this.shortcutInput.hasAttribute("error")
      ? this.settings.shortcut
      : this.shortcutInput.getValue();
    if (shortcutValue !== this.settings.shortcut) {
      reverters.push(() =>
        this.onShortcutChange(this.settings.uuid, this.settings.shortcut),
      );
    }

    if (this.hideToolbarToggle.getPressed() !== this.settings.hideToolbar) {
      reverters.push(() =>
        this.onHideToolbar(this.settings.uuid, this.settings.hideToolbar),
      );
    }
    if (this.hideSoundIconToggle.getPressed() !== this.settings.hideSoundIcon) {
      reverters.push(() =>
        this.onHideSoundIcon(this.settings.uuid, this.settings.hideSoundIcon),
      );
    }
    if (
      this.hideNotificationBadgeToggle.getPressed() !==
      this.settings.hideNotificationBadge
    ) {
      reverters.push(() =>
        this.onHideNotificationBadge(
          this.settings.uuid,
          this.settings.hideNotificationBadge,
        ),
      );
    }
    if (
      parseInt(this.periodicReloadMenuList.getValue()) !==
      this.settings.periodicReload
    ) {
      reverters.push(() =>
        this.onPeriodicReload(this.settings.uuid, this.settings.periodicReload),
      );
    }
    if (this.zoom !== this.settings.zoom) {
      reverters.push(() => this.onZoom(this.settings.uuid, this.settings.zoom));
    }

    return reverters;
  }
}
