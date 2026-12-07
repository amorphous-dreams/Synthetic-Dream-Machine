/**
 * house-answers — THE CONTACT WALK (lar:///engine.house.answers): the terminal touches each door of this vessel once and
 * answers one line per door, then the vessel's image revision and a verdict.
 *
 * The walk runs each door as a child of this CLI, so each door answers as an operator's hands meet it: `spirit om`, `msg`,
 * `put`, `get`, `rename` under the pentacle (a preview that lands nothing), `oracle cast`, `delete`, `spirit hum`. A door reads
 * red with the code it named (the refusal's own code), else `exit<N>` for the exit it ended on. The walk writes only under its
 * scratch titles and sweeps them once it ends, whichever door went red.
 *
 * The wave's nap read runs this walk after each raise (`tools/wave.mjs`) and writes the raise verdict from it: the image
 * revision the running container carries and the doors' answers decide, never the rite's exit path.
 *
 * Meme: lar:///engine.house.answers
 */

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { emit, exitFor } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";
import type { HostDoor } from "./act.js";

import { HOUSE_ANSWERS } from "../host-door-addresses.js";
export { HOUSE_ANSWERS };

/** The doors the walk touches, in walk order. */
export const WALK_DOORS = ["om", "msg", "put", "get", "rename", "oracle", "meme", "delete", "hum"] as const;
export type WalkDoor = (typeof WALK_DOORS)[number];

const SCRATCH_ROOT = "lar:///ha.ka.ba/memory/state/contact-walk";
const STREAM_ROOT = "lar:///ha.ka.ba/memory/stream";
const SHRINE_ROOT = "lar:///ha.ka.ba/shrine/spirit";
const ORACLE_ASKING = "does the contact walk answer";

/** What one dispatched door ended on: its exit and everything it printed. */
export interface Ran { readonly code: number; readonly out: string }
/** Run one door line and hand back what it printed. */
export type RunDoor = (argv: readonly string[]) => Promise<Ran>;

/** One door's answer: ok, or red with its code. */
export interface DoorAnswer { readonly door: WalkDoor; readonly ok: boolean; readonly code?: string }

export interface WalkAnswer {
  readonly doors: readonly DoorAnswer[];
  readonly revision: string;
  readonly verdict: "ok" | "red";
  readonly red: readonly string[];
}

/** Run a door line as a child of this CLI, the way a hand's terminal runs it: the whole road (the bridge, the forward into the
 *  vessel, the dispatcher) answers, stdin closed, stdout and stderr read. */
export function childRun(bin: string = process.argv[1] ?? ""): RunDoor {
  return async (argv) => {
    const r = spawnSync(process.execPath, [bin, ...argv], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120_000, env: process.env });
    return { code: r.status ?? 1, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
  };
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
 * A door the subset leaves out never runs; the sweep after it burns what the walk wrote.
 */
export async function walkHouse(
  run: RunDoor,
  opts: { readonly doors?: readonly WalkDoor[]; readonly revision?: () => string; readonly id?: string } = {},
): Promise<WalkAnswer> {
  const id = opts.id ?? randomBytes(4).toString("hex");
  const pet = `cw-${id}`;
  const scratch = `${SCRATCH_ROOT}/${id}`;
  const text = `walked-${id}`;
  const wanted = new Set<WalkDoor>(opts.doors ?? WALK_DOORS);
  const doors: DoorAnswer[] = [];
  let entry: string | null = null;

  const touch = async (door: WalkDoor, argv: readonly string[], check?: (data: Record<string, unknown>, out: string) => string | null): Promise<void> => {
    if (!wanted.has(door)) return;
    let ran: Ran;
    try { ran = await run([...argv, "json=true"]); }
    catch (error) { doors.push({ door, ok: false, code: error instanceof Error ? error.name : "thrown" }); return; }
    const envelope = envelopeOf(ran.out);
    if (ran.code !== 0 || envelope === null || envelope.ok !== true) {
      doors.push({ door, ok: false, code: envelope?.error?.code ?? `exit${ran.code}` });
      return;
    }
    const wrong = check?.(envelope.data ?? {}, ran.out) ?? null;
    doors.push(wrong === null ? { door, ok: true } : { door, ok: false, code: wrong });
  };

  // THE BASE DOOR: a put under the base last read lands, a put under a stale base answers conflict and moves nothing.
  const based = `${scratch}-base`;
  const baseDoor = async (): Promise<void> => {
    if (!wanted.has("meme")) return;
    const fail = (code: string): void => { doors.push({ door: "meme", ok: false, code }); };
    try {
      const first = envelopeOf((await run(["put", `title=${based}`, "text=one", "json=true"])).out);
      if (first?.ok !== true) return fail(first?.error?.code ?? "put-refused");
      const read = envelopeOf((await run(["get", `title=${based}`, "json=true"])).out);
      const tiddler = read?.data?.["tiddler"] as { hash?: unknown } | undefined;
      const base = tiddler?.hash;
      if (typeof base !== "string") return fail("base-unread");
      const fresh = envelopeOf((await run(["put", `title=${based}`, "text=two", `base=${base}`, "json=true"])).out);
      if (fresh?.ok !== true) return fail(fresh?.error?.code ?? "fresh-base-refused");
      const stale = envelopeOf((await run(["put", `title=${based}`, "text=three", `base=${base}`, "json=true"])).out);
      if (stale?.data?.["decision"] !== "conflict") return fail("stale-base-moved");
      doors.push({ door: "meme", ok: true });
    } catch (error) { fail(error instanceof Error ? error.name : "thrown"); }
  };

  await touch("om", ["spirit", "om", pet]);
  await touch("msg", ["msg", `stream=${pet}#1`, `to=${pet}`, "note=the contact walk speaks"], (data) => {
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
  await touch("hum", ["spirit", "hum", pet]);

  // THE SWEEP: the scratch spirit's shrine and the stream the msg wrote burn, and a scratch tiddler a red door left behind.
  const sweep = async (title: string, family: boolean): Promise<void> => {
    try { await run(["delete", `title=${title}`, ...(family ? ["family=true"] : []), "json=true"]); } catch { /* the sweep never changes the walk's answer */ }
  };
  const left = await run(["get", `filter=[prefix[${STREAM_ROOT}/${pet}]]`, "json=true"]).catch(() => null);
  const streams = (envelopeOf(left?.out ?? "")?.data?.["titles"] as string[] | undefined) ?? [];
  for (const title of new Set([...streams, ...(entry === null ? [] : [entry])])) await sweep(title, false);
  await sweep(scratch, false);
  await sweep(based, false);
  await sweep(`${scratch}-moved`, false);
  await sweep(`${SHRINE_ROOT}/${pet}`, true);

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
      const answer = await walkHouse(run, doors === undefined ? {} : { doors });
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
