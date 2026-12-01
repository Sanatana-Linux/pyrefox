// Spike bench: build the QuickTabs search port with TypeScript (tsc check +
// esbuild emit) and Haxe (cold, then warm via the compile server), and report
// build times and output shape. Run inside `nix develop`: npm run spike:bench
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

const RUNS = Number(process.env.RUNS || 5);
const HAXE_PORT = process.env.HAXE_PORT || "6123";
const LANE1_BUDGET_MS = 1000;
const HEADER = readFileSync("spike/quick_tabs_search.header.js", "utf8");
const OUT = {
  ts: "dist/spike/ts/quick_tabs_search.uc.js",
  haxe: "dist/spike/haxe/quick_tabs_search.uc.js",
};
for (const f of Object.values(OUT)) mkdirSync(dirname(f), { recursive: true });

function run(cmd, args) {
  const t = performance.now();
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  const ms = performance.now() - t;
  if (r.status !== 0) {
    console.error(`FAILED: ${cmd} ${args.join(" ")}\n${r.stdout}${r.stderr}`);
    process.exit(1);
  }
  return ms;
}
const repeat = (fn) => Array.from({ length: RUNS }, fn);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const min = (xs) => Math.min(...xs);

function finish(file) {
  writeFileSync(file, HEADER + readFileSync(file, "utf8"));
  run("node", ["--check", file]);
  const src = readFileSync(file, "utf8");
  const body = src.slice(HEADER.length).trimStart();
  return {
    bytes: Buffer.byteLength(src),
    lines: src.split("\n").length,
    opensWith: body.split("\n")[0].slice(0, 70),
  };
}

// TypeScript: type-check, then strip types with esbuild.
const tsCheck = repeat(() => run("tsc", ["-p", "spike/ts", "--noEmit"]));
const tsEmit = repeat(() =>
  run("esbuild", ["spike/ts/quick_tabs_search.ts", `--outfile=${OUT.ts}`, "--target=esnext", "--log-level=warning"]),
);
const tsShape = finish(OUT.ts);

// Haxe: type-check and emit are one step. Cold first, then the compile server.
const hx = ["-cp", "spike/haxe", "-main", "QuickTabsSearch", "-js", OUT.haxe, "-D", "js-es=6", "-dce", "full"];
const hxCold = repeat(() => run("haxe", hx));
const server = spawn("haxe", ["--wait", HAXE_PORT], { stdio: "ignore" });
let hxWarm;
try {
  await sleep(800);
  run("haxe", ["--connect", HAXE_PORT, ...hx]);
  hxWarm = repeat(() => run("haxe", ["--connect", HAXE_PORT, ...hx]));
} finally {
  server.kill();
}
const hxShape = finish(OUT.haxe);

const rows = [
  ["ts: tsc --noEmit", tsCheck],
  ["ts: esbuild emit", tsEmit],
  ["haxe: cold", hxCold],
  ["haxe: warm (--connect)", hxWarm],
];
console.log(`runs per step: ${RUNS}`);
console.log("step                     min ms  median ms");
for (const [name, xs] of rows) {
  console.log(`${name.padEnd(24)} ${min(xs).toFixed(0).padStart(6)}  ${median(xs).toFixed(0).padStart(9)}`);
}
const tsTotal = median(tsCheck) + median(tsEmit);
const verdict = (ms) => (ms <= LANE1_BUDGET_MS ? "within" : "OVER");
console.log(`\nts check+emit median: ${tsTotal.toFixed(0)} ms (${verdict(tsTotal)} the ${LANE1_BUDGET_MS} ms Lane 1 budget)`);
console.log(`ts emit only median:  ${median(tsEmit).toFixed(0)} ms (${verdict(median(tsEmit))})`);
console.log(`haxe warm median:     ${median(hxWarm).toFixed(0)} ms (${verdict(median(hxWarm))})`);
console.log("\noutput shape");
for (const [name, s] of [["ts", tsShape], ["haxe", hxShape]]) {
  console.log(`${name.padEnd(5)} ${String(s.bytes).padStart(6)} B  ${String(s.lines).padStart(4)} lines  starts: ${s.opensWith}`);
}
