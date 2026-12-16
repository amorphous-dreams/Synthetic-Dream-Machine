/**
 * memory-aftermath-trigger: a landed lane invites its Aftermath review once, in the wiki VM (isomorphic: a Map in a test, a TW5
 * wiki behind `modules/kilo` in an island, where it runs as kilo's `aftermath` pass: it wakes where the wiki's kilo pointer names
 * `aftermath`, over the lanes a change moved; a hand moving `$:/state/lares/aftermath/trigger` asks one whole walk). The pass reads
 * two kinds of record and one host fact:
 *
 *   lane-head/<lane>   the HOST GATE's fact (`tools/lane-ancestry.mjs`, git ancestry alone): `about` = `spirit/<lane>@<sha>`,
 *                      `ancestry` = `in-develop` where that head sits inside develop. The VM reads no git.
 *   seat/<lane>/<n>    the seat mirror; `status=revoked` names the done marker (the instance handed back).
 *
 * Both standing for a lane, the pass puts `aftermath-invitation/<lane>` with the fields the wave's own invitation carries and the
 * notice `owed`. One invitation stands per lane head: the same `about` answers `standing` and writes nothing, so a second stir,
 * a peer island or the wave's own invitation never doubles it. The invitation proves no landing: the ladder reads its own proof from
 * `lane-head/<lane>` (the gate's fact) before any disposal, so this pass invites a review and grants nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { laneLanded } from "./living-lanes.js";
import { parseCandidates } from "./memory-aftermath.js";

const ROOT = STAGE_ROOT;
export const LANE_HEAD = `${ROOT}lane-head/`;
export const INVITATION = `${ROOT}aftermath-invitation/`;
export const SEAT = `${ROOT}seat/`;
const REQUEST = `${ROOT}aftermath/`;
/** Who sends the invitation's msg: kilo's aftermath pass (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes). */
export const AFTERMATH = "lar:///ha.ka.ba/lararium/kilo/aftermath";
/** The counter a hand moves to ask one whole walk. */
export const TRIGGER_STATE = "$:/state/lares/aftermath/trigger";
/** The pass's name in a kilo pointer's `passes`. */
export const AFTERMATH_PASS = "aftermath";

export type TriggerFields = Readonly<Record<string, string>>;
export interface TriggerWiki {
  get(title: string): TriggerFields | undefined;
  put(fields: TriggerFields): void;
  titles(prefix: string): string[];
}
export type TriggerAnswer = "invited" | "standing" | "waiting";


/** The candidate array a return's report carries: a fenced block or the bare `[{ … }]` span, the first that parses whole. */
export function candidateArrayOf(report: string): string | null {
  const spans = [...report.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1]!);
  const open = report.indexOf("[{"), close = report.lastIndexOf("}]");
  if (open >= 0 && close > open) spans.push(report.slice(open, close + 2));
  spans.push(report);
  for (const span of spans) {
    try { return JSON.stringify(parseCandidates(span.trim())); } catch { /* the next span reads */ }
  }
  return null;
}

/** The `created` stamp a request and its invitation carry: the landing's own recorded stamp (the host gate writes it on `lane-head`), so the burn names its day from the record and no writer reads a clock. */
function stampOf(wiki: TriggerWiki, lane: string): Record<string, string> {
  const created = wiki.get(`${LANE_HEAD}${lane}`)?.["created"];
  return created ? { created } : {};
}

/**
 * THE RETURN PROPOSES, THE REQUEST FOLLOWS: the invited lane's own return (the record its revoked seat mirror names) that
 * carries a valid candidate array writes `aftermath/<lane>`; a request already standing stays, so no later stir rewrites a decision.
 */
function requestFollows(wiki: TriggerWiki, lane: string): void {
  const title = `${REQUEST}${lane}`;
  const stamp = stampOf(wiki, lane);
  if (wiki.get(title) !== undefined) return;
  for (const seat of wiki.titles(`${SEAT}${lane}/`)) {
    const mirror = wiki.get(seat);
    if (mirror?.["status"] !== "revoked") continue;
    const record = (mirror["returned"] ?? "").replace(/@[0-9a-f]{16,64}$/, "");
    const text = record === "" ? null : candidateArrayOf(wiki.get(record)?.["text"] ?? "");
    if (text !== null) { wiki.put({ title, lane, "memory-kind": "working", ...stamp, text }); return; }
  }
}

/** One lane's stir: invited where it newly invites, standing where its head already holds an invitation, else waiting. */
export function triggerLane(wiki: TriggerWiki, lane: string): TriggerAnswer {
  const head = wiki.get(`${LANE_HEAD}${lane}`);
  const about = head?.["about"] ?? "";
  const landed = laneLanded(head, lane);
  const done = wiki.titles(`${SEAT}${lane}/`).some((t) => wiki.get(t)?.["status"] === "revoked");
  if (!landed || !done) return "waiting";
  const title = `${INVITATION}${lane}`;
  const current = wiki.get(title);
  if (current?.["about"] === about) { requestFollows(wiki, lane); return "standing"; }
  wiki.put({
    ...(current ?? {}), title, "memory-kind": "working", "aftermath-lane": lane, "aftermath-status": "landed", "aftermath-notice": "owed", about, ...stampOf(wiki, lane),
    // The one msg shape (lar:///ha.ka.ba/memory/rulings/one-msg-shape): the landed head fired it, the invitation's reader runs aftermath.
    "msg-to": title, "msg-from": AFTERMATH, "caused-by": about, listenable: "lane-landed", subscribable: "aftermath",
    request: `${REQUEST}${lane}`,
    text: `!! Aftermath owed\n* Lane ${lane} landed at ${about}.\n* Read its own residue; a record another lane wrote grants no burn scope.\n* Keep lifts sourced and pending until the decision ladder grants one accountable yes.\n`,
  });
  requestFollows(wiki, lane);
  return "invited";
}

/** The lane a changed title moves: a lane-head fact or a seat mirror names its own; any other title moves none. */
export function laneOfChange(title: string): string | null {
  if (title.startsWith(LANE_HEAD)) return title.slice(LANE_HEAD.length) || null;
  if (title.startsWith(SEAT)) return title.slice(SEAT.length).split("/")[0] || null;
  return null;
}

/**
 * One pass: over the changed lanes alone where the caller names them (kilo hears the changed titles, never the whole walk), else
 * over every lane the host gate has named a head for. A lane with no head fact waits unwritten. Idempotent: a settled house writes nothing.
 */
export function triggerPass(wiki: TriggerWiki, lanes?: Iterable<string>): Record<string, TriggerAnswer> {
  const out: Record<string, TriggerAnswer> = {};
  const walk = lanes === undefined ? wiki.titles(LANE_HEAD).map((t) => t.slice(LANE_HEAD.length)) : [...new Set(lanes)].sort().filter((l) => wiki.get(`${LANE_HEAD}${l}`) !== undefined);
  for (const lane of walk) out[lane] = triggerLane(wiki, lane);
  return out;
}
