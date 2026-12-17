/*
 * lares-hum-run — THE LIVE HAND A SUMMONED HUM RUNS THROUGH (`lares-hum-core.mjs`): the body's own CLI (`lares` on PATH, or
 * LARES_BIN's script), the stream's fields read through `lares get … json=true`, the ear's pending count read without moving its
 * cursor, and the hum itself started DETACHED, its words in its argv and its lines in the state home's log
 * (`$XDG_STATE_HOME/lares/<label>.log`, the last run alone): an end hook holds a short budget, and a hum outlives it.
 */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { liveDoors } from "./lares-hear-hook.mjs";
import { hearOnce } from "./lares-hear-core.mjs";

const cli = (argv) => (process.env.LARES_BIN ? [process.execPath, [process.env.LARES_BIN, ...argv]] : ["lares", argv]);

/** The live deps for `humSummoned`; `label` names the log. */
export function summonedHumDeps(label) {
  return {
    fields: (title, recipe) => {
      const [bin, argv] = cli(["get", `title=${title}`, "json=true", ...(recipe ? [`recipe=${recipe}`] : [])]);
      const out = spawnSync(bin, argv, { encoding: "utf8", timeout: 4_000 });
      if (out.status !== 0) return null;
      try { const a = JSON.parse(out.stdout); return a?.ok === true ? (a.data?.tiddler?.fields ?? a.data?.fields ?? null) : null; } catch { return null; }
    },
    pending: (at) => hearOnce(at, liveDoors, { move: false }).pending,
    run: (argv) => {
      const stateHome = process.env.XDG_STATE_HOME?.trim() || join(process.env.HOME?.trim() || homedir(), ".local", "state");
      const logPath = join(stateHome, "lares", `${label}.log`);
      mkdirSync(dirname(logPath), { recursive: true });
      const log = openSync(logPath, "w");
      try {
        writeSync(log, `${label}: lares ${argv.join(" ")}\n`);
        const [bin, args] = cli(argv);
        const child = spawn(bin, args, { detached: true, stdio: ["ignore", log, log] });
        child.on("error", () => { /* no hand: the stream reads as it stands */ });
        child.unref();
      } finally { closeSync(log); }
    },
  };
}
