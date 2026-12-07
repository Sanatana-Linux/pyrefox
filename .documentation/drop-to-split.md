# Drop to split

Drag a tab onto the left or right half of the page to show it side by side with the previously selected tab, using Firefox's native two-pane split view. The tab context menu also gets **Split with current tab**.

![Two tabs in split view](screenshots/09-split-view.png)

**Source:** `src/chrome/features/drop-to-split.ts`, a port of the theme's `dropToSplit.uc.js`.

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.dropToSplit.enabled` | `true` | Turn the feature on |
| `browser.tabs.splitView.enabled` | `true` (set by Pyrefox) | Firefox's split view, required |

An overlay (`#dropToSplitOverlay`) shows which side the tab will land on.

## How it works

Dragging a tab out normally detaches it to a new window when the drag ends, not on a drop. So a capture-phase `dragend` listener picks the side and calls `gBrowser.addTabSplitView` before Firefox's own handler runs. Firefox selects a tab on mousedown, so the split partner is `TabSelect.detail.previousTab`.

## Changes from the theme

- Works in every window. The theme ran only in the first one.
- The drop listener on the page area is removed when the window closes. The theme leaked it.

Resize the panes with the [split view separator](split-view-separator.md).
