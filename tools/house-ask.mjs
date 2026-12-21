// How the forge's own hands ask the house: reads end their wait; writes carry a startup witness.
import { execFile } from 'node:child_process';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import { markedExec } from './house-birth.mjs';

/**
 * A HOUSE READ NEVER HOLDS THE FORGE: the call waits off the forge's one loop, so every other hand goes on while the house keeps
 * silent. No clock ends a wait (lar:///ha.ka.ba/course/the-wait-leaves-the-line): a silent house stalls only the arm that asked,
 * and the asker (`signal`) or the child's own exit ends it. A refusal carries what it means for the sweep: `missing` (the house
 * answered that no record stands), else `unanswered`.
 */
export const unanswered = (message, more = {}) => Object.assign(new Error(message), { unanswered: true, ...more });
const saysMissing = (stdout) => { try { return JSON.parse(stdout)?.error?.code === 'not-found'; } catch { return false; } };
export function askHouse(args, cwd, cmd = 'lares', signal = undefined) {
  return new Promise((done, fail) => {
    const child = execFile(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, signal }, (error, stdout, stderr) => {
      if (!error) return done(stdout);
      const words = (stderr || stdout || error.message || `${cmd} exit ${error.code}`).trim();
      const heard = { code: error.code, stdout, stderr };
      fail(saysMissing(stdout) ? Object.assign(new Error(words), { missing: true, ...heard }) : unanswered(words, heard));
    });
    // No words go in: the child reads end-of-file at once.
    child.stdin?.on('error', () => {});
    child.stdin?.end();
  });
}

const run = promisify(execFile);
/**
 * THE FORGE'S EXEC: a house READ rides `askHouse`, so a frozen read stalls only its own arm. A write carries a startup mark: only a
 * stopped child that never sent its mark may be reaped and retried.
 */
export const houseExec = async (cmd, args = [], opts = {}) =>
  basename(cmd) === 'lares'
    ? /^get(=|$)/.test(args[0] ?? '')
      ? { stdout: await askHouse(args, opts.cwd, cmd, opts.signal), stderr: '' }
      : markedExec(cmd, args, opts)
    : cmd === process.execPath && !opts.signal ? markedExec(cmd, args, opts) : run(cmd, args, opts);
