/**
 * join-twin: one wiki a person made on two devices apart reads as one.
 *
 * Each device gave its "camp" an id by chance, so a meeting brings two. The book picks which one the word opens (`settleTwins`), and that
 * camp's recipe stacks the other's layers beneath its own. New words go to the camp on top; the other's pages show through.
 *
 * NO WORD CROSSES FROM ONE CAMP INTO THE OTHER. A device may join the two before it hears that the person shared one of them, and nobody
 * can take back what a guest has read. A share opens one id's layers and no bag its recipe stacks (`share-apply`), so a guest reads the
 * camp they came to, whichever device heard first. Once the share arrives the two part by the same road, and each opens by its own id.
 *
 * NOTHING LEAVES THE CATALOG. The other camp's entries stand, its canon goes on turning, and a word that reaches it late shows through.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { catalogEntryFor } from "@lararium/mesh/catalog-entry";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { linksOf, livingLink, settleTwins, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { landRecords, movedFields, storedRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { structuralSlots, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { joinCanonChains } from "./canon-home.js";

const SLOTS = ["working", "personal"] as const;
export interface TwinPorts {
  readonly catalog: DocHandle<LarDoc>;
  /** Where a wiki's own working or private layer stands, by its id. */
  address(id: string, kind: (typeof SLOTS)[number]): string;
  /** Whether anybody beside its holder reads that wiki, as far as this device has heard. */
  shared(id: string): boolean | Promise<boolean>;
}
/** The holder's own book, as a meeting reads and writes it. */
export interface MeetingBook { readonly book: PlaceBook; own(circle: string): boolean; save(page: PageToSave): void | Promise<void> }

const entryAt = (catalog: DocHandle<LarDoc>, title: string): StoredLarRecord | undefined => {
  const held = ownEntry(catalog.doc()?.tiddlers, title) as StoredLarRecord | undefined;
  return held === undefined || storedDeleted(held) ? undefined : held;
};
const stands = (catalog: DocHandle<LarDoc>, id: string): boolean => entryAt(catalog, bagUri(id)) !== undefined && entryAt(catalog, recipeUri("catalog", id)) !== undefined;

/**
 * Lay the layers of `from` beneath the camp `into`, or with `part` lift them out. The libraries `from` stacked come along at the first
 * laying alone, so one a person removes later stays out. Run again it changes nothing.
 */
export async function layTwin({ catalog, address }: TwinPorts, { into, from }: { readonly into: string; readonly from: string }, part = false): Promise<void> {
  if (into === from || !stands(catalog, into) || !stands(catalog, from)) return;
  const title = recipeUri("catalog", into), ours = entryAt(catalog, title)!, standing = plainRecordOrNull(ours)!, stack = bagStackFromRec(standing);
  const theirs = bagStackFromRec(plainRecordOrNull(entryAt(catalog, recipeUri("catalog", from))!)!), slots = SLOTS.map((kind) => wikiSlotUri(from, kind));
  const its = (bag: string): boolean => bag === bagUri(from) || bag.startsWith(`${bagUri(from)}/canon/`) || slots.includes(bag);
  const kept = stack.filter((bag) => !its(bag)), structural = structuralSlots(from);
  const libraries = part || stack.includes(bagUri(from)) ? [] : theirs.filter((bag) => !its(bag) && !structural.has(bag) && !kept.includes(bag));
  const laid = part ? [] : [...libraries, ...theirs.filter((bag) => its(bag) && !slots.includes(bag) && bag !== bagUri(from)), bagUri(from), ...slots];
  kept.splice(Math.max(kept.indexOf(bagUri(into)), 0), 0, ...laid);
  const puts: Record<string, StoredLarRecord> = {};
  if (!part) for (const [n, kind] of SLOTS.entries()) if (!entryAt(catalog, slots[n]!)) puts[slots[n]!] = storedRecord(catalogEntryFor(null, slots[n]!, address(from, kind), { kind: "registry" }, "join-twin")!);
  const moves = kept.join(" ") === stack.join(" ") ? {} : { [title]: movedFields(ours, { ...standing, tiddler: { ...standing.tiddler, "bag-stack": kept.join(" ") } }) };
  if (Object.keys(puts).length || Object.keys(moves).length) await landRecords(catalog, puts, [], moves);
}

/**
 * What a daemon does at every change of its catalog or its book: turn each wiki's canons into one chain, then lay what two devices made
 * apart as one. With no book it tends the canons alone. A share heard late parts the two, and the word names both from then on.
 */
export async function joinAtMeeting(ports: TwinPorts, held: MeetingBook | null): Promise<void> {
  await joinCanonChains(ports.catalog);
  if (!held) return;
  const apart = new Set<string>();
  for (const { id, names } of linksOf(held.book)) if (names === "wiki" && (!stands(ports.catalog, id) || await ports.shared(id))) apart.add(id);
  const joined = linksOf(held.book).filter((link) => link.names === "wiki" && link.joinedTo);
  for (const { id, title, fields } of joined) {
    const into = livingLink(linksOf(held.book), id)?.id;
    if (!into || into === id || !(await ports.shared(id) || await ports.shared(into))) continue;
    await layTwin(ports, { into, from: id }, true);
    await held.save({ ...fields as Record<string, string>, title, "joined-to": "" });
  }
  for (const twin of settleTwins(held.book, (circle) => held.own(circle), (id) => apart.has(id))) await held.save(twin.page);
  const links = linksOf(held.book);
  for (const { id, names, joinedTo } of links) {
    const into = names === "wiki" && joinedTo ? livingLink(links, id)?.id : undefined;
    if (into) await layTwin(ports, { into, from: id });
  }
}
