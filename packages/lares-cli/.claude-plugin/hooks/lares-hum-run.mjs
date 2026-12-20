/*
 * lares-hum-run — THE LIVE HAND A SUMMONED HUM RUNS THROUGH (`lares-hum-core.mjs`): the body's own CLI (`lares` on PATH, or
 * LARES_BIN's script), the stream's fields read through `lares get … json=true`, the ear's pending count read without moving its
 * cursor, a Codex rollout's compaction summary read off its tail, and the hum itself started DETACHED, its words on its stdin (a file the hum reads, unlinked once it holds it) and its lines in the house root's log
 * (`<root>/run/hooks/<label>.log`, the last run alone): an end hook holds a short budget, and a hum outlives it. No house root named
 * (`lares-house-root.mjs`), the lines go nowhere and the words file rests a moment in the system's temp dir, never a home or XDG one.
 */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, fstatSync, mkdirSync, openSync, readSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { hookRunPath } from "./lares-house-root.mjs";
import { liveDoors } from "./lares-hear-hook.mjs";
import { hearOnce } from "./lares-hear-core.mjs";
import { lastWords, rolloutSummary } from "./lares-hum-core.mjs";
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

const cli = (argv) => (process.env.LARES_BIN ? [process.execPath, [process.env.LARES_BIN, ...argv]] : ["lares", argv]);

/** The live deps for `humSummoned`; `label` names the log. */
export function summonedHumDeps(label) {
  return {
    fields: (title, recipe) => {
      const [bin, argv] = cli(["get", `title=${recipe ? title.replace(/^lar:\/\/\//, `lar://${recipe}/`) : title}`, "json=true"]);
      const out = spawnSync(bin, argv, { encoding: "utf8", timeout: 4_000 });
      if (out.status !== 0) return null;
      try { const a = JSON.parse(out.stdout); return a?.ok === true ? (a.data?.tiddler?.fields ?? a.data?.fields ?? null) : null; } catch { return null; }
    },
    pending: (at) => hearOnce(at, liveDoors, { move: false }).pending,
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
