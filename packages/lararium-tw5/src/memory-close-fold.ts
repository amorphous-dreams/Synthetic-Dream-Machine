/**
 * memory-close-fold — HUM FOLDS THE LANE (lar:///ha.ka.ba/kahua/memory/work/close-folds, yin-cut 2026-12-03: the close only
 * closes; the fold rides a bare `lares spirit hum <pet>`, the stream's closing slot). The lane's traces (its
 * streams, touch, seat mirrors, invitation, aftermath request) fold by class; hum marks what folds `ash-ready`, and o-takiage
 * stays the burn. Nothing here deletes.
 *
 * THE CLASSES (the work record's words):
 *   plain             claims, finding-less beats, touch, seat mirrors, stream roots, invitations, requests: one line per stream
 *                     (and one for the other traces) lands in the shrine's slot, and each row takes `ash-ready`.
 *   finding-answered  a `finding:` entry another writer answered: its own line, with its answer, lands in the lane's
 *                     `finding/<lane>#/findings`, then the entry takes `ash-ready`.
 *   finding-open      a finding nobody answered: it stays.
 *   ruling · hand-back · operator-words   stay.
 *   lane-record       the work record and its slots: they stay through the live fold; the lane's final fold (`final: true`) marks
 *                     them once its findings lifted to `finding/<lane>`, so the whole lane sheds its bookkeeping.
 * A row that reads plain yet carries a protection mark (`memory-protection=human`, a protected kind in its tags or class) waits
 * on the face's named human: it joins ONE ask record per day (`aftermath-ask/<YYYY-MM-DD>`), one line per row, never refused alone.
 *
 * A LEAF, pure over the records a caller hands it; the hum door applies what `laneFold` answers, so a second hum folds nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { laneLanded } from "./living-lanes.js";
import { ASH_READY } from "./stream-entries.js";
import { entryIdOf, isFinding } from "./stream-hearing.js";

const ROOT = STAGE_ROOT;
const STREAM = `${ROOT}stream/`;
/** The one batched ask per day: rows waiting on a named human yes. */
export const ASK = `${ROOT}aftermath-ask/`;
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

const text = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) ? v.join(" ") : v == null ? "" : v instanceof Date ? v.toISOString() : String(v));
const bytesOf = (f: Fields | undefined): number => (f === undefined ? 0 : new TextEncoder().encode(JSON.stringify(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, text(v)])))).length);
const esc = (lane: string): string => lane.replace(/\./g, "\\.");

/** The lane's findings slot, apart from its work record, so the work record burns whole once its words lift. */
export const findingsOf = (lane: string): string => `${ROOT}finding/${lane}#/findings`;
/** The slot the work record once held its findings in; the final hum carries what stands there to `findingsOf`, so the work record burns whole into the git pin. */
export const workFindingsOf = (lane: string): string => `${ROOT}forge/${lane}#/findings`;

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

/**
 * ONE LAW FOR A LANE'S TRACE, read off the title and the record's own `stream` field: its streams (root and entries, the stream
 * field naming the lane, so a neighbour whose name shares a prefix stays out), its seat mirrors, its touch, its work record, its
 * aftermath request and invitation. The fold classes these; o-takiage's lane scope holds the same set (`otakiage-scope.ts`).
 */
export function isLaneTrace(title: string, f: Fields | undefined, lane: string): boolean {
  if (!LANE.test(lane)) return false;
  if (title === `${STREAM}${lane}` || title.startsWith(`${STREAM}${lane}-`)) {
    // The Spirit's one stream (`stream/<lane>`, its entries `-<h8>-<slug>`). BURN-ONLY READER: the pre-cut `stream/<lane>-<n>` roots
    // carrying `<lane>#<n>` in their stream field read here alone so the fold burns that old crud; it leaves with the old data at the re-pour.
    const own = new RegExp(`^${esc(STREAM)}${esc(lane)}(?:-[a-f0-9]{8}-[a-z0-9-]+)?$`);
    const old = new RegExp(`^${esc(STREAM)}${esc(lane)}-[a-z0-9]+(?:-[a-f0-9]{8}-[a-z0-9-]+)?$`);
    const stream = text(f?.["stream"]);
    return (own.test(title) && stream === lane) || (old.test(title) && new RegExp(`^${esc(lane)}#[a-z0-9]+$`).test(stream));
  }
  const under = (n: string): boolean => title === `${ROOT}${n}/${lane}` || title.startsWith(`${ROOT}${n}/${lane}/`) || title.startsWith(`${ROOT}${n}/${lane}#`);
  return title.startsWith(`${SEAT}${lane}/`) || under("touch") || under("forge") || under("aftermath") || under("lane-head") || title === `${ROOT}aftermath-invitation/${lane}`;
}

/** The lane's records the fold classes: its streams (root and entries), its seat mirrors, its touch, its work record. */
function laneTitles(world: FoldWorld, lane: string): string[] {
  const near = [STREAM, SEAT, `${ROOT}touch/`, `${ROOT}forge/`, `${ROOT}aftermath/`, `${ROOT}aftermath-invitation/`, `${ROOT}lane-head/`].flatMap((p) => world.titles(`${p}${lane}`));
  return [...new Set(near)].filter((t) => world.get(t) !== undefined && isLaneTrace(t, world.get(t), lane)).sort();
}

interface Classed { readonly title: string; readonly cls: FoldClass; readonly answer?: { title: string; note: string } }

/** Each lane record with its class; an answered finding carries the entry that answers it. */
export function classesOf(world: FoldWorld, lane: string): Classed[] {
  const titles = laneTitles(world, lane);
  const entries = titles.filter((t) => t.startsWith(STREAM) && text(world.get(t)?.["note"]).trim() !== "");
  return titles.map((title): Classed => {
    if (title.startsWith(`${ROOT}forge/`)) return { title, cls: "lane-record" };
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

/** The lane's bytes: every lane record the fold reads (fields and text, JSON-measured). */
export function laneBytes(world: FoldWorld, lane: string): number {
  return laneTitles(world, lane).reduce((n, t) => n + bytesOf(world.get(t)), 0);
}

/** The kinds a protection mark names (the ladder's own list, `memory-aftermath.ts` protectedRecord). */
const PROTECTED = new Set(["ruling", "rulings", "story", "stories", "hand-back", "handback", "player", "referee"]);
const marked = (f: Fields): boolean => text(f["memory-protection"]) === "human" ||
  [...text(f["tags"]).split(/\s+/), text(f["memory-class"]), text(f["memory-kind"])].some((m) => PROTECTED.has(m) || PROTECTED.has(m.split("/").pop()!));
const tagged = (f: Fields | undefined): boolean => text(f?.["tags"]).split(/\s+/).includes(ASH_READY);

/** The ladder a fold's lines speak at: the scale of the utterance, never of the read. */
export const SPAN_RANKS = ["pulse", "beat", "measure", "arc", "theme"] as const;
export type Span = (typeof SPAN_RANKS)[number];
/** The longest a note reads at beat; pulse drops the note, measure and wider keep it whole. */
const BEAT_NOTE = 60;
/** A note at a span: pulse drops it, beat cuts it, measure and wider keep it whole. */
const atSpan = (note: string, span: Span): string => span === "pulse" ? "" : span === "beat" && note.length > BEAT_NOTE ? `${note.slice(0, BEAT_NOTE).trimEnd()}…` : note;

export interface LaneFold {
  readonly lane: string;
  /** True where the lane's head sits inside develop (the ancestry gate's fact); an unlanded lane folds its settled talk and none of its other traces. */
  readonly landed: boolean;
  readonly classes: Partial<Record<FoldClass, number>>;
  /** True while a seat of the lane stands open: only settled stream entries fold then, never the other traces. */
  readonly open: boolean;
  /** The lines the shrine's slot takes: one per stream, one for the other traces. */
  readonly lines: string[];
  /** The rows hum marks `ash-ready` once the lines land. */
  readonly ashReady: string[];
  /** The lane's `finding/<lane>#/findings` slot, whole, where an answered finding adds its line. */
  readonly findings: FoldWrite | null;
  /** The day's ask record, whole, where a row waits on the face's named human. */
  readonly ask: FoldWrite | null;
  readonly asked: string[];
  readonly bytes: { readonly before: number; readonly after: number };
  /** The span the lines spoke at. */
  readonly span: Span;
}

/**
 * THE LANE'S FOLD. The lane's own talk folds always; its other traces fold for a landed lane alone (`lane-head/<lane>` reads `in-develop` on its own branch or develop's merge).
 * `settled` names the stream entries hum's own law reads settled (`settledOf`): a plain or answered-finding
 * entry folds only once settled, and the other traces fold only once every seat of the lane stands revoked. Rows already
 * marked `ash-ready` count in the bytes and fold no second time. `bytes.after` reads what stands once o-takiage burns the
 * rows this fold marks: the lane's bytes, less the marked rows, plus the lines the fold writes.
 */
export function laneFold(world: FoldWorld, lane: string, opts: { readonly day: string; readonly settled: ReadonlySet<string>; /** The scale the lines speak at; unnamed reads measure. */ readonly span?: Span; /** True where the read reaches the pet's own talk alone, the lane's other traces left unread. */ readonly talkOnly?: boolean; /** The lane's final fold (the final hum, the landed sweep): git or the hum proved the landing, every stream entry counts settled, and the work record sheds with the rest. The caller holds the seats shut. */ readonly final?: boolean; /** The shas the lane\'s branches stand at now. A continuing lane\'s earlier round never counts as landed: the lane-head fact must name every one. */ readonly heads?: readonly string[] }): LaneFold {
  const span: Span = opts.span ?? "measure";
  if (!LANE.test(lane)) throw new Error(`lane-malformed: "${lane}" reads no lane slug`);
  const rows = classesOf(world, lane);
  const open = world.titles(`${SEAT}${lane}/`).some((t) => text(world.get(t)?.["status"]) !== "revoked");
  const classes: Partial<Record<FoldClass, number>> = {};
  for (const r of rows) classes[r.cls] = (classes[r.cls] ?? 0) + 1;
  const before = laneBytes(world, lane);
  // THE LANDED GATE: the ruling folds a landed lane's traces, so a head outside develop (or none) keeps every trace byte.
  const head = world.get(`${ROOT}lane-head/${lane}`);
  const headNamed = (opts.heads ?? []).every((sha) => text(head?.["about"]).endsWith(`@${sha}`));
  const landed = opts.final === true || (headNamed && laneLanded(head, lane));
  // The lane's own talk (a settled stream entry) folds by class always; every other trace waits on the landed gate and on its seats all revoked.
  const ready = rows.filter((r) => (ASHES.has(r.cls) || (opts.final === true && r.cls === "lane-record")) && !tagged(world.get(r.title)) && (opts.final === true && open ? false : r.title.startsWith(STREAM) && text(world.get(r.title)?.["note"]).trim() !== "" ? opts.final === true || opts.settled.has(r.title) : landed && !open && opts.talkOnly !== true));
  const asked = ready.filter((r) => marked(world.get(r.title) ?? {})).map((r) => r.title);
  const ashReady = ready.filter((r) => !asked.includes(r.title));
  // ONE LINE PER STREAM: its count and its last folded entry (the last one no other folded entry of the stream follows, by title), with its note.
  const lines: string[] = [];
  const entries = ashReady.filter((r) => r.title.startsWith(STREAM) && text(world.get(r.title)?.["note"]).trim() !== "");
  for (const stream of [...new Set(entries.map((r) => text(world.get(r.title)?.["stream"])))].sort()) {
    const mine = entries.filter((r) => text(world.get(r.title)?.["stream"]) === stream).map((r) => r.title);
    const followed = new Set(mine.map((t) => text(world.get(t)?.["prev"])));
    const last = mine.filter((t) => !followed.has(t)).at(-1) ?? mine[mine.length - 1]!;
    const said = atSpan(text(world.get(last)?.["note"]).trim(), span);
    lines.push(`* ${stream} · ${mine.length} folded through [[${last}]]${said === "" ? "" : ` · ${said}`}`);
  }
  const traces = ashReady.filter((r) => !entries.includes(r));
  if (traces.length > 0) {
    const kinds = new Map<string, number>();
    for (const r of traces) { const k = r.title.slice(ROOT.length).split("/")[0]!; kinds.set(k, (kinds.get(k) ?? 0) + 1); }
    lines.push(`* ${lane} traces · ${[...kinds].map(([k, n]) => `${k}/${n}`).join(" ")} folded`);
  }
  // THE FINDINGS FOLD: the finding's own note whole, its answer beside it; an id the slot already holds writes no line twice.
  const slotTitle = findingsOf(lane);
  const slot = text(world.get(slotTitle)?.["text"]);
  const held = foldedIds(slot);
  const found = ashReady.filter((r) => r.cls === "finding-answered").flatMap((r) => {
    const id = entryIdOf(r.title);
    return id === null || held.has(id) ? [] : [span === "pulse" ? `* ${id} · answered` : `* ${id} · ${atSpan(text(world.get(r.title)?.["note"]).trim(), span)} -> ${atSpan(r.answer!.note, span)}`];
  });
  const findings: FoldWrite | null = found.length === 0 ? null : { title: slotTitle, fields: { title: slotTitle, "memory-kind": "working", text: `${slot.trimEnd() || "!! Findings"}\n${found.join("\n")}\n` } };
  // ONE ASK PER DAY: the day's record gathers every row a named human yes holds; a line already standing never doubles.
  let ask: FoldWrite | null = null;
  if (asked.length > 0) {
    const title = `${ASK}${opts.day}`;
    const was = text(world.get(title)?.["text"]);
    const fresh = asked.map((t) => `* [[${t}]] · lane/${lane} · class/${rows.find((r) => r.title === t)!.cls}`).filter((l) => !was.includes(l));
    if (fresh.length > 0) {
      const head = was.trimEnd() || `!! Aftermath ask · ${opts.day}\nOne named human yes answers the rows below (each carries a protection mark); a yes tags each row \`${ASH_READY}\` for o-takiage, and a row left unanswered stays.`;
      const body = `${head}\n${fresh.join("\n")}\n`;
      ask = { title, fields: { title, "memory-kind": "working", "ask-day": opts.day, asks: String(body.split("\n").filter((l) => l.startsWith("* [[")).length), text: body } };
    }
  }
  const enc = (s: string): number => new TextEncoder().encode(s).length;
  const after = before - ashReady.reduce((n, r) => n + bytesOf(world.get(r.title)), 0) + enc(found.join("\n"));
  return { lane, landed, classes, open, lines, ashReady: ashReady.map((r) => r.title), findings, ask, asked, bytes: { before, after }, span };
}

// ── the final hum's lifts (lar:///ha.ka.ba/kahua/memory/work/otakiage-lands) ─────────────────────────────────────────────

/** The catma store's slot, where a lifted catma lands its line. */
export const CATMAS = `${ROOT}reference/discordian-catmas#/entry`;
/** A lane's lessons record, where a lifted lesson lands its line. */
export const lessonsOf = (lane: string): string => `${ROOT}lesson/${lane}`;
export type LiftKind = "ruling" | "finding" | "operator" | "catma" | "lesson";
/** One gem the final hum lifts: its row, its id, its kind, its home, and the line it lands there. */
export interface Lift { readonly title: string; readonly id: string; readonly kind: LiftKind; readonly home: string; readonly line: string }

/**
 * THE GEMS A LANE HOLDS (the final hum's lift proposal). A ruling, the operator's words and a finding nobody answered land in the lane's
 * `finding/<lane>#/findings`; a `catma:` entry in the catma store; a `lesson:` entry in the lane's lessons record. Each line carries the
 * entry's id and its note whole (a gem keeps its words at every span) and never links its row, so the burn that follows finds
 * no link holding it. Operator words lift whole beside the rulings; hand-backs lift nowhere and stay. A home that already holds the id lifts no line twice.
 */
export function liftsOf(world: FoldWorld, lane: string, homes: (home: string) => string = () => ""): Lift[] {
  const out: Lift[] = [];
  for (const row of classesOf(world, lane)) {
    if (!row.title.startsWith(STREAM)) continue;
    const id = entryIdOf(row.title);
    const note = text(world.get(row.title)?.["note"]).trim();
    if (id === null || note === "") continue;
    const gem = /^\s*(catma|lesson)s?\s*:/i.exec(note)?.[1]?.toLowerCase() as "catma" | "lesson" | undefined;
    const kind: LiftKind | null = gem ?? (row.cls === "ruling" ? "ruling" : row.cls === "finding-open" ? "finding" : row.cls === "operator-words" ? "operator" : null);
    if (kind === null) continue;
    const home = kind === "catma" ? CATMAS : kind === "lesson" ? lessonsOf(lane) : findingsOf(lane);
    if (foldedIds(homes(home)).has(id)) continue;
    out.push({ title: row.title, id, kind, home, line: `* ${id} · ${note}${kind === "catma" ? ` (lane/${lane})` : ""}` });
  }
  return out;
}
