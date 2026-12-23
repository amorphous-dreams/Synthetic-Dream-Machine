/**
 * navigate-landing — where a navigation that carries an address lands, read through the mesh's one fold (`foldAddressParams`): an
 * address that names this wiki opens its hostless title, another wiki of the worn face names that wiki to walk to, and a title outside the
 * address grammar reads as written in the wiki the person stands in (lar:///ha.ka.ba/course/the-glass-speaks-the-address).
 *
 * DAM: no clock, no state; the wiki's own island labels spell the book.
 */
import { foldAddressParams } from "@lararium/mesh/address-fold";
import { ISLAND_LABELS_FILTER, ISLAND_LABEL_PREFIX, islandBookOfRecords } from "@lararium/mesh/spirit-summons";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";

export interface NavWiki {
  filterTiddlers(filter: string): string[];
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
}

/** Where a navigation lands: a title of this wiki, a title of another wiki the worn face holds (the herm among them), or why no record opens. */
export type Landing = { readonly to: string } | { readonly wiki: string; readonly title: string } | { readonly refused: string; readonly detail: string };

/** The space word the island's own wiki holds in the book: the door's blank, or the word the glass stood under. */
const DOOR_SPACE = "default";

export function landingOf(wiki: NavWiki, title: string, here: string = DOOR_SPACE): Landing {
  const labels = wiki.filterTiddlers(ISLAND_LABELS_FILTER).map((t) => wiki.getTiddler(t)?.fields ?? {});
  // The wiki the glass stands in, and the herm that stands under every face, name themselves to the book even where no label record rests.
  for (const space of new Set([here, HERM_WIKI_SLUG]))
    if (space !== DOOR_SPACE && !labels.some((l) => l["space"] === space)) labels.push({ title: `${ISLAND_LABEL_PREFIX}worn/${space}`, owner: "worn", slug: space, petname: space, space });
  const book = islandBookOfRecords(labels, { realms: [{ owner: HERM_WIKI_SLUG, slug: HERM_WIKI_SLUG }] });
  const folded = foldAddressParams({ title }, book);
  if (folded.refusal !== undefined) return { refused: folded.refusal.reason, detail: folded.refusal.detail };
  const recipe = folded.params["recipe"];
  const stays = folded.visit === undefined && (recipe === undefined || recipe === "" || recipe === DOOR_SPACE || recipe === here);
  if (stays) return { to: String(folded.params["title"]) };
  // Another face's wiki opens through its own visit, never by a link.
  if (folded.visit !== undefined) return { refused: "navigate-other-face", detail: `${title} names a record of another face; a link opens no visit` };
  return { wiki: String(recipe), title: String(folded.params["title"] ?? "") };
}
