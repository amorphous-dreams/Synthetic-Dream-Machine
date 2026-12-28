/*\
title: lar:///ha.ka.ba/lararium/tw5/widgets/rename-forwards
type: application/javascript
module-type: widget-subclass
\*/
/**
 * rename-forwards: A TICKED RENAME LEAVES A FORWARDER. The core's navigator saves a draft under its new title, relinks what names the former
 * one where the relink box stands ticked, and deletes the page it came from. This reading of the navigator runs that code unchanged, then lays the
 * forwarder the rename door lays (`forwarderAt`) at the address the page left. Unticked, that address stays empty, as the core leaves it.
 *
 * Four addresses take none: a page that never stood, a section (its page's forwarder answers), a system title (the engine would read the
 * forwarder as the setting), and one where a plugin's shadow answers. A new title holding three backticks fits no forwarder either.
 *
 * DAM: no clock, no listener, no state.
 */
import { isFragmentTitle } from "@lararium/mesh/family";
import { forwarderAt } from "../relink-caught.js";

// TW5's evalGlobal injects require as a direct function parameter.
declare const require: (id: string) => Record<string, { prototype: Navigator }>;

interface SaveEvent { readonly param?: string; readonly tiddlerTitle?: string }
interface Navigator {
  wiki: {
    getTiddler(title: string): { readonly fields: Readonly<Record<string, unknown>> } | undefined;
    tiddlerExists(title: string): boolean;
    addTiddler(fields: Record<string, unknown>): void;
    getCreationFields(): Record<string, unknown>;
    getModificationFields(): Record<string, unknown>;
  };
  initialise(parseTreeNode: unknown, options: unknown): void;
  getAttribute(name: string, fallback: string): string;
  handleSaveTiddlerEvent(event: SaveEvent): boolean;
}

const hostRequire = (globalThis as { require?: typeof require }).require ?? require;
const core = hostRequire("$:/core/modules/widgets/navigator.js")["navigator"]!.prototype;

const RenameForwards = function (this: Navigator, parseTreeNode: unknown, options: unknown): void { this.initialise(parseTreeNode, options); };

const methods: Partial<Navigator> & ThisType<Navigator> = {
  handleSaveTiddlerEvent(event) {
    const { wiki } = this, draft = wiki.getTiddler(event.param || event.tiddlerTitle || "")?.fields;
    const from = String(draft?.["draft.of"] ?? "").trim(), to = String(draft?.["draft.title"] ?? "").trim();
    const forwards = from !== to && wiki.tiddlerExists(from) && this.getAttribute("relinkOnRename", "no").toLowerCase().trim() === "yes"
      && !from.startsWith("$:/") && !isFragmentTitle(from) && !to.includes("```");
    const answer = core.handleSaveTiddlerEvent.call(this, event);
    // A person who declines the overwrite keeps the page as it stood, and a shadow beneath it answers for itself.
    if (forwards && wiki.tiddlerExists(to) && wiki.getTiddler(from) === undefined) {
      wiki.addTiddler({ ...wiki.getCreationFields(), ...wiki.getModificationFields(), ...forwarderAt(from, to) });
    }
    return answer;
  },
};

export const baseClass = "navigator";
export { RenameForwards as constructor, methods as prototype };
