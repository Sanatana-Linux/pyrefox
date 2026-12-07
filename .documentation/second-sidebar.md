# Second sidebar (web panels)

A Vivaldi/Floorp-style sidebar of web panels: each button opens a site in its own docked browser beside the page. It's a port of the theme's `second_sidebar.uc.mjs`.

![Second sidebar with a Google web panel](screenshots/13-second-sidebar.png)

**Source:** `src/chrome/features/second-sidebar.ts`, with the modules in `src/chrome/second-sidebar/` (controllers, XUL wrappers, settings, patchers).

## Using it

- Right-click the sidebar to add, edit or remove web panels.
- Panels can be resized, moved to the other side, pinned or floated, and given a container.
- Shortcuts registered by the sidebar (for example "Switch to last web panel") are listed in the [shortcut cheatsheet](shortcut-cheatsheet.md).

## Storage

| Pref | Contents |
|---|---|
| `second-sidebar.settings` | Sidebar settings (JSON) |
| `second-sidebar.web-panels` | Panel definitions (JSON) |
| `second-sidebar.web-panels-state` | Open/closed state per panel (JSON) |
| `pyrefox.debug.verbose` | Turns on console logging (default `false`) |

## How it starts

The feature waits for `browser-delayed-startup-finished`, injects the sidebar elements and wires the controllers. Windows that host a web panel load `browser.xhtml` too; they carry the class `sb2-webpanels-window` and get no sidebar.

The theme rewrote Firefox modules at runtime. Pyrefox makes those changes at build time instead:

| Patch | Change |
|---|---|
| `0003` | Customize mode treats `#sb2-main` as a panel |
| `0004` | `PopupNotifications` `alwaysActive`, only in the web-panels window |
| `0005` | Exposes `window.PyrefoxToolboxHandlers` |
| `0006` | CustomizableUI skips registered toolbar areas that have no node yet |

The runtime patchers throw if a patch is missing, so a bad rebase fails loudly.

## Changes from the theme

- Unload cleanup is registered only in windows where the sidebar was injected. The theme's cleanup threw `ReferenceError: SidebarControllers is not defined`.
- 16 theme bugs are fixed, among them a favicon lookup that leaked to Google, broken pointer capture, wrong badge numbers and non-left clicks on toolbar buttons. `docs/parity.md` has the full list.
