/**
 * vessel-bindings — THE BROWSER'S VESSEL ANSWERS WHICH DOCUMENTS EACH WIKI LAYS, with no wiki engine and no island behind the answer.
 *
 * The vessel worker holds the one Repo, the catalogs, the secret home and every lit face's hive, and `face-bindings` reads those
 * alone. So the worn face's seat, the lift of its floor records and the watch over the kept specs stand here, once per vessel.
 *
 * THE WIKI, SHARE AND CIRCLE VERBS STAND HERE TOO (`house-verbs`), on the vessel's own table. That table checks nothing, so every ask
 * passes `calls` first: it runs in the wiki it came from, and what that wiki does not hold comes back here past the gate (`verb-gate`),
 * under grants read here (`wiki-grants`).
 *
 * EACH LIT FACE'S OWN DOOR ANSWERS HERE (`face-votums`): what a face vowed, what another face left for it and a device's ask to join pay
 * by the road a page's call takes, in whichever wiki's engine stands.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/vessel-bindings
 */
import type { AutomergeUrl, DocHandle, Repo } from "@lararium/mesh/automerge";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { floorPagesOf } from "@lararium/mesh/floor-manifest";
import { floorMountOf, genesisFloorCidOf } from "@lararium/mesh/floor-pin";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { hearSlotNotices } from "@lararium/mesh/slot-notice";
import { islandSecretHome } from "@lararium/mesh/secret-home";
import { readFace } from "@lararium/mesh/face-reading";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { bareId } from "@lararium/keyhive/bare-id";
import { faceBindings, standWornIdentity, type BindingContext } from "@lararium/keyhive/face-bindings";
import { faceHand } from "@lararium/keyhive/face-hand";
import { faceJoinEffect, personaPlaneOf } from "@lararium/keyhive/face-join-effect";
import { VotumWaits } from "@lararium/keyhive/face-intent-door";
import { faceVotums, type FaceVotums } from "@lararium/keyhive/face-votums";
import { hivesOverPort, serveHives } from "@lararium/keyhive/hive-port";
import { readLeaseUnderFace } from "@lararium/keyhive/lease-frontier";
import { HOUSE_READS, standHouseReads, standJournalRead } from "@lararium/keyhive/house-reads";
import { journalRead, memoryJournal } from "@lararium/mesh/vessel-journal";
import { HOUSE_VERBS, standHouseVerbs, type HouseFaces } from "@lararium/keyhive/house-verbs";
import type { RealmWord } from "@lararium/mesh/island";
import { censusOf, makersOf, reachedWikis } from "@lararium/keyhive/reached-wikis";
import { gateOf } from "@lararium/keyhive/verb-gate";
import { standCallRoad, type CallAsker, type CallRoadPorts } from "@lararium/keyhive/wiki-call-road";
import { faceNamesOf, floorVerifier, houseVerifier, wikiGrants, type FaceRealms } from "@lararium/keyhive/wiki-grants";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { onRepoReach, repoReach, seatRepoReach, turnRepoReach } from "@lararium/mesh/repo-wear";
import type { Hand } from "@lararium/mesh/session-contract";
import { DAEMON_WIKI_SLUG, isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { IslandVerbRefused } from "@lararium/mesh/island-verb-ask";
import { wikiSlotOf } from "@lararium/mesh/wiki-island-reach";
import { isVerbRefusal, VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { DyadReader } from "@lararium/keyhive/dyad-reader";
import { LEAVE_FOR_FACE, effectiveRecipeOf, makeCatalogAccessor, reachSent, type DaemonVmCore, type IslandContext, type LeaveInput, type VerbTable, type WiredDaemon } from "@lararium/tw5";

import { browserCidShore, workerHouseOrigin } from "./browser-cid-shore.js";
import { landCasBlobInOpfs, readCasBlobFromOpfs } from "./browser-genesis.js";

type SeatsHeard = Parameters<DaemonVmCore["onWikiSeatsMoved"]>[0];

export interface VesselBindingsPorts {
  readonly repo: Repo;
  readonly auth: NonNullable<IslandMsg_Manifest["daemonAuth"]>;
  /** The worn face's own daemon document, or the place's where none sits. */
  readonly daemon: DocHandle<LarDoc>;
  readonly grants: Pick<BindingContext, "catalogUrl" | "faceCatalogUrl" | "floorUrl" | "placeDaemonUrl" | "floorKey">;
  /** The vessel's opened secret home, or null where none stands. */
  readonly secretHome: DocHandle<LarDoc> | null;
  readonly hives: Parameters<typeof serveHives>[0];
  readonly dyadReading: DyadReader;
  /** File a slot's document under its bag, ahead of its first byte. */
  readonly fileSlot: (bagId: string, documentId: string) => void;
}

/** What a page's calls need of the vessel around these documents. */
export interface VesselCallPorts extends Pick<CallRoadPorts, "place" | "wake" | "rest"> {
  /** The vessel's own table, as `verbs` filled it. */
  readonly registry: VerbTable;
  /** The pet names this browser keeps for its faces. */
  readonly faceRealms?: FaceRealms;
}

/** How a door heard an ask: the hand it read, the page that asked, and the caller's leaving. */
interface AskedAt { readonly page?: string | undefined; readonly hand?: Hand; readonly signal?: AbortSignal }
/** What a page asks, run as the face of that atom key, or as the place with none. */
export interface VesselCalls {
  /** One whole call, in the wiki its button stands in. */
  call(atomKey: string | null, wiki: string, args: Readonly<Record<string, unknown>>, at?: AskedAt): Promise<Record<string, unknown>>;
  /** One verb, wherever it answers: a press, or a record the vessel reads for its face. */
  run(atomKey: string | null, verb: string, args: Readonly<Record<string, unknown>>, at?: AskedAt): Promise<Record<string, unknown>>;
}

export interface VesselBindings {
  /** Stand the worn face's seat; each binding waits on it. */
  stand(): void;
  /** The shores a vessel's wikis read their layers by, and hear what a verb here moved. */
  readonly shores: WiredDaemon;
  /** The vessel's own reading of the worn face's daemon document. */
  readonly composite: CompositeStore;
  /** The layers of the daemon wiki a face's own page stands: they begin here, for the worn face and a face beside it alike. A page's mount asks this alone. */
  readonly pageSeat: Pick<DaemonVmCore, "resolveBinding">;
  /** Stand the wiki, share and circle verbs on the vessel's own table. */
  verbs(registry: VerbTable): void;
  /** Stand the road a page's calls take, and every ask a wiki makes for a call that runs in it. */
  calls(ports: VesselCallPorts): VesselCalls;
  /** A face lit beside the worn one, and one that left; its door ends with the votum in flight. */
  lit(face: JoinedFaceAuth): void;
  dark(atomKey: string): Promise<void>;
  /** Whether this device holds a seat in that face's own circle. */
  seated(atomKey: string): Promise<boolean>;
  /** Whom that face signs as in each of these wikis, by slug (`userIdOf`); a wiki it signs nowhere in stays out. */
  userIds(atomKey: string, slugs: readonly string[]): Promise<Record<string, string>>;
  /** Hear that seat land, once, now or later; answers the hand that stops hearing. */
  onSeated(atomKey: string, hear: () => void): () => void;
  /** Every door heeds again: a wiki's engine stood, so what waited on one runs. */
  heed(): void;
  stop(): void;
}

/** Pages by their address: this vessel's own store, then the house that served the page. */
const pages = browserCidShore({ readLocal: readCasBlobFromOpfs, land: landCasBlobInOpfs, origin: workerHouseOrigin() });

export function standVesselBindings(ports: VesselBindingsPorts): VesselBindings {
  const { repo, auth, grants, secretHome, dyadReading } = ports;
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(ports.daemon, DAEMON_BAG_ID), writable: true });
  const ctx: BindingContext = {
    repo, composite, ...grants,
    ...(secretHome ? { vesselState: vesselStateStoreOf(secretHome), secretStore: islandSecretHome(repo, secretHome.url).store } : {}),
  };
  const channel = new MessageChannel();
  let houseFaces: HouseFaces | null = null;
  const stops: (() => void)[] = [serveHives(ports.hives, channel.port1), () => { channel.port1.close(); channel.port2.close(); }];
  const hiveDoor = hivesOverPort(channel.port2);
  // The slot names stay on this thread: the vessel files each one before its first byte.
  const toVessel = new Set<(msg: unknown) => void>(), toBindings = new Set<(msg: unknown) => void>();
  const road = (out: Set<(msg: unknown) => void>, into: Set<(msg: unknown) => void>) => ({
    post: (msg: unknown): void => { for (const hear of [...out]) hear(msg); },
    listen: (hear: (msg: unknown) => void): (() => void) => { into.add(hear); return () => { into.delete(hear); }; },
  });
  stops.push(hearSlotNotices(road(toBindings, toVessel), ports.fileSlot));

  const siblings = new Map<string, JoinedFaceAuth>();
  /** What each face's verifier answers for. */
  const owned = new Map<string, { readonly bags: Set<string>; readonly laid: Set<string> }>();
  const heard = new Set<SeatsHeard>();
  const say: SeatsHeard = (slugs, left, founded) => { for (const hear of [...heard]) hear(slugs, left, founded); };

  const bindings = faceBindings({
    auth, siblings: () => siblings, hiveDoor, dyadReading, slotNotices: road(toVessel, toBindings),
    owns: (face, bags, wiki) => {
      const key = bareId(face), held = owned.get(key) ?? { bags: new Set<string>(), laid: new Set<string>() };
      owned.set(key, held);
      for (const bag of bags) held.bags.add(bag);
      if (wiki !== undefined) held.laid.add(wiki);
    },
    custody: async (at) => {
      const lease = await readLeaseUnderFace(at.vesselState, auth.personaGroupId, readFace(auth.personaKel?.chain, auth.faceAnchor));
      await standWornIdentity({ auth, doorOf: (key) => hiveDoor(bareId(key)), lease, dyadReading });
    },
    layersStand: async () => {},
    seatsMoved: (slugs, left) => say(slugs, left, []),
    onStop: (stop) => { stops.push(stop); },
  });

  const seated = async (atomKey: string): Promise<boolean> => {
    const key = bareId(atomKey), group = siblings.get(key)?.personaGroupId ?? (auth.atom && bareId(auth.atom.key) === key ? auth.personaGroupId : undefined);
    return group !== undefined && await hiveDoor(key).then((door) => door.knows(bareId(group))).catch(() => false);
  };
  /** A wiki's shell left its face: nothing here answers for its layers. */
  const left = (wikiId: string): void => { for (const { laid } of owned.values()) laid.delete(wikiId); bindings.wikiLeft(wikiId); };
  const alerted = new Set<Parameters<WiredDaemon["onWikiAlert"]>[0]>(), cooled = new Set<Parameters<WiredDaemon["onResidencyOp"]>[0]>();
  /** What a verb moved reaches whoever listens at the shores. */
  const post: IslandContext["post"] = (msg) => {
    if (msg.type === "daemon:wiki-seats-moved") say(msg.slugs, msg.left ?? [], msg.founded ?? []);
    else if (msg.type === "daemon:wiki-alert") for (const hear of alerted) hear(msg.wikiSlug, msg.message, msg.cause, msg.kind, { ...(msg.key ? { key: msg.key } : {}), ...(msg.clear === true ? { clear: true } : {}) });
    else if (msg.type === "daemon:residency-op") for (const hear of cooled) void hear(msg.op, msg.bagId).catch((error: unknown) => {
      console.warn(`[house-verbs] a change to ${msg.bagId} reached no listener: ${error instanceof Error ? error.message : String(error)}`);
    });
  };

  // THE VESSEL SEATS ITS FACES' REACH ITSELF: every grant reads it here.
  let ownReach = "";
  const seatReach = (): void => { if (repoReach(repo, "") === null) seatRepoReach(repo, ownReach = crypto.randomUUID()); };
  stops.push(onRepoReach(repo, seatReach));
  seatReach();

  let vota: FaceVotums<BindingContext> | null = null;
  /** A lit face's door stands over the planes its own signed log names; a stand that faults leaves the face lit. */
  const standDoor = async (face: JoinedFaceAuth): Promise<void> => {
    const at = vota, key = bareId(face.atom.key);
    if (at === null) return;
    try { await at.standSibling(face, ctx); }
    catch (error) { console.warn(`[votum] face ${key.slice(0, 12)}… stands no intent door: ${error instanceof Error ? error.message : String(error)}`); }
    if (siblings.has(key)) at.doors.turn(key);
  };

  const calls = (at: VesselCallPorts): VesselCalls => {
    const stands = (key: string): boolean => siblings.has(key) || (auth.atom !== undefined && key === bareId(auth.atom.key));
    const names = faceNamesOf({ auth, siblings: () => siblings, callingFace: bindings.callingFace, faceRealms: at.faceRealms, joined: bindings.joinedOf(ctx) });
    const house = { ctx, auth, bindings, siblings: () => siblings, stands };
    const placeKey = bareId(auth.placeVerifyingKey), registered = new Set(auth.registerBags), holds = (key: string, bag: string): boolean => owned.get(key)?.bags.has(bag) === true;
    const verifier = auth.atom ? houseVerifier({ ...house, owns: holds }) : floorVerifier((bag) => registered.has(bag) || holds(placeKey, bag));
    const recipeOf = async (slug: string) => (await effectiveRecipeOf(slug, {
      catalog: ctx.catalogUrl ? makeCatalogAccessor(repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null, floor: ctx.floorUrl ? makeCatalogAccessor(repo, ctx.floorUrl) : null,
    }))?.record ?? null;
    /** Who made each wiki here, by the pet names this asker reads for the lit faces: `lar://ben@garden/` and two sharers told apart both read off it. */
    const makersNamed = async (who: CallAsker): Promise<readonly RealmWord[]> => {
      const beside = names?.visits(who), named = new Map<number, string>(Object.entries(beside?.lit ?? {}).map(([name, face]) => [face, name])), own = Object.keys(names?.faceRealms(who) ?? {})[0];
      if (typeof beside?.self === "number" && own !== undefined) named.set(beside.self, own);
      return makersOf(ctx, bindings, named.keys(), (face) => named.get(face) ?? null);
    };
    const road = standCallRoad({
      repo, composite, verifier: () => verifier, names, house: at.registry, asksItself: (verb) => Object.hasOwn(HOUSE_VERBS, verb) || HOUSE_READS.has(verb),
      gate: gateOf({ worn: auth.atom ? { key: auth.atom.key, handleIndex: auth.handleIndex } : null, siblings: () => siblings, intents: (key) => vota?.doors.open(key) === true }),
      grants: wikiGrants({ ...house, verifier: () => verifier, recipeOf, names }),
      // THE WORN FACE'S WIKIS GO BY THEIR SLUG, a face's beside it under its own hat; the herm stands once for every face.
      wikiAt: async ({ presenter }, name) => {
        const key = bareId(presenter), face = siblings.get(key);
        if (isPlaceWiki(name)) return { slug: name };
        const index = face?.handleIndex ?? auth.handleIndex, slug = name === DAEMON_WIKI_SLUG || typeof index !== "number" ? name : await bindings.slugAtFace(ctx, index, name);
        return face === undefined ? { slug } : { slug, hat: hearthName(key) };
      },
      faceAt: (handleIndex) => faceAt(handleIndex),
      bookOf: async (who) => { const face = bindings.callingFace(who)?.handleIndex; return typeof face === "number" ? bindings.bookOfLit(ctx, face, await makersNamed(who)) : null; },
      // EACH CARD SAYS HOW TO ASK FOR ITS WIKI: the slug each seated face runs it under, and that face where another one asks.
      census: async (who) => {
        const caller = bindings.callingFace(who)?.handleIndex ?? null, worn = auth.handleIndex ?? null;
        const besides = [...siblings.values()].flatMap((face) => typeof face.handleIndex === "number" ? [face.handleIndex] : []);
        const { wikis, asker, locked, unread, reach } = await reachedWikis<{ readonly recipe: string; readonly target?: number }>({
          ...await censusOf({ ctx, bindings, worn, siblings: besides, realms: [] }), caller, worn, siblings: besides,
          names: { faces: names?.faceRealms(who), visits: names?.visits(who) },
          stands: (face) => face === null || faceAt(face) !== null,
          open: async (face, slug, visited) => ({ recipe: slug ?? "default", ...(visited !== undefined && face !== null ? { target: face } : {}) }),
        });
        return { asker, locked, unread, reach: reachSent(reach), wikis: await Promise.all(wikis.map(async ({ open, ...card }) =>
          ({ ...card, opens: Object.fromEntries(await Promise.all(card.faces.map(async (face) => [face, (await open(face))!] as const))) }))) };
      },
      place: at.place, wake: at.wake, rest: at.rest, leave: (input) => vota!.leave(ctx)(input),
    });
    stops.push(road.stop);
    const whoOf = (atomKey: string | null, { hand, page }: AskedAt): CallAsker => {
      const presenter = `0x${bareId(atomKey ?? auth.placeVerifyingKey)}`, face = atomKey === null ? null : bindings.callingFace({ presenter });
      return {
        presenter, ...(hand ? { asker: hand } : {}), ...(page === undefined ? {} : { page }), ...(face ? { signsAs: (slug: string) => bindings.signsAs(ctx, { presenter }, slug) } : {}),
        ...(typeof face?.handleIndex === "number" ? { worn: { ordinal: face.handleIndex, presenter, ...(face.personaGroupId ? { group: face.personaGroupId } : {}) } } : {}),
      };
    };
    const faceAt = (handleIndex: number): string | null => bindings.asLit(auth)?.handleIndex === handleIndex ? bareId(auth.atom!.key)
      : [...siblings].find(([, face]) => face.handleIndex === handleIndex)?.[0] ?? null;
    /** Who holds the layer a bag names, for one lit face: its daemon wiki's own, or the seat it stands in there. The write itself then asks its own grant. */
    const layerOf = async (handleIndex: number, bag: string): Promise<{ readonly owner: number; readonly writes: boolean } | null> => {
      const slot = wikiSlotOf(bag);
      if (slot?.kind !== "working" || faceAt(handleIndex) === null) return null;
      if (slot.slug === DAEMON_WIKI_SLUG) return { owner: handleIndex, writes: true };
      if (isPlaceWiki(slot.slug)) throw new VerbRefusal("cross-face-wiki-unseated", `cross-face-wiki-unseated: the working layer of ${slot.slug} belongs to the place, never to a face; leave the words in that face's daemon wiki. Nothing ran.`);
      const layer = await bindings.layerOfFace(ctx, bindings.litFaceOf(ctx, handleIndex))(slot.slug);
      if (!layer.writes) throw new VerbRefusal("leave-seat-reads-only", `leave-seat-reads-only: that face holds no writer's seat in the wiki ${slot.slug}, so its working layer takes no write from it. Nothing ran.`);
      return { owner: handleIndex, writes: true };
    };
    const hand = (key: string) => faceHand(key, () => bindings.doorOf(key));
    vota = faceVotums<BindingContext>({
      auth, siblings: () => siblings, callingFace: bindings.callingFace, signsAs: bindings.signsAs, doorOf: bindings.doorOf, dyadReading, handOf: hand,
      petOf: (face) => Object.keys(at.faceRealms?.({ caller: face, others: [] }).own ?? {})[0] ?? null,
      stands, runs: () => true,
      // A VERB THAT REACHED NO ENGINE WAITS, and only a refusal by name ends a votum: an island that restarts or a page that left answers neither.
      run: async (_ctx, { action, args }, atomKey) => {
        try { return await road.run(whoOf(atomKey, {}), action, args as Record<string, unknown>); }
        catch (error) {
          if (isVerbRefusal(error) || error instanceof IslandVerbRefused) throw error;
          throw new VotumWaits(`${action} reached no engine: ${error instanceof Error ? error.message : String(error)}`);
        }
      },
      edits: (presenter, bagUrl) => verifier.verify({ presenter, bagUrl, access: "edit", channel: "local" }),
      wornWrites: async (_ctx, bag) => auth.handleIndex !== undefined && (await layerOf(auth.handleIndex, bag))?.writes === true,
      laneOf: (_ctx, handleIndex, bag) => layerOf(handleIndex, bag),
      hold: (_key, pending) => pending,
      onStop: (stop) => { stops.push(stop); }, log: (line) => console.log(`[votum] ${line}`),
    });
    const doors = vota;
    // A browser writes no bag to a disk, so its journal stands empty and says so; a word it cannot read refuses as a node's does.
    standJournalRead(at.registry, journalRead(memoryJournal(`boot-${crypto.randomUUID()}`, "browser-vessel")));
    standHouseReads(at.registry, {
      repo, callingFace: bindings.callingFace, shows: doors.shows,
      // This vessel reads no charter, so a call names the Nexus whose table it reads.
      nexus: async () => null,
      canon: async (bag) => {
        const house = grants.floorUrl ? (await repo.find<LarDoc>(grants.floorUrl as AutomergeUrl)).doc() : null, floor = floorMountOf(house, DAEMON_WIKI_SLUG) ?? genesisFloorCidOf(house);
        return floor === null ? null : floorPagesOf(floor, pages, bag);
      },
    });
    at.registry.register(LEAVE_FOR_FACE, async (args, context) => await doors.leave(ctx)({ ...(args as unknown as Omit<LeaveInput, "ctx">), ctx: context }) as unknown as Record<string, unknown>);
    doors.doors.serve();
    if (bindings.faceComposed) void bindings.standSeat(ctx).then(async (seat) => {
      if (seat === null) return;
      const join = faceJoinEffect({ repo, auth, plane: () => personaPlaneOf(seat.catalog, seat.group), doorOf: bindings.doorOf, hand: () => hand(auth.atom!.key), dyadReading,
        lease: () => readLeaseUnderFace(ctx.vesselState, auth.personaGroupId, readFace(auth.personaKel?.chain, auth.faceAnchor)) });
      await doors.standWorn(ctx, seat, new Map([["face-join", (args: unknown, by: { readonly intentId: string; readonly pinnedAtom: string }) => join((args ?? {}) as Record<string, unknown>, by)]]));
    }).catch((error: unknown) => { console.warn(`[votum] the worn face stands no intent door: ${error instanceof Error ? error.message : String(error)}`); });
    for (const face of siblings.values()) void standDoor(face);
    return {
      call: (atomKey, wiki, args, at = {}) => road.call(whoOf(atomKey, at), wiki, args, at.signal),
      run: (atomKey, verb, args, at = {}) => road.run(whoOf(atomKey, at), verb, args, at.signal),
    };
  };

  return {
    calls,
    verbs: (registry) => { houseFaces = standHouseVerbs(registry, {
      ctx, auth, bindings, siblings: () => siblings, stands: (key) => siblings.has(key), slotNotices: road(toVessel, toBindings),
      // The island waits for its own lit faces before it hands a share on, and a face stands here ahead of its island.
      facesSettled: async () => {},
      post, left,
      asks: (context) => async (verb, args = {}) => {
        const run = registry.get(verb);
        if (!run) throw new Error(`no handler registered for "${verb}"`);
        return run(args, context);
      },
      onStop: (stop) => { stops.push(stop); },
    }); },
    stand: () => { if (bindings.faceComposed) void bindings.seatOver(ctx).catch(() => {}); },
    shores: {
      resolveBinding: (fingerprint, trace, slug) => bindings.resolveBinding(ctx, fingerprint, trace, slug),
      onWikiSeatsMoved: (hear) => { heard.add(hear); },
      onWikiAlert: (hear) => { alerted.add(hear); },
      onResidencyOp: (hear) => { cooled.add(hear); },
      // No verb here evicts a bag, and a granted verb takes the call road itself.
      onEvictRequest: () => {},
      onGrantedVerb: () => {},
    },
    composite,
    pageSeat: { resolveBinding: (fingerprint, trace, slug) => bindings.seatBinding(ctx, fingerprint, trace, slug) },
    lit: (face) => { siblings.set(bareId(face.atom.key), face); houseFaces?.faceLit(face); void standDoor(face); },
    seated: (atomKey) => seated(atomKey),
    userIds: (atomKey, slugs) => bindings.userIdsOf(ctx, atomKey, slugs),
    onSeated: (atomKey, hear) => {
      let over = false, off = (): void => {};
      const end = (): void => { over = true; off(); };
      // Listen first, then look: a seat that lands between the two gets heard.
      void hiveDoor(bareId(atomKey)).then(async (door) => {
        if (over) return;
        const look = async (): Promise<void> => { if (await seated(atomKey) && !over) { end(); hear(); } };
        off = door.onSeatsMoved(() => { void look(); });
        await look();
      }).catch((error: unknown) => { console.warn(`[vessel] nobody listens for the seat of face ${bareId(atomKey).slice(0, 12)}…: ${error instanceof Error ? error.message : String(error)}`); });
      return end;
    },
    heed: () => { vota?.heedWorn(); void vota?.flush(); },
    dark: async (atomKey) => {
      const key = bareId(atomKey);
      if (repoReach(repo, key)?.startsWith(`${ownReach}/`)) turnRepoReach(repo, key);
      const face = siblings.get(key);
      bindings.faceLeft(key); houseFaces?.faceLeft(key); siblings.delete(key); owned.delete(key);
      if (face) vota?.left(face.personaGroupId);
      await vota?.doors.drop(key);
    },
    stop: () => { for (const stop of stops.splice(0)) stop(); },
  };
}
