# UI animations

Connects the theme's motion CSS to prefs. The feature writes the `uc-animations` attribute and the `--uc-motion-speed` variable onto the window root, and CSS transitions read them.

**Source:** `src/chrome/features/ui-animations.ts`, a port of the theme's `uiAnimations.uc.js`. The animated look itself lives in `theme/CSS/chrome/animations.css`.

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.animations.enabled` | `true` | `false` sets `uc-animations="off"`, which turns off transitions, transforms and filters |
| `pyrefox.animations.speed` | `"0.45s"` | Base motion speed (`--uc-motion-speed`) |

The easing curve is `--uc-motion-ease`, `cubic-bezier(0.22, 1, 0.36, 1)`. `prefers-reduced-motion: reduce` also turns motion off.

## Why this needs script

CSS can't gate on the pref directly: `-moz-pref()` on an unset pref reads false.
