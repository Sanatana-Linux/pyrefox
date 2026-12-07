# Feature parity tracker

Goal: 100% of the theme's userChrome/userContent behaviour ("the theme"; snapshot in `theme/`, see `docs/theme-snapshot.md`)
baked into the Pyrefox build. No fx-autoconfig and no runtime profile-script loader in release builds.

Status key: **todo** · **ported** (TS written, builds) · **verified** (checked against the theme on stock Firefox, running in a Pyrefox build with no script loader)

Parity checks run only against a built Pyrefox. Until the fork skeleton builds, ports stop at **ported**.
The Library check from 2026-12-01 compared the port inside the theme's fx-autoconfig demo profile; it is
recorded below as a preliminary check and has to be redone against a Pyrefox build.

Target key:
- **page** = privileged `chrome://pyrefox/content/<name>/` page, Lit + TypeScript (`src/pages/`)
- **chrome** = TypeScript browser-window module, loaded from `browser.xhtml` via `jar.mn` (`src/chrome/`)
- **sys** = `.sys.mjs` module (`src/modules/`)
- **css-chrome** = `%include` into `browser.css` (author origin, no `!important` arms race)
- **css-content** = sheet registered at startup by a `.sys.mjs` loader

## Pages

| Feature | Theme source | Target | Status |
|---|---|---|---|
| Library (bookmarks, history, downloads, tab groups, bulk delete) | `resources/library/` | page | ported (preliminary check in the theme demo profile matched; redo against a Pyrefox build) |
| Home / new tab (all tabs, synced tabs, recently closed) | `resources/home/` | page | ported (`[hidden]` card/group fix applied to both copies) |
| Logins & passwords | `resources/logins/` | page | ported (logins.css already has a global `[hidden]` rule, so no CSS fix needed) |
| fss | none (`resources/fss/` does not exist) | not a component: it was the scratch folder second-sidebar's runtime patchers wrote patched Firefox modules into. Replaced by `patches/0003`–`0005` | closed |

## Chrome scripts (`JS/`)

| Script | Target | Status |
|---|---|---|
| AboutConfigMultipleSelection.uc.js | chrome (`src/chrome/features/about-config-multiselect.ts`) | ported |
| allTabsMenuExpansionPack.uc.js | chrome (`src/chrome/features/all-tabs-menu.ts`; pref changes now re-decorate every window's panel) | ported |
| autocompletePopupStyler.uc.js | chrome (`src/chrome/features/autocomplete-popup-styler.ts`) | ported |
| dropToSplit.uc.js | chrome (`src/chrome/features/drop-to-split.ts`; runs in every window instead of @onlyonce; content drop listener removed on unload) | ported |
| extendedStatusbar.uc.js | chrome (`src/chrome/features/statusbar.ts`; dead compact_buttons CSS dropped) | ported |
| homeRedirect.uc.js | sys (`src/modules/PyrefoxRedirects.ts`: sets `AboutNewTab.newTabURL` once at startup, so there is no upstream patch to rebase) | ported |
| libraryRedirect.uc.js | chrome (`src/chrome/features/library-redirect.ts`) | ported |
| loginsRedirect.uc.js | sys (`PyrefoxRedirects.ts`: patches `LoginHelper.openPasswordManager` once per app) | ported |
| minimizeMemory.uc.js | sys (`src/modules/PyrefoxMemory.ts`, once per app; the dead debug beep is dropped) | ported |
| openLinkInUnloadedTab.uc.js | chrome (`src/chrome/features/open-link-in-unloaded-tab.ts`; bookmarks/history sidebars reached via #sidebar on SidebarShown, Library window not covered; favicon via PlacesUtils.favicons.getFaviconForPage since promiseFaviconData is gone in Fx 161; failed icon fetch no longer throws; no window global) | ported |
| pdfTools.uc.js | pdf.js viewer (`src/toolkit/components/pdfjs/content/web/pyrefox-pdf-tools.{js,css}`, linked from `viewer.html` by `patches/0007`, packaged in `pdfjs.jar`; the viewer's CSP allows only `resource:` and `chrome:` sources, so both are packaged files and there are no inline styles; the button reuses the viewer's `.toolbarButton` markup with the thumbnail icon and sits after Download; it waits for `documentloaded`, because the theme's version could run before a document was open). Button confirmed by eye and page-to-PNG download confirmed working by the user | ported |
| privateWindowHomepage.uc.js | sys (`PyrefoxRedirects.ts`: private windows land on the configured homepage instead of about:privatebrowsing; app-wide startup module, not a per-window feature) | ported |
| quick_tabs.uc.js | chrome (`src/chrome/features/quick-tabs.ts` + `quick-tabs-css.ts`; per-container mouse listeners removed on close; F4 uses keycode so the close shortcut works; document/menu listeners and timers removed on unload; Google favicon lookup kept) | ported |
| quick_tabs_search.uc.js | chrome (`src/chrome/features/quick-tabs-search.ts`, replaces the `spike/ts/` spike; falls back to a normal tab if window.QuickTabs is missing) | ported |
| restart_button.uc.js | chrome (`src/chrome/features/restart.ts`; checks `getWidget(id)?.provider` before `createWidget`, because a duplicate id doesn't throw: it logs `unable to normalize widget` in every later window, including the web-panels window) | ported |
| restart_item_in_menu.uc.js | chrome (`src/chrome/features/restart.ts`; fixes the theme's double restart on left click) | ported |
| second_sidebar.uc.mjs + `resources/second-sidebar/` (99 files) | chrome (`src/chrome/features/second-sidebar.ts` + `src/chrome/second-sidebar/`, strict TS, no `@ts-nocheck`; runtime module rewriting replaced by engine patches `0003` CustomizeMode `#sb2-main` as panel, `0004` PopupNotifications `alwaysActive` for the web-panels window only, `0005` `window.PyrefoxToolboxHandlers`, `0006` CustomizableUI skips registered toolbar areas with no node yet (`#sb2-main` is built at delayed startup, so every window after the first threw `aToolbar is null`); patchers throw if a patch is missing; startup fixes: `#browser`/`#tabbrowser-tabbox` lookups are cached lazy getters (the chrome script loads from `<head>`), toolbar buttons set icon/tooltip only when given (no `chrome://browser/content/null`); icons at `chrome://pyrefox/content/second-sidebar/icons/`; dead `collapse`/`sidebar_splitters` controllers and `utils/files` dropped; 16 theme bugs fixed: chaining returns, `Widget.setDisabled`, null-button setup, missing `new-web-panel` placement, `"null"` tag, favicon leak to Google, `type="null"`, empty delete header, non-left clicks on toolbar buttons, zoom tooltips, pinned-geometry offset, pointer capture id, badge number, log args, `draganddrop` event, unload `ReferenceError`; 5 @verifier passes against the theme source) | ported |
| shortcutCheatsheet.uc.js | chrome (`src/chrome/features/shortcut-cheatsheet.ts` + `shortcut-labels.ts`; hotkey stays a runtime `<key>` from `pyrefox.shortcuts.hotkey` instead of a static `browser.xhtml` key; dead window `browser-delayed-startup-finished` listener dropped, 1.5 s migration timer kept; timers cleared on unload) | ported |
| sidebarMainOverflow.uc.mjs | chrome (`src/chrome/features/sidebar-main-overflow.ts`) | ported |
| sidebarWidth.uc.js | chrome (`src/chrome/features/sidebar-width.ts`) | ported |
| space_and_separator_restorer.uc.js | chrome (`src/chrome/features/space-separator-restorer.ts`) | ported |
| tabGroupColorPicker.uc.js | chrome (`src/chrome/features/tab-group-color-picker.ts`; disabled placeholder, as in the theme) | ported |
| tabGroupFolderToggle.uc.js | chrome (`src/chrome/features/tab-group-folder-toggle.ts`; agent sheet stays registered app-wide instead of being removed when the first window closes; collapse timers cleared on unload; no window global) | ported |
| tooltipShadowSupport.uc.js | chrome (`src/chrome/features/tooltip-shadow.ts`) | ported |
| uiAnimations.uc.js | chrome (`src/chrome/features/ui-animations.ts`) | ported |
| userChromeAgentAuthorSheetLoader.sys.mjs | sys (`src/modules/PyrefoxSheets.ts`; filename regex fixed to .au/.ag/.us only; missing chrome/ skipped; no double registration; reads `nsIFile.path` instead of `.target`, which threw `NS_ERROR_FILE_NOT_FOUND` on any profile without chrome/) | ported |
| userChromeDevtoolsSheetLoader.sys.mjs | sys (`src/modules/PyrefoxSheets.ts`; observer added only in a chrome_debugger_profile; `watchToolboxWindows` reads `.path` and has its own try/catch, so its failure no longer stops the sheet loaders; unverified whether PyrefoxGlue runs in the Browser Toolbox process) | ported |

## CSS

| Group | Files | Target | Status |
|---|---|---|---|
| Entry sheets | `userChrome.css`, `userContent.css`, `CSS/userChrome.uc.css`, `CSS/userContent.uc.css`, `resources/userChrome.ag.css`, `resources/userChrome.au.css` | css-chrome / css-content | ported (`.opencode/tools/build-chrome.mjs` stages them; `PyrefoxGlue.sys.mjs` loads `userContent.css` and `userChrome.css` as user sheets. `resources/userChrome.{ag,au}.css` are comment-only examples and are not shipped) |
| Common | `CSS/common/{colors,variables}.css` | css-chrome + css-content | ported |
| Chrome UI | 18 files in `CSS/chrome/` plus `parts.css` (new) | css-chrome | ported (`parts.css` is loaded as an author sheet because `::part()` does not match from user-origin sheets; urlbar search-button, urlbar radius, Firefox View alignment and customize-mode strip width were checked by eye in a dev build) |
| Content pages | 13 files in `CSS/content/` | css-content | ported |

## Assets

| Group | Theme source | Status |
|---|---|---|
| Branding icons | `resources/icons/` | ported + rebranded to **Pyrefox** (`src/browser/branding/pyrefox/`); all raster icons, Windows tiles, installer art, wordmarks and brand strings regenerated from the project's `pyrefox.svg`; macOS `Assets.car` and DMG `dsstore` remain stock (need a macOS toolchain to rebuild); Linux build shows the window title "… — Pyrefox" |
| Wallpaper, noise texture, notification icons | `resources/{wallpaper,texture,notifications}/` | ported (packaged under `content/{wallpaper,texture,notifications}`) |

## Prefs

13 theme prefs (theme `.documentation/preferences.md`), renamed from `userchrome.*` to `pyrefox.*`
with the same suffixes and defaults (e.g. `userchrome.animations.speed` → `pyrefox.animations.speed`).
Defaults live in `src/browser/components/pyrefox/00-pyrefox.js` (installed to
`browser/defaults/preferences/`, loads after firefox.js), together with the NixOS `firefox.nix`
settings minus the fx-autoconfig loader prefs. Values set under the old `userchrome.*` names are not
migrated. Status: ported.

## Known bugs carried from the theme

- `second_sidebar.uc.mjs` line 24: `ReferenceError: SidebarControllers is not defined` (seen in the
  Firefox 160 log on 2026-12-01). Fixed in the port: `src/chrome/features/second-sidebar.ts` imports
  `SidebarControllers` and registers `destroy()` on unload only after a successful inject.
- Library `[hidden]` rows/bulk bar: fixed in both copies on 2026-12-01.

## Extra scripts (veracruze/grandiose, not part of the theme)

Ported from github.com/veracruze/grandiose/tree/main/chrome/JS. Unlike the theme scripts these are
external user scripts, kept with their behaviour intact. Status: ported, not yet exercised in the dev build.

| Script | Target | Status |
|---|---|---|
| betterSplitViewSeparator.uc.js | `src/chrome/features/split-view-separator.ts` — drag guide for `.split-view-splitter`, snaps to thirds/quarters | ported |
| extensionIcons.uc.js | `src/chrome/features/extension-icons.ts` — tabs on moz-extension pages get the sharpest icon from the extension package | ported |
| FaviconUpgrader.uc.js | `src/chrome/features/favicon-upgrader.ts` — site icons, Places favicon DB writes, "Change favicon..." tab menu panel. Pref renamed `extensions.uc.faviconUpgrader.placesScope` → `pyrefox.faviconUpgrader.placesScope`; cache files keep their names so existing state is kept. The original's background sweep of all bookmarked sites was removed — lookups happen only for pages you visit or when you click 'Refresh this site'; no bulk fetching on startup | ported |
