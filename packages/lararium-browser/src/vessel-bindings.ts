/**
 * vessel-bindings — THE BROWSER'S VESSEL ANSWERS WHICH DOCUMENTS EACH WIKI LAYS, with no wiki engine and no island behind the answer.
 *
 * The vessel worker holds the one Repo, the catalogs, the secret home and every lit face's hive, and `face-bindings` reads those
 * alone. So the worn face's seat, the lift of its floor records and the watch over the kept specs stand here, once per vessel. The
 * daemon island hands on what may have moved a seat, and hears which bags and wikis its verifier answers for.
 *
 * THE WIKI, SHARE AND CIRCLE VERBS STAND HERE TOO (`house-verbs`), on the vessel's own table. That table checks nothing, so the daemon
 * island admits each ask first and names the face that asked.
 *
 * A PAGE'S CALL SKIPS THAT ISLAND (`calls`): it runs in the wiki its button stands in, and what that wiki does not hold comes back here,
 * past the same gate (`verb-gate`), under grants read here (`wiki-grants`).
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/vessel-bindings
 */
import type { DocHandle, Repo } from "@lararium/mesh/automerge";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { hearSlotNotices } from "@lararium/mesh/slot-notice";
import { islandSecretHome } from "@lararium/mesh/secret-home";
import { readFace } from "@lararium/mesh/face-reading";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { bareId } from "@lararium/keyhive/bare-id";
import { faceBindings, standWornIdentity, type BindingContext } from "@lararium/keyhive/face-bindings";
import { hivesOverPort, serveHives } from "@lararium/keyhive/hive-port";
import { readLeaseUnderFace } from "@lararium/keyhive/lease-frontier";
import { HOUSE_VERBS, standHouseVerbs } from "@lararium/keyhive/house-verbs";
import { gateOf } from "@lararium/keyhive/verb-gate";
import { standCallRoad, type CallAsker, type CallRoadPorts } from "@lararium/keyhive/wiki-call-road";
import { faceNamesOf, floorVerifier, houseVerifier, wikiGrants, type FaceRealms } from "@lararium/keyhive/wiki-grants";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { onRepoReach, repoReach, seatRepoReach, turnRepoReach } from "@lararium/mesh/repo-wear";
import type { Hand } from "@lararium/mesh/session-contract";
import { DAEMON_WIKI_SLUG, isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import type { DyadReader } from "@lararium/keyhive/dyad-reader";
import { DaemonRestarting, effectiveRecipeOf, makeCatalogAccessor, type DaemonVmCore, type IslandContext, type VerbTable } from "@lararium/tw5";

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
  /** The daemon island, read as it stands now. */
  readonly island: () => Pick<DaemonVmCore, "registerFaceBags" | "onWikiSeatsMoved" | "workerEa" | "saysHouse">;
}

/** What a page's calls need of the vessel around these documents. */
export interface VesselCallPorts extends Pick<CallRoadPorts, "place" | "wake" | "standsApart" | "rest"> {
  /** The vessel's own table, as `verbs` filled it. */
  readonly registry: VerbTable;
  /** Whether a face's own intent door stands. */
  readonly intents: (atomKey: string) => boolean;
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
  /** The two shores a vessel's wikis read their layers by. */
  readonly shores: Pick<DaemonVmCore, "resolveBinding" | "onWikiSeatsMoved">;
  /** The layers of the daemon wiki a face's own page stands: they begin here, for the worn face and a face beside it alike. A page's mount asks this alone. */
  readonly pageSeat: Pick<DaemonVmCore, "resolveBinding">;
  /** Stand the wiki, share and circle verbs on the vessel's own table. */
  verbs(registry: VerbTable): void;
  /** Stand the road a page's calls take, and every ask a wiki makes for a call that runs in it. */
  calls(ports: VesselCallPorts): VesselCalls;
  /** A face lit beside the worn one, and one that left. */
  lit(face: JoinedFaceAuth): void;
  dark(atomKey: string): void;
  /** Tell an island that opened afresh every bag and wiki it answers for. */
  retell(): void;
  stop(): void;
}

export function standVesselBindings(ports: VesselBindingsPorts): VesselBindings {
  const { repo, auth, grants, secretHome, dyadReading } = ports;
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(ports.daemon, DAEMON_BAG_ID), writable: true });
  const ctx: BindingContext = {
    repo, composite, ...grants,
    ...(secretHome ? { vesselState: vesselStateStoreOf(secretHome), secretStore: islandSecretHome(repo, secretHome.url).store } : {}),
  };
  const channel = new MessageChannel();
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
  /** What each face's verifier answers for in the island, kept so an island that opens afresh hears it whole. */
  const owned = new Map<string, { readonly bags: Set<string>; readonly laid: Set<string> }>();
  const tell = (key: string, bags: readonly string[], laid: readonly string[]): void => {
    void ports.island().registerFaceBags(key, bags, laid).catch((error: unknown) => {
      if (!(error instanceof DaemonRestarting)) console.warn(`[seat] the daemon island did not take ${bags.length} bag(s) of face ${key.slice(0, 12)}…: ${error instanceof Error ? error.message : String(error)}`);
    });
  };
  const heard = new Set<SeatsHeard>();
  const say: SeatsHeard = (slugs, left, founded) => { for (const hear of [...heard]) hear(slugs, left, founded); };

  const bindings = faceBindings({
    auth, siblings: () => siblings, hiveDoor, dyadReading, slotNotices: road(toVessel, toBindings),
    owns: (face, bags, wiki) => {
      const key = bareId(face), held = owned.get(key) ?? { bags: new Set<string>(), laid: new Set<string>() };
      owned.set(key, held);
      const fresh = bags.filter((bag) => !held.bags.has(bag)), laid = wiki !== undefined && !held.laid.has(wiki) ? [wiki] : [];
      for (const bag of fresh) held.bags.add(bag);
      for (const one of laid) held.laid.add(one);
      if (fresh.length + laid.length > 0) tell(key, fresh, laid);
    },
    custody: async (at) => {
      const lease = await readLeaseUnderFace(at.vesselState, auth.personaGroupId, readFace(auth.personaKel?.chain, auth.faceAnchor));
      await standWornIdentity({ auth, doorOf: (key) => hiveDoor(bareId(key)), lease, dyadReading });
    },
    // The lift moves floor records into the layers the island's ea leaves standing.
    layersStand: async () => { await ports.island().workerEa; },
    seatsMoved: (slugs, left) => say(slugs, left, []),
    onStop: (stop) => { stops.push(stop); },
  });

  /** A wiki's shell left its face: nothing here answers for its layers. */
  const left = (wikiId: string): void => { for (const { laid } of owned.values()) laid.delete(wikiId); bindings.wikiLeft(wikiId); };
  /** What a verb moved reaches the listeners that hear the island say the same. */
  const post: IslandContext["post"] = (msg) => {
    if (msg.type === "daemon:wiki-seats-moved") say(msg.slugs, msg.left ?? [], msg.founded ?? []);
    else if (msg.type === "daemon:wiki-alert" || msg.type === "daemon:residency-op") void ports.island().saysHouse(msg).catch((error: unknown) => {
      console.warn(`[house-verbs] a change to ${msg.type === "daemon:wiki-alert" ? msg.wikiSlug : msg.bagId} reached no listener: ${error instanceof Error ? error.message : String(error)}`);
    });
  };

  // THE VESSEL SEATS ITS FACES' REACH ITSELF, wherever no daemon island named one: a grant read here serves with no such island awake.
  let ownReach = "";
  const seatReach = (): void => { if (repoReach(repo, "") === null) seatRepoReach(repo, ownReach = crypto.randomUUID()); };
  stops.push(onRepoReach(repo, seatReach));
  seatReach();

  const calls = (at: VesselCallPorts): VesselCalls => {
    const stands = (key: string): boolean => siblings.has(key) || (auth.atom !== undefined && key === bareId(auth.atom.key));
    const names = faceNamesOf({ auth, siblings: () => siblings, callingFace: bindings.callingFace, faceRealms: at.faceRealms });
    const house = { ctx, auth, bindings, siblings: () => siblings, stands };
    const placeKey = bareId(auth.placeVerifyingKey), registered = new Set(auth.registerBags), holds = (key: string, bag: string): boolean => owned.get(key)?.bags.has(bag) === true;
    const verifier = auth.atom ? houseVerifier({ ...house, owns: holds }) : floorVerifier((bag) => registered.has(bag) || holds(placeKey, bag));
    const recipeOf = async (slug: string) => (await effectiveRecipeOf(slug, {
      catalog: ctx.catalogUrl ? makeCatalogAccessor(repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null, floor: ctx.floorUrl ? makeCatalogAccessor(repo, ctx.floorUrl) : null,
    }))?.record ?? null;
    const road = standCallRoad({
      repo, composite, verifier: () => verifier, names, house: at.registry, asksItself: (verb) => Object.hasOwn(HOUSE_VERBS, verb),
      gate: gateOf({ worn: auth.atom ? { key: auth.atom.key, handleIndex: auth.handleIndex } : null, siblings: () => siblings, intents: at.intents }),
      grants: wikiGrants({ ...house, verifier: () => verifier, recipeOf, names }),
      // THE WORN FACE'S WIKIS GO BY THEIR SLUG, a face's beside it under its own hat; the herm stands once for every face.
      wikiAt: async ({ presenter }, name) => {
        const key = bareId(presenter), face = siblings.get(key);
        if (isPlaceWiki(name)) return { slug: name };
        const index = face?.handleIndex ?? auth.handleIndex, slug = name === DAEMON_WIKI_SLUG || typeof index !== "number" ? name : await bindings.slugAtFace(ctx, index, name);
        return face === undefined ? { slug } : { slug, hat: hearthName(key) };
      },
      place: at.place, wake: at.wake, rest: at.rest, ...(at.standsApart ? { standsApart: at.standsApart } : {}),
    });
    stops.push(road.stop);
    const whoOf = (atomKey: string | null, { hand, page }: AskedAt): CallAsker => {
      const presenter = `0x${bareId(atomKey ?? auth.placeVerifyingKey)}`, face = atomKey === null ? null : bindings.callingFace({ presenter });
      return {
        presenter, ...(hand ? { asker: hand } : {}), ...(page === undefined ? {} : { page }), ...(face?.personaKel?.prefix ? { lineage: face.personaKel.prefix } : {}),
        ...(typeof face?.handleIndex === "number" ? { worn: { ordinal: face.handleIndex, presenter, ...(face.personaGroupId ? { group: face.personaGroupId } : {}) } } : {}),
      };
    };
    return {
      call: (atomKey, wiki, args, at = {}) => road.call(whoOf(atomKey, at), wiki, args, at.signal),
      run: (atomKey, verb, args, at = {}) => road.run(whoOf(atomKey, at), verb, args, at.signal),
    };
  };

  return {
    calls,
    verbs: (registry) => standHouseVerbs(registry, {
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
    }),
    stand: () => { if (bindings.faceComposed) void bindings.seatOver(ctx).catch(() => {}); },
    shores: {
      resolveBinding: (fingerprint, trace, slug) => bindings.resolveBinding(ctx, fingerprint, trace, slug),
      onWikiSeatsMoved: (hear) => {
        heard.add(hear);
        // THE ISLAND NAMES WHAT MAY HAVE MOVED (`bindsAtVessel`): these wikis, or with none named, every one.
        ports.island().onWikiSeatsMoved((slugs, gone, founded) => {
          if (founded.length > 0) say([], [], founded);
          for (const slug of gone) left(slug);
          for (const slug of slugs) bindings.seatsMoved(slug);
          if (slugs.length + gone.length + founded.length === 0) bindings.seatsMoved();
        });
      },
    },
    pageSeat: { resolveBinding: (fingerprint, trace, slug) => bindings.seatBinding(ctx, fingerprint, trace, slug) },
    lit: (face) => { siblings.set(bareId(face.atom.key), face); },
    dark: (atomKey) => {
      const key = bareId(atomKey);
      if (repoReach(repo, key)?.startsWith(`${ownReach}/`)) turnRepoReach(repo, key);
      bindings.faceLeft(key); siblings.delete(key); owned.delete(key);
    },
    retell: () => { for (const [key, { bags, laid }] of owned) tell(key, [...bags], [...laid]); },
    stop: () => { for (const stop of stops.splice(0)) stop(); },
  };
}
