#!/usr/bin/env node
/**
 * floor-two-builds-witness — TWO HEAVY COMMANDS AT ONCE THROUGH THE WORK FLOOR, read against a live house
 * (lar:///ha.ka.ba/kahua/memory/work/floor-in-the-wiki, shard 4). It launches two `lares floor run` asks half a second apart,
 * each command marking its own start and end, and reads what the floor did:
 *
 *   ordered        the spans never overlap: the second waited (its gate said `waits:`) and ran once the first's hold left
 *   both-admitted  the spans overlap and both ran lit with no wait: the headroom held both
 *   both-dark      the spans overlap and both ran dark: no judge answers on this house (its vessel carries no floor module),
 *                  so each ran as a metered lone run, as the dark ruling asks
 *   broken         anything else: a red code, a missing verdict line, an overlap while one gate said it waits, a mixed band
 *
 * After the runs it reads the ledger for an ask either key left standing (a dark run withdraws its own).
 *
 *   node tools/floor-two-builds-witness.mjs [-- <command…>]    the command defaults to a four-second marker; LARES_BIN names
 *                                                              the lares (the checkout's own by default)
 * Exit: 0 a reading other than broken, with no stray ask · 1 broken or a stray ask · 2 usage.
 * It writes the live herm's floor ledger only through `lares floor run` itself; it founds and raises nothing.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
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

/** One `lares floor run` with its command wrapped in start and end marks (nanoseconds off the same clock). */
function launch(holder, command, dir, bin) {
  const mark = join(dir, holder);
  const wrapped = ["sh", "-c", `date +%s%N > "$0.start"; "$@"; c=$?; date +%s%N > "$0.end"; exit $c`, mark, ...command];
  const child = spawn(process.execPath, floorRunArgv({ holder, command: wrapped }, bin), { stdio: ["ignore", "inherit", "pipe"] });
  let log = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (s) => { log += s; process.stderr.write(`[${holder}] ${s}`); });
  return new Promise((res) => child.on("close", (code) => {
    const read = (f) => { try { return Number(readFileSync(`${mark}.${f}`, "utf8").trim()); } catch { return NaN; } };
    res({ start: read("start"), end: read("end"), log, code: code ?? 1 });
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raw = process.argv.slice(2);
  if (raw.length && raw[0] !== "--") { console.error("usage: floor-two-builds-witness.mjs [-- <command…>]"); process.exit(2); }
  const command = raw.length > 1 ? raw.slice(1) : ["sleep", "4"];
  const bin = laresBin();
  const dir = mkdtempSync(join(tmpdir(), "floor-two-builds-"));
  const one = launch("two-builds-a", command, dir, bin);
  await new Promise((r) => setTimeout(r, 500));
  const two = launch("two-builds-b", command, dir, bin);
  const [a, b] = await Promise.all([one, two]);
  const r = readingOf(a, b);
  // THE LEDGER after: neither key may leave an ask standing.
  const keys = [r.a.key, r.b.key].filter(Boolean);
  const got = spawnSync(process.execPath, [bin, "get", "filter=[prefix[lar:///ha.ka.ba/herm/floor/ask/]]", "recipe=herm", "json=true"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  let titles = null;
  try { titles = JSON.parse(got.stdout.trim().split("\n").pop()).data.titles; } catch { /* the ledger reads dark */ }
  const stray = (titles ?? []).filter((t) => keys.some((k) => t.endsWith(`/ask/${k}`)));
  const ledger = titles === null ? "ledger dark" : stray.length ? `stray asks: ${stray.join(" ")}` : "no stray ask";
  console.log(`TWO-BUILDS ${r.reading} · a=${r.a.band}${r.a.waited ? "+waited" : ""} b=${r.b.band}${r.b.waited ? "+waited" : ""} · overlap=${(r.overlapNs / 1e9).toFixed(2)}s · ${ledger}`);
  process.exit(r.ok && !stray.length ? 0 : 1);
}
