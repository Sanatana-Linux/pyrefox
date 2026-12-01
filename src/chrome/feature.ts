// A browser-window feature: one ported theme script. init() runs once per
// browser window after its load event; clean up on the window's unload.
export interface Feature {
  name: string;
  init(win: Window): void;
}
