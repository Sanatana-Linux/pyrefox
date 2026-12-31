# Solid Glass design

Pyrefox's look is a port of [Solid Glass](https://github.com/deeplethe/solid-glass) to Firefox chrome. The CSS ships inside the build (`chrome://pyrefox/content/pyrefox-theme/`) and is registered at startup by `PyrefoxGlue.sys.mjs` (see [Startup glue](startup-glue.md)). No profile `chrome/` folder and no script loader are involved.

![App menu: a popover pane with rim, hairline and shade](screenshots/05-app-menu.png)

## The four rules

1. **Finish at the edge.** Each pane has a line of light on top (rim), a hairline all round and a shadow underneath. The face never gets a gradient.
2. **Heavy, not airy.** Faces are neutral grey. Blur softens what is behind a pane but doesn't boost its colour.
3. **Depth is thickness.** Panel < card < popover. A thicker pane is more opaque.
4. **One state.** Hovered, chosen and held-open items all wear the same small pane of clear glass (`--glass-state`).

## Surfaces

| Thickness | Token | Value (dark) | Used for |
|---|---|---|---|
| Page | `--firefoxcss-main-bg-color` | `oklch(0.13 0 0 / 0.5)` | Window, sidebar |
| Panel | `--firefoxcss-tab-bg-color` | `oklch(0.28 0 0 / 0.5)` | Unselected tabs |
| Card | `--firefoxcss-item-bg-color` | `oklch(0.2 0 0 / 0.45)` | Toolbar |
| Card | `--firefoxcss-url-bar-bg-color` | `oklch(0.2 0 0 / 0.85)` | Address bar |
| Card | `--firefoxcss-tab-active-bg-color` | `oklch(0.45 0 0 / 0.65)` | Selected tab |
| Popover | `--firefoxcss-panel-bg-color` | `oklch(0.22 0 0 / 0.96)` | Menus, panels |

Buttons use `--glass-control` (`oklch(0.45 0 0 / 0.7)`), a little lighter than the chrome around them.

## Edge stacks

All edges are drawn with `box-shadow`, so the lines run round the corners in one piece. Fills use `background-clip: padding-box`.

Popover (menus, panels):

~~~css
inset 0 1px 0 var(--glass-rim),
inset 0 -1px 0 var(--popover-under),
0 0 0 1px var(--popover-edge),
0 24px 60px -18px var(--glass-shade),
0 6px 16px -6px var(--glass-lift)
~~~

Field (address bar):

~~~css
inset 0 1px 0 var(--field-rim),
inset 0 0 0 1px var(--field-edge),
0 1px 2px var(--glass-contact)
~~~

Control (buttons):

~~~css
inset 0 1px 0 var(--glass-control-rim),
0 1px 2px var(--glass-contact)
~~~

![Address bar dropdown: field pane over a popover](screenshots/06-urlbar-dropdown.png)

## Monochrome base

Firefox 161's Nova design uses a violet accent. Pyrefox replaces it with neutral grey wherever it reaches the UI:

- **Text selection:** `color-mix(in srgb, CanvasText 38%, transparent)` with a 6px radius (`CSS/chrome/colors.css`).
- **Find highlight** (Settings search, findbar "Highlight All"): `ui.textHighlightBackground` is `#6e6e6e` in `00-pyrefox.js`.
- **Settings and about: pages** (`CSS/content/settings-pages.css`): buttons use the 6px radius and `--glass-control`, the selected sidebar item uses `--glass-state`, links and accents are grey, and hover fills are `currentColor` at 12% (20% when pressed).

The `--red-*` and `--grey-*` palettes are kept unchanged.

![Settings page with the grey accent and glass buttons](screenshots/04-settings.png)

## Radii and motion

- Panes, tabs and buttons: `--firefoxcss-border-radius` (6px). Controls: `--radius-control` (0.7rem).
- Motion: `--pf-motion-speed` (0.45s) and `--pf-motion-ease` (`cubic-bezier(0.22, 1, 0.36, 1)`). See [UI animations](ui-animations.md).
- Toolbar buttons scale to 0.7 when pressed, over 83ms.

![Customize mode](screenshots/11-customize-mode.png)

## Where the CSS lives

| Path | Contents |
|---|---|
| `src/chrome/styles/CSS/common/variables.css` | Glass edge tokens, radii, motion |
| `src/chrome/styles/CSS/common/colors.css` | Dark and light palettes |
| `src/chrome/styles/CSS/chrome/*.css` | Browser chrome (user-origin sheet) |
| `src/chrome/styles/CSS/chrome/parts.css` | `::part()` rules, loaded as an author sheet |
| `src/chrome/styles/CSS/content/*.css` | about: pages and content (user-origin sheet) |

The token definitions live directly in `src/chrome/styles/CSS/common/variables.css` and `colors.css`.
