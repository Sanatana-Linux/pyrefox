import { debugLog } from "../../utils/log";
import { NetUtilWrapper, ScriptSecurityManagerWrapper, ZoomManagerWrapper } from "../../wrappers/services";
import { XULElement, type XULElementParams } from "./xul_element";

// XUL <browser> element (MozBrowser custom element).
interface BrowserElement extends HTMLElement {
  contentDocument: Document | null;
  currentURI: MozURI;
  canGoBack: boolean;
  canGoForward: boolean;
  contentTitle: string;
  browsingContext: { customUserAgent: string } | null;
  addProgressListener(listener: object, flags: number): void;
  goBack(): void;
  goForward(): void;
  reload(): void;
  loadURI(uri: MozURI, opts: { triggeringPrincipal: unknown }): void;
}

export class Browser extends XULElement {
  static ZOOM_DELTA = 0.1;
  constructor({
    id = null,
    classList = [],
    element,
  }: Pick<XULElementParams, "id" | "classList" | "element"> = {}) {
    super({ tag: "browser", id, classList, element });
  }

  get contentDocument(): Document | null {
    return (this.element as BrowserElement).contentDocument;
  }

  getCurrentUrl(): string {
    return (this.element as BrowserElement).currentURI.spec;
  }

  /**
   *
   * @param {object} progressListener
   * @returns {Browser}
   */
  addProgressListener(progressListener: object): this {
    (this.element as BrowserElement).addProgressListener(
      progressListener,
      (Ci.nsIWebProgress as { NOTIFY_ALL: number }).NOTIFY_ALL,
    );
    return this;
  }

  /**
   *
   * @returns {boolean}
   */
  canGoBack(): boolean {
    try {
      return (this.element as BrowserElement).canGoBack;
    } catch (error) {
      debugLog("Failed to get canGoBack:", error);
      return false;
    }
  }

  goBack(): this {
    (this.element as BrowserElement).goBack();
    return this;
  }

  /**
   *
   * @returns {boolean}
   */
  canGoForward(): boolean {
    try {
      return (this.element as BrowserElement).canGoForward;
    } catch (error) {
      debugLog("Failed to get canForward:", error);
      return false;
    }
  }

  goForward(): this {
    (this.element as BrowserElement).goForward();
    return this;
  }

  reload(): this {
    (this.element as BrowserElement).reload();
    return this;
  }

  /**
   *
   * @param {string} url
   * @returns {Browser}
   */
  go(url: string): this {
    (this.element as BrowserElement).loadURI(NetUtilWrapper.newURI(url) as MozURI, {
      triggeringPrincipal: ScriptSecurityManagerWrapper.getSystemPrincipal(),
    });

    return this;
  }

  getZoom(): number {
    return ZoomManagerWrapper.getZoomForBrowser(this) as number;
  }

  setZoom(value: number): this {
    ZoomManagerWrapper.setZoomForBrowser(this, value);
    return this;
  }

  getTitle(): string {
    return (this.element as BrowserElement).contentTitle;
  }

  /**
   *
   * @param {string} userAgent
   * @returns {Browser}
   */
  setCustomUserAgent(userAgent: string): this {
    const browsingContext = (this.element as BrowserElement).browsingContext;
    if (browsingContext && userAgent !== browsingContext.customUserAgent) {
      browsingContext.customUserAgent = userAgent;
    }
    return this;
  }
}
