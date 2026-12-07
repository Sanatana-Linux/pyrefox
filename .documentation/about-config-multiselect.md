# about:config multi-select

Select several prefs in `about:config` and copy them as `user_pref()` lines, ready to paste into `user.js`.

![about:config with four prefs ticked](screenshots/08-about-config-multiselect.png)

**Source:** `src/chrome/features/about-config-multiselect.ts`, a port of the theme's `AboutConfigMultipleSelection.uc.js` (NightsoN).

## Using it

| Action | How |
|---|---|
| Select a pref | Tick its checkbox, or Ctrl-click the row |
| Select a range | Shift-click |
| Copy the selection | Ctrl+C, or the copy button in the page toolbar (`#uc-multiselect-copy`) |

The selection is kept by pref name, so it survives the table being rebuilt when you search or filter.

## How it works

`about:config` is a parent-process page inside a tab's `<browser>`, so this browser-window feature reaches it through `<browser>.contentDocument`. Each document is wired once.
