#!/usr/bin/env node
// await-event — a shell witness waits on an EVENT here, never on a counted sleep.
//
//   node tools/await-event.mjs file=<path> [under=<dir>]
//       exits 0 once <path> stands. The watch stands first, then the read, then the wait, so a file published between
//       the two still wakes it. The directories between <under> and the file may arrive later; <under> itself (the
//       file's own directory where none gets named) must stand, and a missing one refuses by name (exit 2).
//   node tools/await-event.mjs line=<text> -- <command…>
//       runs the command (a log follower: `docker logs --follow …`) and exits 0 at its first output line that carries
//       <text>, ending the command. A command that ends without the line exits 1: the source closed, a real event.
//   node tools/await-event.mjs retry=<code> watch=<dir> [under=<dir>] -- <command…>
//       runs the command; while it exits <code> (the answer "nothing stands there yet"), runs it again after each change
//       inside <dir>, and exits with the first other code. <dir> may arrive later beneath <under> (default: its parent).
//
// NO CLOCK DECIDES. Nothing here counts tries or seconds: a wait with nothing to observe stays held until the caller, a
// person or the outer job, ends it (SIGINT/SIGTERM end the command too and exit 130).
import { spawn } from "node:child_process";
import { existsSync, statSync, watch } from "node:fs";
import { basename, dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export class Refusal extends Error { name = "Refusal"; }

const isDir = (path) => { try { return statSync(path).isDirectory(); } catch { return false; } };

/** The deepest directory standing on the way from `under` down to `target`'s parent. */
function anchorOf(under, target) {
  let at = under;
  for (const part of relative(under, dirname(target)).split(sep).filter(Boolean)) {
    const next = resolve(at, part);
    if (!isDir(next)) break;
    at = next;
  }
  return at;
}

/**
 * Resolve once `path` stands. `under` names the directory that must already stand (default: the path's own directory);
 * each directory beneath it gets watched as it arrives. `stop` (an AbortSignal) ends the wait with a rejection.
 */
export function pathStands(path, { under, stop } = {}) {
  const target = resolve(path);
  const root = resolve(under ?? dirname(target));
  const rel = relative(root, target);
  if (rel === "" || rel.startsWith("..")) return Promise.reject(new Refusal(`await-event: ${target} rests outside ${root}`));
  if (!isDir(root)) return Promise.reject(new Refusal(`await-event: the directory ${root} stands absent — nothing there to watch for ${target}`));
  return new Promise((settle, reject) => {
    let watcher = null;
    const done = (fn, value) => { watcher?.close(); watcher = null; stop?.removeEventListener("abort", onStop); fn(value); };
    const onStop = () => done(reject, new Error("await-event: the wait ended before the path stood"));
    stop?.addEventListener("abort", onStop, { once: true });
    const look = () => {
      // SUBSCRIBE, THEN READ: the watch on the deepest standing directory stands before the path gets read.
      watcher?.close();
      const anchor = anchorOf(root, target);
      try { watcher = watch(anchor, () => look()); }
      catch { watcher = null; if (!isDir(anchor)) return look(); return done(reject, new Refusal(`await-event: ${anchor} cannot be watched on this host`)); }
      watcher.on("error", () => { /* the directory left; the next look re-anchors on what stands */ });
      if (existsSync(target)) return done(settle, undefined);
      // A deeper directory arrived between the anchor read and the watch: look again from there.
      if (anchorOf(root, target) !== anchor) look();
    };
    look();
  });
}

/** Run `command` and resolve true at its first output line carrying `text` (the command ends), false where it closes without one. */
export function lineArrives(text, command, { stop, spawnIt = spawn } = {}) {
  return new Promise((settle, reject) => {
    const child = spawnIt(command[0], command.slice(1), { stdio: ["ignore", "pipe", "pipe"] });
    let found = false;
    const tails = new Map();
    const hear = (stream) => stream.on("data", (chunk) => {
      const lines = ((tails.get(stream) ?? "") + chunk).split("\n");
      tails.set(stream, lines.pop());
      if (!found && (lines.some((l) => l.includes(text)))) { found = true; child.kill("SIGTERM"); }
    });
    hear(child.stdout.setEncoding("utf8"));
    hear(child.stderr.setEncoding("utf8"));
    stop?.addEventListener("abort", () => child.kill("SIGTERM"), { once: true });
    child.once("error", reject);
    child.once("close", () => settle(found || [...tails.values()].some((tail) => tail.includes(text))));
  });
}

/** Run `command` until it exits with a code other than `retry`, running again only after a change inside `dir`. */
export async function retryOnChange(retry, dir, command, { under, stop, spawnIt = spawn } = {}) {
  const watched = resolve(dir);
  if (!isDir(watched)) await pathStands(watched, { under: under ?? dirname(watched), stop });
  let changed = false;
  let wake = null;
  const watcher = watch(watched, () => { changed = true; wake?.(); });
  watcher.on("error", () => { changed = true; wake?.(); });
  const onStop = () => wake?.();
  stop?.addEventListener("abort", onStop, { once: true });
  try {
    for (;;) {
      changed = false;
      const code = await new Promise((settle, reject) => {
        const child = spawnIt(command[0], command.slice(1), { stdio: "inherit" });
        const end = () => child.kill("SIGTERM");
        stop?.addEventListener("abort", end, { once: true });
        child.once("error", reject);
        child.once("close", (c) => { stop?.removeEventListener("abort", end); settle(c ?? 1); });
      });
      if (code !== retry) return code;
      if (stop?.aborted) return code;
      // The answer read "nothing stands there yet": only a change inside the directory earns another ask.
      if (!changed) await new Promise((res) => { wake = res; });
      wake = null;
      if (stop?.aborted) return code;
    }
  } finally { watcher.close(); stop?.removeEventListener("abort", onStop); }
}

export async function main(argv) {
  const cut = argv.indexOf("--");
  const words = cut < 0 ? argv : argv.slice(0, cut);
  const command = cut < 0 ? [] : argv.slice(cut + 1);
  const named = Object.fromEntries(words.map((w) => { const at = w.indexOf("="); return at < 0 ? [w, ""] : [w.slice(0, at), w.slice(at + 1)]; }));
  const stop = new AbortController();
  let interrupted = false;
  for (const sig of ["SIGINT", "SIGTERM"]) process.once(sig, () => { interrupted = true; stop.abort(); });
  const usage = () => { console.error("usage: await-event.mjs file=<path> [under=<dir>] | line=<text> -- <command…> | retry=<code> watch=<dir> [under=<dir>] -- <command…>"); return 2; };
  try {
    if (named.file) { await pathStands(named.file, { ...(named.under ? { under: named.under } : {}), stop: stop.signal }); return 0; }
    if (named.line !== undefined && named.line !== "" && command.length > 0) {
      const found = await lineArrives(named.line, command, { stop: stop.signal });
      if (interrupted) return 130;
      if (!found) console.error(`await-event: ${command.join(" ")} ended and never said "${named.line}"`);
      return found ? 0 : 1;
    }
    if (named.retry !== undefined && /^\d+$/.test(named.retry) && named.watch && command.length > 0) {
      const code = await retryOnChange(Number(named.retry), named.watch, command, { ...(named.under ? { under: named.under } : {}), stop: stop.signal });
      return interrupted ? 130 : code;
    }
    return usage();
  } catch (e) {
    if (interrupted) return 130;
    console.error(e instanceof Refusal ? e.message : `await-event: ${e?.message ?? e}`);
    return 2;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).then((code) => process.exit(code));
