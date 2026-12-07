# Quick Tabs

Quick Tabs are floating browser windows inside the main window, with a small taskbar to switch between them. Quick Tabs is a port of the theme's `quick_tabs.uc.js` (Darsh-A) and `quick_tabs_search.uc.js`.

![A Quick Tab floating over a page](screenshots/12-quick-tabs.png)

**Source:** `src/chrome/features/quick-tabs.ts`, `quick-tabs-css.ts`, `quick-tabs-search.ts`

## Opening and closing

| Action | How |
|---|---|
| Open a link in a Quick Tab | Link context menu, **Open Quick Tab** (access key T) |
| Move a tab into a Quick Tab | Tab context menu, **Move to Quick Tab** (access key Q), or Ctrl+Shift+9 |
| Open a URL | Drag it onto the Quick Tabs taskbar |
| Search the selected text | Ctrl+Alt+S, or the context menu's **Search in Quick Tab** |
| Close the focused Quick Tab | F4 |

The search opens the default engine's results. If Quick Tabs isn't available, it opens a normal tab instead.

## Settings

The layout values are constants in `quick-tabs-css.ts`: at most 5 Quick Tabs, a default size of 640×800 (minimum 480×640), and placement at the bottom right.

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.quicktabs.search.enabled` | `true` | Turns the search shortcut on |
| `pyrefox.quicktabs.search.key` | `"S"` | Search key |
| `pyrefox.quicktabs.search.modifiers` | `"accel alt"` | Modifiers for the search key |
| `pyrefox.quicktabs.search.menu` | `true` | Shows the context-menu item |

## For other features

`window.QuickTabs` exposes `open()`, `openFromCurrent()` and `getInfo()`.

## Changes from the theme

- F4 now works. The theme used `key="VK_F4"`, which XUL never matches, so the shortcut did nothing. Pyrefox sets it through `keycode`.
- Mouse listeners are removed when a Quick Tab closes. Document and menu listeners and timers are removed when the window unloads.

## Privacy note

Taskbar favicons still come from `s2.googleusercontent.com`, as in the theme. That sends each Quick Tab's hostname to Google.

On pages in other processes, the search uses the selection the context menu reports. The theme's other way of reading the selection (`QT:GetSelection`) has no handler in Firefox.
