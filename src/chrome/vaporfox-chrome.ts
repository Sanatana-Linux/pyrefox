// Browser-window entry. browser.xhtml loads it after browser-main.js
// (patches/0002). Each ported theme script becomes a module under
// src/chrome/features/ and is listed in FEATURES. Built as one IIFE into
// dist/chrome/content/vaporfox-chrome.js by .opencode/tools/build-chrome.mjs.

interface Feature {
  name: string;
  init(win: Window): void;
}

const FEATURES: Feature[] = [];

window.addEventListener(
  "load",
  () => {
    for (const f of FEATURES) {
      try {
        f.init(window);
      } catch (e) {
        console.error(`[vaporfox] ${f.name} failed:`, e);
      }
    }
  },
  { once: true },
);
