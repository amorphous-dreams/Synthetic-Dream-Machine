/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/notes
type: application/javascript
module-type: filteroperator
\*/
/**
 * Filter operators over margin notes (lar:///ha.ka.ba/course/notes-rest-beside-the-text). A note rides one of the house's two
 * roads, an `ah` on a trail or a `msg` (lar:///ha.ka.ba/memory/rulings/a-margin-note-rides-msg-or-ah), and reads as a note by its
 * fields alone, wherever it rests: `note-of` names the page or section it annotates, and the words it points at and a few words
 * each side ride the fields the core's `$dynannotate` widget reads: `annotate-text`, `annotate-prefix`, `annotate-suffix`.
 *
 *   [<note>lar.note.place[]]            -> placed | lost | arriving
 *   [[lar:///a/page]lar.notes[]]          the notes on that title, the longest words first, so a shorter note draws over a longer one
 *   [[lar:///a/page]lar.notes[lost]]      of those, the ones that answer that place
 *   [[lar:///a/page]lar.notes:family[]]   the notes on that title and on every section beneath it
 *   [[lar:///a/page]lar.notes:writing[]]  the notes on that title a hand still writes, in place of the ones that stand
 *   [[]lar.notes:every[]]                 every note this wiki holds, whatever title comes in, by title; the words join with a comma
 *                                         (`:every,writing`, `:family,writing`)
 *
 * Which records count as notes stays this module's answer alone: every template asks here. A card still being written carries
 * `lar-note-card`. A note that answers another (`caused-by`) reads in that note's thread, and stands on its own where the note it
 * answers left.
 *
 *   [<note>lar.note.mine[]]              the note, where it stands on the worn face's own trail: the key in its address against
 *                                        the one the vessel names (`$tw.lares.trailKey`). No key named, no note reads as mine
 *   [<note>lar.note.thread[]]           each record that answers the note, or an answer to it, as "<depth> <title>": an answer
 *                                         follows what it answers, two on one stream in the order `prev` gives, and no clock counts
 *   [<note>lar.note.loose[]]            the note, where its words alone place it (the neighbours around them changed)
 *   [<selection>lar.note.cut[]]           -> {"text":…,"prefix":…,"suffix":…}, the fields a note on that selection takes
 *   [<note>lar.note.voiced[]]           the note's text, a drawn glyph ahead of each house Persona's line; nothing where none speaks
 *   [<digest>lar.note.cells[]]            the cells of the glyph a signer's digest grows, each as "x y" on a five by five field
 *
 * `placed` means the words stand in the title's own drawn text, with their neighbours, exactly as the widget will search for them;
 * or, the neighbours on one side having changed, the words stand there exactly once with the other side's neighbours still beside
 * them (words that stood twice tell apart by their neighbours alone, so words with none left read lost).
 * The words come off a drawn page, so the measure draws the title too: the text of the same render, in a document with no screen.
 * A section drawn inside another title reads there as one mark (U+FFFC), its boundary marks with it, since its words belong to its
 * own notes. `arriving` names a record that stands with no text yet. Every other note answers `lost`, a note that names nothing among them.
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { readCapturedMarks } from "../captured-marks.js";
import type { TW5Tiddler, TW5Wiki } from "../types/tiddlywiki.js";

/** What stands in the measure where a section draws inside another title. */
const ELSEWHERE = "\uFFFC";
/** The fewest neighbouring words a note carries each side. */
const NEIGHBOURS = 3;
/** The imports a story frame gives a body: the page's global definitions, then the view template's own. */
const IMPORTS = ["[subfilter{$:/core/config/GlobalImportFilter}]", ...["Macro/View", "Global/View", "Macro/View/Body", "Global/View/Body"].map((tag) => `[all[shadows+tiddlers]tag[$:/tags/${tag}]!is[draft]]`)].join(" ");

type Source = (callback: (tiddler: TW5Tiddler | undefined, title: string) => void) => void;
interface Operator { readonly operand: string; readonly suffix?: string }
interface Drawn { readonly textContent: string; readonly className?: string; readonly children: readonly Drawn[]; readonly isRaw?: boolean; readonly nodeType: number }
type Wiki = TW5Wiki & {
  getGlobalCache<T>(name: string, init: () => T): T;
  each(callback: (tiddler: TW5Tiddler, title: string) => void): void;
  makeTranscludeWidget(title: string, options: Record<string, unknown>): { render(parent: Drawn, next: null): void };
};
interface Options { readonly wiki: Wiki }
declare const $tw: { fakeDocument: { createElement(tag: string): Drawn }; lares?: { trailKey?(): string | null } };

const field = (wiki: Wiki, title: string, name: string): string => String(wiki.getTiddler(title)?.fields[name] ?? "");

/** A drawn node's text, each ahu frame under it read as one mark. */
function textOf(node: Drawn): string {
  if (node.nodeType !== 1 || node.isRaw) return node.textContent;
  return node.children.map((child) => (/(^|\s)lar-ahu(\s|$)/.test(child.className ?? "") ? ELSEWHERE : textOf(child))).join("");
}

/** The words a title draws of its own, or null where no text stands there yet. The wiki drops the reading at its next change. */
function wordsOf(wiki: Wiki, title: string): string | null {
  return wiki.getGlobalCache<string | null>(`lar-note-words-${title}`, () => {
    if (wiki.getTiddler(title)?.fields["text"] === undefined) return null;
    const box = $tw.fakeDocument.createElement("div");
    wiki.makeTranscludeWidget(title, {
      document: $tw.fakeDocument, mode: "block", importVariables: IMPORTS,
      variables: { currentTiddler: title, storyTiddler: title, "lar-note-measure": title },
    }).render(box, null);
    return textOf(box);
  });
}

function placeOf(wiki: Wiki, note: string): "placed" | "lost" | "arriving" {
  const of = field(wiki, note, "note-of"), text = field(wiki, note, "annotate-text");
  if (of === "" || text === "") return "lost";
  const words = wordsOf(wiki, of);
  if (words === null) return wiki.getTiddler(of) ? "arriving" : "lost";
  return words.includes(field(wiki, note, "annotate-prefix") + text + field(wiki, note, "annotate-suffix")) || standsAlone(wiki, note, words, text) ? "placed" : "lost";
}

const standsOnce = (words: string, text: string): boolean => words.includes(text) && words.indexOf(text) === words.lastIndexOf(text);
/** The words stand once, and the neighbours of one side stand beside them still. */
function standsAlone(wiki: Wiki, note: string, words: string, text: string): boolean {
  if (!standsOnce(words, text)) return false;
  const prefix = field(wiki, note, "annotate-prefix"), suffix = field(wiki, note, "annotate-suffix");
  return (prefix !== "" && words.includes(prefix + text)) || (suffix !== "" && words.includes(text + suffix));
}

function loose(source: Source, _operator: Operator, options: Options): string[] {
  const { wiki } = options, out: string[] = [];
  source((_tiddler, note) => {
    const text = field(wiki, note, "annotate-text"), words = text === "" ? null : wordsOf(wiki, field(wiki, note, "note-of"));
    if (words === null || words.includes(field(wiki, note, "annotate-prefix") + text + field(wiki, note, "annotate-suffix"))) return;
    if (standsAlone(wiki, note, words, text)) out.push(note);
  });
  return out;
}

function place(source: Source, _operator: Operator, options: Options): string[] {
  const out: string[] = [];
  source((_tiddler, title) => { out.push(placeOf(options.wiki, title)); });
  return out;
}

/** The titles a record names in `caused-by`. */
function causesOf(tiddler: TW5Tiddler | undefined): readonly string[] {
  const held = tiddler?.fields["caused-by"];
  return held === undefined ? [] : Array.isArray(held) ? held.map(String) : parseTitleList(String(held)) ?? [];
}

interface Held {
  /** Every saved note, and every card a hand still writes. */
  readonly standing: readonly string[]; readonly writing: readonly string[];
  /** The records that name each title in `caused-by`, in the order a thread draws them. */
  readonly answers: ReadonlyMap<string, readonly string[]>;
  /** The notes another note's thread draws. */
  readonly threaded: ReadonlySet<string>;
}

/** Every note this wiki holds, read once for each state of the wiki. */
function heldIn(wiki: Wiki): Held {
  return wiki.getGlobalCache<Held>("lar-notes-held", () => {
    const standing: string[] = [], writing: string[] = [], answers = new Map<string, string[]>();
    wiki.each((tiddler, title) => {
      const fields = tiddler.fields, card = fields["lar-note-card"] === "yes";
      if (fields["draft.of"] !== undefined && !card) return;
      const of = String(fields["note-of"] ?? "");
      if (card) { if (of !== "") writing.push(title); return; }
      if (of !== "" || String(fields["annotate-text"] ?? "") !== "") standing.push(title);
      for (const cause of causesOf(tiddler)) answers.set(cause, [...(answers.get(cause) ?? []), title]);
    });
    /** How many entries stand before this one on its stream: a later entry names an earlier one in `prev`. */
    const before = (title: string): number => {
      const seen = new Set<string>();
      for (let at = title; at !== "" && !seen.has(at) && wiki.getTiddler(at); at = field(wiki, at, "prev")) seen.add(at);
      return seen.size;
    };
    for (const said of answers.values()) {
      const key = new Map(said.map((title) => [title, { stream: field(wiki, title, "stream"), before: before(title) }]));
      const less = (a: string | number, b: string | number): number => (a < b ? -1 : a > b ? 1 : 0);
      said.sort((a, b) => less(key.get(a)!.stream, key.get(b)!.stream) || less(key.get(a)!.before, key.get(b)!.before) || less(a, b));
    }
    const notes = new Set(standing), threaded = new Set<string>();
    /** True where walking back from what this record answers meets a note. */
    const answersNote = (title: string, seen: Set<string>): boolean => causesOf(wiki.getTiddler(title)).some((cause) => {
      if (seen.has(cause) || !wiki.getTiddler(cause)) return false;
      seen.add(cause);
      return notes.has(cause) || answersNote(cause, seen);
    });
    const walk = (title: string): void => { for (const said of answers.get(title) ?? []) if (!threaded.has(said)) { threaded.add(said); walk(said); } };
    const waits = standing.filter((note) => answersNote(note, new Set([note])));
    for (const note of standing) if (!waits.includes(note)) walk(note);
    // Notes that answer each other in a ring hang from no note above them: the first by title stands for the ring.
    for (const note of waits.sort()) if (!threaded.has(note)) { walk(note); threaded.delete(note); }
    return { standing, writing, answers, threaded };
  });
}

function notes(source: Source, operator: Operator, options: Options): string[] {
  const { wiki } = options, out: string[] = [];
  const asked = new Set((operator.suffix ?? "").split(",")), held = heldIn(wiki);
  // An answer's card draws inside the note it answers, while that note stands.
  const inNote = (card: string): boolean => causesOf(wiki.getTiddler(card)).some((cause) => wiki.getTiddler(cause) !== undefined);
  const stage = asked.has("writing") ? held.writing.filter((card) => asked.has("every") || !inNote(card)) : held.standing.filter((note) => !held.threaded.has(note));
  const answers = (note: string): boolean => operator.operand === "" || placeOf(wiki, note) === operator.operand;
  if (asked.has("every")) return stage.filter(answers).sort();
  source((_tiddler, title) => {
    const beneath = `${title}#/`;
    const here = stage.filter((note) => {
      const of = field(wiki, note, "note-of");
      return of !== "" && (of === title || (asked.has("family") && of.startsWith(beneath))) && answers(note);
    });
    const size = (note: string): number => field(wiki, note, "annotate-text").length;
    for (const note of here.sort((a, b) => size(b) - size(a))) if (!out.includes(note)) out.push(note);
  });
  return out;
}

function thread(source: Source, _operator: Operator, options: Options): string[] {
  const { answers } = heldIn(options.wiki), out: string[] = [];
  source((_tiddler, note) => {
    const seen = new Set([note]);
    const walk = (title: string, depth: number): void => {
      for (const said of answers.get(title) ?? []) if (!seen.has(said)) { seen.add(said); out.push(`${depth} ${said}`); walk(said, depth + 1); }
    };
    walk(note, 1);
  });
  return out;
}

/** The last `count` words of a text, each with the space around it, to the text's end. */
function lastWords(text: string, count: number): string {
  let at = text.length;
  for (; count > 0 && at > 0; count--) {
    while (at > 0 && /\s/.test(text[at - 1]!)) at--;
    while (at > 0 && !/\s/.test(text[at - 1]!)) at--;
  }
  return text.slice(at);
}
/** The first `count` words of a text, from its start. */
function firstWords(text: string, count: number): string {
  let at = 0;
  for (; count > 0 && at < text.length; count--) {
    while (at < text.length && /\s/.test(text[at]!)) at++;
    while (at < text.length && !/\s/.test(text[at]!)) at++;
  }
  return text.slice(0, at);
}
/** How many characters two texts share, read outward from the selection. */
function agreement(a: string, b: string, from: "start" | "end"): number {
  const most = Math.min(a.length, b.length);
  let n = 0;
  while (n < most && (from === "start" ? a[n] === b[n] : a[a.length - 1 - n] === b[b.length - 1 - n])) n++;
  return n;
}

/**
 * The fields a note takes from a selection (the core selection tracker's JSON). It answers nothing where the words cannot hold a
 * note: they cross into another section, or no neighbours tell them from the same words elsewhere. The neighbours start at three
 * words each side and widen only until the widget's search, which takes the first match, lands on the selected words.
 */
function cutOf(wiki: Wiki, selection: string): string | null {
  let chunk: Partial<Record<"id" | "text" | "prefix" | "suffix", string>> | undefined;
  try { chunk = (JSON.parse(selection) as { chunks?: Array<NonNullable<typeof chunk>> }).chunks?.[0]; } catch { return null; }
  const picked = chunk?.text ?? "", text = picked.trim();
  const own = wordsOf(wiki, (chunk?.id ?? "").replace(/^lar-note:/, ""));
  if (text === "" || own === null) return null;
  const lead = picked.indexOf(text);
  const before = (chunk?.prefix ?? "") + picked.slice(0, lead), after = picked.slice(lead + text.length) + (chunk?.suffix ?? "");
  let best = -1, most = -1, tied = false;
  for (let at = own.indexOf(text); at >= 0; at = own.indexOf(text, at + 1)) {
    const agrees = agreement(own.slice(0, at), before, "end") + agreement(own.slice(at + text.length), after, "start");
    if (agrees === most) tied = true;
    if (agrees > most) { best = at; most = agrees; tied = false; }
  }
  if (best < 0 || tied) return null;
  // Bare space beside a section names no neighbour.
  const words = (side: string): string => (side.trim() === "" ? "" : side);
  const left = words(own.slice(0, best).split(ELSEWHERE).pop()!), right = words(own.slice(best + text.length).split(ELSEWHERE)[0]!);
  const drawn = before + text + after;
  for (let count = NEIGHBOURS; ; count *= 2) {
    const prefix = lastWords(left, count), suffix = firstWords(right, count), whole = prefix + text + suffix;
    if (own.indexOf(whole) + prefix.length === best && drawn.indexOf(whole) + prefix.length === before.length) return JSON.stringify({ text, prefix, suffix });
    if (prefix === left && suffix === right) return null;
  }
}

function cut(source: Source, _operator: Operator, options: Options): string[] {
  const out: string[] = [];
  source((_tiddler, selection) => { const fields = cutOf(options.wiki, selection); if (fields !== null) out.push(fields); });
  return out;
}

/** One replaceable tiddler per house Persona, named by its role. */
const PERSONA_GLYPH = "lar:///house.persona.";

/** The glyph a captured Persona header leads with, by the role it names; a role no glyph stands for leads with none. */
function glyphOf(wiki: Wiki, header: string): string | null {
  const role = /\(([A-Z][a-z]+)\):/.exec(header)?.[1];
  const title = role === undefined ? null : PERSONA_GLYPH + role.toLowerCase();
  return title !== null && wiki.getTiddler(title) !== undefined ? title : null;
}

function voiced(source: Source, _operator: Operator, options: Options): string[] {
  const { wiki } = options, out: string[] = [];
  source((_tiddler, note) => {
    const text = field(wiki, note, "text") || field(wiki, note, "note");
    let said = "", from = 0;
    for (const mark of readCapturedMarks(text).marks) {
      const glyph = mark.kind === "persona" ? glyphOf(wiki, mark.raw) : null;
      if (glyph === null) continue;
      // A Persona's line inside a running paragraph takes a line of its own.
      const runsOn = /\S[ \t]*\r?\n[ \t]*$/.test(text.slice(0, mark.start));
      said += `${text.slice(from, mark.start)}${runsOn ? "<br/>" : ""}<span class="lar-glyph-voice"><$transclude $variable="glyph" of="${glyph}" size="1.4em"/></span>`;
      from = mark.start;
    }
    if (from > 0 || said !== "") out.push(said + text.slice(from));
  });
  return out;
}

/** The field a grown glyph draws on, and the columns that repeat mirrored. */
const FIELD = 5, HALF = 3;
/** The cells one digest grows: a hash of its whole spelling picks from the left three columns, and the right two mirror them. */
function cells(source: Source): string[] {
  const out: string[] = [];
  source((_tiddler, digest) => {
    let hash = 0x811c9dc5;
    for (const mark of digest) hash = Math.imul(hash ^ mark.codePointAt(0)!, 0x01000193) >>> 0;
    // The low bits of the product carry the least mixing; folding the high half over them lets every mark reach every cell.
    hash ^= hash >>> 15;
    for (let cell = 0; cell < FIELD * HALF; cell++) {
      if (((hash >>> cell) & 1) === 0) continue;
      const x = cell % HALF, y = Math.floor(cell / HALF);
      out.push(`${x} ${y}`);
      if (x < FIELD - HALF) out.push(`${FIELD - 1 - x} ${y}`);
    }
  });
  return out;
}

/** Whose trail a note stands on, asked in this one place. The key stays out of every tiddler. */
function mine(source: Source): string[] {
  const key = $tw.lares?.trailKey?.() ?? null, held: string[] = [];
  if (key !== null) source((_tiddler, title) => { if (title.startsWith(`lar:///ha.ka.ba/shrine/daemon/${key}/ah/`)) held.push(title); });
  return held;
}

export { voiced as "lar.note.voiced", cells as "lar.note.cells", loose as "lar.note.loose", place as "lar.note.place", notes as "lar.notes", cut as "lar.note.cut", thread as "lar.note.thread", mine as "lar.note.mine" };
