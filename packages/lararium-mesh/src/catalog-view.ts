/**
 * catalog-view — the catalog split by face (sealed-store#/owed, U1).
 *
 * No vessel-wide content key mints, so no document that names several faces' entries seals under one key. The catalog
 * dissolves in two: a FLOOR catalog (F) naming public, signed infrastructure alone, readable at the floor and by a herm,
 * and a per-face catalog (D) naming that face's own entries, at an address the face's secret derives, sealed under that
 * face's content key (`FACE_CATALOG_BAG_ID`, sealed beside the daemon wiki's slots). A herm wears no face, so it reads F
 * alone; a lit face reads F with its own D laid over it. The sealed D hydrates only through the daemon island's holder,
 * so a boot EXPECTS the face (`expectFace`: its entries wait in memory) until that holder stands, then binds it.
 *
 * THE VIEW stands where the one catalog handle stood and keeps its shape, so a consumer that reads `doc()` or writes
 * through `change()` keeps its logic: reads merge the face's entries over the floor's, and each write lands on the half
 * its entry class names (`catalogEntryHalf`). One change over a canon entry and a wiki entry lands each on its own half. With no
 * face lit (the anon floor, a herm) every entry rests on the floor, and the lift (`liftFaceCatalogEntries`) carries the face
 * entries a floor wrote into the face's catalog once that face stands, leaving the floor its public entries alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { getConflicts, getObjectId } from "@automerge/automerge";
import { type AutomergeUrl, type DocHandle, type Repo } from "@automerge/automerge-repo";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { FACE_CATALOG_ADDRESS_DOMAIN } from "./domains.js";
import { materializeSharedLarDoc } from "./deterministic-doc.js";
import { privateDocUrl } from "./layer-address.js";
import { CATALOG_CORPUS_PREFIX, CATALOG_DOC_URI, CROSSROADS_DOC_URI, DAEMON_BAG_ID, LARARIUM_DOC_URI, FLOOR_DOC_URI, bagUri, isBagId, recipeUri, wikiUri } from "./lar-uris.js";
import { storedRecord } from "./stored-record.js";
import { isHouseCanonBag } from "./kahu-canon-reach.js";
import { ownEntry, plainField, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { mergeRecord, type MutableLarTiddlerRecord } from "./automerge-doc-store/merge.js";

/** The half of the split catalog an entry rests on: `floor` (F, public) or `face` (D, the lit face's own). */
export type CatalogHalf = "floor" | "face";

/** The bag the face's catalog document answers to, sealed under the lit face (sealed-store#/owed, T2). */
export { FACE_CATALOG_BAG_ID } from "./register-bags.js";

const REALM_ROOT = bagUri("realm");
const FLOOR_ENTRIES: ReadonlySet<string> = new Set([
  CATALOG_DOC_URI, FLOOR_DOC_URI, CROSSROADS_DOC_URI, DAEMON_BAG_ID, LARARIUM_DOC_URI, REALM_ROOT,
  // The daemon wiki's recipe and canon bag stand on the floor with the daemon document (U1): its slots are D.
  recipeUri("catalog", "daemon"),
]);
const WIKIS_ROOT = `${wikiUri("")}`;

/** The field a bag's catalog entry carries its declared read tier in (the declaring act stamps it). */
export const CATALOG_ENTRY_TIER_FIELD = "cap-tier";

/**
 * A PUBLIC book's entry: a bag id whose entry carries the exact tier `public`. Any other value, a missing field or a title
 * that names no bag fails toward the face, never toward F.
 */
export function isPublicBagEntry(title: string, entry: StoredLarRecord | null | undefined): boolean {
  return isBagId(title) && !!entry && plainField(entry, CATALOG_ENTRY_TIER_FIELD) === "public";
}

/**
 * Which half a catalog entry rests on. F names public, signed infrastructure: the registry's own pointers (catalog,
 * oracle, crossroads), the joined corpora, the live house canon, the realm plane's pointers and standing, the daemon
 * wiki's floor half, and the floor's own vessel-only slot documents (a draft floor, a working floor), which the anon
 * lift reads and burns. Every other entry (a user bag, a wiki and its recipe, a face plane, a slot
 * binding, a title nothing classes) rests on the face: an entry that names no class never lands on the floor. A bag entry that
 * carries `cap-tier = public` (the entry `bag declare --tier public` stamps) names a public book and rests on F too, and so
 * does a bag entry the vessel itself minted at its floor (`isVeilBagEntry`); given no entry, the title alone decides. A house canon bag (`isHouseCanonBag`) takes no catalog entry at all (it rests in the Kahu
 * realm), and a title naming one classes to F, so no face's half ever holds a pointer to canon.
 */
/**
 * A VEIL ENTRY: a bag entry the vessel itself minted at its floor, with no face (`face-reach = vessel-only`, the mark the floor's
 * slot documents already carry). It names the vessel's OWN content (the-veil-ladder#/the-base-model: "its own local content,
 * no group"), so it rests on the floor's half, mounts with no face worn, and no face's catalog ever lifts it. Only the exact
 * value reads; anything else fails toward the face. THE MARK AND THE SEAL TRAVEL TOGETHER: whoever stamps it files the entry's
 * document under the floor's rest key in the same act (a `floor/slot` entry of the place's daemon document, `device-daemon-docs`), since the sealed map
 * holds a face-half document and leaves a floor-half one to its filing.
 */
export function isVeilBagEntry(title: string, entry: StoredLarRecord | null | undefined): boolean {
  return isBagId(title) && !!entry && plainField(entry, "face-reach") === "vessel-only";
}

export function catalogEntryHalf(title: string, entry?: StoredLarRecord | null): CatalogHalf {
  if (entry !== undefined && entry !== null && isPublicBagEntry(title, entry)) return "floor";
  if (entry !== undefined && entry !== null && isVeilBagEntry(title, entry)) return "floor";
  if (FLOOR_ENTRIES.has(title) || isHouseCanonBag(title)) return "floor";
  if (title.startsWith(CATALOG_CORPUS_PREFIX) || title.startsWith(`${REALM_ROOT}/`)) return "floor";
  if (title.startsWith(WIKIS_ROOT) && /\/drafts\/[^/]+$/.test(title)) return "floor";
  return "face";
}

/** The wiki a vessel that wears no face stands on: the herm, the wiki of the place. */
export const FLOOR_WIKI = "herm";

/**
 * A VESSEL THAT WEARS NO FACE BOOTS NO USER WIKI (the sealing scope): before a face lights, a wiki whose canon bag rests on
 * a face's half (`catalogEntryHalf`) reads sealed to a face no session wears, so its documents neither load nor rest. And
 * every boot rests at the floor (stable-founding-road#/cold-start): the floor STANDS, since a floor that ended its process
 * over a wiki would leave its operator no unlock door. So either shore refuses THAT wiki by name, stands on `FLOOR_WIKI`,
 * and names the waiting wiki where the page and the CLI read it, never on the island's mount silence. `source` names who
 * chose the wiki: the boot's own ask (`boot-arg`) or a lit face's home preference (`home-preference`).
 */
export class FloorWikiRefusal extends Error {
  override readonly name = "FloorWikiRefusal";
  readonly reason = "wiki-awaits-face";
  constructor(readonly wikiId: string, readonly source: string) {
    super(`wiki-awaits-face: wiki ${wikiId} (named by ${source}) awaits your face: lares wear — a vessel that wears no face boots no user wiki, so it stands on its floor wiki (${FLOOR_WIKI})`);
  }
}

/** The refusal of `wikiId` by name (`FloorWikiRefusal`) when no face is worn and its canon bag's catalog entry rests on a face's half; else null. */
export function facelessWikiWaits(input: {
  readonly wikiId: string;
  readonly source: string;
  readonly wikiBagId: string;
  readonly faceWorn: boolean;
  readonly catalog: Readonly<Record<string, StoredLarRecord>> | undefined;
}): FloorWikiRefusal | null {
  if (input.faceWorn) return null;
  return catalogEntryHalf(input.wikiBagId, input.catalog?.[input.wikiBagId] ?? null) === "face" ? new FloorWikiRefusal(input.wikiId, input.source) : null;
}

/**
 * A BOOT FOUNDS NO WIKI: `wiki init` does. A boot asked for a wiki whose canon bag its catalog names nowhere refuses it here and
 * mints nothing. The name may hold a typo, or the entry may still travel from the face's other device; a document made here would
 * then stand as that wiki's rival.
 */
export class UnfoundedWikiRefusal extends Error {
  override readonly name = "UnfoundedWikiRefusal";
  readonly reason = "wiki-not-founded";
  constructor(readonly wikiId: string) {
    super(`wiki-not-founded: this vessel's catalog names no wiki ${wikiId}, and a boot founds none: run lares wiki init ${wikiId}, or wait for the catalog of your other device to arrive`);
  }
}

/** The canon document the catalog names for a wiki, or its refusal by name. */
export function foundedCanonUrl(catalog: LarDoc | undefined, slot: { readonly wikiSlug: string; readonly wikiBagId: string }): string {
  const url = tiddlerText(ownEntry(catalog?.tiddlers, slot.wikiBagId));
  if (!url) throw new UnfoundedWikiRefusal(slot.wikiSlug);
  return url;
}

export type FaceCatalogRefusalReason = "secret-malformed" | "face-catalog-foreign";

/** A face catalog that the presented face's secret does not name. */
export class FaceCatalogRefusal extends Error {
  override readonly name = "FaceCatalogRefusal";
  constructor(readonly reason: FaceCatalogRefusalReason, detail: string) { super(`face catalog: ${reason}: ${detail}`); }
}

/** The face's catalog document: an address its secret alone derives, so no vessel without that secret finds or mints it. */
export function faceCatalogDocUrl(secret: Uint8Array): AutomergeUrl {
  if (!(secret instanceof Uint8Array) || secret.length !== 32) throw new FaceCatalogRefusal("secret-malformed", "a face's address secret carries 32 bytes");
  return privateDocUrl(FACE_CATALOG_ADDRESS_DOMAIN, secret);
}

/**
 * Open a face's catalog under that face's secret: the document its secret derives, found or materialized as the pinned
 * blank genesis. A url the secret does not derive (another face's catalog) refuses `face-catalog-foreign` and opens
 * nothing.
 */
export async function openFaceCatalog(repo: Repo, url: string, secret: Uint8Array): Promise<DocHandle<LarDoc>> {
  const own = faceCatalogDocUrl(secret);
  if (url !== own) throw new FaceCatalogRefusal("face-catalog-foreign", `${url.slice(0, 22)}… stands under another face's secret`);
  return materializeSharedLarDoc(repo, own, "board:face-catalog");
}

/** The parts of a catalog view, past its handle shape. */
export interface CatalogViewParts {
  readonly floorHandle: DocHandle<LarDoc>;
  /** The lit face's catalog, or null at the floor. */
  faceHandle(): DocHandle<LarDoc> | null;
  /** Lay a lit face's catalog over the floor (null: the floor alone). The view's listeners follow. A face entry the view
   *  held while it expected the face lands in that catalog first. */
  bindFace(face: DocHandle<LarDoc> | null): Promise<void>;
  /**
   * THE FACE EXPECTED: a lit face proved, its sealed catalog not yet open (it hydrates only once the daemon island's
   * holder stands). From here until `bindFace`, a face entry a write names rests in this view's memory alone, never in the
   * floor's document nor its history; reads see it, and the bind carries it into the face's catalog. No clock ends the
   * span: a stop before the bind drops the held entries, and the next boot writes them again.
   */
  expectFace(): void;
}

export type CatalogView = DocHandle<LarDoc> & CatalogViewParts;

const VIEW = Symbol.for("lararium.catalog-view");

/** The view parts behind a handle, or null when it reads one document alone. */
export function catalogViewOf(handle: DocHandle<LarDoc> | null | undefined): CatalogViewParts | null {
  return handle ? ((handle as unknown as Record<symbol, CatalogViewParts | undefined>)[VIEW] ?? null) : null;
}

/** Every entry the catalog's history holds at one title, on the half that rests it: more than one where two devices each made it apart. */
export function catalogSidesOf(catalog: DocHandle<LarDoc>, title: string): LarTiddlerRecord[] {
  const view = catalogViewOf(catalog), docs = view ? [view.faceHandle()?.doc(), view.floorHandle.doc()] : [catalog.doc()];
  const tiddlers = docs.find((doc) => ownEntry(doc?.tiddlers, title) !== undefined)?.tiddlers ?? catalog.doc()?.tiddlers;
  const apart = tiddlers && getObjectId(tiddlers as never) ? Object.values(getConflicts(tiddlers as never, title as never) ?? {}) as unknown as StoredLarRecord[] : [];
  return (apart.length > 1 ? apart : [ownEntry(tiddlers, title)]).flatMap((side) => plainRecordOrNull(side) ?? []);
}

/** The lit face's catalog url behind a handle, or null (a floor view, a plain handle). */
export function faceCatalogUrlOf(handle: DocHandle<LarDoc> | null | undefined): string | null {
  return catalogViewOf(handle)?.faceHandle()?.url ?? null;
}

/**
 * THE LIT FACE THIS PROCESS STANDS, by its floor catalog's url. A composition that lights a face names its catalog
 * here, and every accessor this process opens over that floor (a standing CLI door, a verb plane) reads the face's entries
 * over it; a process that names none (the direct store door with no vessel standing, a herm, a locked floor) reads the
 * floor's public entries alone. An island stands its own process and reads the grant it was handed, never this.
 */
const litFaceCatalogs = new Map<string, string>();

/** Name the lit face's catalog over `floorUrl` for this process. Returns the unnaming, which a teardown runs. */
export function standLitFaceCatalog(floorUrl: string, faceUrl: string): () => void {
  litFaceCatalogs.set(floorUrl, faceUrl);
  return () => { if (litFaceCatalogs.get(floorUrl) === faceUrl) litFaceCatalogs.delete(floorUrl); };
}

/** The lit face's catalog this process stands over `floorUrl`, or null. */
export function litFaceCatalogOf(floorUrl: string): string | null {
  return litFaceCatalogs.get(floorUrl) ?? null;
}

type ChangeListener = (payload: unknown) => void;

/**
 * The catalog as one handle over its two halves. It answers as the floor's handle (its `url`, `documentId`, readiness),
 * reads the face's entries over the floor's, and routes each write by its entry's class. A view with no face reads and writes
 * the floor alone.
 */
export function makeCatalogView(floor: DocHandle<LarDoc>, face: DocHandle<LarDoc> | null = null): CatalogView {
  let faceHandle = face;
  // The face entries held while the face stands expected and unbound (`expectFace`): memory alone.
  let held: LarDoc | null = null;
  let heldSeq = 0;
  const listeners = new Set<ChangeListener>();
  const relay = (payload: unknown): void => {
    const p = (payload ?? {}) as Record<string, unknown>;
    for (const l of [...listeners]) l({ ...p, handle: view, doc: merged() });
  };
  let merge: { floor: unknown; face: unknown; held: number; out: LarDoc | undefined } | null = null;
  const merged = (): LarDoc | undefined => {
    const fd = floor.doc();
    const dd = faceHandle?.doc() ?? (held && Object.keys(held.tiddlers).length ? held : undefined);
    if (!dd) return fd;
    if (merge && merge.floor === fd && merge.face === dd && merge.held === heldSeq) return merge.out;
    const out = { ...(fd ?? {}), tiddlers: { ...(fd?.tiddlers ?? {}), ...dd.tiddlers } } as LarDoc;
    merge = { floor: fd, face: dd, held: heldSeq, out };
    return out;
  };
  // Each road writes at the call and answers the halves' own promises, so a store refusal reaches the caller.
  const change = (fn: (doc: LarDoc) => void, opts?: unknown): Promise<void> => {
    const into = faceHandle;
    if (!into && held) {
      const parked = held;
      const before = JSON.stringify(Object.keys(parked.tiddlers));
      let touched = false;
      const stored = floor.change((fd) => { fn(routedDraft(fd, parked, () => { touched = true; })); }, opts as never);
      if (touched || JSON.stringify(Object.keys(parked.tiddlers)) !== before) { heldSeq++; relay({}); }
      return stored;
    }
    if (!into) return floor.change(fn, opts as never);
    let face: Promise<void> | undefined;
    const under = floor.change((fd) => { face = into.change((dd) => { fn(routedDraft(fd, dd)); }); }, opts as never);
    return Promise.all([under, face]).then(() => undefined);
  };
  const parts: CatalogViewParts = {
    floorHandle: floor,
    faceHandle: () => faceHandle,
    bindFace: (next) => {
      // A face that leaves takes the entries it held in memory with it: they never land in the next face's catalog.
      if (next === null && held !== null) { held = null; merge = null; heldSeq++; }
      if (next === faceHandle) return Promise.resolve();
      if (faceHandle && listeners.size) faceHandle.off("change", relay as never);
      faceHandle = next;
      merge = null;
      let stored: Promise<void> | undefined;
      if (faceHandle && held) {
        const parked = held;
        held = null;
        const titles = Object.keys(parked.tiddlers);
        if (titles.length) {
          stored = faceHandle.change((dd) => {
            for (const title of titles) {
              const plain = plainRecordOrNull(ownEntry(parked.tiddlers, title));
              if (plain !== null) dd.tiddlers[title] = storedRecord(plain);
            }
          });
        }
      }
      if (faceHandle && listeners.size) faceHandle.on("change", relay as never);
      return Promise.resolve(stored);
    },
    expectFace: () => {
      if (faceHandle || held) return;
      held = { tiddlers: {} } as unknown as LarDoc;
    },
  };
  const on = (event: string, listener: ChangeListener): unknown => {
    if (event !== "change") return floor.on(event as never, listener as never);
    if (listeners.size === 0) { floor.on("change", relay as never); faceHandle?.on("change", relay as never); }
    listeners.add(listener);
    return view;
  };
  const off = (event: string, listener: ChangeListener): unknown => {
    if (event !== "change") return floor.off(event as never, listener as never);
    listeners.delete(listener);
    if (listeners.size === 0) { floor.off("change", relay as never); faceHandle?.off("change", relay as never); }
    return view;
  };
  const once = (event: string, listener: ChangeListener): unknown => {
    if (event !== "change") return floor.once(event as never, listener as never);
    const one = (p: unknown): void => { off("change", one); listener(p); };
    return on("change", one);
  };
  const own: Record<PropertyKey, unknown> = { doc: merged, change, on, off, once, addListener: on, removeListener: off, [VIEW]: parts, ...parts };
  const view = new Proxy(floor, {
    get(target, prop) {
      if (Object.hasOwn(own, prop)) return own[prop];
      const value = Reflect.get(target, prop, target) as unknown;
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  }) as unknown as CatalogView;
  return view;
}

/**
 * A draft over both halves inside one change: reads see the face's entry over the floor's, an entry written lands on the
 * half its class names (and leaves the other), an entry deleted leaves both. Every other field of the document reads and
 * writes the floor's.
 */
function routedDraft(fd: LarDoc, dd: LarDoc, onFace?: () => void): LarDoc {
  const halfOf = (title: string, entry?: StoredLarRecord): LarDoc => (catalogEntryHalf(title, entry) === "face" ? dd : fd);
  const read = (title: string): unknown => ownEntry(dd.tiddlers, title) ?? ownEntry(fd.tiddlers, title);
  const tiddlers = new Proxy({} as Record<string, unknown>, {
    get: (_t, prop) => (typeof prop === "string" ? read(prop) : undefined),
    set: (_t, prop, value) => {
      if (typeof prop !== "string") return false;
      const into = halfOf(prop, value as StoredLarRecord);
      const other = into === dd ? fd : dd;
      if (into === dd) onFace?.();
      // AN ENTRY THAT STAYS ON ITS HALF MERGES FIELD BY FIELD, so two devices writing it at once each keep the field they moved;
      // one new to this half lands whole.
      const held = ownEntry(into.tiddlers, prop), next = plainRecordOrNull(value as StoredLarRecord);
      if (held && next && !storedDeleted(held)) mergeRecord(held as MutableLarTiddlerRecord, next, false);
      else into.tiddlers[prop] = storedRecord(value as StoredLarRecord);
      if (Object.hasOwn(other.tiddlers, prop)) delete other.tiddlers[prop];
      return true;
    },
    deleteProperty: (_t, prop) => {
      if (typeof prop !== "string") return true;
      if (Object.hasOwn(fd.tiddlers, prop)) delete fd.tiddlers[prop];
      if (Object.hasOwn(dd.tiddlers, prop)) { delete dd.tiddlers[prop]; onFace?.(); }
      return true;
    },
    has: (_t, prop) => typeof prop === "string" && (Object.hasOwn(dd.tiddlers, prop) || Object.hasOwn(fd.tiddlers, prop)),
    ownKeys: () => [...new Set([...Object.keys(fd.tiddlers), ...Object.keys(dd.tiddlers)])],
    getOwnPropertyDescriptor: (_t, prop) => {
      if (typeof prop !== "string") return undefined;
      const value = read(prop);
      return value === undefined ? undefined : { value, writable: true, enumerable: true, configurable: true };
    },
  });
  return new Proxy(fd, {
    get: (target, prop) => (prop === "tiddlers" ? tiddlers : Reflect.get(target, prop)),
  });
}

/** What a sealed face catalog's lift waits on: the face's change rests sealed (false: it still waits in memory). */
export interface LiftSealGate { readonly restsSealed: () => Promise<boolean> }

/**
 * THE LIFT: every face entry a floor wrote before the face stood (the anon floor's bags and wikis, a plane registered
 * before the seat) moves into the face's catalog and leaves the floor, so the floor names public entries alone. An entry the
 * face already holds keeps the face's value. Idempotent: a second run moves nothing. Returns the titles that left the floor.
 *
 * THE FLOOR LETS GO ONLY OF WHAT RESTS SEALED. A sealed face catalog (`gate`) takes the entries first, and the floor drops
 * them only once the face's change rests sealed: a seal its holder refuses leaves that change in memory alone, and a
 * stand-down then would drop the entries from both documents. So a refused seal leaves the floor whole, and the next lift
 * (a later boot's, idempotent over the entries the face already holds) releases them.
 */
export function liftFaceCatalogEntries(floor: DocHandle<LarDoc>, face: DocHandle<LarDoc>): Promise<string[]>;
export function liftFaceCatalogEntries(floor: DocHandle<LarDoc>, face: DocHandle<LarDoc>, gate: LiftSealGate): Promise<string[]>;
export async function liftFaceCatalogEntries(floor: DocHandle<LarDoc>, face: DocHandle<LarDoc>, gate?: LiftSealGate): Promise<string[]> {
  const titles = Object.keys(floor.doc()?.tiddlers ?? {}).filter((title) => catalogEntryHalf(title, ownEntry(floor.doc()?.tiddlers, title) as StoredLarRecord) === "face");
  if (titles.length === 0) return [];
  const taken = face.change((dd) => {
    const fd = floor.doc();
    for (const title of titles) {
      if (Object.hasOwn(dd.tiddlers, title)) continue;
      const entry = ownEntry(fd?.tiddlers, title);
      if (entry === undefined) continue;
      const plain = plainRecordOrNull(entry as never);
      if (plain === null) continue;
      dd.tiddlers[title] = storedRecord(plain);
    }
  });
  // The floor's release leans on the face's write having stored: a refused store then leaves the floor whole.
  await taken;
  const release = async (): Promise<string[]> => { await floor.change((fd) => { for (const title of titles) delete fd.tiddlers[title]; }); return titles; };
  if (!gate) return release();
  return gate.restsSealed().then((sealed) => (sealed ? release() : []), () => []);
}

/** Every lit face's own view over one floor, by PersonaGroup (`faceViewBook`). */
export interface FaceViewBook {
  /** The view a face reads and registers through: the worn face's own, else a sibling's F with its own D. */
  viewOf(group: string): DocHandle<LarDoc>;
  /** Every entry any face's view reads, merged (the vessel's own bridge reading, never a face's). */
  everyEntry(): LarDoc | undefined;
}

/**
 * THE SIBLING FACES' OWN VIEWS (sealed-store#/owed, U1): a face lit beside the worn one (`lightFace`) reads and registers
 * through its OWN view, the floor with its own D, never the worn face's. A sibling's D holds its entries in the view's memory
 * (`expectFace`): its seal under the sibling's own chain stays owed, so it rests nowhere, and its entries re-derive from the
 * sibling's proof at each lighting. With no worn face, every group reads a sibling view.
 */
export function faceViewBook(floor: DocHandle<LarDoc>, worn: { readonly group: string; readonly view: DocHandle<LarDoc> } | null): FaceViewBook {
  const siblings = new Map<string, CatalogView>();
  const viewOf = (group: string): DocHandle<LarDoc> => {
    if (worn && group === worn.group) return worn.view;
    let view = siblings.get(group);
    if (!view) { view = makeCatalogView(floor); view.expectFace(); siblings.set(group, view); }
    return view;
  };
  return {
    viewOf,
    everyEntry: () => {
      const docs = [worn?.view.doc() ?? floor.doc(), ...[...siblings.values()].map((v) => v.doc())].filter((d): d is LarDoc => d !== undefined);
      if (docs.length <= 1) return docs[0];
      return { ...docs[0]!, tiddlers: Object.assign({}, ...docs.map((d) => d.tiddlers)) } as LarDoc;
    },
  };
}
