// How the forge's own hands ask the house: reads end their wait; writes carry a startup witness.
import { execFile } from 'node:child_process';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import { markedExec } from './house-birth.mjs';

/**
 * A HOUSE READ NEVER HOLDS THE FORGE (seen live 2026-12-20, kīnā one-hung-read-froze-the-forge): the call waits off the forge's one
 * loop, so every other hand goes on while the house keeps silent. Past the bound the child ends and the call refuses. A refusal
 * carries what it means for the sweep: `missing` (the house answered that no record stands), else `unanswered`, and `timedOut`
 * where the bound ran out.
 */
export const HOUSE_CALL_BOUND_MS = 30_000;
export const unanswered = (message, more = {}) => Object.assign(new Error(message), { unanswered: true, ...more });
const saysMissing = (stdout) => { try { return JSON.parse(stdout)?.error?.code === 'not-found'; } catch { return false; } };
export function askHouse(args, cwd, bound = HOUSE_CALL_BOUND_MS, cmd = 'lares', signal = undefined) {
  return new Promise((done, fail) => {
    let over = false, timer = null;
    const child = execFile(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, signal }, (error, stdout, stderr) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (!error) return done(stdout);
      const words = (stderr || stdout || error.message || `${cmd} exit ${error.code}`).trim();
      const heard = { code: error.code, stdout, stderr };
      fail(saysMissing(stdout) ? Object.assign(new Error(words), { missing: true, ...heard }) : unanswered(words, heard));
    });
    // clockless: P — the bound ends one wait; the sweep's own rule over an unread answer decides, never the clock.
    timer = setTimeout(() => {
      over = true;
      // The pipes close here too: a grandchild holding one open must not hold the answer.
      child.kill('SIGKILL'); child.stdout?.destroy(); child.stderr?.destroy();
      fail(unanswered(`${cmd} ${args[0] ?? ''} gave no answer inside ${bound} ms, and its process ended`, { timedOut: true }));
    }, bound);
    // No words go in: the child reads end-of-file at once.
    child.stdin?.on('error', () => {});
    child.stdin?.end();
  });
}

const run = promisify(execFile);
/**
 * THE FORGE'S EXEC: a house READ rides `askHouse`, so a child that froze as it started (seen live 2026-12-20: four reads, no work in
 * thirty-eight minutes, and a ready pin behind them) lets its act go; the caller asks again. A write carries a startup mark and
 * runs without a time bound: only a stopped child that never sent its mark may be reaped and retried.
 */
export const houseExec = async (cmd, args = [], opts = {}) =>
  basename(cmd) === 'lares'
    ? /^get(=|$)/.test(args[0] ?? '')
      ? { stdout: await askHouse(args, opts.cwd, opts.bound, cmd, opts.signal), stderr: '' }
      : markedExec(cmd, args, opts)
    : cmd === process.execPath && !opts.signal ? markedExec(cmd, args, opts) : run(cmd, args, opts);
