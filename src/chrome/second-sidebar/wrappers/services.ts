// Consolidated module — merged from the former wrappers/*.mjs files.
import type { Browser } from "../xul/base/browser";

export interface URI extends MozURI {
  scheme: string;
  host: string;
  specIgnoringRef: string;
}

export interface PublicIdentity {
  userContextId: number;
  name: string;
  public: boolean;
  color: string;
  icon: string;
}

export interface Observer {
  observe(subject: unknown, topic: string, data?: string): void;
}

interface DialogBox {
  dialog: { close(): void };
}

interface Favicon {
  uri: URI;
}

/** Globals that browser.xhtml scripts define on the chrome window and gecko.d.ts lacks. */
interface ServicesWindow {
  AppConstants: { BROWSER_CHROME_URL: string };
  BrowserCommands: { tryToCloseWindow(event?: Event): void };
  ContextualIdentityService: {
    ensureDataReady(): void;
    getPublicUserContextIds(): number[];
    getPublicIdentityFromId(userContextId: number | string): PublicIdentity | null;
    getUserContextLabel(userContextId: number | string): string;
  };
  Favicons: {
    setDefaultIconURIPreferredSize(value: number): void;
    // Older Firefox only; newer builds have getFaviconForPage instead.
    getFaviconURLForPage?(uri: URI, callback: (uri: URI | null) => void): void;
    getFaviconForPage(uri: URI): Promise<Favicon | null>;
  };
  gCustomizeMode: {
    enter(): void;
    _customizing: boolean;
    unwrapToolbarItem(wrapper: Element): void;
  };
  openTrustedLinkIn(url: string, where: string): void;
  gNavToolbox: EventTarget;
  NetUtil: { newURI(url: string): URI };
  SidebarController: { _positionStart: boolean; reversePosition(): void };
  ZoomManager: {
    MIN: number;
    MAX: number;
    zoomValues: number[];
    getZoomForBrowser(browser: Element): number;
    setZoomForBrowser(browser: Element, value: number): void;
    snap(value: number): number;
  };
}

/** Services members gecko.d.ts lacks. */
interface ServicesExtra {
  prefs: { setBoolPref(name: string, value: boolean): void };
  scriptSecurityManager: { DEFAULT_USER_CONTEXT_ID: number };
  search: { defaultEngine: { getSubmission(query: string): { uri: URI } } | null };
}

const chromeWindow = window as unknown as ServicesWindow;
const services = Services as typeof Services & ServicesExtra;

export class AppConstantsWrapper {
  static BROWSER_CHROME_URL: string = chromeWindow.AppConstants.BROWSER_CHROME_URL;
}

export class BrowserCommandsWrapper {
  static tryToCloseWindow(event?: Event): void {
    chromeWindow.BrowserCommands.tryToCloseWindow(event);
  }
}

export class ChromeUtilsWrapper {
  static generateQI(interfaces: unknown[]): unknown {
    return (
      ChromeUtils as typeof ChromeUtils & { generateQI(interfaces: unknown[]): unknown }
    ).generateQI(interfaces);
  }
}

export class ClipboardHelperWrapper {
  static clipboardHelper = Cc[
    "@mozilla.org/widget/clipboardhelper;1"
  ].getService(Ci.nsIClipboardHelper);

  static copyString(value: string): void {
    this.clipboardHelper.copyString(value);
  }
}

export class ContextualIdentityServiceWrapper {
  static ensureDataReady(): void {
    chromeWindow.ContextualIdentityService.ensureDataReady();
  }

  static getPublicUserContextIds(): number[] {
    return chromeWindow.ContextualIdentityService.getPublicUserContextIds();
  }

  static getPublicIdentityFromId(userContextId: number | string): PublicIdentity | null {
    return chromeWindow.ContextualIdentityService.getPublicIdentityFromId(userContextId);
  }

  static getUserContextLabel(userContextId: number | string): string {
    return chromeWindow.ContextualIdentityService.getUserContextLabel(userContextId);
  }
}

export class DialogBoxWrapper {
  #gDialogBox: DialogBox;

  constructor(gDialogBox: DialogBox) {
    this.#gDialogBox = gDialogBox;
  }

  get raw(): DialogBox {
    return this.#gDialogBox;
  }

  closeDialog(): void {
    this.raw.dialog.close();
  }
}

export class FaviconsWrapper {
  static setDefaultIconURIPreferredSize(value: number): void {
    chromeWindow.Favicons.setDefaultIconURIPreferredSize(value);
  }

  static getFaviconURLForPage(uri: URI, callback: (uri: URI | null) => void): void {
    if ("getFaviconURLForPage" in chromeWindow.Favicons) {
      chromeWindow.Favicons.getFaviconURLForPage!(uri, callback);
    } else {
      chromeWindow.Favicons.getFaviconForPage(uri).then((favicon) =>
        callback(favicon ? favicon.uri : null),
      );
    }
  }
}

export class gCustomizeModeWrapper {
  static enter(): void {
    chromeWindow.gCustomizeMode.enter();
  }

  static get _customizing(): boolean {
    return chromeWindow.gCustomizeMode._customizing;
  }

  static unwrapToolbarItem(wrapper: Element): void {
    chromeWindow.gCustomizeMode.unwrapToolbarItem(wrapper);
  }
}

export const OPEN_URL_IN = {
  TAB: "tab",
  BACKGROUND_TAB: "tabshifted",
};

export const openTrustedLinkInWrapper = (url: string, where: string): void => {
  chromeWindow.openTrustedLinkIn(url, where);
};

export class gNavToolboxWrapper {
  static addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    chromeWindow.gNavToolbox.addEventListener(type, listener);
  }
}

export class NetUtilWrapper {
  static newURI(url: string): URI {
    return chromeWindow.NetUtil.newURI(url);
  }
}

export class ObserversWrapper {
  // XPCOM accepts an nsIObserver object as well as a function; gecko.d.ts types only the function.
  static addObserver(observer: Observer, topic: string): void {
    Services.obs.addObserver(observer as unknown as MozObserver, topic);
  }

  static removeObserver(observer: Observer, topic: string): void {
    Services.obs.removeObserver(observer as unknown as MozObserver, topic);
  }

  static notifyObservers(subject: unknown, topic: string): void {
    Services.obs.notifyObservers(subject, topic);
  }
}

export class PreferencesWrapper {
  static prefHasUserValue(pref: string): boolean {
    return Services.prefs.prefHasUserValue(pref);
  }

  static getStringPref(pref: string): string {
    return Services.prefs.getStringPref(pref);
  }

  static setStringPref(pref: string, value: string): void {
    return Services.prefs.setStringPref(pref, value);
  }

  static getBoolPref(pref: string): boolean {
    return Services.prefs.getBoolPref(pref);
  }

  static setBoolPref(pref: string, value: boolean): void {
    return services.prefs.setBoolPref(pref, value);
  }
}

export class ScriptSecurityManagerWrapper {
  static DEFAULT_USER_CONTEXT_ID: number =
    services.scriptSecurityManager.DEFAULT_USER_CONTEXT_ID;

  static getSystemPrincipal(): unknown {
    return Services.scriptSecurityManager.getSystemPrincipal();
  }
}

export class SearchService {
  static async getDefaulSubmissionUrl(query: string): Promise<string | null> {
    const defaultEngine = services.search.defaultEngine;
    if (!defaultEngine) return null;
    const submission = await defaultEngine.getSubmission(query);
    return submission.uri.spec;
  }
}

export class SidebarControllerWrapper {
  static get _positionStart(): boolean {
    return chromeWindow.SidebarController._positionStart;
  }

  static reversePosition(): void {
    chromeWindow.SidebarController.reversePosition();
  }
}

export class TabPanelsWrapper {
  #tabpanels: Element;

  constructor(tabpanels: Element) {
    this.#tabpanels = tabpanels;
  }

  get raw(): Element {
    return this.#tabpanels;
  }

  addEventListener(type: string, callback: EventListenerOrEventListenerObject): void {
    this.raw.addEventListener(type, callback);
  }
}

export class ZoomManagerWrapper {
  static MIN: number = chromeWindow.ZoomManager.MIN;
  static MAX: number = chromeWindow.ZoomManager.MAX;

  static getZoomForBrowser(browser: Browser): number {
    return chromeWindow.ZoomManager.getZoomForBrowser(browser.getXUL());
  }

  static setZoomForBrowser(browser: Browser, value: number): void {
    return chromeWindow.ZoomManager.setZoomForBrowser(browser.getXUL(), value);
  }

  static get zoomValues(): number[] {
    return chromeWindow.ZoomManager.zoomValues;
  }

  static snap(value: number): number {
    return chromeWindow.ZoomManager.snap(value);
  }
}
