/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/note-crossing
type: application/javascript
module-type: startup
\*/
/**
 * note-crossing — A SELECTION OPENS ITS MARGIN'S POPUP, IN THE WIKI THAT MARGIN DRAWS.
 *
 * The core's selection tracker runs in the face's own wiki, and a margin may draw a wiki beside it (`data-lar-note-wiki`).
 * `templates/note/select` leaves each selection at `$:/temp/lares/note/selected`; this module cuts the fields a note on those words
 * takes (`lar.note.cut`) in the margin's own store and opens the popup there.
 *
 * A SELECTION ACROSS TWO SECTIONS SAYS SO (lar:///ha.ka.ba/memory/rulings/the-house-shows-its-seams).
 *
 * The core's selection tracker runs a margin's actions only where both ends of a selection share one margin, so a selection that
 * crosses sections reaches no one. This module owns that case: where the selected words lie under two margins
 * (`templates/note/margin`), `$:/temp/lares/note/crossing` reads `yes`, `templates/note/select` stands aside, and the end of the
 * person's gesture opens the first margin's popup with the refusal code `two-sections`, which the margin words.
 */
export const name = "lar-note-crossing";
export const platforms = ["browser"];
export const after = ["render"];
export const synchronous = true;

const CROSSING = "$:/temp/lares/note/crossing", SELECTED = "$:/temp/lares/note/selected";

interface Store { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string, otherwise: string): string; filterTiddlers(filter: string): string[] }
declare const $tw: {
  wiki: Store & { addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void };
  lares?: { here?: string; wikis?: { open(word: string): { readonly wiki: Store } | null } };
  popup: { triggerPopup(options: Record<string, unknown>): void };
};

/** The margins the selected words lie under, in reading order. Bare space counts for none. */
function marginsOf(range: Range): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
  for (let node: Node | null = walk.currentNode; node; node = walk.nextNode()) {
    if (node.nodeType !== 3 || !range.intersectsNode(node)) continue;
    const words = (node.textContent ?? "").slice(node === range.startContainer ? range.startOffset : 0, node === range.endContainer ? range.endOffset : undefined);
    if (words.trim() === "") continue;
    const margin = node.parentElement?.closest<HTMLElement>(".lar-margin[data-selection-actions-title]");
    if (margin && !out.includes(margin)) out.push(margin);
  }
  return out;
}

/** The selection, and the margins its words lie under where they lie under two or more. */
function crossing(): { range: Range; margins: HTMLElement[] } | null {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0), margins = marginsOf(range);
  return margins.length < 2 ? null : { range, margins };
}

function mark(): void {
  const said = crossing() ? "yes" : "";
  if ($tw.wiki.getTiddlerText(CROSSING, "") !== said) $tw.wiki.addTiddler({ title: CROSSING, text: said });
}

/** The store a margin draws from: a wiki beside the face by its word, else the face's own. */
const storeOf = (word: string): Store => (word === "" || word === $tw.lares?.here ? $tw.wiki : $tw.lares?.wikis?.open(word)?.wiki ?? $tw.wiki);

/** Open a margin's popup over `text`, the cut it reads. `force` keeps a popup that already stands; without it a second trigger closes it. */
function open(store: Store, state: string, text: string, domNodeRect: { left: number; top: number; width: number; height: number }): void {
  store.addTiddler({ title: `${state}/cut`, text });
  $tw.popup.triggerPopup({ domNode: null, domNodeRect, force: true, floating: false, title: state, wiki: store });
}

function answer(): void {
  const found = crossing();
  const state = found?.margins[0]!.getAttribute("data-lar-note-state");
  if (!found || !state) return;
  const at = found.range.getClientRects()[0] ?? found.range.getBoundingClientRect(), box = found.margins[0]!.getBoundingClientRect();
  open(storeOf(found.margins[0]!.getAttribute("data-lar-note-wiki") ?? ""), state, JSON.stringify({ refused: "two-sections" }), { left: at.left - box.left, top: at.top - box.top, width: at.width, height: at.height });
}

/** A selection inside one margin, as the tracker said it. */
function offer(): void {
  const said = $tw.wiki.getTiddlerText(SELECTED, "");
  if (said === "") return;
  const { variables } = JSON.parse(said) as { variables: Record<string, string> }, state = variables["dom-data-lar-note-state"] ?? "";
  if (state === "") return;
  const store = storeOf(variables["dom-data-lar-note-wiki"] ?? ""), px = (name: string): number => Number(variables[`tv-selection-${name}`] ?? 0);
  store.addTiddler({ title: `${state}/selection`, text: said });
  open(store, state, store.filterTiddlers(`[[${state}/selection]get[text]lar.note.cut[]]`)[0] ?? "", { left: px("posx"), top: px("posy"), width: px("width"), height: px("height") });
}

/**
 * A HAND THAT RESTS BEFORE IT LETS GO KEEPS ITS OFFER. The tracker speaks half a second after the selection last moved, the button
 * still down perhaps; the release then clicks, and the core's popup handler closes what stands. Where that click lands on the body
 * whose words stay selected, and the tracker's last word names those words, the offer opens again. A press on the popup or on a card lands elsewhere.
 */
function released(event: MouseEvent): void {
  const selection = document.getSelection(), body = event.target instanceof Element ? event.target.closest(".lar-margin > .dynannotate-chunk") : null;
  if (!body || !selection || selection.isCollapsed || !body.contains(selection.anchorNode) || !body.contains(selection.focusNode)) return;
  const said = $tw.wiki.getTiddlerText(SELECTED, "");
  if (said === "") return;
  const { chunks, variables } = JSON.parse(said) as { chunks: Array<{ text: string }>; variables: Record<string, string> };
  const bare = (text: string): string => text.replace(/\s+/g, "");
  if (variables["dom-data-lar-note-state"] === body.parentElement!.getAttribute("data-lar-note-state") && bare(chunks.map((chunk) => chunk.text).join("")) === bare(selection.toString())) offer();
}

export function startup(): void {
  if (typeof document === "undefined") return;
  $tw.wiki.addEventListener("change", (changes) => { if (SELECTED in changes) offer(); });
  document.addEventListener("selectionchange", mark);
  document.addEventListener("keyup", answer);
  document.addEventListener("pointerup", answer);
  // A drag ends in a click too, and the core's popup handler closes popups on it; the window hears the click after that handler.
  window.addEventListener("click", answer);
  window.addEventListener("click", released);
}
