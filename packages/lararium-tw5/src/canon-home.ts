/**
 * canon-home: the road a face's canon documents begin by, as the acts that make one walk it (`wiki init`, `wiki rotate-recipe`,
 * a bag's CREATE).
 *
 * A FACE'S CANON STANDS AT A COMPUTED ADDRESS, so two devices of that face that make one wiki apart open one document. The catalog
 * entry of a bag that stands always wins; only a bag with no standing document asks here.
 *
 * A LATER CANON NEVER FALLS BACK ONTO AN EARLIER ONE. Its address grows from the document it follows, and each act that leaves a
 * canon behind records it in the catalog as `<bag>/canon/<document id>` (`earlierCanonUri`), in the change that turns or drops the
 * bag's entry. The walk steps past every canon recorded so.
 */
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@lararium/mesh/automerge";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { landRecords, storedRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainField, plainRecordOrNull, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";

/** One face's road to its canon documents. */
export interface CanonHome {
  /** Where the bag's first canon stands, or the one that follows the document at `followed`. */
  addressOf(bag: string, followed?: string): string;
  /** The document at that address: opened where the face's home holds it, begun there where it does not. */
  stand(url: string, initial: LarDoc): Promise<DocHandle<LarDoc>>;
}

/** The catalog title an earlier canon of `bag` rests under, by its own document's id. */
export const earlierCanonUri = (bag: string, url: string): string => `${bag}/canon/${url.replace(/^automerge:/, "")}`;

/** Stand the canon that follows `followed` (none: the bag's first), past every canon the catalog records as left behind. */
export async function standNextCanon(home: CanonHome, catalog: LarDoc | undefined, bag: string, followed?: string): Promise<DocHandle<LarDoc>> {
  let url = home.addressOf(bag, followed);
  while (ownEntry(catalog?.tiddlers, earlierCanonUri(bag, url)) !== undefined) url = home.addressOf(bag, url);
  return home.stand(url, emptyLarDoc());
}

interface CanonLink { readonly bag: string; readonly title: string; readonly url: string; readonly to: string; readonly aside: boolean }

/** Every rotation the catalog records: the canon it left, and the one that followed (`rotated-to`). */
function canonLinks(tiddlers: Readonly<Record<string, StoredLarRecord>>): CanonLink[] {
  return Object.keys(tiddlers).filter((title) => title.includes("/canon/")).flatMap((title) => {
    const left = ownEntry(tiddlers, title), url = plainField(left, "text"), to = plainField(left, "rotated-to");
    return typeof url === "string" && typeof to === "string" ? [{ bag: title.slice(0, title.indexOf("/canon/")), title, url, to, aside: plainField(left, SET_ASIDE) === "yes" }] : [];
  });
}

/** The field that says a person took this earlier canon out of the wiki's recipe, so every meeting leaves it out. */
const SET_ASIDE = "set-aside";
/** What a recipe act writes beside the recipe when it takes out (`aside`) or lays back an earlier canon: nothing for any other bag. */
export function earlierCanonAside(catalog: LarDoc | undefined, title: string, aside: boolean): Record<string, StoredLarRecord> {
  const left = plainRecordOrNull(ownEntry(catalog?.tiddlers, title));
  return typeof left?.tiddler["rotated-to"] === "string" ? { [title]: storedRecord({ ...left, tiddler: { ...left.tiddler, [SET_ASIDE]: aside ? "yes" : "no" } }) } : {};
}

/**
 * TWO DEVICES THAT ROTATE UNEVENLY MEET ON THE LONGEST CHAIN. Each rotation files the canon it leaves under a title of its own, so a
 * meeting keeps every link, while the wiki's entry and its recipe each come from one device alone. This reads the links: the
 * entry turns to the end of the chain it stands on, and the recipe lays every earlier canon of that chain beneath it, the oldest
 * lowest. The same links give the same writes on every device and in any order, and a wiki that stands so takes none.
 */
export async function joinCanonChains(catalog: DocHandle<LarDoc>): Promise<void> {
  const tiddlers = catalog.doc()?.tiddlers ?? {}, links = canonLinks(tiddlers);
  if (links.length === 0) return;
  const puts: Record<string, StoredLarRecord> = {};
  for (const bag of new Set(links.map((link) => link.bag))) {
    const recipeTitle = recipeUri("catalog", bag.slice(wikiBagUri("").length)), chain = links.filter((link) => link.bag === bag);
    const entry = plainRecordOrNull(ownEntry(tiddlers, bag)), recipe = plainRecordOrNull(ownEntry(tiddlers, recipeTitle));
    if (!entry || !recipe) continue;
    let end = String(entry.tiddler["text"]);
    for (const _ of chain) end = chain.find((link) => link.url === end)?.to ?? end;
    const beneath: CanonLink[] = [];
    for (let above = [end]; above.length;) {
      const under = chain.filter((link) => above.includes(link.to) && !beneath.includes(link));
      beneath.unshift(...under);
      above = under.map((link) => link.url);
    }
    if (end !== entry.tiddler["text"]) puts[bag] = storedRecord({ ...entry, tiddler: { ...entry.tiddler, text: end, "rotated-prev": beneath.at(-1)!.url, "rotated-from": beneath.at(-1)!.title } });
    const laid = beneath.filter((link) => !link.aside).map((link) => link.title), stack = bagStackFromRec(recipe);
    if (beneath.every((link) => stack.includes(link.title) !== link.aside)) continue;
    const next = stack.filter((one) => !beneath.some((link) => link.title === one));
    next.splice(Math.max(next.indexOf(bag), 0), 0, ...laid);
    puts[recipeTitle] = storedRecord({ ...recipe, tiddler: { ...recipe.tiddler, "bag-stack": next.join(" ") } });
  }
  if (Object.keys(puts).length) await landRecords(catalog, puts);
}
