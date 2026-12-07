# Library page

One page for **Bookmarks**, **History**, **Downloads** and **Tab Groups**. Rows have checkboxes for multi-select and bulk actions such as bulk delete.

![Library page](screenshots/02-library.png)

**Source:** `src/pages/library/library.{ts,html,css}`, a Lit port of the theme's `resources/library/library.mjs`, served at `chrome://pyrefox/content/library/library.html`. The redirect is `src/chrome/features/library-redirect.ts`.

## Entry points that open it

The redirect repoints every Library entry point to this page instead of the Places organizer window or the downloads popup:

- the Library toolbar button and the app-menu Library entries
- History and Bookmarks "Show All" (menu, Ctrl+Shift+H, Ctrl+Shift+O)
- the Downloads command (Ctrl+Shift+J)
- `PlacesCommandHook.showPlacesOrganizer` itself, as a catch-all

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.library.page.enabled` | `true` | Send Library entry points to this page |

[Open link in unloaded tab](open-link-in-unloaded-tab.md) does not cover the old Library window, because this page replaces it.
