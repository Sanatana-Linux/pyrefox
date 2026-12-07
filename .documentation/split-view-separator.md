# Split view separator

Drag the divider between two split-view panes and a guide line (`#split-resize-guide`) follows the pointer. It snaps to thirds, shown in the text colour, and to quarters, shown in amber. Elsewhere it uses the normal accent colour. The guide disappears on mouse-up or when the window loses focus. The resized pane keeps its width.

**Source:** `src/chrome/features/split-view-separator.ts`, a port of `betterSplitViewSeparator.uc.js` from [veracruze/grandiose](https://github.com/veracruze/grandiose). This is an external script, not part of the theme.

No prefs. Only panes this feature resized are reset by it.

See also [Drop to split](drop-to-split.md).
