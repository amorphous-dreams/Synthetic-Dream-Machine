/**
 * herm-eyes: THE HERM WATCHES SEAT MIRRORS AND SPIRIT STREAMS AND PROPOSES (lar:///ha.ka.ba/kahua/memory/work/herm-eyes). One
 * pass reads the records a house holds and writes proposals under `lar:///ha.ka.ba/herm/proposal/<kind>/<key>`, each opened on
 * the story river; no pass acts. A mind answers a proposal by moving its `status` off `proposed`, and a pass leaves an answered
 * proposal alone. A proposal whose cause left the house withdraws, so the herm's store returns near its baseline.
 *
 * Records read: seat/<lane>/<n> (the seat mirror; `status=revoked` names a closed reach), lane-head/<lane> (the host gate's fact
 * of a pushed head), the held-out map (the next Spirits in order), the dial rows. A leaf over any wiki that gets, puts, removes
 * and opens a title on the river: a Map in a test, a TW5 wiki behind `modules/herm-eyes` in an island.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { entityOf } from "./stream-entries.js";
import { dialsOf, settleDials } from "./flowstate-dials.js";

const ROOT = "lar:///ha.ka.ba/kahua/memory/";
export const SEAT = `${ROOT}seat/`;
export const LANE_HEAD = `${ROOT}lane-head/`;
export const HELD_OUT_MAP = `${ROOT}state/held-out-map`;
export const PROPOSAL = "lar:///ha.ka.ba/herm/proposal/";
export const STREAM = `${ROOT}stream/`;

export type Fields = Readonly<Record<string, string>>;
export interface HermWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
  /** Open a title on the story river (idempotent: an open title stays where it stands). */
  open(title: string): void;
}

/** One proposal the pass wants standing. */
interface Want { readonly title: string; readonly fields: Record<string, string> }

const laneOf = (title: string): string => title.slice(SEAT.length).split("/")[0]!;

/** Lanes with an open seat, and lanes with any seat mirror at all. */
function seatsOf(wiki: HermWiki): { seated: string[]; seen: Set<string>; revoked: Set<string> } {
  const seated = new Set<string>(), seen = new Set<string>(), revoked = new Set<string>();
  for (const title of wiki.titles(SEAT)) {
    const lane = laneOf(title);
    seen.add(lane);
    if (wiki.get(title)?.["status"] === "revoked") revoked.add(lane); else seated.add(lane);
  }
  return { seated: [...seated].sort(), seen, revoked };
}

/** The slugs of the map's nearby rows, in order: each `# [[...work/<slug>]]` row under the `Held off, nearby` heading. */
export function nearbyRows(map: string): string[] {
  const out: string[] = [];
  let inside = false;
  for (const line of map.split("\n")) {
    if (/^!!\s/.test(line)) { inside = /^!!\s+Held off, nearby/.test(line); continue; }
    const m = inside ? /^#\s+\[\[[^\]]*\/work\/([a-z0-9][a-z0-9.-]*)\]\]/.exec(line) : null;
    if (m) out.push(m[1]!);
  }
  return out;
}

const landedLane = (wiki: HermWiki, lane: string): boolean => wiki.get(`${LANE_HEAD}${lane}`)?.["ancestry"] === "in-develop";

/** MOVE 1: a circle with fewer seated Spirits than the reach dial proposes the next map row no seat or landing holds. */
function circleWants(wiki: HermWiki, seated: string[], seen: Set<string>): Want[] {
  const reach = settleDials(dialsOf({ get: (t) => wiki.get(t) }), {}).reach;
  if (seated.length >= reach) return [];
  const next = nearbyRows(wiki.get(HELD_OUT_MAP)?.["text"] ?? "").find((slug) => !seen.has(slug) && !landedLane(wiki, slug));
  if (next === undefined) return [];
  return [{
    title: `${PROPOSAL}summon/${next}`,
    fields: { kind: "summon", spirit: next, reason: `${seated.length} of ${reach} slots seated; ${next} stands next on the held-out map`, text: `Summon ${next}: the circle holds ${seated.length} of ${reach} Spirits.` },
  }];
}

/** MOVE 2: a lane whose every seat stands closed and whose branch names no pushed head reads as a stall; the herm proposes a re-summon. */
function stallWants(wiki: HermWiki, seated: string[], revoked: Set<string>): Want[] {
  const open = new Set(seated);
  return [...revoked].filter((lane) => !open.has(lane) && wiki.get(`${LANE_HEAD}${lane}`) === undefined).map((lane) => ({
    title: `${PROPOSAL}resummon/${lane}`,
    fields: { kind: "resummon", spirit: lane, reason: `${lane} closed its reach and pushed no commit`, text: `Re-summon ${lane} with the fresh start: its reach closed and no head of spirit/${lane} stands pushed.` },
  }));
}

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";
const WORDS = (s: string): Set<string> => new Set((s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []));

/** The lines of a Spirit's record that share the most words with a question (ties in record order), at most three; none sharing reads empty. */
export function answerLines(question: string, record: string): string[] {
  const asked = WORDS(question);
  const scored = record.split("\n").map((line, i) => ({ line: line.trim(), i })).filter(({ line }) => line !== "" && !/^(!|<<|```|[a-z-]+\s*=)/.test(line))
    .map(({ line, i }) => ({ line, i, hits: [...WORDS(line)].filter((w) => asked.has(w)).length })).filter((r) => r.hits > 0);
  return scored.sort((a, b) => b.hits - a.hits || a.i - b.i).slice(0, 3).sort((a, b) => a.i - b.i).map((r) => r.line);
}

/** MOVE 3: a beat marked `question` that no entry names in its `re` proposes an answer read from its Spirit's own record. */
function questionWants(wiki: HermWiki): Want[] {
  const entries = wiki.titles(STREAM).map((title) => ({ title, f: wiki.get(title) })).filter((e): e is { title: string; f: Fields } => e.f !== undefined);
  const answered = new Set(entries.flatMap((e) => parseTitleList(e.f["re"] ?? "")));
  return entries.filter((e) => e.f["mode"] === "question" && !answered.has(e.title)).map(({ title, f }) => {
    const spirit = entityOf((f["stream"] ?? "").trim());
    const record = [`${ROOT}work/${spirit}`, `${SHRINE}${spirit}`].find((r) => wiki.get(r) !== undefined) ?? `${ROOT}work/${spirit}`;
    const lines = answerLines(f["note"] ?? "", wiki.get(record)?.["text"] ?? "");
    return {
      title: `${PROPOSAL}answer/${title.slice(STREAM.length)}`,
      fields: { kind: "answer", spirit, about: title, record, reason: `${spirit} asked: ${f["note"] ?? ""}`, text: lines.length > 0 ? lines.join("\n") : `No line of the record answers this; the familiar reads ${record}.` },
    };
  });
}

/** One pass: the proposals the house's records call for stand, the ones whose cause left withdraw. Idempotent. */
export function hermPass(wiki: HermWiki): string[] {
  const { seated, seen, revoked } = seatsOf(wiki);
  const wants: Want[] = [...circleWants(wiki, seated, seen), ...stallWants(wiki, seated, revoked), ...questionWants(wiki)];
  const standing = new Set<string>();
  for (const want of wants) {
    standing.add(want.title);
    const was = wiki.get(want.title);
    if (was && was["status"] !== "proposed") continue;
    if (!was || Object.entries(want.fields).some(([k, v]) => was[k] !== v)) wiki.put({ ...want.fields, title: want.title, status: "proposed" });
    wiki.open(want.title);
  }
  for (const title of wiki.titles(PROPOSAL)) if (!standing.has(title) && wiki.get(title)?.["status"] === "proposed") wiki.remove(title);
  return [...standing];
}
