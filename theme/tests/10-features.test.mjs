// 10 — feature-level regression guards for the recently-added scripts.
//
// These pin the FF157-API decisions that fixed two regressions, so a future
// "cleanup" can't silently reintroduce the broken patterns:
//   - quick_tabs_search.uc.js must use the SearchService singleton, not the
//     removed Services.search, and must read the selection from a source that
//     works for remote content.
//   - homeRedirect.uc.js must drive the Firefox View new-tab override via the sanctioned
//     AboutNewTab.newTabURL override, not a progress-listener redirect that
//     NewTabPagePreloading bypasses.
//   - uiAnimations.uc.js must own the motion tokens and the kill-switch it
//     writes onto :root.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { rel, REPO } from "./lib/scan.mjs";

const qt = fs.readFileSync(`${REPO}/JS/quick_tabs_search.uc.js`, "utf8");

// Lines that are actual code (a `//`-comment or `/*`-block line is excluded) —
// lets us assert an API is used without tripping on a comment that names it.
const codeLines = (src) =>
  src
    .split("\n")
    .filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l))
    .join("\n");
const home = fs.readFileSync(`${REPO}/JS/homeRedirect.uc.js`, "utf8");
const anim = fs.readFileSync(`${REPO}/JS/uiAnimations.uc.js`, "utf8");
const animCss = fs.readFileSync(`${REPO}/CSS/chrome/animations.css`, "utf8");
const vars = fs.readFileSync(`${REPO}/CSS/common/variables.css`, "utf8");
const firefoxViewCss = fs.readFileSync(`${REPO}/CSS/content/firefox-view.css`, "utf8");
const addonsCss = fs.readFileSync(`${REPO}/CSS/content/about-addons.css`, "utf8");
const settingsPagesCss = fs.readFileSync(`${REPO}/CSS/content/settings-pages.css`, "utf8");
const pyrefoxRedirects = fs.readFileSync(`${REPO}/../src/modules/PyrefoxRedirects.ts`, "utf8");
const aboutPyrefoxViewPatch = fs.readFileSync(`${REPO}/../patches/0008-about-pyrefoxview.patch`, "utf8");
const statusbar = fs.readFileSync(`${REPO}/../src/chrome/features/statusbar.ts`, "utf8");
const sidebarCollapser = fs.readFileSync(
  `${REPO}/../src/chrome/second-sidebar/controllers/sidebar_main_collapser.ts`,
  "utf8",
);

/* ------------------------- quick_tabs_search.uc.js ------------------------- */

test("quicktabs search uses SearchService singleton, not Services.search", () => {
  // Check only real code lines — a comment may legitimately name the old API.
  assert.ok(
    !/\bServices\.search\b/.test(codeLines(qt)),
    "Services.search was removed in FF157 — use the SearchService module",
  );
  assert.match(qt, /SearchService:\s*"moz-src:\/\/\/toolkit\/components\/search\/SearchService\.sys\.mjs"/);
  assert.match(qt, /await\s+lazy\.SearchService\.init\(\)/);
  assert.match(qt, /lazy\.SearchService\.defaultEngine/);
  assert.match(qt, /\.getSubmission\(/);
});

test("quicktabs search selection path handles remote content", () => {
  // browser.documentGlobal is the *chrome* window; remote selections need the
  // gContextMenu snapshot or a JSWindowActor query.
  assert.match(qt, /gContextMenu\?\.selectedText/);
  assert.match(qt, /getActor\(\s*"ContextMenu"/s);
  assert.match(qt, /sendQuery\(\s*"QT:GetSelection"/);
});

test("quicktabs search hotkey defaults to Ctrl+Alt+S (not Ctrl+Shift+S)", () => {
  // Ctrl+Shift+S is Firefox's screenshot key; it must not be the default.
  const key = qt.match(/key:\s*"([^"]+)"/)?.[1];
  const mods = qt.match(/modifiers:\s*"([^"]+)"/)?.[1];
  assert.equal(key, "S");
  assert.equal(mods, "accel alt");
});

test("quicktabs search registers its menu item + key and exposes the API", () => {
  assert.match(qt, /"qt-context-search-menuitem"/);
  assert.match(qt, /"qt-key-search-selection"/);
  assert.match(qt, /window\.QuickTabsSearch\s*=/);
});

/* --------------------------- homeRedirect.uc.js ---------------------------- */

test("homeRedirect overrides via AboutNewTab.newTabURL (not a redirect listener)", () => {
  assert.match(home, /AboutNewTab:\s*"resource:\/\/\/modules\/AboutNewTab\.sys\.mjs"/);
  assert.match(home, /lazy\.AboutNewTab\.newTabURL\s*=\s*HOME/);
  // The whole point of the rewrite: no tab progress listener, no TabOpen hook,
  // no per-browser loadURI — the override is resolved centrally.
  assert.ok(
    !/addTabsProgressListener|onLocationChange|TabOpen/.test(home),
    "progress-listener/TabOpen redirect is bypassed by NewTabPagePreloading",
  );
});

test("homeRedirect reset path uses resetNewTabURL and only when it owns the value", () => {
  assert.match(home, /lazy\.AboutNewTab\.resetNewTabURL\(\)/);
  // Only reset if the current override is ours, so we never clobber an
  // extension-controlled new-tab page.
  assert.match(home, /lazy\.AboutNewTab\.newTabURL\s*===\s*HOME/);
});

test("homeRedirect re-applies on pref change and unloads cleanly", () => {
  assert.match(home, /Services\.prefs\.addObserver\(PREF, prefObserver\)/);
  assert.match(home, /Services\.prefs\.removeObserver\(PREF, prefObserver\)/);
  assert.match(home, /addEventListener\(\s*"unload"/);
});

test("homeRedirect points the homepage at the custom page without clobbering user choice", () => {
  // about:home is a separate channel from about:newtab; the startup page and
  // home button read browser.startup.homepage and never see the newTabURL
  // override, so the script must manage that pref itself.
  assert.match(home, /HOMEPAGE_PREF = "browser\.startup\.homepage"/);
  assert.match(home, /HOMEPAGE_DEFAULT = "about:home"/);
  assert.match(home, /setStringPref\(HOMEPAGE_PREF, HOME\)/);
  // Restore on disable, but only if the pref still holds our value.
  assert.match(home, /clearUserPref\(HOMEPAGE_PREF\)/);
  assert.match(home, /homepageIsOurs/);
  assert.match(
    home,
    /value === HOMEPAGE_DEFAULT \|\| value === HOME/,
    "a user-configured homepage is left alone",
  );
});

test("homeRedirect targets Pyrefox View and the custom Home page is gone", () => {
  assert.match(home, /const HOME = "about:pyrefoxview"/);
  assert.ok(!fs.existsSync(`${REPO}/resources/home`), "resources/home/ removed");
});

test("Pyrefox View has its own registered about: URI and is used for new tabs", () => {
  assert.match(pyrefoxRedirects, /const NEWTAB = "about:pyrefoxview"/);
  assert.match(aboutPyrefoxViewPatch, /\{"pyrefoxview", "chrome:\/\/browser\/content\/firefoxview\/firefoxview\.html"/);
  assert.match(aboutPyrefoxViewPatch, /'pyrefoxview'/);
  assert.equal(
    (aboutPyrefoxViewPatch.match(/\+              href="about:pyrefoxview#\$\{this\.shortPageName\}"/g) ?? []).length,
    2,
    "both View all links must stay on Pyrefox View",
  );
  assert.match(aboutPyrefoxViewPatch, /\+        url: "about:pyrefoxview#history"/);
});

test("Firefox View header uses the about-page canvas and separator", () => {
  assert.match(
    firefoxViewCss,
    /html\|header,[\s\S]*?background-color: var\(--firefoxcss-about-page-bg\) !important/,
  );
  assert.match(firefoxViewCss, /border-block-end: 1px solid var\(--glass-edge\) !important/);
  assert.match(
    firefoxViewCss,
    /html\|div\.sticky-container\.bottom-fade\s*\{[^}]*background-color:\s*var\(--firefoxcss-about-page-bg\) !important;[^}]*background-image:\s*var\(--firefoxcss-customize-menu-bg-image\) !important;[^}]*background-repeat:\s*repeat !important/,
  );
});

test("Firefox View link rows become exactly two columns at 2K widths", () => {
  assert.match(
    firefoxViewCss,
    /@media\s*\(min-width:\s*2000px\)\s*\{[\s\S]*?html\|\*\.fxview-tab-list\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
  );
  assert.match(firefoxViewCss, /html\|fxview-tab-row\s*\{[^}]*grid-column:\s*auto !important/);
});

test("Add-ons section labels span above the card grid", () => {
  assert.match(addonsCss, /\.list-section-heading\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/s);
  assert.match(addonsCss, /#page-header,[\s\S]*?grid-column:\s*1\s*\/\s*-1/s);
  assert.match(addonsCss, /addon-list > section,[\s\S]*?display:\s*grid !important/);
});

test("Firefox View navigation matches about-page buttons and uses one 72px logo", () => {
  assert.match(settingsPagesCss, /about:pyrefoxview/);
  assert.match(
    settingsPagesCss,
    /about:preferences[\s\S]*?about:addons[\s\S]*?about:pyrefoxview[\s\S]*?page-nav-button-border-radius:\s*var\(--firefoxcss-border-radius\)/,
  );
  assert.match(firefoxViewCss, /--page-nav-heading-logo-size:\s*72px !important/);
  assert.doesNotMatch(settingsPagesCss, /moz-page-nav::before/);
  assert.match(settingsPagesCss, /moz-page-nav-button,[\s\S]*?justify-content:\s*center !important/);
  assert.match(settingsPagesCss, /border-inline-end:\s*1px solid var\(--glass-edge\)/);
});

test("Preferences categories use the same compact rounded nav rail", () => {
  assert.match(settingsPagesCss, /@-moz-document url-prefix\("about:preferences"\)\s*\{[\s\S]*?#preferences-body \.navigation\s*\{[^}]*width:\s*60px !important/);
  assert.match(settingsPagesCss, /#categories > richlistitem\.category\s*\{[\s\S]*?border-radius:\s*var\(--firefoxcss-border-radius\) !important/);
  assert.match(settingsPagesCss, /#categories > richlistitem\.category:not\(\[disabled\]\):hover,[\s\S]*?#categories > richlistitem\.category\[selected\]/);
  assert.match(settingsPagesCss, /#categories > richlistitem\.category > \.category-name\s*\{[\s\S]*?clip-path:\s*inset\(50%\)/);
});

test("statusbar remains stable on inactive windows and visible in fullscreen", () => {
  assert.match(statusbar, /:root:-moz-window-inactive #addonbar/);
  assert.match(statusbar, /#main-window\[sizemode='fullscreen'\][\s\S]*?height: 26px !important/);
  assert.match(sidebarCollapser, /if \(\(window as unknown as \{ fullScreen: boolean \}\)\.fullScreen\) \{[\s\S]*?this\.uncollapse/);
  assert.match(sidebarCollapser, /if \([\s\S]*?window\.fullScreen \|\|/);
});

/* --------------------------- uiAnimations.uc.js ---------------------------- */

test("uiAnimations motion tokens are declared in CSS and consumed by animations.css", () => {
  // The JS only writes --uc-motion-speed live; the ease/glow tokens are pure CSS.
  assert.match(anim, /setProperty\(\s*"--uc-motion-speed"/);
  for (const token of ["--uc-motion-speed", "--uc-motion-ease", "--uc-motion-glow-spread"]) {
    assert.ok(vars.includes(token), `variables.css declares ${token}`);
    assert.ok(animCss.includes(`var(${token}`), `animations.css consumes var(${token})`);
  }
});

test("uiAnimations kill-switch writes the uc-animations attribute", () => {
  assert.match(anim, /setAttribute\(\s*"uc-animations"/);
  assert.match(animCss, /:root\[uc-animations="off"\]/);
});

test("uiAnimations no longer moves elements (fan removed)", () => {
  // Fan transform math, its observer wiring, and the prefers-reduced-motion
  // branch were deleted with the fan: swatches stay put so they can be clicked.
  assert.ok(
    !/setProperty\(\s*"transform"/.test(anim),
    "JS writes no transforms",
  );
  assert.ok(!/transform/.test(anim), "no transform math left");
  assert.ok(!/prefers-reduced-motion/.test(anim), "no media-query branch left");
  assert.match(animCss, /@media\s*\(prefers-reduced-motion/, "reduced-motion CSS kept");
});

/* ------------------------- logins page + redirect ------------------------- */

const loginsPage = fs.readFileSync(`${REPO}/resources/logins/logins.mjs`, "utf8");
const loginsRedirect = fs.readFileSync(`${REPO}/JS/loginsRedirect.uc.js`, "utf8");

test("logins page exists and is wired for privileged access", () => {
  assert.ok(fs.existsSync(`${REPO}/resources/logins/logins.html`), "logins.html exists");
  assert.ok(fs.existsSync(`${REPO}/resources/logins/logins.css`), "logins.css exists");
  // Uses the privileged LoginManager service.
  assert.match(loginsPage, /Services\.logins/);
  assert.match(loginsPage, /getAllLogins/);
});

test("logins page CSS keeps [hidden] authoritative over display rules", () => {
  // .menu/.context-menu/.dialog-backdrop set display:flex; without an
  // author [hidden] guard the UA's [hidden]{display:none} loses (author
  // origin wins) and the dialog + menus render open on load.
  const css = fs.readFileSync(`${REPO}/resources/logins/logins.css`, "utf8");
  assert.match(css, /\[hidden\]\s*\{[^}]*display:\s*none\s*!important/);
});

test("logins page gates password reveal and export behind re-auth", () => {
  // Both reveal and export must route through requireAuth -> requestReauth.
  assert.match(loginsPage, /requestReauth/);
  assert.match(loginsPage, /requireAuth/);
  const authCalls = (loginsPage.match(/await requireAuth\(\)/g) || []).length;
  assert.ok(authCalls >= 2, "reveal + copy + export all require auth");
});

test("logins page supports CSV, JSON and HTML export", () => {
  for (const fmt of ["csv", "json", "html"]) {
    assert.match(loginsPage, new RegExp(`["']${fmt}["']`), `export format "${fmt}" present`);
  }
  // CSV uses Firefox's own exporter for import-compatibility.
  assert.match(loginsPage, /LoginExport\.exportAsCSV/);
  // HTML export escapes values (no password -> markup injection).
  assert.match(loginsPage, /escapeHtml/);
});

test("logins page import handles CSV and JSON", () => {
  assert.match(loginsPage, /LoginCSVImport\.importFromCSV/);
  assert.match(loginsPage, /JSON\.parse/);
});

test("logins page has the full batch suite", () => {
  // select-all, bulk delete, bulk export, age/usage filters, sorting.
  for (const id of ["select-all", "bulk-delete", "bulk-export", "age-filter", "sort"]) {
    assert.match(loginsPage, new RegExp(`#${id}`), `#${id} wired`);
  }
  assert.match(loginsPage, /removeLoginAsync/);
  assert.match(loginsPage, /timesUsed/);
  assert.match(loginsPage, /timeLastUsed/);
});

test("loginsRedirect patches the single openPasswordManager choke point", () => {
  assert.match(loginsRedirect, /openPasswordManager/);
  // Keeps an unpatch path and restores the original.
  assert.match(loginsRedirect, /__loginsPageOriginal/);
  assert.match(loginsRedirect, /userchrome\.logins\.page\.enabled/);
  // Points at the new page.
  assert.match(loginsRedirect, /chrome:\/\/userchrome\/content\/logins\/logins\.html/);
});

/* ------------------------- library downloads manager ------------------------- */

const lib = fs.readFileSync(`${REPO}/resources/library/library.mjs`, "utf8");

test("downloads rows support retry of failed/incomplete downloads", () => {
  // Download.start() restarts a failed/canceled/incomplete download.
  assert.match(lib, /dl\.start\(\)/);
  assert.match(lib, /Retry/);
});

test("downloads rows can copy the download link", () => {
  // The original source URL is copied to the clipboard.
  assert.match(lib, /dl\.source\?\.url/);
  assert.match(lib, /Copy link/);
  assert.match(lib, /nsIClipboardHelper|clipboardhelper/);
});

/* ------------------------------- drop to split ------------------------------- */

const dts = fs.readFileSync(`${REPO}/JS/dropToSplit.uc.js`, "utf8");

test("drop-to-split creates a native split view via gBrowser.addTabSplitView", () => {
  assert.match(dts, /addTabSplitView/);
});

test("drop-to-split has content-area left/right drop zones", () => {
  assert.match(dts, /mk\([^)]*"left"\)/);
  assert.match(dts, /mk\([^)]*"right"\)/);
  assert.match(dts, /z\.dataset\.side\s*=\s*side/);
});

test("drop-to-split adds a tab context-menu item", () => {
  assert.match(dts, /tabContextMenu/);
  assert.match(dts, /dropToSplit-context-item/);
});

test("drop-to-split is behind the userchrome.dropToSplit.enabled pref", () => {
  assert.match(dts, /userchrome\.dropToSplit\.enabled/);
});

/* --------------------------- shortcut cheat-sheet --------------------------- */

const scs = fs.readFileSync(`${REPO}/JS/shortcutCheatsheet.uc.js`, "utf8");

test("shortcut cheatsheet exposes a registry and enumerates XUL keys", () => {
  assert.match(scs, /window\.PyrefoxShortcuts\s*=/);
  assert.match(scs, /register\(entry\)/);
  assert.match(scs, /querySelectorAll\("keyset key"\)/);
});

test("shortcut cheatsheet includes second-sidebar bindings from prefs", () => {
  assert.match(scs, /second-sidebar\.settings/);
  assert.match(scs, /second-sidebar\.web-panels/);
  assert.match(scs, /sidebarWidgetShortcut/);
  assert.match(scs, /lastWebPanelShortcut/);
});

test("shortcut cheatsheet adds a toolbar button and a searchable panel", () => {
  assert.match(scs, /CustomizableUI\.createWidget/);
  assert.match(scs, /pyrefox-shortcut-cheatsheet-panel/);
  assert.match(scs, /addEventListener\("input", renderList\)/);
  assert.match(scs, /openPopup/);
});

test("shortcut cheatsheet rows invoke their binding", () => {
  assert.match(scs, /invokeEntry/);
  assert.match(scs, /doCommand/);
  assert.match(scs, /dispatchShortcut/);
});

test("shortcut cheatsheet is behind userchrome.shortcuts.* prefs", () => {
  assert.match(scs, /userchrome\.shortcuts\.button/);
  assert.match(scs, /userchrome\.shortcuts\.hotkey/);
  assert.match(scs, /Ctrl\+Alt\+K/);
  assert.match(
    fs.readFileSync(`${REPO}/userChrome.css`, "utf8"),
    /CSS\/chrome\/shortcut-cheatsheet\.css/,
  );
});

/* ---------------------- about-page cards + chrome alignment ---------------------- */

const libCss = fs.readFileSync(`${REPO}/resources/library/library.css`, "utf8");
const loginsCss = fs.readFileSync(
  `${REPO}/resources/logins/logins.css`,
  "utf8",
);

test("library and logins use the about:addons card grid", () => {
  for (const css of [libCss, loginsCss]) {
    assert.match(css, /\.rows\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill/);
    assert.match(css, /\.row\s*\{[^}]*grid-template-columns:\s*auto auto minmax\(0,\s*1fr\) auto/);
  }
});

test("logins grid fits four compact cards at the widest viewport", () => {
  assert.match(loginsCss, /\.panels\s*\{[^}]*max-width:\s*1844px/);
  assert.match(loginsCss, /\.rows\s*\{[^}]*minmax\(420px,\s*1fr\)/);
  assert.match(loginsCss, /\.rows\s*\{[^}]*gap:\s*10px/);
});

test("logins usage filter exposes alerts and drops 90/180-day buckets", () => {
  const html = fs.readFileSync(`${REPO}/resources/logins/logins.html`, "utf8");
  assert.match(html, /<option value="alerts">Alerts<\/option>/);
  assert.match(html, /<option value="never-used">Never used<\/option>/);
  assert.match(html, /<option value="stale-365">Not used in a year<\/option>/);
  assert.doesNotMatch(html, /stale-90|stale-180/);
  assert.match(loginsPage, /LoginBreaches/);
  assert.match(loginsPage, /ensureAlerts/);
  assert.match(loginsPage, /case "alerts":/);
});

test("sidebar More tools panel is wide and distinct from the extensions grid", () => {
  const bo = fs.readFileSync(`${REPO}/CSS/chrome/buttons.css`, "utf8");
  assert.match(bo, /#sidebar-tools-overflow\s*\{[^}]*width:\s*min\(40em/);
  assert.match(bo, /#tools-overflow-list\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit/);
  assert.match(bo, /#appmenu-moreTools\s+\.panel-subview-body/);
});

test("status bar reuses the sidebar gradient's end colour", () => {
  const colors = fs.readFileSync(`${REPO}/CSS/common/colors.css`, "utf8");
  assert.match(colors, /--firefoxcss-sidebar-end-bg-color/);
  assert.match(
    fs.readFileSync(`${REPO}/JS/extendedStatusbar.uc.js`, "utf8"),
    /var\(--firefoxcss-sidebar-end-bg-color,\s*var\(--in-content-page-background\)\)/,
  );
});

test("second-sidebar web panels share the tab button metrics", () => {
  const sb = fs.readFileSync(
    `${REPO}/resources/second-sidebar/css/second_sidebar.mjs`,
    "utf8",
  );
  assert.match(sb, /\.toolbarbutton-1,\s*\n\s*\.sb2-main-button\s*\{/);
  assert.match(sb, /min-height:\s*var\(--tab-min-height\)\s*!important/);
  assert.match(
    sb,
    /width:\s*var\(--tab-collapsed-background-width, var\(--tab-min-height\)\)\s*!important/,
  );
  assert.match(
    sb,
    /--sb2-main-padding:\s*var\(--tab-margin-inline-inner, var\(--space-medium, 12px\)\)/,
  );
});

test("workspace button exposes its number as a visible moz-button label", () => {
  const pill = fs.readFileSync(
    `${REPO}/../src/chrome/features/workspaces/pill.ts`,
    "utf8",
  );
  assert.match(pill, /pill\.setAttribute\("type", "default"\)/);
  assert.match(pill, /pill\.label = String\(current\)/);
  assert.doesNotMatch(pill, /pill\.textContent = String\(current\)/);
});

test("floating web panel listens for outside presses from remote tab content", () => {
  const sidebar = fs.readFileSync(
    `${REPO}/../src/chrome/second-sidebar/controllers/sidebar.ts`,
    "utf8",
  );
  assert.match(sidebar, /content\.addEventListener\("mousedown"/);
  assert.match(sidebar, /sendAsyncMessage\("\$\{CONTENT_OUTSIDE_MESSAGE\}"/);
  assert.match(sidebar, /manager\.loadFrameScript\(/);
  assert.match(sidebar, /#watchMainTabContent\(\)/);
  assert.match(sidebar, /mainTabBrowser\.tabContainer\.addEventListener\("TabOpen"/);
  assert.match(sidebar, /!active\.getAlwaysOnTop\(\)/);
});

test("second-sidebar web-panel buttons receive rounded glass states", () => {
  const buttons = fs.readFileSync(`${REPO}/CSS/chrome/buttons.css`, "utf8");
  assert.match(buttons, /#sb2-main toolbarbutton\.sb2-main-button\s*\{[^}]*border-radius:\s*var\(--firefoxcss-border-radius\)/);
  assert.match(buttons, /#sb2-main toolbarbutton\.sb2-main-button:not\(\[disabled="true"\], \[checked\], \[open\], :active\):hover\s*\{[^}]*background:\s*var\(--glass-state\)/);
  assert.match(buttons, /#sb2-main toolbarbutton\.sb2-main-button:not\(\[disabled="true"\]\):is\(\[checked\], \[open\], :hover:active, :active\)\s*\{/);
});

test("first toolbar button is centred on the vertical tab icon axis", () => {
  const vt = fs.readFileSync(`${REPO}/CSS/chrome/vertical-tabs.css`, "utf8");
  assert.match(vt, /--tab-margin-inline-inner/);
  assert.doesNotMatch(vt, /--tab-inner-inline-margin/);
  assert.match(vt, /--tab-collapsed-background-width/);
  assert.match(vt, /#PanelUI-menu-button\s*\{[^}]*padding-inline-end/);
});

test("expanded vertical selected-tab background stays within tab gutters", () => {
  const vt = fs.readFileSync(`${REPO}/CSS/chrome/vertical-tabs.css`, "utf8");
  assert.match(
    vt,
    /#tabbrowser-tabs\[orient="vertical"\]\[expanded\][\s\S]*?\.tabbrowser-tab\[selected\][\s\S]*?\.tab-background\[selected\]\s*\{\s*inset-inline:\s*var\(--tab-margin-inline-inner\)\s*!important;/,
  );
});

test("vertical tabs meet the top bar with squared viewport corners", () => {
  const files = [
    fs.readFileSync(`${REPO}/CSS/chrome/colors.css`, "utf8"),
    fs.readFileSync(`${REPO}/CSS/chrome/vertical-tabs.css`, "utf8"),
    fs.readFileSync(`${REPO}/CSS/chrome/theme.css`, "utf8"),
  ];
  for (const css of files) {
    assert.match(css, /\.browserSidebarContainer\s*\{[^}]*border-radius:\s*0/);
  }
});

test("native vertical-tabs launcher stays collapsed with overflow-only tools", () => {
  assert.ok(fs.existsSync(`${REPO}/JS/sidebarMainOverflow.uc.mjs`));
  const script = fs.readFileSync(`${REPO}/JS/sidebarMainOverflow.uc.mjs`, "utf8");
  assert.match(script, /\.tools-and-extensions:not\(\.overflow-button\)\s*\{[^}]*display:\s*none/);
  assert.match(script, /#sidebar-tools-and-extensions-splitter\s*\{[^}]*display:\s*none/);
  assert.match(script, /querySelector\("sidebar-main"\)/);
  assert.match(script, /launcherExpanded\s*=\s*false/);
  assert.match(script, /shouldShowOverflowButton\s*=\s*true/);
  assert.match(script, /createCopyButton/);
  assert.match(script, /\.more-tools-button\s*\{[^}]*background:\s*transparent/);
  const vt = fs.readFileSync(`${REPO}/CSS/chrome/vertical-tabs.css`, "utf8");
  assert.match(vt, /sidebar-main::part\(overflow-button\)/);
  assert.match(vt, /sidebar-main \.actions-list > moz-button/);
  assert.doesNotMatch(vt, /#sidebar-main/);
  const colors = fs.readFileSync(`${REPO}/CSS/chrome/colors.css`, "utf8");
  assert.match(colors, /\.more-tools-button\s*\{[^}]*background-color:\s*transparent/);
});

test("second sidebar button rhythm matches native vertical tabs pitch", () => {
  const sb = fs.readFileSync(
    `${REPO}/resources/second-sidebar/css/second_sidebar.mjs`,
    "utf8",
  );
  assert.match(
    sb,
    /gap:\s*calc\(2 \* var\(--tab-margin-block-vertical, 2px\)\)/,
  );
  assert.doesNotMatch(sb, /--tab-block-margin/);
});

test("second-sidebar settings migrate the legacy padding default once", () => {
  const s = fs.readFileSync(
    `${REPO}/resources/second-sidebar/settings/settings.mjs`,
    "utf8",
  );
  assert.match(s, /const SETTINGS_VERSION = 2/);
  assert.match(s, /version < 2 && pref\.padding === "xxsmall"/);
  assert.match(s, /pref\.padding = "default"/);
  assert.match(s, /settingsVersion: SETTINGS_VERSION/);
  assert.match(
    s,
    /padding = "default"/,
    "constructor default must be the tab-matched value",
  );
});

test("customize mode patch avoids the local window TDZ", () => {
  const paths = [
    "resources/second-sidebar/patchers/customize_mode_patcher.mjs",
    "resources/second-sidebar/customize_mode_patcher.mjs",
  ];
  for (const path of paths) {
    const src = fs.readFileSync(`${REPO}/${path}`, "utf8");
    assert.match(src, /globalThis\.window\.CustomizableUI/);
    assert.doesNotMatch(src, /\$1window\.\$2\$3/);
  }
  const active = fs.readFileSync(`${REPO}/${paths[0]}`, "utf8");
  assert.match(active, /moz-src:\/\/\/browser\/components\/customizableui\/CustomizeMode\.sys\.mjs/);
});

test("blank tab loading surface matches the about-page background", () => {
  const colors = fs.readFileSync(`${REPO}/CSS/chrome/colors.css`, "utf8");
  assert.match(colors, /\.browserContainer\s*\{[^}]*background-color:\s*var\(--firefoxcss-about-page-bg\)/);
  assert.match(colors, /#tabbrowser-tabpanels\s*\{[^}]*var\(--firefoxcss-about-page-bg\)/);
  const newtab = fs.readFileSync(`${REPO}/CSS/content/new-tab.css`, "utf8");
  assert.match(newtab, /@-moz-document url\("about:blank"\)\s*\{[^}]*background-color:\s*var\(--firefoxcss-about-page-bg\)/);
});

test("tab-group colour fan removed entirely", () => {
  const ua = fs.readFileSync(`${REPO}/JS/uiAnimations.uc.js`, "utf8");
  const css = fs.readFileSync(`${REPO}/CSS/chrome/animations.css`, "utf8");
  assert.ok(!/tabGroupFan/.test(ua), "tabGroupFan pref gone");
  assert.ok(!/layoutFan/.test(ua), "layoutFan gone");
  assert.ok(!/resetFan/.test(ua), "resetFan gone");
  assert.ok(!/fan-open/.test(ua), "fan-open gone from JS");
  assert.ok(!/fan-open/.test(css), "fan-open gone from CSS");
});
