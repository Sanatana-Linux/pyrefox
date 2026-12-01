// Build the browser-window entry src/chrome/vaporfox-chrome.ts into
// dist/chrome/content/vaporfox-chrome.js (IIFE: browser.xhtml loads it as a
// classic script), and write dist/chrome/chrome.manifest so the Lane 1 dev
// loader can map chrome://vaporfox/content/ onto dist/chrome.
// Run inside `nix develop`: npm run build:chrome
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "dist/chrome";
mkdirSync(`${OUT}/content`, { recursive: true });
const r = spawnSync(
  "esbuild",
  [
    "src/chrome/vaporfox-chrome.ts",
    "--bundle",
    "--format=iife",
    "--target=esnext",
    `--outfile=${OUT}/content/vaporfox-chrome.js`,
    "--log-level=warning",
    "--external:chrome://*",
    "--external:resource://*",
    "--external:moz-src://*",
  ],
  { stdio: "inherit" },
);
if (r.status !== 0) process.exit(r.status ?? 1);
writeFileSync(`${OUT}/chrome.manifest`, "content vaporfox content/\n");
console.log(`[chrome] vaporfox-chrome -> ${OUT}/content/vaporfox-chrome.js`);
