/**
 * memory-close-fold — THE LAST CLOSE FOLDS ITS LANE (lar:///ha.ka.ba/kahua/memory/work/close-folds; the plan's "visible now,
 * folded soon", lar:///ha.ka.ba/kahua/memory/work/house-hands-plan). A landed lane whose seats all stand revoked folds its own
 * talk through the existing ladder (`memory-aftermath.ts`): invite -> preview -> decide by class. No new guard rides here: the
 * class names which rows the fold proposes, and the ladder still decides every row.
 *
 * THE CLASSES (the work record's words):
 *   plain             claims, finding-less beats, touch, seat mirrors, stream roots: proposed for ash; the closing spirit's yes carries them.
 *   finding-answered  a `finding:` entry some other writer answered: its own line, with its answer, folds into the work record's
 *                     `#/findings` slot, then the entry joins the ash.
 *   finding-open      a finding nobody answered: it stays.
 *   ruling · hand-back · operator-words   stay (never proposed).
 *   lane-record       the work record and its slots: they stay and receive the fold.
 * A row the ladder still holds for a named human yes gathers into ONE ask record per day (`aftermath-ask/<YYYY-MM-DD>`), one line
 * per row; the fold never refuses such a row by itself.
 *
 * A LEAF, pure over the records a caller hands it: `foldWrites` answers the writes and the report; the trigger module (in the
 * island) and the close's door apply the same writes, so a second run writes nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import type { AftermathCandidate, AftermathPreview } from "./memory-aftermath.js";
import { entryIdOf, isFinding } from "./stream-hearing.js";

const ROOT = "lar:///ha.ka.ba/kahua/memory/";
const STREAM = `${ROOT}stream/`;
/** The one batched ask per day: rows waiting on a named human yes. */
export const ASK = `${ROOT}aftermath-ask/`;
const REQUEST = `${ROOT}aftermath/`;
const LANE_HEAD = `${ROOT}lane-head/`;
const SEAT = `${ROOT}seat/`;
const LANE = /^[a-z0-9][a-z0-9.-]{0,79}$/;

export type FoldClass = "plain" | "finding-answered" | "finding-open" | "ruling" | "hand-back" | "operator-words" | "lane-record";
/** The classes the fold proposes for ash; every other class stays. */
export const ASHES: ReadonlySet<FoldClass> = new Set(["plain", "finding-answered"]);

type Fields = Readonly<Record<string, unknown>>;
export interface FoldWorld {
  get(title: string): Fields | undefined;
  titles(prefix: string): string[];
}
/** One write the fold asks for: the record's whole fields (text among them); `create` lands only where none stands. */
export interface FoldWrite { readonly title: string; readonly fields: Readonly<Record<string, string>>; readonly create?: true }
export interface FoldReport {
  readonly lane: string; readonly landed: boolean; readonly closer: string | null; readonly day: string | null;
  readonly classes: Partial<Record<FoldClass, number>>; readonly findings: number; readonly candidates: number;
  readonly yes: number; readonly asked: number; readonly ask: string | null;
  /** The lane's records' bytes as this read finds them (fields and text, JSON-measured). */
  readonly bytes: number;
}

const text = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) ? v.join(" ") : v == null ? "" : v instanceof Date ? v.toISOString() : String(v));
const bytesOf = (f: Fields | undefined): number => (f === undefined ? 0 : new TextEncoder().encode(JSON.stringify(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, text(v)])))).length);
const esc = (lane: string): string => lane.replace(/\./g, "\\.");

/** The findings slot of a lane's work record. */
export const findingsOf = (lane: string): string => `${ROOT}work/${lane}#/findings`;

/** True where the entry's own words come from the operator: the operator's stream or writer, a quoted operator line, or words beyond the note. */
function operatorWords(f: Fields): boolean {
  const stream = text(f["stream"]).trim(), writer = text(f["writer"]).trim();
  return /^operator(#|$)/.test(stream) || /^operator\b/.test(writer) || /\boperator\b[^"“”]{0,40}["“]/i.test(text(f["note"])) || text(f["text"]).trim() !== "";
}

/**
 * A STREAM ENTRY'S CLASS off its own fields (no world read): a ruling, a hand-back, the operator's words, a finding, else plain.
 * The ladder reads the same law: a stream entry asks the named human unless it reads plain (or a finding already folded).
 */
export function entryClassOf(f: Fields): "plain" | "finding" | "ruling" | "hand-back" | "operator-words" {
  const note = text(f["note"]);
  if (/^\s*rul(?:ing|ed)\b/i.test(note) || /\bruling\b/.test(text(f["tags"]))) return "ruling";
  if (/^\s*hand[- ]?back\b/i.test(note)) return "hand-back";
  if (operatorWords(f)) return "operator-words";
  return isFinding(note) ? "finding" : "plain";
}

/** The ids of findings a findings slot already carries: each line opens `* <id8> ·`. */
export function foldedIds(slot: string): Set<string> {
  return new Set([...slot.matchAll(/^\* ([0-9a-f]{8}) ·/gm)].map((m) => m[1]!));
}

/** True where the lane's head sits inside develop on its own branch (the ancestry gate's fact). */
function landedLane(world: FoldWorld, lane: string): boolean {
  const head = world.get(`${LANE_HEAD}${lane}`);
  return LANE.test(lane) && text(head?.["ancestry"]) === "in-develop" && new RegExp(`^spirit/${esc(lane)}@[a-f0-9]{40,64}$`).test(text(head?.["about"]));
}

/** The lane's last revoked seat: its instance (the closer) and the day its revoke stamp names. Null while any seat stands open. */
function closerOf(world: FoldWorld, lane: string): { closer: string; day: string | null } | null {
  const seats = world.titles(`${SEAT}${lane}/`).filter((t) => /^[a-z0-9]+$/.test(t.slice(`${SEAT}${lane}/`.length)));
  if (seats.length === 0 || seats.some((t) => text(world.get(t)?.["status"]) !== "revoked")) return null;
  const last = seats.sort((a, b) => Number(a.slice(a.lastIndexOf("/") + 1)) - Number(b.slice(b.lastIndexOf("/") + 1)) || (a < b ? -1 : 1)).at(-1)!;
  const stamp = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(text(world.get(last)?.["revoked-at"]));
  return { closer: `${lane}#${last.slice(last.lastIndexOf("/") + 1)}`, day: stamp ? `${stamp[1]}-${stamp[2]}-${stamp[3]}` : null };
}

/** The lane's records the fold classes: its streams (root and entries), its seat mirrors, its touch, its work record. */
function laneTitles(world: FoldWorld, lane: string): string[] {
  const own = new RegExp(`^${esc(STREAM)}${esc(lane)}-[a-z0-9]+(?:-[a-f0-9]{8}-[a-z0-9-]+)?$`);
  const streams = world.titles(`${STREAM}${lane}-`).filter((t) => own.test(t) && text(world.get(t)?.["stream"]).split("#")[0] === lane);
  const under = (n: string): string[] => world.titles(`${ROOT}${n}/${lane}`).filter((t) => t === `${ROOT}${n}/${lane}` || t.startsWith(`${ROOT}${n}/${lane}/`) || t.startsWith(`${ROOT}${n}/${lane}#`));
  return [...new Set([...streams, ...world.titles(`${SEAT}${lane}/`), ...under("touch"), ...under("work")])].sort();
}

interface Classed { readonly title: string; readonly cls: FoldClass; readonly answer?: { title: string; note: string } }

/** Each lane record with its class; an answered finding carries the entry that answers it. */
export function classesOf(world: FoldWorld, lane: string): Classed[] {
  const titles = laneTitles(world, lane);
  const entries = titles.filter((t) => t.startsWith(STREAM) && text(world.get(t)?.["note"]).trim() !== "");
  return titles.map((title): Classed => {
    if (title.startsWith(`${ROOT}work/`)) return { title, cls: "lane-record" };
    const f = world.get(title) ?? {};
    if (!title.startsWith(STREAM) || text(f["note"]).trim() === "") return { title, cls: "plain" };
    const cls = entryClassOf(f);
    if (cls !== "finding") return { title, cls };
    const id = entryIdOf(title);
    const writer = text(f["writer"]).trim() || text(f["stream"]);
    const answer = entries.find((t) => {
      if (t === title) return false;
      const a = world.get(t) ?? {};
      if ((text(a["writer"]).trim() || text(a["stream"])) === writer) return false;
      return text(a["re"]).includes(title) || text(a["note"]).includes(title) || (id !== null && text(a["note"]).includes(id));
    });
    return answer === undefined ? { title, cls: "finding-open" } : { title, cls: "finding-answered", answer: { title: answer, note: text(world.get(answer)?.["note"]).trim() } };
  });
}

/** The lane's bytes: every lane record the fold reads, its request and its invitation. */
export function laneBytes(world: FoldWorld, lane: string): number {
  return [...laneTitles(world, lane), `${REQUEST}${lane}`, `${ROOT}aftermath-invitation/${lane}`].reduce((n, t) => n + bytesOf(world.get(t)), 0);
}

const parsed = (raw: string): AftermathCandidate[] => { try { const v: unknown = JSON.parse(raw); return Array.isArray(v) ? v as AftermathCandidate[] : []; } catch { return []; } };

/**
 * THE FOLD'S WRITES for one lane. Before a preview: the answered findings' lines into the work record's `#/findings`, and the
 * request (`aftermath/<lane>`) carrying every plain and answered-finding row (a standing request keeps its own rows; the fold
 * adds only titles it lacks). With the ladder's preview of that request: one yes per row the ladder holds for a familiar yes,
 * by the closing instance, and one line per row the ladder holds for a named human yes in the day's ask record. A lane not
 * landed, or with a seat still open, writes nothing.
 */
export function foldWrites(world: FoldWorld, lane: string, preview: AftermathPreview | null): { writes: FoldWrite[]; report: FoldReport } {
  const landed = landedLane(world, lane);
  const seat = closerOf(world, lane);
  const empty: FoldReport = { lane, landed, closer: seat?.closer ?? null, day: seat?.day ?? null, classes: {}, findings: 0, candidates: 0, yes: 0, asked: 0, ask: null, bytes: laneBytes(world, lane) };
  if (!landed || seat === null) return { writes: [], report: empty };
  const rows = classesOf(world, lane);
  const classes: Partial<Record<FoldClass, number>> = {};
  for (const r of rows) classes[r.cls] = (classes[r.cls] ?? 0) + 1;
  const writes: FoldWrite[] = [];
  // THE FINDINGS FOLD: one line per answered finding, its own note kept whole, its answer beside it.
  const slotTitle = findingsOf(lane);
  const slot = text(world.get(slotTitle)?.["text"]);
  const held = foldedIds(slot);
  const lines = rows.filter((r) => r.cls === "finding-answered").flatMap((r) => {
    const id = entryIdOf(r.title);
    return id === null || held.has(id) ? [] : [`* ${id} · ${text(world.get(r.title)?.["note"]).trim()} -> ${r.answer!.note}`];
  });
  if (lines.length > 0) writes.push({ title: slotTitle, fields: { "memory-kind": "working", text: `${slot.trimEnd() || "!! Findings"}\n${lines.join("\n")}\n` } });
  // THE REQUEST: plain and answered-finding rows (a finding without an eight-hex id folds no line, so it stays).
  const request = `${REQUEST}${lane}`;
  const standing = world.get(request);
  const prior = parsed(text(standing?.["text"]));
  const wanted: AftermathCandidate[] = rows.filter((r) => ASHES.has(r.cls) && (r.cls !== "finding-answered" || entryIdOf(r.title) !== null)).map((r) => ({ title: r.title, action: "ash", reason: `close fold: ${r.cls}`, sources: r.cls === "finding-answered" ? [r.answer!.title] : [r.title] }));
  const added = wanted.filter((c) => !prior.some((p) => p.title === c.title));
  if (added.length > 0) {
    const fields = Object.fromEntries(Object.entries(standing ?? {}).map(([k, v]) => [k, text(v)]));
    writes.push({ title: request, fields: { ...fields, title: request, lane, "memory-kind": "working", text: JSON.stringify([...prior, ...added]) } });
  }
  // DECIDE BY CLASS: only once the request carries every row and the preview read that very request.
  let yes = 0, asked = 0, ask: string | null = null;
  if (added.length === 0 && preview !== null && preview.request === request) {
    const cls = new Map(rows.map((r) => [r.title, r.cls]));
    const yesTitles = world.titles(`${request}/yes/`);
    const human: string[] = [];
    for (const r of preview.rows) {
      if (r.decision !== "review") continue;
      if (r.reasons.some((x) => x.startsWith("named human yes required"))) { human.push(`* [[${r.title}]] · request/[[${request}]] · digest/${r.digest} · action/${r.action} · class/${cls.get(r.title) ?? "proposed"}`); continue; }
      if (!r.reasons.some((x) => x.startsWith("named familiar yes required"))) continue;
      const title = `${request}/yes/close-${r.digest.slice(0, 16)}`;
      if (yesTitles.some((t) => { const y = world.get(t); return text(y?.["candidate"]) === r.title && text(y?.["candidate-digest"]) === r.digest; })) continue;
      writes.push({ title, create: true, fields: { title, "memory-kind": "working", candidate: r.title, "candidate-digest": r.digest, action: r.action, by: seat.closer, reason: `close fold by class: ${cls.get(r.title) ?? "proposed"}` } });
      yes++;
    }
    // ONE ASK PER DAY: the day's record gathers every row a named human yes holds; a line already standing never doubles.
    if (human.length > 0 && seat.day !== null) {
      ask = `${ASK}${seat.day}`;
      const was = text(world.get(ask)?.["text"]);
      const fresh = human.filter((l) => !was.includes(l));
      asked = human.length;
      if (fresh.length > 0) {
        const head = was.trimEnd() || `!! Aftermath ask · ${seat.day}\nOne named human yes answers each row: \`lares put title=<request>/yes/<name> fields='{"candidate":"<title>","candidate-digest":"<digest>","action":"ash","by":"<face>","reason":"<why>"}'\`. A row left unanswered stays.`;
        const body = `${head}\n${fresh.join("\n")}\n`;
        writes.push({ title: ask, fields: { title: ask, "memory-kind": "working", "ask-day": seat.day, asks: String(body.split("\n").filter((l) => l.startsWith("* [[")).length), text: body } });
      }
    }
  }
  return { writes, report: { ...empty, classes, findings: rows.filter((r) => r.cls === "finding-answered").length, candidates: wanted.length, yes, asked, ask } };
}
