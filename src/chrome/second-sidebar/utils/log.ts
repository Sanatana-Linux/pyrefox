// Debug logger for the second sidebar, gated by the pyrefox.debug.verbose pref (default off).
const PREF = "pyrefox.debug.verbose";

export const debugLog = (...args: unknown[]): void => {
  try {
    if (Services.prefs.getBoolPref(PREF, false)) console.log(...args);
  } catch {
    // not in a privileged context; stay silent
  }
};
