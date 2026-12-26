# Command palette

Port of [aph-browser/aph](https://github.com/aph-browser/aph)'s
`branding/src/palette/` (MPL-2.0), rewritten as TypeScript modules under
`src/chrome/features/command-palette/`.

Original files consulted:

- `branding/src/palette/00-core-open.js`
- `branding/src/palette/05-modes.js`
- `branding/src/palette/06-frecency.js`
- `branding/src/palette/10-workspace-accessors.js`
- `branding/src/palette/20-nav.js`
- `branding/src/palette/30-fuzzy.js`
- `branding/src/palette/35-places.js`
- `branding/src/palette/40-items.js`
- `branding/src/palette/50-ui.js`
- `branding/src/palette/60-control.js`
- `branding/src/palette/70-keys-init.js`
- `branding/command-palette.css`

Scope for the port (deliberately smaller than the original):

- `Ctrl+K` / `Cmd+K` toggles a filterable overlay.
- `Ctrl+L` keeps its stock behaviour (focus the URL bar); `Ctrl+Alt+L` opens
  the palette pre-filled with the current URL.
- Lists commands, open tabs and bookmarks; typed queries also search Places
  bookmarks and history, frecency-ordered, history hidden in private windows.
- Navigation fallback: URL-like input offers "Go to …"; other input offers one
  "Search <engine>" row per visible search engine (default first), so the
  engine can be chosen with the arrow keys; `Alt+Enter` opens in a new tab.
- Up/Down + Enter to run, Esc to close.

Omitted from the original: workspaces chip filtering, icon-pick mode, rename
prompt mode, the "bind" command rows (those belong to workspaces), and the
original's single-file `window.__aphPaletteLoaded` guard. Each concern lives
in its own module here instead.

The original shipped as one `command-palette.js` IIFE injected into
`browser.xhtml`. Here it is a feature module registered in
`pyrefox-chrome.ts`, built as part of `pyrefox-chrome.js`.