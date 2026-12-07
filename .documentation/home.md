# Home / new tab page

The new tab and home page collect your tabs in one place, shown as a 5-column card grid split into five views: **Open Tabs**, **Hidden Tabs**, **Groups**, **Other Devices** (synced tabs) and **Recently Closed**. The page updates live as tabs open, close, move or change group.

![Home page](screenshots/01-home.png)

**Source:** `src/pages/home/home.{ts,html,css}`. It is a Lit port of the theme's `resources/home/home.mjs` and runs as a privileged `chrome://pyrefox/content/home/home.html` document.

## How it becomes the new tab page

`PyrefoxRedirects` (`src/modules/PyrefoxRedirects.ts`) runs once at startup and sets `AboutNewTab.newTabURL` to the home page. No upstream file is patched, so there is nothing to rebase. The same module also sends new private windows to the configured homepage instead of `about:privatebrowsing`.

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.home.newtab.enabled` | `true` | Use the home page for new tabs |
| `pyrefox.home.debug` | `false` | Extra logging from the redirect |
| `pyrefox.debug.verbose` | `false` | General Pyrefox console logging |
