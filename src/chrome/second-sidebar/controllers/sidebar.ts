import { BrowserElements } from "../browser_elements";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import { SidebarSettings } from "../settings/settings";
import { XULElement } from "../xul/base/xul_element";
import { changeContainerBorder } from "../utils/containers";
import { isLeftMouseButton } from "../utils/buttons";
import {
  SidebarEvents,
  WebPanelEvents,
  listenEvent,
  sendEvents,
} from "./events";
import type { WebPanelController } from "./web_panel";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

const CONTENT_OUTSIDE_MESSAGE = "Pyrefox:SecondSidebarOutsideMouseDown";
const CONTENT_OUTSIDE_FRAME_SCRIPT = `(() => {
  if (content.__pyrefoxSecondSidebarOutsideListener) return;
  content.__pyrefoxSecondSidebarOutsideListener = true;
  content.addEventListener("mousedown", event => {
    if (event.button === 0) {
      sendAsyncMessage("${CONTENT_OUTSIDE_MESSAGE}", { button: event.button });
    }
  }, true);
})();`;

interface ContentMessage {
  data?: { button?: number };
}

interface ContentMessageManager {
  addMessageListener(
    name: string,
    listener: (message: ContentMessage) => void,
  ): void;
  removeMessageListener(
    name: string,
    listener: (message: ContentMessage) => void,
  ): void;
  loadFrameScript(url: string, allowDelayedLoad: boolean): void;
}

interface ContentBrowserElement extends HTMLElement {
  messageManager?: ContentMessageManager;
}

interface MainTabBrowser {
  browsers: ContentBrowserElement[];
  tabContainer: EventTarget;
  getBrowserForTab(tab: HTMLElement): ContentBrowserElement;
}

// Shape of SidebarSettings (its fields are not declared yet).
interface SidebarSettingsT {
  position: string;
  padding: string;
  newWebPanelPosition: string;
  defaultFloatingOffset: string;
  autoHideBackButton: boolean;
  autoHideForwardButton: boolean;
  containerBorder: string;
  tooltip: string;
  tooltipFullUrl: boolean;
  autoHideSidebar: boolean;
  autoHideSidebarBehavior: string;
  sidebarWidgetHideWebPanel: boolean;
  sidebarWidgetShortcut: string;
  lastWebPanelShortcut: string;
  hideSidebarAnimated: boolean;
  hideToolbarAnimated: boolean;
  enableSidebarBoxHint: boolean;
  save(): void;
}
// position may be null (getPosition()); passed through unchanged as in the theme.
const Settings = SidebarSettings as unknown as new (
  params: Partial<Omit<SidebarSettingsT, "position">> & {
    position?: string | null;
  },
) => SidebarSettingsT;

export class SidebarController {
  onClickOutsideWhileFloating!: (event: MouseEvent) => void;
  #contentMessageManagers = new Set<ContentMessageManager>();
  #mainTabBrowser: MainTabBrowser | null = null;
  #contentOutsideMessageListener = (message: ContentMessage) => {
    if (
      message.data?.button !== 0 ||
      this.pinned() ||
      this.closed()
    ) {
      return;
    }
    const active = controllers().webPanelsController.getActive();
    if (active && !active.getAlwaysOnTop()) {
      this.close();
    }
  };
  #onMainTabOpen = (event: Event) => {
    if (this.pinned() || this.closed() || !this.#mainTabBrowser) return;
    const tab = event.target;
    if (tab instanceof HTMLElement) {
      this.#watchContentBrowser(this.#mainTabBrowser.getBrowserForTab(tab));
    }
  };
  containerBorder: string;
  autoHideSidebar: boolean;
  lastWebPanelShortcut: string;
  hideSidebarAnimated: boolean;
  hideToolbarAnimated: boolean;
  tooltip!: string;
  tooltipFullUrl!: boolean;
  autoHideSidebarBehavior!: string;
  sidebarWidgetHideWebPanel!: boolean;
  sidebarWidgetShortcut!: string;

  constructor() {
    this.#setupListeners();

    this.containerBorder = "left";
    this.autoHideSidebar = false;
    this.lastWebPanelShortcut = "";
    this.hideSidebarAnimated = false;
    this.hideToolbarAnimated = true;
  }

  #setupListeners() {
    this.onClickOutsideWhileFloating = (event: MouseEvent) => {
      if (isLeftMouseButton(event) && this.isClickOutsideWhileFloating(event)) {
        this.close();
      }
    };

    const addWebPanelButtonListener = (
      event: MouseEvent,
      callback: (webPanelController: WebPanelController) => void,
    ) => {
      if (isLeftMouseButton(event)) {
        const webPanelController = controllers().webPanelsController.getActive()!;
        return callback(webPanelController);
      }
    };

    const toolbar = elements().sidebarToolbar;
    toolbar.listenBackButtonClick((event: MouseEvent) => {
      addWebPanelButtonListener(event, (c) => c.goBack());
    });
    toolbar.listenForwardButtonClick((event: MouseEvent) => {
      addWebPanelButtonListener(event, (c) => c.goForward());
    });
    toolbar.listenReloadButtonClick((event: MouseEvent) => {
      addWebPanelButtonListener(event, (c) => c.reload());
    });
    toolbar.listenHomeButtonClick((event: MouseEvent) => {
      addWebPanelButtonListener(event, (c) => c.goHome());
    });

    toolbar.listenPinButtonClick(() => {
      const webPanelController = controllers().webPanelsController.getActive()!;
      sendEvents(WebPanelEvents.EDIT_WEB_PANEL_PINNED, {
        uuid: webPanelController.getUUID(),
        pinned: !webPanelController.pinned(),
      });
      controllers().webPanelsController.saveSettings();
    });

    toolbar.listenCloseButtonClick(() => {
      const webPanelController = controllers().webPanelsController.getActive()!;
      this.close();
      if (!webPanelController.isUnloaded()) {
        webPanelController.unload();
      }
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_POSITION, (event) => {
      const value = event.detail.value;
      elements().sidebarWrapper.setPosition(value);
      elements().sidebarBoxArea.updatePosition();
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_PADDING, (event) => {
      controllers().sidebarMainController.setPadding(event.detail.value);
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_NEW_WEB_PANEL_POSITION, (event) => {
      controllers().webPanelNewController.setNewWebPanelPosition(
        event.detail.value,
      );
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_AUTO_HIDE_BACK_BUTTON, (event) => {
      const value = event.detail.value;
      elements()
        .sidebarToolbar.setAutoHideBackButton(value)
        .toggleBackButton(value);
    });

    listenEvent(
      SidebarEvents.EDIT_SIDEBAR_AUTO_HIDE_FORWARD_BUTTON,
      (event) => {
        const value = event.detail.value;
        elements()
          .sidebarToolbar.setAutoHideForwardButton(value)
          .toggleForwardButton(value);
      },
    );

    listenEvent(SidebarEvents.EDIT_SIDEBAR_CONTAINER_BORDER, (event) => {
      this.setContainerBorder(event.detail.value);
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_TOOLTIP, (event) => {
      this.setWebPanelTooltip(event.detail.value);
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_TOOLTIP_FULL_URL, (event) => {
      this.setWebPanelTooltipFullUrl(event.detail.value);
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_VISIBILITY, (event) => {
      this.setVisibilitySettings(
        event.detail.autoHideSidebar,
        event.detail.autoHideSidebarBehavior,
        event.detail.sidebarWidgetHideWebPanel,
        event.detail.sidebarWidgetShortcut,
      );
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_LAST_WEB_PANEL_SHORTCUT, (event) => {
      this.lastWebPanelShortcut = event.detail.value;
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_AUTO_HIDE_ANIMATED, (event) => {
      this.hideSidebarAnimated = event.detail.value;
    });

    listenEvent(
      SidebarEvents.EDIT_SIDEBAR_TOOLBAR_AUTO_HIDE_ANIMATED,
      (event) => {
        this.setHideToolbarAnimated(event.detail.value);
      },
    );
  }

  isClickOutsideWhileFloating(event: MouseEvent): boolean {
    const target = new XULElement({ element: event.target as HTMLElement });
    const webPanelController = controllers().webPanelsController.getActive();
    const els = elements();
    // Kept as the theme's && chain; it can short-circuit to a falsy controller.
    return (
      webPanelController &&
      !webPanelController.pinned() &&
      !webPanelController.getAlwaysOnTop() &&
      !els.webPanelsBrowser.activeWebPanelContains(target) &&
      !els.sidebarMain.contains(target) &&
      !els.sidebarBox.contains(target) &&
      !els.sidebarSplitter.contains(target) &&
      !els.webPanelPopupEdit.contains(target) &&
      !els.webPanelPopupEdit.backdrop.contains(target) &&
      !els.sidebarMainPopupSettings.contains(target) &&
      !els.sidebarMainPopupSettings.backdrop.contains(target) &&
      !els.sidebarMainMenuPopup.contains(target) &&
      !els.webPanelMenuPopup.contains(target) &&
      !els.sidebarCollapseButton.button!.contains(target) &&
      !BrowserElements.notificationPopup.contains(target) &&
      !event.view!.location.href.startsWith("about:devtools") &&
      !event.view!.location.href.startsWith("chrome://devtools") &&
      !BrowserElements.menuApiPopup?.contains(target)
    ) as boolean;
  }

  #watchContentBrowser(browser: ContentBrowserElement): void {
    const manager = browser.messageManager;
    if (!manager || this.#contentMessageManagers.has(manager)) return;

    manager.addMessageListener(
      CONTENT_OUTSIDE_MESSAGE,
      this.#contentOutsideMessageListener,
    );
    try {
      manager.loadFrameScript(
        `data:application/javascript;charset=utf-8,${encodeURIComponent(CONTENT_OUTSIDE_FRAME_SCRIPT)}`,
        true,
      );
      this.#contentMessageManagers.add(manager);
    } catch {
      manager.removeMessageListener(
        CONTENT_OUTSIDE_MESSAGE,
        this.#contentOutsideMessageListener,
      );
    }
  }

  #watchMainTabContent(): void {
    const mainWindow = window as Window & { gBrowser?: MainTabBrowser };
    const mainTabBrowser = mainWindow.gBrowser;
    if (!mainTabBrowser) return;

    this.#mainTabBrowser = mainTabBrowser;
    for (const browser of mainTabBrowser.browsers) {
      this.#watchContentBrowser(browser);
    }
    mainTabBrowser.tabContainer.addEventListener("TabOpen", this.#onMainTabOpen);
  }

  #unwatchMainTabContent(): void {
    this.#mainTabBrowser?.tabContainer.removeEventListener(
      "TabOpen",
      this.#onMainTabOpen,
    );
    this.#mainTabBrowser = null;
    for (const manager of this.#contentMessageManagers) {
      manager.removeMessageListener(
        CONTENT_OUTSIDE_MESSAGE,
        this.#contentOutsideMessageListener,
      );
    }
    this.#contentMessageManagers.clear();
  }

  open(): void {
    controllers().sidebarToolbarCollapser.clearTimers();

    const webPanelController = controllers().webPanelsController.getActive()!;
    const floatingGeometry = webPanelController.getFloatingGeometry();
    controllers().sidebarGeometry.setFloatingGeometry(floatingGeometry);

    elements().sidebarBox.show();
    this.updateToolbar(webPanelController);
    this.updatePinState(webPanelController);
  }

  close(): void {
    controllers().sidebarToolbarCollapser.clearTimers();
    this.#unwatchMainTabContent();
    elements().sidebarBox.hide();
    elements().sidebarSplitter.hide();
    elements().afterSplitter.hide();
    controllers().webPanelsController.close();
  }

  closed(): boolean {
    return elements().sidebarBox.hidden() && elements().sidebarSplitter.hidden();
  }

  pin(): void {
    // setAttribute stringifies the boolean, as in the theme.
    elements().sidebarBox.setAttribute("pinned", true as unknown as string);
    elements().sidebarSplitter.show();
    elements().afterSplitter.show();
    elements().sidebarToolbar.changePinButton(true);
    controllers().sidebarGeometry.loadAndSetPinnedGeometry();
    document.removeEventListener("mousedown", this.onClickOutsideWhileFloating, true);
    this.#unwatchMainTabContent();
  }

  unpin(): void {
    elements().sidebarBox.setAttribute("pinned", false as unknown as string);
    elements().sidebarSplitter.hide();
    elements().afterSplitter.hide();
    elements().sidebarToolbar.changePinButton(false);
    controllers().sidebarGeometry.loadAndSetFloatingGeometry();
    // mousedown in the capture phase, not click: a click on the page behind
    // the panel is generated in the content process and never reaches this
    // document, and toolbar buttons open their popups on mousedown, which
    // then swallows the click. The web panel's own sidebar button is excluded
    // in isClickOutsideWhileFloating, so it still toggles hide/restore.
    document.addEventListener("mousedown", this.onClickOutsideWhileFloating, true);
    this.#watchMainTabContent();
  }

  pinned(): boolean {
    return elements().sidebarBox.getAttributeBool("pinned");
  }

  updateToolbar(webPanelController: WebPanelController): void {
    const title = webPanelController.getTitle();
    const canGoBack = webPanelController.canGoBack();
    const canGoForward = webPanelController.canGoForward();
    elements()
      // title may be undefined (unloaded tab); passed through as in the theme.
      .sidebarToolbar.setTitle(title as string)
      .toggleBackButton(!canGoBack)
      .toggleForwardButton(!canGoForward);

    const hideToolbar = webPanelController.getHideToolbar();
    hideToolbar ? this.collapseToolbar() : this.uncollapseToolbar();
  }

  updatePinState(webPanelController: WebPanelController): void {
    webPanelController.pinned() ? this.pin() : this.unpin();
  }

  setContainerBorder(value: string): void {
    this.containerBorder = value;
    changeContainerBorder(value);
  }

  getWebPanelTooltip(): string {
    return this.tooltip;
  }

  setWebPanelTooltip(value: string): void {
    this.tooltip = value;
  }

  getWebPanelTooltipFullUrl(): boolean {
    return this.tooltipFullUrl;
  }

  setWebPanelTooltipFullUrl(value: boolean): void {
    this.tooltipFullUrl = value;
  }

  setVisibilitySettings(
    autoHideSidebar: boolean,
    autoHideSidebarBehavior: string,
    sidebarWidgetHideWebPanel: boolean,
    sidebarWidgetShortcut: string,
  ): void {
    // auto-hide
    this.autoHideSidebar = autoHideSidebar;
    elements()
      .sidebarCollapseButton.setDisabled(autoHideSidebar)
      .setOpen(!controllers().sidebarMainCollapser.collapsed());
    // auto-hide behavior
    this.autoHideSidebarBehavior = autoHideSidebarBehavior;
    if (autoHideSidebar && autoHideSidebarBehavior === "overlay") {
      elements().sidebarMain.setAttribute("overlay", true as unknown as string);
    } else {
      elements().sidebarMain.removeAttribute("overlay");
    }
    // hide web panel when sidebar is hidden
    this.sidebarWidgetHideWebPanel = sidebarWidgetHideWebPanel;
    // shortcut for widget
    this.sidebarWidgetShortcut = sidebarWidgetShortcut;
  }

  getHideToolbarAnimated(): boolean {
    return this.hideToolbarAnimated;
  }

  setHideToolbarAnimated(value: boolean): void {
    this.hideToolbarAnimated = value;
    elements().sidebarToolbar.setAttribute(
      "shouldAnimate",
      value as unknown as string,
    );
  }

  collapseToolbar(): void {
    const height = elements().sidebarToolbar.getBoundingClientRect().height;
    elements().sidebarToolbar.setProperty("margin-top", -height + "px");
  }

  uncollapseToolbar(): void {
    elements().sidebarToolbar.setProperty("margin-top", "0px");
  }

  toolbarCollapsed(): boolean {
    const zeros = ["0px", ""];
    const marginTop = elements().sidebarToolbar.getProperty("margin-top");
    return !zeros.includes(marginTop);
  }

  loadSettings(settings: SidebarSettingsT): void {
    elements().sidebarWrapper.setPosition(settings.position);
    controllers().sidebarMainController.setPadding(settings.padding);
    controllers().webPanelNewController.setNewWebPanelPosition(
      settings.newWebPanelPosition,
    );
    controllers().sidebarGeometry.setDefaultFloatingOffset(
      settings.defaultFloatingOffset,
    );
    elements().sidebarToolbar.setAutoHideBackButton(settings.autoHideBackButton);
    elements().sidebarToolbar.setAutoHideForwardButton(
      settings.autoHideForwardButton,
    );
    this.setContainerBorder(settings.containerBorder);
    this.setWebPanelTooltip(settings.tooltip);
    this.setWebPanelTooltipFullUrl(settings.tooltipFullUrl);
    this.setVisibilitySettings(
      settings.autoHideSidebar,
      settings.autoHideSidebarBehavior,
      settings.sidebarWidgetHideWebPanel,
      settings.sidebarWidgetShortcut,
    );
    this.lastWebPanelShortcut = settings.lastWebPanelShortcut;
    this.hideSidebarAnimated = settings.hideSidebarAnimated;
    this.setHideToolbarAnimated(settings.hideToolbarAnimated);
    controllers().sidebarGeometry.setEnableSidebarBoxHint(
      settings.enableSidebarBoxHint,
    );
  }

  dumpSettings(): SidebarSettingsT {
    return new Settings({
      position: elements().sidebarWrapper.getPosition(),
      padding: controllers().sidebarMainController.getPadding(),
      newWebPanelPosition:
        controllers().webPanelNewController.getNewWebPanelPosition(),
      defaultFloatingOffset:
        controllers().sidebarGeometry.getDefaultFloatingOffset(),
      autoHideBackButton: elements().sidebarToolbar.getAutoHideBackButton(),
      autoHideForwardButton:
        elements().sidebarToolbar.getAutoHideForwardButton(),
      containerBorder: this.containerBorder,
      tooltip: this.tooltip,
      tooltipFullUrl: this.tooltipFullUrl,
      autoHideSidebar: this.autoHideSidebar,
      autoHideSidebarBehavior: this.autoHideSidebarBehavior,
      sidebarWidgetHideWebPanel: this.sidebarWidgetHideWebPanel,
      sidebarWidgetShortcut: this.sidebarWidgetShortcut,
      lastWebPanelShortcut: this.lastWebPanelShortcut,
      hideSidebarAnimated: this.hideSidebarAnimated,
      hideToolbarAnimated: this.hideToolbarAnimated,
      enableSidebarBoxHint:
        controllers().sidebarGeometry.getEnableSidebarBoxHint(),
    });
  }

  saveSettings(): void {
    this.dumpSettings().save();
  }
}
