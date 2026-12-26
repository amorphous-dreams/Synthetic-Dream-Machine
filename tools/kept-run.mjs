/** kept-run: one command run with its whole output kept in a file, and which raise logs stay beside it. */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { stoppingLines } from '../packages/lararium-tw5/src/raise/raise-answer.ts';
import { shortRev as short } from '../packages/lararium-tw5/src/raise/raise-revision.ts';

/** A command's own last words, off the error it left. */
export const lastLine = (error) => String(error?.stderr || error?.stdout || error?.message || error).trim().split('\n').filter(Boolean).slice(-2).join(' ').replace(/\s+/g, ' ').slice(0, 300);

/** The run dir the hand keeps the rite's output in: `<house>/run/porch`, beside the porch keeper's own log; null with no house. */
export const raiseRunDir = (house) => (house ? join(resolve(house), 'run', 'porch') : null);

/** The heads a raise log keys on, each cut to the log name's key; an unread head drops out. */
export const keptHeads = ({ asked = null, standing = null, mark = null } = {}) =>
  [...new Set([asked, standing, mark].map((h) => short(String(h ?? '').replace(/-dirty$/, ''))).filter((h) => /^[0-9a-f]{7,}$/.test(h)))];

/** A raise log's name (`kukulu-<head10>-<stamp>.log`, or `kukulu-head-…` where no head was asked): its key, else null. */
const raiseLogKey = (file) => /^kukulu-([0-9a-f]+|head)-\d{4}-.+\.log$/.exec(file)?.[1] ?? null;

/** A raise log that ended green: its last line reads `[exit 0]`. */
const endedGreen = (path) => { try { return /\[exit 0\]\s*$/.test(readFileSync(path, 'utf8').slice(-64)); } catch { return false; } };
/** Burn each raise log no kept head keys, where `burns(path)` answers yes. */
function burnRaiseLogs(runDir, keep, burns) {
  try { for (const f of readdirSync(runDir)) { const k = raiseLogKey(f); if (k !== null && !keep.includes(k) && burns(join(runDir, f))) rmSync(join(runDir, f), { force: true }); } } catch { /* no run dir yet: nothing to burn */ }
}

/**
 * ONE RUN KEPT WHOLE: spawn `[cmd, args]`, write stdout and stderr in arrival order to `<runDir>/<name>-<stamp>.log` (no file where
 * no run dir names one, or it cannot open), and answer {ok, why, data, log, stops}: `why` the stopping lines' last, `data` the
 * JSON answer on stdout's last line. No clock cuts it. Where `keep` names heads, every earlier raise log no kept head keys and
 * that ended green burns first; a refused raise's log keeps its cause until a later raise ends green, which burns every log no kept head
 * keys (content decides, never age). The run dir's other files stay.
 */
export function keptRun([cmd, args], { runDir = null, name = 'run', dataOf = () => null, start = spawn, env = undefined, keep = null } = {}) {
  let log = null, file = null;
  if (runDir && Array.isArray(keep)) {
    burnRaiseLogs(runDir, keep, endedGreen);
  }
  if (runDir) {
    try { mkdirSync(runDir, { recursive: true }); log = join(runDir, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.log`); file = createWriteStream(log); file.on('error', () => { file = null; }); } catch { log = null; file = null; }
  }
  return new Promise((ok) => {
    let out = '', all = '';
    const child = start(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...(env ? { env } : {}) });
    const take = (stream, isOut) => stream?.setEncoding('utf8').on('data', (chunk) => { all += chunk; if (isOut) out += chunk; file?.write(chunk); });
    take(child.stdout, true); take(child.stderr, false);
    const done = (code, error = null) => {
      const stops = stoppingLines(all);
      const end = () => ok(code === 0 ? { ok: true, data: dataOf(out), log, stops } : { ok: false, why: stops.at(-1) ?? lastLine(error ?? `exit ${code}`), data: dataOf(out), log, stops, crowded: /^floor: STOPPED .*floor: stopped on memory/m.test(all) });
      const after = () => { if (code === 0 && runDir && Array.isArray(keep)) burnRaiseLogs(runDir, keep, () => true); end(); };
      if (file) { file.write(`\n[exit ${code}]\n`); file.end(after); } else after();
    };
    child.once('error', (error) => done(127, error));
    child.once('close', (code, signal) => done(code ?? (signal ? 128 : 1)));
  });
}
