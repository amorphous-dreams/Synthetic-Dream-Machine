/**
 * house-answers — THE CONTACT WALK (lar:///engine.house.answers): the terminal touches each door of this vessel once and
 * answers one line per door, then the vessel's image revision and a verdict.
 *
 * The walk runs each door as a child of this CLI, so each door answers as an operator's hands meet it: `spirit om`, `msg`,
 * `put`, `get`, `rename` under the pentacle (a preview that lands nothing), `oracle cast`, `delete`, `spirit hum`, and `help`:
 * the terminal's door table read against the carriers the herm spells (`helpCoherence`). A door reads
 * red with the code it named (the refusal's own code), else `exit<N>` for the exit it ended on. The walk writes only under its
 * scratch titles and sweeps them once it ends, whichever door went red, and a walk somebody stops sweeps them too.
 *
 * A raise reads standing through this walk (the familiar walks it after `lares rite kukulu`): the image revision the
 * running container carries and the doors' answers decide, never the rite's exit path.
 *
 * Meme: lar:///engine.house.answers
 */

import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { emit, exitFor } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";
import type { HostDoor } from "../host-doors.js";

export const HOUSE_ANSWERS = "lar:///engine.house.answers";

/** The doors the walk touches, in walk order. */
export const WALK_DOORS = ["om", "msg", "put", "get", "rename", "oracle", "meme", "delete", "hum", "help"] as const;
export type WalkDoor = (typeof WALK_DOORS)[number];

const SCRATCH_ROOT = "lar:///ha.ka.ba/memory/state/contact-walk";
const BEARING = "contact.walk.answers";
const SHRINE_ROOT = "lar:///ha.ka.ba/shrine/spirit";
const ORACLE_ASKING = "does the contact walk answer";
const API_TAG = "lar:///ha.ka.ba/lares/api";

/** THE SPAN THE HELP DOOR RENDERS: every cli spelling each API carrier wears (its skin's `spells` and `also`), one per line. */
export const SPELLINGS_SPAN = "\\whitespace trim\n"
  + `<$list filter="[all[shadows+tiddlers]tag[${API_TAG}]!is[draft]]">`
  + `<$list filter="[<currentTiddler>afford:cli[spells]] [<currentTiddler>afford:cli[also]]" variable="s">`
  + `<$text text=<<s>>/><$text text={{{ [charcode[10]] }}}/></$list></$list>`;

/** The terminal's door table as the help door reads it: each door's name and the verbs its table answers. */
export interface DoorTable { readonly names: readonly string[]; readonly calls: readonly string[]; readonly shim: readonly string[]; readonly verbs: readonly { readonly door: string; readonly verbs: readonly string[] }[] }

/**
 * THE TERMINAL AGREES WITH THE HERM: every door a carrier spells names a command that answers (`orphan:<door>`), every
 * command some carrier spells (`unspelled:<door>`), and every verb a door's table answers stands spelled on a carrier
 * (`unrouted:<door verb>`). The spellings come off the live herm; the tables come off this CLI. Empty: the two agree.
 */
export function helpCoherence(spellings: readonly string[], table: DoorTable): string[] {
  const spelled = new Set(spellings.map((s) => s.trim().replace(/^lares\s+/, "")).filter((s) => s !== "" && s !== "lares"));
  const heads = new Set([...spelled].map((s) => s.split(/\s+/)[0]!).filter((w) => !w.startsWith("lar:///")));
  const live = new Set([...table.names, ...table.calls, ...table.shim]);
  const red: string[] = [];
  for (const head of [...heads].sort()) if (!live.has(head)) red.push(`orphan:${head}`);
  for (const name of table.names) if (!heads.has(name)) red.push(`unspelled:${name}`);
  for (const { door, verbs } of table.verbs) {
    for (const verb of verbs) {
      if (verb === "help") continue;
      const at = `${door} ${verb}`;
      if (![...spelled].some((s) => s === at || s.startsWith(`${at} `))) red.push(`unrouted:${at}`);
    }
  }
  return red;
}

/** The door table this CLI dispatches, read off its own command entries. */
async function liveDoorTable(): Promise<DoorTable> {
  const [{ COMMANDS }, { CALL_VERBS }, { SHIM_VERBS }, { flattenVerbs }] = await Promise.all([
    import("../bin/lares.js"), import("../parse-args.js"), import("../host-bridge.js"), import("../verb-table.js"),
  ]);
  return {
    names: COMMANDS.map((c) => c.name), calls: [...CALL_VERBS], shim: [...SHIM_VERBS],
    verbs: COMMANDS.flatMap((c) => (c.verbs === null ? [] : flattenVerbs(c.name, c.verbs))),
  };
}

/** What one dispatched door ended on: its exit and everything it printed. */
export interface Ran { readonly code: number; readonly out: string }
/** Run one door line, `words` on its stdin where the door takes them, and hand back what it printed. */
export type RunDoor = (argv: readonly string[], words?: string) => Promise<Ran>;

/** One door's answer: ok, or red with its code. */
export interface DoorAnswer { readonly door: WalkDoor; readonly ok: boolean; readonly code?: string }

export interface WalkAnswer {
  readonly doors: readonly DoorAnswer[];
  readonly revision: string;
  readonly verdict: "ok" | "red";
  readonly red: readonly string[];
}

/** Run a door line as a child of this CLI, the way a hand's terminal runs it: the whole road (the bridge, the forward into the
 *  vessel, the dispatcher) answers, stdin closed, stdout and stderr read. The walk hears a stop while a child runs. */
export function childRun(bin: string = process.argv[1] ?? ""): RunDoor {
  return (argv, words) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bin, ...argv], { stdio: ["pipe", "pipe", "pipe"], env: process.env });
    const out: Buffer[] = [], err: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => err.push(chunk));
    child.stdin.on("error", () => { /* a child that ended before reading its words answers by its own exit */ });
    child.stdin.end(words ?? "");
    child.once("error", reject);
    child.once("close", (code) => resolve({ code: code ?? 1, out: Buffer.concat([...out, ...err]).toString("utf8") }));
  });
}

/** The code each door reads that a stopped walk never asked. */
export const STOPPED = "stopped";

/**
 * A STOP REACHES THE WALK, NEVER ITS SWEEP: the first stop signal ends the asking and the walk burns what it wrote; a second one ends the
 * process as any signal does.
 */
async function hearingStops<T>(work: (stopped: () => boolean) => Promise<T>): Promise<T> {
  let stopped = false;
  const stop = (): void => { stopped = true; };
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, stop);
  try { return await work(() => stopped); }
  finally { for (const signal of ["SIGINT", "SIGTERM"] as const) process.off(signal, stop); }
}

/** The envelope a door's `json=true` line printed: the last stdout line that parses as an object. */
function envelopeOf(out: string): { ok?: boolean; data?: Record<string, unknown>; error?: { code?: string } } | null {
  for (const line of out.trim().split("\n").reverse()) {
    if (!line.startsWith("{")) continue;
    try { return JSON.parse(line) as ReturnType<typeof envelopeOf>; } catch { /* the next line up */ }
  }
  return null;
}

/** The revision the running vessel container's image label names, or `unread`. */
export function imageRevision(sh: (cmd: string, args: string[]) => { status: number; stdout: string } = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  return { status: r.status ?? 1, stdout: r.stdout ?? "" };
}): string {
  const ps = sh("docker", ["ps", "-q", "--filter", "label=com.docker.compose.service=lares", "--filter", "status=running"]);
  const ids = ps.status === 0 ? ps.stdout.trim().split(/\s+/).filter(Boolean) : [];
  if (ids.length !== 1) return "unread";
  const label = sh("docker", ["inspect", "--format", '{{ index .Config.Labels "org.opencontainers.image.revision" }}', ids[0]!]);
  const rev = label.status === 0 ? label.stdout.trim() : "";
  return /^[0-9a-f]{40}$/.test(rev) ? rev : "unread";
}

/**
 * WALK THE DOORS ONCE. `run` answers each line; `revision` reads the image label; `id` names the scratch (a test seats its own).
 * A door the subset leaves out never runs; the sweep after it burns what the walk wrote. Once `stopped` says so, no further door gets
 * asked and the sweep runs.
 */
export async function walkHouse(
  road: RunDoor,
  opts: { readonly stopped?: () => boolean; readonly doors?: readonly WalkDoor[]; readonly revision?: () => string; readonly id?: string; readonly table?: () => Promise<DoorTable> } = {},
): Promise<WalkAnswer> {
  const id = opts.id ?? randomBytes(4).toString("hex");
  const pet = `cw-${id}`;
  const scratch = `${SCRATCH_ROOT}/${id}`;
  const text = `walked-${id}`;
  const wanted = new Set<WalkDoor>(opts.doors ?? WALK_DOORS);
  const doors: DoorAnswer[] = [];
  let entry: string | null = null;
  const run: RunDoor = async (argv, words) => {
    if (opts.stopped?.() === true) throw Object.assign(new Error("the walk stopped here"), { name: STOPPED });
    return road(argv, words);
  };

  const touch = async (door: WalkDoor, argv: readonly string[], check?: (data: Record<string, unknown>, out: string) => string | null, words?: string): Promise<void> => {
    if (!wanted.has(door)) return;
    let ran: Ran;
    try { ran = await run([...argv, "json=true"], words); }
    catch (error) { doors.push({ door, ok: false, code: error instanceof Error ? error.name : "thrown" }); return; }
    const envelope = envelopeOf(ran.out);
    if (ran.code !== 0 || envelope === null || envelope.ok !== true) {
      doors.push({ door, ok: false, code: envelope?.error?.code ?? `exit${ran.code}` });
      return;
    }
    const wrong = check?.(envelope.data ?? {}, ran.out) ?? null;
    doors.push(wrong === null ? { door, ok: true } : { door, ok: false, code: wrong });
  };

  // THE BASE DOOR: a put under the base last read lands and covers nothing; a put under a stale base lands too and names what it covered.
  const based = `${scratch}-base`;
  const baseDoor = async (): Promise<void> => {
    if (!wanted.has("meme")) return;
    const fail = (code: string): void => { doors.push({ door: "meme", ok: false, code }); };
    try {
      const first = envelopeOf((await run(["put", `title=${based}`, "text=one", "json=true"])).out);
      if (first?.ok !== true) return fail(first?.error?.code ?? "put-refused");
      const read = envelopeOf((await run(["get", `title=${based}`, "json=true"])).out);
      const tiddler = read?.data?.["tiddler"] as { base?: unknown } | undefined;
      const base = tiddler?.base;
      if (typeof base !== "string") return fail("base-unread");
      const fresh = envelopeOf((await run(["put", `title=${based}`, "text=two", `base=${base}`, "json=true"])).out);
      if (fresh?.ok !== true) return fail(fresh?.error?.code ?? "fresh-base-refused");
      const stale = envelopeOf((await run(["put", `title=${based}`, "text=three", `base=${base}`, "json=true"])).out);
      if (fresh.data?.["covered"] !== undefined) return fail("fresh-base-covered");
      if (stale?.ok !== true) return fail(stale?.error?.code ?? "stale-base-refused");
      if (stale.data?.["covered"] === undefined) return fail("covered-words-unsaid");
      doors.push({ door: "meme", ok: true });
    } catch (error) { fail(error instanceof Error ? error.name : "thrown"); }
  };

  await touch("om", ["spirit", "om", pet, `bearing=${BEARING}`, "intent=the contact walk asks each door once"]);
  await touch("msg", ["msg", `stream=${pet}`, `to=${pet}`, "note=the contact walk speaks"], (data) => {
    const title = data["title"];
    if (typeof title === "string") entry = title;
    return null;
  });
  await touch("put", ["put", `title=${scratch}`, `text=${text}`]);
  await touch("get", ["get", `title=${scratch}`], (_data, out) => (out.includes(text) ? null : "text-unread"));
  await touch("rename", ["rename", `title=${scratch}`, `to=${scratch}-moved`, "mu=_0"], (data) => (data["decision"] === "renamed" ? null : `decision-${String(data["decision"])}`));
  // THE PREVIEW LANDS NOTHING: the moved title reads absent afterward, else the rename door red.
  if (wanted.has("rename") && doors.at(-1)?.door === "rename" && doors.at(-1)?.ok === true) {
    const moved = envelopeOf((await run(["get", `title=${scratch}-moved`, "json=true"]).catch(() => ({ code: 1, out: "" }))).out);
    if (moved?.ok === true) doors[doors.length - 1] = { door: "rename", ok: false, code: "preview-landed" };
  }
  await touch("oracle", ["oracle", "cast", `asking=${ORACLE_ASKING}`]);
  await baseDoor();
  await touch("delete", ["delete", `title=${scratch}`]);
  await touch("hum", ["spirit", "hum", pet, `bearing=${BEARING}`], undefined, "the contact walk rests\n");
  // THE HELP DOOR: the spellings the herm renders, read against the door table this terminal dispatches.
  if (wanted.has("help")) {
    try {
      const ran = await run(["wiki", "render", "title=herm:lar:///", `text=${SPELLINGS_SPAN}`, "json=true"]);
      const envelope = envelopeOf(ran.out);
      const text = envelope?.ok === true ? String((envelope.data as { text?: unknown } | undefined)?.text ?? "") : "";
      const spellings = text.split("\n").filter((l) => l.trim() !== "");
      const red = spellings.length === 0 ? [envelope?.error?.code ?? "spellings-unrendered"] : helpCoherence(spellings, await (opts.table ?? liveDoorTable)());
      doors.push(red.length === 0 ? { door: "help", ok: true } : { door: "help", ok: false, code: red.join(" ") });
    } catch (error) { doors.push({ door: "help", ok: false, code: error instanceof Error ? error.name : "thrown" }); }
  }

  // THE SWEEP: whatever stands under this walk's own names burns, the drafts a covered word rests in among it.
  // The shrine burns whole, as the meme it stands.
  const shrine = `${SHRINE_ROOT}/${pet}`;
  const sweep = async (title: string): Promise<void> => {
    try { await road(["delete", `title=${title}`, ...(title === shrine ? ["family=true"] : []), "json=true"]); } catch { /* the sweep never changes the walk's answer */ }
  };
  const left = await road(["get", `filter=[prefix[${scratch}]] [prefix[${shrine}]] [draft.of[${based}]]`, "all=true", "json=true"]).catch(() => null);
  const titles = (envelopeOf(left?.out ?? "")?.data?.["titles"] as string[] | undefined) ?? [];
  for (const title of new Set([...titles.filter((t) => !t.startsWith(`${shrine}#/`)), ...(entry === null ? [] : [entry])])) await sweep(title);

  const red = doors.filter((d) => !d.ok).map((d) => `${d.door}:${d.code ?? "red"}`);
  return { doors, revision: (opts.revision ?? imageRevision)(), verdict: red.length === 0 ? "ok" : "red", red };
}

/** The doors a `doors=` word names; an unknown word refuses by naming the nine. */
export function doorsOf(word: unknown): readonly WalkDoor[] | undefined {
  const named = (Array.isArray(word) ? word.map(String) : typeof word === "string" ? word.split(",") : []).map((d) => d.trim()).filter((d) => d !== "");
  if (named.length === 0) return undefined;
  const unknown = named.filter((d) => !(WALK_DOORS as readonly string[]).includes(d));
  if (unknown.length > 0) throw new Error(`usage: doors= takes ${WALK_DOORS.join(",")} (not ${unknown.join(",")})`);
  return WALK_DOORS.filter((d) => named.includes(d));
}

/** The terminal's door: one line per door, the revision, the verdict. */
export function houseAnswersHostDoor(run: RunDoor = childRun()): HostDoor {
  return {
    dry: false,
    run: async (args: ParsedArgs, params) => {
      let doors: readonly WalkDoor[] | undefined;
      try { doors = doorsOf(params["doors"]); }
      catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        emit(args, { ok: false, error: { code: "usage", message }, human: () => console.error(`lares ${HOUSE_ANSWERS}: ${message}`) });
        return exitFor("usage");
      }
      const answer = await hearingStops((stopped) => walkHouse(run, { stopped, ...(doors === undefined ? {} : { doors }) }));
      emit(args, {
        ok: answer.verdict === "ok", data: { ...answer },
        human: () => {
          for (const d of answer.doors) console.log(d.ok ? `${d.door} ok` : `${d.door} red ${d.code ?? ""}`.trimEnd());
          console.log(`revision ${answer.revision}`);
          console.log(answer.verdict === "ok" ? "verdict all ok" : `verdict red: ${answer.red.join(", ")}`);
        },
      });
      return answer.verdict === "ok" ? 0 : 1;
    },
  };
}
