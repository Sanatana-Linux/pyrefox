/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Startup glue, run once from the browser-before-ui-startup category.
// Registers the content stylesheets (the theme's userContent CSS keeps user
// origin, so its !important rules behave as before) and, in non-official
// builds only, the Lane 1 dev loader.

import { AppConstants } from "resource://gre/modules/AppConstants.sys.mjs";

// Filled in when the CSS port lands (docs/parity.md, CSS section).
const CONTENT_SHEETS = [];

export const VaporfoxGlue = {
  _initialized: false,

  init() {
    if (this._initialized) {
      return;
    }
    this._initialized = true;

    // Must run first: it can repoint chrome://vaporfox/ before anything loads from it.
    if (!AppConstants.MOZILLA_OFFICIAL) {
      const { VaporfoxDevLoader } = ChromeUtils.importESModule(
        "resource:///modules/VaporfoxDevLoader.sys.mjs"
      );
      VaporfoxDevLoader.init();
    }

    try {
      const { VaporfoxRedirects } = ChromeUtils.importESModule(
        "resource:///modules/VaporfoxRedirects.sys.mjs"
      );
      VaporfoxRedirects.init();
    } catch (e) {
      console.error("[vaporfox] redirects failed:", e);
    }

    try {
      const { VaporfoxMemory } = ChromeUtils.importESModule(
        "resource:///modules/VaporfoxMemory.sys.mjs"
      );
      VaporfoxMemory.init();
    } catch (e) {
      console.error("[vaporfox] memory minimizer failed:", e);
    }

    try {
      const { VaporfoxSheets } = ChromeUtils.importESModule(
        "resource:///modules/VaporfoxSheets.sys.mjs"
      );
      VaporfoxSheets.init();
    } catch (e) {
      console.error("[vaporfox] sheet loaders failed:", e);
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
        console.error(`[vaporfox] content sheet ${spec} failed:`, e);
      }
    }
  },
};
