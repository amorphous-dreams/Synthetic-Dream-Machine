/*
 * lares-hum-run — THE LIVE HAND A SUMMONED HUM RUNS THROUGH (`lares-hum-core.mjs`): the body's own CLI (`lares` on PATH, or
 * LARES_BIN's script), the stream's fields read through `lares get … json=true`, the ewer's pending count asked of the seat without moving its
 * tideline, a Codex rollout's compaction summary read off its tail, and the hum itself started DETACHED, its words on its stdin (a file the hum reads, unlinked once it holds it) and its lines in the house root's log
 * (`<root>/run/hooks/<label>.log`, the last run alone): an end hook holds a short budget, and a hum outlives it. No house root named
 * (`lares-house-root.mjs`), the lines go nowhere and the words file rests a moment in the system's temp dir, never a home or XDG one.
 */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, fstatSync, mkdirSync, openSync, readSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { hookRunPath } from "./lares-house-root.mjs";
import { lastWords, rolloutSummary, stepLeaves } from "./lares-hum-core.mjs";
import { armReport, armTranscriptOf } from "./lares-arm-core.mjs";

/** A transcript's last `TAIL` bytes: a compaction's record stands near the end, and a rollout may run long. */
const TAIL = 4 * 1024 * 1024;
const tailOf = (path) => {
  const fd = openSync(path, "r");
  try {
    const size = fstatSync(fd).size, len = Math.min(size, TAIL), buf = Buffer.alloc(len);
    readSync(fd, buf, 0, len, size - len);
    return buf.toString("utf8");
  } finally { closeSync(fd); }
};

const SEAT_PENDING = `const at = JSON.parse(process.argv[1]);
const { askAbove } = await import(${JSON.stringify(new URL("./lares-ewer-seat.mjs", import.meta.url).href)});
const { hostname } = await import("node:os");
const { hookHouseRoot, surfaceText } = await import(${JSON.stringify(new URL("./lares-house-root.mjs", import.meta.url).href)});
const root = hookHouseRoot(process.env, surfaceText(process.env));
const answer = root === null ? null : await askAbove(root, hostname(), process.ppid, { event: "Stop", stream: at.pet + "@" + at.address });
process.stdout.write(String(answer?.pending ?? 0));`;

const cli = (argv) => (process.env.LARES_BIN ? [process.execPath, [process.env.LARES_BIN, ...argv]] : ["lares", argv]);

/** The live deps for `humSummoned`; `label` names the log. */
export function summonedHumDeps(label) {
  return {
    fields: (title, recipe) => {
      const [bin, argv] = cli(["get", `title=${recipe ? title.replace(/^lar:\/\/\//, `lar://${recipe}/`) : title}`, "json=true"]);
      const out = spawnSync(bin, argv, { encoding: "utf8" });
      if (out.status !== 0) return null;
      try { const a = JSON.parse(out.stdout); return a?.ok === true ? (a.data?.tiddler?.fields ?? a.data?.fields ?? null) : null; } catch { return null; }
    },
    steps: (title, recipe) => {
      const [bin, argv] = cli(["get", `title=lar://${recipe || ""}/`, `filter=[prefix[${title}/ah/]]`, "all=true", "json=true"]);
      const out = spawnSync(bin, argv, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
      if (out.status !== 0) return null;
      try { const a = JSON.parse(out.stdout); return a?.ok === true && Array.isArray(a.data?.titles) ? stepLeaves(title, a.data.titles) : null; } catch { return null; }
    },
    // The seat holds the one tideline (lares-ewer-seat.mjs); a Stop ask counts what waits and moves nothing. A socket answers only
    // async and this hum runs sync, so one short child asks it; it ends when a seat answers or none stands.
    pending: (at) => {
      const out = spawnSync(process.execPath, ["--input-type=module", "-e", SEAT_PENDING, JSON.stringify(at)], { encoding: "utf8" });
      const n = Number.parseInt(out.stdout, 10);
      return Number.isFinite(n) ? n : 0;
    },
    summary: (transcript) => rolloutSummary(tailOf(transcript)),
    lastWords: (transcript) => lastWords(tailOf(transcript)),
    // An arm's report: its last message, else its hand-back off its own transcript's tail.
    report: (input) => { const at = armTranscriptOf(input); let tail = ""; try { tail = at === null ? "" : tailOf(at); } catch { tail = ""; } return armReport(input, tail); },
    run: (argv, words) => {
      const logPath = hookRunPath(process.env, "hooks", `${label}.log`);
      const wordsPath = join(logPath === null ? tmpdir() : dirname(logPath), `${label}.${process.pid}.words`);
      if (logPath !== null) mkdirSync(dirname(logPath), { recursive: true });
      const log = logPath === null ? "ignore" : openSync(logPath, "w");
      let input = null;
      try {
        if (log !== "ignore") writeSync(log, `${label}: lares ${argv.join(" ")} (${String(words ?? "").length} chars on stdin)\n`);
        // THE WORDS RIDE STDIN, OFF A FILE: the detached hum holds the descriptor, so the file unlinks here and no pipe closes unread.
        writeFileSync(wordsPath, String(words ?? ""), { mode: 0o600 });
        input = openSync(wordsPath, "r");
        const [bin, args] = cli(argv);
        const child = spawn(bin, args, { detached: true, stdio: [input, log, log] });
        child.on("error", () => { /* no hand: the stream reads as it stands */ });
        child.unref();
      } finally {
        if (log !== "ignore") closeSync(log);
        if (input !== null) closeSync(input);
        rmSync(wordsPath, { force: true });
      }
    },
  };
}
