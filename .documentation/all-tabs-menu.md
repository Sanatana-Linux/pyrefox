# All-tabs menu additions

Marks pending (unloaded), pinned and container tabs in the all-tabs menu, and can reverse the list order.

**Source:** `src/chrome/features/all-tabs-menu.ts`, an eval-free port of the theme's `allTabsMenuExpansionPack.uc.js` (aminomancer).

| Pref | Default | Meaning |
|---|---|---|
| `userChrome.tabs.all-tabs-menu.reverse-order` | unset (false) | Newest tabs at the top |

This pref kept its theme name; it was not moved to `pyrefox.*`.

## Changes from the theme

The theme ran once and re-decorated only the first window's panel when the pref changed. In Pyrefox each window watches the pref and updates its own panel. The `TabsPanel` prototype patch and the stylesheet are still applied once per app.
