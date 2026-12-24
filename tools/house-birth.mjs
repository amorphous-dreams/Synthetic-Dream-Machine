// A write may outlive every clock. Only a stopped child with no birth mark may be ended and asked again.
import { spawn } from 'node:child_process';
import { closeSync, fstatSync, mkdtempSync, openSync, readdirSync, readFileSync, readlinkSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const preload = fileURLToPath(new URL('./house-birth-mark.cjs', import.meta.url));

// Linux x86-64 only. A failed or changing look never names a frozen child.
export function frozenBirth(pid) {
  if (process.platform !== 'linux' || process.arch !== 'x64') return false;
  try {
    if (!/^node(?:js)?$/.test(basename(readlinkSync(`/proc/${pid}/exe`)))) return false;
    const look = () => {
      const threads = {};
      for (const tid of readdirSync(`/proc/${pid}/task`).sort()) {
        const root = `/proc/${pid}/task/${tid}`;
        const status = Object.fromEntries(readFileSync(`${root}/status`, 'utf8').split('\n').map(line => line.split(/:\s+/, 2)).filter(a => a.length === 2));
        const stat = readFileSync(`${root}/stat`, 'utf8').split(') ').at(-1).split(' ');
        const syscall = readFileSync(`${root}/syscall`, 'utf8').trim().split(/\s+/);
        let wait = '';
        if (syscall[0] === '202' && (BigInt(syscall[2]) & 128n) && BigInt(syscall[4]) === 0n) wait = 'futex';
        else if (['232', '281'].includes(syscall[0]) && BigInt.asIntN(32, BigInt(syscall[4])) === -1n) wait = 'epoll';
        threads[tid] = [status.State?.[0], wait, status.voluntary_ctxt_switches, status.nonvoluntary_ctxt_switches, stat[11], stat[12]];
      }
      return threads;
    };
    const a = look(), b = look(), threads = Object.values(b);
    return JSON.stringify(a) === JSON.stringify(b) && threads.length >= 2 && threads.length < 6 && b[pid]?.[1] === 'futex' && threads.every(thread => thread[0] === 'S' && ['futex', 'epoll'].includes(thread[1]));
  } catch { return false; }
}

function markFile() {
  const dir = mkdtempSync(join(tmpdir(), 'lares-birth-'));
  try {
    const path = join(dir, 'mark');
    const fd = openSync(path, 'wx+', 0o600);
    unlinkSync(path);
    return fd;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** Runs an instrumented Node command. The preload marks its inherited file before any command code runs. */
export async function markedExec(cmd, args = [], opts = {}, inspect = frozenBirth) {
  for (;;) {
    const result = await markedAttempt(cmd, args, opts, inspect);
    if (!result.retry) return result.value;
  }
}

function markedAttempt(cmd, args, opts, inspect) {
  return new Promise((resolve, reject) => {
    let fd;
    try { fd = markFile(); } catch (error) { reject(error); return; }
    const env = { ...(opts.env ?? process.env) };
    if (env.NODE_OPTIONS !== undefined) env.LARES_BIRTH_NODE_OPTIONS = env.NODE_OPTIONS;
    else delete env.LARES_BIRTH_NODE_OPTIONS;
    env.NODE_OPTIONS = `--require=${JSON.stringify(preload)}${env.NODE_OPTIONS ? ` ${env.NODE_OPTIONS}` : ''}`;
    let child;
    try { child = spawn(cmd, args, { cwd: opts.cwd, env, stdio: ['pipe', 'pipe', 'pipe', fd], windowsHide: opts.windowsHide }); }
    catch (error) { closeSync(fd); reject(error); return; }
    const out = [], err = [];
    let bytes = 0, closed = false, retry = false, stopping = false, stopChecks = 0, spawnError;
    const limit = opts.maxBuffer ?? 1024 * 1024;
    for (const [stream, into] of [[child.stdout, out], [child.stderr, err]]) stream.on('data', chunk => { bytes += chunk.length; if (bytes <= limit) into.push(chunk); });
    // A write's words pour on stdin (the hum door reads them there); a write without words reads end-of-file at once.
    child.stdin.on('error', () => {}); child.stdin.end(opts.input ?? '');
    child.on('error', error => { spawnError = error; });
    // clockless: P — pacing merely asks for another /proc observation; a stopped process and the mark decide.
    const timer = setInterval(() => {
      if (closed) return;
      try {
        if (stopping) {
          const status = readFileSync(`/proc/${child.pid}/status`, 'utf8');
          if (/^State:\s+T/m.test(status)) {
            if (fstatSync(fd).size === 0) { retry = child.kill('SIGKILL'); if (!retry) child.kill('SIGCONT'); }
            else child.kill('SIGCONT');
            stopping = false;
          } else if (++stopChecks >= 5) { child.kill('SIGCONT'); stopping = false; }
        } else if (fstatSync(fd).size === 0 && inspect(child.pid) && child.kill('SIGSTOP')) {
          stopping = true; stopChecks = 0;
        }
      } catch { if (stopping) child.kill('SIGCONT'); stopping = false; }
    }, 500);
    timer.unref();
    child.on('close', (code, signal) => {
      closed = true; clearInterval(timer); closeSync(fd);
      if (retry) return resolve({ retry: true });
      const stdout = Buffer.concat(out).toString(opts.encoding ?? 'utf8'), stderr = Buffer.concat(err).toString(opts.encoding ?? 'utf8');
      if (spawnError || code !== 0 || bytes > limit) {
        // The child's own words ride the refusal: a reader tells a house still raising from a write it refused (forge-config.mjs `standsDown`).
        const error = spawnError ?? new Error(bytes > limit ? `${cmd} output exceeded maxBuffer` : [`${cmd} exited ${code ?? signal}`, (stderr || stdout).trim()].filter(Boolean).join(': '));
        Object.assign(error, { code: spawnError?.code ?? code, signal, stdout, stderr });
        return reject(error);
      }
      resolve({ value: { stdout, stderr } });
    });
  });
}
