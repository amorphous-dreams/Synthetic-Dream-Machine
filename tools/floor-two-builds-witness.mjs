#!/usr/bin/env node
/**
 * floor-two-builds-witness — TWO HEAVY COMMANDS AT ONCE THROUGH THE WORK FLOOR, read against a live house
 * (shard 4). It launches two `lares floor run` asks, the second once the first's command marks its start (or its run
 * closes), each command marking its own start and end, and reads what the floor did. The default command holds on a
 * release pipe: the first holds until the second has started, said it waits, or closed, so an overlap the floor allows
 * always shows and no sleep stands in for it:
 *
 *   ordered        the spans never overlap: the second waited (its gate said `waits:`) and ran once the first's hold left
 *   both-admitted  the spans overlap and both ran lit with no wait: the headroom held both
 *   both-dark      the spans overlap and both ran dark: no judge answers on this house (its vessel carries no floor module),
 *                  so each ran as a metered lone run, as the dark ruling asks
 *   broken         anything else: a red code, a missing verdict line, an overlap while one gate said it waits, a mixed band
 *
 * After the runs it reads the ledger for an ask either key left standing (a dark run withdraws its own).
 *
 *   node tools/floor-two-builds-witness.mjs [-- <command…>]    the command defaults to a hold on a release pipe; LARES_BIN
 *                                                              names the lares (the checkout's own by default)
 * Exit: 0 a reading other than broken, with no stray ask · 1 broken or a stray ask · 2 usage.
 * It writes the live herm's floor ledger only through `lares floor run` itself; it founds and raises nothing.
 */
import { spawn, spawnSync } from "node:child_process";
import { close, existsSync, mkdtempSync, open, readFileSync, watch } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { floorRunArgv, laresBin } from "./floor-held.mjs";

/** The verdict line's key and band, and whether the gate said it waits; band `none` where no verdict line stands. */
export function bandOf(log) {
  const waited = /^floor: run \S+ waits: /m.test(log);
  const m = /^floor: (?:GREEN|RED|STOPPED) run=(\S+?)(?: \[(dark|inside)\])? wrote=/m.exec(log);
  if (!m) return { key: "", band: "none", waited };
  return { key: m[1], band: m[2] ?? "admitted", waited };
}

/** What two runs `{ start, end, log, code }` read as: `{ reading, ok, a, b, overlapNs }`. */
export function readingOf(a, b) {
  const [first, second] = a.start <= b.start ? [a, b] : [b, a];
  const fa = bandOf(first.log), fb = bandOf(second.log);
  const overlap = Math.min(first.end, second.end) - second.start;
  const out = (reading, ok) => ({ reading, ok, a: bandOf(a.log), b: bandOf(b.log), overlapNs: Math.max(0, overlap) });
  if (a.code !== 0 || b.code !== 0 || fa.band === "none" || fb.band === "none") return out("broken", false);
  if (overlap <= 0) return out("ordered", true);
  if (fa.waited || fb.waited) return out("broken", false);
  if (fa.band === "admitted" && fb.band === "admitted") return out("both-admitted", true);
  if (fa.band === "dark" && fb.band === "dark") return out("both-dark", true);
  return out("broken", false);
}

/**
 * Resolve true once `name` stands in `dir`, false once `until` settles first. The watch stands before the first read, so
 * a mark written between the two still wakes it; no clock looks.
 */
export function markAppears(dir, name, until) {
  return new Promise((resolve) => {
    const watcher = watch(dir, () => { if (existsSync(join(dir, name))) done(true); });
    const done = (v) => { watcher.close(); resolve(v); };
    watcher.on("error", () => { /* the directory left: `until` settles the wait */ });
    void until.then(() => done(existsSync(join(dir, name))));
    if (existsSync(join(dir, name))) done(true);
  });
}

/** One `lares floor run` with its command wrapped in start and end marks (nanoseconds off the same clock). */
function launch(holder, command, dir, bin) {
  const mark = join(dir, holder);
  const wrapped = ["sh", "-c", `date +%s%N > "$0.start.next"; mv "$0.start.next" "$0.start"; "$@"; c=$?; date +%s%N > "$0.end"; exit $c`, mark, ...command];
  const child = spawn(process.execPath, floorRunArgv({ holder, command: wrapped }, bin), { stdio: ["ignore", "inherit", "pipe"] });
  let log = "";
  let onWaits = () => {};
  const waits = new Promise((res) => { onWaits = res; });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (s) => { log += s; process.stderr.write(`[${holder}] ${s}`); if (bandOf(log).waited) onWaits(); });
  const closed = new Promise((res) => child.on("close", (code) => {
    const read = (f) => { try { return Number(readFileSync(`${mark}.${f}`, "utf8").trim()); } catch { return NaN; } };
    res({ start: read("start"), end: read("end"), log, code: code ?? 1 });
  }));
  return { closed, waits, started: markAppears(dir, `${holder}.start`, closed) };
}

/**
 * Two runs through the floor, with no sleep between or inside them. `command` null runs the release-pipe hold: each
 * holder's command reads its own pipe, and the witness opens that pipe for writing (which lets the read end) once the
 * barrier it waits on has passed.
 */
export async function runTwo({ command = null, bin, dir }) {
  const A = "two-builds-a", B = "two-builds-b";
  const pipeOf = (holder) => join(dir, `${holder}.release`);
  if (command === null) for (const h of [A, B]) {
    const made = spawnSync("mkfifo", [pipeOf(h)], { encoding: "utf8" });
    if (made.status !== 0) throw new Error(`no release pipe for ${h}: ${made.stderr || made.error?.message}`);
  }
  const commandOf = (holder) => command ?? ["cat", pipeOf(holder)];
  // A writer's open returns once the holder's `cat` opened the pipe to read; closing it ends that read.
  const release = (holder) => { if (command === null) open(pipeOf(holder), "w", (err, fd) => { if (!err) close(fd, () => {}); }); };
  const one = launch(A, commandOf(A), dir, bin);
  const aStarted = await one.started;
  const two = launch(B, commandOf(B), dir, bin);
  // THE BARRIER: the first holds until the second started (an overlap stands), said it waits, or closed.
  const bStarted = Promise.race([two.started, two.waits.then(() => false)]);
  if (aStarted) { await bStarted; release(A); }
  if (await two.started) release(B);
  const [a, b] = await Promise.all([one.closed, two.closed]);
  return readingOf(a, b);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raw = process.argv.slice(2);
  if (raw.length && raw[0] !== "--") { console.error("usage: floor-two-builds-witness.mjs [-- <command…>]"); process.exit(2); }
  const bin = laresBin();
  const dir = mkdtempSync(join(tmpdir(), "floor-two-builds-"));
  const r = await runTwo({ command: raw.length > 1 ? raw.slice(1) : null, bin, dir });
  // THE LEDGER after: neither key may leave an ask standing.
  const keys = [r.a.key, r.b.key].filter(Boolean);
  const got = spawnSync(process.execPath, [bin, "get", "title=lar://herm/", "filter=[prefix[lar:///ha.ka.ba/herm/floor/ask/]]", "json=true"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  let titles = null;
  try { titles = JSON.parse(got.stdout.trim().split("\n").pop()).data.titles; } catch { /* the ledger reads dark */ }
  const stray = (titles ?? []).filter((t) => keys.some((k) => t.endsWith(`/ask/${k}`)));
  const ledger = titles === null ? "ledger dark" : stray.length ? `stray asks: ${stray.join(" ")}` : "no stray ask";
  console.log(`TWO-BUILDS ${r.reading} · a=${r.a.band}${r.a.waited ? "+waited" : ""} b=${r.b.band}${r.b.waited ? "+waited" : ""} · overlap=${(r.overlapNs / 1e9).toFixed(2)}s · ${ledger}`);
  process.exit(r.ok && !stray.length ? 0 : 1);
}
