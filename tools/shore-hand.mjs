/**
 * shore-hand: THE BODY EVERY HAND AT A SHORE SHARES. A hand watches the streams one wiki projects to disk, takes each open ask once,
 * acts, and lands its answer through the house's door. The forge, Agathodaemon and whoever follows each bring their own shore, asks and
 * act; this module names none of them.
 */
import { readFile, readdir } from "node:fs/promises";
import { hostname } from "node:os";
import { join } from "node:path";
import { stepLeaves } from "../packages/lares-cli/.claude-plugin/hooks/lares-hum-core.mjs";
import { startOf } from "../packages/lararium-mesh/src/owner-lives.ts";
import { wakeLineOfStream, wakeOfLine } from "../packages/lararium-mesh/src/wake-line.ts";
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { residueUnset } from "../packages/lararium-tw5/src/breath/breath-answers.ts";
import { asksBody } from "../packages/lararium-tw5/src/breath/breath-asks.ts";
import { houseExec as exec } from "./house-ask.mjs";

/** Where the shrines' streams rest on the shore (each `<pet>/<stream>.tid` beneath). */
export const STREAM_DIR = "ha.ka.ba/shrine/spirit";

/** A projected record's fields: the header lines of a `.tid`, up to its first blank line. */
export function tidFields(text) {
  const fields = {};
  for (const line of String(text ?? "").split("\n")) {
    if (line.trim() === "") break;
    const i = line.indexOf(": ");
    if (i > 0) fields[line.slice(0, i)] = line.slice(i + 2);
  }
  return fields;
}

/**
 * A STREAM ASKING A BODY (the summons IS the stream), as `breath-asks` reads it at the place this keeper stands. The prompt speaks
 * FROM THE STREAM (its title and the island the keeper hears). Pure.
 */
export function streamAskOf(fields, place, realm) {
  if (!asksBody(fields, place)) return null;
  const prompt = wakeLineOfStream(fields.title, realm);
  return { title: fields.title, asked: fields.asked || "", kind: "launch", prompt, line: wakeOfLine(prompt) };
}

/** The `lares put` args one breath answer takes: its fields, and the residue it burns. Pure. */
export const answerPutArgs = (title, recipe, fields) => {
  const unset = residueUnset(fields);
  return ["put", `title=${wikiTitle(recipe, title)}`, `fields=${JSON.stringify(fields)}`, ...(unset.length > 0 ? [`unset=${unset.join(",")}`] : [])];
};

/** Every `.tid` beneath a shore dir, walked in name order (a stream's path may run deeper than one segment). */
async function tidsUnder(dir) {
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await tidsUnder(path));
    else if (entry.isFile() && entry.name.endsWith(".tid")) out.push(path);
  }
  return out;
}
/** Every record the shore holds at the ask places, its header fields read whole from the files the vessel projects. */
export async function shoreRecords(shore, dirs) {
  const records = [];
  for (const dir of dirs) {
    for (const file of await tidsUnder(join(shore, dir))) {
      let text; try { text = await readFile(file, "utf8"); } catch { continue; }
      records.push(tidFields(text));
    }
  }
  return records;
}

/** The last words of a body's log (its final bytes, whitespace folded to one line), so a return outlives the reap that deletes the log. */
export const LOG_TAIL_BYTES = 1500;
export async function logTail(path, bytes = LOG_TAIL_BYTES) {
  const text = await readFile(path, "utf8");
  return text.slice(-bytes).replace(/\s+/g, " ").trim();
}

/** A stream's fields as the house holds them now, read through the door (the shore may lag a body's own return). */
export async function standingOf(title, wiki, [cmd, lead] = ["lares", []]) {
  const { stdout } = await exec(cmd, [...lead, "get", `title=${wikiTitle(wiki, title)}`, "aperture=arc", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  const answer = JSON.parse(stdout);
  if (!answer?.ok) throw new Error(`the door answered no record for ${title}`);
  return answer.data?.tiddler?.fields ?? {};
}

/** The leaves of the ahs standing under a stream, read through the door. */
export async function stepsOf(title, wiki, [cmd, lead] = ["lares", []]) {
  const { stdout } = await exec(cmd, [...lead, "get", `title=${wikiTitle(wiki)}`, `filter=[prefix[${title}/ah/]]`, "all=true", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  const titles = JSON.parse(stdout)?.data?.titles;
  if (!Array.isArray(titles)) throw new Error(`the door listed no steps for ${title}`);
  return stepLeaves(title, titles);
}

/** Why a put refused, in one line: the CLI's own last word on stderr where it said one, else the error. Pure. */
export const putCause = (error) => {
  const said = String(error?.stderr ?? "").trim().split("\n").filter(Boolean).at(-1);
  return (said || String(error?.message ?? error)).replace(/\s+/g, " ");
};

/**
 * THE KEEPER: one reconcile at a time, a wake during one runs one more. An ask this process took stays taken (by title and moment)
 * until the shore drops it from the open set, so a render that lags the answer's put never acts twice.
 *
 * AN ANSWER NEVER DIES IN A LOG: a put that refuses leaves its fields OWED (title -> the fields, later puts merged over earlier),
 * names its cause, and each pass puts the whole owed answer again (one put in flight per title) until a put lands or the shore
 * shows every owed field. Events pace the retry; the shore's state clears it; no clock decides.
 */
export function shoreKeeper({ shore, records, select, act, put, sweep = () => {}, refresh = () => {}, admits = () => true, supervised = async () => new Set(), say = (line) => console.log(line), carried = {} }) {
  // `carried` seeds what an earlier image of this process took and still owes (`[title, value]` pairs), so new code acts on no ask twice.
  const taken = new Map(carried.taken), owed = new Map(carried.owed), flying = new Set(), resting = new Map();
  // Every deferred ask rests under one pause and wakes in one pass; a hand that asks a title anew walks at once.
  let pause = null;
  const rest = (ask) => {
    resting.set(ask.title, ask.asked);
    // clockless: P — this pause only wakes another pass; the act's own answer decides.
    pause ??= setTimeout(() => { pause = null; resting.clear(); void reconcile(); }, 4 * 60 * 1000);
    pause.unref?.();
  };
  const flush = async (title) => {
    if (flying.has(title) || !owed.has(title)) return;
    flying.add(title);
    const fields = owed.get(title);
    try { await put(title, fields); if (owed.get(title) === fields) owed.delete(title); }
    catch (error) { say(`${title}: the answer did not land; it stays owed to the next pass (${putCause(error)})`); }
    finally { flying.delete(title); }
    if (owed.has(title) && owed.get(title) !== fields) await flush(title);
  };
  const land = async (title, fields) => { owed.set(title, { ...owed.get(title), ...fields }); await flush(title); };
  let running = null, again = false;
  const pass = async () => {
    refresh();
    const shown = await records(shore);
    const byTitle = new Map(shown.map((fields) => [fields.title, fields]));
    for (const [title, fields] of owed) {
      const has = byTitle.get(title);
      if (has && Object.entries(fields).every(([k, v]) => has[k] === v)) owed.delete(title);
      else void flush(title);
    }
    const reserved = await supervised();
    const asks = shown.map(select).filter((a) => a !== null);
    const open = new Set(asks.map((a) => a.title));
    for (const title of [...taken.keys()]) if (!open.has(title)) taken.delete(title);
    for (const ask of asks) {
      if (taken.get(ask.title) === ask.asked || resting.get(ask.title) === ask.asked) continue;
      if (reserved.has(JSON.stringify([ask.title, ask.asked]))) continue;
      // A NEW PIN STANDS READY (tools/forge-pin.mjs): the ask stays untaken on the shore, and the re-exec'd forge takes it on its first pass.
      if (!admits(ask)) continue;
      taken.set(ask.title, ask.asked);
      say(`${ask.title}: taken (asked ${ask.asked || "unmarked"})`); // a take names itself, so a stranded ask reads unheard or hung, never both
      try { void Promise.resolve(act(ask, land)).then((result) => {
        if (result?.outcome !== "ask" || taken.get(ask.title) !== ask.asked) return;
        taken.delete(ask.title);
        rest(ask);
      }).catch((error) => say(`${ask.title}: the act refused (${putCause(error)})`)); }
      catch (error) { say(`${ask.title}: the act refused (${putCause(error)})`); }
    }
    void sweep();
  };
  const reconcile = () => {
    if (running) { again = true; return running; }
    running = (async () => { do { again = false; try { await pass(); } catch (error) { say(`the shore read refused: ${String(error?.message ?? error)}`); } } while (again); })().finally(() => { running = null; });
    return running;
  };
  return { reconcile, taken, owed };
}

/** The word a process leaves on what it holds: its pid, the start tick the kernel gave it, and its host. Pure. */
export const ownerRecord = (host = hostname(), pid = process.pid, start = startOf(pid)) => JSON.stringify({ pid, start, host });
