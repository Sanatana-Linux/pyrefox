# Sidebar width per panel

Remembers a width for each sidebar panel (bookmarks, history and so on) and restores it when that panel is shown again.

**Source:** `src/chrome/features/sidebar-width.ts`, a port of the theme's `sidebarWidth.uc.js` (aminought).

| Pref | Contents |
|---|---|
| `sidebar.widths` | Saved width per panel |

`SidebarController.sidebars` and its box only exist after delayed startup, so the feature polls for them, as the theme did.
