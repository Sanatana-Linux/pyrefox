import { debugLog } from "../utils/log";
import { FALLBACK_ICON, fetchIconURL } from "../utils/icons";
import { clearUrl, extractHostname } from "../utils/url";
import { isLeftMouseButton, isMiddleMouseButton } from "../utils/buttons";
import { ChromeUtilsWrapper, ZoomManagerWrapper } from "../wrappers/services";
import {
  PinnedWebPanelGeometrySettings,
  WebPanelSettings,
  type FloatingWebPanelGeometrySettings,
} from "../settings/web_panel_settings";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import { WebPanelButton } from "../xul/web_panel_button";
import { WebPanelState } from "../settings/web_panels_settings";
import { WebPanelTab } from "../xul/web_panel_tab";
import { parseNotifications } from "../utils/string";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;
const DEFAULT_ZOOM = 1;

// Gecko constants on Ci.nsIWebProgressListener2.
interface ProgressListener2Consts {
  STATE_STOP: number;
  STATE_IS_WINDOW: number;
}

export class WebPanelController {
  #progressListener = this.#createProgressListener();
  #settings: WebPanelSettings;
  #state: WebPanelState;
  #button: WebPanelButton;
  #tab: WebPanelTab | null = null;
  #interval: ReturnType<typeof setInterval> | null = null;

  /**
   *
   * @param {WebPanelSettings} settings
   * @param {WebPanelState} state
   * @param {object?} params
   * @param {boolean?} params.loaded
   * @param {string?} params.position
   */
  constructor(
    settings: WebPanelSettings,
    state: WebPanelState,
    {
      loaded = false,
      position = null,
    }: { loaded?: boolean; position?: string | null } = {},
  ) {
    this.#settings = settings;
    this.#state = state;
    this.#button = this.#createWebPanelButton(settings, loaded, position);

    if (loaded) this.load();
  }

  #createProgressListener() {
    const callback = () => this.updateTitle();
    const onStateChange = (
      aWebProgress: { isTopLevel: boolean },
      aRequest: unknown,
      aFlag: number,
    ) => {
      callback();
      const STATE_STOP = (Ci.nsIWebProgressListener2 as ProgressListener2Consts)
        .STATE_STOP;
      const STATE_IS_WINDOW = (
        Ci.nsIWebProgressListener2 as ProgressListener2Consts
      ).STATE_IS_WINDOW;
      if (
        aWebProgress.isTopLevel &&
        aFlag & STATE_STOP &&
        aFlag & STATE_IS_WINDOW
      ) {
        // May be undefined (no browser); stored as-is, as in the theme.
        this.#state.lastUrl = this.getTabUrl() as string | null;
        controllers().webPanelsController.saveState();
        if (this.getSelectorEnabled()) {
          setTimeout(() => this.#applySelector(), 100);
        }
      }
    };
    return {
      QueryInterface: ChromeUtilsWrapper.generateQI([
        "nsIWebProgressListener",
        "nsIWebProgressListener2",
        "nsISupportsWeakReference",
        "nsIXULBrowserWindow",
      ]),
      onLocationChange: callback,
      onStateChange: onStateChange,
      onStatusChange: callback,
    };
  }

  #applySelector() {
    const selector = this.getSelector();
    if (!this.getSelectorEnabled() || selector === "") {
      return;
    }
    const script = `javascript:(() => {
      var toDelete = [];
      var e = document.querySelector('${selector}');
      e.style.margin = 0;
      while (e.nodeName != "BODY") {
        for (var c of e.parentElement.children) {
          if (!["STYLE", "SCRIPT"].includes(c.nodeName) && c !== e) {
            toDelete.push({ parent: e.parentElement, child: c });
          }
        }
        e.style.overflow = "visible";
        e.style.minWidth = "0px";
        e.style.minHeight = "0px";
        e.style.gridGap = "0px";
        e = e.parentElement;
        e.style.padding = 0;
        e.style.margin = 0;
        e.style.transform = "none";
      }
      toDelete.forEach((e) => {
        e.parent.removeChild(e.child);
      });
      const body = document.querySelector("body");
      body.style.overflow = "hidden";
      body.style.minWidth = "0px";
      body.style.minHeight = "0px";
      window.scrollTo(0, 0);
    })()`;
    this.#tab!.linkedBrowser.go(script);
  }

  /**
   *
   * @param {WebPanelSettings} settings
   * @param {boolean} loaded
   * @param {string} position
   */
  #createWebPanelButton(
    settings: WebPanelSettings,
    loaded: boolean,
    position: string | null,
  ) {
    const button = new WebPanelButton(
      settings as unknown as ConstructorParameters<typeof WebPanelButton>[0],
      position as ConstructorParameters<typeof WebPanelButton>[1],
    );
    button.setUnloaded(!loaded);
    button.setAttribute("temporary", settings.temporary as unknown as string);

    let tooltipTimer: ReturnType<typeof setTimeout> | null = null;

    button.addEventListener("mouseenter", () => {
      tooltipTimer = setTimeout(() => {
        controllers().webPanelTooltipController.openPopup(this);
      }, 500);
    });

    button.addEventListener("mouseleave", () => {
      clearTimeout(tooltipTimer ?? undefined);
      controllers().webPanelTooltipController.hidePopup();
    });

    button.addEventListener("mousedown", (event) => {
      if (
        !isLeftMouseButton(event) ||
        document.documentElement.hasAttribute("customizing")
      ) {
        return;
      }

      event.stopPropagation();
      clearTimeout(tooltipTimer ?? undefined);
      controllers().webPanelTooltipController.hidePopup();

      this.switchWebPanel();
    });

    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!isMiddleMouseButton(event)) return;

      clearTimeout(tooltipTimer ?? undefined);
      controllers().webPanelTooltipController.hidePopup();

      if (this.isActive()) {
        controllers().sidebarController.close();
      }
      this.unload();
    });

    return button;
  }

  get button() {
    return this.#button;
  }

  getUUID() {
    return this.#settings.uuid;
  }

  getTabUrl() {
    return this.#tab?.linkedBrowser?.getCurrentUrl();
  }

  getURL() {
    return this.#settings.url;
  }

  /**
   *
   * @returns {string}
   */
  getUrlForTooltip() {
    const tabUrl = this.getTabUrl();
    const url = this.isTitleDynamic() && tabUrl ? tabUrl : this.#settings.url;
    const fullUrlSetting =
      controllers().sidebarController.getWebPanelTooltipFullUrl();
    return fullUrlSetting ? clearUrl(url) : extractHostname(url);
  }

  setURL(value: string) {
    this.#settings.url = value;
  }

  /**
   *
   * @param {string} userContextId
   */
  setUserContextId(userContextId: number | string) {
    this.#settings.userContextId = userContextId;

    if (!this.isUnloaded()) {
      const isActive = this.isActive();
      this.unload();
      this.load();
      if (isActive) {
        elements().webPanelsBrowser.selectWebPanelTab(this.#tab!);
      }
    }

    this.#button.setUserContextId(userContextId);
  }

  getTabTitle() {
    return this.#tab?.linkedBrowser?.getTitle();
  }

  isTitleDynamic() {
    return this.#settings.dynamicTitle;
  }

  getTitle() {
    return this.isTitleDynamic() ? this.getTabTitle() : this.#settings.title;
  }

  setTitle(dynamicTitle: boolean, title: string) {
    this.#settings.dynamicTitle = dynamicTitle;
    this.#settings.title = title;
  }

  getFaviconURL() {
    return this.#settings.faviconURL;
  }

  setFaviconURL(dynamicFavicon: boolean, faviconURL: string) {
    this.#settings.dynamicFavicon = dynamicFavicon;
    this.#settings.faviconURL = faviconURL;
  }

  updateFavicon() {
    let image = this.#settings.dynamicFavicon
      ? this.#tab!.image
      : this.#settings.faviconURL;
    if (!image || image.length === 0) image = FALLBACK_ICON;
    const busy = this.#tab!.getAttributeBool("busy");
    const progress = this.#tab!.getAttributeBool("progress");
    if (busy || progress) {
      this.#button.setLoading(true).setIcon("");
    } else {
      this.#button.setLoading(false).setIcon(image);
    }
  }

  isActive() {
    return this.#tab && this.#tab!.selected;
  }

  updateTitle() {
    if (this.isActive()) {
      controllers().sidebarController.updateToolbar(this);
    }
    const title = this.getTabTitle();
    // Theme passes the possibly-undefined title as-is.
    const notifications = parseNotifications(title as string);
    this.#button.setNotificationBadge(notifications);
  }

  updateSoundIcon() {
    const soundplaying = this.#tab!.getAttributeBool("soundplaying");
    const muted = this.#tab!.getAttributeBool("muted");
    this.#button.setSoundIcon(soundplaying, muted);
  }

  /**
   *
   * @param {object} params
   * @param {boolean} params.forceOpen
   */
  switchWebPanel({ forceOpen = false } = {}) {
    const activeTab = elements().webPanelsBrowser.getActiveWebPanelTab();

    if (activeTab!.uuid === this.getUUID() && !forceOpen) {
      // Select empty web panel tab
      elements().webPanelsBrowser.deselectWebPanelTab();
    } else {
      // Create web panel tab if it was not loaded yet
      if (this.isUnloaded()) {
        this.load();
      }
      // Select web panel tab
      elements().webPanelsBrowser.selectWebPanelTab(this.#tab!);
    }
  }

  open() {
    // Configure web panel and button
    this.#button.setOpen(true).setUnloaded(false);
    this.setZoom(this.#settings.zoom);

    // Open sidebar if it was closed and configure
    controllers().sidebarController.open();
  }

  close() {
    if (this.#settings.temporary) {
      this.remove();
      controllers().webPanelsController.delete(this.getUUID());
      controllers().webPanelsController.saveSettings();
    } else {
      this.#button.setOpen(false);
      if (this.#settings.unloadOnClose) {
        this.unload();
      }
    }
  }

  load() {
    const tab = elements().webPanelsBrowser.addWebPanelTab(
      this.#settings as unknown as Parameters<
        Elements["webPanelsBrowser"]["addWebPanelTab"]
      >[0],
      this.#progressListener,
    );
    this.#tab = tab;
    tab.addTabCloseListener(() => this.unload(false));
    tab.addTabAttrModifiedListener(
      (soundplaying, muted, image, busy, progress, label) => {
        if (soundplaying || muted) this.updateSoundIcon();
        if (image || busy || progress) this.updateFavicon();
        if (label) this.updateTitle();
      },
    );
    this.#button.setUnloaded(false);
    this.#startTimer();

    const url = this.#settings.loadLastUrl
      ? (this.#state?.lastUrl ?? this.#settings.url)
      : this.#settings.url;
    this.go(url);
  }

  /**
   *
   * @param {boolean} force
   */
  unload(force = true) {
    this.#stopTimer();
    const activeWebPanelController =
      controllers().webPanelsController.getActive();
    if (activeWebPanelController?.getUUID() === this.getUUID()) {
      elements().webPanelsBrowser.deselectWebPanelTab();
    }

    if (this.#tab && force) {
      elements().webPanelsBrowser.removeWebPanelTab(this.#tab);
    }

    this.#button
      .setSoundIcon(false, false)
      .setNotificationBadge(0)
      .setOpen(false)
      .setUnloaded(true);

    if (this.#button.getLoading()) {
      fetchIconURL(this.#settings.url).then((faviconUrl) => {
        this.#button.setLoading(false).setIcon(faviconUrl);
      });
    }

    this.#tab = null;
  }

  #startTimer() {
    this.#stopTimer();
    if (this.#settings.periodicReload == 0) {
      return;
    }
    this.#log("start timer", this.#settings.periodicReload);
    this.#interval = setInterval(() => {
      this.#log("periodic reload");
      this.reload();
    }, this.#settings.periodicReload);
  }

  #stopTimer() {
    if (this.#interval) {
      this.#log("stop timer");
      clearInterval(this.#interval);
    }
  }

  isUnloaded() {
    return this.#tab === null;
  }

  reload() {
    this.#tab!.linkedBrowser.reload();
  }

  canGoBack() {
    return this.#tab!.linkedBrowser.canGoBack();
  }

  canGoForward() {
    return this.#tab!.linkedBrowser.canGoForward();
  }

  goBack() {
    this.#tab!.linkedBrowser.goBack();
  }

  goForward() {
    this.#tab!.linkedBrowser.goForward();
  }

  goHome() {
    this.#tab!.linkedBrowser.go(this.#settings.url);
  }

  setTemporary(value: boolean) {
    this.#settings.temporary = value;
    this.#button.setAttribute("temporary", value as unknown as string);
  }

  /**
   *
   * @param {boolean} value
   */
  setMobile(value: boolean) {
    this.#settings.mobile = value;
    if (!this.isUnloaded()) {
      if (value) {
        this.#tab!.linkedBrowser.setMobileUserAgent();
      } else {
        this.#tab!.linkedBrowser.unsetMobileUserAgent();
      }
      this.reload();
    }
  }

  getAlwaysOnTop() {
    return this.#settings.alwaysOnTop;
  }

  setAlwaysOnTop(value: boolean) {
    this.#settings.alwaysOnTop = value;
  }

  getZoom() {
    return this.#settings.zoom;
  }

  zoomOut() {
    const i =
      ZoomManagerWrapper.zoomValues.indexOf(
        ZoomManagerWrapper.snap(this.getZoom()),
      ) - 1;
    if (i >= 0) {
      const zoom = ZoomManagerWrapper.zoomValues[i];
      this.setZoom(zoom);
    }
  }

  zoomIn() {
    const i =
      ZoomManagerWrapper.zoomValues.indexOf(
        ZoomManagerWrapper.snap(this.getZoom()),
      ) + 1;
    if (i < ZoomManagerWrapper.zoomValues.length) {
      const zoom = ZoomManagerWrapper.zoomValues[i];
      this.setZoom(zoom);
    }
  }

  setZoom(zoom: number) {
    this.#settings.zoom = zoom;
    this.#tab?.linkedBrowser?.setZoom(zoom);
  }

  resetZoom() {
    this.setZoom(DEFAULT_ZOOM);
  }

  setLoadOnStartup(value: boolean) {
    this.#settings.loadOnStartup = value;
  }

  setLoadLastUrl(value: boolean) {
    this.#settings.loadLastUrl = value;
  }

  getUnloadOnClose() {
    return this.#settings.unloadOnClose;
  }

  setUnloadOnClose(value: boolean) {
    this.#settings.unloadOnClose = value;
  }

  getShortcut() {
    return this.#settings.shortcut;
  }

  setShortcut(value: string) {
    this.#settings.shortcut = value;
  }

  getHideToolbar() {
    return this.#settings.hideToolbar;
  }

  setHideToolbar(value: boolean) {
    this.#settings.hideToolbar = value;
  }

  setHideSoundIcon(value: boolean) {
    this.#settings.hideSoundIcon = value;
    this.#button.hideSoundIcon(value);
  }

  setHideNotificationBadge(value: boolean) {
    this.#settings.hideNotificationBadge = value;
    this.#button.hideNotificationBadge(value);
  }

  /**
   *
   * @param {number} value
   */
  setPeriodicReload(value: number) {
    this.#settings.periodicReload = value;
    if (!this.isUnloaded()) {
      this.#startTimer();
    }
  }
  setPinnedWidth(width: number) {
    this.#settings.floatingGeometry.width = `${width}px`;
  }

  getAnchor() {
    return this.#settings.floatingGeometry.anchor;
  }

  setAnchor(anchor: string) {
    this.#settings.floatingGeometry.anchor = anchor;
  }

  getOffsetXType() {
    return this.#settings.floatingGeometry.offsetXType;
  }

  setOffsetXType(offsetXType: string) {
    this.#settings.floatingGeometry.offsetXType = offsetXType;
  }

  getOffsetYType() {
    return this.#settings.floatingGeometry.offsetYType;
  }

  setOffsetYType(offsetYType: string) {
    this.#settings.floatingGeometry.offsetYType = offsetYType;
  }

  getWidthType() {
    return this.#settings.floatingGeometry.widthType;
  }

  setWidthType(widthType: string) {
    this.#settings.floatingGeometry.widthType = widthType;
  }

  getHeightType() {
    return this.#settings.floatingGeometry.heightType;
  }

  setHeightType(heightType: string) {
    this.#settings.floatingGeometry.heightType = heightType;
  }

  getSelectorEnabled() {
    return this.#settings.selectorEnabled;
  }

  setSelectorEnabled(value: boolean) {
    this.#settings.selectorEnabled = value;
  }

  getSelector() {
    return this.#settings.selector;
  }

  setSelector(selector: string) {
    this.#settings.selector = selector;
  }

  getFloatingGeometry() {
    return this.#settings.floatingGeometry;
  }

  setFloatingGeometry(geometry: FloatingWebPanelGeometrySettings) {
    this.#settings.floatingGeometry = geometry;
  }

  getPinnedGeometry() {
    return this.#settings.pinnedGeometry;
  }

  setPinnedGeometry(width: string) {
    this.#settings.pinnedGeometry.width = width;
  }

  pinned() {
    return this.#settings.pinned;
  }

  pin() {
    this.#settings.pinned = true;
  }

  unpin() {
    this.#settings.pinned = false;
  }

  go(url: string) {
    this.#tab!.linkedBrowser.go(url);
  }

  isMuted() {
    return this.#tab!.muted;
  }

  toggleMuteAudio() {
    this.#tab!.toggleMuteAudio();
  }

  remove() {
    if (this.#tab) {
      elements().webPanelsBrowser.removeWebPanelTab(this.#tab);
    }
    this.#button.remove();
  }

  /**
   *
   * @returns {WebPanelSettings}
   */
  dumpSettings() {
    return WebPanelSettings.fromObject(
      elements().sidebarWrapper.getPosition()!,
      controllers().sidebarGeometry.getDefaultFloatingOffsetCSS(),
      this.#settings.toObject(),
    );
  }

  dumpState() {
    return WebPanelState.fromObject(this.#state.toObject());
  }

  // The theme passes a second argument at one call site but logs only `message`.
  // Pyrefox: the theme dropped every argument after the message.
  #log(message: string, ...args: unknown[]) {
    debugLog(`Web panel ${this.getUUID()}:`, message, ...args);
  }
}
