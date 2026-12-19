#!/usr/bin/env node
/**
 * lares-loads-hook — Claude's `InstructionsLoaded` hook: each instruction file a session loads lands
 * as one line in the load log, which `lares repo verify` and `lares home verify` read.
 *
 * The hook observes and decides nothing: Claude discards its exit and its output, and any fault here
 * passes silently so a session never waits on the log. The log rests under the house root
 * (`<root>/run/reality-tunnel/loads.jsonl`, the root `LAR_ROOT`, else the LARES_HOUSE the shim binds), where
 * `reality-tunnel/places.ts` reads it; no root named, the hook writes nothing.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { hookRunPath } from "./lares-house-root.mjs";

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => { input += c; });
process.stdin.on("end", () => {
  try {
    const e = JSON.parse(input);
    const log = hookRunPath(process.env, "reality-tunnel", "loads.jsonl");
    if (log === null) process.exit(0);
    mkdirSync(dirname(log), { recursive: true });
    const line = {
      session_id: e.session_id, file_path: e.file_path, load_reason: e.load_reason,
      memory_type: e.memory_type, parent_file_path: e.parent_file_path, cwd: e.cwd,
    };
    appendFileSync(log, `${JSON.stringify(line)}\n`);
  } catch { /* the log observes; a fault passes */ }
  process.exit(0);
});
