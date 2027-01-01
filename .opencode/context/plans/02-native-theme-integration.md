# Native Pyrefox theme integration

## Goal

Move Pyrefox's browser-chrome styling out of runtime `USER_SHEET`/`userChrome.css`
loading and into the fork's native Linux browser skin, without changing the
current appearance. Keep the existing sheet path active until the new path is
proven to be loaded and visually equivalent. Do not treat retaining or removing
individual `!important` declarations as a requirement; decide from cascade
evidence and comparison results.

The checkpoint before native-theme work is commit `c4cc321`, pushed to
`origin/master`.

## Scope boundaries

- Browser UI rules in `src/chrome/styles/CSS/chrome/` and their common tokens
  are candidates for the native browser skin.
- `CSS/chrome/parts.css` must be included in the native browser stylesheet
  path, not left dependent on the current per-document observer.
- Built-in `about:` page rules in `CSS/content/` need separate ownership
  analysis; each page's native stylesheet is the preferred destination.
- Third-party site styles (SearXNG, Hacker News, Bitbucket, Ollama, DuckDuckGo)
  cannot be compiled into pages owned by Pyrefox. Keep them isolated as
  optional user-content styling, distinct from the fork's browser theme.
- Pyrefox's own privileged pages retain their direct page CSS.

## Gated checklist

### 1. Establish the rollback point and baseline

- [x] Push checkpoint `c4cc321` before native-theme changes.
- [x] Map the current user/author stylesheet paths and classify browser,
  internal-page, external-site, and Pyrefox-page styles.
- [x] Capture a full baseline screenshot set from the currently installed
  Pyrefox build in a private profile and private headless Wayland compositor.
- [x] Record build identity, screenshot dimensions, and hashes under
  `/tmp/opencode/pyrefox-theme-baseline/`.

  Baseline binary: `/nix/store/xpdvyx20kjmmhghmbkdiha53adw68ch0-pyrefox-161.0-vf.0/bin/pyrefox`
  (`Mozilla Firefox 161.0`). Fourteen PNG captures and `SHA256SUMS` are present
  under that directory; the full-window captures are 1510×910 and the status
  bar crop is 1510×110.

### 2. Add the native browser skin alongside the existing theme

- [ ] Produce a browser-specific entry stylesheet from the current chrome
  entry, including `parts.css` in the same order it currently loads.
- [ ] Package that stylesheet and its `CSS/common` and `CSS/chrome` imports
  inside the Linux browser skin JAR.
- [ ] Import it from the end of the native Linux browser skin stylesheet.
- [ ] Keep the current `USER_SHEET` watcher and existing user sheet active.
- [ ] Build the Pyrefox package and confirm the expected JAR entries and loaded
  native stylesheet URI.

### 3. Verify before removing anything

- [ ] Capture the same screenshot set from the new package while both native
  and legacy chrome sheets are loaded.
- [ ] Compare each screenshot to the baseline, inspect the images visually,
  and investigate all meaningful pixel or layout changes.
- [ ] Inspect representative computed styles / stylesheet origins to prove the
  native author sheet is active and loaded after the built-in skin.
- [ ] Exercise dark/light mode, browser windows, toolbars, panels, tab states,
  customization, Firefox View/Pyrefox View, and `::part()` styling.
- [ ] If any mismatch exists, fix source order, selector specificity, scoping,
  asset URLs, or origin interactions while leaving the legacy path enabled.

### 4. Remove the browser user-sheet path only after parity passes

- [ ] Gate removal on a clean dual-load visual pass and explicit stylesheet
  loading evidence; do not infer success from build completion alone.
- [ ] Remove only browser-chrome `USER_SHEET` loading and its document observer.
- [ ] Keep external-site styles isolated; do not silently move them into browser
  chrome or broaden their scope.
- [ ] Build again and repeat the screenshot, stylesheet-origin, light/dark, and
  interaction checks with the legacy browser user sheet disabled.
- [ ] Compare this result to the original baseline; stop and restore the legacy
  path if any unresolved visual or behavioral difference remains.

### 5. Internal-page migration and adversarial review

- [ ] Inventory each built-in page rule and identify its real source stylesheet.
- [ ] Move internal-page rules into native page CSS in small groups, keeping
  the legacy content sheet active until each group passes equivalent checks.
- [ ] Review whether any rule relies on user-origin precedence, global
  system-document coverage, cross-process page behavior, or current
  `@-moz-document` scoping.
- [ ] Confirm third-party site styles remain separate and intentional.
- [ ] Run an adversarial review for cascade changes, source-order assumptions,
  platform-specific packaging, stale profile dependencies, and hidden
  duplicate sheet loads.

### 6. Commit and publish

- [ ] Commit and push the verified migration only after all gates pass.
- [ ] Update and push the `/etc/nixos` Pyrefox submodule pointer.
- [ ] Preserve the checkpoint commit so reverting remains straightforward.

## Current status

Native-theme edits were reverted to the pushed checkpoint. The native package
build was interrupted by the session restart before producing a build result.
No native stylesheet has yet been proven loaded or visually compared; therefore
the legacy theme must remain in place.
