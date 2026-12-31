/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/save-cuts-sections
type: application/javascript
module-type: startup
\*/
/**
 * save-cuts-sections: A TYPED PAGE CUTS ITS SECTIONS. A carrier arriving through the deserializer lands as a page and one tiddler
 * per section; a memetic page typed in the editor landed whole. Here the check mark's hook hands the page to the deserializer's
 * own cutter (`splitBodyTiddler`): each section lands as its own tiddler, and the page keeps a call to it.
 *
 * AT ARRIVAL TOO. TiddlyWiki's import (a JSON file, a paste, a drag from another wiki) lands each tiddler through
 * `th-importing-tiddler` and never through the check mark; the same cutter hears that hook, so a memetic page that arrives with
 * its sections inside its text lands cut (lar:///ha.ka.ba/kina/an-uncut-meme-draws-empty-sections).
 *
 * AND BY KILO, WHERE NO HOOK SPEAKS. A stock TiddlyWiki server takes a save over HTTP, and code calls `addTiddler`, past both hooks.
 * There kilo's `sections` pass hears the page land and hands it to this same cutter. It runs where the wiki's pointer names it, and
 * reads every standing page once as that pointer moves. A house wiki names no such pass: its shore cuts each page on the way in.
 *
 * A WHOLE FILE SAVES AS THE PAGE IT DESCRIBES. A raw draft holds a file's own text, its declaration, header and closing marks
 * included. Where that text's frame reads whole, the deserializer that reads files answers the page, its fields and its sections.
 * The title the save names stands over the header's.
 *
 * WHAT NO CUT CAN HONOUR SAVES AS TYPED: a torn frame, a section never closed, a closing mark with no section, one name on two
 * sections (the second would land over the first one's words). The page keeps every word where its writer put it.
 *
 * WHAT IT LEAVES ALONE. A draft; a page of another type; a page whose text holds no section outside a code fence (the cutter
 * answers no children, and the page lands as typed). A section the new text omits stays: only its own delete removes it. A
 * section whose words read the same takes no write. A section that already stands takes the new words and the fields
 * its text declares, and keeps its other fields; the stamps stay its own.
 *
 * A RENAME IN THE SAME SAVE. `save-takes-sections` hears this hook too and carries the sections beneath the name the page leaves
 * to the name it takes; the two stand in either order. A section the typed text holds leaves the name the page leaves, fields
 * and all, and lands beneath the name it takes, where that module never lands over it. A section the typed text omits waits
 * where it stands for that module to carry it.
 *
 * DAM: no clock, no state. The hook names no wiki, so the draft itself says which store holds it.
 */
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { frameShape } from "@lararium/memetic-frame";
import { STAMP_FIELDS } from "@lararium/mesh/field-form";
import { deserializeCarrier, splitBodyTiddler, uncuttable } from "../deserializer.js";
import { KILO_POINTER } from "../kilo-place.js";
import type { KiloPass } from "./kilo.js";

type Fields = Readonly<Record<string, unknown>>;
interface Saved { readonly fields: Fields }
interface Store { filterTiddlers(filter: string): string[]; getTiddler(title: string): Saved | undefined; addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void }

declare const $tw: {
  readonly wiki: Store;
  lares?: { kiloPasses?: KiloPass[]; readonly wikis?: { list(): ReadonlyArray<{ readonly wiki: Store }> } };
  readonly hooks: { addHook(name: "th-saving-tiddler" | "th-importing-tiddler", hear: (next: Saved, draft?: Saved) => Saved): void };
  readonly Tiddler: new (...parts: unknown[]) => Saved;
};

/** The pass's name in a kilo pointer's `passes`. */
export const SECTIONS_PASS = "sections";

export const name = "lararium-save-cuts-sections";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  const cut = (next: Saved, draft?: Saved): Saved => {
    const title = String(next.fields["title"] ?? ""), text = next.fields["text"];
    if (next.fields["type"] !== CARRIER_TYPE || typeof text !== "string" || next.fields["draft.of"] !== undefined || title === "") return next;
    const mark = title.indexOf("#"), root = mark < 0 ? title : title.slice(0, mark);
    const whole = mark < 0 && frameShape(text).kind === "framed" ? deserializeCarrier(text, { title }).records : undefined;
    if (whole === undefined && uncuttable(text) !== null) return next;
    const { parent, children } = whole ? { parent: whole[0]!, children: whole.slice(1) }
      : splitBodyTiddler(root, mark < 0 ? "" : title.slice(mark), text, next.fields as Record<string, string>);
    if (whole === undefined && children.length === 0) return next;
    const wiki = draft === undefined ? $tw.wiki
      : [$tw.wiki, ...($tw.lares?.wikis?.list() ?? []).map((one) => one.wiki)].find((one) => one.getTiddler(String(draft.fields["title"])) === draft) ?? $tw.wiki;
    // A rename rides this save: a section the typed text holds leaves the name the page leaves, with its fields, for the name it takes.
    const from = String(draft?.fields["draft.of"] ?? "").trim(), renamed = from !== "" && from !== title && !from.includes("#") && mark < 0;
    for (const child of children) {
      const at = String(child["title"] ?? ""), left = renamed ? from + at.slice(root.length) : "";
      const stands = wiki.getTiddler(at)?.fields ?? (renamed ? wiki.getTiddler(left)?.fields : undefined);
      const moves = stands !== undefined && stands["title"] !== at;
      // A section that says what stands takes no write. One that differs leaves naming its own beginning, and the merge weighs it.
      const said = stands === undefined ? child : Object.fromEntries(Object.entries(child).filter(([name, value]) => !STAMP_FIELDS.has(name) && (name !== "type" || value !== CARRIER_TYPE)));
      if (stands !== undefined && !moves && Object.entries(new $tw.Tiddler(said).fields).every(([name, value]) => String(stands[name]) === String(value))) continue;
      wiki.addTiddler(new $tw.Tiddler(stands ?? {}, said, { title: at }, moves && typeof stands["uri-path"] === "string" && at.startsWith("lar:///") ? { "uri-path": at.slice("lar:///".length) } : {}));
      if (moves) wiki.deleteTiddler(left);
    }
    return new $tw.Tiddler(next, whole ? parent : { text: parent["text"] }, { title });
  };
  $tw.hooks.addHook("th-saving-tiddler", cut);
  // An import lands each tiddler through its own hook and names no draft: the page arrives in the page's own store.
  $tw.hooks.addHook("th-importing-tiddler", (next) => cut(next));
  const passes = (($tw.lares ??= {}).kiloPasses ??= []);
  if (passes.some((pass) => pass.name === SECTIONS_PASS)) return;
  const carrier = (title: string): boolean => $tw.wiki.getTiddler(title)?.fields["type"] === CARRIER_TYPE;
  passes.push({
    name: SECTIONS_PASS,
    hears: (titles) => titles.some((title) => title === KILO_POINTER || carrier(title)),
    run: (_view, titles) => {
      for (const title of titles.includes(KILO_POINTER) ? $tw.wiki.filterTiddlers(`[type[${CARRIER_TYPE}]]`) : titles.filter(carrier)) {
        const stands = $tw.wiki.getTiddler(title)!, page = cut(stands);
        // The page lands last, so no reader meets a call before the section it names. A page that holds no section comes back as it stood.
        if (page !== stands) $tw.wiki.addTiddler(page);
      }
    },
  });
}
