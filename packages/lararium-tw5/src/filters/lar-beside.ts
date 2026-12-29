/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-beside
type: application/javascript
module-type: filteroperator
\*/
/**
 * Filter operators over where a title stands: the wikis beside the face on a page (`wikis-beside.ts`), and the bag beneath a wiki.
 *
 *   [[lar://herm/#Room%204]lar.place[title]]   -> Room 4       the title inside the wiki an address names
 *   [[lar://herm/#Room%204]lar.place[wiki]]    -> herm         the wiki's word
 *   [[Room 4]lar.beside[]]                     -> lar://herm/#Room%204   each wiki beside that holds the title, by its address
 *   [[Room 4]lar.canon[]]                      -> held | edited          what the herm says the title holds of canon
 *   [[Room 4]lar.fresher[]]                  -> {"state":"fresher",…}      its working copy, where the canon beneath it moved on
 *   [[Room 4]lar.fresher:beneath[text]]      -> that field as the canon beneath the copy says it now
 *   [[Room 4]lar.fresher:changed[]]          -> each field the copy and the canon beneath it say apart
 *   [[Room 4]lar.bag[]]                        -> lar:///ha.ka.ba/wikis/daemon/working  the bag the title rests in, by its address
 *
 * `lar.place` reads an address through the page's one door (`placeOf`, over the house's one parser), so every form that door
 * takes reads here (`lar://herm/…`, `herm:lar://herm/…`, `herm:lar:///…`). It answers nothing for a title outside the address
 * grammar, for the face's own wiki, and (asked for the title) for an address that names a wiki whole. `lar.beside` asks each
 * wiki's live store on the page as the filter runs: it keeps no list and no cache, and it counts only a record the wiki itself
 * holds (a shadow read through from the face says nothing). `lar.beside[herm]` asks that one wiki alone.
 */
import { addressIn } from "../beside-scope.js";
import { partedFields, type FresherOf } from "../override-bases.js";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;
interface Beside { readonly word: string; readonly status: string; readonly wiki: { tiddlerExists(title: string): boolean } }
interface Door { here: string; placeOf(address: string): { word: string; title: string } | null; list(): Beside[] }
declare const $tw: { lares?: { wikis?: Door } };

function place(source: Source, operator: { operand: string }): string[] {
  const door = $tw.lares?.wikis, out: string[] = [];
  if (!door) return out;
  source((_tiddler, title) => {
    // Only a whole address names a wiki here: a bare word reads as an ordinary title, and `lar:///…` alone reads here.
    const at = title.includes("lar://") && !title.startsWith("lar:///") ? door.placeOf(title) : null;
    if (at === null || at.word === door.here) return;
    if (operator.operand === "wiki") out.push(at.word);
    else if (at.title !== "") out.push(at.title);
  });
  return out;
}

function beside(source: Source, operator: { operand: string }): string[] {
  const door = $tw.lares?.wikis, out: string[] = [];
  if (!door) return out;
  const only = operator.operand ?? "";
  source((_tiddler, title) => {
    for (const one of door.list()) if ((only === "" || one.word === only) && one.status === "open" && one.wiki.tiddlerExists(title)) out.push(addressIn(one.word, title));
  });
  return out;
}

/**
 * `[all[current]lar.canon[]]` -> `held` or `edited`: what the herm says the title holds of canon, asked of the store the filter runs
 * in. A page answers `edited` where any section of it does; `lar.canon:own[]` answers for the title's own copy alone, and
 * `lar.canon:hidden[]` answers the sections of the title that canon holds and this wiki hid.
 */
function canon(source: Source, operator: { operand: string; suffix?: string }, options: { wiki?: { canonOf?(title: string, alone?: boolean): string | undefined; canonHidden?(title: string): string[] } }): string[] {
  const out: string[] = [];
  if (operator.suffix === "hidden") { source((_tiddler, title) => { out.push(...(options.wiki?.canonHidden?.(title) ?? [])); }); return out; }
  const alone = operator.suffix === "own";
  source((_tiddler, title) => { const word = options.wiki?.canonOf?.(title, alone); if (word) out.push(word); });
  return out;
}

/**
 * `[all[current]lar.bag[]]` -> the bag whose copy shows, as its `lar:` address (lar:///ha.ka.ba/course/a-page-carries-no-place). The wiki asks its
 * connector (`bagOf`), and no tiddler carries the answer. It says nothing of a title this view does not show, of one no bag holds (the
 * engine's own, a shadow: `shadowsource[]` answers there), and of one whose layers cannot answer yet.
 */
function bag(source: Source, _operator: { operand: string }, options: { wiki?: { bagOf?(title: string): string | null | undefined; tiddlerExists(title: string): boolean } }): string[] {
  const out: string[] = [];
  source((_tiddler, title) => {
    const at = options.wiki?.tiddlerExists(title) ? options.wiki.bagOf?.(title) : null;
    if (at?.startsWith("lar:")) out.push(at);
  });
  return out;
}

/** lar:///engine.residency.resolves asks the reader's wiki for the ordered layers it may see, as JSON. */
function residency(source: Source, _operator: { operand: string }, options: { wiki?: { residencyOf?(title: string): string | undefined } }): string[] {
  const out: string[] = [];
  source((_tiddler, title) => { const held = options.wiki?.residencyOf?.(title); if (held !== undefined) out.push(held); });
  return out;
}

/**
 * lar:///carriage.fresher.reads asks each title for its working copy: JSON where the canon beneath it moved past the copy's base, or the
 * copy names none and differs, or a layer cannot answer. A reader who may not read both layers hears nothing of either.
 */
function fresher(source: Source, { operand, suffix }: { operand: string; suffix?: string }, options: { wiki?: { fresherOf?: FresherOf; residencyOf?(title: string): string | undefined } }): string[] {
  const out: string[] = [], { wiki } = options;
  if (!wiki?.fresherOf) return out;
  source((_tiddler, title) => {
    const word = wiki.fresherOf!(title);
    if (word === undefined) return;
    if (wiki.residencyOf) {
      const seen = new Set((JSON.parse(wiki.residencyOf(title) ?? "[]") as Array<{ bag: string }>).map((layer) => layer.bag));
      if (!seen.has(word.working) || (word.canonHash !== null && !seen.has(word.bag))) return;
    }
    if (!suffix) { out.push(JSON.stringify(word)); return; }
    const { beneath, copy } = wiki.fresherOf!.records(word);
    if (suffix === "changed") out.push(...partedFields(beneath, copy));
    if (suffix === "beneath") { const said = beneath?.tiddler[operand]; out.push(said === undefined ? "" : String(said)); }
  });
  return out;
}

export { fresher as "lar.fresher", place as "lar.place", beside as "lar.beside", canon as "lar.canon", bag as "lar.bag", residency as "lar.residency" };
