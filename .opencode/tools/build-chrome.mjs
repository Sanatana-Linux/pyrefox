// Build the browser-window code and the startup modules:
//   src/chrome/vaporfox-chrome.ts -> dist/chrome/content/vaporfox-chrome.js
//     (IIFE: browser.xhtml loads it as a classic script)
//   src/modules/<Name>.ts          -> dist/modules/<Name>.sys.mjs
//     (ESM; `npm run vf -- patch` copies them into the vaporfox component)
// Also writes dist/chrome/chrome.manifest so the Lane 1 dev loader can map
// chrome://vaporfox/content/ onto dist/chrome.
// Run inside `nix develop`: npm run build:chrome
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";

const EXTERNAL = ["chrome://*", "resource://*", "moz-src://*"].map((e) => `--external:${e}`);

function esbuild(entry, outfile, format) {
  const r = spawnSync(
    "esbuild",
    [entry, "--bundle", `--format=${format}`, "--target=esnext", `--outfile=${outfile}`, "--log-level=warning", ...EXTERNAL],
    { stdio: "inherit" },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
}

mkdirSync("dist/chrome/content", { recursive: true });
esbuild("src/chrome/vaporfox-chrome.ts", "dist/chrome/content/vaporfox-chrome.js", "iife");
writeFileSync("dist/chrome/chrome.manifest", "content vaporfox content/\n");
console.log("[chrome] vaporfox-chrome -> dist/chrome/content/vaporfox-chrome.js");

// Second-sidebar icons: chrome://vaporfox/content/second-sidebar/icons/ (jar.mn).
const SB2_ICONS = "src/chrome/second-sidebar/icons";
if (!existsSync(SB2_ICONS)) {
  console.error(`[chrome] ${SB2_ICONS} is missing`);
  process.exit(1);
}
mkdirSync("dist/chrome/content/second-sidebar/icons", { recursive: true });
cpSync(SB2_ICONS, "dist/chrome/content/second-sidebar/icons", { recursive: true });
console.log("[chrome] second-sidebar icons -> dist/chrome/content/second-sidebar/icons/");

if (existsSync("src/modules")) {
  mkdirSync("dist/modules", { recursive: true });
  for (const f of readdirSync("src/modules")) {
    if (!f.endsWith(".ts")) continue;
    const name = f.slice(0, -3);
    esbuild(`src/modules/${f}`, `dist/modules/${name}.sys.mjs`, "esm");
    console.log(`[modules] ${name} -> dist/modules/${name}.sys.mjs`);
  }
}
