#!/usr/bin/env node
/**
 * memory-outside-pointers — the HOST's hand on the pin inventory's outside reach (working-memory-stage#/pins, wave
 * memory-stage-profile-roots). Some pointers into the memory stage live where no wiki read reaches: the `~/.claude` memory
 * files a Claude seat wakes from, and the checkout's seed and agent seats. This tool reads those files, and only those, and
 * writes what it found as one record the wiki folds: `POINT <uri> <label>` lines, `SOURCE <label> sha256=<hex> points=<n>` for a source naming a pointer, a `COUNT` tally and a `SINCE` diff against the prior record
 * (`outsideScanText` in packages/lararium-tw5/src/memory-pins.ts, the same pointer rule the in-wiki closure reads). The pins
 * themselves fold in the wiki VM (`[lares.pins[]]`); this tool holds no pin rule.
 *
 *   node tools/memory-outside-pointers.mjs                 print the record's text
 *   node tools/memory-outside-pointers.mjs --put           write it to lar:///ha.ka.ba/kahua/memory/state/outside-pointers
 *   node tools/memory-outside-pointers.mjs --memory <dir>  read another Claude memory directory
 *
 * The default memory directory follows Claude Code's project slug: `~/.claude/projects/<checkout path, / and . as ->/memory`.
 * A source it cannot read rides as `SOURCE <label> unread` so the inventory's coverage gap stays visible, never silent.
 *
 * LARES_BIN names another `lares`. Exit: 0 the record printed or written · 1 the put refused · 2 usage or an unbuilt dist.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { distModule } from "./corpus-read.mjs";
import { STAGE_ROOT } from "./stage-root.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "packages/lararium-tw5/dist");
/** The stage prefix the scan keeps: pointers elsewhere name canon, which the inventory never moves. */
const PREFIXES = [STAGE_ROOT];

const args = process.argv.slice(2);
const put = args.includes("--put");
const at = args.indexOf("--memory");
if (args.some((a) => a.startsWith("--") && a !== "--put" && a !== "--memory") || (at !== -1 && !args[at + 1])) {
  console.error("usage: node tools/memory-outside-pointers.mjs [--put] [--memory <dir>]");
  process.exit(2);
}
const memoryDir = at !== -1 ? resolve(args[at + 1]) : join(homedir(), ".claude", "projects", ROOT.replace(/[/.]/g, "-"), "memory");

const { outsideScanText, OUTSIDE_SCAN } = await distModule(DIST, "memory-pins.js", "memory-outside-pointers");

/** `{ label, path }` for every source the scan reads. Labels name a source without the operator's home path. */
function sources() {
  const out = [];
  const md = existsSync(memoryDir) ? readdirSync(memoryDir).filter((f) => f.endsWith(".md")).sort() : [];
  if (md.length === 0) out.push({ label: "claude-memory", path: null });
  for (const file of md) out.push({ label: `claude-memory/${file}`, path: join(memoryDir, file) });
  for (const rel of [".claude/noosphere-boot", "CLAUDE.md", "AGENTS.md"]) out.push({ label: `checkout/${rel}`, path: join(ROOT, rel) });
  const agents = join(ROOT, ".claude/agents");
  for (const file of existsSync(agents) ? readdirSync(agents).filter((f) => f.endsWith(".md")).sort() : []) out.push({ label: `checkout/.claude/agents/${file}`, path: join(agents, file) });
  return out;
}

const reads = [];
const unread = [];
for (const { label, path } of sources()) {
  let text = null;
  try { text = path === null ? null : readFileSync(path, "utf8"); } catch { text = null; }
  if (text === null) { unread.push(label); continue; }
  reads.push({ label, sha256: createHash("sha256").update(text).digest("hex"), text });
}
// The prior record (a host fact: what the wiki holds now) feeds the SINCE tally; an absent one reads as a first scan.
const bin = process.env.LARES_BIN || "lares";
const [cmd, lead] = /\.(m?js)$/.test(bin) ? [process.execPath, [bin]] : [bin, []];
const priorRead = spawnSync(cmd, [...lead, "get", `title=${OUTSIDE_SCAN}`, "form=text"], { encoding: "utf8", input: "" });
const prior = priorRead.status === 0 && priorRead.stdout.includes("SOURCE ") ? priorRead.stdout : undefined;
const record = outsideScanText(reads, PREFIXES, prior) + unread.map((label) => `SOURCE ${label} unread\n`).join("");

if (!put) {
  process.stdout.write(record);
  process.exit(0);
}
const res = spawnSync(cmd, [...lead, "put", `title=${OUTSIDE_SCAN}`, "file=-"], { input: record, encoding: "utf8" });
process.stdout.write(res.stdout ?? "");
process.stderr.write(res.stderr ?? "");
process.exit(res.status === 0 ? 0 : 1);
