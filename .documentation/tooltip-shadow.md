# Tooltip shadows

Wraps the contents of the Back and Forward button tooltips in a `vbox` so CSS can give them the glass shadow and border. Other tooltips are native-anonymous and are styled from `userChrome.ag.css` instead.

**Source:** `src/chrome/features/tooltip-shadow.ts`, a port of the theme's `tooltipShadowSupport.uc.js` (aminomancer).

No prefs. See [Solid Glass design](solid-glass-design.md).
