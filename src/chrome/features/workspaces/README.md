# Workspaces

Port of [aph-browser/aph](https://github.com/aph-browser/aph)'s
`branding/src/workspaces/` (MPL-2.0), rewritten as TypeScript modules under
`src/chrome/features/workspaces/`.

Original files consulted (35 files, ~14 000 lines):

- `branding/src/workspaces/00-core-open.js`
- `branding/src/workspaces/10-container-bindings.js`
- `branding/src/workspaces/20-domain-routes.js`
- `branding/src/workspaces/30-names-tags.js`
- `branding/src/workspaces/31-ws-icons.js`
- `branding/src/workspaces/32-ws-accents.js`
- `branding/src/workspaces/40-visibility-groups.js`
- `branding/src/workspaces/50-unload.js`
- `branding/src/workspaces/52-archive.js`
- `branding/src/workspaces/55-exclusive.js`
- `branding/src/workspaces/60-indicator-switch.js`
- `branding/src/workspaces/62-move-menu.js`
- `branding/src/workspaces/65-dock.js`
- `branding/src/workspaces/66-sidebar-footer.js`
- `branding/src/workspaces/68-tabrename.js`
- `branding/src/workspaces/70-temp-keys.js`
- `branding/src/workspaces/73-autohide-sidebar.js`
- `branding/src/workspaces/74-theme-preset.js`
- `branding/src/workspaces/75-pinreset.js`
- `branding/src/workspaces/78-split.js`
- `branding/src/workspaces/80-lifecycle.js`
- `branding/src/workspaces/90-routing.js`
- `branding/src/workspaces/100-startup.js`
- `branding/src/workspaces/110-chrome-init.js`

Scope for the port (deliberately smaller than the original):

- Five workspaces, ids `1`–`5`, each with a name and a Lucide icon.
- Tags persist via SessionStore (`aph.workspaces.tags`).
- `Alt+1`..`Alt+5` switches workspace; `Alt+Shift+Right/Left` cycles.
- New tabs in a workspace land in that workspace's bound container.
- Tab context menu: "Move Tab to Workspace" submenu.
- The dock is **not** ported. Per the Pyrefox layout (collapsed vertical
  tabs with the second sidebar), the current workspace is shown as a single
  pill above the "More Tools" button; clicking it opens a popup listing the
  nine workspaces, the current one checked, matching the More Tools popup
  pattern. See `src/chrome/features/sidebar-main-overflow.ts`.

Omitted from the original: the bottom dock, drag-and-drop retagging, accents,
archive, unload, split-view integration, tab rename, autohide sidebar, theme
preset, pin reset, and the single-window MRU tab walker. Those can be added
later as separate feature modules.