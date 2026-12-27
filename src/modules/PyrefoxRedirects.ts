// App-wide redirects, run once at startup from PyrefoxGlue. Ports of the
// theme's JS/homeRedirect.uc.js, JS/loginsRedirect.uc.js and
// JS/privateWindowHomepage.uc.js. Each patches a singleton shared by every
// window (AboutNewTab, LoginHelper, a global observer), so they run once per
// app here instead of once per window as in the theme.
// Built to dist/modules/PyrefoxRedirects.sys.mjs by build-chrome.mjs.

interface AboutNewTabT {
  initialized: boolean;
  init(): void;
  newTabURL: string;
  resetNewTabURL(): void;
}
interface PasswordManagerHelperT {
  openPasswordManager(win: MozChromeWindow | null, options?: unknown): unknown;
}
interface PrivateBrowsingUtilsT {
  isWindowPrivate(win: unknown): boolean;
}

const lazy = {} as {
  AboutNewTab: AboutNewTabT;
  LoginHelper: PasswordManagerHelperT;
  PrivateBrowsingUtils: PrivateBrowsingUtilsT;
};
ChromeUtils.defineESModuleGetters(lazy, {
  AboutNewTab: "resource:///modules/AboutNewTab.sys.mjs",
  LoginHelper: "resource://gre/modules/LoginHelper.sys.mjs",
  PrivateBrowsingUtils: "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
});

/** New tabs and the homepage open Pyrefox View. */
const NEWTAB = "about:pyrefoxview";
/** URLs of the removed custom Home page; a profile still holding one is migrated. */
const OLD_HOME = [
  "chrome://pyrefox/content/home/home.html",
  "chrome://userchrome/content/home/home.html",
];
const LOGINS = "chrome://pyrefox/content/logins/logins.html";
const NEWTAB_PREF = "pyrefox.newtab.firefoxview";
const LOGINS_PREF = "pyrefox.logins.page.enabled";
const DEBUG_PREF = "pyrefox.debug.verbose";
const HOMEPAGE_PREF = "browser.startup.homepage";
const HOMEPAGE_DEFAULT = "about:home";
const PRIVATE_HOME = "about:privatebrowsing";

const debug = (...args: unknown[]) => {
  if (Services.prefs.getBoolPref(DEBUG_PREF, false)) console.log("[pyrefox newtab]", ...args);
};

/* ------------------------------------------------------------ new tab / home */

const newtabEnabled = () => Services.prefs.getBoolPref(NEWTAB_PREF, true);
const isOurs = (url: string) => url === NEWTAB || OLD_HOME.includes(url);

/**
 * True while browser.startup.homepage carries no user decision of its own:
 * no user value, the built-in default, or a URL we set.
 */
function homepageIsOurs(): boolean {
  if (!Services.prefs.prefHasUserValue(HOMEPAGE_PREF)) return true;
  const value = Services.prefs.getStringPref(HOMEPAGE_PREF);
  return value === HOMEPAGE_DEFAULT || isOurs(value);
}

function applyHomepage(): void {
  try {
    if (newtabEnabled()) {
      if (homepageIsOurs() && Services.prefs.getStringPref(HOMEPAGE_PREF, "") !== NEWTAB) {
        Services.prefs.setStringPref(HOMEPAGE_PREF, NEWTAB);
        debug("homepage ->", NEWTAB);
      }
    } else if (Services.prefs.prefHasUserValue(HOMEPAGE_PREF)) {
      if (isOurs(Services.prefs.getStringPref(HOMEPAGE_PREF))) {
        Services.prefs.clearUserPref(HOMEPAGE_PREF);
        debug("homepage restored to default");
      }
    }
  } catch (e) {
    console.error("[pyrefox] homepage apply failed:", e);
  }
}

function applyNewTab(): void {
  try {
    const ant = lazy.AboutNewTab;
    if (newtabEnabled()) {
      // init() first, so a later init() sees our override and keeps it.
      if (!ant.initialized) ant.init();
      if (ant.newTabURL !== NEWTAB) ant.newTabURL = NEWTAB;
      debug("newTabURL ->", ant.newTabURL);
    } else if (isOurs(ant.newTabURL)) {
      ant.resetNewTabURL();
      debug("newTabURL reset");
    }
  } catch (e) {
    console.error("[pyrefox] new-tab apply failed:", e);
  }
  applyHomepage();
}

/* ------------------------------------------------------------ logins */

function openOrFocus(win: MozChromeWindow, url: string): void {
  for (const tab of win.gBrowser.tabs) {
    if ((tab.linkedBrowser?.currentURI?.spec ?? "").startsWith(url)) {
      win.gBrowser.selectedTab = tab;
      win.focus();
      return;
    }
  }
  win.gBrowser.selectedTab = win.gBrowser.addTab(url, {
    triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
  });
  win.focus();
}

/** Every password-manager entry point funnels through LoginHelper.openPasswordManager. */
function patchLogins(): void {
  const helper = lazy.LoginHelper;
  const original = helper.openPasswordManager;
  helper.openPasswordManager = function (win, options) {
    const target = win?.gBrowser ? win : Services.wm.getMostRecentWindow("navigator:browser");
    if (!Services.prefs.getBoolPref(LOGINS_PREF, true) || !target) {
      return original.call(this, win, options);
    }
    openOrFocus(target, LOGINS);
    return undefined;
  };
}

/* ------------------------------------------------------------ private windows */

/**
 * browser.startup.page: 1 and 3 mean "home page". Returns the first homepage
 * URL, or null when the user wants a blank page or a restored session.
 */
function startupURL(): string | null {
  try {
    const page = Services.prefs.getIntPref("browser.startup.page", 1);
    if (page !== 1 && page !== 3) return null;
    const home = Services.prefs.getStringPref(HOMEPAGE_PREF, "").split("|")[0].trim();
    return home && home !== "about:blank" ? home : null;
  } catch {
    return null;
  }
}

/** Private windows land on the configured homepage instead of about:privatebrowsing. */
const onWindowReady: MozObserver = (subject) => {
  try {
    const win = subject as MozChromeWindow | null;
    if (!win?.gBrowser || !lazy.PrivateBrowsingUtils.isWindowPrivate(win)) return;
    const url = startupURL();
    if (!url) return;
    const browser = win.gBrowser.selectedBrowser;
    // Replace only the default landing page, not an explicit navigation.
    if (browser?.currentURI?.spec !== PRIVATE_HOME) return;
    browser.loadURI(Services.io.newURI(url), {
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
    });
  } catch (e) {
    console.error("[pyrefox] private homepage failed:", e);
  }
};

/* ------------------------------------------------------------ init */

let initialized = false;

export const PyrefoxRedirects = {
  init(): void {
    if (initialized) return;
    initialized = true;

    applyNewTab();
    Services.prefs.addObserver(NEWTAB_PREF, applyNewTab);
    // Re-assert if something else moves the new-tab URL away from Firefox View.
    Services.obs.addObserver((_s, _t, data) => {
      if (newtabEnabled() && data !== NEWTAB) applyNewTab();
    }, "newtab-url-changed");

    try {
      patchLogins();
    } catch (e) {
      console.error("[pyrefox] logins patch failed:", e);
    }

    Services.obs.addObserver(onWindowReady, "browser-delayed-startup-finished");
  },
};
