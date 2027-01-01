/**
 * navigate-landing — where a navigation that carries an address lands, read through the mesh's one fold (`foldAddressParams`): an
 * address that names this wiki, by the word it runs under, opens its hostless title. Any other address goes whole to the page's route door,
 * which reads the face's own names book where it rests. A wiki holds no copy of that book: a shared wiki's pages could list it
 * (lar:///ha.ka.ba/memory/forge/design/a-wiki-asks-and-holds-no-copy). A title outside the address grammar reads as written in the wiki the person stands in
 * (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads).
 *
 * DAM: no clock, no state; a wiki knows the one word it runs under.
 */
import { DAEMON_WORD, foldAddressParams } from "@lararium/mesh/address-fold";
import { bookReader } from "@lararium/mesh/book-reader";

/** Where a navigation lands: a title of this wiki, an address the vessel reads, or why no record opens. */
export type Landing = { readonly to: string } | { readonly elsewhere: string } | { readonly refused: string; readonly detail: string };

/** The space word the island's own wiki holds in the book: the door's blank, or the word the glass stood under. */
const DOOR_SPACE = "default";
/** What this wiki cannot settle alone: the address names a place, and the face's book says whether one stands there. */
const PAST_THIS_WIKI: ReadonlySet<string> = new Set(["address-out-of-reach", "address-owner-unknown"]);

export function landingOf(title: string, here: string = DOOR_SPACE): Landing {
  const folded = foldAddressParams({ title }, bookReader({ mine: null, house: [here] }));
  if (folded.refusal !== undefined) return PAST_THIS_WIKI.has(folded.refusal.reason) ? { elsewhere: title.trim() } : { refused: folded.refusal.reason, detail: folded.refusal.detail };
  const recipe = folded.params["recipe"];
  // The fold spells the worn face's own wiki as the door's blank, so that word stays only for a link that sits in the face's wiki.
  const inFace = here === DOOR_SPACE || here === DAEMON_WORD;
  return recipe === undefined || recipe === "" || recipe === here || (recipe === DOOR_SPACE && inFace) ? { to: String(folded.params["title"]) } : { elsewhere: title.trim() };
}
