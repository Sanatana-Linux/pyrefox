# ff: Firefox test harness

`ff.sh` runs Firefox in a throwaway profile on Xvfb `:99` with the awesome window manager, and runs
chrome JS in the browser window through a file-based command driver. Run it with `npm run -s ff -- <cmd>`.

| Command | Does |
|---|---|
| `profile` | Builds `/tmp/opencode/ff-demo` with the theme's `make-demo-profile.mjs`. That covers the theme, fx-autoconfig and `zz_demo_driver.uc.js` |
| `up [url]` | Starts Firefox if it isn't running, then pings the driver until it answers (up to 30 s) |
| `start`, `stop`, `status` | Passed through to the theme's `repro.sh` |
| `drive [-t secs] <js \| @file>` | Runs the JS as an async function body in the main window and prints the return value. The default timeout is 90 s |
| `install-page <name>` | Copies `dist/chrome/content/<name>` to `chrome://userchrome/content/<name>-lit/` |

Probes go in `probes/`. Run one with `npm run -s ff -- drive @.opencode/tools/ff/probes/<file>.js`.

- `probes/library-parity.js` opens the theme's Library page and the Lit port, runs the same clicks
  on both, and prints `{identical, diffs, errors}`. Run `install-page library` first.

## Scope

The demo profile runs the theme under fx-autoconfig. It is the **reference**, not the product.
Per `.documentation/parity.md`, a feature counts as verified only when it has been checked in a Pyrefox build
that has no script loader. Use this harness for the reference side, and for checking pages before
the fork builds.

## Traps

1. `repro.sh status` prints `not running`, and that text contains "running". Test for it with
   `grep -q '^not running'`. `ff.sh` does this in `is_up`.
2. The theme's own `drive()` in `demo-record.sh` gives up after 10 s. A two-page probe needs more
   time, so `ff drive` defaults to 90 s.
3. The driver polls every 150 ms and runs one command at a time. A command that is still running
   blocks the next one, even a ping. When `ff drive` times out, it deletes an unread `cmd.js` so
   the command can't run later.
4. A primary-password modal stops chrome timers, which also stops the driver. `repro.sh` deletes
   `key4.db` and `logins.json` for this reason.
5. Never `pkill -f` on the profile path alone, because that kills your own shell. `repro.sh`
   matches `--no-remote -profile <path>` instead.
6. Firefox ignores XUL `<key>` elements added after startup. To reach theme hotkeys, call the
   function through the driver. Sending xdotool chords does not work.
7. In the demo profile, `chrome://userchrome/content/` maps to `$PROFILE/chrome/resources/`.
8. Firefox writes its log, including chrome `console.*` output, to `/tmp/opencode/ff.log`.

## Agent note

When a `write` and an `edit` to the same file go out in one batch, they can run out of order.
Send the write first and the dependent edits in a later turn.
