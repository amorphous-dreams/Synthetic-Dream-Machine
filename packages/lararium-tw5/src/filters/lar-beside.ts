/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-beside
type: application/javascript
module-type: filteroperator
\*/
/**
 * Three filter operators over the wikis that stand beside the face on a page (`wikis-beside.ts`).
 *
 *   [[lar://herm/#Room%204]lar-place[title]]   -> Room 4       the title inside the wiki an address names
 *   [[lar://herm/#Room%204]lar-place[wiki]]    -> herm         the wiki's word
 *   [[Room 4]lar-beside[]]                     -> lar://herm/#Room%204   each wiki beside that holds the title, by its address
 *   [[Room 4]lar-canon[]]                      -> held | edited          what the herm says the title holds of canon
 *
 * `lar-place` reads an address through the page's one door (`placeOf`, over the house's one parser), so every form that door
 * takes reads here (`lar://herm/…`, `herm:lar://herm/…`, `herm:lar:///…`). It answers nothing for a title outside the address
 * grammar, for the face's own wiki, and (asked for the title) for an address that names a wiki whole. `lar-beside` asks each
 * wiki's live store on the page as the filter runs: it keeps no list and no cache, and it counts only a record the wiki itself
 * holds (a shadow read through from the face says nothing). `lar-beside[herm]` asks that one wiki alone.
 */
import { addressIn } from "../beside-scope.js";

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

/** `[all[current]lar-canon[]]` -> `held` or `edited`: what the herm says the title holds of canon, asked of the store the filter runs in. */
function canon(source: Source, _operator: { operand: string }, options: { wiki?: { canonOf?(title: string): string | undefined } }): string[] {
  const out: string[] = [];
  source((_tiddler, title) => { const word = options.wiki?.canonOf?.(title); if (word) out.push(word); });
  return out;
}

export { place as "lar-place", beside as "lar-beside", canon as "lar-canon" };
