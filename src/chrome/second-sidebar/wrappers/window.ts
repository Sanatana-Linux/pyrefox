// Consolidated module — merged from the former wrappers/*.mjs files.
import { Browser } from "../xul/base/browser";
import { Tab } from "../xul/base/tab";
import { TabPanelsWrapper, DialogBoxWrapper, type URI } from "./services";
import { XULElement } from "../xul/base/xul_element";

interface SessionStoreT {
  maybeDontRestoreTabs(window: Window): void;
  getWindows(): unknown[];
}

/** gBrowser as the sidebar uses it; tabs and browsers are XUL elements. */
interface SidebarTabBrowser {
  tabs: HTMLElement[];
  selectedTab: HTMLElement;
  selectedBrowser: HTMLElement;
  currentURI: URI;
  tabpanels: Element;
  getBrowserForTab(tab: HTMLElement): HTMLElement;
  getTabForBrowser(browser: HTMLElement): HTMLElement | null;
  addTab(url: string, options: { triggeringPrincipal: unknown; [key: string]: unknown }): HTMLElement;
  removeTab(tab: HTMLElement): void;
  selectTabAtIndex(index: number): void;
  addEventListener(type: string, callback: EventListenerOrEventListenerObject): void;
}

type DialogBox = ConstructorParameters<typeof DialogBoxWrapper>[0];

/** The browser window and the globals its scripts define on it. */
interface SidebarWindow extends Window {
  SessionStore: SessionStoreT;
  __SSi: string;
  gBrowser: SidebarTabBrowser;
  gDialogBox: DialogBox;
  fullScreen: boolean;
  mozInnerScreenX: number;
  mozInnerScreenY: number;
  docShell: {
    treeOwner: {
      QueryInterface(iid: unknown): {
        getInterface(iid: unknown): { XULBrowserWindow: unknown };
      };
    };
  };
  XULBrowserWindow: unknown;
}

/** Services members gecko.d.ts lacks. */
interface ServicesExtra {
  wm: { getMostRecentBrowserWindow(): Window | null };
  ww: {
    getWindowEnumerator(): Iterable<Window>;
    getWindowByName(name: string): Window | null;
  };
}

const services = Services as typeof Services & ServicesExtra;

export class SessionStoreWrapper {
  static get raw(): SessionStoreT {
    return (window as unknown as SidebarWindow).SessionStore;
  }
  static maybeDontRestoreTabs(window: WindowWrapper): void {
    this.raw.maybeDontRestoreTabs(window.raw);
  }

  static getWindowsCount(): number {
    return this.raw.getWindows().length;
  }
}

export class TabBrowserWrapper {
  #gBrowser: SidebarTabBrowser;

  constructor(gBrowser: SidebarTabBrowser) {
    this.#gBrowser = gBrowser;
  }

  get raw(): SidebarTabBrowser {
    return this.#gBrowser;
  }

  get currentURI(): URI {
    return this.raw.currentURI;
  }

  get tabs(): Tab[] {
    return this.raw.tabs.map((tab) => new Tab({ element: tab }));
  }

  get selectedTab(): Tab | null {
    if (!this.raw?.selectedTab) return null;
    return new Tab({ element: this.raw.selectedTab });
  }

  set selectedTab(tab: Tab) {
    this.raw.selectedTab = tab.getXUL();
  }

  get selectedBrowser(): Browser {
    return new Browser({ element: this.raw.selectedBrowser });
  }

  get tabpanels(): TabPanelsWrapper {
    return new TabPanelsWrapper(this.raw.tabpanels);
  }

  getBrowserForTab(tab: Tab): Browser {
    return new Browser({
      element: this.raw.getBrowserForTab(tab.getXUL()),
    });
  }

  getTabForBrowser(browser: Browser): Tab {
    return new Tab({
      element: this.raw.getTabForBrowser(browser.getXUL()),
    });
  }

  addTab(url: string, options: { triggeringPrincipal: unknown; [key: string]: unknown }): Tab {
    return new Tab({ element: this.raw.addTab(url, options) });
  }

  removeTab(tab: Tab): void {
    this.raw.removeTab(tab.getXUL());
  }

  selectTabAtIndex(index: number): void {
    this.raw.selectTabAtIndex(index);
  }

  addEventListener(type: string, callback: EventListenerOrEventListenerObject): void {
    this.raw.addEventListener(type, callback);
  }
}

export class WindowWrapper {
  #window: SidebarWindow;
  #gBrowser: TabBrowserWrapper;
  #gDialogBox: DialogBoxWrapper;

  constructor(chromeWindow: Window | null = null) {
    this.#window = (chromeWindow ?? window) as SidebarWindow;
    this.#gBrowser = new TabBrowserWrapper(this.raw.gBrowser);
    this.#gDialogBox = new DialogBoxWrapper(this.raw.gDialogBox);
  }

  get raw(): SidebarWindow {
    return this.#window;
  }

  get id(): string {
    return this.raw.__SSi;
  }

  get name(): string {
    return this.raw.name;
  }

  get gBrowser(): TabBrowserWrapper {
    return this.#gBrowser;
  }

  get gDialogBox(): DialogBoxWrapper {
    return this.#gDialogBox;
  }

  get document(): Document {
    return this.raw.document;
  }

  get documentElement(): XULElement | null {
    const documentElement = this.document?.documentElement;
    if (documentElement) {
      return new XULElement({ element: documentElement });
    }
    return null;
  }

  get fullScreen(): boolean {
    return this.raw.fullScreen;
  }

  get mozInnerScreenX(): number {
    return this.raw.mozInnerScreenX;
  }

  get mozInnerScreenY(): number {
    return this.raw.mozInnerScreenY;
  }

  dispatchEvent(event: Event): boolean {
    return this.raw.dispatchEvent(event);
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    this.raw.addEventListener(type, listener);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    this.raw.removeEventListener(type, listener);
  }

  relinkTreeOwner(): void {
    this.raw.docShell.treeOwner
      .QueryInterface(Ci.nsIInterfaceRequestor)
      .getInterface(Ci.nsIAppWindow).XULBrowserWindow =
      this.raw.XULBrowserWindow;
  }

  getComputedStyle(element: XULElement): CSSStyleDeclaration {
    return this.#window.getComputedStyle(element.getXUL());
  }

  static isEqual(lhs: WindowWrapper, rhs: WindowWrapper): boolean {
    return lhs.#window === rhs.#window;
  }
}

export class WindowManagerWrapper {
  static getMostRecentBrowserWindow(): WindowWrapper {
    return new WindowWrapper(services.wm.getMostRecentBrowserWindow());
  }
}

export class WindowWatcherWrapper {
  static getWindowEnumerator(): WindowWrapper[] {
    return Array.from(this.raw.getWindowEnumerator()).map(
      (window) => new WindowWrapper(window),
    );
  }

  static getWindowByName(name: string): WindowWrapper {
    return new WindowWrapper(this.raw.getWindowByName(name));
  }

  static get raw(): ServicesExtra["ww"] {
    return services.ww;
  }
}
