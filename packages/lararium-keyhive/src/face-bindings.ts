/**
 * face-bindings — WHICH DOCUMENTS A WIKI LAYS UNDER A FACE, and the seat that decides it.
 *
 * One stand of this module answers every slot binding a vessel's wikis ask (`resolveBinding`): the worn face's layers, each lit
 * hat's own, or the floor's where no face sits. It holds the worn face's seat (its grant, its fleet watch, the lift of its floor
 * records) and the watch that names each wiki whose bindings moved. It reads documents, catalogs and hives, and no engine.
 *
 * ONE SEAT, ONE LIFT, ONE WATCH stand per vessel: on a node in the daemon island, beside the engine; in a browser in the vessel worker.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-bindings
 */
import { bootWait } from "@lararium/mesh/boot-wait";
import { hexToBytes as meshHexToBytes } from "@lararium/mesh/crypto";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { userIdOf } from "@lararium/mesh/user-id";
import { onStoresNamed } from "@lararium/mesh/wiki-stores";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { floorRegistryOf, type FloorRegistry } from "@lararium/mesh/floor-registry";
import { DocumentUnavailableRefusal } from "@lararium/mesh/find-or-throw";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { DAEMON_WIKI_SLUG, hatOfWikiId, hatSlugOf, isHermWiki, isPlaceWiki, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { foundFaceCatalog } from "@lararium/mesh/worn-catalog";
import { faceWho } from "@lararium/mesh/face-who";
import { handedWikisOf } from "@lararium/mesh/handed-wiki";
import { bookReader, landsOn, sharersSaid, type BookReader } from "@lararium/mesh/book-reader";
import type { RealmWord } from "@lararium/mesh/island";
import { PLACE_WIKIS } from "@lararium/mesh/recipe-planes";
import { wordsOfWikis } from "@lararium/mesh/wiki-by-word";
import { waitHandle } from "@lararium/mesh/wait-handle";
import { nameSlotDoc } from "@lararium/mesh/slot-notice";
import { hearthName } from "@lararium/mesh/hearth-roster";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { AutomergeUrl, DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { catalogCanonAddress, effectiveRecipeOf, findOrThrow, makeCatalogAccessor, recipeSlugsOf, type CanonHome, type DaemonBehaviorOptions, type FaceWikis, type IslandContext, type SlotBindings } from "@lararium/tw5";
import { bareId as bareKey } from "./bare-id.js";
import { base64ToBytes } from "./bytes-base64.js";
import { lateWords, type LiftRepo } from "./anon-lift.js";
import { requireDyadReader, type DyadReader } from "./dyad-reader.js";
import { homeStoreOf } from "./home-store.js";
import { faceHomeOver, type FaceHome } from "./face-home.js";
import { bookOfFace, type FaceBook } from "./face-book.js";
import { standWikiMeeting } from "./wiki-meeting.js";
import { canonHomeOver } from "./canon-home.js";
import { FacelessIdentityRefused, standFaceIdentity } from "./face-identity-gate.js";
import { verifyFaceGrantRecord } from "./face-grant-record.js";
import { IngestOvertaken, makeFaceSeat, makeGroupDocListener, watchFaceSeatFleet, type GroupDocHandle } from "./face-seat.js";
import { followHandedBags } from "./handed-bags.js";
import { type HiveDoor } from "./hive-port.js";
import { layerStanding, type HeldLayer } from "./layer-standing.js";
import type { LeaseFrontier } from "./lease-frontier.js";
import { hatLayersOf, makeLitFaceDocs, type DaemonLayerKind, type LitFace } from "./lit-face-target.js";
import { seatGrantsReader } from "./carried-seat.js";
import { type SlotNoticeDoor, slotAnnouncer } from "./slot-announcer.js";
import { makeSlotDocResolver, type SlotDocResolver } from "./slot-doc-resolver.js";
import type { JoinedWikis } from "./wiki-grants.js";
import { watchWikiSeats, type WikiSeatWatch } from "./wiki-seat-watch.js";

/** What a binding reads of the place that stands it: its documents and its fixed-title records, and no engine. */
export type BindingContext = Pick<IslandContext, "repo" | "composite" | "catalogUrl" | "faceCatalogUrl" | "floorUrl" | "vesselState" | "secretStore" | "placeDaemonUrl" | "floorKey" | "nexus">;
type DaemonAuth = NonNullable<IslandMsg_Manifest["daemonAuth"]>;
type BoundSlots = Awaited<ReturnType<NonNullable<DaemonBehaviorOptions["resolveBinding"]>>>;

export interface FaceBindingPorts {
  readonly auth: DaemonAuth;
  /** Every face lit beside the worn one, by bare atom key. */
  readonly siblings: () => ReadonlyMap<string, JoinedFaceAuth>;
  /** Each lit face's own hive. Absent where this place reaches none. */
  readonly hiveDoor: ((key: string | null) => Promise<HiveDoor>) | null;
  /** Where each slot document gets named ahead of its first byte. */
  readonly slotNotices?: SlotNoticeDoor | undefined;
  readonly dyadReading?: DyadReader | undefined;
  /** These bags belong to that face (or to the place, by its own key); `laid` names a wiki whose layers just stood under it. */
  readonly owns: (key: string, bags: readonly string[], laid?: string) => void;
  /** Settles once the worn face proved itself here (`standWornIdentity`), or refuses. */
  readonly custody: (ctx: BindingContext) => Promise<unknown>;
  /** Settles once the daemon wiki's own layers stand, ahead of the lift. */
  readonly layersStand: (ctx: BindingContext) => Promise<void>;
  /** The light a composed hat still runs, by its key-id. */
  readonly waking?: (keyId: string) => Promise<void> | undefined;
  /** Hear the wikis whose bindings moved, and those that left. */
  readonly seatsMoved: (slugs: readonly string[], left: readonly string[]) => void;
  /** What ends with this stand. */
  readonly onStop: (stop: () => void) => void;
}

const ownSlots = (bound: SlotBindings, slug: string): string[] => bound.personalUrl !== null ? [wikiSlotUri(slug, "personal")] : [];

/** The worn face's seat as it stands: its group, its device edge, the catalog its planes read by, and each change of the daemon document. */
export interface SeatStand {
  readonly group: string; readonly edge: NonNullable<DaemonAuth["deviceEdge"]>;
  readonly catalog: ReturnType<typeof makeCatalogAccessor>;
  /** Hears each daemon-layer change after the seat's own wakes (ea's door retries its attach here). */
  readonly onDaemonChange: (hear: () => void) => void;
}

/** THE WORN FACE PROVES ITSELF: Gate A, the Binding Gate and the sealed anchor, over the face's own hive. A face with no pins refuses before any door gets asked. */
export async function standWornIdentity(at: { readonly auth: DaemonAuth; readonly doorOf: (key: string) => Promise<HiveDoor>; readonly lease: LeaseFrontier; readonly dyadReading?: DyadReader | undefined }): Promise<void> {
  const { auth } = at;
  if (!auth.atom && !auth.personaGroupId && !auth.signerDid && !auth.personaKel && !auth.deviceEdge) throw new FacelessIdentityRefused();
  const door = auth.atom ? await bootWait("island-hive", "the worn face's own hive at the vessel", at.doorOf(auth.atom.key)) : null;
  await bootWait("island-gate", "the worn face's identity: Gate A, the Binding Gate and the sealed anchor", (async () => standFaceIdentity({
    hiveId: door?.id ?? "",
    ...(auth.atom ? { faceVerifyingKey: auth.atom.key } : {}),
    // The face pins ride CONDITIONALLY: the gate runs in full or grants no persona caps at all.
    ...(auth.personaGroupId ? { personaGroupId: auth.personaGroupId } : {}),
    ...(auth.faceAnchor ? { faceAnchor: auth.faceAnchor } : {}),
    ...(auth.signerDid  ? { signerDid:  auth.signerDid }  : {}),
    ...(auth.personaKel ? { personaKel: auth.personaKel } : {}),
    ...(auth.deviceEdge ? { deviceEdge: auth.deviceEdge } : {}),
    ...(at.lease.kind === "epoch" ? { expectedEpoch: at.lease.n } : {}),
    // THE DYAD'S SHADOW over this vessel's own device edge, asked of the vessel's own fold of its fleet board.
    ...(auth.deviceEdge
      ? { dyad: await requireDyadReader(at.dyadReading, "the Binding Gate")(auth.deviceEdge.personaRootDid, auth.deviceEdge.deviceVerifyingKey) } : {}),
  }))());
}

export type FaceBindings = ReturnType<typeof faceBindings>;

export function faceBindings(ports: FaceBindingPorts) {
  const { auth: daemonAuth, hiveDoor, slotNotices, dyadReading } = ports;
  // A faceless floor labels the documents it binds with the PUBLIC place key; a lit face labels its own.
  const mintedByHex = daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey;
  // THE ONE SLOT-DOC RESOLVER — every site that names a wiki's working/personal doc reads
  // through it (the island's slot grants, the host mount by proxy,
  // `lares put bag=<a wiki slot>`, the daemon's own working layer). Built once the keyhive stands, over the
  // live context; the face-seat read rides the veil's own registry (a pin is standing, a seat is
  // capability), so a binding never delegates to an agent the veil cannot name.
  let slotDocs: SlotDocResolver | null = null;
  let faceSeat: ReturnType<typeof makeFaceSeat> | null = null;
  /** The lit sibling a hat's key-id names (`hatOfWikiId`), or null where none stands lit. */
  const litByKeyId = (keyId: string): JoinedFaceAuth | null => [...ports.siblings()].find(([key]) => hearthName(key) === keyId)?.[1] ?? null;
  /** The address of a face's own working layer of a wiki, computed from its private name. */
  const ownLayerUrl = (secretHex: string, slug: string, layer: "working" | "personal" = "working"): string => wikiLayers(meshHexToBytes(secretHex), slug)[layer];
  /** One lit face's own door to its hive at the vessel. */
  const doorOf = (key: string): Promise<HiveDoor> => {
    if (!hiveDoor) throw new WorkingLayerRefusal("hive-unreached", "this island reaches no hive, so no layer of that face reads");
    return hiveDoor(bareKey(key));
  };
  /** Where that face's own documents begin. */
  const homeOf = (ctx: BindingContext, key: string): FaceHome => faceHomeOver(ctx.repo, {
    begins: async (documentId) => { await (await doorOf(key)).begins(documentId); },
    holds: async (documentId) => (await doorOf(key)).holds(documentId),
  });
  /** One face's road to its canon documents (`canon-home`), under its own key and its own private name. */
  const privateNameOf = (secretOf: () => string | undefined) => (): Uint8Array => {
    const secret = secretOf();
    if (!secret) throw new WorkingLayerRefusal("face-name-absent", "this island holds no private name for that face, so its canon has no address");
    return meshHexToBytes(secret);
  };
  const canonHomeAt = (ctx: BindingContext, key: string, secretOf: () => string | undefined): { canonHome: CanonHome; book: FaceBook } => {
    const home = homeOf(ctx, key), privateName = privateNameOf(secretOf);
    return { canonHome: canonHomeOver(home, privateName), book: bookOfFace(home, privateName) };
  };
  const joins = new Map<string, ReadonlyMap<string, string>>();
  /**
   * What each lit face's own book says of its gathered wikis (`JoinedWikis`), heard afresh as that book moves. The first ask opens the
   * book, and until its words come the answer stands empty: a page then reads as signed by nobody known, never by somebody else.
   */
  const joinedOf = (ctx: BindingContext): JoinedWikis => (handleIndex) => {
    const face = [daemonAuth, ...ports.siblings().values()].find((one) => one.handleIndex === handleIndex);
    if (!hiveDoor || !face?.atom || !face.faceAddressSecret) return new Map();
    const key = bareKey(face.atom.key), held = joins.get(key);
    if (held) return held;
    const none = new Map<string, string>(); joins.set(key, none);
    const { book } = canonHomeAt(ctx, face.atom.key, () => face.faceAddressSecret), fault = (error: unknown): void => { console.warn(`[names] a face's book opened for no gathered wiki: ${String(error)}`); };
    void book.watch(() => { void book.joined().then((now) => { joins.set(key, now); }).catch(fault); }).catch((error: unknown) => { joins.delete(key); fault(error); });
    return none;
  };
  /** The worn face's road to its canon documents, or nothing where no face stands: the floor's canon begins at random. */
  const wornCanonHome = (ctx: BindingContext): { canonHome?: CanonHome; book?: FaceBook } => {
    const { atom } = daemonAuth;
    return !hiveDoor || !atom ? {} : canonHomeAt(ctx, atom.key, () => daemonAuth.faceAddressSecret);
  };
  /** EACH FACE'S OWN HOME AND BOOK, whoever gets worn: the one road every reader of a face's names takes. Nothing where no face stands. */
  const canonHomeOf = (ctx: BindingContext, who: DaemonAuth | JoinedFaceAuth): { canonHome?: CanonHome; book?: FaceBook } =>
    who === daemonAuth ? wornCanonHome(ctx) : who.atom ? canonHomeAt(ctx, who.atom.key, () => who.faceAddressSecret) : {};
  /** Stand one face's meeting with its other devices (`wiki-meeting`); null where this island wears no face or its name rests elsewhere. */
  const meetingOf = async (ctx: BindingContext, who: DaemonAuth | JoinedFaceAuth, catalog: DocHandle<LarDoc>, fault: (error: unknown) => void): Promise<(() => void) | null> => {
    const { atom, personaGroupId: circle, faceAddressSecret: secret } = who;
    const { book } = canonHomeOf(ctx, who);
    if (!atom || !circle || !book || !secret) return null;
    const door = await doorOf(atom.key);
    const meeting = await standWikiMeeting({ catalog, book, home: homeOf(ctx, atom.key), door, circle, privateName: privateNameOf(() => secret), fault });
    void meeting.tend().catch(fault);
    return meeting.stop;
  };
  /**
   * THE FACE WHOSE SESSION PLACED A CALL, read off the session's presenter as the face lanes read it: no presenter or the mount's key is
   * the worn face, a lit sibling's key is that sibling, and any other key names no face this place can tell (null).
   */
  const callingFace = (at: { readonly presenter?: string }): DaemonAuth | JoinedFaceAuth | null => {
    const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");
    const presenter = at.presenter === undefined ? null : bare(at.presenter);
    if (presenter === null || (daemonAuth.atom?.key !== undefined && presenter === bare(daemonAuth.atom.key))) return daemonAuth;
    return [...ports.siblings()].find(([key]) => bare(key) === presenter)?.[1] ?? null;
  };
  /** The lit face a visit names: its group, key, hive and catalog half. A shut face refuses `face-not-open`. */
  const litFaceOf = (ctx: BindingContext, handleIndex: number) => {
    const wornFace = typeof daemonAuth.handleIndex === "number" && daemonAuth.handleIndex === handleIndex;
    let lit: { readonly group: string; readonly key: string; readonly secret: string | undefined; readonly catalogUrl: string | null } | null = null;
    if (wornFace && daemonAuth.personaGroupId && daemonAuth.atom) lit = { group: daemonAuth.personaGroupId, key: daemonAuth.atom.key, secret: daemonAuth.faceAddressSecret, catalogUrl: ctx.faceCatalogUrl ?? null };
    else for (const [key, entry] of ports.siblings()) {
      if (entry.handleIndex !== handleIndex) continue;
      let catalogUrl: string | null = null;
      if (entry.faceAddressSecret) {
        // Isomorphic bytes: a browser island holds no `Buffer`.
        const secret = meshHexToBytes(entry.faceAddressSecret);
        try { catalogUrl = faceCatalogDocUrl(secret); } finally { secret.fill(0); }
      }
      lit = { group: entry.personaGroupId, key, secret: entry.faceAddressSecret, catalogUrl };
    }
    if (lit === null) throw new VerbRefusal("face-not-open", `face-not-open: ${faceWho(handleIndex)} stands shut on this island; a visit reads a lit face alone, and nothing ran.`);
    return lit;
  };
  /** The address of a lit face's own layer of its daemon wiki, computed from its private name; null where this island holds none. */
  const daemonLayerOf = (ctx: BindingContext) => (face: number, kind: DaemonLayerKind): string | null => {
    const { secret } = litFaceOf(ctx, face);
    return secret ? ownLayerUrl(secret, DAEMON_WIKI_SLUG, kind) : null;
  };
  /** What reads the lit faces' own daemon documents: who stands lit, where each one's layers stand, and which rest here. */
  const litDaemonDocs = (ctx: BindingContext) => ({
    worn: () => asLit(daemonAuth), siblings: litSiblingFaces, state: () => ctx.vesselState ?? null,
    layer: daemonLayerOf(ctx), rests: (face: number, url: string) => restsWith(litFaceOf(ctx, face).key)(url),
  });
  /** Whether that face's home on this device already keeps a document. */
  const restsWith = (key: string) => async (url: string): Promise<boolean> => { const id = documentIdOfUrl(url); return id !== null && (await doorOf(key)).holds(id); };
  /** Whether a layer holds a word on this device. An empty layer hides no share. */
  const holdsWords = (ctx: BindingContext, key: string) => async (url: string): Promise<boolean> => {
    if (!(await restsWith(key)(url))) return false;
    // A share that came before the first word left the layer a lock and no word: the search ends with nobody holding one.
    const layer = await findOrThrow(ctx.repo, url, "the face's own working layer").catch((error: unknown) => { if (error instanceof DocumentUnavailableRefusal) return null; throw error; }) as DocHandle<LarDoc> | null;
    return Object.keys(layer?.doc()?.tiddlers ?? {}).length > 0;
  };
  /** The lit faces' catalogs whose shares this island listens to: one that lands may move where a mounted wiki stands. */
  const sharesHeard = new WeakSet<DocHandle<LarDoc>>();
  /**
   * EACH LIT HAT BESIDE THE SEAT RESOLVES ITS OWN LAYERS of a wiki: its own private name, its own shares, its own home. Nothing of the seated
   * face stands in: no floor registry, no binding entry, and each layer registers on that hat's own reach before any write asks.
   */
  const hatSlots = new WeakMap<JoinedFaceAuth, SlotDocResolver>();
  const hatSlotsOf = (ctx: BindingContext, lit: JoinedFaceAuth): SlotDocResolver => {
    const held = hatSlots.get(lit);
    if (held) return held;
    const at = litFaceOf(ctx, lit.handleIndex!);
    const names = slotAnnouncer(slotNotices, "sibling", { registers: async (bagId) => { ports.owns(at.key, [bagId]); } });
    const docs = names.announcing(makeSlotDocResolver({
      repo: ctx.repo, daemonStore: ctx.composite,
      catalog: ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, at.catalogUrl) : null,
      mintedByHex: () => at.key, personaGroupId: at.group,
      faceSeated: async () => (await doorOf(at.key)).knows(bareKey(at.group)).catch(() => false),
      faceLayer: async (slug, kind) => {
        if (!at.secret) throw new WorkingLayerRefusal("face-name-absent", `this island holds no private name for that face, so its ${kind} layer of "${slug}" has no address`);
        return ownLayerUrl(at.secret, slug, kind);
      },
      announceLayer: (slug, kind, url) => names.announced(slug, kind, url), announceWorking: (slug, url) => names.announced(slug, "working", url),
      workingLayer: layerOfFace(ctx, at), userIdOf: (slug) => userIdOf(at.secret, slug), workingLayerRests: restsWith(at.key), faceHome: homeOf(ctx, at.key),
      workingLayerDoc: (url) => materializeSharedLarDoc(ctx.repo, url as AutomergeUrl, "board:working-layer"),
    }));
    hatSlots.set(lit, docs);
    return docs;
  };
  /** The recipe record a lit face reads a wiki by: its own catalog's, else the house floor's. */
  const recipeAtFace = async (ctx: BindingContext, handleIndex: number, slug: string): Promise<LarTiddlerRecord | null> => {
    const { catalogUrl } = litFaceOf(ctx, handleIndex);
    if (catalogUrl === null) return null;
    const catalog = ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, catalogUrl) : null, floor = ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : null;
    return (await effectiveRecipeOf(slug, { catalog, floor }))?.record ?? null;
  };
  /** The slug the seated face runs a hat's working layer under, where one share stands both in it; null where the layer belongs to that hat alone. */
  const seatSlugOf = async (ctx: BindingContext, slug: string, url: string): Promise<string | null> => {
    if (!daemonAuth.atom || !ctx.faceCatalogUrl) return null;
    const worn = layerOfFace(ctx, { group: daemonAuth.personaGroupId, key: daemonAuth.atom.key, secret: daemonAuth.faceAddressSecret, catalogUrl: ctx.faceCatalogUrl });
    if ((await worn(slug).catch(() => null))?.url === url) return slug;
    return null;
  };
  /**
   * A LIT HAT TAKES ITS OWN SEAT, as the worn face does at its wear: its catalog begins in its own home, for its layers read their
   * shares there, then its three layers. A face whose circle has not seated this device begins nothing: its words would rest
   * in the place's own document.
   */
  const hatSeats = async (ctx: BindingContext, lit: JoinedFaceAuth, fingerprint: string, trace: { wikiDocId: string; libraryBagDocIds: readonly string[] }): Promise<SlotBindings> => {
    const at = litFaceOf(ctx, lit.handleIndex!), door = await doorOf(at.key);
    if (!(await door.knows(bareKey(at.group)))) throw new VerbRefusal("face-unseated", `face-unseated: ${faceWho(lit.handleIndex!)} waits for its seat in its own circle on this device, so its daemon wiki begins no layer yet`);
    if (at.secret) await beginsCatalog(ctx, at.key, at.secret);
    return hatSlotsOf(ctx, lit).bindings(fingerprint, trace, DAEMON_WIKI_SLUG);
  };
  /** What an unseated hat's island mounts for a wiki beside its daemon wiki. */
  const hatWikiBindings = async (ctx: BindingContext, lit: JoinedFaceAuth, keyId: string, slug: string, mint: boolean): Promise<SlotBindings> => {
    const at = litFaceOf(ctx, lit.handleIndex!), record = await recipeAtFace(ctx, lit.handleIndex!, slug);
    await catalogOfFace(ctx, at);   // what another face handed over opens under the locks this catalog names
    if (record === null || at.catalogUrl === null || !ctx.catalogUrl) throw new VerbRefusal("wiki-unreached", `no-such-bag: ${faceWho(lit.handleIndex!)} reads no wiki named "${slug}" here`);
    const wikiUrl = await catalogCanonAddress(makeCatalogAccessor(ctx.repo, ctx.catalogUrl, at.catalogUrl), wikiBagUri(slug));
    if (wikiUrl === null) throw new VerbRefusal("wiki-unreached", `no-such-bag: ${wikiBagUri(slug)}`);
    const bound = await hatSlotsOf(ctx, lit).bindings("", { wikiDocId: wikiUrl, libraryBagDocIds: [] }, slug, { mint });
    ports.owns(at.key, ownSlots(bound, slug));
    const seatSlug = bound.workingUrl === null ? null : await seatSlugOf(ctx, slug, bound.workingUrl);
    return { ...bound, hat: { hearth: keyId, named: { record, wikiUrl, catalogUrl: at.catalogUrl, ...(seatSlug === null ? {} : { seatSlug }) } } };
  };
  /** WHICH LAYER OF A WIKI A LIT FACE STANDS IN (`layerStanding`), its shares judged by that face's own hive at the vessel. */
  const layerOfFace = (ctx: BindingContext, face: { readonly group: string | undefined; readonly key: string; readonly secret: string | undefined; readonly catalogUrl: string | null }) => async (slug: string): Promise<HeldLayer> => {
    const { secret } = face;
    if (!secret) throw new WorkingLayerRefusal("face-name-absent", `this island holds no private name for that face, so its layer of "${slug}" has no address`);
    const named = await catalogOfFace(ctx, face), catalog = named?.doc() ?? null;
    if (named && !sharesHeard.has(named)) { sharesHeard.add(named); onStoresNamed(named, () => seatWatch?.moved()); }
    // A guest lit beside this face may read its own layer too, and trusts no word there, so the face's own home gets named and answers first.
    const own = ownLayerUrl(secret, slug);
    if (await restsWith(face.key)(own)) await (await doorOf(face.key)).begins(documentIdOfUrl(own)!);
    return (await layerStanding({
      catalog, own: (wiki) => ownLayerUrl(secret, wiki), begun: holdsWords(ctx, face.key), hive: () => doorOf(face.key), circle: face.group,
    }, slug)).stands;
  };
  /**
   * A FACE'S HOME TRUSTS WHAT ITS CATALOG HANDS OVER from the moment that catalog opens here (`handed-bags`), and hears each later change
   * until the face leaves. A home that could not hear leaves the catalog open, and the next reader says it again.
   */
  const locksHeard = new Map<string, { readonly hearing: Promise<void>; left: boolean; stop?: () => void }>();
  const hearsLocks = async (of: string, catalog: DocHandle<LarDoc>): Promise<void> => {
    const key = bareKey(of), fault = (e: unknown): void => console.warn(`[handed-bags] the home of face ${key.slice(0, 12)}… could not learn a handed-over lock: ${e instanceof Error ? e.message : String(e)}`);
    const stood = locksHeard.get(key);
    if (stood) { await stood.hearing; return; }
    const heard: { hearing: Promise<void>; left: boolean; stop?: () => void } = { left: false, hearing: followHandedBags(catalog, () => doorOf(key), fault).then(
      (stop) => { if (heard.left) stop(); else heard.stop = stop; },
      (e: unknown) => { if (locksHeard.get(key) === heard) locksHeard.delete(key); fault(e); }) };
    locksHeard.set(key, heard);
    await heard.hearing;
  };
  /** A lit face's own catalog begins in that face's own home, at its light or at its daemon wiki's mount. */
  const beginsCatalog = async (ctx: BindingContext, key: string, secret: string): Promise<DocHandle<LarDoc>> => {
    const door = await doorOf(key), catalog = await foundFaceCatalog(secret, { repo: ctx.repo, begins: (documentId) => door.begins(documentId) });
    await hearsLocks(key, catalog);
    return catalog;
  };
  /** A lit face's own catalog, or null where this island holds no address for it. Every reader opens it here. */
  const catalogOfFace = async (ctx: BindingContext, face: { readonly key: string; readonly catalogUrl: string | null }): Promise<DocHandle<LarDoc> | null> => {
    if (!face.catalogUrl) return null;
    const catalog = await findOrThrow(ctx.repo, face.catalogUrl, "the face's catalog") as DocHandle<LarDoc>, key = bareKey(face.key);
    // A face that left while its catalog opened hears nothing.
    if (key === bareKey(daemonAuth.atom?.key ?? "") || ports.siblings().has(key)) await hearsLocks(key, catalog);
    return catalog;
  };
  /**
   * EACH LIT FACE'S CATALOG, HELD ONCE IT OPENS. The first ask waits on the open; where it failed, a later ask answers at once without it
   * and starts the open again behind itself, so a catalog that never opens slows no call.
   */
  const faceCatalogs = new Map<string, { held: DocHandle<LarDoc> | null; tried: boolean; opening: Promise<void> | null }>();
  const heldCatalogOf = async (ctx: BindingContext, handleIndex: number): Promise<DocHandle<LarDoc> | null> => {
    const face = litFaceOf(ctx, handleIndex);
    if (face.catalogUrl === null) return null;
    const at = faceCatalogs.get(face.catalogUrl) ?? { held: null, tried: false, opening: null };
    faceCatalogs.set(face.catalogUrl, at);
    if (at.held !== null) return at.held;
    at.opening ??= catalogOfFace(ctx, face).catch(() => null).then((handle) => { at.held = handle; at.tried = true; at.opening = null; });
    if (!at.tried) await at.opening;
    return at.held;
  };
  /** The wikis a lit face's own catalog names, and that face's relation; null where its catalog opens on no read here. */
  const wikisOfFace = async (ctx: BindingContext, handleIndex: number): Promise<FaceWikis & { readonly relation: string | null; readonly catalog: LarDoc } | null> => {
    const catalog = (await heldCatalogOf(ctx, handleIndex))?.doc() ?? null;
    const relation = daemonAuth.handleIndex === handleIndex ? daemonAuth.faceRelation : [...ports.siblings().values()].find((face) => face.handleIndex === handleIndex)?.faceRelation;
    if (catalog === null) return null;
    const lit = daemonAuth.handleIndex === handleIndex ? daemonAuth : [...ports.siblings().values()].find((face) => face.handleIndex === handleIndex);
    const mine = lit?.atom && lit.faceAddressSecret ? await canonHomeAt(ctx, lit.atom.key, () => lit.faceAddressSecret).book.pages().catch(() => null) : null;
    return { catalog, relation: relation ?? null, handed: handedWikisOf(catalog), slugs: recipeSlugsOf(catalog.tiddlers, "catalog"), mine, words: wordsOfWikis(mine) };
  };
  /** One lit face's own names, read as a terminal's door reads them, and whether its book still travels to this device. Null where it lists no wikis here. `realms` says who made each wiki, and the realms this house's folders name. */
  const bookOfLit = async (ctx: BindingContext, handleIndex: number, realms: readonly RealmWord[] = []): Promise<{ readonly names: BookReader; readonly waits: boolean } | null> => {
    const held = await wikisOfFace(ctx, handleIndex);
    return held && { names: bookReader({ mine: held.mine ?? null, handed: held.handed, house: ["default", ...PLACE_WIKIS, ...held.slugs], realms }), waits: !held.mine };
  };
  /** What each face standing here calls its own wikis, by id: for a sentence this house says to its own person, never for another house. */
  const wordsOfFaces = async (ctx: BindingContext): Promise<Record<string, string>> => {
    const faces = [daemonAuth, ...ports.siblings().values()].flatMap(({ handleIndex }) => typeof handleIndex === "number" ? [handleIndex] : []);
    return Object.fromEntries((await Promise.all(faces.map((face) => wikisOfFace(ctx, face).catch(() => null)))).flatMap((held) => [...held?.words ?? []]));
  };
  /**
   * THE SLUG A FACE RUNS A WIKI UNDER, where another face spoke it: a slug that face's own catalog names stands; any
   * other word reads by that face's own names book, its own words first, and two wikis of one word refuse by name.
   */
  const slugAtFace = async (ctx: BindingContext, handleIndex: number, said: string): Promise<string> => {
    if (isPlaceWiki(said) || said === DAEMON_WIKI_SLUG) return said;
    const held = await wikisOfFace(ctx, handleIndex);
    if (held === null || held.slugs.includes(said)) return said;
    const names = bookReader({ mine: held.mine ?? null, handed: held.handed, house: held.slugs }), several = names.shared({ wiki: said });
    if (several.length > 0) throw new VerbRefusal("address-word-shared", `address-word-shared: ${faceWho(handleIndex)} holds ${several.length} wikis that go by ${said}; name one: ${sharersSaid(several)}. Nothing ran.`);
    return landsOn(names.lead({ wiki: said })) ?? said;
  };
  // V3: every slot document the resolver answers reaches the vessel's bag map before any write lands in it
  // (`slot-notice`): the face's derived layer addresses stand under no catalog entry.
  // A FACE'S OWN LAYER OF A WIKI (its `personal` layer) registers on the mounted face's hive before the
  // vessel hears its name (`owns`), so the vessel seals it under that face from its first byte. The floor
  // wears no face: its layers file as the vessel's own (`announceFloor`) and register nothing here.
  const wornSlots = slotAnnouncer(slotNotices, "worn", {
    registers: async (bagId) => {
      if (daemonAuth.atom) ports.owns(daemonAuth.atom.key, [bagId]);
    },
  });
  const announced = wornSlots.announced;
  const announcing = wornSlots.announcing;
  /** The face-named wave's target over the lit set (`lit-face-target`): a sibling's daemon slot opens at its own wear alone. */
  const asLit = (f: { readonly handleIndex?: number; readonly personaGroupId?: string; readonly faceRelation?: string }): LitFace | null =>
    typeof f.handleIndex === "number" && f.personaGroupId ? { handleIndex: f.handleIndex, group: f.personaGroupId, relation: f.faceRelation ?? null } : null;
  const litSiblingFaces = (): LitFace[] => [...ports.siblings().values()].map(asLit).filter((f): f is LitFace => f !== null);
  // THE FLOOR'S REGISTRY (`floor-registry`): the daemon document's floor entries, gated on the floor's rest key as the vessel
  // granted it for this composition. A grant that names none reads as a place that derives no floor key.
  let floorRegistry: FloorRegistry | null = null;
  /** The place's own daemon document, opened on the first ask, where the worn face mounts another. */
  const placeDaemonOf = (ctx: BindingContext, url: string): (() => Promise<CompositeStore>) => {
    let opened: Promise<CompositeStore> | null = null;
    return () => opened ??= findOrThrow(ctx.repo, url, "the place's daemon document").then((handle) => {
      const place = new CompositeStore();
      place.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(handle as never, DAEMON_BAG_ID), writable: true });
      return place;
    }).catch((error: unknown) => { opened = null; throw error; });
  };
  const floorOf = (ctx: BindingContext): FloorRegistry =>
    (floorRegistry ??= floorRegistryOf(ctx.placeDaemonUrl ? placeDaemonOf(ctx, ctx.placeDaemonUrl) : ctx.composite, () => ctx.floorKey === "stands" ? null : ctx.floorKey ?? "floor-unkeyed"));
  // THE KEPT SPECS FOLLOW THE SEAT (`wiki-seat-watch`): the wikis whose bindings this island answered, read again on each event
  // that may move the worn face's seat, and named to the vessel where they read otherwise.
  let seatWatch: WikiSeatWatch | null = null;
  const seatWatchOf = (ctx: BindingContext): WikiSeatWatch => (seatWatch ??= watchWikiSeats({
    read: async (slug) => {
      const hat = hatOfWikiId(slug), lit = hat === null ? null : litByKeyId(hat);
      if (hat !== null) {
        if (lit === null) throw new Error("its face stands shut");
        return hatWikiBindings(ctx, lit, hat, hatSlugOf(slug)!, false);
      }
      const slots = slotDocsOf(ctx), trace = boundTraces.get(slug)!;
      return slots.bindings(trace.fingerprint, trace.recipeTrace, slug, { mint: false });
    },
    post: ports.seatsMoved,
  }));
  /** The recipe trace each answered wiki bound on. */
  const boundTraces = new Map<string, { readonly fingerprint: string; readonly recipeTrace: { readonly wikiDocId: string; readonly libraryBagDocIds: readonly string[] } }>();
  /** A resolver whose mints reach the watch: a layer another door minted belongs in the wiki's own island too. */
  const mintsHeard = (resolver: SlotDocResolver): SlotDocResolver => ({
    ...resolver,
    slotDoc: async (...call) => { const out = await resolver.slotDoc(...call); if (call[2]?.mint !== false) seatWatch?.moved(call[0]); return out; },
  });
  const slotDocsOf = (ctx: BindingContext): SlotDocResolver => {
    if (slotDocs) return slotDocs;
    slotDocs = mintsHeard(announcing(makeSlotDocResolver({
      repo: ctx.repo,
      floor: floorOf(ctx),
      // THE VEIL FLOOR'S WIKI SLOT names itself to the vessel as the vessel's own, before its first byte (it seals under the floor's rest key).
      ...(slotNotices ? { announceFloor: (slug: string, kind: "working" | "personal", documentId: string) => nameSlotDoc(slotNotices, wikiSlotUri(slug, kind), documentId, { floor: true }) } : {}),
      ...(slotNotices ? { announceLifted: (slug: string, documentId: string) => nameSlotDoc(slotNotices, wikiBagUri(slug), documentId, { lifted: true }) } : {}),
      // THE WORKING LAYER names itself before it materializes, so its first save finds its bag mapped.
      announceWorking: (slug: string, url: string) => announced(slug, "working", url),
      daemonStore: ctx.composite,
      catalog: ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null,
      mintedByHex: () => mintedByHex,
      ...(daemonAuth.stand ? { stand: daemonAuth.stand } : {}),
      floorMinter: () => ({ mintedByHex: daemonAuth.placeVerifyingKey }),
      ...(daemonAuth.personaGroupId ? { personaGroupId: daemonAuth.personaGroupId } : {}),
      // THE WORN FACE'S PERSONAL LAYER of each wiki: its own, at the address its private name computes. No book
      // names it, and a face whose home holds no name refuses by that word.
      ...(daemonAuth.atom ? {
        faceLayer: async (slug: string, kind: "personal") => {
          const secret = daemonAuth.faceAddressSecret;
          if (!secret) throw new WorkingLayerRefusal("face-name-absent", `this island holds no private name for the worn face, so its ${kind} layer of "${slug}" has no address`);
          return ownLayerUrl(secret, slug, kind);
        },
        announceLayer: (slug: string, kind: "personal", url: string) => announced(slug, kind, url),
      } : {}),
      faceSeated: async () => faceSeat ? faceSeat.seated() : !!(daemonAuth.atom && daemonAuth.personaGroupId && hiveDoor && await (await doorOf(daemonAuth.atom.key)).knows(bareKey(daemonAuth.personaGroupId)).catch(() => false)),
      seatSettled: async () => { await faceSeat?.settled(); },
      // THE WORKING SLOT: the layer the worn face stands in, and whether it rests here already.
      ...(daemonAuth.atom ? { workingLayer: layerOfFace(ctx, { group: daemonAuth.personaGroupId, key: daemonAuth.atom.key, secret: daemonAuth.faceAddressSecret, catalogUrl: ctx.faceCatalogUrl ?? null }), userIdOf: (slug: string) => userIdOf(daemonAuth.faceAddressSecret, slug) } : {}),
      ...(hiveDoor && daemonAuth.atom ? { workingLayerRests: restsWith(daemonAuth.atom.key), faceHome: homeOf(ctx, daemonAuth.atom.key) } : {}),
      workingLayerDoc: (url) => materializeSharedLarDoc(ctx.repo, url as AutomergeUrl, "board:working-layer"),
    })));
    return slotDocs;
  };

  // THE FACE'S SEAT STANDS OVER THE COMPOSITION, right behind custody: its grant take, its fleet watch and its group document read
  // the keyhive, the catalog, the secret home and the Repo, and no engine, so its verdict lands before the daemon's TW5 boot. Every
  // binding a face composition answers waits on this verdict (`seatReading`); the face's intent door, which reads the engine,
  // stands at ea over the same seat. Null where the composition stands no seat (the floor, or a face without its lineage).
  const seatStands = new WeakMap<object, Promise<SeatStand | null>>();
  const standSeat = (ctx: BindingContext): Promise<SeatStand | null> => {
    const standing = seatStands.get(ctx);
    if (standing) return standing;
    const fresh = standSeatOnce(ctx);
    seatStands.set(ctx, fresh);
    return fresh;
  };
  const standSeatOnce = async (ctx: BindingContext): Promise<SeatStand | null> => {
    await ports.custody(ctx);
    // THE HIVE'S OWN WORD MOVES THE WATCH: a seat that lands after the catalog named its layer, by news a peer sent, reads each
    // mounted wiki again with no other event.
    if (daemonAuth.atom && hiveDoor && ctx.faceCatalogUrl) {
      const hive = await doorOf(daemonAuth.atom.key);
      ports.onStop(hive.onSeatsMoved(() => { seatWatch?.moved(); faceSeat?.seatsMoved(); }));
    }
    // Grant arrivals and founder-proof wakes drive the joinee's single serialized seat act.
    if (!(daemonAuth.personaGroupId && daemonAuth.deviceEdge && daemonAuth.personaKel && daemonAuth.atom && hiveDoor && ctx.catalogUrl)) return null;
    const group = daemonAuth.personaGroupId;
    const edge = daemonAuth.deviceEdge;
    // The worn face's own hive: its seat in the circle reads there, and a grant's events land there.
    const hive = await doorOf(daemonAuth.atom.key);
    const catalog = makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl);
    faceSeat = makeFaceSeat({
      group, selfVerifyingKey: edge.deviceVerifyingKey, personaRootDid: edge.personaRootDid,
      personaKel: daemonAuth.personaKel,
      knowsAgent: (agent) => hive.knows(bareKey(agent)),
      // ── leaf-fleet: THE CARRIED GRANT, read before the plane (`seatGrantsReader`, carried-seat). A leaf with no road to the
      // face's hearth never holds the persona plane; a grant a person carried to it by file rests in this vessel's own
      // secret home, and the seat judges it by the same verifier as a synced one. ──
      grants: seatGrantsReader({ carried: ctx.secretStore, plane: () => homeStoreOf(catalog, personaBagIdFor(group)), group, deviceKey: edge.deviceVerifyingKey }),
      // The founder's standing, off this vessel's own fold of the face's fleet board: no reader composed reads nothing as clear.
      founderStanding: async (key) => requireDyadReader(dyadReading, "the grant founder")(edge.personaRootDid, key),
      verify: verifyFaceGrantRecord,
      // The hive rests what it hears before it answers, so a grant's events outlive this island with no second store.
      ingest: async (record, admit) => { await hive.hear(record.capEvents.map(base64ToBytes), () => { if (!admit()) throw new IngestOvertaken(); }); },
      // THE LIFT WAITS ON THE WORKING LAYER'S ATTACH (an event): the seat's verdict stands over the composition, before the
      // engine boots, and the lift moves floor records under the face only once the marker attached the layer they land in.
      lift: async () => {
        await ports.layersStand(ctx);
        // The seat landed, so every wiki bound at the floor binds under the face once its entries stand.
        const lifted = await slotDocsOf(ctx).liftFloor({ landed: () => seatWatch?.moved() });
        if (lifted.moved.length + lifted.finished.length > 0)
          console.log(`[daemon] the seat landed: ${lifted.moved.length} floor record(s) moved under the face, ${lifted.finished.length} floor document(s) burned`);
        // THE LIFT NAMES WHAT IT MOVED AND WHAT IT LEFT, so a count that reads short shows which record stayed at the floor.
        if (lifted.moved.length > 0) console.log(`[daemon] face lift moved: ${lifted.moved.join(" · ")}`);
        if ((lifted.kept?.length ?? 0) > 0) console.log(`[daemon] face lift kept at the floor: ${lifted.kept!.map((k) => `${k.slug}: ${k.titles.join(", ")}`).join(" · ")}`);
        // One wake per skipped document, on what it waits for: a document peers have not delivered wakes on its arrival (`waitHandle`); a
        // document whose flush storage never confirmed wakes when a flush of it rests. A ready document's arrival would resolve at once.
        const arrivals = lifted.skippedDocs.map(({ url, waits }) => waits === "arrival" ? waitHandle(ctx.repo, url)
          : ctx.repo.find<LarDoc>(url as never).then((handle) => ctx.repo.flush([handle.documentId])));
        // A floor document that still stands may take a word from an island not yet moved: that word wakes the pass that carries it.
        return { skipped: lifted.skipped.length, ...(lifted.unshared ? { unshared: lifted.unshared } : {}), arrivals, lateWords: lifted.waiting.map((wait) => lateWords(ctx.repo as unknown as LiftRepo, wait)) };
      },
      log: (message) => console.log(`[daemon] ${message}`),
    });
    const seat = faceSeat;
    let stopped = false;
    // THE SEAT'S LIVE WAKE: the island's OWN replica of the face's fleet board, on both shores. The browser island folds
    // that replica itself; the node island asks the vessel's ring, whose replica the island's syncs from, so a move the
    // island sees has already turned the ring's reading dark and the ring's door refolds before it answers. The board
    // opens by its deterministic id, materialized blank where none arrived yet, so an absent board never fails the
    // attach: the founding's acts merge into it on arrival and wake the seat. Attach wakes once, so a lift that landed
    // while the watch was opening is read. An open that still fails retries on the next daemon-layer change (below).
    const fleetWatch = watchFaceSeatFleet({
      open: async () => {
        const handle = await materializeSharedLarDoc(ctx.repo, fleetEdgeBoardDocUrl(edge.personaRootDid), "board:edge-kapae");
        return { on: (event, listener) => handle.on(event, listener), off: (event, listener) => handle.off(event, listener) };
      },
      wake: () => { seat.daemonChanged("fleet-board"); seat.wake(); },
      log: (message) => console.log(`[daemon] ${message}`),
    });
    // The group document's arrival gates its listener without holding the boot: the catalog's own change brings a URL it
    // learns after boot, a daemon-layer change retries a rejected open, and the attach lands exactly once.
    const groupDoc = makeGroupDocListener({
      group, selfVerifyingKey: edge.deviceVerifyingKey,
      urlOf: () => catalog.urlOf(personaBagIdFor(group)),
      open: async (url): Promise<GroupDocHandle> => {
        const handle = await waitHandle<LarDoc>(ctx.repo, url);
        return { on: (e, l) => handle.on(e, l as never), off: (e, l) => handle.off(e, l as never), titles: () => Object.keys(handle.doc()?.tiddlers ?? {}) };
      },
      subscribeCatalog: async (onChange) => {
        const handle = await catalog.handle();
        handle.on("change", onChange);
        return () => handle.off("change", onChange);
      },
      wake: () => seat.wake(),
      log: (message) => console.log(`[daemon] ${message}`),
    });
    const hearers: Array<() => void> = [];
    const stopLease = ctx.composite.subscribe((change) => {
      if (stopped || change.bag !== DAEMON_BAG_ID) return;
      seat.daemonChanged(change.title);
      void fleetWatch.attach();
      if (!groupDoc.attached()) void groupDoc.attempt();
      for (const hear of hearers) hear();
    });
    ports.onStop(() => { stopped = true; stopLease(); fleetWatch.stop(); groupDoc.stop(); });
    void fleetWatch.attach();
    void groupDoc.attempt();
    await bootWait("island-seat", "the face seat's verdict, and the lift of its floor documents", seat.run());
    return { group, edge, catalog, onDaemonChange: (hear) => { hearers.push(hear); } };
  };

  // The faceless floor binds a slot document with no Keyhive registration; a seated face registers its own.
  // A binding reads no engine: it may arrive over the composed context (the kernel fills that same object in at the marker).
  const answerBinding = async (ctx: BindingContext, seats: boolean, fingerprint: string, recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] }, wikiSlug: string): Promise<BoundSlots> => {
    // AN UNSEATED HAT'S OWN WIKI (`hatWikiId`): its layers stand off its own light, and a hat that stands shut refuses by name.
    const hat = hatOfWikiId(wikiSlug);
    if (hat !== null) {
      await ports.waking?.(hat);
      const lit = litByKeyId(hat), face = lit && asLit(lit);
      if (!face || !lit) throw new VerbRefusal("face-not-open", "face-not-open: a face's own daemon wiki answers while that face stands lit, and this one stands shut here");
      if (hatSlugOf(wikiSlug) !== DAEMON_WIKI_SLUG) {
        boundTraces.set(wikiSlug, { fingerprint, recipeTrace });
        return seatWatchOf(ctx).answer(wikiSlug, () => hatWikiBindings(ctx, lit, hat, hatSlugOf(wikiSlug)!, true));
      }
      // A PAGE OF THAT FACE SEATS IT (`seatBinding`), so its layers begin here as the worn face's do. An island that only visits or
      // reads takes the layers that stand.
      // A VESSEL THAT RUNS THE FACE'S OWN ENGINE BEGINS THEM AS IT WAKES (`beginsHere`), so its folders, its first save and its first wear all
      // meet a layer. A face its circle has not seated here begins none.
      const stands = () => hatLayersOf({
        face, docs: makeLitFaceDocs(litDaemonDocs(ctx)),
        ...(lit.diskMirrors ? { diskMirrors: lit.diskMirrors } : {}), hearth: hat, catalogUrl: litFaceOf(ctx, lit.handleIndex!).catalogUrl,
      });
      const stood = await stands();
      const pours = !seats && stood.workingUrl === null && lit.beginsHere === true;
      const begun = seats || pours ? await hatSeats(ctx, lit, fingerprint, recipeTrace).catch((cause: unknown) => {
        if (pours && cause instanceof VerbRefusal && cause.reason === "face-unseated") return null;
        throw cause;
      }) : null;
      if (begun !== null) return { ...begun, hat: (await stands()).hat };
      const userId = await hatSlotsOf(ctx, lit).userId(DAEMON_WIKI_SLUG);
      return { ...stood, ...(userId === null ? {} : { userId }) };
    }
    const slots = slotDocsOf(ctx);
    const bind = (): Promise<SlotBindings> => slots.bindings(fingerprint, recipeTrace, wikiSlug);
    // The daemon wiki mounts in no pool island, so no kept spec of it follows a seat.
    if (wikiSlug !== DAEMON_WIKI_SLUG) boundTraces.set(wikiSlug, { fingerprint, recipeTrace });
    const bindings = wikiSlug === DAEMON_WIKI_SLUG ? await bind() : await seatWatchOf(ctx).answer(wikiSlug, bind);
    // The first mount mints each slot's bag cap in the same act as its document binding, on the face when seated.
    // A wiki's working bag rides its realm's Document (the working layer adopted it).
    // A wiki's PERSONAL bag takes the face's cap too: a face that holds no writer's seat in the working layer writes there.
    ports.owns(daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey, ownSlots(bindings, wikiSlug), wikiSlug);
    // The name crosses alone: the working layer rests in the vessel's own store before its address leaves the resolver (`slot-doc-resolver`).
    return bindings;
  };
  // THE COMPOSITION ROOTS EVERY BINDING, never the keyhive's readiness. The manifest's daemonAuth names what this vessel composed
  // before any keyhive stands: a face (an atom, a group or a device edge) or none (the floor a herm-relay's stack stands on).
  // Under the floor composition a binding answers the floor's documents at once: no face stands, so the floor stands as the
  // true answer, and the herm wiki alone reads in the clear. Under a face composition CUSTODY COMES FIRST: an absent keyhive means
  // NOT YET, and nothing face-owned reaches an island before the face's holder stands. The keyhive, its holder and the face's seat
  // stand over the composition (`onComposed`, before the daemon's TW5 boot), and a binding waits on the seat reading (that
  // stand's own conclusion, an event), fulfilled where the seat's verdict lands and refused by the stand's own refusal (a Binding
  // Gate that refuses answers every binding by that refusal, never by the floor). So a face wiki's whole boot, its read
  // and its write relation alike (which documents the face owns, its writer seat, its caps), waits on custody alone, never on the daemon's engine.
  const faceComposed = !!(daemonAuth.atom || daemonAuth.personaGroupId || daemonAuth.deviceEdge);
  let seatReadingSettles!: { resolve: () => void; reject: (cause: unknown) => void };
  const seatReading = new Promise<void>((resolve, reject) => { seatReadingSettles = { resolve, reject }; });
  seatReading.catch(() => {});
  /** Stand custody and the seat over this island's context, settling the seat reading on their conclusion (once per context). */
  const seatOver = (ctx: BindingContext): Promise<unknown> => {
    const stood = standSeat(ctx);
    stood.then(() => {
      seatReadingSettles.resolve();
    }, (cause: unknown) => seatReadingSettles.reject(cause));
    return stood;
  };
  type Ask = [fingerprint: string, recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] }, wikiSlug: string];
  const settledBinding = async (ctx: BindingContext, seats: boolean, ask: Ask): Promise<BoundSlots> => {
    // THE HERM WAKES WITHOUT A KEY (lar:///ha.ka.ba/memory/rulings/the-herm-wakes-without-a-key): its three layers belong to the place, so
    // its binding waits on no seat.
    if (faceComposed && !isHermWiki(ask[2])) await seatReading;
    return answerBinding(ctx, seats, ...ask);
  };
  const resolveBinding = (ctx: BindingContext, ...ask: Ask): Promise<BoundSlots> => settledBinding(ctx, false, ask);
  /** A FACE'S OWN PAGE STANDS ITS DAEMON WIKI: the same answer, and a face lit beside the worn one begins the layers it never had. */
  const seatBinding = (ctx: BindingContext, ...ask: Ask): Promise<BoundSlots> => settledBinding(ctx, true, ask);
  /** One open face's own road to its layers: the worn face's, or the one of a face lit beside it. */
  const ownSlotsOf = (ctx: BindingContext, atomKey: string): SlotDocResolver => {
    const lit = [...ports.siblings()].find(([key]) => bareKey(key) === bareKey(atomKey))?.[1];
    return lit === undefined ? slotDocsOf(ctx) : hatSlotsOf(ctx, lit);
  };
  /**
   * Whom a face signs as in each of these wikis, by slug: the worn face, or one lit beside it. A wiki it signs nowhere in stays out, and
   * so does every wiki of a face with no seat or no private name on this device.
   */
  const userIdsOf = async (ctx: BindingContext, atomKey: string, slugs: readonly string[]): Promise<Record<string, string>> => {
    const lit = [...ports.siblings()].find(([key]) => bareKey(key) === bareKey(atomKey))?.[1];
    if (lit === undefined && (!daemonAuth.atom || bareKey(daemonAuth.atom.key) !== bareKey(atomKey))) return {};
    const docs = ownSlotsOf(ctx, atomKey);
    return Object.fromEntries((await Promise.all(slugs.map(async (slug) => [slug, await docs.userId(slug)] as const))).filter((one): one is readonly [string, string] => one[1] !== null));
  };
  /** Whom the face that asks signs as in a wiki, off the presenter its door settled; null where it signs nobody there. */
  const signsAs = async (ctx: BindingContext, at: { readonly presenter?: string }, slug: string): Promise<string | null> => {
    const key = at.presenter ?? daemonAuth.atom?.key;
    return key === undefined || callingFace(at) === null ? null : (await userIdsOf(ctx, key, [slug]))[slug] ?? null;
  };
  /** A wiki's shell retired: its kept spec drops. */
  const wikiLeft = (wikiId: string): void => { if (boundTraces.delete(wikiId)) seatWatch?.left(wikiId); };
  /** A hat shut: every wiki of its own leaves. */
  const faceLeft = (key: string): void => {
    const heard = locksHeard.get(bareKey(key));
    if (heard) { heard.left = true; heard.stop?.(); locksHeard.delete(bareKey(key)); }
    for (const wikiId of [...boundTraces.keys()]) if (hatOfWikiId(wikiId) === hearthName(key)) wikiLeft(wikiId);
  };
  return {
    mintedByHex, callingFace, wikisOfFace, bookOfLit, wordsOfFaces, slugAtFace, joinedOf, canonHomeAt, canonHomeOf, wornCanonHome, meetingOf, faceComposed, asLit, litSiblingFaces, litByKeyId, litFaceOf, doorOf, ownLayerUrl, homeOf, restsWith, litDaemonDocs, recipeAtFace, layerOfFace, catalogOfFace, beginsCatalog,
    announced, floorOf, slotDocsOf, ownSlotsOf, hatSlotsOf, seatWatchOf, standSeat, seatOver, resolveBinding, seatBinding, userIdsOf, signsAs, wikiLeft, faceLeft,
    /** An event that may have moved a seat, under one wiki or any. */
    seatsMoved: (slug?: string): void => { seatWatch?.moved(slug); },
    /** Whether this stand answered that wiki's layers. */
    laid: (wikiId: string): boolean => boundTraces.has(wikiId),
  };
}
