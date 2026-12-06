/**
 * residue-math — ONLY GEMS OUTLIVE THE CREST, MEASURED (lar:///ha.ka.ba/kahua/memory/work/residue-gauge), the arithmetic once.
 *
 * A lane's residue reads as the share of its writing that still stands after Aftermath. Two records carry it, both in the herm's
 * working layer:
 *
 *   TALLY  `<ROOT>/tally/<lane>`        written-bytes and writes, grown by every write a seated stream makes (msg, put, ah)
 *   RECORD `<ROOT>/<lane>/<crest>`      each burn's reading, or a final hum's where nothing burned: written, standing, ratio,
 *                                       the gems it lifted, what the burn took, and the wiki's net delta and churn
 *
 * A LEAF, pure over the facts a caller hands it. The wiki VM reads it through `lares.residue` (filters/residue); the CLI gauge
 * imports the same module and keeps only the host door (the child process, the write). The operator's own hand holds no seat,
 * so it stamps no lane and enters no tally; a tally's own writes never tally.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */

export const RESIDUE_ROOT = "lar:///ha.ka.ba/herm/residue";
export const RESIDUE_RECIPE = "herm";

export const tallyTitleOf = (lane: string): string => `${RESIDUE_ROOT}/tally/${lane}`;
export const recordTitleOf = (lane: string, crest: string): string => `${RESIDUE_ROOT}/${lane}/${crest}`;

/** UTF-8 byte length without a host Buffer, so the wiki VM and the CLI count alike. */
export function utf8Bytes(s: string): number {
  let n = 0;
  for (const ch of s) { const c = ch.codePointAt(0)!; n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
  return n;
}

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
    n += utf8Bytes(typeof v === "string" ? v : JSON.stringify(v));
  }
  return n + utf8Bytes(String(params["title"] ?? ""));
}

/** A write to the gauge's own records never tallies, so the gauge cannot feed on itself. */
export const isGaugeTitle = (title: unknown): boolean => typeof title === "string" && title.startsWith(`${RESIDUE_ROOT}/`);

/** A seated or summoned write's tally, or null where the call writes nothing, stamps no lane, or writes the gauge itself. */
export function tallyOfCall(verbIsWrite: boolean, lane: string | null, params: Readonly<Record<string, unknown>>): Tally | null {
  if (!verbIsWrite || lane === null || lane === "" || isGaugeTitle(params["title"])) return null;
  return { lane, bytes: bytesWritten(params) };
}

/** The seat as the tally reads it: a seated stamp names its `work` lane, a seatless one names `nobody`. */
export type SeatLike = { readonly work: string } | { readonly nobody: string };

/** A spirit `ah` put, by the seat the process holds; every other spirit door call, and the operator's hand, tally none. */
export function ahTallyOf(label: string, verb: string, verbArgs: Readonly<Record<string, unknown>>, seat: SeatLike | null): Tally | null {
  if (label !== "ah" || verb !== "tiddler-put" || seat === null || "nobody" in seat) return null;
  return tallyOfCall(true, seat.work, verbArgs);
}

type Fields = Readonly<Record<string, string>>;

/** The tally after one more write. */
export function tallyOf(prev: Fields | null | undefined, lane: string, bytes: number): Record<string, string> {
  const was = Number(prev?.["written-bytes"] ?? 0) || 0;
  const writes = Number(prev?.["writes"] ?? 0) || 0;
  return { lane, "written-bytes": String(was + bytes), writes: String(writes + 1) };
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

/** A record's reading from its stored fields: the ratio live from its bytes, never a stale `ratio` field. `unknown` written reads none. */
export function ratioOfRecord(f: Readonly<Record<string, unknown>>): string {
  const written = Number(f["written-bytes"]);
  return Number.isFinite(written) ? ratioOf(Number(f["standing-bytes"]) || 0, written) : "";
}

/** A record's wiki delta from its stored bytes at om and after, or null where the record names none. */
export function deltaOfRecord(f: Readonly<Record<string, unknown>>): ReturnType<typeof wikiDelta> | null {
  const at = f["wiki-bytes-at-om"], after = f["wiki-bytes-after"];
  if (at === undefined || at === "" || after === undefined || after === "") return null;
  const a = Number(at), b = Number(after);
  return Number.isFinite(a) && Number.isFinite(b) ? wikiDelta(a, b) : null;
}

/** A crest's key reads as a git sha (a hum's own stamp reads as a timestamp), so the sha-keyed rows stay apart from the hum rows they claim. */
export const isCrestSha = (crest: string): boolean => /^[0-9a-f]{40,64}$/.test(crest);

/**
 * ONE LANE'S SHARE AT ONE CREST (work/residue-gauge, goalpost 1): the bytes the lane wrote since its last crest (the open tally plus
 * each unclaimed hum row's written bytes) and the bytes of them still standing after the burn (those hum rows' standing plus the
 * touched rows that still read now). The hum rows it consumed come back as `claims`, so the next crest counts none of them twice.
 * The record keys by the crest sha (`<ROOT>/<lane>/<sha>`) and carries `at`, the stamp the view orders by.
 */
export function crestGaugeOf(a: { lane: string; sha: string; at: string; tally: number | null; rows: ReadonlyArray<{ title: string; fields: Readonly<Record<string, string>> }>; standingNow: number }): { title: string; fields: Record<string, string>; claims: string[] } | null {
  const mine = a.rows.filter((r) => r.fields["lane"] === a.lane && !isCrestSha(r.fields["crest"] ?? "") && r.fields["claimed-by"] === undefined && Number.isFinite(Number(r.fields["written-bytes"])));
  if (a.tally === null && mine.length === 0) return null;
  const written = (a.tally ?? 0) + mine.reduce((n, r) => n + Number(r.fields["written-bytes"]), 0);
  const standing = a.standingNow + mine.reduce((n, r) => n + (Number(r.fields["standing-bytes"]) || 0), 0);
  return { title: recordTitleOf(a.lane, a.sha), fields: { ...residueRecordFields({ lane: a.lane, crest: a.sha, written, standing, gems: [] }), at: a.at }, claims: mine.map((r) => r.title) };
}
