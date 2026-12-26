/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/note-crossing
type: application/javascript
module-type: startup
\*/
/**
 * note-crossing — A SELECTION ACROSS TWO SECTIONS SAYS SO (lar:///ha.ka.ba/memory/rulings/the-house-shows-its-seams).
 *
 * The core's selection tracker runs a margin's actions only where both ends of a selection share one margin, so a selection that
 * crosses sections reaches no one. This module reads each selection after the tracker has: where its words lie under two margins
 * (`templates/note/margin`), it opens the first margin's popup with the refusal code `two-sections`, which the margin words.
 */
export const name = "lar-note-crossing";
export const platforms = ["browser"];
export const after = ["render"];
export const synchronous = true;

/** Longer than the tracker's own wait of 500ms, so this answer lands over whatever the tracker opened. */
const AFTER_TRACKER = 700;

declare const $tw: {
  wiki: { addTiddler(fields: Record<string, string>): void };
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

function answer(): void {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0), margins = marginsOf(range);
  const state = margins[0]?.getAttribute("data-lar-note-state");
  if (margins.length < 2 || !state) return;
  const at = range.getClientRects()[0] ?? range.getBoundingClientRect(), box = margins[0]!.getBoundingClientRect();
  $tw.wiki.addTiddler({ title: `${state}/cut`, text: JSON.stringify({ refused: "two-sections" }) });
  // `force` keeps a popup the tracker already opened standing; without it a second trigger closes it.
  $tw.popup.triggerPopup({ domNode: null, domNodeRect: { left: at.left - box.left, top: at.top - box.top, width: at.width, height: at.height }, force: true, floating: false, title: state, wiki: $tw.wiki });
}

export function startup(): void {
  if (typeof document === "undefined") return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  document.addEventListener("selectionchange", () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; answer(); }, AFTER_TRACKER);
  });
}
