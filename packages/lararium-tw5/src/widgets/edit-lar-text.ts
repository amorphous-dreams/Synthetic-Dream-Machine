/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/edit-lar-text
type: application/javascript
module-type: widget
\*/
/**
 * edit-lar-text — the text box of a meme's draft: a page's calls to its own sections read `#/slot` in the box, and the draft
 * holds each one's whole `lar:` address (lar:///ha.ka.ba/memory/rulings/a-meme-reads-like-its-file).
 *
 * The core routes a type to its editor by `$:/config/EditorTypeMappings/<type>`; the carrier type names this one. The widget
 * comes from the core's own factory with the core's own engines, so the toolbar, focus, drops and heights stay the core's. One
 * method turns: `getEditInfo`, the single place the factory reads the field for the box and hands back the writer for it.
 * `callsShort` fills the box, `callsWhole` writes the draft (`meme-ast/ahu-scan.ts`), so the box, the file and the store share
 * one spelling law.
 *
 * TYPING HOLDS STEADY. The core's engine rewrites a box only while nobody types in it, so the caret rests where the hand left
 * it however far the draft's length stands from the box's. A person who types this page's whole address reads `#/slot` there
 * once the box loses focus and the draft next changes.
 *
 * WHICH PAGE. `draft.title` names it (the title a save takes), then `draft.of`, then the tiddler's own title. A new
 * `draft.title` moves the draft's own calls to the new page as the title changes, on the store's change event: the core holds a
 * draft's screen refresh back while a person types, and a save may arrive inside that wait. A title no call can name (`lar:`
 * half typed, a plain title) leaves the calls at the last page that could.
 */
import { leaveTheWalk } from "../leave-the-walk.js";
import { callsShort, callsWhole } from "../meme-ast/ahu-scan.js";

// TW5's evalGlobal injects require as a direct function parameter.
declare const require: (id: string) => Record<string, unknown>;

/** A `require` installed on the global wins (a test's stub), else TW5's own parameter. */
const hostRequire = (globalThis as { require?: typeof require }).require ?? require;

interface EditInfo { value: string; type: string; update(value: string): void }
type Changes = Record<string, unknown>;
interface EditWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addEventListener(type: "change", listener: (changes: Changes) => void): void;
  removeEventListener(type: "change", listener: (changes: Changes) => void): void;
}
interface EditText {
  wiki: EditWiki;
  editTitle: string;
  editField: string;
  editIndex?: string;
  getEditInfo(): EditInfo;
  render(parent: unknown, nextSibling: unknown): void;
  onDestroy(): void;
  /** The title the draft's own calls stand spelled under. */
  callsUnder?: string | undefined;
  hearing?: { wiki: EditWiki; listener: (changes: Changes) => void } | undefined;
}
type EditTextClass = { new (parseTreeNode: unknown, options: unknown): EditText; prototype: EditText };

const makeEditor = hostRequire("$:/core/modules/editor/factory.js")["editTextWidgetFactory"] as (toolbar: unknown, plain: unknown) => EditTextClass;
const EditLarTextWidget = makeEditor(
  hostRequire("$:/core/modules/editor/engines/framed.js")["FramedEngine"],
  hostRequire("$:/core/modules/editor/engines/simple.js")["SimpleEngine"],
);
const core = { getEditInfo: EditLarTextWidget.prototype.getEditInfo, render: EditLarTextWidget.prototype.render, onDestroy: EditLarTextWidget.prototype.onDestroy };

const CALL = "<<~ kahea ahu slot=`#/a`>>";
/** Whether a call can name `title`'s page and read back to its slot: the pair itself answers. */
function namesPage(title: string): boolean {
  const whole = callsWhole(title, CALL);
  return whole !== CALL && callsShort(title, whole) === CALL;
}

/** The titles a box may read its page from, first the one a save would take. */
function pageTitles(wiki: EditWiki, title: string): string[] {
  const fields = wiki.getTiddler(title)?.fields ?? {};
  return [fields["draft.title"], fields["draft.of"], title].map((name) => String(name ?? "").trim()).filter(namesPage);
}

EditLarTextWidget.prototype.getEditInfo = function (this: EditText): EditInfo {
  const info = core.getEditInfo.call(this);
  if (this.editIndex || this.editField !== "text") return info;
  const page = (this.callsUnder ??= pageTitles(this.wiki, this.editTitle)[0]);
  if (page === undefined) return info;
  return { ...info, value: callsShort(page, info.value), update: (typed) => { const whole = callsWhole(page, typed); if (whole !== info.value) info.update(whole); } };
};

/** The draft's title moved: its own calls follow to the page the title names now. */
function follow(widget: EditText): void {
  const { wiki, editTitle } = widget, draft = wiki.getTiddler(editTitle);
  const next = String(draft?.fields["draft.title"] ?? "").trim(), last = widget.callsUnder;
  if (next === last || !namesPage(next)) return;
  const { value, update } = core.getEditInfo.call(widget);
  widget.callsUnder = next;
  const moved = callsWhole(next, last === undefined ? value : callsShort(last, value));
  if (moved !== value) update(moved);
}

function unhear(widget: EditText): void {
  if (widget.hearing) leaveTheWalk(widget.hearing.wiki, widget.hearing.listener);
  widget.hearing = undefined;
}

EditLarTextWidget.prototype.render = function (this: EditText, parent: unknown, nextSibling: unknown): void {
  unhear(this);
  this.callsUnder = undefined;
  core.render.call(this, parent, nextSibling);
  if (this.editIndex || this.editField !== "text") return;
  const listener = (changes: Changes): void => { if (this.hearing?.listener === listener && this.editTitle in changes) follow(this); };
  this.wiki.addEventListener("change", listener);
  this.hearing = { wiki: this.wiki, listener };
};

EditLarTextWidget.prototype.onDestroy = function (this: EditText): void {
  unhear(this);
  core.onDestroy.call(this);
};

export { EditLarTextWidget as "edit-lar-text" };
