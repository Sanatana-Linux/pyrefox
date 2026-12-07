# Tab group folder toggle

Adds a **Switch to Folder/Group** button to the tab-group editor panel, so each group can act as a folder or a normal group.

| Mode | Behaviour |
|---|---|
| Folder | The group stays collapsed. Clicking it, or Enter/Space on it, opens it for a moment. The next click outside, tab switch or Esc closes it again |
| Group | The group stays expanded, as in stock Firefox |

**Source:** `src/chrome/features/tab-group-folder-toggle.ts`, a port of the theme's `tabGroupFolderToggle.uc.js` (adapted from Better Advanced Tab Groups).

| Pref | Contents |
|---|---|
| `userChrome.tabGroup.folderToggle.states` | JSON map of group id to mode (1 = folder, 2 = group) |

Only the group label is styled. Changing the size or display of `<tab-group>` caused reflow hangs when the editor opened.

## Changes from the theme

- The stylesheet stays registered for the whole app. The theme removed it when the window that added it closed, which unstyled every other window.
- Pending collapse timers are cancelled when the window closes.
- No `window.tabGroupFolderToggle` global.
