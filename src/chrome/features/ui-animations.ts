// Port of the theme's JS/uiAnimations.uc.js. Writes the uc-animations
// attribute and --uc-motion-speed onto :root from the pyrefox.animations.*
// prefs, so CSS transitions follow them. A bare -moz-pref() on an unset pref
// reads false, so CSS can't gate on the pref directly. The animated look lives
// in the theme's CSS/chrome/animations.css.
import type { Feature } from "../feature";

const BRANCH = "pyrefox.animations.";
const PREF_ENABLED = "pyrefox.animations.enabled";
const PREF_SPEED = "pyrefox.animations.speed";
const DEFAULT_SPEED = "0.45s";

export const uiAnimations: Feature = {
  name: "uiAnimations",
  init(win) {
    const apply: MozObserver = () => {
      try {
        const enabled = Services.prefs.getBoolPref(PREF_ENABLED, true);
        const root = win.document.documentElement;
        root.setAttribute("uc-animations", enabled ? "on" : "off");
        if (enabled) {
          root.style.setProperty("--uc-motion-speed", Services.prefs.getStringPref(PREF_SPEED, DEFAULT_SPEED));
        }
      } catch {
        /* keep the current tokens */
      }
    };
    apply(null, "", "");
    Services.prefs.addObserver(BRANCH, apply);
    win.addEventListener("unload", () => Services.prefs.removeObserver(BRANCH, apply), { once: true });
  },
};
