# Open link in unloaded tab

Adds **Open … in New Unloaded Tab** items. They open a background tab without loading the page, so it uses no memory or network until you switch to it.

The items appear in:

- the link context menu in pages
- the Places context menu (bookmarks toolbar and menu, bookmarks and history sidebars)
- the synced-tabs sidebar menu

The tab title comes from history or bookmarks. If the page is unknown there, it can come from the link text.

**Source:** `src/chrome/features/open-link-in-unloaded-tab.ts`, a port of the theme's `openLinkInUnloadedTab.uc.js` (aminomancer, 1.5.7).

| Pref | Default | Meaning |
|---|---|---|
| `userChrome.openLinkInUnloadedTab.use_link_text_as_tab_title_when_unknown` | unset | Use the link text as the title for unknown pages |

## Changes from the theme

- The sidebars are reached through `#sidebar`'s document when a sidebar is shown. The old Library window is not covered, because the [Library page](library.md) replaces it.
- Sidebar items open in the sidebar's own window, not whichever window is on top.
- The favicon comes from `PlacesUtils.favicons.getFaviconForPage(uri, 256)`, since `PlacesUtils.promiseFaviconData` is gone in Firefox 161.
- A failed icon fetch no longer throws.
- No `window.unloadedTabMenu` global.
