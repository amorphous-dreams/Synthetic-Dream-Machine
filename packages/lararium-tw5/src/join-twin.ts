/**
 * join-twin: one wiki a person made on two devices apart goes on as one.
 *
 * Each device gave its "camp" an id by chance, so a meeting brings two. The book picks which goes on (`settleTwins`); this act takes the
 * other's words into it, layer by layer, and folds the other's catalog entries into the one that stands. Nothing asks who made it first.
 *
 * THE LAYERS JOIN BEFORE THE CATALOG LETS GO, so an act cut short leaves two entries and no lost word, and its next run ends it. Run again
 * it changes nothing; a word that reaches the other's layers late, or an entry a slow device writes back, joins by the same act.
 *
 * THE CANON THAT WENT OUT SAYS WHERE IT WENT (`joined-to`, on the entry each left canon keeps), so a chain of turns never stands the wiki
 * again, no list calls it put away, and a late word in it still finds the way.
 *
 * A canon the other left beneath a rotation keeps its own document and its place under the canon that stands, as it had there: pouring an
 * earlier page over a later one would let either win.
 *
 * A CAMP A PERSON PUT AWAY STAYS AWAY, and its words stay in it: only two wikis that both stand join, so an entry still on its way waits too.
 *
 * A JOIN STAYS INSIDE ONE HOLDER'S CIRCLE (`begin-layer`). `shared` says whether the wiki going out has other readers; one that does stays
 * as it stands, for their words would open to people they never gave them to, and theirs would stop here.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { joinLayer } from "@lararium/mesh/begin-layer";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { landRecords, movedFields, storedRecord } from "@lararium/mesh/stored-record";
import { linksOf, livingLink, settleTwins, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { JOINED_TO, joinCanonChains, retiredCanonEntry } from "./canon-home.js";
import { ownEntry, plainField, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";

export type TwinLayer = "canon" | "working" | "personal";
export interface TwinPorts {
  readonly catalog: DocHandle<LarDoc>;
  /** Where a wiki's own layer stands, by its id. A canon that turned stands where the catalog says. */
  address(id: string, kind: TwinLayer): string;
  /** The layer at an address as this device holds it: null where none rests here. With `begin`, one that never stood begins. */
  open(url: string, begin?: true): Promise<DocHandle<LarDoc> | null>;
  /** Whether anybody beside its holder reads that wiki. */
  shared(id: string): boolean | Promise<boolean>;
}

/** Join the wiki `from` into `into`. Answers what it did; `shared` where other readers keep the two apart. */
export async function joinTwin({ catalog, address, open, shared }: TwinPorts, { into, from }: { readonly into: string; readonly from: string }): Promise<"joined" | "stood" | "shared"> {
  if (into === from) return "stood";
  if (await shared(from) || await shared(into)) return "shared";
  const at = (title: string): StoredLarRecord | undefined => { const held = ownEntry(catalog.doc()?.tiddlers, title) as StoredLarRecord | undefined; return held === undefined || storedDeleted(held) ? undefined : held; };
  const field = (title: string, name: string): string | null => { const said = plainField(at(title), name); return typeof said === "string" && said !== "" ? said : null; };
  const canonOf = (id: string): string => field(bagUri(id), "text") ?? address(id, "canon");
  const gone = Object.keys(catalog.doc()?.tiddlers ?? {}).filter((title) => title.startsWith(`${bagUri(from)}/canon/`) && field(title, JOINED_TO)).flatMap((title) => field(title, "text") ?? []);
  // Once the camp left the list, the canons it says it left name where its words may still arrive; its first address may lie beneath a turn.
  const canons = new Set([...(field(bagUri(from), "text") || gone.length === 0 ? [canonOf(from)] : []), ...gone]);
  // A camp a person put away, or one whose entries have not come, reads alike here: neither gives a word nor takes one.
  const stands = (id: string): boolean => at(bagUri(id)) !== undefined && at(recipeUri("catalog", id)) !== undefined;
  if (!stands(into) || !(stands(from) || gone.length)) return "stood";
  let moved = false;
  const pour = async (out: string, on: string): Promise<void> => { const words = await open(out); if (words) moved = await joinLayer((await open(on, true))!, words) || moved; };
  for (const canon of canons) await pour(canon, canonOf(into));
  for (const kind of ["working", "personal"] as const) await pour(address(from, kind), address(into, kind));
  const titles = [bagUri(from), recipeUri("catalog", from)], left = titles.filter((title) => at(title) !== undefined);
  if (left.length === 0) return moved ? "joined" : "stood";
  const theirs = at(recipeUri("catalog", from)), title = recipeUri("catalog", into), ours = at(title);
  const moves: Record<string, ReturnType<typeof movedFields>> = {};
  if (theirs && ours) {
    const standing = plainRecordOrNull(ours)!, stack = bagStackFromRec(standing), more = bagStackFromRec(plainRecordOrNull(theirs)!).filter((bag) => bag !== bagUri(from) && !stack.includes(bag));
    if (more.length) {
      stack.splice(Math.max(stack.indexOf(bagUri(into)), 0), 0, ...more);
      moves[title] = movedFields(ours, { ...standing, tiddler: { ...standing.tiddler, "bag-stack": stack.join(" ") } });
    }
  }
  const last = retiredCanonEntry(catalog.doc(), bagUri(from), canonOf(from), null, "join-twin"), [[filed, record]] = Object.entries(last) as [[string, StoredLarRecord]], plain = plainRecordOrNull(record)!;
  await landRecords(catalog, { [filed]: storedRecord({ ...plain, tiddler: { ...plain.tiddler, [JOINED_TO]: into } }) }, left, moves);
  return "joined";
}

/** The holder's own book, as a meeting reads and writes it. */
export interface MeetingBook { readonly book: PlaceBook; own(circle: string): boolean; save(page: PageToSave): void | Promise<void> }

/**
 * What a daemon does at every change of its catalog or its book: join what two devices made apart, the wikis first and then each
 * wiki's canons. With no book it joins the canons alone.
 *
 * The page that says a join rests BEFORE any layer moves, so a meeting cut short ends at the next one, which reads that page.
 */
export async function joinAtMeeting(ports: TwinPorts, held: MeetingBook | null): Promise<void> {
  if (held) {
    const wikis = linksOf(held.book).filter((link) => link.names === "wiki"), entries = ports.catalog.doc()?.tiddlers, apart = new Set<string>();
    const stands = (title: string): boolean => { const entry = ownEntry(entries, title) as StoredLarRecord | undefined; return entry !== undefined && !storedDeleted(entry); };
    for (const { id } of wikis) if (!stands(bagUri(id)) || !stands(recipeUri("catalog", id)) || await ports.shared(id)) apart.add(id);
    for (const twin of settleTwins(held.book, (circle) => held.own(circle), (id) => apart.has(id))) if (wikis.some(({ id }) => id === twin.from)) await held.save(twin.page);
    const links = linksOf(held.book);
    for (const { id, names, joinedTo } of links) {
      const into = names === "wiki" && joinedTo ? livingLink(links, id)?.id : undefined;
      if (into) await joinTwin(ports, { into, from: id });
    }
  }
  await joinCanonChains(ports.catalog);
}
