# Shortcut cheatsheet

A searchable panel listing every active keyboard shortcut. Open it with **Ctrl+Alt+K** or its toolbar button.

![Shortcut cheatsheet panel](screenshots/07-shortcut-cheatsheet.png)

**Source:** `src/chrome/features/shortcut-cheatsheet.ts` and `shortcut-labels.ts`, a port of the theme's `shortcutCheatsheet.uc.js`.

## What it lists

- every XUL `<key>` in every keyset, so remapped keys show their current binding
- [second sidebar](second-sidebar.md) shortcuts, read from its JSON prefs
- entries registered with `window.PyrefoxShortcuts.register()`, or queued on `window.PyrefoxShortcutsQueue` before the cheatsheet loads

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.shortcuts.hotkey` | `"Ctrl+Alt+K"` | Hotkey that opens the panel |
| `pyrefox.shortcuts.button` | `true` | `false` turns the whole feature off |

The toolbar slot of the old `higgs-shortcut-cheatsheet` widget is moved to the new widget once, 1.5 s after startup.

## Changes from the theme

- The hotkey is a `<key>` built at runtime from the pref, so changing the pref still works.
- The theme's window listener for `browser-delayed-startup-finished` never fired (that is an observer topic, not a DOM event). It is dropped; the 1.5 s timer did the work and remains.
- Timers and the startup observer are cleared when the window closes.
