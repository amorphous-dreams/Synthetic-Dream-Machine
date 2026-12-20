#!/usr/bin/env node
/**
 * ewer-pour — IRIS'S EWER, ITS SEAT IN A BODY (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture; lar:///ha.ka.ba/shrine/sprite/iris
 * #/ewer). A Claude PostToolUse hook: between a breathing body's tool calls it reads the pins the body's om wired (the stream's
 * `wires` field: its own lines, its shrine's `#/intent` and `#/kulana`, each sibling stream standing at om) through the read door
 * (`lares get … json=true`), hands what moved since its last read to kilo's pure pour pass (`kilo-pour.ts`, from the tw5 dist), and
 * injects what the pass answered as the hook's additional context. A dry pass injects nothing; so does a body no summons names
 * (`LARES_SUMMONED` absent), a stream with no wires laid (no om, or the hum unlaid them), and any read or pass that fails: the ewer
 * never stops a tool call.
 *
 * THE CURSOR: what the ewer heard last, one per stream, rests in the body's own scratch (`$TMPDIR/lares-ewer/`), never a record
 * and never a ledger. A Claude hook runs one process per call, so its process memory dies between calls; the scratch file stands in
 * for it on the body's own causal island, and the first call only takes the reading (the wake already read whole).
 *
 * TWO SEATS, ONE CURSOR: the PostToolUse hook pours from here, and so does the MCP seat (`lares_mcp.py`, by `--words`), which lays
 * the words beside its own answer so a client with no hook hears them. Whichever reads first moves the cursor; the other stays dry.
 *
 *   seated in .claude/settings.json (every claude-cli body a bench launches reads project settings), and by `--settings` on the porch's
 *   doors-only launch (tools/summon-launch.mjs).
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The summoned stream a body serves (`LARES_SUMMONED=<pet>@<address>`): its title, its shrine, the recipe its island reads under. */
export function summonedOf(env) {
  const raw = env.LARES_SUMMONED ?? "";
  const at = raw.indexOf("@");
  if (at < 0) return null;
  const m = /^lar:\/\/([a-z][a-z0-9-]{0,62})?\/(ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})\/[a-z0-9][a-z0-9._-]*)$/.exec(raw.slice(at + 1));
  if (m === null) return null;
  const title = `lar:///${m[2]}`;
  return { title, shrine: `lar:///ha.ka.ba/shrine/spirit/${m[3]}`, recipe: m[1] ?? null };
}

/** The fields a pour reads beside each record's text. The door answers a filter read with the text and ONLY the fields it names, so
 *  `wires` (the breath's wires) and the fields that tell an entry from a stream and order it ride named. */
const READ_FIELDS = "wires,created,breath,bearing,msg-to";
/** The most pages one read follows: past it the read counts as refused, never as whole. */
const PAGES = 20;

/** One read through the read door: the entries a filter answers, every page of them, as `{title: fields}`; null where the door refused. */
export function readDoor(filter, recipe, run = spawnSync) {
  const entries = [];
  let after = null;
  for (let page = 0; page < PAGES; page++) {
    const argv = ["get", `title=lar://${recipe ?? ""}/`, `filter=${filter}`, "aperture=arc", `fields=${READ_FIELDS}`, "json=true", ...(after === null ? [] : [`after=${after}`])];
    const out = run(process.env.LARES_BIN ? "node" : "lares", process.env.LARES_BIN ? [process.env.LARES_BIN, ...argv] : argv, { encoding: "utf8", timeout: 8000 });
    if (out.status !== 0 || typeof out.stdout !== "string") return null;
    try {
      const answer = JSON.parse(out.stdout);
      if (answer?.ok !== true) return null;
      entries.push(...(answer.data?.entries ?? []).map((e) => [e.title, e.fields ?? {}]));
      after = typeof answer.data?.next === "string" && answer.data.next !== "" ? answer.data.next : null;
    } catch { return null; }
    if (after === null) return Object.fromEntries(entries);
  }
  return null;
}

/** One filter for the stream's own record, the pins it wired and their entries: a whole shrine pages long, and costs a read a page. */
export const wiredFilter = (stream) => `[[${stream}]] [[${stream}]get[wires]enlist-input[]] :map:flat[all[tiddlers]prefix<currentTiddler>]`;

/** The scratch file the cursor rests in: one per stream, shared by every seat that pours it. */
export const cursorPath = (stream, dir = join(tmpdir(), "lares-ewer")) =>
  join(dir, `${createHash("sha256").update(stream).digest("hex").slice(0, 24)}.json`);

/**
 * One pour. `deps` carries every reader (the pass, the door, the cursor's load and save), so a test runs no CLI.
 * Answers the words to inject, or null where the ewer stays dry.
 */
export function pourOnce({ env }, deps) {
  const at = summonedOf(env);
  if (at === null) return null;
  const { wiresOn, pourPass, slotBodyOf, streamTextOf } = deps.pass;
  const streams = deps.read(wiredFilter(at.title), at.recipe);
  if (streams === null || streams[at.title] === undefined) return null;
  const wires = wiresOn(at.title, streams[at.title]);
  if (wires.length === 0) return null;
  const wantsShrine = wires.some((w) => w.from.startsWith(`${at.shrine}#/`));
  // A shrine slot rests as its own record, titled by the pin itself; a shrine carrying its slots inside its text reads them there.
  const pinned = wires.map((w) => w.from).filter((t) => t.startsWith(`${at.shrine}#/`));
  const home = wantsShrine ? (deps.read([at.shrine, ...pinned].map((t) => `[[${t}]]`).join(" "), null) ?? {}) : {};
  const shrine = home[at.shrine];
  const now = {};
  for (const w of wires) {
    if (w.from.startsWith(`${at.shrine}#/`)) {
      const own = home[w.from]?.text;
      const body = typeof own === "string" ? own : shrine === undefined ? null : slotBodyOf(String(shrine.text ?? ""), w.from.slice(at.shrine.length));
      if (body !== null) now[w.from] = body;
    } else if (streams[w.from] !== undefined) {
      // A stream's words: its head's brief, then each entry `<stream>/ah/<h8>` in the order it breathed, so a new breath pours once.
      now[w.from] = typeof streamTextOf === "function" ? (streamTextOf(w.from, streams) ?? "") : String(streams[w.from].text ?? "");
    }
  }
  const was = deps.load();
  deps.save(now);
  if (was === null) return null;
  const heard = Object.entries(now).map(([title, after]) => ({ title, after, ...(title in was ? { before: was[title] } : {}) }));
  const pour = pourPass(at.title, wires, heard);
  return pour.dry ? null : pour.text;
}

/** The hook's answer: Claude's PostToolUse additional context. */
export const hookAnswer = (text) => JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: ewerText(text) } });

/**
 * One live pour for the summoned stream: the words the ewer injects, or null where it stays dry. The house's one PostToolUse hook
 * (`lares-hear-hook.mjs`, every hand) calls this beside its hearing; `main` keeps the script runnable alone.
 */
export async function pour({ env = process.env } = {}) {
  const at = summonedOf(env);
  if (at === null) return null;
  const pass = await import(new URL("../packages/lararium-tw5/dist/kilo-pour.js", import.meta.url).href);
  const file = cursorPath(at.title);
  return pourOnce({ env }, {
    pass,
    read: (filter, recipe) => readDoor(filter, recipe),
    load: () => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; } },
    // Laid whole by rename: the other seat never reads half a cursor (a torn read would take a fresh reading and drop words).
    save: (now) => { mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(`${file}.${process.pid}`, JSON.stringify(now)); renameSync(`${file}.${process.pid}`, file); },
  });
}

/** The ewer's own words, the head the hook's context leads with. */
export const ewerText = (text) => `Iris's ewer pours what moved on your wired pins since your last tool call (read any whole: lares get title=<name> aperture=arc):\n\n${text}`;

/** `--words` prints the poured words bare, for the MCP seat; else the hook's answer. Dry prints nothing. */
async function main() {
  const text = await pour({ env: process.env });
  if (text !== null) process.stdout.write(process.argv.includes("--words") ? ewerText(text) : `${hookAnswer(text)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // THE EWER NEVER STOPS A TOOL CALL: any fault leaves it dry, exit 0.
  try { await main(); } catch { /* dry */ }
  process.exitCode = 0;
}
