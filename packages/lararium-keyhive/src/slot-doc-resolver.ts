/**
 * slot-doc-resolver — THE ONE resolver of a wiki's instance-slot docs (draft · working · personal).
 *
 * Every site that names one of these docs reads through here: the wiki island's slot grants
 * (`resolveBinding`), the host's wiki-slot mount (through the daemon proxy), `lares put bag=<a wiki slot>`,
 * `prune-stale`, `wiki init`, and the daemon's own late-attached working layer. One slug on one
 * vessel resolves to ONE doc per slot from every call site.
 *
 * The law (`resolveSlotDoc`, @lararium/mesh): the PersonaGroup × recipe-fingerprint binding WHEN the
 * vessel holds a seated PersonaGroup cap, ELSE the device floor — and the record says which
 * (`face-reach`). It never refuses for want of a group.
 *
 *   draft    — face binding when seated; else the FLOOR doc keyed by the vessel DID in the catalog
 *              registry (`wikiDraftDocKey`: `wikis/{slug}/drafts/{did}`, `face-reach: vessel-only`).
 *   working  — A FACE ALWAYS STANDS IN ONE WORKING LAYER OF A WIKI (`layer-standing`): its own, at an address it computes from its
 *              private name, or one another face shared and the hive seats it on. Every device of the face computes the same
 *              address, so nothing founds and no ledger binds. A face that only reads the shared layer writes its own
 *              `personal` layer (`writeSlot`). A vessel with no face stands
 *              the VEIL FLOOR's own document instead, where its floor key stands (`floor/slot/<slug>/working` in the
 *              place's daemon document, the-veil-ladder#/the-base-model), its rest key gating every write; where it does
 *              not stand (a locked floor, a herm that derives none) no working layer stands and a mint refuses `no-face`. A seat that lands lifts the
 *              floor's entries into the working layer (`liftFloor`). The daemon wiki keeps its face-private device slot
 *              (`deviceScoped`), the AI-memory ruling.
 *              THE CROSSROADS' working layer the PLACE holds too: the Nexus's document, which the catalog names on every vessel class.
 *              THE HERM WIKI's working layer the PLACE holds (`isPlaceWiki`): the floor's own document
 *              (`floor/slot/herm/working`) under every face and under none, as a daemon face stands its own. It rests clear
 *              in the vessel replica, the one clear class sprites write, so a herm (`floor-unkeyed`) stands it too: the
 *              herm composition's writable top (`HERM_SLOT_ROOT`). A locked hearth stands it as
 *              well: the herm wakes without a key.
 *   personal — the PersonaGroup × fingerprint binding when seated, the vessel's own when not
 *
 * Lives in @lararium/keyhive because the mint sequence needs keyhive (`registerBag` + `delegate`).
 *
 * Canon: lar:///ha.ka.ba/lararium/api/personal-slot · lar:///ha.ka.ba/lares/api/pono/recipe-layer-model
 */

import { daemonSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { DRAFT_BINDINGS_PREFIX, PERSONAL_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { FloorUnavailable, floorRegistryOf, type FloorRegistry } from "@lararium/mesh/floor-registry";
import { floorDaemonSlotTitle, floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import {
  computeRecipeFingerprint,
  CROSSROADS_BAG,
  isHermWiki,
  isPlaceWiki,
  resolveSlotDoc,
  wikiBagUri,
  wikiDraftDocKey,
  type SlotReach,
  type WikiSlotKind,
} from "@lararium/mesh/wiki-recipe";
import { mutableLarRecord, tiddlerText } from "@lararium/mesh/base-doc";
import { plainEntries } from "@lararium/mesh/stored-value";
import { nameInCatalog } from "@lararium/mesh/catalog-entry";
import { requireLarDid } from "@lararium/mesh/lar-did";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { catalogCanonAddress, type CatalogAccessor, type SlotBindings } from "@lararium/tw5";
import type { HeldLayer } from "./layer-standing.js";
import { resolveOrMintBinding, standFreshDoc, type BindingKind, type DocMinter } from "./resolve-binding.js";
import type { FaceHome } from "./face-home.js";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { liftVesselOnlyIntoFace, type LiftRepo, type LiftResult } from "./anon-lift.js";
import { documentIdOfUrl } from "@lararium/mesh/document-id";

/** The Automerge-repo surface the resolver needs. */
export type SlotDocRepo = DocMinter;

/**
 * The layer a face's saves of a wiki land in: `working` where it writes the working layer it stands in (or the veil floor's own
 * working document stands), `personal` where a share lets it read that layer alone, and null where no layer takes a write (a locked floor).
 */
export type WikiWriteSlot = "working" | "personal" | null;

/** The kinds of a wiki's slot the veil floor stands a document of its own for (`floor/slot/<slug>/<kind>`). */
export type FloorSlotKind = "working" | "draft" | "personal";

export interface SlotDocResolverArgs {
  readonly repo: SlotDocRepo;
  /** The worn face's own home: each of its documents begins there. An island that reaches no hive hands none, and `repo` mints. */
  readonly faceHome?: FaceHome;
  readonly deviceScoped?: (slug: string) => boolean;
  /**
   * THE HEARTH'S DAEMON WORKING DOCUMENT (road entry `L4f`): the url the worn face's signed log names for this device, handed
   * only by a vessel that crosses to its own hearth (the island's grant, `IslandGrants.hearthWorkingUrl`). Where it answers
   * one, the face's working device slot mounts that document; null or absent, the slot stays this device's own.
   */
  readonly hearthWorking?: () => string | null;
  readonly state?: CompositeStore;
  /**
   * THE FLOOR'S REGISTRY (`floorRegistryOf` over the daemon composite): where the floor's own documents take their names,
   * gated on the floor's rest key. Absent, this resolver stands no floor document and its floor acts refuse `floor-unkeyed`
   * (a lit sibling's resolver holds none).
   */
  readonly floor?: FloorRegistry;
  /** Name a device slot's document to the vessel before anyone may write there (`slot-notice`). */
  readonly announceDevice?: (kind: Exclude<WikiSlotKind, "temp">, documentId: string) => void;
  /**
   * Name a VEIL FLOOR wiki slot's document to the vessel before anyone may write there: the place owns it (`slot-notice`, `floor`).
   */
  readonly announceFloor?: (slug: string, kind: FloorSlotKind, documentId: string) => void;
  /**
   * Name a face's WORKING LAYER document to the vessel before anyone may write there (`slot-notice`): the address
   * computes, so it reads before the document materializes.
   */
  readonly announceWorking?: (slug: string, url: string) => void;
  /** Name a seated face's DRAFT or PERSONAL layer document to the vessel before anyone may write there, as `announceWorking` does. */
  readonly announceLayer?: (slug: string, kind: "draft" | "personal", url: string) => void;
  /** The Lift carried a veil-minted wiki's canon in place: tell the vessel, which files it under the face (`slot-notice`, `lifted`). */
  readonly announceLifted?: (slug: string, documentId: string) => void;
  /** The daemon-bag composite — binding records live here. */
  readonly daemonStore: CompositeStore;
  /** The user registry — floor docs and user wikis' canon urls. Null when the vessel holds no catalog grant. */
  readonly catalog: CatalogAccessor | null;
  /** The vessel DID, the one spelling (`didFromVerifyingKey`) — the floor key derives from it. */
  readonly vesselDid: () => string | Promise<string>;
  readonly mintedByHex: () => string;
  /** The labels the faceless floor gave its documents, so a lit face lifts them (`anon-lift`). */
  readonly floorMinter?: () => { readonly mintedByHex: string; readonly vesselDid: string };
  /** This stand of the vessel (`daemonAuth.stand`): the lift burns only what an earlier stand carried. Absent, it burns nothing. */
  readonly stand?: string;
  readonly personaGroupId?: string | undefined;
  /** Read the veil seat without taking a grant. */
  readonly faceSeated?: () => Promise<boolean>;
  readonly seatSettled?: () => Promise<void>;
  /**
   * THE WORN FACE'S OWN DRAFT AND PERSONAL LAYER of a wiki, at the address its private name computes (`layerDocUrl`). It
   * refuses by name where the face's hive stands unreached or its home holds no private name; it never guesses an address.
   */
  readonly faceLayer?: (slug: string, kind: "draft" | "personal") => Promise<string>;
  /**
   * Which layer of a wiki THIS face stands in and whether it writes there (`layerStanding`): its own, at an address it computes, or
   * one another face shared and the hive seats it on. A face always stands in one, so nothing founds.
   */
  readonly workingLayer?: (slug: string) => Promise<HeldLayer>;
  /** Whether that layer rests on this device already (a read names only what stands). Absent, it reads as standing. */
  readonly workingLayerRests?: (url: string) => Promise<boolean>;
  /** Find or materialize the working layer document at its fixed address, and rest it. */
  readonly workingLayerDoc?: (url: string, slug: string) => Promise<{ readonly documentId: string }>;
}

/** A wiki's working slot stands no working layer here: no face (`no-face`). */
export class WorkingSlotRefusal extends Error {
  override readonly name = "WorkingSlotRefusal";
  constructor(readonly reason: string, detail: string) { super(`working slot: ${reason}: ${detail}`); }
}

export interface SlotDoc {
  readonly url: string;
  readonly reach: SlotReach;
}

export interface SlotDocResolver {
  /**
   * Every instance slot's doc for a wiki, by fingerprint — the mount's call. `workingUrl` reads null where the vessel wears no
   * face: a faceless floor stands no wiki working layer (`no-face`), so the mount lays none and the wiki's writes refuse by name.
   */
  bindings(fingerprint: string, recipeTrace: RecipeTrace, slug: string): Promise<{ personalUrl: string; draftUrl: string; workingUrl: string | null; writeSlot?: "personal" }>;
  /** The same answer for a read (`mint: false`): it names the layers that stand, null for each that does not, and mints and founds none. */
  bindings(fingerprint: string, recipeTrace: RecipeTrace, slug: string, opts: { readonly mint: boolean }): Promise<SlotBindings>;
  /** The layer this face's saves of `slug` land in (`WikiWriteSlot`), read without a mint. */
  writeSlot(slug: string): Promise<WikiWriteSlot>;
  /** One slot's doc by slug. `mint:false` reads what stands and returns null when nothing does. */
  slotDoc(slug: string, kind: WikiSlotKind, opts?: { mint?: boolean }): Promise<SlotDoc | null>;
  /** The ONE draft resolver: `slotDoc(slug, "draft")`, minting on absent — never null. */
  draft(slug: string): Promise<SlotDoc>;
  /** The anon-veil lift (`anon-lift`): everything this vessel minted at the floor moves under the seated face. Idempotent. */
  liftFloor(opts?: { /** Heard once the face's own entries stand, before the pass turns to the lifted documents. */ readonly landed?: () => void }): Promise<LiftResult>;
}

type RecipeTrace = { readonly wikiDocId: string; readonly libraryBagDocIds: readonly string[] };

const PREFIX_OF: Record<"draft" | "personal", { prefix: string; kind: BindingKind }> = {
  draft:    { prefix: DRAFT_BINDINGS_PREFIX,    kind: "draft-binding" },
  personal: { prefix: PERSONAL_BINDINGS_PREFIX, kind: "personal-binding" },
};

export function makeSlotDocResolver(args: SlotDocResolverArgs): SlotDocResolver {
  const seated = async (): Promise<boolean> =>
    args.personaGroupId ? await (args.faceSeated?.() ?? Promise.resolve(true)) : false;
  // A resolver handed no floor registry fails closed: its floor reads as one that derives no key.
  const floorRegistry: FloorRegistry = args.floor ?? floorRegistryOf(args.daemonStore, undefined);

  /**
   * THE MOUNT'S TRACE IS THE TRACE. A wiki the vessel has mounted this session fingerprinted the canon
   * doc it actually holds (`bindings`, the mount's call); every later site — a verb, a `where`, an
   * action — reuses that trace, never re-deriving it from a registry pointer that can move under a
   * running session (a shared oracle plane a peer's founding rewrites). A wiki never mounted this
   * session derives its trace from the vessel catalog, where every bag pointer rides.
   */
  const mounted = new Map<string, { fingerprint: string; recipeTrace: RecipeTrace }>();

  /** The wiki whose canon the catalog names at this address, for a floor entry no mount of this session traced. */
  const slugOfCatalogCanon = async (wikiDocId: string): Promise<string | null> => {
    const catalog = args.catalog ? (await args.catalog.handle()).doc() : null, canonRoot = wikiBagUri("");
    for (const [title, entry] of plainEntries(catalog?.tiddlers)) {
      const slug = title.startsWith(canonRoot) ? title.slice(canonRoot.length) : "";
      if (slug && !slug.includes("/") && tiddlerText(entry as never) === wikiDocId) return slug;
    }
    return null;
  };

  const wikiUrlOf = async (slug: string): Promise<string> => {
    const key = wikiBagUri(slug);
    // A house canon wiki keys on the Kahu realm's standing document, or on its floor address where the vessel holds none
    // (`catalogCanonAddress`): no catalog entry names house canon.
    const url = args.catalog ? await catalogCanonAddress(args.catalog, key).catch(() => null) : null;
    if (!url) throw new Error(`slot-doc: wiki "${slug}" registers no canon doc in any registry plane — run \`lares wiki init ${slug}\` first`);
    return url;
  };

  /** The unkeyed floor's binding entry for this fingerprint, read without a mint. An entry the Lift carried under a face names no floor document. */
  /** The face's layer documents this resolver materialized, so one process materializes each once. */
  const stood = new Set<string>();
  const standingBinding = async (kind: "draft" | "personal", fingerprint: string): Promise<SlotDoc | null> => {
    const entry = await args.daemonStore.get(slotBindingKey(PREFIX_OF[kind].prefix, fingerprint));
    const url = entry && entry.tiddler["face-reach"] !== "face" ? tiddlerText(entry) : undefined;
    return url ? { url, reach: "vessel-only" } : null;
  };

  /** The unkeyed floor's own document for this fingerprint, minted where none stands. */
  const binding = async (kind: "draft" | "personal", fingerprint: string, recipeTrace: RecipeTrace): Promise<SlotDoc> => {
    const r = await resolveOrMintBinding({
      kind: PREFIX_OF[kind].kind, prefix: PREFIX_OF[kind].prefix, fingerprint, recipeTrace,
      repo: args.repo, daemonStore: args.daemonStore, mintedByHex: args.mintedByHex(),
    });
    return { url: r.url, reach: "vessel-only" };
  };

  /** Whether the worn face holds a seat and a road to its own layers. */
  const faced = async (): Promise<boolean> => !!args.faceLayer && await seated();
  /**
   * A SEATED FACE'S DRAFT OR PERSONAL LAYER stands at the address its private name computes, one document on every device
   * of the face. It materializes in the face's home and rests before the slot answers; a read that mints nothing answers null
   * for a layer this device never began.
   */
  const faceLayerDoc = async (slug: string, kind: "draft" | "personal", mint: boolean): Promise<SlotDoc | null> => {
    const url = await args.faceLayer!(slug, kind);
    if (!mint && !stood.has(url) && !((await args.workingLayerRests?.(url)) ?? true)) return null;
    args.announceLayer?.(slug, kind, url);
    if (args.workingLayerDoc && !stood.has(url)) {
      await args.faceHome?.begins(documentIdOfUrl(url) ?? url);
      const handle = await args.workingLayerDoc(url, slug);
      await args.repo.flush([handle.documentId]);
      stood.add(url);
    }
    return { url, reach: "face" };
  };

  /** The draft FLOOR doc — keyed by the vessel DID in the catalog registry; minted on absent. */
  const floor = async (slug: string, mint: boolean): Promise<string | null> => {
    // WHERE THE FLOOR'S REST KEY STANDS, the draft rests in a floor document the floor's registry names
    // (`floor/slot/<slug>/draft`), sealed under that key as the working layer's does. The catalog names it nowhere.
    if (floorStands()) return (await floorSlot(slug, "draft", mint))?.url ?? null;
    const catalog = args.catalog;
    if (!catalog) throw new Error(`slot-doc: the draft floor for "${slug}" needs the catalog registry, and this vessel holds no catalog grant`);
    const key = wikiDraftDocKey(slug, requireLarDid(await args.vesselDid(), "slot-doc floor"));
    const existing = await catalog.urlOf(key);
    if (existing || !mint) return existing;
    return standFreshDoc(args.repo, { name: async (url) =>
      nameInCatalog(await catalog.handle(), key, url, { kind: "registry", "face-reach": "vessel-only", "minted-by": args.mintedByHex() }, "slot-doc:floor") });
  };

  /**
   * THE ONE PATH: a face stands in one working layer of a wiki (`workingLayer`), and a vessel with no face stands the floor's. The
   * document materializes at its address and rests before the slot answers. A read that mints nothing answers null for a layer
   * this device never began.
   */
  const workingDoc = async (slug: string, mint: boolean): Promise<SlotDoc | null> => {
    if (isPlaceWiki(slug)) return placeWorking(slug, mint);   // the place's own, whatever face sits and under none
    // leaf-fleet (Leaf-Finisher): a face pinned and not yet seated stands the floor's working layer, as a faceless vessel does.
    if (!args.personaGroupId || !args.workingLayer || !(await seated())) {
      // No face: the veil floor's own document where the floor's rest key stands, and none where it does not.
      const floorDoc = await floorWorking(slug, mint);
      if (floorDoc || !mint) return floorDoc;
      throw new WorkingSlotRefusal("no-face", `"${slug}" rests its working layer under a face, and this vessel wears none`);
    }
    const { url } = await args.workingLayer(slug);
    if (!mint && !stood.has(url) && !((await args.workingLayerRests?.(url)) ?? true)) return null;
    // THE NAMING LEADS THE FIRST BYTE: the vessel's map names this document under the face's working bag before it materializes.
    args.announceWorking?.(slug, url);
    if (args.workingLayerDoc && !stood.has(url)) {
      await args.faceHome?.begins(documentIdOfUrl(url) ?? url);
      const handle = await args.workingLayerDoc(url, slug);
      await args.repo.flush([handle.documentId]);
      stood.add(url);
    }
    return { url, reach: "face" };
  };

  /**
   * THE PERSONAL LAYER. A seated face holds it at its computed address. With no seat, where the floor's rest key stands, it
   * rests in a floor document the floor's registry names (`floor/slot/<slug>/personal`); the Lift carries its words into the
   * face's layer when a seat lands. A floor with no key keeps the daemon document's binding entry.
   */
  const personalDoc = async (slug: string, fingerprint: string, recipeTrace: RecipeTrace): Promise<SlotDoc> => {
    if (await faced()) return (await faceLayerDoc(slug, "personal", true))!;
    if (floorStands()) return (await floorSlot(slug, "personal", true))!;
    return binding("personal", fingerprint, recipeTrace);
  };

  /** A seated face's write layer: `working` where it writes the layer it stands in, `personal` where that layer only lets it read. */
  const seatedWriteSlot = async (slug: string): Promise<"working" | "personal"> => (await args.workingLayer!(slug)).writes ? "working" : "personal";

  const draftDoc = async (slug: string, _fingerprint: string, _recipeTrace: RecipeTrace): Promise<SlotDoc> =>
    resolveSlotDoc({
      seated: faced,
      faceDoc:  async () => (await faceLayerDoc(slug, "draft", true))!.url,
      floorDoc: async () => (await floor(slug, true))!,
    });

  const traceOf = async (slug: string): Promise<{ fingerprint: string; recipeTrace: RecipeTrace }> => {
    const known = mounted.get(slug);
    if (known) return known;
    const recipeTrace = { wikiDocId: await wikiUrlOf(slug), libraryBagDocIds: [] as readonly string[] };
    return { fingerprint: await computeRecipeFingerprint(recipeTrace), recipeTrace };
  };

  const deviceMints = new Map<string, Promise<SlotDoc>>();
  const deviceSlot = async (kind: Exclude<WikiSlotKind, "temp">, mint: boolean): Promise<SlotDoc | null> => {
    // leaf-fleet (Leaf-Finisher): A FACE PINNED AND NOT YET SEATED keeps the floor's slot. Its own slot would seal under a
    // session that stands only once the face seats, so its bytes would wait in memory and a reload would lose them; the
    // floor's slot rests under the floor's key, and the Lift carries it into the face's slot when the seat lands.
    const owner = args.personaGroupId && await seated() ? args.personaGroupId : null;
    // A FACE'S SLOT takes its name in the vessel state (it mints with the face); THE FLOOR'S takes its name in the floor
    // registry, in the place's daemon document, and refuses by name where the floor's rest key does not stand.
    let names: { readonly title: string; get(): Promise<string | null>; put(url: string): Promise<void> };
    if (owner !== null) {
      if (!args.state) throw new Error("secret-home-unavailable: slot-doc: a face's device slot takes its name in the vessel state, and this island holds none");
      const state = args.state;
      const title = daemonSlotTitle(kind, owner);
      names = {
        title,
        get: async () => tiddlerText(await state.get(title)),
        put: async (url) => { await state.put(mutableLarRecord(title, { text: url, kind: "registry", "face-reach": "vessel-only" }, "slot-doc:device"), { kind: "lares-verb", requestId: "slot-doc:device" }); },
      };
    } else {
      const registry = floorRegistry;
      const title = floorDaemonSlotTitle(kind);
      names = { title, get: () => registry.get(title), put: (url) => registry.put(title, { text: url }, "slot-doc:device") };
    }
    const title = names.title;
    const named = await names.get();
    // AT ITS OWN HEARTH A LEAF MOUNTS THE HEARTH'S WORKING DOCUMENT (road entry `L4f`): the vessel hands the document its worn
    // face's signed log names for this device, and the face's working slot answers it. The state entry takes that name (the
    // vessel's sealed map hears the id first), so the document files under the face that owns the slot and seals under its
    // key like a slot minted here; a slot this device stood before the name arrived stays in the repo, unnamed by the entry.
    const hearth = owner !== null && kind === "working" ? (args.hearthWorking?.() ?? null) : null;
    if (hearth) {
      if (named !== hearth) {
        await args.faceHome?.begins(documentIdOfUrl(hearth) ?? hearth);
        args.announceDevice?.(kind, documentIdOfUrl(hearth) ?? hearth);
        await names.put(hearth);
      }
      return { url: hearth, reach: "vessel-only" };
    }
    if (named) return { url: named, reach: "vessel-only" };
    if (!mint) return null;
    const pending = deviceMints.get(title);
    if (pending) return pending;
    const created = (async (): Promise<SlotDoc> => {
      const existing = await names.get();
      if (existing) return { url: existing, reach: "vessel-only" };
      return { url: await standFreshDoc((owner !== null ? args.faceHome : null) ?? args.repo, { tell: (id) => args.announceDevice?.(kind, id), name: names.put }), reach: "vessel-only" };
    })();
    deviceMints.set(title, created);
    try { return await created; } finally { deviceMints.delete(title); }
  };

  /**
   * THE VEIL FLOOR'S WORKING LAYER (the-veil-ladder#/the-base-model; the one slot-doc law: "never refuses for want of a
   * group"). A vessel that wears no face and whose floor key stands stands a wiki's working layer in a floor document
   * the floor registry names (`floor/slot/<slug>/working`), named before its first byte, exactly as the daemon wiki's
   * floor device slot stands. A vessel whose floor key does not stand (a locked hearth, a herm that derives none)
   * stands none and answers null. The Lift moves its entries into the face's working layer when a seat lands (`anon-lift`).
   */
  const floorMints = new Map<string, Promise<SlotDoc | null>>();
  /** Whether the floor's rest key stands on this vessel now (its registry refuses nothing). */
  const floorStands = (): boolean => floorRegistry.refusal() === null;
  const floorWorking = (slug: string, mint: boolean): Promise<SlotDoc | null> => floorSlot(slug, "working", mint);
  /**
   * THE WORKING LAYER THE PLACE HOLDS (`isPlaceWiki`), under every face and under none: no seat gates it, no face's personal
   * layer stands in for it, and no seat's lift carries it off. The herm's rests in the floor's own document. The crossroads' reads the
   * document the Nexus key derives, which the vessel's catalog names (`registerCrossroadsPointer`): it mints none, so every vessel of
   * one Nexus opens the same pages, and a vessel that names no Nexus stands none.
   */
  const placeWorking = async (slug: string, mint: boolean): Promise<SlotDoc | null> => {
    if (isHermWiki(slug)) return floorSlot(slug, "working", mint);
    const url = await args.catalog?.urlOf(CROSSROADS_BAG) ?? null;
    return url ? { url, reach: "vessel-only" } : null;
  };
  /** One floor document of a wiki, by kind: the working layer, the draft, or the personal layer. One law names all three. */
  const floorSlot = async (slug: string, kind: FloorSlotKind, mint: boolean): Promise<SlotDoc | null> => {
    const registry = floorRegistry;
    const title = floorSlotTitle(slug, kind);
    let named: string | null;
    // THE GATE RESTS ON THE FLOOR'S OWN KEY, never on a host's name and never on a vessel-state entry: the registry answers
    // only where the floor's rest key stands. A locked hearth refuses `vessel-locked` and a place that derives no floor key
    // (a herm, which never unlocks) refuses `floor-unkeyed`; either refusal means no floor stands, and nothing mints.
    // Any other fault of the registry surfaces as itself.
    try { named = await registry.get(title); }
    catch (error) { if (error instanceof FloorUnavailable) return null; throw error; }
    if (named) return { url: named, reach: "vessel-only" };
    // The vessel alone makes the herm's layers, ahead of every island (`standHermLayers`); an island reads the names.
    if (!mint || isHermWiki(slug)) return null;
    const pending = floorMints.get(title);
    if (pending) return pending;
    const created = (async (): Promise<SlotDoc | null> => {
      const again = await registry.get(title);
      if (again) return { url: again, reach: "vessel-only" };
      return {
        url: await standFreshDoc(args.repo, {
          tell: (id) => args.announceFloor?.(slug, kind, id),
          name: (url) => registry.put(title, { text: url, "minted-by": args.mintedByHex() }, "slot-doc:floor"),
        }),
        reach: "vessel-only",
      };
    })();
    floorMints.set(title, created);
    try { return await created; } finally { floorMints.delete(title); }
  };

  const slotDoc = async (slug: string, kind: WikiSlotKind, opts?: { mint?: boolean }): Promise<SlotDoc | null> => {
    if (kind === "temp") return null;
    if (isHermWiki(slug)) return floorSlot(slug, kind, opts?.mint ?? true);   // the place's own three layers: no seat moves one
    await args.seatSettled?.();
    const mint = opts?.mint ?? true;
    if (args.deviceScoped?.(slug)) return deviceSlot(kind, mint);
    // The working kind derives from the face and the wiki's slug, never from the recipe's trace.
    if (kind === "working") return workingDoc(slug, mint);
    const { fingerprint, recipeTrace } = await traceOf(slug);
    if (kind === "draft") {
      if (mint) return draftDoc(slug, fingerprint, recipeTrace);
      if (await faced()) return faceLayerDoc(slug, "draft", false);
      const url = await floor(slug, false);
      return url ? { url, reach: "vessel-only" } : null;
    }
    if (mint) return personalDoc(slug, fingerprint, recipeTrace);
    if (await faced()) return faceLayerDoc(slug, "personal", false);
    if (floorStands()) return floorSlot(slug, "personal", false);
    return standingBinding("personal", fingerprint);
  };

  /** A wiki's bindings as they stand, every layer read and none minted: what the minting answer names once each layer stands. */
  const standingBindings = async (slug: string): Promise<SlotBindings> => {
    const urlOf = async (kind: "personal" | "draft" | "working"): Promise<string | null> => (await slotDoc(slug, kind, { mint: false }))?.url ?? null;
    const personalUrl = await urlOf("personal"), draftUrl = await urlOf("draft"), workingUrl = await urlOf("working");
    const byRealm = !args.deviceScoped?.(slug) && !isPlaceWiki(slug) && !!args.personaGroupId && !!args.workingLayer && await seated();
    const writeSlot = byRealm ? await seatedWriteSlot(slug) : "working";
    return { personalUrl, draftUrl, workingUrl, ...(writeSlot === "personal" ? { writeSlot } : {}) };
  };

  return {
    bindings: async (fingerprint: string, recipeTrace: RecipeTrace, slug: string, opts?: { readonly mint: boolean }): Promise<never> => (async () => {
      // THE HERM STANDS ON ITS PLACE ALONE, all three layers, whoever wears: the answer waits on no seat and moves with none.
      if (isHermWiki(slug)) {
        const urlOf = async (kind: FloorSlotKind): Promise<string | null> => (await floorSlot(slug, kind, opts?.mint ?? true))?.url ?? null;
        return { personalUrl: await urlOf("personal"), draftUrl: await urlOf("draft"), workingUrl: await urlOf("working") };
      }
      await args.seatSettled?.();
      mounted.set(slug, { fingerprint, recipeTrace });
      if (opts?.mint === false) return standingBindings(slug);
      if (args.deviceScoped?.(slug)) {
        const personal = (await deviceSlot("personal", true))!;
        const draft = (await deviceSlot("draft", true))!;
        const working = (await deviceSlot("working", true))!;
        return { personalUrl: personal.url, draftUrl: draft.url, workingUrl: working.url };
      }
      const personal = await personalDoc(slug, fingerprint, recipeTrace);
      const draft    = await draftDoc(slug, fingerprint, recipeTrace);
      // A PLACE WIKI'S WORKING LAYER STANDS AT THE PLACE, under every face and under none: and its saves
      // land there (no `personal` write slot), as the daemon wiki's land in its device slot.
      if (isPlaceWiki(slug)) return { personalUrl: personal.url, draftUrl: draft.url, workingUrl: (await placeWorking(slug, true))?.url ?? null };
      // THE FACELESS FLOOR: a working layer belongs to a face, so none stands here. Where the floor's rest key stands, the
      // veil floor stands the wiki's working layer in its own floor document (`floorWorking`); where it does not (a locked
      // floor, a herm that derives none), the wiki boots on its canon, draft and personal alone with no default writable.
      if (!args.personaGroupId || !args.workingLayer || !(await seated())) return { personalUrl: personal.url, draftUrl: draft.url, workingUrl: (await floorWorking(slug, true))?.url ?? null };
      // A SEATED FACE: the working layer that seats it, or none where another face of the vessel stands the wiki. A face that
      // holds no writer's seat writes its `personal` layer, and the mount hears so (`writeSlot`).
      const working  = await workingDoc(slug, true);
      const personalWrites = (await seatedWriteSlot(slug)) === "personal";
      return { personalUrl: personal.url, draftUrl: draft.url, workingUrl: working?.url ?? null, ...(personalWrites ? { writeSlot: "personal" as const } : {}) };
    })() as Promise<never>,
    writeSlot: async (slug) => {
      if (isHermWiki(slug)) return floorRegistry.refusalFor(floorSlotTitle(slug, "working")) === null ? "working" : null;
      await args.seatSettled?.();
      if (args.deviceScoped?.(slug)) return "working";
      if (isPlaceWiki(slug)) return (await placeWorking(slug, false)) ? "working" : null;
      if (!args.personaGroupId || !args.workingLayer || !(await seated())) return floorStands() ? "working" : null;
      return seatedWriteSlot(slug);
    },
    slotDoc,
    draft: async (slug) => (await slotDoc(slug, "draft"))!,
    liftFloor: async (opts) => {
      if (!args.faceLayer || !args.personaGroupId || !(await seated())) return { moved: [], finished: [], skipped: [], skippedDocs: [], waiting: [] };   // no seat, nothing to lift into
      const repo = args.repo as unknown as Partial<LiftRepo>;
      if (typeof repo.find !== "function" || typeof repo.delete !== "function") throw new Error("slot-doc: the lift needs a repo that finds and deletes documents");
      return liftVesselOnlyIntoFace({
        repo: args.repo as unknown as LiftRepo, daemonStore: args.daemonStore, catalog: args.catalog,
        // THE FACE'S OWN LAYERS take the floor's words at their computed addresses, stood on ask. A face with no private name answers null, and the floor keeps its words.
        faceLayer: async (slug, kind) => { try { return (await faceLayerDoc(slug, kind, true))!.url; } catch (error) { if (error instanceof WorkingLayerRefusal && (error.reason === "face-name-absent" || error.reason === "hive-unreached")) return null; throw error; } },
        slugOfCanon: async (wikiDocId) => { for (const [slug, known] of mounted) if (known.recipeTrace.wikiDocId === wikiDocId) return slug; return slugOfCatalogCanon(wikiDocId); },
        mintedByHex: args.mintedByHex(), vesselDid: String(await args.vesselDid()), personaGroupId: args.personaGroupId,
        ...(args.stand ? { stand: args.stand } : {}), ...(opts?.landed ? { landed: opts.landed } : {}),
        ...(args.floorMinter ? { floor: args.floorMinter() } : {}),
        // THE WORKING FLOOR lifts into the face's working layer, stood on ask (`workingDoc` with mint).
        ...(args.floor && args.workingLayer ? { working: { floor: args.floor, workingLayer: async (slug: string) => {
          return (await workingDoc(slug, true))!.url;
        }, keeps: isPlaceWiki } } : {}),
        // THE FLOOR'S DRAFT AND PERSONAL LAYER lift into the face's own layer of that kind, stood on ask.
        ...(args.floor ? { faceLayers: { floor: args.floor, keeps: isHermWiki, faceSlot: async (slug: string, kind: "draft" | "personal") => (await faceLayerDoc(slug, kind, true))!.url } } : {}),
        // THE DAEMON WIKI'S FLOOR MEMORY lifts into the face's own device slot of each kind (face-private).
        ...(args.floor ? { daemon: { floor: args.floor, faceSlot: async (kind: "working" | "personal" | "draft") => (await deviceSlot(kind, true))!.url } } : {}),
        // THE CANON OF A WIKI THE VEIL MINTED stays where it stands; the vessel files it under the face on this word.
        ...(args.floor ? { canon: { floor: args.floor, lifted: (slug: string, documentId: string) => { args.announceLifted?.(slug, documentId); } } } : {}),
        traceOf: (slug) => traceOf(slug).catch(() => null),
      });
    },
  };
}
