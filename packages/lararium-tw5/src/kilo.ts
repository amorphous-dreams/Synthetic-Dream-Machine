/**
 * kilo (proposals): THE WATCHER READS SEAT MIRRORS AND SPIRIT STREAMS AND PROPOSES, beside its placement duty (`kilo-place.ts`). One
 * pass reads the records a house holds and writes proposals under `lar:///ha.ka.ba/herm/proposal/<kind>/<key>`, each opened on
 * the story river; no pass acts. A mind answers a proposal by moving its `status` off `proposed`, and a pass leaves an answered
 * proposal alone. A proposal whose cause left the house withdraws, so the herm's store returns near its baseline.
 *
 * Records read: seat/<lane>/<n> (the seat mirror; `status=revoked` names a closed reach), lane-head/<lane> (the host gate's fact
 * of a pushed head), the held-out map (the next Spirits in order), the dial entries. A leaf over any wiki that gets, puts, removes
 * and opens a title on the river: a Map in a test, a TW5 wiki behind `modules/kilo` in an island.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { parseTitleList } from "@lararium/mesh/field-form";
import { gaugeTitle } from "./flowstate-gauges.js";
import { dialsOf, settleDials } from "./flowstate-dials.js";

const ROOT = STAGE_ROOT;
export const SEAT = `${ROOT}seat/`;
export const LANE_HEAD = `${ROOT}lane-head/`;
export const HELD_OUT_MAP = `${ROOT}state/held-out-map`;
export const PROPOSAL = "lar:///ha.ka.ba/herm/proposal/";
export const STREAM = `${ROOT}stream/`;
/** One replaceable record per road, landed by the wave shore (`wave-shore.ts`). */
export const WAVE = "$:/state/lares/wave/";

export type Fields = Readonly<Record<string, string>>;

/** A coalesce road folds marks by design; an accumulate road that drops or holds items stands out of band. */
export function waveOutOfBand(f: Fields | undefined): boolean {
  return f?.["family"] === "accumulate" && (Number(f["drops"]) > 0 || Number(f["reserve"]) > 0);
}
export interface KiloWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  /** Every title under `prefix`; `shadows` reads a plugin's shadow records too. */
  titles(prefix: string, shadows?: boolean): string[];
  /** Open a title on the story river (idempotent: an open title stays where it stands). */
  open(title: string): void;
}

/** One proposal the pass wants standing. */
interface Want { readonly title: string; readonly fields: Record<string, string> }

const laneOf = (title: string): string => title.slice(SEAT.length).split("/")[0]!;

/** Lanes with an open seat, and lanes with any seat mirror at all. */
function seatsOf(wiki: KiloWiki): { seated: string[]; seen: Set<string>; revoked: Set<string> } {
  const seated = new Set<string>(), seen = new Set<string>(), revoked = new Set<string>();
  for (const title of wiki.titles(SEAT)) {
    const lane = laneOf(title);
    seen.add(lane);
    if (wiki.get(title)?.["status"] === "revoked") revoked.add(lane); else seated.add(lane);
  }
  return { seated: [...seated].sort(), seen, revoked };
}

/** The slugs of the map's nearby entries, in order: each `# [[...work/<slug>]]` entry under the `Held off, nearby` heading. */
export function nearbyEntries(map: string): string[] {
  const out: string[] = [];
  let inside = false;
  for (const line of map.split("\n")) {
    if (/^!!\s/.test(line)) { inside = /^!!\s+Held off, nearby/.test(line); continue; }
    const m = inside ? /^#\s+\[\[[^\]]*\/(?:work|forge)\/([a-z0-9][a-z0-9.-]*)\]\]/.exec(line) : null;
    if (m) out.push(m[1]!);
  }
  return out;
}

const landedLane = (wiki: KiloWiki, lane: string): boolean => wiki.get(`${LANE_HEAD}${lane}`)?.["ancestry"] === "in-develop";

/** MOVE 1: a circle with fewer seated Spirits than the reach dial proposes the next map entry no seat or landing holds. */
function circleWants(wiki: KiloWiki, seated: string[], seen: Set<string>): Want[] {
  const reach = settleDials(dialsOf({ get: (t) => wiki.get(t) }), {}).reach;
  if (seated.length >= reach) return [];
  const next = nearbyEntries(wiki.get(HELD_OUT_MAP)?.["text"] ?? "").find((slug) => !seen.has(slug) && !landedLane(wiki, slug));
  if (next === undefined) return [];
  return [{
    title: `${PROPOSAL}summon/${next}`,
    fields: { kind: "summon", spirit: next, reason: `${seated.length} of ${reach} slots seated; ${next} stands next on the held-out map`, text: `Summon ${next}: the circle holds ${seated.length} of ${reach} Spirits.` },
  }];
}

/** MOVE 2: a lane whose every seat stands closed and whose branch names no pushed head reads as a stall; the herm proposes a re-summon. */
function stallWants(wiki: KiloWiki, seated: string[], revoked: Set<string>): Want[] {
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

/** MOVE 3: a beat marked `question` that no entry names in its `caused-by` proposes an answer read from its Spirit's own record. */
function questionWants(wiki: KiloWiki): Want[] {
  const entries = wiki.titles(STREAM).map((title) => ({ title, f: wiki.get(title) })).filter((e): e is { title: string; f: Fields } => e.f !== undefined);
  const answered = new Set(entries.flatMap((e) => parseTitleList(e.f["caused-by"] ?? "")));
  return entries.filter((e) => e.f["mode"] === "question" && !answered.has(e.title)).map(({ title, f }) => {
    const spirit = (f["stream"] ?? "").trim();
    const record = [`${ROOT}forge/${spirit}`, `${SHRINE}${spirit}`].find((r) => wiki.get(r) !== undefined) ?? `${ROOT}forge/${spirit}`;
    const lines = answerLines(f["note"] ?? "", wiki.get(record)?.["text"] ?? "");
    return {
      title: `${PROPOSAL}answer/${title.slice(STREAM.length)}`,
      fields: { kind: "answer", spirit, about: title, record, reason: `${spirit} asked: ${f["note"] ?? ""}`, text: lines.length > 0 ? lines.join("\n") : `No line of the record answers this; the familiar reads ${record}.` },
    };
  });
}

/** MOVE 5: a wave out of band proposes a look at its road. */
function waveWants(wiki: KiloWiki): Want[] {
  return wiki.titles(WAVE).filter((title) => waveOutOfBand(wiki.get(title))).map((title) => {
    const road = title.slice(WAVE.length);
    // The words carry no count: a count that moves would rewrite the proposal at every wave.
    return { title: `${PROPOSAL}wave/${road}`, fields: { kind: "wave", road, about: title, reason: `${road} drops or holds items`, text: `Read the wave of ${road}: an accumulate road drops or holds items.` } };
  });
}

/**
 * MOVE 4: one gauge entry per Spirit per cycle (beats, commits, closes) beside the ledger's own fields. A cycle reads as the closes
 * the house holds (kairos: no clock), so a pass that moves nothing writes nothing. The entry's other fields (burn, pace) stay.
 */
function gaugeEntries(wiki: KiloWiki): void {
  const beats = new Map<string, number>(), closes = new Map<string, number>(), commits = new Map<string, number>();
  for (const title of wiki.titles(STREAM)) {
    const f = wiki.get(title);
    const stream = (f?.["stream"] ?? "").trim();
    if (stream !== "" && (f?.["note"] ?? "").trim() !== "") beats.set(stream, (beats.get(stream) ?? 0) + 1);
  }
  for (const title of wiki.titles(SEAT)) {
    const lane = laneOf(title);
    closes.set(lane, (closes.get(lane) ?? 0) + (wiki.get(title)?.["status"] === "revoked" ? 1 : 0));
  }
  for (const title of wiki.titles(LANE_HEAD)) {
    const n = Number(wiki.get(title)?.["commits"]);
    commits.set(title.slice(LANE_HEAD.length), Number.isInteger(n) && n > 0 ? n : 1);
  }
  const cycle = [...closes.values()].reduce((a, b) => a + b, 0);
  for (const pet of new Set([...beats.keys(), ...closes.keys(), ...commits.keys()])) {
    const entry = { arm: pet, beats: String(beats.get(pet) ?? 0), commits: String(commits.get(pet) ?? 0), closes: String(closes.get(pet) ?? 0), cycle: String(cycle) };
    const title = gaugeTitle(pet), was = wiki.get(title);
    if (was && Object.entries(entry).every(([k, v]) => was[k] === v)) continue;
    wiki.put({ ...(was ?? {}), ...entry, title });
  }
}

/** One pass: the proposals the house's records call for stand, the ones whose cause left withdraw. Idempotent. */
export function proposePass(wiki: KiloWiki): string[] {
  const { seated, seen, revoked } = seatsOf(wiki);
  const wants: Want[] = [...circleWants(wiki, seated, seen), ...stallWants(wiki, seated, revoked), ...questionWants(wiki), ...waveWants(wiki)];
  gaugeEntries(wiki);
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
