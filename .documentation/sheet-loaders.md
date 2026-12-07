# Extra stylesheet loaders

Lets you add your own CSS on top of Pyrefox from the profile's `chrome/` folder, by file name:

| File name | Loaded as |
|---|---|
| `*.ag.css` | Agent sheet |
| `*.au.css` | Author sheet |
| `*.us.css` | User sheet |

In the Browser Toolbox, it also loads the main profile's `userChrome.css` (author) and `userContent.css` (user) into the devtools windows.

**Source:** `src/modules/PyrefoxSheets.ts`, built to `PyrefoxSheets.sys.mjs`. It ports the theme's `userChromeAgentAuthorSheetLoader.sys.mjs` (2.6.4) and `userChromeDevtoolsSheetLoader.sys.mjs` (2.1.5) by aminomancer, and runs once per app from [Startup glue](startup-glue.md).

The Pyrefox theme itself does not need this. It is built in.

## Changes from the theme

- Only `.ag`, `.au` and `.us` names match. The old pattern also matched names like `foo..css`.
- A missing `chrome/` folder is skipped instead of throwing `NS_ERROR_FILE_NOT_FOUND`.
- Sheets already registered are not registered again.
- The devtools window observer is only added in a Browser Toolbox profile, and its errors no longer stop the other loaders.

Not yet verified: whether the glue runs in the Browser Toolbox process.
