/**
 * residue-gauge — ONLY GEMS OUTLIVE THE CREST, MEASURED (lar:///ha.ka.ba/kahua/memory/work/residue-gauge).
 *
 * A lane's residue reads as the share of its writing that still stands after Aftermath. Two records carry it, both in the herm's
 * working layer (the place's own floor document, never a face stage):
 *
 *   TALLY  `<ROOT>/tally/<lane>`            written-bytes and writes, grown by every write a seated stream makes (msg, put, ah)
 *   RECORD `<ROOT>/<lane>/<crest>`      each burn's reading (whole or partial), or a final hum's where nothing burned:
 *                                           written, standing, ratio, the gems it lifted, and what the burn took
 *
 * The operator's own hand holds no seat, so it stamps no lane and enters no tally. A tally's own writes never tally.
 */
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import type { SeatStamp } from "./seat-card.js";

export const RESIDUE_ROOT = "lar:///ha.ka.ba/herm/residue";
export const RESIDUE_RECIPE = "herm";

export const tallyTitleOf = (lane: string): string => `${RESIDUE_ROOT}/tally/${lane}`;
export const recordTitleOf = (lane: string, crest: string): string => `${RESIDUE_ROOT}/${lane}/${crest}`;

/** A stream's net change to wiki bytes: positive means the wiki grew. */
export function wikiDelta(before: number, after: number): { "wiki-bytes-at-om": string; "wiki-bytes-after": string; "net-delta": string; churn: string } {
  const delta = after - before;
  return { "wiki-bytes-at-om": String(before), "wiki-bytes-after": String(after), "net-delta": String(delta), churn: String(-delta) };
}

/** What a stamped write names: its lane and the bytes it wrote. */
export interface Tally { readonly lane: string; readonly bytes: number }

/** The bytes a write carries: its text, its fields and its note, as the record will hold them. */
export function bytesWritten(params: Readonly<Record<string, unknown>>): number {
  let n = 0;
  for (const key of ["text", "note", "fields"]) {
    const v = params[key];
    if (v === undefined || v === null) continue;
    n += Buffer.byteLength(typeof v === "string" ? v : JSON.stringify(v));
  }
  return n + Buffer.byteLength(String(params["title"] ?? ""));
}

/** A write to the gauge's own records never tallies, so the gauge cannot feed on itself. */
export const isGaugeTitle = (title: unknown): boolean => typeof title === "string" && title.startsWith(`${RESIDUE_ROOT}/`);

/** A seated or summoned write's tally, or null where the call writes nothing, stamps no lane, or writes the gauge itself. */
export function tallyOfCall(verbIsWrite: boolean, lane: string | null, params: Readonly<Record<string, unknown>>): Tally | null {
  if (!verbIsWrite || lane === null || lane === "" || isGaugeTitle(params["title"])) return null;
  return { lane, bytes: bytesWritten(params) };
}

/** A spirit `ah` put, by the seat the process holds; every other spirit door call, and the operator's hand, tally none. */
export function ahTallyOf(label: string, verb: string, verbArgs: Readonly<Record<string, unknown>>, seat: SeatStamp | null): Tally | null {
  if (label !== "ah" || verb !== "tiddler-put" || seat === null || "nobody" in seat) return null;
  return tallyOfCall(true, seat.work, verbArgs);
}

type Fields = Readonly<Record<string, string>>;

/** The house as the gauge reaches it: the herm's record door, or a fake in a test. */
export interface ResidueHouse {
  get(title: string): Promise<Fields | null | undefined>;
  put(title: string, fields: Record<string, string>, text?: string): Promise<boolean>;
}

/** The tally after one more write. */
export function tallyOf(prev: Fields | null | undefined, lane: string, bytes: number): Record<string, string> {
  const was = Number(prev?.["written-bytes"] ?? 0) || 0;
  const writes = Number(prev?.["writes"] ?? 0) || 0;
  return { lane, "written-bytes": String(was + bytes), writes: String(writes + 1) };
}

/** Land one write on its lane's tally; false where no lane stamps or no door answers. */
export async function tallyWrite(house: ResidueHouse, tally: Tally | null): Promise<boolean> {
  if (tally === null) return false;
  const title = tallyTitleOf(tally.lane);
  const prev = await house.get(title);
  if (prev === undefined) return false;
  return await house.put(title, tallyOf(prev, tally.lane, tally.bytes));
}

/** Bytes standing over bytes written, four places; empty where nothing was written. */
export function ratioOf(standing: number, written: number): string {
  return written <= 0 ? "" : (standing / written).toFixed(4);
}

export interface Gem { readonly id: string; readonly kind: string; readonly home: string; readonly bytes: number }

/** What one burn did (work/burn-resumes act 3): whole, partial, or refused before any row left; the rows and bytes it took. */
export interface BurnFacts { readonly state: "whole" | "partial" | "refused"; readonly burned: number; readonly freed: number; readonly held: number; readonly slug: string }

/**
 * One lane's residue record for one crest or burn. A lane with no tally (no stream counted its writes, or the operator's hand wrote it
 * alone) reads its written bytes `unknown` and its ratio empty; a burn's record also names what the burn did.
 */
export function residueRecordFields(a: { lane: string; crest: string; written: number | null; standing: number; gems: readonly Gem[]; burn?: BurnFacts; wikiBytesAtOm?: number | null; wikiBytesAfter?: number | null }): Record<string, string> {
  const wiki = a.wikiBytesAtOm === undefined || a.wikiBytesAtOm === null || a.wikiBytesAfter === undefined || a.wikiBytesAfter === null ? {} : wikiDelta(a.wikiBytesAtOm, a.wikiBytesAfter);
  return {
    lane: a.lane, crest: a.crest, "written-bytes": a.written === null ? "unknown" : String(a.written), "standing-bytes": String(a.standing), ratio: a.written === null ? "" : ratioOf(a.standing, a.written),
    gems: String(a.gems.length), "gem-bytes": String(a.gems.reduce((n, g) => n + g.bytes, 0)), "gem-list": a.gems.map((g) => `${g.id}:${g.kind}`).join(" "),
    ...wiki,
    ...(a.burn === undefined ? {} : { burn: a.burn.state, "rows-burned": String(a.burn.burned), "bytes-freed": String(a.burn.freed), "rows-held": String(a.burn.held), "ash-slug": a.burn.slug }),
    "memory-kind": "working",
  };
}

/**
 * The live herm door: the record door reached through this CLI, from a neutral directory with no seat card named, so the
 * tally's own put stamps as nobody and touches no lane. One call per act.
 */
export function liveResidueHouse(bin: readonly string[] = [process.execPath, process.argv[1] ?? "lares"]): ResidueHouse {
  const call = (argv: readonly string[]): Promise<{ code: number; out: string }> => new Promise((res) => {
    const env = { ...process.env }; delete env["LARES_SEAT_CARD"]; delete env["LARES_SUMMONED"];
    const child = spawn(bin[0]!, [...bin.slice(1), ...argv, `recipe=${RESIDUE_RECIPE}`, "json=true"], { stdio: ["ignore", "pipe", "ignore"], cwd: tmpdir(), env });
    let out = "";
    child.stdout.on("data", (d: Buffer) => { out += d.toString(); });
    child.on("exit", (c) => res({ code: c ?? 1, out }));
    child.on("error", () => res({ code: 127, out: "" }));
  });
  const json = (out: string): { ok?: boolean; data?: Record<string, unknown> } | null => {
    try { return JSON.parse(out.trim().split("\n").filter(Boolean).pop() ?? "") as { ok?: boolean; data?: Record<string, unknown> }; } catch { return null; }
  };
  return {
    async get(title) {
      const j = json((await call(["get", `title=${title}`])).out);
      if (!j) return undefined;
      const t = j.data?.["tiddler"] as { fields?: Record<string, unknown> } | null | undefined;
      if (!t?.fields) return null;
      return Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
    },
    async put(title, fields, text) {
      return json((await call(["put", `title=${title}`, `fields=${JSON.stringify(fields)}`, ...(text === undefined ? [] : [`text=${text}`])])).out)?.ok === true;
    },
  };
}
