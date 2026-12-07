# Memory minimizer

Watches total memory use across all Pyrefox processes and asks Gecko to minimize memory when use stays high, or when it drops well below the last level. The thresholds are the theme's, unchanged; they are constants in the source.

**Source:** `src/modules/PyrefoxMemory.ts`, built to `PyrefoxMemory.sys.mjs`. It is a port of the theme's `minimizeMemory.uc.js` and runs once per app, started by [Startup glue](startup-glue.md).

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.debug.verbose` | `false` | Log each check to the browser console |

Dropped from the theme: the debug beep. It was hard-coded off and needed a window's `AudioContext`, which a startup module doesn't have.
