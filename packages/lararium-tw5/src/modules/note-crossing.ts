/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/note-crossing
type: application/javascript
module-type: startup
\*/
/**
 * note-crossing — A SELECTION ACROSS TWO SECTIONS SAYS SO (lar:///ha.ka.ba/memory/rulings/the-house-shows-its-seams).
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

const CROSSING = "$:/temp/lares/note/crossing";

declare const $tw: {
  wiki: { addTiddler(fields: Record<string, string>): void; getTiddlerText(title: string, otherwise: string): string };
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

function answer(): void {
  const found = crossing();
  const state = found?.margins[0]!.getAttribute("data-lar-note-state");
  if (!found || !state) return;
  const at = found.range.getClientRects()[0] ?? found.range.getBoundingClientRect(), box = found.margins[0]!.getBoundingClientRect();
  $tw.wiki.addTiddler({ title: `${state}/cut`, text: JSON.stringify({ refused: "two-sections" }) });
  // `force` keeps a popup that already stands; without it a second trigger closes it.
  $tw.popup.triggerPopup({ domNode: null, domNodeRect: { left: at.left - box.left, top: at.top - box.top, width: at.width, height: at.height }, force: true, floating: false, title: state, wiki: $tw.wiki });
}

export function startup(): void {
  if (typeof document === "undefined") return;
  document.addEventListener("selectionchange", mark);
  document.addEventListener("keyup", answer);
  document.addEventListener("pointerup", answer);
  // A drag ends in a click too, and the core's popup handler closes popups on it; the window hears the click after that handler.
  window.addEventListener("click", answer);
}
