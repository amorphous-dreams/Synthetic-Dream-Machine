/**
 * canon-home: the road a face's canon documents begin by, as the acts that make one walk it (`init-wiki`, `wiki rotate-recipe`,
 * a bag's CREATE).
 *
 * A FACE'S CANON STANDS AT A COMPUTED ADDRESS, so two devices of that face that make one wiki apart open one document. The catalog
 * entry of a bag that stands always wins; only a bag with no standing document asks here.
 *
 * A LATER CANON NEVER FALLS BACK ONTO AN EARLIER ONE. Its address grows from the document it follows, and each act that leaves a
 * canon behind records it in the catalog as `<bag>/canon/<document id>` (`earlierCanonUri`), in the change that turns or drops the
 * bag's entry. The walk steps past every canon recorded so.
 */
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { catalogEntryFor } from "@lararium/mesh/catalog-entry";
import { catalogSidesOf } from "@lararium/mesh/catalog-view";
import type { DocHandle } from "@lararium/mesh/automerge";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { landRecords, storedRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainField, plainRecordOrNull, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { CARRIED_FIELDS, recipeRecordFields, wikiBagUri } from "@lararium/mesh/wiki-recipe";

/** One face's road to its canon documents. */
export interface CanonHome {
  /** Where the bag's first canon stands, or the one that follows the document at `followed`. */
  addressOf(bag: string, followed?: string): string;
  /** The document at that address: opened where the face's home holds it, begun there where it does not. */
  stand(url: string, initial: LarDoc): Promise<DocHandle<LarDoc>>;
}

/** The catalog title an earlier canon of `bag` rests under, by its own document's id. */
export const earlierCanonUri = (bag: string, url: string): string => `${bag}/canon/${url.replace(/^automerge:/, "")}`;

/**
 * Stand the canon that follows `followed` (none: the bag's first), past every canon the catalog records as left behind. `after` names
 * the canon it follows, or null where it stands first.
 */
export async function standNextCanon(home: CanonHome, catalog: LarDoc | undefined, bag: string, followed?: string): Promise<{ readonly canon: DocHandle<LarDoc>; readonly after: string | null }> {
  let url = home.addressOf(bag, followed), after = followed ?? null;
  while (ownEntry(catalog?.tiddlers, earlierCanonUri(bag, url)) !== undefined) { after = url; url = home.addressOf(bag, url); }
  return { canon: await home.stand(url, emptyLarDoc()), after };
}

/**
 * The entry of a canon its bag left when it was dropped or retired. A bag made again names the fresh canon there (`remade-to`), and
 * whatever the entry already says stands. The wiki's recipe may leave in the same change, so the entry takes along what that alone said
 * the wiki carries (`CARRIED_FIELDS`), and a wiki that stands again has it back.
 */
export function retiredCanonEntry(catalog: LarDoc | undefined, bag: string, url: string, remade: string | null, authority: string): Record<string, StoredLarRecord> {
  const title = earlierCanonUri(bag, url), held = plainRecordOrNull(ownEntry(catalog?.tiddlers, title)) ?? mutableLarRecord(title, { text: url, kind: "retired-canon" }, authority);
  return { [title]: storedRecord({ ...held, tiddler: { ...carriedIn(catalog, recipeUri("catalog", bag.slice(wikiBagUri("").length))), ...held.tiddler, ...(remade ? { [REMADE_TO]: remade } : {}) } }) };
}

/** What one entry of the catalog says a wiki carries from its making. */
const carriedIn = (catalog: LarDoc | undefined, title: string): Record<string, unknown> => {
  return carriedOf(plainRecordOrNull(ownEntry(catalog?.tiddlers, title))?.tiddler);
};
const carriedOf = (said: Readonly<Record<string, unknown>> = {}): Record<string, unknown> =>
  Object.fromEntries(CARRIED_FIELDS.filter((field) => said[field] !== undefined).map((field) => [field, said[field]]));
/**
 * The recipe a wiki stands again on: its own slots, and whatever any canon it left says it carried. One device may file a canon at its
 * retirement and another the same one at its rotation, so every side gets read.
 */
const recipeAgain = (catalog: DocHandle<LarDoc>, slug: string) => mutableLarRecord(recipeUri("catalog", slug), {
  ...recipeRecordFields({ wikiSlug: slug }),
  ...Object.assign({}, ...Object.keys(catalog.doc()?.tiddlers ?? {}).filter((title) => title.startsWith(`${wikiBagUri(slug)}/canon/`)).sort()
    .flatMap((title) => catalogSidesOf(catalog, title).map((side) => carriedOf(side.tiddler)))) as Record<string, unknown>,
}, "lares-cli:wiki-init");

/** One canon left behind, and the one that followed it: `rotated` lays it beneath, and a bag made again leaves it out of the recipe. */
interface CanonLink { readonly bag: string; readonly title: string; readonly url: string; readonly to: string; readonly rotated: boolean; readonly aside: boolean }

const ROTATED_TO = "rotated-to", REMADE_TO = "remade-to";
/** The field that says a person took this earlier canon out of the wiki's recipe, so every meeting leaves it out. */
const SET_ASIDE = "set-aside";

/** The link an earlier canon's entry carries, or null. Two devices may each file one canon apart: a rotation either one made counts. */
function canonLinkAt(catalog: DocHandle<LarDoc>, title: string): CanonLink | null {
  const sides = catalogSidesOf(catalog, title), said = (field: string): string | undefined => sides.map((side) => side.tiddler[field]).find((value) => typeof value === "string") as string | undefined;
  const url = said("text"), rotated = said(ROTATED_TO), to = rotated ?? said(REMADE_TO);
  return url && to ? { bag: title.slice(0, title.indexOf("/canon/")), title, url, to, rotated: rotated !== undefined, aside: plainField(ownEntry(catalog.doc()?.tiddlers, title), SET_ASIDE) === "yes" } : null;
}

/** What a recipe act writes beside the recipe when it takes out (`aside`) or lays back an earlier canon: nothing for any other bag. */
export function earlierCanonAside(catalog: DocHandle<LarDoc>, title: string, aside: boolean): Record<string, StoredLarRecord> {
  const left = plainRecordOrNull(ownEntry(catalog.doc()?.tiddlers, title));
  return left && title.includes("/canon/") && canonLinkAt(catalog, title)?.rotated ? { [title]: storedRecord({ ...left, tiddler: { ...left.tiddler, [SET_ASIDE]: aside ? "yes" : "no" } }) } : {};
}

/**
 * TWO DEVICES THAT TURN ONE BAG UNEVENLY MEET ON THE LONGEST CHAIN. Each act that leaves a canon files it under a title of its own, so a
 * meeting keeps every link, while the bag's entry and its recipe each come from one device alone. This reads the links: the entry
 * turns to the end of the chain it stands on, and the recipe lays every earlier canon a rotation left beneath it, the oldest lowest.
 *
 * A RETIREMENT THAT NEVER SAW A ROTATION LEAVES THE WIKI STANDING. The retire takes the entry and the recipe, and the rotation's own
 * edits of both leave with them. A chain that ends on a canon nobody left names one the retire never saw, so both stand again.
 *
 * The same links give the same writes on every device and in any order, and a bag that stands so takes none.
 */
export async function joinCanonChains(catalog: DocHandle<LarDoc>): Promise<void> {
  const tiddlers = catalog.doc()?.tiddlers ?? {};
  const links = Object.keys(tiddlers).filter((title) => title.includes("/canon/")).flatMap((title) => canonLinkAt(catalog, title) ?? []);
  if (links.length === 0) return;
  const puts: Record<string, StoredLarRecord> = {};
  for (const bag of new Set(links.map((link) => link.bag))) {
    const slug = bag.slice(wikiBagUri("").length), recipeTitle = recipeUri("catalog", slug), chain = links.filter((link) => link.bag === bag);
    const entry = plainRecordOrNull(ownEntry(tiddlers, bag));
    const endOf = (from: string): string => { let end = from; for (const _ of chain) end = chain.find((link) => link.url === end)?.to ?? end; return end; };
    const end = entry ? endOf(String(entry.tiddler["text"])) : chain.filter((link) => link.rotated).map((link) => endOf(link.to)).find((url) => ownEntry(tiddlers, earlierCanonUri(bag, url)) === undefined);
    if (end === undefined) continue;
    const beneath: CanonLink[] = [];
    for (let above = [end]; above.length;) {
      const under = chain.filter((link) => link.rotated && above.includes(link.to) && !beneath.includes(link));
      beneath.unshift(...under);
      above = under.map((link) => link.url);
    }
    const last = beneath.at(-1);
    if (end !== entry?.tiddler["text"]) {
      const stands = entry ?? catalogEntryFor(null, bag, end, { kind: "registry", "path-filter": "lar-bag-path[wiki-shadow]" }, "lares-cli:rotate-recipe")!;
      puts[bag] = storedRecord({ ...stands, tiddler: { ...stands.tiddler, text: end, ...(last ? { "rotated-prev": last.url, "rotated-from": last.title } : {}) } });
    }
    const recipe = plainRecordOrNull(ownEntry(tiddlers, recipeTitle)) ?? (last ? recipeAgain(catalog, slug) : null);
    if (!recipe) continue;
    const laid = beneath.filter((link) => !link.aside).map((link) => link.title), stack = bagStackFromRec(recipe);
    if (beneath.every((link) => stack.includes(link.title) !== link.aside)) continue;
    const next = stack.filter((one) => !beneath.some((link) => link.title === one));
    next.splice(Math.max(next.indexOf(bag), 0), 0, ...laid);
    puts[recipeTitle] = storedRecord({ ...recipe, tiddler: { ...recipe.tiddler, "bag-stack": next.join(" ") } });
  }
  if (Object.keys(puts).length) await landRecords(catalog, puts);
}

/** A wiki the catalog names only as left behind, and the canon it left last. */
export interface RetiredWiki { readonly slug: string; readonly bag: string; readonly canon: string }

/**
 * Every wiki some device retired and none made again: neither its bag nor its recipe stands, and nothing followed its last canon.
 * A bag dropped from under a standing recipe reads as no retirement.
 */
export function retiredWikis(catalog: DocHandle<LarDoc>): RetiredWiki[] {
  const tiddlers = catalog.doc()?.tiddlers ?? {}, wikis = wikiBagUri(""), out = new Map<string, RetiredWiki>();
  for (const title of Object.keys(tiddlers).filter((one) => one.startsWith(wikis) && one.includes("/canon/")).sort()) {
    const bag = title.slice(0, title.indexOf("/canon/")), canon = tiddlerText(ownEntry(tiddlers, title));
    const slug = bag.slice(wikis.length), stands = [bag, recipeUri("catalog", slug)].some((one) => ownEntry(tiddlers, one) !== undefined);
    if (canon && !stands && canonLinkAt(catalog, title) === null) out.set(bag, { slug, bag, canon });
  }
  return [...out.values()];
}

/** Stand a retired wiki again on the canon it left: its entry and its recipe, as a first making writes them. */
export async function standRetiredWiki(catalog: DocHandle<LarDoc>, { slug, bag, canon }: RetiredWiki): Promise<void> {
  const recipe = recipeUri("catalog", slug);
  await landRecords(catalog, {
    [bag]: storedRecord(catalogEntryFor(null, bag, canon, { kind: "registry", "path-filter": "lar-bag-path[wiki-shadow]" }, "lares-cli:wiki-init")!),
    [recipe]: storedRecord(recipeAgain(catalog, slug)),
  });
}
