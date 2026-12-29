/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/lar-draft-home
type: application/javascript
module-type: widget
\*/
/**
 * lar-draft-home — the note of where a draft stands, written as its editor draws. It paints nothing.
 *
 *   <$lar-draft-home draft="Draft of 'x'" where="band" card="x" band="x#/entry" stop="arc" whole="yes"/>
 *
 * The note rests at `$:/temp/lares/draft-home/<draft title>`, page-local, so it stays with the tab: never a saved tiddler and
 * never a field on the draft. The bottom-edge draft notices read it (templates/frame/drafts-list).
 *
 * WHEN IT WRITES. Once as it draws, and at no refresh: a draft drawn in two places at once would otherwise write the note back
 * and forth without end. The first draw writes it; a later draw writes over it only where the editor stands `whole`, so a card
 * turned down to a one-line editor leaves the note at the stop that last showed the words. `story` and `window` come from the
 * variables the frame already holds (`tv-story-list`, `mentatWindow`). A static export writes nothing.
 *
 * A NOTE LEAVES WITH ITS DRAFT. `<$lar-draft-home sweep="yes"/>`, which the list of drafts draws, takes every note whose draft
 * has left the store: all of them as it draws, and at each refresh those of the titles that changed. So a save, a cancel or a
 * delete from any road, the core's own included, leaves no note behind, and a later draft of the same title starts clean.
 *
 * THE FOCUS. A notice's press writes `$:/temp/lares/draft-focus` (the draft's title, and `lar-window` for a window's tab). The
 * editor that draws that draft in that place takes the word, as it draws or where it already stands, and puts the caret in the
 * words once the page holds them. The core's `tm-focus-selector` cannot carry this: it looks before the card has unfolded, and
 * the core's editor keeps its words inside a frame of their own.
 *
 * DAM: no clock, no listener; one next tick of the page, to focus what has just drawn.
 */
export const DRAFT_HOME = "$:/temp/lares/draft-home/", DRAFT_FOCUS = "$:/temp/lares/draft-focus";

declare const $tw: { browser?: unknown; utils: { nextTick(run: () => void): void } };
interface Dom { closest?(selector: string): Dom | null; querySelector?(selector: string): Dom | null; focus?(): void; contentDocument?: Dom | null }

/** Put the caret in the words: the framed editor's own textarea first, since its plain textarea stands hidden beside the frame. */
function focusWords(from: Dom): void {
  const scope = from.closest?.(".lar-ahu-edit, .tc-tiddler-frame") ?? from;
  const framed = scope.querySelector?.("iframe.tc-edit-texteditor-body");
  const box = framed ? framed.contentDocument?.querySelector?.("textarea")
    : scope.querySelector?.("textarea.tc-edit-texteditor-body, input.lar-edit-grain-line");
  framed?.focus?.();
  box?.focus?.();
}

interface Fields { [name: string]: unknown }
interface Self {
  parentDomNode: unknown;
  wiki: { getTiddler(title: string): { fields: Fields } | undefined; addTiddler(fields: Fields): void; deleteTiddler(title: string): void; filterTiddlers(filter: string): string[] };
  sweep(titles: readonly string[]): void;
  takeFocus(): void;
  initialise(parseTreeNode: unknown, options: unknown): void;
  computeAttributes(): void;
  getAttribute(name: string, fallback?: string): string;
  getVariable(name: string): string | undefined;
}

declare const require: (id: string) => { widget: new () => object };
const hostRequire = (globalThis as { require?: typeof require }).require ?? require;
const Widget = hostRequire("$:/core/modules/widgets/widget.js").widget;

const DraftHome = function (this: Self, parseTreeNode: unknown, options: unknown): void { this.initialise(parseTreeNode, options); };
DraftHome.prototype = new Widget();

const methods: ThisType<Self> & Record<string, unknown> = {
  render(parent: unknown) {
    this.parentDomNode = parent;
    this.computeAttributes();
    if (this.getAttribute("sweep", "") === "yes") { this.sweep(this.wiki.filterTiddlers(`[prefix[${DRAFT_HOME}]removeprefix[${DRAFT_HOME}]]`)); return; }
    this.takeFocus();
    const draft = this.getAttribute("draft", ""), card = this.getAttribute("card", "");
    if (draft === "" || card === "" || this.getVariable("tv-config-static") === "yes") return;
    const title = DRAFT_HOME + draft, held = this.wiki.getTiddler(title)?.fields;
    if (held && this.getAttribute("whole", "") !== "yes") return;
    const window = this.getVariable("mentatWindow") ?? "", band = this.getAttribute("band", "");
    const note: Record<string, string> = {
      "lar-where": window !== "" ? "window" : band !== "" ? "band" : "river",
      "lar-card": card,
      "lar-aperture": this.getAttribute("stop", "arc"),
      "lar-story": this.getVariable("tv-story-list") || "$:/StoryList",
      ...(band !== "" ? { "lar-band": band } : {}),
      ...(window !== "" ? { "lar-window": window } : {}),
    };
    const same = held && Object.keys(held).filter((name) => name.startsWith("lar-")).length === Object.keys(note).length
      && Object.entries(note).every(([name, value]) => held[name] === value);
    if (!same) this.wiki.addTiddler({ title, ...note });
  },
  sweep(titles: readonly string[]) {
    for (const draft of titles) {
      if (this.wiki.getTiddler(DRAFT_HOME + draft) && !this.wiki.getTiddler(draft)) this.wiki.deleteTiddler(DRAFT_HOME + draft);
    }
  },
  takeFocus() {
    const asked = this.wiki.getTiddler(DRAFT_FOCUS)?.fields;
    if (!asked || asked["text"] !== this.getAttribute("draft", "") || String(asked["lar-window"] ?? "") !== (this.getVariable("mentatWindow") ?? "")) return;
    this.wiki.deleteTiddler(DRAFT_FOCUS);
    const from = this.parentDomNode as Dom;
    if ($tw.browser) $tw.utils.nextTick(() => focusWords(from));
  },
  refresh(changed: Record<string, unknown>) {
    if (this.getAttribute("sweep", "") === "yes") { this.sweep(Object.keys(changed)); return false; }
    if (Object.hasOwn(changed, DRAFT_FOCUS)) this.takeFocus();
    return false;
  },
};
Object.assign(DraftHome.prototype, methods);

export { DraftHome as "lar-draft-home" };
