/**
 * crossing/papalohe: THE CROSSING'S PURE SHAPES, read by kilo's `wire` pass (`papalohe-wires.ts`), the papalohe wire's leg between wikis
 * (lar:///ha.ka.ba/lares/api/pono/papalohe#/delivery, lar:///ha.ka.ba/lares/api/pono/reaction-graph#/yin-collapse-target
 * "Cross-island boundary (noi)").
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * THE TRIAD CARRIES THE CROSSING (lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one #triad), granted in every wiki. Papalohe
 * names an island target (`to=lar://<island>/<path>`); Kilo's `wire` pass hears the Nalu wave of the source, lands ONE msg HERE
 * under the target's local address carrying `place` (the island word), and in the same pass fires the one noi verb: a
 * `tm-verse-event` carrying `tiddler-put` (`recipe` the space the island book reads for that word, `title` the msg's own, `fields`
 * the msg's fields and `from-space`, this wiki's own word), which the island kernel posts as `IslandMsg_Event`, the vessel places
 * on its `VerbDispatcher`, and the far space hears as its own wave.
 *
 * THE RECEIPT READS ARRIVAL. The fire lays `fired` (the head it carried) and nothing more: a fire claims no arrival. The far space's
 * own `wire` pass hears the arrived msg (its record standing there, carrying `from-space`), and answers home over the same road:
 * one `tiddler-put` into the space the book reads for `from-space`, landing the RECEIPT (`<msg>/crossed`, its one field `crossed`,
 * the head that arrived), and lays `answered` on its own copy. The origin's own `wire` pass hears the receipt and lays `crossed` on
 * its msg, in its own engine (`landReceipts`). So `crossed` stands only where the far record stood; a msg reading `fired` alone
 * names a fire with no arrival heard. A word the book binds no space to lays `unreached` (`<island> @ <head>`) aloud and fires
 * nothing.
 *
 * WHY THE RECEIPT CROSSES AS ITS OWN RECORD (noi.lands.the-far-record, traced on a real vessel): the answer's put runs against the
 * placing island's replica of the origin's working layer, which the origin's msg may not have reached yet. A put onto the msg's
 * own title then CREATED `{title, crossed}` while the origin's engine created its msg: two creators of one key, one object won
 * whole, and either `fired` or `crossed` vanished. The receipt has one creator (the far space), and the msg one writer (its own
 * wiki): causes cross, derivations stay (lar:///ha.ka.ba/memory/forge/causes-cross-derivations-stay).
 *
 * The word names a SPACE by its recipe name (`default` the worn face's wiki, `forge` the forge's) and reads through the ONE island
 * book, whose labels rest as records in each wiki (`@lararium/mesh` `islandBookOfRecords`), never as a realm. It imports the
 * address grammar's word shapes alone (`realm-prefix`, a leaf).
 */
import { HANDLE_SOURCE, OWNER_SOURCE, WIKI_WORD_SOURCE } from "../realm-prefix.js";

/** The event a verb leg fires at wiki scope; the island kernel's consumer posts it across the island boundary. */
export const VERSE_EVENT = "tm-verse-event";
/** The listenable the crossing fires under. */
export const CROSS_LISTENABLE = "papalohe-cross";
/** The listenable an arrival's answer home fires under. */
export const ARRIVAL_LISTENABLE = "papalohe-arrived";
/** The field an arrived msg carries: the origin's own space word, where its answer goes home. */
export const FROM_SPACE = "from-space";
/** The verb the far wiki answers with. */
export const CROSS_VERB = "tiddler-put";
/** The segment every papalohe msg title carries (`papalohe-wires.ts` `PAPALOHE_MSG_SEGMENT`, repeated so this module loads no wires). */
const MSG_SEGMENT = "/msg/";
/** The suffix an arrival's receipt rests under, beside the origin's msg: `<msg title>/crossed`. */
export const RECEIPT_SUFFIX = "/crossed";
/** The receipt title an origin's msg takes its arrival under. */
export const receiptTitleOf = (msgTitle: string): string => `${msgTitle}${RECEIPT_SUFFIX}`;
/** The origin's msg a receipt answers, or null where the title names no receipt. */
export const msgOfReceipt = (title: string): string | null =>
  title.startsWith("lar:///") && title.includes(MSG_SEGMENT) && title.endsWith(RECEIPT_SUFFIX) ? title.slice(0, -RECEIPT_SUFFIX.length) : null;
/**
 * The msg fields the far wiki takes; the pass's own receipts (`fired`, `crossed`), the clock stamps and `place` stay home. The msg
 * ARRIVES with no `place`: `place` names where a hand stands to run it, and the far wiki stands there now, so its own `wire` pass
 * crosses nothing onward (a carried `place` read there would cross the msg again, into the very wiki that holds it).
 */
const CARRIED = ["msg-from", "msg-to", "listenable", "subscribable", "caused-by"] as const;
/**
 * THE CARRY CROSSES WHOLE (lar:///ha.ka.ba/memory/rulings/msg-carries-whole-words): a wire's `carry` (a one-shot msg's `note` and `about`, any
 * standing wire's own fields) rides the msg beside the shape, so every other string field the msg holds crosses with it. These
 * stay home: the title and text (the verb names the title; a msg carries no text), `place`, the pass's receipts, the clock
 * stamps, and `from-space`, which only this wiki's own word sets.
 */
const STAYS_HOME: ReadonlySet<string> = new Set(["title", "text", "place", "fired", "crossed", "unreached", "answered", "unanswered", "created", "modified", "revision", "bag", "from-space"]);

/** The verse event one crossing fires: the verb leg's shape, as the reaction router's `lares-dispatch` summon fires it. */
export interface CrossingEvent {
  readonly uri: string;
  readonly listenable: typeof CROSS_LISTENABLE | typeof ARRIVAL_LISTENABLE;
  readonly verb: typeof CROSS_VERB;
  readonly fromUri: string;
  readonly origin: "content";
  readonly args: { readonly recipe: string; readonly title: string; readonly fields: Readonly<Record<string, string>> };
}

/** The island book's read: the space (recipe) an island word reaches on this vessel, or null where it reaches none. */
export type SpaceOf = (island: string) => string | null;

/** The place an address names, up to its first slash. A session form (`alias:grant@host`) carries a colon the last part refuses, so it matches nowhere.
 *  Each name reads by the address grammar's own shapes, so no letter that grammar takes slips past here. */
const NAMES_A_PLACE = new RegExp(`(?<![\\w:/.-])(?:(${OWNER_SOURCE}):)?lar://((?:${HANDLE_SOURCE}@)?(?:${WIKI_WORD_SOURCE})?)(?=/)`, "gi");
/**
 * A PET NAME STAYS HOME (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username): each address in words that
 * leave speaks the wiki's own word where the writer wrote a name out of their book, so it opens there and tells nobody what they call it.
 * The writer's copy keeps their word. An address the book reaches nowhere crosses as written, and so does one that leads to the
 * reader's private wiki (`default`), since that word would open the far reader's own. A capital names the same place, so the book
 * hears small letters.
 */
export const addressesLeaving = (words: string, spaceOf: SpaceOf): string => words.replace(NAMES_A_PLACE, (whole: string, owner: string | undefined, word: string) => {
  const wiki = word || owner;
  if (wiki === undefined) return whole;
  const space = spaceOf((owner === undefined ? wiki : `${owner}:${wiki}`).toLowerCase());
  return space === null || space === "default" || space === (owner ?? wiki) ? whole : `lar://${space}`;
});

/** The receipt an unreached crossing lays: the island and the head it refused. */
export const unreachedMark = (island: string, head: string): string => `${island} @ ${head}`;

/**
 * IRIS-SPRITE'S DOMAIN: the crossing one record asks: null where it asks none (not a papalohe msg naming `msg-to`, `caused-by` and `place`, or a receipt
 * already names its head: `fired`, `crossed` or `unreached`); `{ unreached }` where the book reaches no space for its island; else
 * the verse event, carrying `from-space` where this wiki knows its own word (`here`). Pure.
 */
export function crossingAsk(title: string, fields: Readonly<Record<string, unknown>> | undefined, spaceOf: SpaceOf, here?: string | null): CrossingEvent | { readonly unreached: string } | null {
  if (!fields || !title.startsWith("lar:///") || !title.includes(MSG_SEGMENT)) return null;
  const place = fields["place"], head = fields["caused-by"], to = fields["msg-to"];
  if (typeof place !== "string" || !place || typeof head !== "string" || !head || typeof to !== "string" || !to) return null;
  if (fields["fired"] === head || fields["crossed"] === head || fields["unreached"] === unreachedMark(place, head)) return null;
  const space = spaceOf(place);
  if (!space) return { unreached: unreachedMark(place, head) };
  const carried: Record<string, string> = {};
  for (const k of CARRIED) if (typeof fields[k] === "string" && fields[k] !== "") carried[k] = k === "msg-from" ? addressesLeaving(fields[k] as string, spaceOf) : fields[k] as string;
  for (const [k, v] of Object.entries(fields)) if (!(k in carried) && !STAYS_HOME.has(k) && typeof v === "string" && v !== "") carried[k] = addressesLeaving(v, spaceOf);
  if (here) carried[FROM_SPACE] = here;
  return { uri: title, listenable: CROSS_LISTENABLE, verb: CROSS_VERB, fromUri: title, origin: "content", args: { recipe: space, title, fields: carried } };
}

/**
 * THE ARRIVAL'S ANSWER HOME, in Iris-Sprite's domain: an arrived msg (a papalohe msg carrying `from-space` and `caused-by`, and no `place`) answers its
 * origin once per head: the verse event landing the receipt (`<msg>/crossed`, `crossed` the head), in the space the book reads for
 * `from-space`. A receipt never answers (it carries no `from-space`).
 * Null where the record asks none or its `answered` already names its head; `{ unanswered }` where the book binds no space to the
 * origin's word. Pure.
 */
export function arrivalAnswer(title: string, fields: Readonly<Record<string, unknown>> | undefined, spaceOf: SpaceOf): CrossingEvent | { readonly unanswered: string } | null {
  if (!fields || !title.startsWith("lar:///") || !title.includes(MSG_SEGMENT) || msgOfReceipt(title) !== null) return null;
  const from = fields[FROM_SPACE], head = fields["caused-by"];
  if (typeof from !== "string" || !from || typeof head !== "string" || !head || (typeof fields["place"] === "string" && fields["place"] !== "")) return null;
  if (fields["answered"] === head || fields["unanswered"] === unreachedMark(from, head)) return null;
  const space = spaceOf(from);
  if (!space) return { unanswered: unreachedMark(from, head) };
  return { uri: title, listenable: ARRIVAL_LISTENABLE, verb: CROSS_VERB, fromUri: title, origin: "content", args: { recipe: space, title: receiptTitleOf(title), fields: { crossed: head } } };
}
