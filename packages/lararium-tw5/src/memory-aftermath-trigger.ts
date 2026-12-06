/**
 * memory-aftermath-trigger: a landed lane invites its Aftermath review once, in the wiki VM (isomorphic: a Map in a test, a TW5
 * wiki behind `modules/memory-aftermath-trigger` in an island). The pass reads two kinds of record and one host fact:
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
import { STAGE_ROOT, stagePathOf, stageView } from "@lararium/mesh/stage-roots";
import { laneLanded } from "./living-lanes.js";
import { parseCandidates } from "./memory-aftermath.js";

const ROOT = STAGE_ROOT;
export const LANE_HEAD = `${ROOT}lane-head/`;
export const INVITATION = `${ROOT}aftermath-invitation/`;
export const SEAT = `${ROOT}seat/`;
const REQUEST = `${ROOT}aftermath/`;

export type TriggerFields = Readonly<Record<string, string>>;
export interface TriggerWiki {
  get(title: string): TriggerFields | undefined;
  put(fields: TriggerFields): void;
  titles(prefix: string): string[];
}
export type TriggerAnswer = "invited" | "standing" | "waiting";


/** The candidate array a hand-back's report carries: a fenced block or the bare `[{ … }]` span, the first that parses whole. */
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
 * THE HAND-BACK PROPOSES, THE REQUEST FOLLOWS: the invited lane's own hand-back (the record its revoked seat mirror names) that
 * carries a valid candidate array writes `aftermath/<lane>`; a request already standing stays, so no later stir rewrites a decision.
 */
function requestFollows(wiki: TriggerWiki, lane: string): void { // `wiki` arrives through `stageView`
  const title = `${REQUEST}${lane}`;
  const stamp = stampOf(wiki, lane);
  if (wiki.get(title) !== undefined) return;
  for (const seat of wiki.titles(`${SEAT}${lane}/`)) {
    const mirror = wiki.get(seat);
    if (mirror?.["status"] !== "revoked") continue;
    const record = (mirror["handback"] ?? "").replace(/@[0-9a-f]{16,64}$/, "");
    const text = record === "" ? null : candidateArrayOf(wiki.get(record)?.["text"] ?? "");
    if (text !== null) { wiki.put({ title, lane, "memory-kind": "working", ...stamp, text }); return; }
  }
}

/** One lane's stir: invited where it newly invites, standing where its head already holds an invitation, else waiting. */
export function triggerLane(plain: TriggerWiki, lane: string): TriggerAnswer {
  const wiki = stageView(plain);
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
    request: `${REQUEST}${lane}`,
    text: `!! Aftermath owed\n* Lane ${lane} landed at ${about}.\n* Read its own residue and touched graph; shared touches grant no burn scope.\n* Keep lifts sourced and pending until the decision ladder grants one accountable yes.\n`,
  });
  requestFollows(wiki, lane);
  return "invited";
}

/** One pass over every lane the host gate has named a head for. Idempotent: a settled house writes nothing. */
export function triggerPass(plain: TriggerWiki): Record<string, TriggerAnswer> {
  const wiki = stageView(plain);
  const out: Record<string, TriggerAnswer> = {};
  for (const title of wiki.titles(LANE_HEAD)) {
    const lane = (stagePathOf(title) ?? "").slice("lane-head/".length);
    out[lane] = triggerLane(wiki, lane);
  }
  return out;
}
