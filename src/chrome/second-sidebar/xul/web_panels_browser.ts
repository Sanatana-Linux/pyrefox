import { debugLog } from "../utils/log";
import { AppConstantsWrapper, BrowserCommandsWrapper, ObserversWrapper, ScriptSecurityManagerWrapper } from "../wrappers/services";
import { Browser } from "./base/browser";
import { PopupNotificationsPatcher } from "../patchers/popup_notifications_patcher";
import { SessionStoreWrapper, WindowWatcherWrapper, WindowWrapper } from "../wrappers/window";
import { Style } from "./base/elements";
import { UrlbarInputPatcher } from "../patchers/urlbar_input_patcher";
import { WebPanelSettings } from "../settings/web_panel_settings";
import { WebPanelState } from "../settings/web_panels_settings";
import { WebPanelTab } from "./web_panel_tab";
import { XULElement } from "./base/xul_element";
import type { Tab } from "./base/tab";
const BEFORE_SHOW_EVENT = "browser-window-before-show";
const INITIALIZED_EVENT = "browser-delayed-startup-finished";
const DOM_WINDOW_CLOSED_EVENT = "domwindowclosed";
const DIALOG_OPEN_EVENT = "dialogopen";

const FIRST_TAB_INDEX = 0;

// The WebPanelSettings fields this browser reads.
interface TabSettings {
  uuid: string;
  userContextId: number | string;
  mobile: boolean;
  zoom: number;
}

export class WebPanelsBrowser extends Browser {
  declare initialized: boolean;

  constructor() {
    super({
      id: `sb2-web-panels-browser_${crypto.randomUUID()}`,
      classList: ["sb2-web-panels-browser"],
    });
    this.removeAttributes(["remote", "type"]).setAttributes({
      xmlns: "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul",
      messagemanagergroup: "browsers",
      initialBrowsingContextGroupId: "1",
      disableglobalhistory: "true",
      disablehistory: "true",
      disablefullscreen: "true",
      autoscroll: "false",
      tooltip: "aHTMLTooltip",
      autocompletepopup: "PopupAutoComplete",
      chromehidden: "",
    });

    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      debugLog("Web panels browser is already initialized");
      return;
    }
    debugLog("Initializing web panels browser...");
    ObserversWrapper.addObserver(this, BEFORE_SHOW_EVENT);
    ObserversWrapper.addObserver(this, INITIALIZED_EVENT);
    this.setAttribute("src", AppConstantsWrapper.BROWSER_CHROME_URL);
  }

  observe(subj: { name: string }, topic: string) {
    if (this.window.name !== subj.name) {
      return;
    }
    debugLog(`${this.window.name}: got event ${topic}`);
    if (topic === BEFORE_SHOW_EVENT) {
      ObserversWrapper.removeObserver(this, BEFORE_SHOW_EVENT);
      this.initWindow();
    } else if (topic === INITIALIZED_EVENT) {
      ObserversWrapper.removeObserver(this, INITIALIZED_EVENT);
      this.#hackSessionStore();
      this.#hackCloseWindowCommand();
      this.initialized = true;
      debugLog(`${this.window.name}: web panels browser initialized`);
    }
  }

  /**
   *
   * @param {boolean} dontRestoreTabs
   */
  #hackSessionStore(dontRestoreTabs = true) {
    // Hack SessionStore to prevent restoring hidden window
    if (dontRestoreTabs) SessionStoreWrapper.maybeDontRestoreTabs(this.window);
    ObserversWrapper.notifyObservers(this.window.raw, DOM_WINDOW_CLOSED_EVENT);
  }

  #hackCloseWindowCommand() {
    // Hack browser commands to hack SessionStore
    // and remove sb2-web-panels-browser before closing window
    const elements = document.querySelectorAll('[command="cmd_closeWindow"]');
    for (const element of elements) {
      element.removeAttribute("command");
      element.addEventListener("click", (e) => {
        this.#hackSessionStore(false);
        this.remove();
        BrowserCommandsWrapper.tryToCloseWindow(e);
      });
    }
  }

  initWindow() {
    const windowRoot = new XULElement({
      element: this.window.document.documentElement,
    });
    windowRoot.setAttribute("chromehidden", "");

    const selectors = [
      "#PersonalToolbar",
      "#navigator-toolbox",
      "#sidebar-container",
      "#sidebar-main",
      "sidebar-main",
      "#sidebar-launcher-splitter",
      "#sidebar-wrapper",
      "#sidebar-box",
      "#sidebar-splitter",
      "#context-bookmarkpage",
      "#context-viewsource",
    ];

    // Hide elements right after initialization
    for (const selector of selectors) {
      const element = windowRoot.querySelector(selector);
      if (element) {
        element.hide();
      }
    }

    // Constantly hide elements
    const style = new Style(`
      ${selectors.join(", ")} {
        display: none;
      }
    `);
    windowRoot.appendChild(style);

    // Shrink to fit
    windowRoot.setProperty("min-width", "0px");

    // Full height for content. The theme assumes these nodes exist; `!` is type-only.
    windowRoot
      .querySelector("#tabbrowser-tabbox")!
      .setProperty("height", "100%");

    // Position popups
    windowRoot.querySelector("#mainPopupSet")!.setProperty("margin-left", "8px");
    windowRoot
      .querySelector("#notification-popup")!
      .setProperty("margin-top", "8px");

    // Add class for userChrome.css
    windowRoot.addClass("sb2-webpanels-window");

    // Close first dialog window within first 5 seconds
    this.#listenToFirstDialogAndClose();

    // Patch PopupNotifications
    PopupNotificationsPatcher.patch();

    // Patch #urlbar-input
    UrlbarInputPatcher.patch();
  }

  #listenToFirstDialogAndClose() {
    const closeDialog = () => {
      this.window.gDialogBox.closeDialog();
      this.window.removeEventListener(DIALOG_OPEN_EVENT, closeDialog);
    };
    this.window.addEventListener(DIALOG_OPEN_EVENT, closeDialog);
    setTimeout(() => {
      this.window.removeEventListener(DIALOG_OPEN_EVENT, closeDialog);
    }, 5000);
  }

  addTabSelectListener(callback: () => void) {
    this.window.gBrowser.tabpanels.addEventListener("select", () => callback());
  }

  /**
   *
   * @param {function(WebPanelTab):void} callback
   */
  addZoomChangeListener(callback: (tab: WebPanelTab | null) => void) {
    this.window.addEventListener("FullZoomChange", (event: Event) => {
      const browser = new Browser({ element: event.target as HTMLElement | null });
      const tab = this.window.gBrowser.getTabForBrowser(browser);
      callback(WebPanelTab.fromTab(tab));
    });
  }

  get window() {
    return WindowWatcherWrapper.getWindowByName(this.id);
  }

  /**
   *
   * @param {WebPanelSettings} webPanelSettings
   * @param {object} progressListener
   * @returns {WebPanelTab}
   */
  addWebPanelTab(
    webPanelSettings: WebPanelSettings & TabSettings,
    progressListener: object,
  ) {
    // addTab always returns a tab, so fromTab never sees null here; `!` is type-only.
    const tab = WebPanelTab.fromTab(
      this.window.gBrowser.addTab("about:blank", {
        triggeringPrincipal: ScriptSecurityManagerWrapper.getSystemPrincipal(),
        userContextId: webPanelSettings.userContextId,
      }),
    )!;
    tab.uuid = webPanelSettings.uuid;
    tab.linkedBrowser.addProgressListener(progressListener);

    // We need to add progress listener when loading unloaded tab
    tab.addTabBrowserInsertedListener(() => {
      tab.linkedBrowser.addProgressListener(progressListener);
    });

    // Set user agent
    if (webPanelSettings.mobile) {
      tab.linkedBrowser.setMobileUserAgent();
    } else {
      tab.linkedBrowser.unsetMobileUserAgent();
    }

    // Set zoom
    tab.linkedBrowser.setZoom(webPanelSettings.zoom);

    return tab;
  }

  getActiveWebPanelTab() {
    return WebPanelTab.fromTab(this.window.gBrowser.selectedTab);
  }

  selectWebPanelTab(tab: Tab) {
    this.window.gBrowser.selectedTab = tab;
  }

  deselectWebPanelTab() {
    this.window.gBrowser.selectTabAtIndex(FIRST_TAB_INDEX);
  }

  removeWebPanelTab(tab: Tab) {
    this.window.gBrowser.removeTab(tab);
  }

  /**
   *
   * @param {XULElement} element
   * @returns {boolean}
   */
  activeWebPanelContains(element: XULElement) {
    // The theme assumes a selected tab exists; `!` is type-only.
    const webPanelTab = this.getActiveWebPanelTab()!;
    // Permission buttons can be detached before the click reaches the outer
    // window. Their owner document still identifies them as panel chrome.
    return (
      this.window.document === element.ownerDocument ||
      webPanelTab.linkedBrowser.contentDocument === element.ownerDocument
    );
  }

  waitInitialization(callback: () => void) {
    this.waitUntil(() => this.initialized, callback);
  }

  /**
   *
   * @param {function():boolean} condition
   * @param {function():void} callback
   * @param {number} timeout
   */
  waitUntil(condition: () => boolean, callback: () => void, timeout = 10): void {
    if (!condition()) {
      setTimeout(() => this.waitUntil(condition, callback, timeout), timeout);
    } else {
      callback();
    }
  }
}
