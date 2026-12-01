import { XULElement } from "./xul/base/xul_element";

export class BrowserElements {
  static root = new XULElement({ element: window.document.documentElement });

  // Vaporfox: vaporfox-chrome.js loads from <head> in browser.xhtml, before
  // <body> is parsed, so these lookups must wait until first use. Each getter
  // caches its wrapper, so callers still share one object like the theme's
  // static fields.
  static #browser: XULElement | null = null;
  static #tabbrowserTabbox: XULElement | null = null;

  static get browser(): XULElement {
    return (this.#browser ??= new XULElement({
      element: document.getElementById("browser"),
    }));
  }

  static get tabbrowserTabbox(): XULElement {
    return (this.#tabbrowserTabbox ??= new XULElement({
      element: document.getElementById("tabbrowser-tabbox"),
    }));
  }

  static get customizationContainer() {
    return new XULElement({
      element: document.getElementById("customization-container"),
    });
  }

  static get notificationPopup() {
    return new XULElement({
      element: document.getElementById("notification-popup"),
    });
  }

  static get contentAreaContextMenu() {
    return new XULElement({
      element: document.getElementById("contentAreaContextMenu"),
    });
  }

  static get menuApiPopup() {
    return new XULElement({
      element: document.querySelector('menupopup[menu-api="true"]'),
    });
  }
}
