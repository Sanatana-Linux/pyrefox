# UI animations

Connects the motion CSS to prefs. The feature writes the `pf-animations` attribute and the `--pf-motion-speed` variable onto the window root, and CSS transitions read them.

**Source:** `src/chrome/features/ui-animations.ts`, a port of the upstream `uiAnimations.uc.js`. The animated look lives in `src/chrome/styles/CSS/chrome/animations.css`, with `uc-*` CSS identifiers rewritten to `pf-*` during the build.

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.animations.enabled` | `true` | `false` sets `pf-animations="off"`, which turns off transitions, transforms and filters |
| `pyrefox.animations.speed` | `"0.45s"` | Base motion speed (`--pf-motion-speed`) |

The easing curve is `--pf-motion-ease`, `cubic-bezier(0.22, 1, 0.36, 1)`. `prefers-reduced-motion: reduce` also turns motion off.

## Why this needs script

CSS can't gate on the pref directly: `-moz-pref()` on an unset pref reads false.
