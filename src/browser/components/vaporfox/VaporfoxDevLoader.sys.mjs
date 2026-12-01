/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Lane 1 dev loader. Built only when MOZILLA_OFFICIAL is unset (see moz.build),
// and active only when VAPORFOX_DEV_LOADER=1 is set in the environment.
//
// It registers <GreD>/vaporfox-dev/chrome.manifest, which maps
// chrome://vaporfox/content/ onto the writable dev dir (a symlink to
// dist/chrome). The baked jar registers the same package, and the later
// registration wins, so the browser runs the freshly built files without a
// rebuild. It loads no scripts itself: the code paths are identical to release.

const DEV_DIR = "vaporfox-dev";

export const VaporfoxDevLoader = {
  /** Absolute path of the active dev dir, or null when dev mode is off. */
  root: null,

  init() {
    if (Services.env.get("VAPORFOX_DEV_LOADER") !== "1") {
      return;
    }
    const dir = Services.dirsvc.get("GreD", Ci.nsIFile);
    dir.append(DEV_DIR);
    const manifest = dir.clone();
    manifest.append("chrome.manifest");
    if (!manifest.exists()) {
      console.warn(`[vaporfox] VAPORFOX_DEV_LOADER=1 but ${manifest.path} is missing; using baked files`);
      return;
    }
    Components.manager
      .QueryInterface(Ci.nsIComponentRegistrar)
      .autoRegister(manifest);
    this.root = dir.path;
    console.info(`[vaporfox] dev loader: chrome://vaporfox/content/ -> ${dir.path}`);
  },
};
