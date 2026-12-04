#!/usr/bin/env node
/**
 * lares-call-count — COUNT THE CALLS A RUN MAKES (lar:///ha.ka.ba/kahua/memory/work/thin-client, act 1).
 *
 * It stands in as the `lares` a run spawns: each call appends one line (its pid, then its words up to the first param) to
 * the file `LARES_CALL_LOG` names, then runs the real CLI IN THIS PROCESS (`LARES_CALL_REAL`, else this checkout's bin), so
 * every call the CLI itself spawns through its own `process.argv[1]` (the floor gate's record and watch calls, the residue
 * tally) re-enters here and counts too.
 *
 *   LARES_CALL_LOG=/tmp/calls LARES_BIN=tools/lares-call-count.mjs node tools/lares-call-count.mjs floor run -- sleep 60
 *   node tools/lares-call-count.mjs tally /tmp/calls     prints the count per head, then the total
 */
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const CHECKOUT_BIN = fileURLToPath(new URL("../packages/lares-cli/bin/lares.mjs", import.meta.url));

/** One log line: the pid and the call's head words (the tokens before the first `name=value` or `--`). */
export function lineOf(argv, pid = process.pid) {
  const head = [];
  for (const t of argv) { if (t === "--" || /^[a-z][a-z0-9-]*=/.test(t)) break; head.push(t); }
  return `${pid} ${head.join(" ") || "(bare)"}`;
}

/** The count per head and the total, from a log's text. */
export function tallyOf(text) {
  const per = new Map();
  let total = 0;
  for (const line of text.split("\n")) {
    const at = line.indexOf(" ");
    if (at < 1) continue;
    const head = line.slice(at + 1);
    per.set(head, (per.get(head) ?? 0) + 1);
    total += 1;
  }
  return { per: [...per.entries()].sort((a, b) => b[1] - a[1]), total };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  if (argv[0] === "tally" && argv[1]) {
    const { per, total } = tallyOf(readFileSync(argv[1], "utf8"));
    for (const [head, n] of per) console.log(`${String(n).padStart(5)}  ${head}`);
    console.log(`${String(total).padStart(5)}  total`);
  } else {
    const log = process.env.LARES_CALL_LOG?.trim();
    if (log) appendFileSync(log, `${lineOf(argv)}\n`);
    await import(pathToFileURL(process.env.LARES_CALL_REAL?.trim() || CHECKOUT_BIN).href);
  }
}
