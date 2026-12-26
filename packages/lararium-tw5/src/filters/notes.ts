/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/notes
type: application/javascript
module-type: filteroperator
\*/
/**
 * Filter operators over margin notes (lar:///ha.ka.ba/course/notes-rest-beside-the-text). A note stands as its own tiddler, tagged
 * `$:/tags/lares/Note`, and names the page or section it annotates in `note-of`. The words it points at and a few words each side
 * ride the fields the core's `$dynannotate` widget reads: `annotate-text`, `annotate-prefix`, `annotate-suffix`.
 *
 *   [[Note 1]lar.note.place[]]            -> placed | lost | arriving
 *   [[lar:///a/page]lar.notes[]]          the notes on that title, the longest words first, so a shorter note draws over a longer one
 *   [[lar:///a/page]lar.notes[lost]]      of those, the ones that answer that place
 *   [[lar:///a/page]lar.notes:family[]]   the notes on that title and on every section beneath it
 *   [[lar:///a/page]lar.notes:writing[]]  the notes on that title a hand still writes, in place of the ones that stand
 *   [[]lar.notes:every[]]                 every note this wiki holds, whatever title comes in, by title; the words join with a comma
 *                                         (`:every,writing`, `:family,writing`)
 *
 * Which records count as notes stays this module's answer alone: every template asks here, and names no tag.
 *
 *   [[Note 1]lar.note.loose[]]            the note, where its words alone place it (the neighbours around them changed)
 *   [<selection>lar.note.cut[]]           -> {"text":…,"prefix":…,"suffix":…}, the fields a note on that selection takes; `twin`
 *                                         rides where the words stand more than once
 *   [[Note 1]lar.note.voiced[]]           the note's text, a glyph's transclusion ahead of each house Persona's line; nothing where none speaks
 *   [<digest>lar.note.cells[]]            the cells of the glyph a signer's digest grows, each as "x y" on a five by five field
 *
 * `placed` means the words stand in the title's own drawn text, with their neighbours, exactly as the widget will search for them;
 * or, the neighbours having changed, the words stand there exactly once and stood once when the note took them (`annotate-twin`
 * marks the words that stood more than once, which only their neighbours tell apart).
 * The words come off a drawn page, so the measure draws the title too: the text of the same render, in a document with no screen.
 * A section drawn inside another title reads there as one mark (U+FFFC), its boundary marks with it, since its words belong to its
 * own notes. `arriving` names a record that stands with no text yet. Every other note answers `lost`, a note that names nothing among them.
 */
import { readCapturedMarks } from "../captured-marks.js";
import type { TW5Tiddler, TW5Wiki } from "../types/tiddlywiki.js";

const NOTE_TAG = "$:/tags/lares/Note";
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
  getTiddlersWithTag(tag: string): string[];
  makeTranscludeWidget(title: string, options: Record<string, unknown>): { render(parent: Drawn, next: null): void };
};
interface Options { readonly wiki: Wiki }
declare const $tw: { fakeDocument: { createElement(tag: string): Drawn } };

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
const standsAlone = (wiki: Wiki, note: string, words: string, text: string): boolean => field(wiki, note, "annotate-twin") !== "yes" && standsOnce(words, text);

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

function notes(source: Source, operator: Operator, options: Options): string[] {
  const { wiki } = options, out: string[] = [];
  const asked = new Set((operator.suffix ?? "").split(","));
  /** A note stands once saved; a hand still writes one while its card shows. */
  const stage = (note: string): boolean => asked.has("writing") ? field(wiki, note, "draft.of") !== "" && field(wiki, note, "lar-note-card") === "yes" : field(wiki, note, "draft.of") === "";
  if (asked.has("every")) return wiki.getTiddlersWithTag(NOTE_TAG).filter((note) => stage(note) && (operator.operand === "" || placeOf(wiki, note) === operator.operand)).sort();
  source((_tiddler, title) => {
    const beneath = `${title}#/`;
    const held = wiki.getTiddlersWithTag(NOTE_TAG).filter((note) => {
      const of = field(wiki, note, "note-of");
      return stage(note) && (of === title || (asked.has("family") && of.startsWith(beneath)))
        && (operator.operand === "" || placeOf(wiki, note) === operator.operand);
    });
    const size = (note: string): number => field(wiki, note, "annotate-text").length;
    for (const note of held.sort((a, b) => size(b) - size(a))) if (!out.includes(note)) out.push(note);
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
    if (own.indexOf(whole) + prefix.length === best && drawn.indexOf(whole) + prefix.length === before.length) return JSON.stringify({ text, prefix, suffix, ...(standsOnce(own, text) ? {} : { twin: "yes" }) });
    if (prefix === left && suffix === right) return null;
  }
}

function cut(source: Source, _operator: Operator, options: Options): string[] {
  const out: string[] = [];
  source((_tiddler, selection) => { const fields = cutOf(options.wiki, selection); if (fields !== null) out.push(fields); });
  return out;
}

/** One replaceable tiddler per house Persona, named by its role. */
const PERSONA_GLYPH = "lar:///ha.ka.ba/lararium/glyphs/persona/";

/** The glyph a captured Persona header leads with, by the role it names; a role no glyph stands for leads with none. */
function glyphOf(wiki: Wiki, header: string): string | null {
  const role = /\(([A-Z][a-z]+)\):/.exec(header)?.[1];
  const title = role === undefined ? null : PERSONA_GLYPH + role.toLowerCase();
  return title !== null && wiki.getTiddler(title) !== undefined ? title : null;
}

function voiced(source: Source, _operator: Operator, options: Options): string[] {
  const { wiki } = options, out: string[] = [];
  source((_tiddler, note) => {
    const text = field(wiki, note, "text");
    let said = "", from = 0;
    for (const mark of readCapturedMarks(text).marks) {
      const glyph = mark.kind === "persona" ? glyphOf(wiki, mark.raw) : null;
      if (glyph === null) continue;
      // A Persona's line inside a running paragraph takes a line of its own.
      const runsOn = /\S[ \t]*\r?\n[ \t]*$/.test(text.slice(0, mark.start));
      said += `${text.slice(from, mark.start)}${runsOn ? "<br/>" : ""}<span class="lar-glyph lar-glyph-voice"><$transclude $tiddler="${glyph}" $mode="inline"/></span>`;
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

export { voiced as "lar.note.voiced", cells as "lar.note.cells", loose as "lar.note.loose", place as "lar.note.place", notes as "lar.notes", cut as "lar.note.cut" };
