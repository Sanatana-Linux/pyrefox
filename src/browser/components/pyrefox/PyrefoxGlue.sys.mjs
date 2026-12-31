/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Startup glue, run once from the browser-before-ui-startup category.
// Registers the content stylesheets (the theme's userContent CSS keeps user
// origin, so its !important rules behave as before) and, in non-official
// builds only, the Lane 1 dev loader.

import { AppConstants } from "resource://gre/modules/AppConstants.sys.mjs";

// The theme's userContent.css tree, user origin as in a profile chrome/ folder.
// Built by .opencode/tools/build-chrome.mjs into content/pyrefox-theme/.
const CONTENT_SHEETS = ["chrome://pyrefox/content/pyrefox-theme/userContent.css"];

// The theme's userChrome.css tree. Firefox applies a profile userChrome.css as
// a user-origin sheet to every system-principal document; this does the same
// per document as its root element is inserted, so the sheet is in place
// before first paint and the theme's !important rules keep their origin.
const CHROME_SHEET = "chrome://pyrefox/content/pyrefox-theme/userChrome.css";

// ::part() selectors only match from author-origin sheets, so rules that reach
// into shadow roots live in a second sheet loaded as AUTHOR_SHEET.
const PARTS_SHEET = "chrome://pyrefox/content/pyrefox-theme/CSS/chrome/parts.css";

function watchChromeDocuments() {
  let logged = false;
  Services.obs.addObserver(doc => {
    try {
      if (!doc?.nodePrincipal?.isSystemPrincipal) {
        return;
      }
      const uri = doc.documentURI || "";
      if (uri.startsWith("about:blank")) {
        return;
      }
      const utils = doc.defaultView?.windowUtils;
      if (!utils) {
        return;
      }
      utils.loadSheetUsingURIString(CHROME_SHEET, utils.USER_SHEET);
      utils.loadSheetUsingURIString(PARTS_SHEET, utils.AUTHOR_SHEET);
      if (!logged && uri.startsWith("chrome://browser/content/browser.xhtml")) {
        logged = true;
        console.log("[pyrefox] userChrome.css applied to browser.xhtml");
      }
    } catch (e) {
      console.error("[pyrefox] userChrome.css failed:", e);
    }
  }, "document-element-inserted");
}

export const PyrefoxGlue = {
  _initialized: false,

  init() {
    if (this._initialized) {
      return;
    }
    this._initialized = true;

    // Must run first: it can repoint chrome://pyrefox/ before anything loads from it.
    if (!AppConstants.MOZILLA_OFFICIAL) {
      const { PyrefoxDevLoader } = ChromeUtils.importESModule(
        "resource:///modules/PyrefoxDevLoader.sys.mjs"
      );
      PyrefoxDevLoader.init();
    }

    try {
      const { PyrefoxRedirects } = ChromeUtils.importESModule(
        "resource:///modules/PyrefoxRedirects.sys.mjs"
      );
      PyrefoxRedirects.init();
    } catch (e) {
      console.error("[pyrefox] redirects failed:", e);
    }

    try {
      const { PyrefoxMemory } = ChromeUtils.importESModule(
        "resource:///modules/PyrefoxMemory.sys.mjs"
      );
      PyrefoxMemory.init();
    } catch (e) {
      console.error("[pyrefox] memory minimizer failed:", e);
    }

    try {
      const { PyrefoxSheets } = ChromeUtils.importESModule(
        "resource:///modules/PyrefoxSheets.sys.mjs"
      );
      PyrefoxSheets.init();
    } catch (e) {
      console.error("[pyrefox] sheet loaders failed:", e);
    }

    try {
      watchChromeDocuments();
    } catch (e) {
      console.error("[pyrefox] chrome sheet watcher failed:", e);
    }

    const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(
      Ci.nsIStyleSheetService
    );
    for (const spec of CONTENT_SHEETS) {
      try {
        const uri = Services.io.newURI(spec);
        if (!sss.sheetRegistered(uri, sss.USER_SHEET)) {
          sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
        }
      } catch (e) {
        console.error(`[pyrefox] content sheet ${spec} failed:`, e);
      }
    }
  },
};
