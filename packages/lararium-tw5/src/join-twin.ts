/**
 * join-twin: one wiki a person made on two devices apart goes on as one, in a third camp of their own (`gather-twins`).
 *
 * ONE RELATION KEEPS ONE BAG. Each layer of the third camp joins the same layer of both, so one document stands for each layer on every
 * device of the holder, as a layer made once has it.
 *
 * NO WORD GOES BACK. The camps it gathers stand as they stood, and a guest in one reads that one alone, whichever device gathered first.
 *
 * A SHARE HEARD LATE STOPS THE FEED. A guest's delete would reach pages the holder wrote since. The shared camp then answers the word
 * beside the gathered one, until the holder says "one space" (`joinByWord`): then the feed runs, a guest's words with it.
 *
 * THE CAMPS FEED THE GATHERED CANON WHERE IT BEGAN. Once the gathered camp turns its canon, late words arrive beneath the fresh one, so no
 * page the person took out stands up in it.
 *
 * A canon left beneath a turn keeps its own document and lies under the gathered canon: pouring an earlier page over a later one would let
 * either win.
 *
 * A BAG OF ONE WORD GOES ON AS ONE TOO. Any wiki may stack either bag by its address, and no meeting edits a person's stack. So the catalog's
 * entry of each first bag turns to the joined document, and every address of the bag leads to the one place. Each first document feeds it
 * from its computed address, never through the entry that turned. A wiki standing open reads on where it stands until it loads next.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { settleTwins } from "@lararium/mesh/gather-twins";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { answersFor, linksOf, livingLink, type HolderLink, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import { landRecords, movedFields, storedRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { catalogEntryFor } from "@lararium/mesh/catalog-entry";
import { CARRIED_FIELDS, recipeRecordFields, structuralSlots } from "@lararium/mesh/wiki-recipe";
import { joinCanonChains, retiredWikis } from "./canon-home.js";

export type TwinLayer = "canon" | "working" | "personal";
export interface TwinPorts {
  readonly catalog: DocHandle<LarDoc>;
  /** Where a wiki's own layer stands, by its id. A canon that turned stands where the catalog says. */
  address(id: string, kind: TwinLayer): string;
  /** Feed one layer from another from here on, and stop every feed out of one (`layer-feed`). */
  feed(out: string, on: string): Promise<void>;
  stop(out: string): void;
  /** Whether anybody beside its holder reads that wiki, as far as this device has heard. */
  shared(id: string): boolean | Promise<boolean>;
}
/** The holder's own book, as a meeting reads and writes it. */
export interface MeetingBook { readonly book: PlaceBook; own(finder: string): boolean; save(page: PageToSave): void | Promise<void> }

const entryAt = (catalog: DocHandle<LarDoc>, title: string): StoredLarRecord | undefined => {
  const held = ownEntry(catalog.doc()?.tiddlers, title) as StoredLarRecord | undefined;
  return held === undefined || storedDeleted(held) ? undefined : held;
};
const stands = (catalog: DocHandle<LarDoc>, id: string): boolean => entryAt(catalog, bagUri(id)) !== undefined && entryAt(catalog, recipeUri("catalog", id)) !== undefined;

/** The catalog entry of one bag, led to the document at `to`. */
const entryLeads = (bag: string, to: string): StoredLarRecord => storedRecord(catalogEntryFor(null, bag, to, { kind: "registry", "path-filter": "lar-bag-path[wiki-shadow]" }, "join-twin")!);

/** Each layer of a wiki with its address: the canon that stands now, its working layer and its private one. */
const layersOf = (catalog: DocHandle<LarDoc>, address: TwinPorts["address"], id: string): readonly (readonly [TwinLayer, string])[] => {
  const entry = entryAt(catalog, bagUri(id));
  return [["canon", entry ? String(plainRecordOrNull(entry)!.tiddler["text"]) : address(id, "canon")], ["working", address(id, "working")], ["personal", address(id, "personal")]];
};

/**
 * Bring every word of the camps `from` into the camp `into`, which begins here where no device began it. The libraries they stacked come
 * along at that beginning alone, so one a person takes out later stays out. Run again it takes what came late and changes nothing else.
 */
export async function gatherInto({ catalog, address, feed }: TwinPorts, { into, from }: { readonly into: string; readonly from: readonly string[] }): Promise<void> {
  const here = from.filter((id) => stands(catalog, id));
  if (retiredWikis(catalog).some(({ slug }) => slug === into) || (!stands(catalog, into) && here.length < from.length)) return;
  for (const id of here) for (const [kind, out] of layersOf(catalog, address, id)) await feed(out, address(into, kind));
  const title = recipeUri("catalog", into), ours = entryAt(catalog, title), fields = recipeRecordFields({ wikiSlug: into });
  const standing = ours ? plainRecordOrNull(ours)! : mutableLarRecord(title, fields, "join-twin"), stack = bagStackFromRec(standing), more = new Set<string>();
  /** What a camp carries from its making stands on its record alone, and the camp begun here takes it along. */
  const carried: Record<string, unknown> = {};
  for (const id of here) {
    const structural = structuralSlots(id), held = plainRecordOrNull(entryAt(catalog, recipeUri("catalog", id))!)!;
    for (const field of CARRIED_FIELDS) if (!ours && held.tiddler[field] !== undefined) carried[field] ??= held.tiddler[field];
    for (const bag of bagStackFromRec(plainRecordOrNull(entryAt(catalog, recipeUri("catalog", id))!)!)) if (!structural.has(bag) && !stack.includes(bag) && (!ours || bag.includes("/canon/"))) more.add(bag);
  }
  stack.splice(Math.max(stack.indexOf(bagUri(into)), 0), 0, ...more);
  const next = { ...standing, tiddler: { ...standing.tiddler, ...carried, "bag-stack": stack.join(" ") } }, puts: Record<string, StoredLarRecord> = ours ? {} : { [title]: storedRecord(next) };
  if (!entryAt(catalog, bagUri(into))) puts[bagUri(into)] = entryLeads(bagUri(into), address(into, "canon"));
  const moves = ours && more.size ? { [title]: movedFields(ours, next) } : {};
  if (Object.keys(puts).length || more.size) await landRecords(catalog, puts, [], moves);
}

/** Bring every page of the bags `from` into the bag `into`, which begins here where no device began it. One a person dropped begins no second time. */
async function gatherBag({ catalog, address, feed }: TwinPorts, { into, from }: { readonly into: string; readonly from: readonly string[] }): Promise<void> {
  const title = bagUri(into), held = ownEntry(catalog.doc()?.tiddlers, title) as StoredLarRecord | undefined, on = address(into, "canon");
  const here = from.filter((id) => entryAt(catalog, bagUri(id)) !== undefined);
  if ((held !== undefined && storedDeleted(held)) || (held === undefined && here.length < from.length)) return;
  for (const id of here) await feed(address(id, "canon"), on);
  if (held === undefined) await landRecords(catalog, { [title]: entryLeads(title, on) });
}

/** Lead each bag's entry where the book says it goes on, and back to its own document where it goes on as itself. An entry that names a place no bag of the book holds stays. */
async function leadBags({ catalog, address }: TwinPorts, links: readonly HolderLink[]): Promise<void> {
  const bags = links.filter((link) => link.names === "bag"), ours = new Set(bags.map(({ id }) => address(id, "canon"))), moves: Record<string, ReturnType<typeof movedFields>> = {};
  for (const { id } of bags) {
    const on = livingLink(links, id)?.id, entry = entryAt(catalog, bagUri(id));
    if (on === undefined || (on !== id && !entryAt(catalog, bagUri(on)))) continue;
    const to = address(on, "canon"), at = entry && String(plainRecordOrNull(entry)!.tiddler["text"]);
    if (at === undefined || at === to || !ours.has(at)) continue;
    moves[bagUri(id)] = movedFields(entry!, entryLeads(bagUri(id), to));
  }
  if (Object.keys(moves).length) await landRecords(catalog, {}, [], moves);
}

/**
 * What a daemon does at every change of its catalog or its book: turn each wiki's canons into one chain, then gather what two devices made
 * apart. With no book it tends the canons alone.
 *
 * The pages that say a gathering rest BEFORE any word moves, so a meeting cut short ends at the next one, which reads those pages.
 */
export async function joinAtMeeting(ports: TwinPorts, held: MeetingBook | null): Promise<void> {
  await joinCanonChains(ports.catalog);
  if (!held) return;
  const apart = new Set<string>();
  for (const link of linksOf(held.book)) {
    const { id, title, joinedTo, oneSpace, fields } = link;
    const bag = link.names === "bag";
    if (!bag && !answersFor(link, "wiki")) continue;
    const guests = await ports.shared(id);
    if (guests || !(bag ? entryAt(ports.catalog, bagUri(id)) : stands(ports.catalog, id))) apart.add(id);
    if (guests && !oneSpace) for (const out of bag ? [ports.address(id, "canon")] : layersOf(ports.catalog, ports.address, id).map(([, at]) => at)) ports.stop(out);
    if (guests && joinedTo && !oneSpace) await held.save({ ...fields as Record<string, string>, title, "joined-to": "" });
  }
  for (const { pages } of settleTwins(held.book, (finder) => held.own(finder), (id) => apart.has(id))) for (const page of pages) await held.save(page);
  const links = linksOf(held.book), feeds = new Map<string, string[]>();
  for (const link of links) { const { id, joinedTo } = link; if ((link.names === "bag" || answersFor(link, "wiki")) && joinedTo && livingLink(links, id)?.id !== id) feeds.set(joinedTo, [...(feeds.get(joinedTo) ?? []), id]); }
  // A gathered camp may feed another one: what feeds it goes first.
  const failed: unknown[] = [], fed = new Set<string>(), feed = async (into: string): Promise<void> => {
    const from = feeds.get(into);
    if (!from || fed.has(into)) return;
    fed.add(into); for (const id of from) await feed(id);
    // One camp that cannot be fed holds back no other; the next meeting asks for it once more.
    try { await (links.some((link) => link.id === into && link.names === "bag") ? gatherBag : gatherInto)(ports, { into, from: from.sort() }); } catch (error) { failed.push(error); }
  };
  for (const into of feeds.keys()) await feed(into);
  await leadBags(ports, links);
  if (failed.length) throw failed.length === 1 ? failed[0] : new AggregateError(failed, `${failed.length} gathered wikis wait for their words`);
}
