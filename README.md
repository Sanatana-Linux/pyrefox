# Pyrefox

> !NOTE 
> This Firefox fork is intended entirely for my personal usage and consumption within the context of my overall operating system environment, the Sanatana Linux. I hope you find it helpful, really this wasn't nearly as challenging as making userChrome.js function for these same needs, just note it has been completely designed for my workflow needs and opinionated preferences which will likely differ from your own and I would encourage you to cobble a fork together of your own or modify this one over trying to adopt Pyrefox wholesale. 

## Motivating Factors 

My web browser and I spend a lot of time together. Every little irritation I have with it plays out over and over again with how much I use it. There are other, probably "better" and certainly faster web browsers, which if they work for you that's great, but I am used to Firefox, used to the flying sphagetti monster of code that it is under the hood and like that there are numerous, wide open degrees of customization it provides me to modify it to work out the kinks in it I would find in any software I used as much as my web browser. If it takes a few extra seconds here or there, so be it, I use NixOS so my operating system isn't the source of constant background overhead I don't want so it evens out in my experience and my ad-blocker isn't on the parent company's hit list because it seems Mozilla is more like a chicken with its head cut off than a horizontal+vertical tech monopoly.

I like having extra toolbars to put extensions on. I don't mind the extensions menu, it is just much easier to forget about than an icon I can see in the window frame. The builtin toolbar functions are also pretty handy, but putting all that on the top bar is too crowded for me. I also get intensely fixated on minor frustrations or interface quirks, in ways that addressing them with CSS (especially given stylesheet privilege sometimes overriding userChrome.css), dislike the default Mozilla pages appearance and love the second-sidebar userChrome.js setup but the source code is a bit more than I think is necessary to achieve the same effect. On top of that setting all my prefs without ever needing to go through some HUGE third party list uncommenting specific things I have already waded through is a waste of life, etc.

### Style and Theme 

I have grouping towards what has turned out to be tweaked ShadCN/UI theme, with Solid Glass being the closest approximation and why I had the epiphany of precisely what the thing was I was seeking, but instead of implemented as a JS framework component library, I am trying (and pretty close) to this being the style of my desktop application I find it particularly suited for, being burned completely out of the UI and "experimental" uncredited forks of the r/unixporn world. 

Pyrefox implements this and incorporates the same color set as my base16-sanatana-linux scheme, which is Monokai Pro Spectrum's monochromatic colors and a set of other colors, which I have accumulated over years, I can tolerate in syntax highlighting but otherwise almost never use. Yeah I like monochromatic, dark interfaces and you like cat puke, let's agree to disagree and that's fine. 


## Underlying Maxims 
Don't worry, Claude didn't write this so its not going be another "What Makes This Interesting/Unique", "Where This Excels" or "What This Doesn't Do". 

Still are some underlying, not intuitive factors that weighted in to the design choices and architecture that can guide interested third parties looking to implement their own variants of Firefox: 
    - Hover over one tab to check its title and getting a screenshot to see what's on it > hovering seeing all tab titles
    - the only time accents being truly color has proven helpful is determining current tab in the vertical bar, otherwise accents are better a lighter gray at most. 
    - I would rather use typescript to extend and build out locally desired infrastructure that tacking it on with diffs which limit me to what already is there(still useful, just not for large scale additional features) 
    - Not depending on single features enabled in `about:config` makes everything more sustainable whatever they decide at Mozilla 
    - Adding configurable preferences only makes sense if I expect or need to toggle them, most features this is not true of and writing this for my own consumption means eliminating that potential source of bugs and pulled hair. 



| | |
|---|---|
| ![Logins](.documentation/screenshots/03-logins.png) | ![Library](.documentation/screenshots/02-library.png) |
| ![App menu](.documentation/screenshots/05-app-menu.png) | ![Address bar dropdown](.documentation/screenshots/06-urlbar-dropdown.png) |
| ![Settings](.documentation/screenshots/04-settings.png) | ![Shortcut cheatsheet](.documentation/screenshots/07-shortcut-cheatsheet.png) |
| ![Split view](.documentation/screenshots/09-split-view.png) | ![Quick Tabs](.documentation/screenshots/12-quick-tabs.png) |
| ![about:config multi-select](.documentation/screenshots/08-about-config-multiselect.png) | ![PDF tools](.documentation/screenshots/10-pdf-viewer.png) |
| ![Customize mode](.documentation/screenshots/11-customize-mode.png) | |
| ![Second sidebar with a Google web panel](.documentation/screenshots/13-second-sidebar.png) | ![Status bar with link preview and toolbar buttons](.documentation/screenshots/14-statusbar.png) |

Pyrefox is a Linux-only fork of Firefox 161.0 with the [Pyrefox theme](https://github.com/Thomashighbaugh/firefox) compiled in. The theme's CSS, scripts and prefs ship inside the browser, so you don't need fx-autoconfig or a `userChrome.js` loader, and there is nothing to copy into a profile.

The screenshots come from an empty test profile, which is why the lists are mostly empty.

## What you get

- **A Solid Glass look.** Neutral grey panes with a rim, hairline and shadow. Firefox's violet Nova accent is replaced with grey everywhere, including Settings. See [Solid Glass design](.documentation/solid-glass-design.md).
- **Two built-in pages** that replace the stock ones: [Library](.documentation/library.md) and [Logins & passwords](.documentation/logins.md). New tabs and the homepage open Pyrefox View (`about:pyrefoxview`).
- **Browser features** ported from the theme's user scripts. Each one has its own page:

| Area | Features |
|---|---|
| Tabs and windows | [Second sidebar](.documentation/second-sidebar.md) · [Quick Tabs](.documentation/quick-tabs.md) · [Drop to split](.documentation/drop-to-split.md) · [Split view separator](.documentation/split-view-separator.md) · [Open link in unloaded tab](.documentation/open-link-in-unloaded-tab.md) · [All-tabs menu](.documentation/all-tabs-menu.md) · [Tab group folder toggle](.documentation/tab-group-folder-toggle.md) · [Tab group colour picker](.documentation/tab-group-color-picker.md) (disabled) |
| Toolbars and menus | [Status bar](.documentation/statusbar.md) · [Restart](.documentation/restart.md) · [Shortcut cheatsheet](.documentation/shortcut-cheatsheet.md) · [Space and separator restorer](.documentation/space-separator-restorer.md) · [Sidebar launcher overflow](.documentation/sidebar-main-overflow.md) · [Sidebar width](.documentation/sidebar-width.md) · [Autocomplete popup styler](.documentation/autocomplete-popup-styler.md) · [Tooltip shadows](.documentation/tooltip-shadow.md) · [UI animations](.documentation/ui-animations.md) |
| Icons and content | [Favicon Upgrader](.documentation/favicon-upgrader.md) · [Extension icons](.documentation/extension-icons.md) · [about:config multi-select](.documentation/about-config-multiselect.md) · [PDF tools](.documentation/pdf-tools.md) |
| App-wide | [Startup glue and dev loader](.documentation/startup-glue.md) · [Memory minimizer](.documentation/memory-minimizer.md) · [Extra stylesheet loaders](.documentation/sheet-loaders.md) |

## Defaults that differ from Firefox

The defaults live in `src/browser/components/pyrefox/00-pyrefox.js`. Your own `prefs.js` and `user.js` still override them. These are the ones you should know about:

| Default | Effect |
|---|---|
| Telemetry, health report, Normandy, studies and Pocket off | No data collection or remote experiments |
| `browser.safebrowsing.*` off | No Safe Browsing checks for sites or downloads |
| `xpinstall.signatures.required` = `false` | Unsigned extensions can be installed |
| `extensions.webextensions.restrictedDomains` = `" "` | Extensions can run on Mozilla's own domains mainly because they are so God awful ugly |
| `devtools.chrome.enabled`, `devtools.debugger.remote-enabled` on | Browser Toolbox works without extra setup |
| `sidebar.verticalTabs`, `browser.tabs.splitView.enabled` on | Vertical tabs and split view out of the box |
| `browser.startup.page` = `3` | Restores the previous session |

## Requirements

- Linux on x86_64 or aarch64 - Sorry Windows and macOS users, I don't use either, if that changes, this probably will too but its been a decade since I used anything else...
- Nix with flakes enabled. The flake's dev shells provide every build tool, so `mach` never downloads toolchains into `~/.mozbuild`. Consistent and tailored build environment that doesn't linger on my machine when not being used is a definite bonus.
- About 10 GB of free RAM for the engine build. A full build takes over an hour; an incremental one takes about a minute.

## Building From Source

To build from source:

~~~sh
nix develop -c npm run -s vf -- fetch       # Firefox 161.0 source into engine/ (uses ax, else curl via nix-shell -p curl)
nix develop -c npm run -s build             # pages and chrome bundle into dist/
nix develop -c npm run -s vf -- patch       # copy src/ and dist/ into engine/, apply patches/
nix develop .#build -c bash .opencode/tools/pyrefox.sh build dev
nix develop -c npm run -s vf -- run         # launch the dev build
~~~

The binary is `engine/obj-pyrefox/dist/bin/pyrefox`.

For a release build, run `build release` in place of `build dev`. It uses `configs/mozconfig.release`, which leaves out the dev loader.

## Development

Well this is something I mostly work on using opencode and have included the specific, per-project opencode configuration in `.opencode/` that gets picked up when running opencode(2) within the directory, so that's a start.

Commands from `npm run -s vf -- <cmd>` (`.opencode/tools/pyrefox.sh`), from fastest to slowest:

| Command | What it does | Use after |
|---|---|---|
| `sync` | Builds pages and chrome into `dist/chrome` and links it into the dev objdir. The dev loader (`run` sets `PYREFOX_DEV_LOADER=1`) serves it with no rebuild | CSS, page and chrome-script changes |
| `faster` | `mach build faster` | `jar.mn`, `.sys.mjs` and pref changes |
| `build dev` | Full `mach build` (run it in the `.#build` shell) | New files, branding, glue, patches |
| `configure [dev\|release]` | `mach configure` only | Toolchain or mozconfig changes |
| `status` | Shows the base version and the engine and objdir state | Any time |

Run `patch` before `faster` or `build`, because it copies `src/` into `engine/`. Skipping it builds stale sources.

Builds run in a capped systemd user scope so they don't starve the desktop. You can change the caps with `VF_JOBS` (default 8), `VF_MEM_HIGH` (8G), `VF_MEM_MAX` (10G) and `VF_CPU_QUOTA` (1600%).

Run `npm run -s typecheck` to typecheck the TypeScript. To regenerate screenshots, run `bash .opencode/tools/doc-screenshots.sh`. It uses a private headless Wayland compositor, a throwaway profile and marionette port 2829, and stops everything when it finishes.

## Not available yet

- A Nix package output in `flake.nix` (for `programs.firefox.package` or a `pkg =` setting). The flake has only dev shells for now.
- GitHub Actions release builds and downloadable binaries.

## Repository layout

| Path | Contents |
|---|---|
| `src/chrome/` | Per-window features (TypeScript, bundled to `pyrefox-chrome.js`) |
| `src/modules/` | App-wide startup modules |
| `src/pages/` | Home, Library and Logins pages |
| `src/browser/components/pyrefox/` | Startup glue, default prefs, manifest |
| `src/browser/branding/pyrefox/` | Branding |
| `src/toolkit/` | PDF viewer additions |
| `src/chrome/styles/` and `src/chrome/assets/` | Maintained Pyrefox theme CSS and assets |
| `patches/` | Engine patches |
| `configs/` | `mozconfig.dev`, `mozconfig.release` |
| `pyrefox.json` | Name, app id, base version, platforms |
| `.documentation/parity.md` | Port status against the theme |
| `.documentation/` | Feature and design pages |

## License

Pyrefox is licensed under the [Mozilla Public License 2.0](LICENSE), the same license as Firefox. Third-party code inside the Firefox source keeps its own license; see `toolkit/content/license.html` in the engine tree. The Firefox name and logos are Mozilla trademarks and are not covered by this license, which is why the build uses its own branding.
