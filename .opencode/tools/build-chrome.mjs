// Build the browser-window code and the startup modules:
//   src/chrome/pyrefox-chrome.ts -> dist/chrome/content/pyrefox-chrome.js
//     (IIFE: browser.xhtml loads it as a classic script)
//   src/modules/<Name>.ts          -> dist/modules/<Name>.sys.mjs
//     (ESM; `npm run vf -- patch` copies them into the pyrefox component)
// Also writes dist/chrome/chrome.manifest so the Lane 1 dev loader can map
// chrome://pyrefox/content/ onto dist/chrome.
// Run inside `nix develop`: npm run build:chrome
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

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
esbuild("src/chrome/pyrefox-chrome.ts", "dist/chrome/content/pyrefox-chrome.js", "iife");
writeFileSync("dist/chrome/chrome.manifest", "content pyrefox content/\n");
console.log("[chrome] pyrefox-chrome -> dist/chrome/content/pyrefox-chrome.js");

// Second-sidebar icons: chrome://pyrefox/content/second-sidebar/icons/ (jar.mn).
const SB2_ICONS = "src/chrome/second-sidebar/icons";
if (!existsSync(SB2_ICONS)) {
  console.error(`[chrome] ${SB2_ICONS} is missing`);
  process.exit(1);
}
mkdirSync("dist/chrome/content/second-sidebar/icons", { recursive: true });
cpSync(SB2_ICONS, "dist/chrome/content/second-sidebar/icons", { recursive: true });
console.log("[chrome] second-sidebar icons -> dist/chrome/content/second-sidebar/icons/");

// Theme appearance: the theme's userChrome.css / userContent.css trees, served
// from chrome://pyrefox/content/theme/ so their relative CSS/ imports resolve,
// plus its assets at chrome://pyrefox/content/<asset>/. The theme's
// chrome://userchrome/content/ URLs are rewritten to chrome://pyrefox/content/.
// CSS/userC*.uc.css are skipped: their CSS/... imports resolve to CSS/CSS/...
// and load nothing. resources/userChrome.{ag,au}.css hold only comments.
const THEME = "theme";
const THEME_OUT = "dist/chrome/content/theme";
if (!existsSync(`${THEME}/userChrome.css`)) {
  console.error(`[chrome] ${THEME}/userChrome.css is missing (see docs/theme-snapshot.md)`);
  process.exit(1);
}
rmSync(THEME_OUT, { recursive: true, force: true });
const rewrite = (s) => s.replaceAll("chrome://userchrome/content/", "chrome://pyrefox/content/");
const copyCss = (src, dst) => writeFileSync(dst, rewrite(readFileSync(src, "utf8")));
mkdirSync(THEME_OUT, { recursive: true });
for (const f of ["userChrome.css", "userContent.css"]) copyCss(`${THEME}/${f}`, `${THEME_OUT}/${f}`);
for (const d of ["common", "chrome", "content"]) {
  mkdirSync(`${THEME_OUT}/CSS/${d}`, { recursive: true });
  for (const f of readdirSync(`${THEME}/CSS/${d}`)) {
    if (f.endsWith(".css")) copyCss(`${THEME}/CSS/${d}/${f}`, `${THEME_OUT}/CSS/${d}/${f}`);
  }
}
for (const a of ["icons", "wallpaper", "texture", "notifications"]) {
  rmSync(`dist/chrome/content/${a}`, { recursive: true, force: true });
  cpSync(`${THEME}/resources/${a}`, `dist/chrome/content/${a}`, { recursive: true });
}
console.log("[chrome] theme CSS -> dist/chrome/content/theme/, assets -> dist/chrome/content/{icons,wallpaper,texture,notifications}/");

if (existsSync("src/modules")) {
  mkdirSync("dist/modules", { recursive: true });
  for (const f of readdirSync("src/modules")) {
    if (!f.endsWith(".ts")) continue;
    const name = f.slice(0, -3);
    esbuild(`src/modules/${f}`, `dist/modules/${name}.sys.mjs`, "esm");
    console.log(`[modules] ${name} -> dist/modules/${name}.sys.mjs`);
  }
}
