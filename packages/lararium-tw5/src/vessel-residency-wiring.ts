/**
 * vessel-residency-wiring — the ONE residency/vessel-wiring factory both vessels compose.
 *
 * The pool-collapse already made the island POOL platform-blind (VesselIslandPoolCore + a
 * per-vessel VesselIslandHost). This collapses the WIRING that stood around the pool twice —
 * near byte-identical in open-node-vessel.ts and open-browser-vessel.ts:
 *
 *   A. the BagStowage construction (onHydrate → ensureWiki; onEvict → unmountWiki),
 *   B. resolveWikiSpec (the UNKNOWN-grain branch: read a wiki's canon-doc off the catalog registry),
 *   C. makeWikiActivationCap (activation-on-reference, the vessel's grant point),
 *   D. the sovereign-worker residency binding (daemon onEvictRequest / onResidencyOp),
 *   E. wiki-alert delivery (the single-flight ensureActive → placeWikiVerb orchestration).
 *
 * Everything genuinely vessel-specific rides a HOOK or a CONFIG value, never a copy-pasted block:
 *   - the live-wiki cap + hold budget (node runs the full grant, browser the minimal one) → config,
 *   - the onEvict LOG (node narrates the cool; browser stays silent) → hooks.onWikiCooled/onBagCooled,
 *   - WHERE A PERSON READS A WIKI's notices (a node in its live island; a browser on each page that shows it) → hooks.deliverAlert,
 *   - the undeliverable-alert TAIL: the vessel's durable mailbox → hooks.onUndeliverableAlert.
 *
 * A THIRD vessel type adds zero duplication: it supplies its own VesselIslandHost (pool) + this
 * config + these hooks, and the shared body wires the rest. Isomorphism-by-composition.
 *
 * Home: tw5 (not mesh) — resolveWikiSpec calls buildWikiMountSpec, which lives in tw5; the layer
 * law forbids mesh importing tw5. Both vessels already import tw5, so this shore sits below both.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/vessel-residency-wiring
 */

import { handedWikiOf, type HandedWiki } from "@lararium/mesh/handed-wiki";
import {
  BagStowage,
  DEFAULT_HOT_CAP,
} from "@lararium/mesh/bag-residency";
import { reasonOf, VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { WikiGrant } from "@lararium/mesh/island-protocol";
import type { Hand } from "@lararium/mesh/session-contract";
import { grantedReads, leavesState } from "./wiki-granted-verbs.js";
import { makeWikiActivationCap } from "@lararium/mesh/wiki-activation";
import { groundOfRecipe, islandOfGrant, wikiGrantOf } from "./wiki-grant.js";
import type { HermLayers } from "@lararium/mesh/herm-layers";
import { DAEMON_WIKI_SLUG, HERM_WIKI_SLUG, hatOfWikiId, hatSlugOf, hatWikiId, isHermWiki, slugFromUri, wikiBagUri, type HatMount } from "@lararium/mesh/wiki-recipe";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { deriveWikiRecipe } from "@lararium/mesh/surface-recipe-door";
import { ownEntry } from "@lararium/mesh/stored-value";
import { realmStandingDocUrl } from "@lararium/mesh/realm-bag";
import { floorCanonAddress, wikiCanonAddress } from "@lararium/mesh/house-canon-doc";
import { plainRecordOrNull, plainField } from "@lararium/mesh/stored-value";
import type { ActivationPool, WikiActivationCap, ResolveWikiSpec } from "@lararium/mesh/wiki-activation";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { PortGoneReason } from "@lararium/mesh/record-port";
import type { DocHandle } from "@lararium/mesh/automerge";
import { buildWikiMountSpec, rebindWikiSpec, type BindingResolver } from "./vessel-steps.js";
import type { DaemonVmCore, GrantedVerbRoad } from "./daemon-vm-core.js";

/** The pool surface the residency HYDRATE/EVICT hooks drive — a wiki grain heats by re-mounting,
 *  cools by unmounting. Both vessel pools (extending VesselIslandPoolCore) satisfy it. */
export interface VesselResidencyPool {
  ensureWiki(wikiId: string): Promise<boolean>;
  /** Returns whatever the pool wants to report about the teardown (H3/M4: whether the island
   *  acked its own teardown or got cut past the handshake timeout) — the residency hydrate/evict
   *  wiring only ever awaits it, never reads the value, so any shape satisfies this. */
  unmountWiki(wikiId: string, why?: PortGoneReason): Promise<unknown>;
  /** Spawn a wiki's body ahead of its mount, where the pool can. */
  prewarmWiki?(wikiId: string): void;
}

/** How many calls go to other wikis before one an unworn face owns, called awake, rests again. A count of calls, and no reading of time. */
export const UNWORN_RESTS_AFTER_CALLS = 32;

/** A system-alert job placed into a wiki island (the daemon's operator-facing alert). */
export interface VesselAlertVerbOpts {
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
}

/** The per-vessel divergences the shared body delegates — never a copy-pasted block. */
export interface VesselResidencyHooks {
  /** A wiki grain cooled (after the island unmounted). node narrates it; browser stays silent. */
  onWikiCooled?: (wikiId: string) => void;
  /** A wiki's island stands and answers nobody yet: each call through the activation cap waits until this settles. node pours the folder of
   *  an unworn face here. Whatever this runs reaches the island by the pool, since a call through the cap would wait on itself. */
  onWikiWoke?: (wikiId: string) => Promise<void> | void;
  /** The worn face founded this wiki. node writes the face on the realm label that holds it; a browser keeps no folders to label. */
  /** `id`: the wiki's slug where the seated face founded it, `<key-id>@<slug>` where a face lit beside the seat did; `word`: what its maker calls it, where it runs under an id. */
  onWikiFounded?: (id: string, word?: string, realm?: string) => void;
  /** The worn face's names page says this wiki stands in this realm. node lays its folder there at the next quiet point; a browser keeps none. */
  onWikiStands?: (id: string, realm: string, home: boolean) => void;
  /** A non-wiki bag grain cooled. node narrates the repo#358 reserve; browser stays silent. */
  onBagCooled?: (bagId: string) => void;
  /** Lay an alert where a person reads that wiki, rejecting where nobody does. Unsaid, its own live island takes it. */
  deliverAlert?: (wikiId: string, verbOpts: VesselAlertVerbOpts) => Promise<unknown>;
  /** An alert that reached nobody: the vessel PARKS it in its durable mailbox. */
  onUndeliverableAlert: (wikiId: string, verbOpts: VesselAlertVerbOpts) => void;
}

/** The vessel's grant point on the residency spectrum + the shared collector dials. */
export interface VesselResidencyConfig {
  /** Concurrent live-wiki cap — the collector's `wiki` typeCap (node 12, browser 2). */
  wikiActivationCap: number;
  /** Hold budget over wikis BESIDES the daemon bag (node reads the herm's record, default 10; browser 1). A reader answers afresh at every hold, so a budget the herm moves re-grants with no restart. */
  wikiHoldBudget: number | (() => number);
  /** Bag hot-cap override (default DEFAULT_HOT_CAP). */
  hotCap?: number;
  /** THE REALM'S OWN CLOCK — a monotonic roll count; with it the stowage cools by rolls (`idle`, default
   *  DEFAULT_IDLE_ROLLS) and a day of wall-silence ages nothing. Absent, the stowage counts its own touches, named. */
  clock?: () => number;
  /** Idle threshold in rolls, read with `clock`. */
  idle?: number;
  /**
   * THE VESSEL'S PRIVATE DOCUMENTS (lane `ralias`): a cause where this vessel classes the document a wiki's catalog entry
   * names as private (its daemon document, a face's plane, its catalog), else null. An island stands inside the house, past
   * the share guard, so a catalog pointer never resolves a wiki onto one: the resolution refuses `no-read-grant` and
   * teaches the pool nothing. A consult that throws refuses too. Absent, no document reads as private here.
   */
  wikiDocRefused?: (wikiUrl: string) => string | null;
  /** The worn face's own daemon canon, read at each stand of its daemon wiki. Absent, this vessel stands that wiki in no pool island. */
  wornCanon?: () => { readonly bag: string; readonly url: string } | null;
  /** The folders an unseated hat's island writes for a wiki beside its daemon wiki. Absent, it writes none. */
  hatMirrors?: (keyId: string, recipe: { readonly slug: string; readonly writeSlot?: "personal"; readonly seatSlug?: string }) => HatMount["diskMirrors"];
  /** Hear of a wiki another face handed over before it mounts, so the host gives its folders their place. */
  wikiHanded?: (wiki: HandedWiki) => void;
  /**
   * THE WORK FLOOR'S JUDGE (`IslandGrants.floorJudge`): the wiki slugs whose island this vessel grants the floor's judgment.
   * The node vessel names its herm; a browser vessel names none, so a browser view open on herm never judges. Absent: none.
   */
  floorJudgeSlugs?: readonly string[];
}

/** One verb, run in the herm's island under a no-face grant that reads and never writes. */
export type PlaceInHerm = (verb: VesselAlertVerbOpts) => Promise<Record<string, unknown>>;

/** What the wiring asks of the daemon. A vessel that answers the bindings itself lays its own `resolveBinding` and `onWikiSeatsMoved` here. */
export type WiredDaemon = Pick<DaemonVmCore, "resolveBinding" | "onWikiSeatsMoved" | "onEvictRequest" | "onResidencyOp" | "onWikiAlert" | "onGrantedVerb">;

/** The now-live pieces `wireToPool` composes over — supplied inside the vessel's makePool, once
 *  the pool + daemon + genesis assembly stand. */
export interface WireToPoolArgs {
  /** The sovereign daemon core — carries resolveBinding (for the resolver) + the residency/alert shores; a promise where the pool stands ahead of it. */
  daemon: WiredDaemon | Promise<WiredDaemon>;
  /** The herm's three layers, stood from the place's own daemon document (`standHermLayers`): the herm binds on them at every ask,
   *  whether or not a daemon has joined. */
  hermLayers?: () => Promise<HermLayers>;
  /** Hear once the herm stands, with the way to run one verb in its island on the place's reads alone, and whether it woke on a
   *  working layer the place already named (`edits`) or on a fresh one, which the disk may still fill. */
  onHermStands?: (place: PlaceInHerm, edits: boolean) => void;
  /** Hear each time the vessel opened its daemon island afresh (`DaemonVmHolder.onRestarted`). */
  onDaemonRestarted?: (fn: () => void) => unknown;
  /** Hear a wiki stand that an earlier reference found nowhere (`makeWikiActivationCap`). */
  onceStands?: (wikiId: string) => void;
  /** The live island pool — the activation cap reads it + the alert delivery places verbs into it. */
  pool: ActivationPool & VesselResidencyPool & {
    placeWikiVerb(wikiId: string, opts: VesselAlertVerbOpts & { readonly asker?: Hand; readonly grant?: WikiGrant; readonly held?: boolean; readonly reads?: boolean }, session?: undefined, signal?: AbortSignal): Promise<Record<string, unknown>>;
  };
  /** The engine core hash (genesis assembly). */
  coreHash: string;
  /** The oracle island doc url (genesis assembly). */
  islandUrl: string;
  /** The catalog handle — resolveWikiSpec reads a wiki's canon-doc url off it. */
  catalogHandle: DocHandle<LarDoc>;
}

/** The factory's product: the collector (built now) + the pool-wiring continuation (run in makePool). */
export interface VesselResidency {
  residency: BagStowage;
  /** Wire the activation cap + daemon binding + alert delivery once the pool + daemon stand.
   *  Returns the activation-on-reference cap the vessel's verb plane reads. */
  wireToPool(args: WireToPoolArgs): WikiActivationCap & { readonly hats: HatIslands; readonly worn: WornWikis; readonly runGranted: GrantedVerbRoad };
}

/** THE WORN FACE'S WIKIS TURN WITH IT: each carries that face's own layers, so none outlasts its wear. The herm carries no face's, and stands through. */
export interface WornWikis {
  /** Every wiki but the herm and the unworn hats' own goes down with its writes settled, and none wakes. Its layers leave with the
   *  island that held them, so no page of the face outlives this in any island's memory. */
  rest(): Promise<void>;
  /** The daemon island answers for the next face: a call wakes a wiki again, under that face's layers. */
  stand(): void;
}

/**
 * EACH UNWORN HAT'S OWN DAEMON ISLAND, by the hat's handle index, on every vessel alike. A vessel calls `light` once the daemon island
 * took the hat, and `rest` as the first step of its close (`faceLives` `drainSaves`): the island settles its last saves while the
 * hat's seal still stands, then the vessel drains its own, and only then do the keys close.
 */
export interface HatIslands {
  /**
   * The hat reads lit from this turn on, and a call may wake its island; nothing wakes here. A vessel says it BEFORE the daemon island
   * hears of the face: that face's door drains what other faces left as soon as it stands, and each such write runs in this hat's island.
   * A hat whose close still settles reads lit once that close ends.
   */
  stand(keyId: string): void;
  /** The hat stands lit. `holds`: this vessel writes the hat's folder, so its island wakes now and stays; else its first call wakes it. */
  light(keyId: string, opts: { readonly holds: boolean }): Promise<void>;
  /** The hat's hold ends and it stays lit: its island rests under the pool's own rule, and its next call wakes it. */
  loose(keyId: string): Promise<void>;
  /** The hat closes, or goes on: its island settles and leaves, and no call wakes it again until its next light. */
  rest(keyId: string): Promise<void>;
}

/**
 * Build the ONE residency + pool-wiring for a vessel.
 *
 * `getPool` reads the pool LAZILY (the forward `let vmManager!` pattern both vessels already run):
 * the collector is built BEFORE the pool (it rides the mesh caps + the lit holds), so its
 * onHydrate/onEvict reach the pool through this getter at call time, never at construction.
 */
export function makeVesselResidency(
  getPool: () => VesselResidencyPool,
  config:  VesselResidencyConfig,
  hooks:   VesselResidencyHooks,
): VesselResidency {
  // ── A. The ONE residency collector — bags AND wiki islands, per-grain-type dials. Sole
  //    authority for reachability + eviction (the pool never self-evicts). wiki grains heat by
  //    re-mounting (onHydrate → ensureWiki) and cool by unmounting (onEvict → unmountWiki); the
  //    cool NARRATION rides the vessel hook (node speaks, browser stays silent). ──
  /** Each wiki whose island woke and still takes what its vessel lays there first (`onWikiWoke`). */
  const readying = new Map<string, Promise<void>>();
  const residency = new BagStowage({
    hotCap:          config.hotCap ?? DEFAULT_HOT_CAP,
    typeCaps:        { wiki: config.wikiActivationCap },
    ...(config.clock ? { clock: config.clock, ...(config.idle !== undefined ? { idle: config.idle } : {}) } : {}),
    onHydrate: async (id, grainType) => {
      if (grainType !== "wiki") return;
      const stands = getPool().ensureWiki(id);
      if (hooks.onWikiWoke) {
        const ready: Promise<void> = stands.then((stood) => stood ? hooks.onWikiWoke!(id) : undefined).catch(() => {}).finally(() => { if (readying.get(id) === ready) readying.delete(id); });
        readying.set(id, ready);
      }
      await stands;
    },
    onEvict: async (id, grainType) => {
      if (grainType === "wiki") {
        await getPool().unmountWiki(id, "island-cooled");
        hooks.onWikiCooled?.(id);
      } else {
        hooks.onBagCooled?.(id);
      }
    },
  });

  const wireToPool = ({ daemon: core, hermLayers, pool, coreHash, islandUrl, catalogHandle, onDaemonRestarted, onHermStands, onceStands }: WireToPoolArgs): WikiActivationCap & { readonly hats: HatIslands; readonly worn: WornWikis; readonly runGranted: GrantedVerbRoad } => {
    // THE HERM WAITS ON NO DAEMON AND ON NO FACE: every binding of it reads the place's own three layers. Every other wiki's binding goes
    // to the daemon.
    let joined: WiredDaemon | null = "then" in core ? null : core;
    // Whether the place named the herm's working layer before this start. A fresh layer may hold older words than a page the disk
    // still lays in it: `onHermStands` says which.
    let hermHoldsEdits: boolean | null = null;
    const binding: BindingResolver = {
      resolveBinding: async (fingerprint, trace, slug) => {
        if (hermLayers && isHermWiki(slug)) {
          const { recorded, ...layers } = await hermLayers();
          hermHoldsEdits ??= recorded;
          return layers;
        }
        const bound = await (joined ?? await core).resolveBinding(fingerprint, trace, slug), keyId = hatOfWikiId(slug), of = hatSlugOf(slug);
        if (!bound.hat?.named || keyId === null || of === null) return bound;
        const diskMirrors = config.hatMirrors?.(keyId, { slug: of, ...(bound.writeSlot ? { writeSlot: bound.writeSlot } : {}), ...(bound.hat.named.seatSlug ? { seatSlug: bound.hat.named.seatSlug } : {}) });
        return { ...bound, hat: { ...bound.hat, ...(diskMirrors?.length ? { diskMirrors } : {}) } };
      },
    };
    /** Hear the daemon on one of its shores: now where it has joined, else the moment it joins. */
    const joins: ((core: WiredDaemon) => void)[] = [];
    const hear = <K extends "onWikiSeatsMoved" | "onEvictRequest" | "onResidencyOp" | "onWikiAlert" | "onGrantedVerb">(shore: K, ...listener: Parameters<DaemonVmCore[K]>): void => {
      const attach = (c: WiredDaemon): void => { (c[shore] as (...l: Parameters<DaemonVmCore[K]>) => unknown)(...listener); };
      if (joined) attach(joined); else joins.push(attach);
    };
    // ── B. resolveWikiSpec — the UNKNOWN-grain branch of activation-on-reference (the true
    //    multi-wiki swap). READ-ONLY catalog lookup: a bare reference to a never-opened wiki
    //    resolves its mount spec from the recipe/catalog; a slug with no automerge canon-doc
    //    returns null (the caller parks/drops — never a phantom mint). The island self-resolves
    //    its composition from the grants (buildWikiMountSpec), and the daemon reaches any bag by
    //    ACCESS, so no vessel-composite layer mount is needed here. ──
    const recipeOfSlug = async (slug: string, ofHat = false) => {
      // The wiki's canon address by the one order (`wikiCanonAddress`): a house canon wiki keys on the Kahu realm's standing
      // document, or on its floor address where the vessel holds none; a user wiki keys on its catalog entry.
      const entry = ownEntry(catalogHandle.doc()?.tiddlers, wikiBagUri(slug));
      // An unworn hat keys no binding: the daemon names its layers and its canon (`hatLayersOf`), so its wiki takes its bag's own name.
      const wikiUrl = ofHat ? floorCanonAddress(wikiBagUri(slug)) : plainField(entry, "kind") === "private-synced" ? null : await wikiCanonAddress(wikiBagUri(slug), {
        realm: (bag) => realmStandingDocUrl(catalogHandle.doc(), bag),
        entry: () => tiddlerText(entry) ?? null,
      });
      // The libraries AND the plugin offerings the wiki's recipe record names lay at boot
      // (`recipeFromRecord`) — R3: this grain's OWN recipe, never the vessel-wide floor.
      const rec = plainRecordOrNull(ownEntry(catalogHandle.doc()?.tiddlers, recipeUri("catalog", slug)));
      const handed = handedWikiOf(slug, rec);
      if (handed !== null) config.wikiHanded?.(handed);
      return { wikiUrl, derived: deriveWikiRecipe({ slug, record: rec, canonUrl: wikiUrl }) };
    };
    /** The unworn hats lit beside the worn one: an id outside this set mounts nothing, whatever still asks for it. */
    const litHats = new Set<string>();
    const darkHat = (wikiId: string): { ok: false; cause: "no-read-grant"; detail: string } | null => {
      const hat = hatOfWikiId(wikiId);
      return hat === null || litHats.has(hatWikiId(hat)) ? null : { ok: false, cause: "no-read-grant", detail: "face-not-open: a face's own daemon wiki answers while that face stands lit, and this one stands shut here" };
    };
    /** Between one wear and the next no face's layers stand to bind a wiki on; the herm binds on the place's own. */
    let turning = false;
    const shut = (wikiId: string): { ok: false; cause: "no-read-grant"; detail: string } | null => darkHat(wikiId)
      ?? (turning && !isHermWiki(slugFromUri(wikiId)) && hatOfWikiId(wikiId) === null
        ? { ok: false, cause: "no-read-grant", detail: `face-turning: the vessel turns to another face, and ${wikiId} answers once it stands` } : null);
    const resolveWikiSpec: ResolveWikiSpec = async (wikiId) => {
      const dark = shut(wikiId);
      if (dark) return dark;
      const hat = hatOfWikiId(wikiId);
      const slug = hatSlugOf(wikiId) ?? slugFromUri(wikiId);
      // A hat's named wiki reads its record and its canon off that hat's own catalog, which the daemon names with its layers.
      const { wikiUrl, derived } = hat !== null && slug !== DAEMON_WIKI_SLUG
        ? { wikiUrl: floorCanonAddress(wikiBagUri(slug)), derived: { ok: true as const, recipe: { wikiSlug: slug } } }
        : await recipeOfSlug(slug, hat !== null || (slug === DAEMON_WIKI_SLUG && config.wornCanon !== undefined));
      if (!derived.ok) return derived;
      if (!wikiUrl) return { ok: false, cause: "no-such-bag", detail: wikiBagUri(slug) };
      if (config.wikiDocRefused) {
        let refused: string | null;
        try { refused = config.wikiDocRefused(wikiUrl); } catch (err) { refused = `unreadable: ${String(err)}`; }
        if (refused !== null) return { ok: false, cause: "no-read-grant", detail: `${wikiBagUri(slug)} names a ${refused} document` };
      }
      const faceCanon = hat === null && slug === DAEMON_WIKI_SLUG ? config.wornCanon?.() ?? null : null;
      const built = await buildWikiMountSpec(binding, {
        ...(faceCanon ? { faceCanon } : {}),
        activeWikiId: wikiId,
        recipe:       derived.recipe,
        coreHash,
        islandUrl,
        wikiUrl,
        catalogUrl:   catalogHandle.url,
        ...(config.floorJudgeSlugs?.includes(slug) ? { floorJudge: true as const } : {}),
      }).catch((err: unknown) => { if (reasonOf(err) === "not-here-yet") return (err instanceof Error ? err.message : String(err)).replace(/^not-here-yet: /, ""); throw err; });
      if (typeof built === "string") return { ok: false, cause: "not-here-yet", detail: built };
      const { spec } = built;
      const named = spec.grants.wikiUrl;
      if (hat !== null && named && config.wikiDocRefused?.(named)) return { ok: false, cause: "no-read-grant", detail: `${wikiBagUri(slug)} names a document this vessel keeps for itself` };
      return { ok: true, spec };
    };

    // ── C. The activation-on-reference CAP the vessel HOLDS + the resolver READS. Its grant is
    //    this vessel's point on the spectrum (node the full grant, browser the minimal one). ──
    const activation = makeWikiActivationCap(
      residency,
      pool,
      {
        activationCap: config.wikiActivationCap,
        get holdBudget(): number { return typeof config.wikiHoldBudget === "function" ? config.wikiHoldBudget() : config.wikiHoldBudget; },
      },
      resolveWikiSpec,
      (wikiId, kept) => rebindWikiSpec(binding, kept, wikiId),
      onceStands,
    );
    // A CLOSING HAT ANSWERS DARK AT ONCE: its island may still stand while it settles, and a call then finds the door shut.
    // A hat may light before its own wear made it a working layer. Its island then lands no write, so each call looks again until one stands.
    /** The call count at each unworn face's wiki's last call, and the faces the pointer holds awake. */
    let calls = 0;
    const calledAt = new Map<string, number>(), heldHats = new Set<string>();
    /** AN UNWORN FACE'S WIKI RESTS BY ITSELF: a realm whose rolls stand still would leave it awake for the vessel's whole life, so it
     *  counts the calls that went elsewhere. Its next call wakes it, and its saves settle before it goes. */
    const unwornRest = (called: string): void => {
      calls += 1;
      const at = hatOfWikiId(called);
      if (at !== null && !heldHats.has(at)) calledAt.set(called, calls);
      for (const [id, last] of calledAt) {
        const hat = hatOfWikiId(id);
        if (hat === null || heldHats.has(hat)) { calledAt.delete(id); continue; }
        if (calls - last < UNWORN_RESTS_AFTER_CALLS || readying.has(id)) continue;
        calledAt.delete(id);
        void residency.coolQuiet(id).then((rested) => { if (!rested && pool.has(id) && !calledAt.has(id)) calledAt.set(id, calls); })
          .catch((err: unknown) => console.warn(`[residency] ${id} did not rest: ${err instanceof Error ? err.message : String(err)}`));
      }
    };
    const lacksLayer = (wikiId: string): boolean => { const kept = hatOfWikiId(wikiId) === null ? null : pool.keptSpec(wikiId); return kept !== null && !kept.grants.workingUrl; };
    const wikiActivation: WikiActivationCap = { ...activation, ensureActive: async (wikiId, opts) => {
      const dark = shut(wikiId);
      if (dark) return dark;
      if (lacksLayer(wikiId)) await activation.seatsMoved([wikiId]);
      const woke = shut(wikiId) ?? await activation.ensureActive(wikiId, opts);
      if (woke.ok) await readying.get(wikiId);
      unwornRest(wikiId);
      return woke;
    } };

    /** The wikis verbs run in now, by how many. */
    const inside = new Map<string, number>();
    const door = (slug: string): string => `door:${slug}`;
    // THE KEPT SPECS FOLLOW THE SEAT: the daemon island names each wiki whose bindings moved, and the cap reads them again. A
    // daemon island that opened afresh answered none of them yet, so the vessel asks for every one it keeps.
    const unkept = new Set<string>();   // the slugs that moved before the pool kept them
    hear("onWikiSeatsMoved", (slugs, left, founded, words, realms, homes) => {
      for (const slug of founded ?? []) hooks.onWikiFounded?.(slug, words?.[slug], realms?.[slug]);
      // A realm that took another word turns whole, ahead of the wikis that stand in it.
      const home = (slug: string): boolean => homes?.includes(slug) === true;
      for (const [slug, realm] of Object.entries(realms ?? {}).sort(([a], [b]) => Number(home(b)) - Number(home(a)))) if (!founded?.includes(slug)) hooks.onWikiStands?.(slug, realm, home(slug));
      const ids = (named: readonly string[]): string[] => pool.keptWikis().filter((id) => named.includes(slugFromUri(id)));
      for (const id of ids(left)) void wikiActivation.wikiLeft(id).then(() => pool.has(id) ? false : residency.cool(id, "reclaimed")).catch((err: unknown) => console.warn(`[residency] ${id} did not leave whole: ${err instanceof Error ? err.message : String(err)}`));
      for (const slug of left) unkept.delete(slug);
      const known = ids(slugs), unknown = slugs.filter((slug) => !known.some((id) => slugFromUri(id) === slug));
      for (const slug of unknown) unkept.add(slug);
      // One the pool keeps nothing of opens where somebody asked for it before its seat came.
      void wikiActivation.seatsMoved([...known, ...unknown]);
      if (slugs.includes(HERM_WIKI_SLUG)) void standHerm();
    });
    // A MOVE MAY OUTRUN THE ANSWER IT MOVES: the daemon island names it before the pool keeps the wiki's first spec. The slug
    // waits here, and the first spec the pool keeps for it reads its seat again at once.
    pool.onSpecKept((wikiId) => { if (unkept.delete(slugFromUri(wikiId))) void wikiActivation.seatsMoved([wikiId]); });
    // AN OPEN PAGE KEEPS ITS WIKI AWAKE: the hold stands beside the faces' own, spends no hold budget, and ends with the last port.
    pool.onPortsHeld((key, held) => {
      const holder = `page:${key}`;
      if (held) void residency.holdLit(holder, [key], "wiki"); else residency.dropLit(holder);
    });
    // THE HERM STANDS ALWAYS (lar:///ha.ka.ba/memory/rulings/the-herm-stands-always): every vessel wakes it first and holds it for
    // its whole life, on node and in a browser alike, beside the faces' holds and outside their budget. A vessel whose catalog
    // names no herm yet hears the seat land and stands it then.
    // The place shares the herm with every face and the socket opens to its owner alone, so a read asks no key.
    const placeInHerm: PlaceInHerm = async (verb) => {
      const { derived } = await recipeOfSlug(HERM_WIKI_SLUG);
      if (!derived.ok) throw new Error(`${derived.cause}: ${derived.detail}`);
      const cap = async (access: "read" | "edit") => access === "read" ? { ok: true as const } : { ok: false as const, reason: "the early door reads alone" };
      const grant = await wikiGrantOf({ ground: groundOfRecipe(derived.recipe), place: { key: "herm-early-door", cap } });
      return pool.placeWikiVerb(HERM_WIKI_SLUG, { ...verb, grant, reads: true });
    };
    let hermStands: Promise<void> | null = null;
    const standHerm = (): Promise<void> => hermStands ??= (async () => {
      if (hermLayers && hermHoldsEdits === null) pool.prewarmWiki?.(HERM_WIKI_SLUG);   // its body loads while the vessel's own thread still works
      const woke = await wikiActivation.ensureActive(HERM_WIKI_SLUG);
      if (!woke.ok) throw new Error(`${woke.cause}: ${woke.detail}`);
      console.info("[herm] the herm stands");
      await residency.holdLit("vessel", [HERM_WIKI_SLUG], "wiki");
      onHermStands?.(placeInHerm, hermHoldsEdits === true);
    })().catch((err: unknown) => {
      hermStands = null;
      console.warn(`[herm] the herm does not stand yet: ${err instanceof Error ? err.message : String(err)}`);
    });
    void standHerm();
    onDaemonRestarted?.(() => { void wikiActivation.seatsMoved(); void standHerm(); });

    // ── D. Sovereign-worker residency binding: a daemon evict routes THROUGH the ONE collector
    //    (cool → onEvict → unmountWiki) so the collector stays authoritative — never a direct
    //    unmount that would desync its wela/anu view (and it refuses a held grain, correctly).
    //    Compaction's register-cold op drives the same collector. ──
    // "reclaimed": an evict request is this vessel freeing memory, never the grain going unfed. A
    // reader converting temperature into a claim about a polity must not read a resource act as one.
    hear("onEvictRequest", async (bagId) => { await residency.cool(bagId, "reclaimed"); });
    hear("onResidencyOp", async (_op, bagId) => { residency.registerCold(bagId); });

    // ── E. Wiki-alert delivery. The worker names an affected wiki, and the notice lands where that wiki runs. A NOTICE WAKES NO WIKI:
    //    with nobody there it goes to the undeliverable hook, which parks it for whoever opens that wiki next. ──
    const placeLive = async (wikiId: string, verbOpts: VesselAlertVerbOpts): Promise<unknown> => {
      if (!pool.has(wikiId)) throw new Error(`${wikiId} sleeps`);
      return pool.placeWikiVerb(wikiId, verbOpts);
    };
    hear("onWikiAlert", (wikiId, message, cause, kind, instance) => {
      const verbOpts: VesselAlertVerbOpts = {
        verb: "system-alert",
        // A keyed alert (a bag's pending removals) carries its key, and its clear, to the wiki that shows it.
        args: { message, cause: cause ?? "", kind: kind ?? "", ...(instance?.key ? { key: instance.key } : {}), ...(instance?.clear === true ? { clear: true } : {}) },
        requestedBy: "daemon",
      };
      // OPENING A SLEEPING WIKI IS THE REBOOT a reboot notice asks for, so that one waits for nobody.
      const opensIt = !kind || kind === "reboot-pending";
      void (hooks.deliverAlert ?? placeLive)(wikiId, verbOpts).catch(() => { if (!opensIt) hooks.onUndeliverableAlert(wikiId, verbOpts); });
    });

    // ── F. A VERB UNDER A GRANT RUNS IN ITS WIKI'S OWN ISLAND. A sleeping wiki wakes for it. While a
    //    verb runs (a watch that listens among them) its wiki stays awake. One whose memory a verb left something in outlasts its quiet,
    //    until the cap wants a place and it stands idle longest.
    const runGranted: GrantedVerbRoad = async (verb, signal) => {
      const slug = islandOfGrant(verb.grant);
      // AN ASKER THAT HOLDS THE CARRIERS NEVER WAITS ON A WAKE: the wiki wakes for the next ask, and this one refuses by the pool's own
      // state, so the pack held answers (`kept-packs`).
      if (verb.verb === "wiki-carriers" && verb.args["as"] !== undefined && !pool.has(slug)) {
        void wikiActivation.ensureActive(slug).catch(() => {});
        throw new VerbRefusal("wiki-unreached", `wiki-unreached: ${verb.verb}: the wiki "${slug}" does not stand yet`);
      }
      inside.set(slug, (inside.get(slug) ?? 0) + 1);
      try {
        const wake = async (): Promise<void> => {
          const woke = await wikiActivation.ensureActive(slug, { now: true });
          if (!woke.ok) throw new VerbRefusal("wiki-unreached", `wiki-unreached: ${verb.verb}: the wiki "${slug}" does not wake here (${woke.cause}: ${woke.detail})`);
        };
        await wake();
        await residency.touch(slug, "wiki");
        await residency.holdLit(door(slug), [slug], "wiki");
        // The cap may have called its place in before the hold stood.
        if (!pool.has(slug)) await wake();
        if (leavesState(verb.verb, verb.args)) residency.keepMemory(slug);
        // WHERE TWO FACES STAND IN ONE WORKING LAYER, the seated face's island writes its folder: it wakes beside the hat's, and its sync carries
        // the words to the disk.
        const twin = hatOfWikiId(slug) === null ? undefined : pool.keptSpec(slug)?.hat?.seatSlug;
        if (twin !== undefined && !grantedReads(verb.verb, verb.args)) void wikiActivation.ensureActive(twin).catch(() => {});
        return await pool.placeWikiVerb(slug, { ...verb, held: verb.verb === "filter-watch", reads: grantedReads(verb.verb, verb.args) }, undefined, signal);
      } finally {
        const others = inside.get(slug)! - 1;
        if (others > 0) inside.set(slug, others);
        else {
          inside.delete(slug);
          // Idleness counts from the verb's end: a long watch asks again right after it.
          if (pool.has(slug)) await residency.touch(slug, "wiki").catch((err: unknown) => console.warn(`[residency] ${slug} kept its earlier place: ${err instanceof Error ? err.message : String(err)}`));
          if (!inside.has(slug)) residency.dropLit(door(slug));
        }
      }
    };
    hear("onGrantedVerb", runGranted);

    // THE DAEMON JOINS A POOL THAT ALREADY STANDS: its shores attach, and a herm that could not stand yet tries again.
    if ("then" in core) {
      void core.then((c) => {
        joined = c;
        for (const attach of joins.splice(0)) attach(c);
        void standHerm();
      }, () => { /* the boot itself names a daemon that never opened */ });
    }
    /** Each hat's turn: a light and a rest of one hat never cross. */
    const hatTurns = new Map<string, Promise<unknown>>();
    const inHatTurn = (wikiId: string, act: () => Promise<void>): Promise<void> => {
      const run = (hatTurns.get(wikiId) ?? Promise.resolve()).then(act);
      hatTurns.set(wikiId, run.catch(() => {}));
      return run;
    };
    const closing = new Set<string>();
    const hats: HatIslands = {
      stand: (keyId) => {
        const id = hatWikiId(keyId);
        if (closing.has(id)) void inHatTurn(id, async () => { litHats.add(id); }); else litHats.add(id);
      },
      light: (keyId, { holds }) => {
        const id = hatWikiId(keyId);
        return inHatTurn(id, async () => {
          litHats.add(id);
          if (!holds) return;
          heldHats.add(keyId);
          const woke = await wikiActivation.ensureActive(id);
          if (!woke.ok) throw new Error(`${id} did not wake: ${woke.cause}: ${woke.detail}`);
          await residency.holdLit(`hat:${keyId}`, [id], "wiki");
        });
      },
      loose: (keyId) => inHatTurn(hatWikiId(keyId), async () => {
        heldHats.delete(keyId);
        residency.dropLit(`hat:${keyId}`);
        for (const id of pool.keptWikis()) if (hatOfWikiId(id) === keyId && pool.has(id)) calledAt.set(id, calls);
      }),
      rest: (keyId) => {
        const id = hatWikiId(keyId);
        litHats.delete(id);   // from here on, no call wakes it again
        heldHats.delete(keyId);
        for (const one of calledAt.keys()) if (hatOfWikiId(one) === keyId) calledAt.delete(one);
        closing.add(id);
        return inHatTurn(id, async () => {
          try {
            residency.dropLit(`hat:${keyId}`);
            // Every wiki of the hat leaves with its daemon wiki, each island's last saves settled first.
            await Promise.all([id, ...pool.keptWikis().filter((one) => one !== id && hatOfWikiId(one) === keyId)].map(async (one) => {
              residency.dropLit(door(one));
              await wikiActivation.wikiLeft(one);
              await residency.cool(one, "reclaimed");
            }));
          } finally { closing.delete(id); }
        });
      },
    };
    const worn: WornWikis = {
      rest: async () => {
        turning = true;
        const leaving = pool.keptWikis().filter((id) => !isHermWiki(slugFromUri(id)) && hatOfWikiId(id) === null);
        await Promise.all(leaving.map(async (id) => {
          residency.dropLit(door(slugFromUri(id)));   // a verb still inside ends by name with its island
          await wikiActivation.wikiLeft(id);
          if (pool.has(id)) await residency.cool(id, "reclaimed");
          if (pool.has(id)) throw new Error(`the wiki ${id} still stands under the face that leaves`);
        }));
      },
      stand: () => { turning = false; },
    };
    return Object.assign(wikiActivation, { hats, worn, runGranted });
  };

  return { residency, wireToPool };
}
