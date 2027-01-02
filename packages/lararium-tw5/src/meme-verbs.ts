/**
 * meme-verbs — `meme-list` / `meme-project`, the daemon island's read skins of the meme laws, and the ONE
 * REACH every door shares for a bag's own store (`readBagStore`, `writeBagStore`).
 *
 * The contract every skin (this, the HTTP route, the MCP tool) carries verbatim:
 *
 *   meme-list     { recipe?, bag?, tree?, after?, limit? } → { bag | recipe, roots: MemeListing[], next }
 *   meme-project  { recipe?, bag?, uri, to, dialect?, tongue? } → { uri, to, text, contentType, meta? }
 *
 * A FAMILY WRITES AND LEAVES AS TIDDLERS. The tiddler door carries every write (`tiddler-verbs`: `tiddler-put` lands a
 * family's text through the three-way gate, in a wiki's engine or a bag's own store; `tiddler-delete` removes a family or
 * cuts a slot). This module lends that door its reach: the container law, a bag's store by the three reaches, the Kahu
 * predicate and the cap gate.
 *
 * `meme-list` answers every ROOT the seat holds with the canonical hash a writer hands back as its base,
 * a page at a time (`MEME_LIST_PAGE` roots, in title order): `next` names the cursor of the page behind,
 * a caller hands it back as `after`, and `next: null` ends the listing. A bag lists its own records; a
 * named recipe lists the roots its whole stack resolves, each entry naming the bag that answered
 * (`listRecipeStack`). `tree` nests each root's slot tree.
 *
 * `to` names a target — md · html · tid · json (`meme-project.ts`); `meta` rides on `md` alone, the `.md.meta` sidecar. The
 * anchor projects through the in-VM face (`$tw.lares.meme.project`), so every target renders through the wiki that holds the
 * records; a recipe or bag target holds records in a store, never a wiki, so it projects `md` and refuses the wiki renders
 * loud. An unknown target refuses naming the targets; an absent meme refuses naming the URI.
 *
 * A call names a wiki (`recipe`), one layer of its stack (`bag`), or neither, which reads the worn face's daemon wiki:
 *
 *   · `recipes/default` — the host's ANCHOR, the daemon's own wiki (never "the active wiki"). The
 *     placement goes through the live `$tw.wiki`, so the in-wiki cascade
 *     (`lar:///ha.ka.ba/lararium/config/bag-paths`) routes it to the top bag exactly as an in-wiki
 *     edit would — the daemon's own working layer once its late-attach lands, its own bag until then.
 *   · `recipe: <slug>` — a read AS THAT WIKI. THE READ WALKS THE STACK: the wiki's whole cascade top-down — the instance
 *     slots above, the canon and libraries beneath, the oracle floor — exactly as the wiki's own face reads it, answering
 *     from the first bag holding a record under the meme's root. The working layer shadows canon when both hold it; a meme living
 *     in canon reads through `recipe` when the working layer holds nothing; a TOMBSTONE in a bag above shadows canon too, so the
 *     read answers no meme.
 *   · `bag: <slug>` — that one bag's own store: a layer the island mounts (writable, for a write), an instance slot's doc
 *     through THE ONE slot-doc resolver, a registered bag by access. A bag the island cannot write fails a write loud,
 *     naming the bag; a placement never shadows up.
 *
 * Bag and wiki slugs ride BARE (`sdm`, `lararium`); a full `lar:` bag URI passes through.
 *
 * Runs daemon-side (a plain module, never a plugin tiddler).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/meme-verbs
 */

import { ownEntry } from "@lararium/mesh/stored-value";
import { withheldFromDoor, doorWithheldReason } from "./stay-home.js";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { NoWorkingLayerRefusal, type CompositeStore } from "@lararium/mesh/composite-store";
import { VerbRefusal, isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { floorReadFace } from "@lararium/mesh/floor-bag";
import { isHouseCanonBag, requireKahuReach, type KahuAsker, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { resolveHouseCanon } from "@lararium/mesh/house-canon-doc";
import { bagUri } from "@lararium/mesh/lar-uris";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { designatedBagOf } from "@lararium/mesh/recipe";
import { DAEMON_WIKI_SLUG, expandRecipe, recipeFromRecord, wikiSlotKindOf, wikiSlotUri, type WikiSlotKind, recipeFloorStack } from "@lararium/mesh/wiki-recipe";
import {
  CABAL_REALM_RE,
  REALM_ID_TIDDLER,
  realmDocPointer,
  realmDocUrl,
  realmStandingPointer,
  readRealmStanding,
  keepsRealmBook,
  realmHandOf,
  realmPenRefusal,
} from "@lararium/mesh/realm-bag";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { carrierHashOf } from "@lararium/mesh/carrier-form";
import { isWorkingLayerBag, overrideBaseOf } from "@lararium/mesh/override-base";
import { type ChangeOrigin, type LarTiddlerRecord, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { findOrThrow, makeCatalogAccessor } from "./catalog-accessor.js";
import { effectiveRecipeOf } from "./recipe-planes.js";
import type { IslandContext } from "./island-context.js";
import { holdsUnreadPointer, isMemeRoot, listMemePage, listOneMeme, POINTER_BODY_CODE, readMeme, wikiMemeSink, type MemeListing, type MemeSink } from "./place-meme.js";
import { compositeMemeSink, storeMemeSink } from "./meme-sinks.js";
import { projectCarrierText, projectTargetOf } from "./meme-project.js";
import { pinTargetsOf, profileOf } from "./weave/index.js";
import type { TW5Engine } from "./tw5-vm.js";
import { wornOrigin } from "./verb-dispatcher.js";
import { wikiWearsNext } from "./island-recipe.js";
import type { LaresTw5Extension } from "./types/lares-globals.js";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { optionalStringArg, stringArg } from "./handler-args.js";
import { hasLine, param } from "./read-gradient.js";

/** Name the family source at the reactor that answered it. */
function familyHas(name: string, source: Record<string, unknown>, kind: string): string {
  const parts = [param("kind", kind)];
  for (const key of ["recipe", "bag", "floor", "canonicalHash"]) {
    const value = source[key];
    if (typeof value === "string" || typeof value === "boolean") parts.push(param(key === "canonicalHash" ? "base" : key, value));
  }
  return hasLine(name, parts);
}
import { AUDIT_ARRAY_CAP } from "./verb-vm.js";
import type { TiddlerFields } from "./deserializer.js";

export interface MemeVerbOptions {
  readonly composite: CompositeStore;
  /** The daemon island's engine — its live `$tw.wiki` is the anchor. Read lazily, at verb time. */
  readonly tw5: Pick<TW5Engine, "$tw">;
  /** A wiki's recipe record by slug, or null when no plane holds one. Absent = no named recipes. */
  readonly recipeOf?: (slug: string) => Promise<LarTiddlerRecord | null>;
  /** The slugs of every wiki whose effective recipe stacks this bag, for the `wiki-layer-unstacked` answer. Absent = none named. */
  readonly recipesStacking?: (bag: string) => Promise<readonly string[]>;
  /** A registered bag's own store by its registry KEY, presented as `bag`; null = unregistered. */
  readonly reach?: (key: string, bag: string) => Promise<LarTiddlerStore | null>;
  /** A LIBRARY BAG THE REGISTRY NAMES, as a writable store, for a put where this island mounts no layer of it (it fixed
   *  its layers at spawn). Null for an unregistered bag, a house canon bag and a bag the realm carries:
   *  those keep their own roads. */
  readonly libraryWritable?: (bag: string) => Promise<LarTiddlerStore | null>;
  /** THE MEMBER READ PATH. A bag the vessel's own REALM carries, as a store over the standing registration's doc, read on the
   *  realm's grant (the registration counts at its read tier). Null where the realm carries no such bag. */
  readonly realmReadable?: (bag: string) => Promise<LarTiddlerStore | null>;
  /** THE STEWARD WRITE PATH. A bag the vessel's own REALM carries, as a WRITABLE store, when this vessel's own steward
   *  nym stands in the standing registration's `keptBy`. Null for every other hand and every other bag, so
   *  the put falls through to the path it walked before the realm carried anything. */
  readonly realmWritable?: (bag: string) => Promise<LarTiddlerStore | null>;
  /** Why a book the realm carries answers nobody here: its document rests on no device this vessel has heard. Null where no realm carries it, or it stands. */
  readonly realmAway?: (bag: string) => Promise<VerbRefusal | null>;
  /** Why this vessel's hand writes nothing in a book its realm shares (`realmPenRefusal`); null where the realm shares none by that name. */
  readonly realmRefusal?: (bag: string) => Promise<Error | null>;
  /** A wiki's INSTANCE slot (working · personal) as a store over the doc THE ONE slot-doc
   *  resolver names — the doc the wiki island mounts. `mint` false reads what stands (a get), true
   *  mints on absent (a put). Absent = instance slots resolve by their bare key only. */
  readonly slotStore?: (slug: string, kind: WikiSlotKind, bag: string, opts: { mint: boolean }) => Promise<LarTiddlerStore | null>;
  /**
   * THE LAYER THIS FACE'S SAVES OF A WIKI LAND IN (cabal-realm#/the-working-layer): `working` where the face holds a writer's seat
   * in the wiki's working layer, `personal` where it holds none (seated `read`, or seated nowhere while another face of the vessel
   * stands the wiki), null where no layer takes a write. A named wiki's engine reads it as it composes (`wiki-engine`).
   */
  readonly writeSlot?: (slug: string) => Promise<"working" | "personal" | null>;
  /** The vessel's source of the Kahu predicate's facts. A put or a delete that lands in a house canon bag asks it
   *  BEFORE the cap gate, so a realm steward's grant stands in for no check. Absent → a stranger (fail closed). */
  readonly kahuReach?: KahuReachSource;
  /** A house canon bag's FLOOR SNAPSHOT as a read-only store, off the floor this island mounted (`IslandContext.floorCanon`);
   *  null where the floor carries none of it. A read door answers from it where the hand holds no read on the live document. */
  readonly floorCanon?: (bag: string) => LarTiddlerStore | null;
  /**
   * EACH HAT REACHED BY NAME: a LIT sibling face's own lane. Set, the verbs reach this one bag of that face's own (its
   * document, as the island resolved it for that face) and nothing else: a container naming any other bag, any recipe or
   * any realm refuses `face-lane-holds-its-own` before a cap ask, a read or a write. The cap, the Kahu predicate and the
   * gate stand as on every door; the write seals under the face's own chain because its session booked it.
   */
  readonly faceLane?: { readonly bag: string; readonly store: LarTiddlerStore };
}

/** The lane's one bag, or a refusal by name: a lit sibling's verb reaches only that face's own document. */
function laneResolved(lane: NonNullable<MemeVerbOptions["faceLane"]>, target: Omit<MemeArgs, "uri">, origin: ChangeOrigin): Resolved {
  const named = target.bag && (!target.recipe || target.recipe === "default") ? bagUriOf(target.bag) : null;
  if (named !== lane.bag) {
    throw new VerbRefusal("face-lane-holds-its-own", `face-lane-holds-its-own: a lit sibling face reaches its own lane alone (bag=${lane.bag}); this container names another, and nothing moved.`);
  }
  return { bag: lane.bag, sink: storeMemeSink(lane.store, lane.bag, origin), anchor: false };
}

/** For which face each engine opened each realm document, and the release it waits on. */
const OPENED = new WeakMap<object, Map<string, { readonly hand: number | null; readonly free: Promise<void> }>>();
const openedForHand = (repo: object) => { let held = OPENED.get(repo); if (!held) OPENED.set(repo, held = new Map()); return held; };

/** The daemon's options off its island context — reach across both registry planes (access ≠ load). */
export function memeVerbOptions(
  ctx: Pick<IslandContext, "composite" | "tw5" | "repo" | "catalogUrl" | "faceCatalogUrl" | "floorUrl" | "floorCanon">,
  /** The instance-slot doc url by THE ONE resolver; null when nothing stands and `mint` is false. */
  slotDocUrl: (slug: string, kind: WikiSlotKind, opts: { mint: boolean }) => Promise<string | null>,
  /** A house canon bag's live document, which rests in the Kahu realm (no registry plane names it). Naming it asks nothing. */
  systemCanonUrl?: (bag: string) => Promise<string | null>,
): MemeVerbOptions {
  const catalog = ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null;
  const floor   = ctx.floorUrl  ? makeCatalogAccessor(ctx.repo, ctx.floorUrl)  : null;
  const planes = [...(catalog ? [catalog] : []), ...(floor ? [floor] : [])];
  return {
    composite: ctx.composite,
    tw5: ctx.tw5,
    ...(ctx.floorCanon ? { floorCanon: (bag: string) => { const floor = ctx.floorCanon!(bag); return floor ? floorReadFace({ bags: [floor] }) : null; } } : {}),
    slotStore: async (slug, kind, bag, opts) => {
      const url = await slotDocUrl(slug, kind, opts);
      if (!url) return null;
      const handle = await findOrThrow(ctx.repo, url, `${bag} (${kind} slot of ${slug})`);
      return new AutomergeDocStore(handle, bag);
    },
    // The vessel's own composition shadows a system wiki's default: the one reader, own first.
    recipeOf: async (slug) => (await effectiveRecipeOf(slug, { catalog, floor }))?.record ?? null,
    recipesStacking: async (bag) => {
      const slugs = new Set<string>();
      for (const accessor of planes) {
        const titles = Object.keys((await accessor.handle().catch(() => null))?.doc()?.tiddlers ?? {});
        for (const title of titles) { const m = /\/recipes\/([^/#]+)$/.exec(title); if (m) slugs.add(m[1]!); }
      }
      const stacking: string[] = [];
      for (const slug of [...slugs].sort()) {
        const rec = (await effectiveRecipeOf(slug, { catalog, floor }))?.record;
        if (rec && recipeFloorStack(recipeFromRecord(rec, slug)).includes(bag)) stacking.push(slug);
      }
      return stacking;
    },
    reach: async (key, bag) => {
      // THE REALM PLANE FIRST. A bag the relation carries (registered on the realm's shared CRDT by its
      // stewards' own signatures) shadows this vessel's own bag of the same name: the ford's one book,
      // never the two chests. Absent a realm, or a registration that fails to count, the walk falls
      // through unchanged.
      const realm = await realmReach(key, bag);
      if (realm) return realm;
      // HOUSE CANON'S ONE DOCUMENT: where the vessel names the Kahu realm's standing document for the bag, that document
      // answers ahead of every registry plane; a registry entry that names another document for the bag answers only where the
      // realm names none (a rig, a vessel outside every realm).
      const answer = await resolveHouseCanon<LarTiddlerStore>(bag, {
        realm: systemCanonUrl ? (b) => systemCanonUrl(b).catch(() => null) : undefined,
        entry: async () => {
          for (const accessor of planes) {
            const handle = await accessor.find(key).catch(() => null);
            if (handle) return new AutomergeDocStore(handle, bag);
          }
          return null;
        },
      });
      if (answer === null) return null;
      if ("entry" in answer) return answer.entry;
      const handle = await findOrThrow(ctx.repo, answer.realm, bag).catch(() => null);
      return handle ? new AutomergeDocStore(handle, bag) : null;
    },
    libraryWritable: async (bag) => {
      if (isHouseCanonBag(bag)) return null;
      // The registration alone decides, its doc arrived or not: a local entry of the same name never takes the realm's write.
      if ((await realmStanding(bag))?.bags.has(bag)) return null;
      for (const accessor of planes) {
        const handle = await accessor.find(bag).catch(() => null);
        if (handle) return new AutomergeDocStore(handle, bag);
      }
      return null;
    },
    realmReadable: (bag) => realmReach(bag, bag),
    // The realm's WRITE answer: the standing registration's doc as a writable store, for a steward alone.
    realmWritable: async (bag) => {
      const standing = await realmStanding(bag);
      if (!standing) return null;
      const rec = standing.bags.get(bag)!;
      if (!keepsRealmBook((await catalog!.handle()).doc(), rec)) return null;
      const handle = await findOfRealm(rec.docUrl, `${bag} (realm bag)`).catch(() => null);
      return handle ? new AutomergeDocStore(handle, bag) : null;
    },
    realmAway: async (bag) => {
      const book = (await realmStanding(bag))?.bags.get(bag);
      if (!book) return null;
      try { await findOfRealm(book.docUrl, `${bag} (realm bag)`); return null; }
      catch (cause) { return new VerbRefusal("realm-book-away", `realm-book-away: the realm lists "${bag}", and its words have not reached this device (${cause instanceof Error ? cause.message : String(cause)}); nothing ran`); }
    },
    realmRefusal: async (bag) => {
      const book = (await realmStanding(bag))?.bags.get(bag);
      if (!book) return null;
      const register = await findOfRealm(realmDocUrl(book.realmId), "realm").catch(() => null);
      return await realmPenRefusal((await catalog!.handle()).doc(), register?.doc(), book);
    },
  };

  /**
   * A document of a realm, opened for the face its lists answer now (`realmHandOf`). Two faces of one house may each keep a copy of one book, under
   * one address. So once the lists answer another face, this engine lets the older copy go, its words saved, and opens the document afresh.
   */
  async function findOfRealm(url: string, what: string): ReturnType<typeof findOrThrow> {
    const hand = realmHandOf((await catalog!.handle()).doc()), opened = openedForHand(ctx.repo), before = opened.get(url);
    if (before && before.hand === hand) await before.free;
    else {
      const free = before ? before.free.then(() => ctx.repo.removeFromCache(documentIdOfUrl(url) as never)) : Promise.resolve();
      opened.set(url, { hand, free });
      await free.catch((error: unknown) => { if (opened.get(url)?.free === free) opened.set(url, before!); throw error; });
    }
    return await findOrThrow(ctx.repo, url, what);
  }

  /** Read the bag's registration from the vessel's pinned realm planes. */
  async function realmStanding(bag: string): Promise<{ realmId: string; bags: ReadonlyMap<string, import("@lararium/mesh/realm-bag").RealmBagRegistration> } | null> {
    if (!catalog) return null;
    const doc = (await catalog.handle()).doc();
    const primary = tiddlerText(ownEntry(doc?.tiddlers, REALM_ID_TIDDLER));
    const entries = Object.entries(doc?.tiddlers ?? {}).sort(([a], [b]) =>
      a === realmStandingPointer(primary ?? "") ? -1 : b === realmStandingPointer(primary ?? "") ? 1 : a < b ? -1 : a > b ? 1 : 0);
    for (const [title, record] of entries) {
      if (!title.startsWith(realmStandingPointer(""))) continue;
      const bags = readRealmStanding(tiddlerText(record));
      const registration = bags.get(bag);
      // House canon answers from the vessel's own realm alone (`realmStandingDocUrl`): a contracted realm keeps its own book.
      if (!registration || CABAL_REALM_RE.test(registration.realmId) || (isHouseCanonBag(bag) && registration.realmId !== primary) || title !== realmStandingPointer(registration.realmId)) continue;
      const realmId = registration.realmId;
      if (tiddlerText(await catalog.recordOf(realmDocPointer(realmId)).catch(() => null)) !== realmDocUrl(realmId)) continue;
      return { realmId, bags };
    }
    return null;
  }

  /** The realm plane's answer for a bag: the STANDING registration's doc, by access. Null when this vessel
   *  stands in no realm, the realm doc has not arrived, or no counted registration names the bag. */
  async function realmReach(key: string, bag: string): Promise<LarTiddlerStore | null> {
    const standing = (await realmStanding(key))?.bags.get(key);
    if (!standing) return null;
    const handle = await findOfRealm(standing.docUrl, `${bag} (realm bag)`).catch(() => null);
    return handle ? new AutomergeDocStore(handle, bag) : null;
  }
}

/** THE ANCHOR'S HOP CARRIES THE FACE: each member the wiki sink lands or removes names the origin's face on the shore first,
 *  so the shore's write of it lands under that face's actor. An origin that names no face hands the sink back unchanged. */
function wornWikiSink(sink: MemeSink, tw5: object, origin: ChangeOrigin): MemeSink {
  // THE ACT CROSSES WITH THE FACE (landing 13): the shore's receipt of each member names the verb's request that moved it.
  const act = origin.kind === "lares-verb" ? `lares-verb#${origin.requestId}` : undefined;
  if (origin.face === undefined && act === undefined) return sink;
  const face = origin.face;
  return {
    ...sink,
    land: (fields) => { wikiWearsNext(tw5, String((fields as { title?: unknown }).title ?? ""), face, act); return sink.land(fields); },
    tombstone: (title) => { wikiWearsNext(tw5, title, face, act); return sink.tombstone(title); },
  };
}

/** A bare slug becomes its bag URI; a full `lar:` URI passes through. */
export function bagUriOf(slug: string): string {
  return slug.startsWith("lar:") ? slug : bagUri(slug);
}

interface MemeArgs {
  readonly uri: string;
  readonly recipe: string | null;
  readonly bag: string | null;
}

function readTarget(args: Readonly<Record<string, unknown>>, verb: string): MemeArgs {
  const container = readContainer(args, verb);
  const uri = stringArg(args, "uri");
  if (!uri) throw new Error(`${verb}: args.uri is required (the meme's root lar: URI)`);
  return { uri, ...container };
}

/**
 * A SLUG CARRIES NO MARKER (state/decisions, "Naming freedom and the `@` marker"): the kind-plane segment names the entity, so a
 * leading `@` on a bag or recipe slug reads as the slug itself (`@notes` -> `notes`), as `bag declare` reads it. A `lar:` URI
 * passes untouched; a bare `@` names nothing and reads as no slug.
 */
function unmarked(slug: string | null): string | null {
  if (slug === null || slug.startsWith("lar:")) return slug;
  return slug.replace(/^@/, "") || null;
}

/** The wiki a container's `recipe` names: the worn face's daemon wiki where it reads `default`. */
const slugOfRecipe = (recipe: string | null): string => recipe === null || recipe === "default" ? DAEMON_WIKI_SLUG : recipe;

/** The layers of a wiki a hand may write by their own word. `temp` lives in one engine and no door reaches it. */
export const OWN_LAYER_WORDS = ["personal", "working"] as const satisfies readonly WikiSlotKind[];
const isOwnLayerWord = (word: string): word is typeof OWN_LAYER_WORDS[number] => (OWN_LAYER_WORDS as readonly string[]).includes(word);

/** Which layer of its own wiki a container's bag names, or null where it names a layer beneath them. */
export function ownLayerOf(target: { readonly recipe: string | null; readonly bag: string | null }): WikiSlotKind | null {
  return target.bag === null ? null : wikiSlotKindOf(slugOfRecipe(target.recipe), bagUriOf(target.bag));
}

/**
 * THE ADDRESS CONTRACT, for every record call at this door: the call names a wiki (`args.recipe`), and naming none reads the
 * worn face's daemon wiki, `recipe: "default"`; the answer names it. A bag alone names a layer of that default wiki, never a
 * store of its own: `args.bag` picks one layer inside the recipe's stack (`refuseUnstackedLayer` proves the membership).
 * `personal` and `working` name that wiki's own layer of the word; a full address passes as written.
 */
export function readContainer(args: Readonly<Record<string, unknown>>, _verb: string): Omit<MemeArgs, "uri"> {
  const recipe = unmarked(optionalStringArg(args, "recipe")) ?? "default";
  const bag = unmarked(optionalStringArg(args, "bag"));
  return { recipe, bag: bag !== null && isOwnLayerWord(bag) ? wikiSlotUri(slugOfRecipe(recipe), bag) : bag };
}

/**
 * THE LAYER BELONGS TO THE WIKI: a bag named beside a recipe stands only where that wiki's own stack holds it (its expanded
 * recipe, or a layer its engine mounts). A bag the stack lacks refuses `wiki-layer-unstacked`, moves nothing, and names the
 * wikis whose recipes stack it and the layers this wiki stacks, so the caller names one of them.
 */
export async function refuseUnstackedLayer(opts: Pick<MemeVerbOptions, "composite" | "recipeOf" | "recipesStacking" | "faceLane"> & { readonly bagsAlone?: true }, target: { readonly recipe: string | null; readonly bag: string | null }, verb: string): Promise<void> {
  if (target.recipe === null || target.bag === null) return;
  const bag = bagUriOf(target.bag);
  // A LIT SIBLING'S OWN LANE stands proven already: the lit set resolved this bag for that face and checked its owner
  // (`face-lane`), so it belongs to that face's daemon wiki though the mount's composite never stacks it.
  if (opts.faceLane && bagUriOf(opts.faceLane.bag) === bag) return;
  const slug = target.recipe === "default" ? DAEMON_WIKI_SLUG : target.recipe;
  // A door that reads a wiki by its stores alone mounts another wiki's layers, which say nothing of the stack this call names.
  if (!(opts.bagsAlone && slug !== DAEMON_WIKI_SLUG) && opts.composite.storeForBag(bag)) return;
  const rec = await opts.recipeOf?.(slug);
  // The daemon wiki rests no recipe page: its stack stands mounted here.
  const stack = rec ? expandRecipe(recipeFromRecord(rec, slug)) : slug === DAEMON_WIKI_SLUG ? opts.composite.layerIds : [];
  if (stack.includes(bag)) return;
  const others = ((await opts.recipesStacking?.(bag)) ?? []).filter((s) => s !== slug);
  const named = others.length > 0 ? `the wikis whose recipes stack it: ${others.map((s) => `lar://${s}/`).join(" · ")}` : "no wiki's recipe stacks it that this face reads";
  throw new VerbRefusal("wiki-layer-unstacked", `wiki-layer-unstacked: ${verb} wiki "${target.recipe}" holds no layer "${bag}" in its stack; ${named}.${stack.length > 0 ? ` This wiki stacks: ${stack.join(" · ")}.` : ""} Its own layers read bag=${OWN_LAYER_WORDS.join(", bag=")}. Nothing moved.`);
}

/** A bag's own store, by the three reaches in order: a mounted layer (writable for a put), an
 *  instance slot's doc through THE ONE resolver, a registered bag by access. Null when none reaches. */
async function storeOfBag(opts: MemeVerbOptions, slug: string, bag: string, mode: "put" | "get"): Promise<LarTiddlerStore | null> {
  const mounted = mode === "put" ? opts.composite.writableStoreForBag(bag) : opts.composite.storeForBag(bag);
  if (mounted) return mounted;
  const kind = wikiSlotKindOf(slug, bag);
  if (kind === "temp") return null;   // volatile — lives in the wiki island alone, never reached
  if (kind && opts.slotStore) return opts.slotStore(slug, kind, bag, { mint: mode === "put" });
  return (await opts.reach?.(bag, bag)) ?? null;
}

/**
 * THE FORK REMEMBERS ITS BASE AT A BAG'S DOOR, by the composite's own rule (`override-base.ts`,
 * `CompositeStore._withOverrideBasesNow`). A put into a wiki's WORKING layer reaches the layer's own store and never
 * `CompositeStore.put`, so the door names the base itself. A title the layer already holds live keeps the base it named (a
 * store that replaces records whole would drop it). Any other title names the carrier identity of the first record the
 * wiki's stack holds beneath the layer, live; a tombstone names none. Like the composite's fork, it asks no read cap: the
 * base names a hash on the writer's own copy, and the fresher read that weighs it reads canon with none either. An
 * instrument, never a gate: where a layer beneath stands unreached here (no mount, no reach, no floor), the walk stops and
 * the copy lands unstamped, as the composite leaves a layer it cannot read now. The walk runs at landing, past the gates.
 */
function forkBaseOf(opts: MemeVerbOptions, slug: string, workingBag: string, working: LarTiddlerStore): (title: string) => Promise<string | null> {
  let beneath: Promise<readonly string[]> | null = null;
  const stackBeneath = (): Promise<readonly string[]> => (beneath ??= (async () => {
    const rec = await opts.recipeOf?.(slug);
    const stack: readonly string[] = rec ? expandRecipe(recipeFromRecord(rec, slug)) : [];
    const at = stack.indexOf(workingBag);
    return at < 0 ? [] : stack.slice(at + 1);
  })());
  const stores = new Map<string, Promise<LarTiddlerStore | null>>();
  const storeOf = (bag: string): Promise<LarTiddlerStore | null> => {
    let hit = stores.get(bag);
    if (!hit) {
      hit = storeOfBag(opts, slug, bag, "get").catch(() => null).then((s) => s ?? floorStoreOf(opts, bag));
      stores.set(bag, hit);
    }
    return hit;
  };
  return async (title) => {
    const held = await working.get(title);
    if (held && held.meta?.deleted !== true) return overrideBaseOf(held);
    for (const bag of await stackBeneath()) {
      const store = await storeOf(bag);
      if (!store) return null;
      const lower = await store.get(title);
      if (!lower) continue;
      return lower.meta?.deleted === true ? null : carrierHashOf(lower.tiddler);
    }
    return null;
  };
}

/** The sink for one bag's own store; a put into a wiki's working layer forks its override base (`forkBaseOf`). */
function bagSink(opts: MemeVerbOptions, slug: string, bag: string, store: LarTiddlerStore, origin: ChangeOrigin, mode: "put" | "get"): MemeSink {
  return storeMemeSink(store, bag, origin, mode === "put" && isWorkingLayerBag(bag) ? forkBaseOf(opts, slug, bag, store) : undefined);
}

/**
 * Resolve a named wiki's bag + store for a READ: the whole cascade top-down, the first bag holding a record under the root,
 * live or tombstoned; when none does, the designated bag's store (the read answers null there, never a refusal for an
 * absent meme). A wiki's WRITE never comes here: it lands in the wiki's own engine through the tiddler door.
 */
async function reachRecipeBag(
  opts: MemeVerbOptions, slug: string, uri?: string,
): Promise<{ bag: string; store: LarTiddlerStore }> {
  const rec = await opts.recipeOf?.(slug);
  if (!rec) throw new Error(`meme: recipe "${slug}" not found in any registry plane — run \`lares put title=${slug}:lar:/// create=true\` first`);
  const designated = designatedBagOf(rec, slug);
  // The first layer of the stack that reaches a store at all: where the designated bag stands unreached for this face (no seat
  // in the wiki's working layer), an absent meme still reads absent there, never a refusal.
  let reachable: { bag: string; store: LarTiddlerStore } | null = null;
  if (uri) {
    for (const bag of expandRecipe(recipeFromRecord(rec, slug))) {
      const store = await storeOfBag(opts, slug, bag, "get");
      if (!store) continue;
      reachable ??= { bag, store };
      // THE FIRST BAG THAT HOLDS A RECORD ANSWERS, A TOMBSTONE INCLUDED. A tombstone shadows every bag
      // beneath it, as the wiki's own composite reads it (`CompositeStore.get`): the read stops there and
      // that bag's store answers the meme absent. A bag that holds no record at all lets the walk go on.
      if (await store.get(uri)) return { bag, store };
    }
  }
  const store = await storeOfBag(opts, slug, designated, "get");
  if (store) return { bag: designated, store };
  if (reachable) return reachable;
  throw new Error(`meme: recipe "${slug}" designates bag "${designated}", which this island neither mounts nor reaches by access`);
}

interface Resolved {
  /** The bag the cap gate checks against. */
  readonly bag: string;
  readonly sink: MemeSink;
  /** True on the anchor — the daemon's own live wiki, where the in-VM face renders. */
  readonly anchor: boolean;
  /** True where the realm's grant answers: a named realm's counted registration, or a steward's write on the realm
   *  doc. A realm-carried bag stands in no registry of this vessel's own, so its cap reads the realm. */
  readonly realmGrant?: boolean;
}

/** The cap a resolved container answers to: the realm's grant where it reached the bag, this vessel's own otherwise. */
function capOf(realmGrant: boolean | undefined, cap: VerbContext["cap"]): VerbContext["cap"] {
  return realmGrant ? async () => ({ ok: true }) : cap;
}

/** A wiki's instance slot addressed as a bag — `lar:///ha.ka.ba/wikis/<slug>/<working|personal|temp>`. */
const WIKI_SLOT_BAG_RE = /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\/(temp|working|personal)$/;

/** The cascade's config tiddler naming where a `lar:` save lands in this wiki (island-adaptor reads it). */
const CURRENT_WIKI_BAG = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

/** The bag this wiki's cascade names for a save, or "" where no write layer stands. */
export const writeBagOf = (opts: Pick<MemeVerbOptions, "tw5">): string =>
  (opts.tw5.$tw.wiki as { getTiddlerText?: (t: string, d?: string) => string }).getTiddlerText?.(CURRENT_WIKI_BAG, "") ?? "";

/**
 * The bag the anchor's cap gate checks: the one the in-wiki cascade routes a `lar:` title to — the same
 * bag a write through the live wiki lands in: the daemon's mounted working layer.
 */
export function anchorBagOf(opts: Pick<MemeVerbOptions, "tw5">): string {
  const configured = writeBagOf(opts);
  if (!configured) throw new NoWorkingLayerRefusal("The write into the daemon's own wiki", "Wait until the daemon working layer attaches, or name another container (a `lar://<wiki>/<path>` address or bag=<slug>).");
  return configured;
}

async function resolveSink(opts: MemeVerbOptions, target: Omit<MemeArgs, "uri"> & { readonly uri?: string }, origin: ChangeOrigin, mode: "put" | "get"): Promise<Resolved> {
  if (opts.faceLane) return laneResolved(opts.faceLane, target, origin);
  await refuseUnstackedLayer(opts, target, "meme");
  if (target.bag) {
    // THE LAYER OF THE ADDRESSED WIKI (`refuseUnstackedLayer` proved the stack holds it): the wiki's composite mounts it, its
    // instance slot answers through THE ONE slot-doc resolver, and a registered bag answers by access. One road, no realm, direct
    // composite or reach door beside it.
    const bag = bagUriOf(target.bag);
    const slot = WIKI_SLOT_BAG_RE.exec(bag);
    const slug = slot ? slot[1]! : target.recipe === "default" || target.recipe === null ? DAEMON_WIKI_SLUG : target.recipe;
    if (!slot) {
      // A bag the realm carries is ONE book: a steward's placement lands on the realm doc the registration names, and a
      // member's read reads it there, never this vessel's own layer of the same name (the two-chests drift the ruling forbids).
      const realm = await (mode === "put" ? opts.realmWritable : opts.realmReadable)?.(bag);
      if (realm) return { bag, sink: storeMemeSink(realm, bag, origin), anchor: false, realmGrant: true };
      // A listed book that has not come answers so: no bag of the same name here speaks or takes a word in its stead.
      const away = await opts.realmAway?.(bag);
      if (away) throw away;
      if (mode === "put") {
        // A library bag this island mounts no layer of answers by its registry entry, as a get does (access, never load).
        // Any mounted layer keeps the composite's verdict, so a read-only mount stays shut.
        const library = opts.composite.storeForBag(bag) ? null : await opts.libraryWritable?.(bag);
        const waits = library || isHouseCanonBag(bag) || opts.composite.writableStoreForBag(bag) ? null : await opts.realmRefusal?.(bag);
        if (waits) throw waits;
        return { bag, sink: library ? storeMemeSink(library, bag, origin) : compositeMemeSink(opts.composite, bag, origin), anchor: false };
      }
    }
    const store = await storeOfBag(opts, slug, bag, mode);
    if (!store) throw new Error(`meme: wiki "${target.recipe ?? "default"}" stacks "${bag}", which this island neither mounts nor reaches by access`);
    return { bag, sink: slot ? bagSink(opts, slug, bag, store, origin, mode) : storeMemeSink(store, bag, origin), anchor: false };
  }
  if (target.recipe && target.recipe !== "default") {
    const { bag, store } = await reachRecipeBag(opts, target.recipe, target.uri);
    return { bag, sink: storeMemeSink(store, bag, origin), anchor: false };
  }
  // The anchor: the daemon's own wiki, its cascade routing the records to the top bag.
  return { bag: anchorBagOf(opts), sink: wornWikiSink(wikiMemeSink(opts.tw5.$tw.wiki), opts.tw5, origin), anchor: true };
}

/** A house canon bag's floor snapshot, where the floor this island mounted carries one. */
function floorStoreOf(opts: MemeVerbOptions, bag: string): LarTiddlerStore | null {
  return isHouseCanonBag(bag) ? (opts.floorCanon?.(bag) ?? null) : null;
}

/**
 * THE READ GATE, for every door that reads one container. The read cap gates the bag that answers; and A HOUSE CANON READ WITH
 * NO CAP ON THE LIVE DOCUMENT READS THE FLOOR: a face outside the Kahu cabal registers no house canon bag (the live documents
 * rest in the Kahu realm), so where its cap names none, or the island reaches no live document at all, the bag's floor snapshot
 * answers, read-only and with no cap asked, since the floor's blobs rest public by CID. The answer says so (`floor: true`). A
 * house canon bag the floor carries no snapshot of (a tier under `public`) keeps its refusal, and a WRITE never comes here: it
 * asks the Kahu predicate at its own door (`requireKahuReach`).
 */
async function resolveRead(
  opts: MemeVerbOptions, target: Omit<MemeArgs, "uri"> & { readonly uri?: string }, origin: ChangeOrigin, cap: VerbContext["cap"],
): Promise<Resolved & { readonly floor?: true }> {
  const fromFloor = (bag: string): (Resolved & { readonly floor: true }) | null => {
    const store = floorStoreOf(opts, bag);
    return store ? { bag, sink: storeMemeSink(store, bag, origin), anchor: false, floor: true } : null;
  };
  let resolved: Resolved;
  if (opts.faceLane) {
    // A lane reads its own document alone: no floor snapshot stands in for it.
    resolved = laneResolved(opts.faceLane, target, origin);
    const proof = await cap("read", resolved.bag);
    if (!proof.ok) throw new Error(`cap-denied: read on ${resolved.bag} required (${proof.reason ?? "no reason"})`);
    return resolved;
  }
  try { resolved = await resolveSink(opts, target, origin, "get"); }
  catch (err) {
    // No live layer and nothing reaches the layer by access: a house canon layer of the wiki's stack still reads its floor. A
    // layer the wiki does not stack keeps its refusal; the floor stands in for no other wiki's layer.
    if (isVerbRefusal(err) && err.reason === "wiki-layer-unstacked") throw err;
    const floor = target.bag ? fromFloor(bagUriOf(target.bag)) : null;
    if (!floor) throw err;
    return floor;
  }
  const proof = await capOf(resolved.realmGrant, cap)("read", resolved.bag);
  if (proof.ok) return resolved;
  const floor = resolved.anchor ? null : fromFloor(resolved.bag);
  if (!floor) throw new Error(`cap-denied: read on ${resolved.bag} required (${proof.reason ?? "no reason"})`);
  return floor;
}

/**
 * THE DOOR WITHHOLDS temp and the protected homes:
 * the control and secret homes, `cap/**`, the volatile VM plane. The internal reads refuse it by the same name.
 */
function refuseStayHome(title: string, verb: string): void {
  if (withheldFromDoor(title)) {
    throw new VerbRefusal("tiddler-withheld", doorWithheldReason(title, verb));
  }
}

/**
 * THE ONE-LAYER READ, for the doors that read a record of one layer of a wiki's stack: the one sink and its read gate (`resolveRead`: a mounted
 * layer, an instance slot, a registered bag by access, the floor snapshot where the face holds no read on a live house canon
 * document), handed back as the bag's sink beside the bag it answered from.
 */
export async function readBagStore(
  opts: MemeVerbOptions, target: { readonly recipe: string | null; readonly bag: string }, origin: ChangeOrigin, cap: VerbContext["cap"],
): Promise<{ readonly bag: string; readonly sink: MemeSink; readonly floor?: true }> {
  const { bag: answered, sink, floor } = await resolveRead(opts, target, origin, cap);
  return { bag: answered, sink, ...(floor ? { floor } : {}) };
}

/**
 * THE ONE-LAYER WRITE, for the doors that land or remove a record in one layer of a wiki's stack: the layer's own store by the
 * one sink (`resolveSink`: a lit sibling's lane, a realm steward's write, a wiki's instance slot, a layer the wiki's composite
 * mounts writable, an unmounted library bag by its registry entry), then THE WRITE GATE in its one order: the Kahu predicate, then the edit cap on the bag (the realm's
 * grant where the realm reached it). A layer the island cannot write refuses by name, and nothing shadows up. `layer` names the slot where the bag addresses a wiki's instance slot.
 */
export async function writeBagStore(
  opts: MemeVerbOptions, target: { readonly recipe: string | null; readonly bag: string }, origin: ChangeOrigin,
  cap: VerbContext["cap"], verb: string, who: KahuAsker,
): Promise<{ readonly bag: string; readonly sink: MemeSink; readonly layer?: WikiSlotKind }> {
  const { bag, sink, realmGrant } = await resolveSink(opts, target, origin, "put");
  await requireKahuReach(bag, opts.kahuReach, verb, who);
  const proof = await capOf(realmGrant, cap)("edit", bag);
  if (!proof.ok) throw new Error(`cap-denied: edit on ${bag} required (${proof.reason ?? "no reason"})`);
  const slot = WIKI_SLOT_BAG_RE.exec(bag);
  return { bag, sink, ...(slot ? { layer: slot[2] as WikiSlotKind } : {}) };
}

/**
 * THE PAGE A LISTING ANSWERS. A verb's outcome carries at most `AUDIT_ARRAY_CAP` entries of any array and
 * turns a longer one into a count and a sample (`boundOutcomeOutput`, `verb-vm.ts`). A listing that named
 * its roots in one array would therefore reach its reader as no roots at all once a seat held more than
 * the cap. So the listing pages at the cap: every answer carries its roots whole, and `next` names the
 * cursor of the page behind it.
 */
export const MEME_LIST_PAGE = AUDIT_ARRAY_CAP;

/** The page size a caller asked for, held inside the outcome's cap; absent or unreadable reads as the cap. */
function pageLimitOf(raw: unknown): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && /^[0-9]+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  return Number.isInteger(n) && n >= 1 ? Math.min(n, MEME_LIST_PAGE) : MEME_LIST_PAGE;
}

/** One root of a recipe's listing: the listing's own entry, and the bag whose record answered it. */
type StackListing = MemeListing & { readonly bag: string; readonly floor?: true };

/**
 * A NAMED RECIPE'S LISTING READS THE STACK, as its projection does: every root the wiki resolves, each
 * answered by the first bag that holds a record under it. A tombstone in a bag above shadows the bags
 * beneath, so a carrier the wiki deleted lists nowhere; a root two bags hold lists once, from the upper
 * one, under that bag's own render. Each entry names the bag that answered. A bag the island neither
 * mounts nor reaches gets named in `unreached`, so a partial listing says so.
 */
async function listRecipeStack(
  opts: MemeVerbOptions, slug: string, page: { tree: boolean; after: string | null; limit: number },
  origin: ChangeOrigin, cap: (access: "read", bag: string) => Promise<{ ok: boolean; reason?: string }>,
): Promise<Record<string, unknown>> {
  const rec = await opts.recipeOf?.(slug);
  if (!rec) throw new Error(`meme: recipe "${slug}" not found in any registry plane — run \`lares put title=${slug}:lar:/// create=true\` first`);
  const layers: Array<{ bag: string; store: LarTiddlerStore; sink: Pick<MemeSink, "titles" | "read"> }> = [];
  const unreached: string[] = [];
  const candidates = new Set<string>();
  for (const bag of expandRecipe(recipeFromRecord(rec, slug))) {
    const store = await storeOfBag(opts, slug, bag, "get");
    // An instance slot with no store holds no record yet (nothing minted its doc), and `temp` lives in the
    // wiki island alone: neither hides a root. Any other bag with no store stands unreached, by name.
    if (!store) { if (!wikiSlotKindOf(slug, bag)) unreached.push(bag); continue; }
    const titles = await store.listVisible();
    const base = storeMemeSink(store, bag, origin);
    layers.push({ bag, store, sink: { titles: () => titles, read: (title) => base.read(title) } });
    // A root's title carries no `#`; a title at or before the cursor rode an earlier page.
    for (const title of titles) if (!title.includes("#") && (page.after === null || title > page.after)) candidates.add(title);
  }
  // THE READ CAP GATES THE BAG THAT ANSWERS, as the read's own gate does (a projection asks for the one bag
  // its walk stopped at). A slot the wiki composes and nobody registered holds no root and answers none, so
  // it asks for no cap; a bag that answers a root the caller may not read refuses the listing by name.
  // A HOUSE CANON LAYER THE CALLER HOLDS NO READ ON ANSWERS FROM ITS FLOOR SNAPSHOT (`resolveRead`'s law, per layer): the
  // root lists under the floor's render and its entry says so; a root the floor does not carry yet lists nowhere.
  const allowed = new Map<string, Pick<MemeSink, "titles" | "read"> | null>();
  const mayRead = async (bag: string): Promise<Pick<MemeSink, "titles" | "read"> | null> => {
    if (allowed.has(bag)) return allowed.get(bag)!;
    const proof = await cap("read", bag);
    const floor = proof.ok ? null : floorStoreOf(opts, bag);
    if (!proof.ok && !floor) throw new Error(`cap-denied: read on ${bag} required (${proof.reason ?? "no reason"})`);
    allowed.set(bag, floor ? storeMemeSink(floor, bag, origin) : null);
    return allowed.get(bag)!;
  };
  const roots: StackListing[] = [];
  let next: string | null = null;
  for (const uri of [...candidates].sort()) {
    let answered: (typeof layers)[number] | null = null;
    for (const layer of layers) {
      const held = await layer.store.get(uri);
      if (!held) continue;
      // The first bag that holds a record answers: a live root lists from it, a tombstone shadows the rest.
      if (!held.meta?.deleted && isMemeRoot(uri, held.tiddler as unknown as TiddlerFields)) answered = layer;
      break;
    }
    if (!answered) continue;
    if (roots.length >= page.limit) { next = roots[roots.length - 1]!.uri; break; }
    const floorSink = await mayRead(answered.bag);
    const listed = await listOneMeme(uri, floorSink ?? answered.sink, page.tree);
    if (listed) roots.push({ ...listed, bag: answered.bag, ...(floorSink ? { floor: true as const } : {}) });
  }
  return { recipe: slug, bags: layers.map((l) => l.bag), ...(unreached.length > 0 ? { unreached } : {}), roots, next };
}

export function makeMemeListReactor(opts: MemeVerbOptions): VerbReactor {
  return async (args, ctx) => {
    const target = readContainer(args, "meme-list");
    const tree = args["tree"] === true || args["tree"] === "1" || args["tree"] === "true";
    const page = { tree, after: optionalStringArg(args, "after") ?? null, limit: pageLimitOf(args["limit"]) };
    const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
    if (target.recipe && target.recipe !== "default" && !target.bag && !opts.faceLane) {   // a bag beside the recipe picks one layer of its stack
      const answer = await listRecipeStack(opts, target.recipe, page, origin, ctx.cap);
      return { has: familyHas(target.recipe, answer, "family-list"), ...answer };
    }
    const { bag, sink, floor } = await resolveRead(opts, target, origin, ctx.cap);
    const answer = { bag, ...(floor ? { floor: true } : {}), ...(await listMemePage(sink, page)) };
    return { has: familyHas(bag, answer, "family-list"), ...answer };
  };
}

/** The targets `meme-project` renders: every projection but the carrier itself, which reads through `tiddler-get`. */
const PROJECT_VERB_TARGETS = ["md", "html", "tid", "json"] as const;

export function makeMemeProjectReactor(opts: MemeVerbOptions): VerbReactor {
  return async (args, ctx) => {
    const target = readTarget(args, "meme-project");
    refuseStayHome(target.uri, "meme-project");
    const to = stringArg(args, "to");
    if (!to) throw new Error("meme-project: args.to is required (md · html · tid · json)");
    // THE CARRIER ITSELF READS THROUGH THE ONE DOOR: `mem` left this verb's targets for `tiddler-get` with `meme: true` and
    // `aperture: "arc"` (`lares get title=<uri> aperture=arc`), which pages the composed carrier on slot boundaries.
    if (!(PROJECT_VERB_TARGETS as readonly string[]).includes(to)) {
      throw new Error(`meme-project: unknown target "${to}"; it renders md · html · tid · json, and the carrier itself reads through tiddler-get (meme: true, aperture: "arc")`);
    }
    const projectTarget = projectTargetOf(to);
    const dialect = optionalStringArg(args, "dialect") ?? undefined;
    const tongue = optionalStringArg(args, "tongue") ?? undefined;
    if (projectTarget !== "md" && (dialect || tongue)) {
      throw new Error(`meme-project: dialect=/tongue= weave the "md" target alone; got "${projectTarget}"`);
    }
    const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
    const { bag, sink, anchor } = await resolveRead(opts, target, origin, ctx.cap);
    // A projection renders the meme's TEXT: the same pointer refusal the read gives, at every seat.
    if (await holdsUnreadPointer(target.uri, sink)) {
      throw new VerbRefusal(POINTER_BODY_CODE, `${POINTER_BODY_CODE}: ${target.uri} holds a pointer whose body rests in the content tier; meme-project renders no pointer body.`);
    }
    if (anchor) {
      const face = (opts.tw5.$tw as LaresTw5Extension).lares?.meme;
      if (!face) throw new Error("meme-project: the anchor wiki publishes no $tw.lares.meme (the meme-face startup module is absent)");
      return { ...face.project(target.uri, projectTarget, { ...(dialect ? { dialect } : {}), ...(tongue ? { tongue } : {}) }) };
    }
    if (projectTarget !== "md") {
      throw new Error(`meme-project: "${projectTarget}" renders through a wiki and projects from the anchor only; a recipe or bag target projects md`);
    }
    const meme = await readMeme(target.uri, sink);
    if (!meme) throw new VerbRefusal("tiddler-absent", `tiddler-absent: no meme stands under ${target.uri} in ${bag}, so meme-project projects nothing`);

    // THE STORE PATH, `md`: the recorded-target record (`submissionTitleOf(uri)`) is a RENDERED
    // pair's sidecar, never a carrier a store's `readMeme` can answer — a store seat holds carrier
    // text alone. So the store path's target is the explicit flag, or CommonMark/no-tongue, NEVER a
    // recorded default (that default belongs to a door that already holds the rendered pair, which
    // this one does not). Pins resolve by PREFETCH: every `aka`/`kanawai` target this carrier names
    // ({@link pinTargetsOf} — the one place the AKA line is read before the weave, since this
    // reactor has no live resolver to call synchronously mid-walk) reads once, up front, into a
    // plain map; the weave's `resolve` option is then a synchronous lookup over it.
    const pinMap = new Map<string, string | null>();
    for (const t of pinTargetsOf(meme.text)) pinMap.set(t, (await readMeme(t, sink))?.text ?? null);
    return {
      ...projectCarrierText(meme.text, target.uri, projectTarget, {
        ...(dialect ? { profile: profileOf(dialect) } : {}),
        ...(tongue ? { tongue } : {}),
        resolve: (t: string) => pinMap.get(t) ?? null,
      }),
    };
  };
}
