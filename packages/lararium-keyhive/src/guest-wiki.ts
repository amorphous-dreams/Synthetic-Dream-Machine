/**
 * guest-wiki — A GUEST LEAVES A SHARED WIKI, AND AN OWNER ENDS ITS SHARE, each written in the guest's own catalog.
 *
 * WHEN A SHARE ENDS, what it handed leaves. A guest that saved no word there keeps no name of it on its list. A guest that did keeps the
 * wiki, marked `shareEnded`, over its own two layers and an empty canon of its own (a wiki opens over a canon document, and the
 * maker's answers no more to this guest). No word moves: both layers stand at addresses the guest's private name computes.
 *
 * WHEN A GUEST LEAVES (`leave-wiki`), the entries leave its catalog and one record of its own (`left-wiki`) stands in their place. The
 * maker's landings go on seating the guest as they did and write nothing here, so the maker learns nothing. Going back takes that
 * record away; the next landing hands the wiki over again, and the guest's own words lie under it.
 *
 * Nothing here ends a seat, begins a layer or erases a word.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { catalogEntryFor } from "@lararium/mesh/catalog-entry";
import { catalogViewOf } from "@lararium/mesh/catalog-view";
import { calledOf, handedWikiOf, wasHanded } from "@lararium/mesh/handed-wiki";
import { bagUri, recipeUri, wikiUri } from "@lararium/mesh/lar-uris";
import { handedSlugsMeant, isEndedShare, leftWikiOf, leftWikiRecord, leftWikisOf, leftWikiUri, type LeftBy } from "@lararium/mesh/left-wiki";
import { landRecords, movedFields, storedRecord, type MovedFields } from "@lararium/mesh/stored-record";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { sharedWikiStores } from "@lararium/mesh/wiki-stores";
import { VERB_SURFACE, standNextCanon, type CanonHome, type CatalogAccessor, type VerbReactor, type VerbSpec } from "@lararium/tw5";
import { ledgerBagsOf, liveRecordSplit, type ShellLayerKind } from "./wiki-shell-ports.js";

/** One guest as these acts reach it. */
export interface GuestWikiPorts {
  /** The guest's own catalog half. */
  readonly half: () => Promise<DocHandle<LarDoc> | null>;
  /** The guest's own layer of a wiki, or null where its home on this device keeps none. A fault throws. */
  readonly layer: (slug: string, kind: ShellLayerKind) => Promise<Pick<DocHandle<LarDoc>, "doc" | "on" | "off"> | null>;
  /** Where the guest's own canon documents begin. */
  readonly canonHome: CanonHome;
  /** A wiki's entries moved: whoever composed over them composes afresh. */
  readonly moved?: (slug: string) => void;
}

type Half = DocHandle<LarDoc>;
const entryAt = (half: Half, title: string): StoredLarRecord | undefined => {
  const held = ownEntry(half.doc()?.tiddlers, title) as StoredLarRecord | undefined;
  return held === undefined || storedDeleted(held) ? undefined : held;
};
const metaOf = (held: StoredLarRecord | undefined): Record<string, unknown> => (held ? plainRecordOrNull(held)?.meta ?? {} : {}) as Record<string, unknown>;
const storesOf = (half: Half, slug: string): string[] =>
  [...sharedWikiStores(half.doc(), slug).values()].flat().map((store) => `${wikiUri(slug.normalize("NFC"))}/stores/${store.documentId}`);

/** Whether the guest saved a word of its own in this wiki: a live authored page in its own working or personal layer. */
export async function guestHasWords(ports: Pick<GuestWikiPorts, "layer">, slug: string): Promise<boolean> {
  for (const kind of ["working", "personal"] as const) if (liveRecordSplit((await ports.layer(slug, kind))?.doc(), ledgerBagsOf(slug, kind)).authored > 0) return true;
  return false;
}

/** Stand the wiki on the guest's own words: its recipe marked ended, and an empty canon of its own where the maker's stood. */
async function standOnOwnWords(ports: GuestWikiPorts, half: Half, slug: string, recipe: LarTiddlerRecord): Promise<void> {
  const bag = bagUri(slug), title = recipeUri("catalog", slug), { shareLocks: _locks, ...meta } = (recipe.meta ?? {}) as Record<string, unknown>;
  const next: Record<string, LarTiddlerRecord> = { [title]: { ...recipe, meta: { ...meta, shareEnded: "yes" } } as LarTiddlerRecord };
  // The house's canon stays the house's: every face reads it, and no entry names it.
  if (!isHouseCanonBag(bag)) {
    const { canon } = await standNextCanon(ports.canonHome, half.doc(), bag);
    const entry = catalogEntryFor(null, bag, canon.url, { kind: "registry", "path-filter": "lar-bag-path[wiki-shadow]" }, "share-ended")!;
    // It bears no hand-over's stamp, since the guest's own hive answers for this document.
    next[bag] = { ...entry, meta: { ...entry.meta, shareEnded: "yes", ...(meta["shareWord"] ? { shareWord: meta["shareWord"] } : {}), ...(meta["shareMaker"] ? { shareMaker: meta["shareMaker"] } : {}), ...(meta["shareHandle"] ? { shareHandle: meta["shareHandle"] } : {}) } } as LarTiddlerRecord;
  }
  const puts: Record<string, unknown> = {}, moves: Record<string, MovedFields> = {};
  for (const [at, record] of Object.entries(next)) { const held = entryAt(half, at); if (held === undefined) puts[at] = storedRecord(record); else moves[at] = movedFields(held, record); }
  await landRecords(half, puts, leftWikiOf(half.doc(), slug) ? [leftWikiUri(slug)] : [], moves);
}

/** Take a handed wiki's entries out of the guest's catalog and say who did, in one change. */
async function takeOffList(half: Half, slug: string, by: LeftBy): Promise<void> {
  const titles = [bagUri(slug), recipeUri("catalog", slug)], recipe = entryAt(half, titles[1]!), from = titles.map((title) => handedWikiOf(slug, entryAt(half, title))).find(Boolean);
  const standing = leftWikiOf(half.doc(), slug), maker = from?.maker ?? metaOf(recipe)["shareMaker"] ?? standing?.maker;
  const handle = from === undefined || from === null ? standing?.handle : from.handle;
  const record = leftWikiRecord({ slug, by, word: from?.word ?? standing?.word ?? slug, ...(handle ? { handle } : {}), maker: typeof maker === "string" ? maker : null, recipe: (recipe ? plainRecordOrNull(recipe) : null) ?? standing?.recipe ?? null });
  await landRecords(half, { [leftWikiUri(slug)]: storedRecord(record) }, [...titles.filter((title) => entryAt(half, title) !== undefined), ...storesOf(half, slug)]);
}

/**
 * A share ended for this guest (an unshare, or its name taken out). `maker` names whose share, so another maker's stands untouched. Run
 * again, it changes nothing.
 */
export async function endHandedWiki(ports: GuestWikiPorts, slug: string, maker: string): Promise<"own-words" | "off-list" | "untouched"> {
  const half = await ports.half();
  if (!half) return "untouched";
  const bag = entryAt(half, bagUri(slug)), recipe = entryAt(half, recipeUri("catalog", slug));
  // A bag shared alone carries no layer of the guest's, so its one entry leaves and nothing stands in its place.
  if (recipe === undefined && bag !== undefined && wasHanded(bag) && metaOf(bag)["shareMaker"] === maker) {
    await landRecords(half, {}, [bagUri(slug)]);
    ports.moved?.(slug);
    return "off-list";
  }
  if (recipe === undefined || !wasHanded(recipe) || metaOf(recipe)["shareMaker"] !== maker || isEndedShare(recipe) && (bag === undefined || isEndedShare(bag))) return "untouched";
  const words = await guestHasWords(ports, slug);
  if (words) await standOnOwnWords(ports, half, slug, plainRecordOrNull(recipe)!); else await takeOffList(half, slug, "maker");
  ports.moved?.(slug);
  return words ? "own-words" : "off-list";
}

/**
 * Settle what two devices left apart, for every wiki that stands off this catalog's list: entries a landing wrote beside the guest's
 * own leave go, and a word that came late to a share that ended stands its wiki again.
 */
export async function settleLeftWikis(ports: GuestWikiPorts, fault: (slug: string, error: unknown) => void): Promise<void> {
  const half = await ports.half();
  if (half) for (const { slug, by, recipe } of leftWikisOf(half.doc())) {
    try {
      const stands = [bagUri(slug), recipeUri("catalog", slug)].some((title) => entryAt(half, title) !== undefined);
      if (by === "guest") { if (stands || storesOf(half, slug).length > 0) { await takeOffList(half, slug, "guest"); ports.moved?.(slug); } }
      else if (stands) await landRecords(half, {}, [leftWikiUri(slug)]);
      else if (recipe && await guestHasWords(ports, slug)) { await standOnOwnWords(ports, half, slug, recipe); ports.moved?.(slug); }
    } catch (error) { fault(slug, error); }
  }
}

/** Settle now and after each change of the catalog, or of an own layer of a wiki whose share ended. Answers the stop. */
export function watchLeftWikis(ports: GuestWikiPorts, catalog: Pick<Half, "on" | "off">, fault: (slug: string, error: unknown) => void): { readonly read: () => Promise<void>; readonly stop: () => void } {
  const heard = new Map<object, () => void>();
  let turn: Promise<void> = Promise.resolve(), owed = false, stopped = false;
  const hearing: GuestWikiPorts = { ...ports, layer: async (slug, kind) => {
    const own = await ports.layer(slug, kind);
    if (own && !stopped && !heard.has(own)) { own.on("change", heed); heard.set(own, () => { own.off("change", heed); }); }
    return own;
  } };
  /** Many changes in one stretch ask for one more pass. */
  const read = (): Promise<void> => {
    if (!owed && !stopped) { owed = true; turn = turn.then(() => { owed = false; return stopped ? undefined : settleLeftWikis(hearing, fault); }); }
    return turn;
  };
  const heed = (): void => { void read().catch((error: unknown) => { fault("", error); }); };
  catalog.on("change", heed);
  return { read, stop: () => { stopped = true; catalog.off("change", heed); for (const off of heard.values()) off(); heard.clear(); } };
}

export const LEAVE_WIKI_SPEC: VerbSpec = {
  summary: "Take a wiki another face shared off the asking face's list, or bring it back (`back`); `list` names each one left. The face's own words stay where they rest, the share stands, and nothing tells the maker.",
  surfaces: [VERB_SURFACE.cli],
};

/** `leave-wiki {slug, back?}` or `{list}`: the guest's own act over its own catalog. It loses no word and a second ask undoes it, so it asks no person's hand. */
export function makeLeaveWikiReactor(ports: GuestWikiPorts): VerbReactor {
  return async (args) => {
    const half = await ports.half();
    if (!half) throw new VerbRefusal("no-face", "no-face: no face's catalog stands here; wear the face that reads the wiki");
    if (args["list"] === true) return { left: leftWikisOf(half.doc()).filter(({ by }) => by === "guest").map(({ slug, word, maker }) => ({ slug, word, maker })) };
    const said = typeof args["slug"] === "string" ? args["slug"].trim() : "";
    if (!said) throw new VerbRefusal("leave-incomplete", "leave-incomplete: name the wiki (`slug`)");
    const meant = handedSlugsMeant(half.doc(), said), slug = meant[0];
    if (meant.length > 1) throw new VerbRefusal("address-word-shared", `address-word-shared: ${meant.length} faces each shared a "${said}"; name one: ${meant.join(", ")}`);
    if (slug === undefined && storesOf(half, said).length === 0) {
      if (entryAt(half, bagUri(said)) || entryAt(half, recipeUri("catalog", said))) throw new VerbRefusal("own-wiki", `own-wiki: this face made "${said}", so nobody shared it here; \`lares wiki retire ${said}\` takes it down`);
      throw new VerbRefusal("no-such-wiki", `no-such-wiki: no face shared a "${said}" with this one`);
    }
    const at = slug ?? said, standing = leftWikiOf(half.doc(), at), ownWords = await guestHasWords(ports, at);
    const answer = (status: string) => ({ slug: at, word: calledOf(leftWikiOf(half.doc(), at) ?? handedWikiOf(at, entryAt(half, recipeUri("catalog", at))) ?? standing ?? { word: at }), status, ownWords });
    if (args["back"] === true) {
      if (standing?.by !== "guest") return answer("not-left");
      if (ownWords && standing.recipe) await standOnOwnWords(ports, half, at, standing.recipe); else await landRecords(half, {}, [leftWikiUri(at)]);
      ports.moved?.(at);
      return answer("back");
    }
    if (standing?.by === "guest") return answer("already-left");
    await takeOffList(half, at, "guest");
    ports.moved?.(at);
    return answer("left");
  };
}

/** The guest's half out of a catalog accessor: never the floor's. */
export const guestHalfOf = (catalog: CatalogAccessor) => async (): Promise<DocHandle<LarDoc> | null> => catalogViewOf(await catalog.handle())?.faceHandle() ?? null;
