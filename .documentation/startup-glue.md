# Startup glue and dev loader

`PyrefoxGlue.sys.mjs` runs once at startup (from the `browser-before-ui-startup` category). It puts the built-in theme in place and starts the app-wide modules.

**Source:** `src/browser/components/pyrefox/` (`PyrefoxGlue.sys.mjs`, `PyrefoxDevLoader.sys.mjs`, `00-pyrefox.js`, `Pyrefox.manifest`, `jar.mn`).

## What it loads

| Sheet | Origin | Applied to |
|---|---|---|
| `userContent.css` | User | Content pages, registered once |
| `userChrome.css` | User | Every system-principal document, as its root element is inserted |
| `CSS/chrome/parts.css` | Author | The same documents |

User origin keeps the theme's `!important` rules behaving as they do in a profile `chrome/` folder. Sheets go in before first paint. `parts.css` is separate because `::part()` selectors only match from author-origin sheets.

It also starts [Memory minimizer](memory-minimizer.md), the redirects that open Firefox View for new tabs and send Passwords to [Logins](logins.md), and [Extra stylesheet loaders](sheet-loaders.md).

The per-window features are a separate bundle, `pyrefox-chrome.js`, which `browser.xhtml` loads after `browser-main.js` (`patches/0002`). Each feature's `init()` runs after the window's load event. A feature that throws logs `[pyrefox] <name> failed:` and the rest still run.

## Default prefs

`00-pyrefox.js` is installed to `browser/defaults/preferences/`. It is named so it loads after `firefox.js` and overrides its defaults. Your own `prefs.js` and `user.js` still win. It holds the theme prefs (`pyrefox.*`) and the NixOS `firefox.nix` settings, minus the prefs that only existed to run fx-autoconfig.

## Dev loader

Only built when `MOZILLA_OFFICIAL` is unset, and only active with `PYREFOX_DEV_LOADER=1` in the environment. It registers `<GreD>/pyrefox-dev/chrome.manifest`, which points `chrome://pyrefox/content/` at a writable dev folder (a symlink to `dist/chrome`). The later registration wins, so the browser runs freshly built theme files without an engine rebuild. It loads no scripts itself, so code paths match release builds.
