// Build the privileged pages under src/pages/<name>/ into dist/chrome/content/<name>/:
// <name>.ts -> <name>.mjs (esbuild; Gecko URLs stay external), *.html and *.css copied.
// Run inside `nix develop`: npm run build:pages
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SRC = "src/pages";
const OUT = "dist/chrome/content";
const EXTERNAL = ["chrome://*", "resource://*", "moz-src://*"];

for (const name of readdirSync(SRC)) {
  const dir = join(SRC, name);
  const entry = join(dir, `${name}.ts`);
  if (!existsSync(entry)) continue;
  const out = join(OUT, name);
  mkdirSync(out, { recursive: true });
  const r = spawnSync(
    "esbuild",
    [
      entry,
      "--bundle",
      "--format=esm",
      "--target=esnext",
      `--outfile=${join(out, `${name}.mjs`)}`,
      "--log-level=warning",
      ...EXTERNAL.map((e) => `--external:${e}`),
    ],
    { stdio: "inherit" },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
  for (const f of readdirSync(dir)) {
    if (/\.(html|css)$/.test(f)) copyFileSync(join(dir, f), join(out, f));
  }
  console.log(`[pages] ${name} -> ${out}`);
}
