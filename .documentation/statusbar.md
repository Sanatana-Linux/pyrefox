# Status bar

Adds a customizable toolbar along the bottom of the window (`#addonbar`). Link previews (`#statuspanel`) show in this bar instead of floating over the page. You can place toolbar buttons on it in customize mode.

![Status bar with a link preview and toolbar buttons](screenshots/14-statusbar.png)

Buttons that rely on the top toolbox's mouse handlers (downloads, all tabs, extensions, account) work on the bar too, because the feature mirrors those handlers. The Library button is left to the [Library redirect](library.md).

**Source:** `src/chrome/features/statusbar.ts`, a port of the theme's `extendedStatusbar.uc.js` (Aris, py).

Its state is stored under `browser.addonbar.*` prefs.

Dropped from the theme: the `compact_buttons` CSS, which was hard-coded off.
