# Restart button and menu items

Adds a **Restart** toolbar button and **Restart** items in the File menu and the app menu (access key R).

| Action | Result |
|---|---|
| Left-click (button or menu item) | Restart |
| Middle-click the button | Restart and clear the startup caches |

**Source:** `src/chrome/features/restart.ts`, a port of the theme's `restart_button.uc.js` and `restart_item_in_menu.uc.js`.

## Changes from the theme

- A left click on the menu items restarted twice, because both the click and command handlers fired. Now `command` does the normal restart and `click` only handles the middle button.
- The theme's `menuicon` and `appmenuicon` options were hard-coded off, so their CSS never applied. They are dropped.
- The first window creates the widget. Later windows check for it before calling `createWidget`, because a duplicate id logs "unable to normalize widget" instead of throwing.
