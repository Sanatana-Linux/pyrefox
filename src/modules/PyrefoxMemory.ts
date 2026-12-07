// Port of the theme's JS/minimizeMemory.uc.js (@onlyonce, so it runs once per
// app here, from PyrefoxGlue). Polls total RAM across all processes and asks
// Gecko to minimize memory when usage stays high or drops well below the last
// level. Thresholds and logging match the theme.
//
// Dropped: the theme's debug beep. It was hard-coded off (debug_beep = false)
// and needed a window AudioContext, which a startup module does not have.
// Built to dist/modules/PyrefoxMemory.sys.mjs by build-chrome.mjs.

const THRESHOLD = 1000; // MB: active only above this total
const MINZ_LIMIT = 500; // MB: minimize when usage rises this far above the level
const POLL_INTERVAL = 30000; // ms
const POLL_NUMBER = 3; // samples aggregated per decision
const COOLDOWN = 5000; // ms for RAM to settle after minimizing
const ROUND_MB = 20;

interface MemoryReporterManager {
  minimizeMemoryUsage(callback: () => void): void;
}
interface MozTimer {
  initWithCallback(cb: { notify(): void }, ms: number, type: number): void;
  cancel(): void;
}
interface TimerConsts {
  TYPE_ONE_SHOT: number;
  TYPE_REPEATING_SLACK: number;
}

const debug = (...args: unknown[]) => {
  try {
    if (Services.prefs.getBoolPref("pyrefox.debug.verbose", false)) console.log(...args);
  } catch {
    /* prefs unavailable: stay silent */
  }
};

const timers = new Map<string, MozTimer>();

function startTimer(name: string, ms: number, repeat: boolean, fn: () => unknown): void {
  timers.get(name)?.cancel();
  const t = Cc["@mozilla.org/timer;1"].createInstance<MozTimer>(Ci.nsITimer);
  const k = Ci.nsITimer as TimerConsts;
  t.initWithCallback({ notify: () => void fn() }, ms, repeat ? k.TYPE_REPEATING_SLACK : k.TYPE_ONE_SHOT);
  timers.set(name, t);
}

const round = (n: number, step: number) => Math.round(n / step) * step;

async function getRAM(): Promise<number> {
  const info = await ChromeUtils.requestProcInfo();
  let bytes = info.memory;
  for (const child of info.children) bytes += child.memory;
  return round(Math.round(bytes / 1048576), ROUND_MB);
}

let currentLevel = THRESHOLD; // base for tracking rising memory
let lowerLevel = THRESHOLD; // base for tracking falling memory
let samples: number[] = [];

function minimize(): void {
  Services.obs.notifyObservers(null, "child-mmu-request");
  Cc["@mozilla.org/memory-reporter-manager;1"]
    .getService<MemoryReporterManager>(Ci.nsIMemoryReporterManager)
    .minimizeMemoryUsage(() => {
      debug(`>>>>: Memory minimization completed (${new Date().toISOString()})`);
      startTimer("cooldown", COOLDOWN, false, async () => {
        const mb = await getRAM();
        currentLevel = mb;
        lowerLevel = mb;
        debug(`>>>>: level updated: ${mb}`);
      });
    });
}

async function poll(): Promise<void> {
  const mb = await getRAM();
  let msg = `>>>>: ${mb} MB, level: ${currentLevel}, level-down: ${lowerLevel}, threshold: ${THRESHOLD}, limit: ${MINZ_LIMIT}`;
  if (mb >= THRESHOLD) {
    // Keep the newest POLL_NUMBER samples (the theme's circular buffer).
    samples = [...samples, mb].slice(-POLL_NUMBER);
    if (samples.length >= POLL_NUMBER) {
      if (samples.every((v) => v >= currentLevel + MINZ_LIMIT)) {
        msg += " : high>>";
        minimize();
      } else if (samples.every((v) => v < currentLevel)) {
        msg += " : low<<";
        currentLevel = mb;
        if (currentLevel <= lowerLevel - Math.round(MINZ_LIMIT / 2)) minimize();
      } else {
        msg += " : none";
      }
    } else {
      msg += " : filling^^";
    }
  } else {
    msg += " : reset--";
    currentLevel = THRESHOLD;
    lowerLevel = THRESHOLD;
    samples = [];
  }
  debug(msg);
}

let initialized = false;

export const PyrefoxMemory = {
  init(): void {
    if (initialized) return;
    initialized = true;
    debug(">>>>: Minimize Memory Usage: START");
    startTimer("poll", POLL_INTERVAL, true, poll);
  },
};
