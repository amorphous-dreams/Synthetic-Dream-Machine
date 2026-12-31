/**
 * navigate-landing — where a navigation that carries an address lands, read through the mesh's one fold (`foldAddressParams`): an
 * address that names this wiki opens its hostless title, any other address goes whole to the vessel, whose book names every wiki it
 * opens (`openAddress`), and a title outside the address grammar reads as written in the wiki the person stands in
 * (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads).
 *
 * DAM: no clock, no state; the wiki's own island labels spell the words this wiki answers to.
 */
import { DAEMON_WORD, foldAddressParams } from "@lararium/mesh/address-fold";
import { ISLAND_LABELS_FILTER, ISLAND_LABEL_PREFIX, islandBookOfRecords } from "@lararium/mesh/spirit-summons";

export interface NavWiki {
  filterTiddlers(filter: string): string[];
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
}

/** Where a navigation lands: a title of this wiki, an address the vessel reads, or why no record opens. */
export type Landing = { readonly to: string } | { readonly elsewhere: string } | { readonly refused: string; readonly detail: string };

/** The space word the island's own wiki holds in the book: the door's blank, or the word the glass stood under. */
const DOOR_SPACE = "default";
/** What this wiki's own labels cannot settle: the address names a place, and the vessel's book says whether one stands there. */
const PAST_THIS_WIKI: ReadonlySet<string> = new Set(["address-out-of-reach", "address-owner-unknown"]);

export function landingOf(wiki: NavWiki, title: string, here: string = DOOR_SPACE): Landing {
  const labels = wiki.filterTiddlers(ISLAND_LABELS_FILTER).map((t) => wiki.getTiddler(t)?.fields ?? {});
  // The wiki the glass stands in names itself to the book even where no label record rests, and a realm's own wiki bears its name.
  if (here !== DOOR_SPACE && !labels.some((l) => l["space"] === here)) labels.push({ title: `${ISLAND_LABEL_PREFIX}worn/${here}`, owner: "worn", slug: here, petname: here, space: here });
  const book = islandBookOfRecords(labels, here === DOOR_SPACE ? {} : { realms: [{ owner: here, slug: here }] });
  const folded = foldAddressParams({ title }, book);
  if (folded.refusal !== undefined) return PAST_THIS_WIKI.has(folded.refusal.reason) ? { elsewhere: title.trim() } : { refused: folded.refusal.reason, detail: folded.refusal.detail };
  const recipe = folded.params["recipe"];
  // The fold spells the worn face's own wiki as the door's blank, so that word stays only for a link that sits in the face's wiki.
  const inFace = here === DOOR_SPACE || here === DAEMON_WORD;
  const stays = recipe === undefined || recipe === "" || recipe === here || (recipe === DOOR_SPACE && inFace);
  if (stays) return { to: String(folded.params["title"]) };
  // INSIDE A WIKI ANOTHER FACE HANDED OVER a word means what its maker wrote, which the vessel's own book may read otherwise, so the
  // address leaves under the slug this wiki's book settled.
  const settled = book.islandOf(recipe as string)?.group?.kind === "face" || labels.some((l) => l["space"] === here && typeof l["maker"] === "string");
  return { elsewhere: settled ? title.trim().replace(/^(?:[a-z][a-z0-9-]*:)*lar:\/\/[^/]*\//i, `lar://${recipe as string}/`) : title.trim() };
}
