/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/lar-note-rail
type: application/javascript
module-type: widget
\*/
/**
 * lar-note-rail — THE BADGES STAND LEVEL WITH THE WORDS THEY NOTE (lar:///ha.ka.ba/course/notes-rest-beside-the-text).
 *
 * `templates/note/margin` draws the badges and the unfolded notes as this widget's children; wikitext owns what each one says and
 * does, and this widget owns where each one stands. It finds a note's words with the core dynannotate plugin's own text map, so a
 * badge and its tint read the same words.
 *
 *   .lar-note-badge[data-lar-note]   one badge per placed note
 *   .lar-note-aside[data-lar-note]   an unfolded note, or the card of a note being written
 *
 * THREE ACTION STRINGS. `turn` folds or unfolds the note in `note`; it runs where a press lands on noted words. `next` unfolds the
 * one of `notes` after the note that stands unfolded; the count runs it. `fold` folds the note this margin holds unfolded; a press
 * outside the note, its badge and its words runs it, a press on another control among them. The tint lets the pointer through, so a drag starts on noted words as on any others,
 * a link under the tint answers its own press, and this widget reads a plain press by where it lands.
 *
 * WHERE A BADGE STANDS. In the frame's right padding, level with the first line of its words. Badges on one line fan outward and
 * overlap; past three, a count stands for the rest, and each press on it unfolds the next of them. A frame whose
 * padding holds no badge (a narrow screen) seats each badge at the end of its words, small and raised.
 *
 * WHERE AN UNFOLDED NOTE STANDS. Outside the frame's right edge, level with its words, each one below the last, so it covers no
 * text and pushes none. Where the screen holds no room there, the note stands as a sheet along the screen's foot.
 *
 * Everything the widget seats rests out of the page's flow, so a seating never moves what it measures. It seats after each
 * refresh, and when the body, the frame or the window changes size. A document with no screen draws the children unseated.
 */

// TW5's evalGlobal injects require as a direct function parameter.
declare const require: (id: string) => Record<string, unknown>;
/** A `require` installed on the global wins (a test's stub), else TW5's own parameter. */
const hostRequire = (globalThis as { require?: typeof require }).require ?? require;

interface RailWiki { getTiddler(title: string): { fields: Record<string, unknown> } | undefined }
interface WidgetBase {
  wiki: RailWiki;
  document: Document & { isTiddlyWikiFakeDom?: boolean };
  parentDomNode: Node;
  domNodes: Node[];
  initialise(parseTreeNode: unknown, options: unknown): void;
  computeAttributes(): Record<string, boolean>;
  assignAttributes(domNode: Element, options: Record<string, unknown>): void;
  execute(): void;
  getAttribute(name: string, fallback?: string): string;
  makeChildWidgets(): void;
  renderChildren(parent: Node, nextSibling: Node | null): void;
  refreshChildren(changedTiddlers: unknown): boolean;
  invokeActionString(actions: string, triggeringWidget: unknown, event: unknown, variables: Record<string, string>): void;
}
interface Rail extends WidgetBase {
  rail?: HTMLElement;
  /** Lets go of the size observer and the press listener. */
  letGo?: (() => void) | undefined;
  counts?: HTMLElement[];
  seat(): void;
  press(event: MouseEvent): void;
  struck(event: MouseEvent): string | undefined;
}
interface Found { startNode: Node; startOffset: number; endNode: Node; endOffset: number }
type TextMap = { findText(text: string, prefix: string, suffix: string): Found | null };

/** A badge's side, and the room one unfolded note needs beside the frame, in pixels. */
const BADGE = 22, ASIDE = 240;
/** The widest an unfolded note grows, the space around it, and how far each badge of a fan steps from the last. */
const ASIDE_MOST = 340, GAP = 8, STEP = 14;
/** How many badges of one line show before a count stands for the rest. */
const SHOWN = 3;

const Widget = hostRequire("$:/core/modules/widgets/widget.js")["widget"] as new () => WidgetBase;

const NoteRailWidget = function (this: Rail, parseTreeNode: unknown, options: unknown): void {
  this.initialise(parseTreeNode, options);
} as unknown as { new (parseTreeNode: unknown, options: unknown): Rail; prototype: Rail & Record<string, unknown> };

NoteRailWidget.prototype = new Widget() as Rail & Record<string, unknown>;

NoteRailWidget.prototype["render"] = function (this: Rail, parent: Node, nextSibling: Node | null): void {
  this.parentDomNode = parent;
  this.computeAttributes();
  this.execute();
  const rail = this.document.createElement("div");
  rail.className = "lar-note-rail";
  this.assignAttributes(rail, { sourcePrefix: "data-", destPrefix: "data-" });
  parent.insertBefore(rail, nextSibling);
  this.domNodes.push(rail);
  this.rail = rail;
  this.renderChildren(rail, null);
  if (this.document.isTiddlyWikiFakeDom) return;
  (hostRequire("lar:///ha.ka.ba/lararium/tw5/modules/note-landing")["followLandings"] as (store: unknown) => void)(this.wiki);
  this.letGo?.();
  // An observer answers once as it starts, so the first seating reads a page that already stands.
  const watching = new ResizeObserver(() => { this.seat(); }), body = rail.previousElementSibling as HTMLElement | null;
  for (const at of [body, rail.closest(".tc-tiddler-frame"), this.document.documentElement]) if (at) watching.observe(at);
  const press = (event: MouseEvent): void => { this.press(event); };
  // A control stops its own press before the document hears it, so this listener reads the press on its way in.
  this.document.addEventListener("click", press, true);
  this.letGo = () => { watching.disconnect(); this.document.removeEventListener("click", press, true); };
};

NoteRailWidget.prototype["execute"] = function (this: Rail): void { this.makeChildWidgets(); };

NoteRailWidget.prototype["refresh"] = function (this: Rail, changedTiddlers: unknown): boolean {
  this.computeAttributes();
  const turned = this.refreshChildren(changedTiddlers);
  if (!this.document.isTiddlyWikiFakeDom) this.seat();
  return turned;
};

NoteRailWidget.prototype["onDestroy"] = function (this: Rail): void { this.letGo?.(); this.letGo = undefined; };

const textMapOf = (body: Element): TextMap => new (hostRequire("$:/plugins/tiddlywiki/dynannotate/textmap.js")["TextMap"] as new (at: Element) => TextMap)(body);

/** What a badge, an unfolded note and the count hold: a press there belongs to them. */
const OWN = ".lar-note-aside, .lar-note-badge, .lar-note-count";

/** A plain press on noted words turns their note; a press anywhere else outside an unfolded note folds it. */
NoteRailWidget.prototype["press"] = function (this: Rail, event: MouseEvent): void {
  const rail = this.rail, target = event.target as Element | null;
  if (!rail || !target?.closest || !rail.isConnected) return;
  const note = this.struck(event);
  if (note !== undefined) this.invokeActionString(this.getAttribute("turn"), this, event, { note });
  else if (!target.closest(OWN) && rail.querySelector(':scope > .lar-note-badge[aria-expanded="true"]')) this.invokeActionString(this.getAttribute("fold"), this, event, {});
};

/** The note whose words a plain press lands on; where notes overlap, the one with the fewest words. */
NoteRailWidget.prototype["struck"] = function (this: Rail, event: MouseEvent): string | undefined {
  const body = this.rail!.previousElementSibling, target = event.target as Element, selection = this.document.getSelection();
  if (!body?.contains(target) || (selection && !selection.isCollapsed) || target.closest("a, button, input, textarea, select")) return undefined;
  const badges = [...this.rail!.querySelectorAll<HTMLElement>(":scope > .lar-note-badge")];
  if (badges.length === 0) return undefined;
  const map = textMapOf(body);
  // `lar.notes` orders the badges longest words first, so the last one struck holds the fewest.
  return badges.map((badge) => badge.dataset["larNote"] ?? "").filter((note) => linesOf(this.wiki, map, body, note)?.some((r) => event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom)).pop();
};

/** The line boxes of a note's words in a drawn body, or null where the body draws none of them. */
function linesOf(wiki: RailWiki, map: TextMap, body: Element, note: string): DOMRect[] | null {
  const fields = wiki.getTiddler(note)?.fields ?? {};
  const word = (name: string): string => String(fields[name] ?? "");
  const text = word("annotate-text");
  const found = map.findText(text, word("annotate-prefix"), word("annotate-suffix")) ?? map.findText(text, "", "");
  if (!found) return null;
  const range = body.ownerDocument.createRange();
  range.setStart(found.startNode, found.startOffset);
  range.setEnd(found.endNode, found.endOffset);
  const rects = [...range.getClientRects()].filter((r) => r.width > 0);
  return rects.length > 0 ? rects : null;
}

const px = (n: number): string => `${Math.round(n)}px`;
/** What each unfolded note asks for, read against its own rail: how far down its words stand, where its room starts, how wide it runs. */
const wants = new WeakMap<Element, { down: number; across: number; room: number }>();

NoteRailWidget.prototype["seat"] = function (this: Rail): void {
  const rail = this.rail, body = rail?.previousElementSibling;
  if (!rail || !body || !rail.isConnected) return;
  for (const count of this.counts ?? []) count.remove();
  this.counts = [];
  const badges = [...rail.querySelectorAll<HTMLElement>(":scope > .lar-note-badge")], asides = [...rail.querySelectorAll<HTMLElement>(":scope > .lar-note-aside")];
  const frame = rail.closest<HTMLElement>(".tc-tiddler-frame");
  if (badges.length + asides.length > 0) {
    const map = textMapOf(body);
    const origin = rail.getBoundingClientRect(), wide = this.document.documentElement.clientWidth;
    const edge = (frame ?? rail.parentElement!).getBoundingClientRect().right, padding = frame ? parseFloat(getComputedStyle(frame).paddingRight) : 0;
    const margin = padding >= BADGE + 4, start = edge - padding + 4;
    rail.dataset["larBadges"] = margin ? "margin" : "inline";
    /** The right end of the fan each note's badge stands in. */
    const fanEnd = new Map<string, number>();
    const stood = badges.flatMap((badge) => {
      const rects = linesOf(this.wiki, map, body, badge.dataset["larNote"] ?? "");
      badge.hidden = rects === null;
      return rects === null ? [] : [{ badge, at: margin ? rects[0]! : rects[rects.length - 1]! }];
    });
    const lines: Array<{ at: DOMRect; badges: HTMLElement[] }> = [];
    for (const { badge, at } of stood.sort((a, b) => a.at.top - b.at.top || a.at.left - b.at.left)) {
      if (!margin) {
        badge.style.zIndex = "";
        badge.style.top = px(at.top - origin.top - 7);
        badge.style.left = px(Math.min(at.right, wide - 16) - origin.left - 2);
        continue;
      }
      const line = lines.find((l) => Math.abs(l.at.top - at.top) < l.at.height / 2);
      if (line) line.badges.push(badge); else lines.push({ at, badges: [badge] });
    }
    for (const { at, badges: fan } of lines) {
      // The count stands clear of the last badge, so its figure reads whole.
      const many = fan.length > SHOWN, steps = Math.min(fan.length, SHOWN) - 1, tail = many ? BADGE + 2 : 0;
      const step = steps < 1 ? 0 : Math.max(5, Math.min(STEP, (wide - start - BADGE - tail) / steps));
      const top = px(at.top + at.height / 2 - BADGE / 2 - origin.top), left = (i: number): string => px(start + i * step - origin.left);
      fan.forEach((badge, i) => {
        badge.hidden = i >= SHOWN;
        badge.style.top = top; badge.style.left = left(i); badge.style.zIndex = String(SHOWN + 1 - i);
        fanEnd.set(badge.dataset["larNote"] ?? "", start + steps * step + BADGE + tail);
      });
      if (!many) continue;
      const count = this.document.createElement("button"), notes = fan.slice(SHOWN).map((b) => `[[${b.dataset["larNote"] ?? ""}]]`).join(" ");
      count.className = "lar-note-count";
      count.textContent = `+${fan.length - SHOWN}`;
      count.setAttribute("aria-label", `Unfold the next of ${fan.length - SHOWN} more notes on this line`);
      count.style.top = top; count.style.left = px(start + steps * step + tail - origin.left);
      count.addEventListener("click", (event) => { event.stopPropagation(); this.invokeActionString(this.getAttribute("next"), this, event, { notes }); });
      rail.appendChild(count);
      this.counts.push(count);
    }
    for (const aside of asides) {
      const note = aside.dataset["larNote"] ?? "", words = linesOf(this.wiki, map, body, note)?.[0] ?? body.getBoundingClientRect();
      const left = Math.max(edge, fanEnd.get(note) ?? 0) + GAP;
      wants.set(aside, { down: words.top - origin.top, across: left - origin.left, room: wide - left - GAP });
    }
  }
  stack(frame?.parentElement ?? rail.parentElement!);
};

/** Stand every unfolded note of a river beside its words, each one below the last; those with no room line the screen's foot. */
function stack(river: Element): void {
  const asides = [...river.querySelectorAll<HTMLElement>(".lar-note-aside")].flatMap((aside) => {
    const want = wants.get(aside);
    if (!want) return [];
    const from = aside.parentElement!.getBoundingClientRect().top;
    return [{ aside, want, from, level: from + want.down }];
  });
  let below = -Infinity, foot = 0;
  for (const { aside, want, from, level } of asides.sort((a, b) => a.level - b.level)) {
    const sheet = want.room < ASIDE;
    aside.classList.toggle("lar-note-sheet", sheet);
    aside.style.width = sheet ? "" : px(Math.min(want.room, ASIDE_MOST));
    aside.style.left = sheet ? "" : px(want.across);
    if (sheet) {
      aside.style.top = "";
      aside.style.bottom = px(foot);
      foot += aside.offsetHeight;
      continue;
    }
    const top = Math.max(level, below);
    aside.style.bottom = "";
    aside.style.top = px(top - from);
    below = top + aside.offsetHeight + GAP;
  }
}

export { NoteRailWidget as "lar-note-rail" };
