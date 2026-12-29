/**
 * action-handler — Residency Model ACTION verb handler family.
 *
 * Dispatches the ACTION verbs (ADD / COPY / MOVE / CLEAR / DROP / LOAD / INGEST / CREATE)
 * against a CompositeStore, wrapped in `withEffectRecord` so every bag
 * mutation lands together with its archival audit tiddler. The verb-tiddler
 * dispatch pipeline routes operator-submitted verb-tiddlers through a
 * VerbTable; this module fills the table with the residency-action handlers.
 *
 * Per-verb mechanics:
 *
 *   ADD     read fromBag's record for title; write into toBag preserving change-id;
 *           fromBag retains its copy.
 *   COPY    read fromBag's record; overwrite toBag's version preserving change-id.
 *   MOVE    ADD into toBag + tombstone the title in fromBag (transfer pair audited
 *           by withEffectRecord via the paired accession+deaccession effects).
 *   CLEAR   enumerate live titles in bag, tombstone each. Effect-log entries
 *           themselves stay intact (the bag's history must persist).
 *   DROP    tombstone every live title in bag (same enumeration as CLEAR) + the
 *           bag-level disposition record marks the bag removed. True bag-removal
 *           from the recipe is a separate operator gesture (recipe edit).
 *   LOAD    land operator-supplied carriers into toBag. The island never fetches:
 *           the operator gesture sends the content with the verb, each carrier
 *           decomposes through `opts.tw5` by its TW5 filetype, and a verb that
 *           carries no carriers refuses loudly.
 *   INGEST  disk -> records through the ingest gate, replace-by-group apply.
 *   CREATE  mint a bag's doc, register its cap, then designate it in the plane registry.
 *
 * Cap-verify discipline:
 *   - a writer's seat on the destination bag for every verb
 *   - MOVE also asks a writer's seat on the source bag (it removes records there)
 *
 * Meme:    lar:///ha.ka.ba/lararium/api/residency-model
 */

import { callsWhole } from "./meme-ast/ahu-scan.js";
import { forkMarks } from "@lararium/mesh/canon-under-edit";
import { faceWho } from "@lararium/mesh/face-who";
import { refuseTw5DocsReserved, refuseTw5DocsWrite } from "@lararium/mesh/tw5-docs-name";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerRecord, LarTiddlerStore, ChangeOrigin } from "@lararium/mesh/tiddler-store";
import type { FloorBag } from "@lararium/mesh/floor-bag";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { Repo } from "@lararium/mesh/automerge";
import type {
  ResidencyAction,
  AddAction,
  CopyAction,
  MoveAction,
  ClearAction,
  DropAction,
  LoadAction,
  IngestAction,
  CreateAction,
  IngestCarrier,
} from "@lararium/mesh/residency-actions";
import type { WikiSlotKind } from "@lararium/mesh/wiki-recipe";
import { isHouseCanonBag, holdsKahuReach, houseCanonIsHousehold, requireKahuReach } from "@lararium/mesh/kahu-canon-reach";
import { plainRecordOrNull, ownEntry } from "@lararium/mesh/stored-value";
import { STAMP_FIELDS, withoutStamps, compareValue } from "@lararium/mesh/field-form";
import { resolveHouseCanon } from "@lararium/mesh/house-canon-doc";
import {
  renderedFromOf,
  renderedRungOf,
  renderedRungWarning,
  RENDERED_ALERT_KIND,
  type RenderedRung,
} from "@lararium/mesh/rendered-derives";
import type { KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { ACTION_VERBS, type ActionVerb, parseResidencyAction, writesBag } from "@lararium/mesh/residency-actions";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import {
  withEffectRecord,
  isEffectRecordUri,
  effectRecordUri,
  RETIRED_EVENT_ID,
  isRetirementMarker,
  storeIsRetired,
} from "@lararium/mesh/effect-record";
import { sha256HexBytesSync, carrierHash } from "@lararium/mesh/crypto";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { clashDraftTitle } from "@lararium/mesh/draft-title";
import { carrierHashOf } from "@lararium/mesh/carrier-form";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { catalogEntryFor, nameInCatalog } from "@lararium/mesh/catalog-entry";
import { landRecords, movedFields, storedRecord } from "@lararium/mesh/stored-record";
import { CATALOG_DOC_URI, FLOOR_DOC_URI, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import {
  ORIGINAL_TIDDLER_PATHS,
  parseProvenance,
  serializeProvenance,
  recordPack,
  membersOfPack,
  ORIGINAL_TIDDLER_HASHES,
  parseHashes,
  serializeHashes,
  recordPackHashes,
  hashOfMember,
} from "@lararium/mesh/pack-provenance";
import { skinnyHandleTiddler, isOversizedBody, ridesAsPointer } from "@lararium/mesh/content-handle";
import { crossingDirection } from "@lararium/mesh/crossing-direction";
import { type CapTier } from "@lararium/mesh/cap-tier";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import {
  workingLayerOfCanon,
  canonOfWorkingLayer,
  isWorkingLayerBag,
  overrideBaseOf,
  basesEqual,
  beganFrom,
  OVERRIDE_BASE_META,
} from "@lararium/mesh/override-base";
import { FLOOR_BASE_META, floorBaseOf, floorDraftOf, floorMerge, type FloorMerge } from "@lararium/mesh/floor-overlay";
import { floorCidsAt } from "@lararium/mesh/floor-manifest";
import { yieldToHost } from "@lararium/mesh/host-task";
import type { HostTaskYield } from "@lararium/mesh/host-task";
import { pointerOrWords } from "./pointer-or-words.js";
import type { VerbContext, VerbReactor, VerbTable } from "./verb-dispatcher.js";
import type { TW5Instance } from "./types/tiddlywiki.js";
import { retiredCanonEntry, standNextCanon, type CanonHome } from "./canon-home.js";
import { findOrThrow, makeCatalogAccessor } from "./catalog-accessor.js";
import { fencedFaults, quoteblockFloor, tearIn } from "./deserializer.js";
import type { TiddlerFields } from "./deserializer.js";
import { frameAlt, maskedExec } from "@lararium/memetic-frame";
import { CARRIER_TYPE, isCarrierType } from "@lararium/mesh/carrier-type";
import { SESSION_FORM_TITLE_CODE, assertStorableTitle, storableTitleFault } from "@lararium/mesh/lar-uris";
import { makeTw5FileInfo, respellCalls } from "./tw5-file-info.js";
import { conflictWhy, decideIngest } from "./ingest-gate.js";
import { familyViewOf, framedRootOf, placeMeme, saysTheSame } from "./place-meme.js";
import { componentsBeneath, consequence, looseUnder, rootAddressOf, type FamilyView } from "@lararium/mesh/family";
import { snapshotUnderOverrides, fresherAfterChange, type FresherCanon } from "./override-bases.js";
import type { MemeSink } from "./place-meme.js";
import { familyAt } from "./family-at.js";
import { restsBeneath } from "./meme-sinks.js";
import { caughtByMoves, forwarderText, says, withCaught, type Caught, type Move, type RelinkingWiki } from "./relink-caught.js";
import { retitled } from "./ingest-gate.js";
import { wikiHandsLeave, wikiHoldsHand, wikiLandsWaves } from "./island-recipe.js";
import { staysHome } from "./stay-home.js";
import { heldWave, landsByStore, landsInLayer, layerEntersWiki, type HeldWave, type LayerChange } from "./layer-landing.js";
import type { IngestOps } from "./ingest-gate.js";
import { pairRenames } from "./delete-gate.js";


/**
 * The render-leg digest the three-way gate keys on — a native record's canonical
 * carrier text hashed and ALGORITHM-TAGGED (`sha256:hex`), so it sits in the SAME
 * digest-space as `carrierHash` (the disk `diskHash` + the projector's synced-tree
 * `obsHash`). The gate's candidate-render leg (`hash`) and its current-render leg
 * (`currentRenderHash`) both ride this producer, so the intra-gate `candidateHash
 * === currentRenderHash` stays tag-consistent, and the gate's echo checks against the
 * STORED `syncedHash` compare through `digestsEqual`.
 */
const renderHash = (text: string): string => carrierHash(text);

// ── Options + registration ─────────────────────────────────────────────────

/**
 * Native-filetype deserialization, injected from the island's live `$tw`. LOAD
 * routes a non-memetic carrier through TW5's OWN deserializer registry by
 * content-type — so an engine bump or a hand-rolled deserializer just works, no
 * hardcoded filetype list. Absent → LOAD treats every carrier as memetic
 * (for hosts without a booted $tw, e.g. unit fakes).
 */
export interface Tw5Deserializer {
  /**
   * What the wiki's own engine rewrites as these titles move, caught and never landed (`relink-caught`). `heard` resolves once the
   * wave's layer has told the wiki its changes; the wiki lands them, and each page a hand still holds leaves first. `waiting` names
   * the pages whose hand could not leave.
   */
  relinks(moves: readonly Move[], heard: () => Promise<void>): Promise<{ readonly caught: ReadonlyMap<string, Caught>; readonly waiting: ReadonlySet<string> }>;
  /** Run TW5's registered deserializer over `text`. `typeOrExt` may be a content-type
   *  ("application/json") OR a file extension (".tid") — TW5 resolves an extension
   *  through its own fileExtensionInfo → contentTypeInfo chain, falling back to
   *  text/plain. Passing the raw extension defers wholly to TW5's registry. */
  deserialize(typeOrExt: string, text: string, baseFields: Record<string, unknown>): Array<Record<string, unknown>>;
  /** Parse a raw `.meta` sidecar into a fields object using TW5's OWN field
   *  parser — the reciprocal of the projection sidecar. The parsed fields seed
   *  the deserialize so a content carrier keeps its type/tags/custom fields
   *  across a body-only edit. */
  parseFields(metaText: string): Record<string, unknown>;
  /** A config tiddler's text as this wiki reads it (an operator's override, else the plugin's shadow); undefined where
   *  none stands. The projection filters read through it. */
  configText?(title: string): string | undefined;
  /** Render a native record to its carrier BODY + `.meta` sidecar (the file-info
   *  the projector + the ingest echo gate share). The INGEST gate reads this join as
   *  the native congruence's `render` — its tagged digest equals `carrierHash(body, meta)` — so
   *  a native filetype runs the SAME `decideIngest` three-way gate a memetic carrier does
   *  (echo · canonical-equivalent · conflict · ingest), never a silent last-write-wins
   *  overwrite. Native declares ∅ structure and never grades error, so the gate's
   *  ahu-fidelity + refuse legs ride dormant for it — one shape, two families. The `.meta`
   *  folds into the hash, so a FIELD-only edit surfaces too. */
  renderCarrier(uri: string, fields: Record<string, unknown>): { body: string; metaBody?: string };
  /** Re-serialize a set of member records back into ONE multi-tiddler file (the
   *  REPACK reciprocal of a bundle deserialize), via TW5's own field serializer.
   *  `.json` emits the tiddler-array form (byte-shaped like TW5's getTiddlersAsJson);
   *  an unsupported filetype throws. The members ride byte-clean (no injected fields). */
  serializeBundle(records: ReadonlyArray<Record<string, unknown>>, ext: string): string;
  /** Resolve a file extension (".png") to its TW5-NATIVE media-type via `$tw`'s own
   *  `fileExtensionInfo` registry — the same chain `deserialize` defers to. A skinny handle
   *  stamps the result in its `type` field so its body renders native (the operator
   *  correction: TW5's `type`, never a `_lar_type` shadow). Undefined for an unknown extension. */
  contentTypeFromExt(ext: string): string | undefined;
  /** A file's record as it lands: words typed into a pointer's file stand as words, and no field names other bytes (`pointer-or-words`). */
  ownWords?(fields: Record<string, unknown>): Record<string, unknown>;
  /** THE MEMETIC CONGRUENCE AS THE ENGINE CARRIES IT: the three-way gate's ops from the VM's own place-meme library,
   *  so INGEST's gate reads a carrier where LOAD does — the VM's deserializer lays the floor and splits the records,
   *  and the wiki's grammar grades the parse. A host copy of the ops would read the host's deserializer and a grammar
   *  cache that holds no wiki. */
  memeticOps(): IngestOps<TiddlerFields>;
  /** Whether a write of `store`, this wiki's layer `bag`, enters the wiki on its way (`layerEntersWiki`). */
  enters(composite: CompositeStore, bag: string, store: LarTiddlerStore): boolean;
  /** Land one change in a layer of this engine's wiki, and answer how many of its titles lie beneath a page above (`landsInLayer`). */
  lands(composite: CompositeStore, change: LayerChange): Promise<number>;
}

/** How many times a disk rename lets waiting hands leave before it reads the wiki as it stands. */
const RELINK_SETTLE_ROUNDS = 4;

/** The library tiddler that carries the placement, and with it the gate's memetic ops, inside the engine. */
const PLACE_MEME_MODULE = "lar:///ha.ka.ba/lararium/tw5/modules/place-meme";

/**
 * The standard `Tw5Deserializer`, closing over an island's live engine. Both the
 * wiki island and the daemon island wire LOAD's native-filetype path through this —
 * one source of truth, deferring wholly to TW5's own deserializer registry. The
 * `$tw` is read lazily (at action time, post-boot).
 */
export function makeTw5Deserializer(engine: { readonly $tw: TW5Instance }): Tw5Deserializer {
  return {
    deserialize: (typeOrExt, text, fields) =>
      ((engine.$tw.wiki.deserializeTiddlers(typeOrExt, text, fields) ?? []) as Array<Record<string, unknown>>)
        .map((record) => respellCalls(callsWhole, String(record["title"] ?? ""), record)),
    configText: (title) => engine.$tw.wiki.getTiddlerText(title) || undefined,
    // A pointer's own file holds headers and an empty body, which says nothing was typed.
    ownWords: (fields) => typeof fields["text"] === "string" && fields["text"].trim() !== "" ? pointerOrWords(fields as Record<string, string>) : fields,
    parseFields: (metaText) => {
      const utils = engine.$tw.utils as { parseFields?: (t: string, f?: Record<string, unknown>) => Record<string, unknown> };
      return typeof utils.parseFields === "function" ? (utils.parseFields(metaText) ?? {}) : {};
    },
    renderCarrier: (uri, fields) => {
      const info = makeTw5FileInfo(engine.$tw, uri, fields);
      return { body: info.body, ...(info.hasMetaFile && info.metaBody !== undefined ? { metaBody: info.metaBody } : {}) };
    },
    serializeBundle: (records, ext) => {
      const $tw = engine.$tw as unknown as { Tiddler: new (f: Record<string, unknown>) => { getFieldStrings(o?: { exclude?: string[] }): Record<string, string> }; config: { preferences?: { jsonSpaces?: number } } };
      // Every member as its properly-formatted field STRINGS (tags in TW5's
      // `[[a]] [[b]]` form, dates as strings), every field a member carries —
      // the members re-emit byte-clean for an upstream PR diff.
      const strung = records.map((f) => new $tw.Tiddler(f).getFieldStrings());
      if (ext === ".json") {
        // application/json — the tiddler-array form (byte-shaped like getTiddlersAsJson).
        return JSON.stringify(strung, null, $tw.config.preferences?.jsonSpaces ?? 4);
      }
      if (ext === ".multids") {
        // application/x-tiddlers — a shared-fields block, a blank line, then
        // `title: text` lines (boot.js:1706). Faithful ONLY when every member's
        // non-title/text fields are SHARED (same value across all) and its text is
        // single-line; a member that breaks that can't ride .multids and surfaces
        // loudly (never a silent lossy write — repack it as .json).
        const fieldNames = new Set<string>();
        for (const t of strung) for (const k of Object.keys(t)) if (k !== "title" && k !== "text") fieldNames.add(k);
        const shared: Record<string, string> = {};
        for (const name of fieldNames) {
          const vals = strung.map((t) => t[name]);
          if (vals.every((v) => v !== undefined && v === vals[0])) {
            if (vals[0]!.includes("\n")) throw new Error(`REPACK .multids: shared field "${name}" has a multi-line value — .multids holds single-line values only; repack as .json`);
            shared[name] = vals[0]!;
          }
        }
        for (const t of strung) {
          for (const k of Object.keys(t)) {
            if (k === "title" || k === "text") continue;
            if (!(k in shared)) throw new Error(`REPACK .multids: member "${t["title"]}" carries a per-member field "${k}" that .multids cannot hold — repack as .json`);
          }
          if ((t["text"] ?? "").includes("\n")) throw new Error(`REPACK .multids: member "${t["title"]}" has multi-line text — .multids holds single-line values only; repack as .json`);
        }
        const sharedBlock = Object.keys(shared).sort().map((k) => `${k}: ${shared[k]}`).join("\n");
        const memberLines = strung.map((t) => `${t["title"]}: ${t["text"] ?? ""}`).join("\n");
        return `${sharedBlock}\n\n${memberLines}`;
      }
      throw new Error(`REPACK: no serializer for "${ext}" — native bundle types are .json and .multids`);
    },
    contentTypeFromExt: (ext) => {
      if (!ext) return undefined;
      const cfg = engine.$tw.config as unknown as { fileExtensionInfo?: Record<string, { type?: string }> };
      const info = cfg.fileExtensionInfo?.[ext.charAt(0) === "." ? ext : "." + ext];
      return info?.type;
    },
    relinks: async (moves, heard) => {
      for (let round = 0; ; round++) {
        // RELINK FINDS ITS PAGES BY AN INDEX OF WHAT THE WIKI HOLDS, so the wiki takes in the whole wave before it answers.
        await heard();
        await wikiLandsWaves(engine);
        const caught = caughtByMoves(engine.$tw.wiki as unknown as RelinkingWiki, moves);
        const waiting = [...new Set([...caught.keys(), ...moves.flatMap((move) => move.family)])].filter((title) => wikiHoldsHand(engine, title));
        if (waiting.length === 0 || round >= RELINK_SETTLE_ROUNDS) return { caught, waiting: new Set(waiting) };
        // A hand whose save refuses stays waiting, and the next rounds read it so.
        await wikiHandsLeave(engine, waiting).catch(() => undefined);
      }
    },
    memeticOps: () => (engine.$tw.modules.execute(PLACE_MEME_MODULE) as { memeticIngestOps: IngestOps<TiddlerFields> }).memeticIngestOps,
    enters: (composite, bag, store) => layerEntersWiki(engine, composite, bag, store),
    lands: (composite, change) => landsInLayer(engine, composite, change),
  };
}

/**
 * How many records a LOAD slice gathers before it closes at the next carrier boundary. A slice lands as
 * ONE store change and LOAD hands the thread back to the host between slices. A count, never a duration:
 * it bounds how long a vessel message or an operator's invocation waits behind a bulk LOAD to one slice
 * of landings, whatever one landing costs.
 */
export const LOAD_YIELD_QUANTUM = 25;

/**
 * THE FACE-NAMED WAVE'S TARGET (the lit set). The island resolves the named face's own document for `bag` (its daemon working
 * slot by its address secret, its daemon canon by the control document), and reads which face the vessel's device table
 * names as that document's OWNER within the lit set. `face: null` asks after the daemon mount's own target. A target that
 * resolves to no document answers `null`.
 */
export type FaceTargetResolver = (face: number | null, bag: string) => Promise<{ readonly store: LarTiddlerStore; readonly owner: number | null; readonly worn: number | null } | null>;

/** Is `bag` a face-owned layer a face-named wave may target: the daemon wiki's layers or a face's daemon canon? */
export function isFaceOwnedLayer(bag: string): boolean {
  return /^lar:\/\/\/ha\.ka\.ba\/wikis\/daemon\/(working|draft|personal)$/.test(bag) || /^lar:\/\/\/ha\.ka\.ba\/bags\/daemon-[^/]+$/.test(bag);
}

export interface ActionHandlerOptions {
  readonly composite: CompositeStore;
  /**
   * A HOUSE CANON BAG'S FLOOR BAG as this island mounted it (`IslandContext.floorCanon`): an INGEST into a canon bag's live
   * overlay reads each carrier's family through the overlay to the floor beneath (the-floor), so a live edit of one slot meets
   * the whole carrier its mirror rendered. Absent: the bag's own records alone.
   */
  readonly floorCanon?: (bag: string) => FloorBag | null;
  /**
   * THE LIT SET'S FACE RESOLVER (the face-named INGEST). Absent: no face-named wave lands (it refuses `face-unresolved`,
   * never falling back to the daemon mount), and an unnamed wave runs as before.
   */
  readonly faceTarget?: FaceTargetResolver;
  /** Concrete mirror grants from the vessel manifest. An empty list closes disk INGEST. */
  readonly diskMirrors?: readonly { readonly bagId: string; readonly mirrorRoot: string; readonly scope: string; readonly mirrorClass?: "recovery" }[];
  /** The host-task yield a LOAD takes between landing slices; `yieldToHost` when absent. */
  readonly yieldHostTask?: HostTaskYield;
  /**
   * The island's engine, as its deserializer registry: every carrier LOAD and INGEST read parses here, the memetic one
   * through the VM module keyed `text/memetic-wikitext+tiddlywiki` and a native one by its extension (`parseCarrier`).
   * A reactor stands only beside an engine.
   */
  readonly tw5: Tw5Deserializer;
  /**
   * Registry reach for **access-based** writes (the edit/action split,
   * `wiki-layer-ontology#write-law`): a residency action whose
   * target/source bag is not a mounted layer resolves it by ACCESS across both
   * oracle planes — mounted ephemerally for the action, released after. The
   * daemon holds no standing system-bag mount: deep-bag writes stay
   * explicit, audited, access-scoped events, never a floor re-seated. Absent =
   * composite-only (the wiki island, which holds its own write layer).
   */
  readonly reach?: {
    repo: Repo; catalogUrl: string | null; floorUrl: string | null;
    /** The lit face's own catalog, laid over `catalogUrl` (sealed-store#/owed, U1); a register act lands its entry on the
     *  half its class names. Absent: the floor alone. */
    faceCatalogUrl?: string | null;
    /** A registered wiki's INSTANCE slot doc (draft · working · personal) by THE ONE slot-doc
     *  resolver — the door a promotion MOVE out of `wikis/<slug>/working` rides. Absent = the
     *  registry planes alone. */
    slotDocUrl?: (slug: string, kind: WikiSlotKind, opts: { mint: boolean }) => Promise<string | null>;
    /** A house canon bag's LIVE document, which rests in the Kahu realm (no registry plane names it). Reading it asks
     *  nothing; every write already cleared `requireKahuReach` before access resolves. */
    systemCanonUrl?: (bag: string) => Promise<string | null>;
    /** The worn face's road to its canon documents: a bag CREATE stands on the catalog plane begins there, at a computed
     *  address. Absent, the repo begins it at random. */
    canonHome?: CanonHome;
  };
  /**
   * Resolve a bag URL to its cap-tier — the declared manifest tier already met against the
   * structural floor (`bagManifestFromMeta` parses `cap-tier`; `resolveTier` does the meet) — or
   * null where the bag declares nothing. Fail-closed at the gate: an absent reader and a null
   * answer both read VEIL, and veil meets veil as LATERAL, so an unthreaded vessel prices every
   * transfer at read on the source. The crossing gate is the only consumer.
   */
  readonly bagTier?: (bagUrl: string) => CapTier | null;
  /**
   * Resolve a carrier body by content-address (hex sha256) from the corpus CAS —
   * the fs-less worker's shore onto the process-shared byte plane. A verb NEVER
   * inlines a body: LOAD/INGEST carriers ride a `textCid`, and the handler resolves
   * it HERE, re-verifying `cid == hash(bytes)` (content-addressed trust, not host
   * trust — sovereignty-safe). Exposed from the kernel's `resolveByCid` host callback
   * via IslandContext. Absent (a no-CAS island / tests) → only inline-`text` carriers
   * land; a `textCid` carrier faults loud.
   */
  readonly resolveByCid?: (cid: string) => Promise<Uint8Array | null>;
  /**
   * The vessel's source of the facts the Kahu predicate reads (`kahuCabalCanonAccess`). Every verb that lands a
   * byte in a house canon bag asks it BEFORE any other check, a MOVE out of canon included (it tombstones the
   * source). Absent → a stranger: a system bag refuses (fail closed). A copy OUT of canon asks nothing.
   */
  readonly kahuReach?: KahuReachSource;
  /**
   * True where the keyholder island's verify-then-delegate gate has ALREADY asked the Kahu predicate for every system
   * bag this verb names (`wiki-act` into a wiki island: `routedInnerBags`). The wiki island holds no board and no
   * sentinel, so it trusts that gate and asks nothing; any other composition leaves this unset and asks itself.
   */
  readonly kahuReachClearedAtGate?: boolean;
  /**
   * The island's alert rail: an INGEST render carrier that warns (`hand-edit`, `awaits-source`, rendered-derives.ts)
   * raises one alert per (rung, render title) here, and a later wave that reads the render settled clears it. Absent: the
   * warning rides the wave's entry alone. A rail that faults never fails the wave.
   */
  readonly alert?: (alert: IngestAlert) => void | Promise<void>;
}

/**
 * One alert an INGEST wave raises or clears: `kind` names the rung (`RENDERED_ALERT_KIND`), `key` (hex) the render title
 * under it, so a re-run lands on the same alert. The rail stands it at `$:/temp/lares/alert/<kind>/<key>`, tagged
 * `$:/tags/Alert`, with its `alert-kind` field.
 */
export interface IngestAlert {
  readonly kind:    string;
  readonly key:     string;
  readonly message: string;
  readonly clear?:  true;
}

export class DiskWavePlacementRefusal extends Error {
  override readonly name = "DiskWavePlacementRefusal";
  readonly code = "disk-wave-placement";
  constructor(readonly source: string, readonly toBag: string, reason: string) {
    super(`disk-wave-placement: ${reason} (source ${JSON.stringify(source)}, destination ${JSON.stringify(toBag)})`);
  }
}

function normalizedAbsolutePath(path: string): string | null {
  if (!path || path.includes("\0")) return null;
  const slashed = path.replaceAll("\\", "/");
  const drive = /^[A-Za-z]:\//.exec(slashed)?.[0] ?? "";
  if (!slashed.startsWith("/") && !drive) return null;
  const body = drive ? slashed.slice(drive.length) : slashed.slice(1);
  const parts: string[] = [];
  for (const part of body.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") { if (!parts.length) return null; parts.pop(); }
    else parts.push(part);
  }
  return `${drive || "/"}${parts.join("/")}`.replace(/\/$/, drive ? "/" : "") || "/";
}

/**
 * A disk wave lands only from under its bag's granted mirror. A LAYER THIS FACE ONLY READS takes no mirror, and the refusal says so by the
 * seat (`cap-denied`): the folder belongs to a face that writes there, whose own wear pours it.
 */
function assertDiskWavePlacement(action: IngestAction, { diskMirrors: mirrors, composite }: Pick<ActionHandlerOptions, "diskMirrors" | "composite">): void {
  if (mirrors === undefined) return; // non-vessel unit callers carry no filesystem capability
  const source = normalizedAbsolutePath(action.sourceUri);
  const candidates = mirrors.filter((m) => m.bagId === action.toBag);
  if (candidates.length === 0 && composite.hasBag(action.toBag) && composite.writableStoreForBag(action.toBag) === null) {
    throw new VerbRefusal("cap-denied", `cap-denied: this face reads ${action.toBag} and writes nothing there; a face that writes in that wiki pours its folder`);
  }
  if (source === null || candidates.length === 0) {
    throw new DiskWavePlacementRefusal(action.sourceUri, action.toBag, "the vessel grants no writable mirror for this source and destination");
  }
  const allowed = candidates.some((m) => {
    const root = normalizedAbsolutePath(m.mirrorRoot);
    return root !== null && (source === root || source.startsWith(root.endsWith("/") ? root : `${root}/`));
  });
  if (!allowed) throw new DiskWavePlacementRefusal(action.sourceUri, action.toBag, "the selected source does not rest under this bag's granted mirror");
}

/**
 * Read/write access to a bag's OWN store, resolved per action — never a mount.
 *
 * The reach path (the `daemon` wiki VM) reaches a deep bag's doc by ACCESS across
 * the two registry planes (system → `oracle`, user → `catalog`) and writes-then-
 * syncs; it mounts nothing into a composite (access≠load; `wiki-layer-ontology#write-law`,
 * `residency-model` sovereign-worker MUST). The no-reach wiki island resolves its
 * OWN recipe-mounted layers: a source bag MAY be a read-only library layer (read),
 * a target MUST be a writable layer (write). Authority rides the cap-gate upstream.
 */
export interface BagAccess {
  read(bag: string): Promise<LarTiddlerStore | null>;
  write(bag: string): Promise<LarTiddlerStore | null>;
  /** Why each registry plane answered no store for `bag`, in plane order; empty when no plane threw. */
  causesOf(bag: string): readonly string[];
}

export function makeBagAccess(opts: ActionHandlerOptions): BagAccess {
  if (opts.reach) {
    const reach = opts.reach;
    const planes = ([["catalog", reach.catalogUrl], ["floor", reach.floorUrl]] as const)
      .filter((p): p is readonly ["catalog" | "floor", string] => !!p[1])
      .map(([name, u]) => ({ name, accessor: makeCatalogAccessor(reach.repo, u, name === "catalog" ? reach.faceCatalogUrl : null) }));
    const cache = new Map<string, LarTiddlerStore | null>();
    // A plane that throws (a document that never arrived, or one reported unavailable) keeps its reason
    // beside the bag, so a refusal names it instead of reading as an unregistered bag.
    const causes = new Map<string, string[]>();
    // Reach a bag's store: prefer one the daemon already mounts writable (its own
    // daemon bag — no find latency), else resolve the bag's doc by access across
    // the two planes. Cached per action (find() is bounded-async). Read and write
    // share the store: the doc carries no read-only flag — the cap-gate is the authority.
    const resolve = async (bag: string): Promise<LarTiddlerStore | null> => {
      const hit = cache.get(bag);
      if (hit !== undefined) return hit;
      let store: LarTiddlerStore | null = opts.composite.writableStoreForBag(bag);
      // HOUSE CANON'S ONE DOCUMENT: its live document rests in the Kahu realm, named by the realm's bag entry. Where the vessel
      // names one, THAT document answers ahead of every registry plane (the document the keel mounts, the mirror projects, the
      // retire and the floor cut read), so a registry entry that names another document for the bag never takes a canon write.
      // A realm document that fails to arrive refuses by name; it never falls to an entry.
      // The one order (`resolveHouseCanon`): the registry planes are walked only where the realm names none.
      if (!store) {
        const realm = reach.systemCanonUrl;
        const answer = await resolveHouseCanon<LarTiddlerStore>(bag, {
          realm: realm ? (b) => realm(b).catch(() => null) : undefined,
          entry: async () => {
            const held: string[] = [];
            for (const { name, accessor } of planes) {
              try {
                const found = await accessor.storeOf(bag);
                if (found) return found;
              } catch (err) {
                held.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
              }
            }
            if (held.length > 0) causes.set(bag, held);
            return null;
          },
        });
        if (answer && "realm" in answer) {
          const handle = await findOrThrow(reach.repo, answer.realm, bag).catch((err: unknown) => {
            causes.set(bag, [...(causes.get(bag) ?? []), `realm: ${err instanceof Error ? err.message : String(err)}`]);
            return null;
          });
          store = handle ? new AutomergeDocStore(handle, bag) : null;
        } else if (answer) {
          store = answer.entry;
        }
      }
      // A wiki's instance slot (`wikis/<slug>/<kind>`) — the doc THE ONE resolver names, the same
      // doc its island mounts; reached by access, never mounted here.
      if (!store && reach.slotDocUrl) {
        const m = /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\/(draft|working|personal)$/.exec(bag);
        if (m) {
          const reason = (err: unknown): null => {
            causes.set(bag, [...(causes.get(bag) ?? []), `slot: ${err instanceof Error ? err.message : String(err)}`]);
            return null;
          };
          const url = await reach.slotDocUrl(m[1]!, m[2] as WikiSlotKind, { mint: false }).catch(reason);
          const handle = url ? await findOrThrow(reach.repo, url, bag).catch(reason) : null;
          store = handle ? new AutomergeDocStore(handle, bag) : null;
        }
      }
      cache.set(bag, store);
      return store;
    };
    return { read: resolve, write: resolve, causesOf: (bag) => causes.get(bag) ?? [] };
  }
  // No reach: the wiki island operates on its own mounted layers only.
  return {
    read:  async (bag) => opts.composite.storeForBag(bag),
    write: async (bag) => opts.composite.writableStoreForBag(bag),
    causesOf: () => [],
  };
}

/** What a dry-run captured — the records a verb WOULD land / tombstone / remove,
 *  per bag. The store is never touched; this is the projected effect. */
export interface CapturedEffect {
  readonly puts: ReadonlyArray<{ readonly bag: string; readonly title: string }>;
  readonly tombstones: ReadonlyArray<{ readonly bag: string; readonly title: string }>;
  readonly removes: ReadonlyArray<{ readonly bag: string; readonly title: string }>;
}

/**
 * A read-through, write-capture `BagAccess` for `dry-run=true` / preview. Reads
 * delegate to the real store (so an executor sees real source/dest state);
 * writes (`put`/`tombstone`/`remove`) RECORD the would-land effect and COMMIT
 * NOTHING. Because every residency write — content AND the effect-record ledger —
 * rides `access.write(bag).{put,tombstone,remove}`, passing this captures the
 * whole projected effect while the executor runs UNCHANGED. (CREATE's mint +
 * registry write live OUTSIDE access — its executor guards on `dryRun` itself.)
 */
function makeCapturingBagAccess(real: BagAccess): { access: BagAccess; captured: CapturedEffect } {
  const puts: Array<{ bag: string; title: string }> = [];
  const tombstones: Array<{ bag: string; title: string }> = [];
  const removes: Array<{ bag: string; title: string }> = [];
  const access: BagAccess = {
    read: (bag) => real.read(bag),
    write: async (bag) => {
      const realStore = await real.write(bag).catch(() => null);
      const capturing: LarTiddlerStore = {
        listVisible: (under) => (realStore ? realStore.listVisible(under) : Promise.resolve([])),
        get: (title) => (realStore ? realStore.get(title) : Promise.resolve(null)),
        put: async (record) => { puts.push({ bag, title: String(record.tiddler.title) }); },
        tombstone: async (title) => { tombstones.push({ bag, title }); },
        remove: async (title) => { removes.push({ bag, title }); },
        subscribe: () => () => {},
      };
      return capturing;
    },
    causesOf: (bag) => real.causesOf(bag),
  };
  return { access, captured: { puts, tombstones, removes } };
}

/** Shape a CapturedEffect into the dry-run result payload (the titles a verb WOULD land/tombstone/remove). */
function projectedEffect(c: CapturedEffect): Record<string, unknown> {
  return {
    wouldLand: c.puts.map((p) => p.title),
    wouldTombstone: c.tombstones.map((t) => t.title),
    ...(c.removes.length ? { wouldRemove: c.removes.map((r) => r.title) } : {}),
  };
}

/**
 * Register every ACTION verb (`ACTION_VERBS`), then the REPACK query verb, on a
 * VerbTable. Each island behavior or port handler that stands such a table calls this.
 */
export function registerActionReactors(table: VerbTable, opts: ActionHandlerOptions): void {
  for (const verb of ACTION_VERBS) {
    table.register(verb, makeActionReactorFor(verb, opts));
  }
  // REPACK — a QUERY verb (read + serialize, NO residency mutation, no
  // effect-record): collect a pack's members via the aside provenance
  // (`$:/config/OriginalTiddlerPaths`) and re-render the bundle file via TW5's own
  // serializer (the reciprocal of a multi-tiddler deserialize). Returns the bytes;
  // the gesture writes them to disk (for the operator's upstream PR). Read cap only.
  table.register("REPACK", async (args, ctx) => {
    // ROUTING FIELDS READ AS STRINGS OR REFUSE, never coerced (`routing-arg-malformed`).
    for (const name of ["bag", "pack-path"]) if (args[name] !== undefined && typeof args[name] !== "string") throw new VerbRefusal("routing-arg-malformed", `routing-arg-malformed: REPACK: \`${name}\` names a string`);
    const bag = (args["bag"] as string | undefined) ?? "";
    const packPath = (args["pack-path"] as string | undefined) ?? "";
    if (!bag || !packPath) throw new Error("REPACK: `bag` and `pack-path` required");
    refuseTw5DocsReserved(bag, "REPACK");
    const proof = await ctx.cap("read", bag);
    if (!proof.ok) throw new Error(`cap-denied: read on ${bag} required to REPACK (${proof.reason ?? "no reason"})`);
    return executeRepack(makeBagAccess(opts), bag, packPath, opts.tw5);
  });
}

/**
 * REPACK — collect a pack's members from the aside provenance and re-render the
 * multi-tiddler bundle. The members ride byte-clean (no injected fields); a
 * missing member (tombstoned since its record vanished) surfaces in `missing`,
 * never silently dropped.
 */
async function executeRepack(access: BagAccess, bag: string, packPath: string, tw5: Tw5Deserializer): Promise<Record<string, unknown>> {
  const provRec = await readFromBag(access, bag, ORIGINAL_TIDDLER_PATHS);
  const prov    = parseProvenance(typeof provRec?.tiddler["text"] === "string" ? (provRec.tiddler["text"] as string) : undefined);
  const members = membersOfPack(prov, packPath);
  if (members.length === 0) throw new Error(`REPACK: no pack membership recorded for "${packPath}" in ${bag}`);
  const records: Array<Record<string, unknown>> = [];
  const missing: string[] = [];
  for (const title of members) {
    const rec = await readFromBag(access, bag, title);
    if (rec) records.push(rec.tiddler as unknown as Record<string, unknown>);
    else missing.push(title);
  }
  const dot = packPath.lastIndexOf(".");
  const ext = dot >= 0 ? packPath.slice(dot) : "";
  const text = tw5.serializeBundle(records, ext);
  return { verb: "REPACK", path: packPath, text, count: records.length, ...(missing.length > 0 ? { missing } : {}) };
}

/** Per-ACTION-verb reactor factory. */
export function makeActionReactorFor(verb: ActionVerb, opts: ActionHandlerOptions): VerbReactor {
  return async (args, ctx) => {
    const parsed = residencyFromContext(verb, args, ctx.invocation);
    if (!parsed) throw new Error(`action-handler/${verb}: malformed args — required fields missing or wrong type`);
    // ONLY A PERSON'S GESTURE ADOPTS A FILE OVER RECORDS, ON THIS LEG TOO: a wave's `unattended` flag comes from its caller, so
    // a wave a seat asked rides unattended whatever it claims, and where the file holds no base over records that say something
    // else the gate answers `conflict` (`no-base`) rather than adopting it. The socket stamps the same on every INGEST a seat or
    // an unread peer sends (`stampUnattendedIngest`), so a wave routed into a wiki island, where no asker rides, answers the same.
    const action = parsed.verb === "INGEST" && ctx.asker === "seat" && parsed.unattended !== true ? { ...parsed, unattended: true } : parsed;
    // THE TW5 DOCS LIBRARY'S NAME HOLDS ONE RELATION (`tw5-docs-name`): no CREATE mints a bag under it, and no verb writes it,
    // as a destination or as a source, before any cap ask, placement check or store reach.
    if (action.verb === "CREATE") refuseTw5DocsReserved(action.bag, "CREATE");
    else {
      refuseTw5DocsWrite(destinationBag(action), action.verb);
      if ("fromBag" in action) refuseTw5DocsWrite(action.fromBag, action.verb);
    }

    if (action.verb === "INGEST") assertDiskWavePlacement(action, opts);
    // THE FACE-NAMED WAVE (the lit set): it lands only in the named face's own document, and only where the device table
    // names THAT face as its owner; an unnamed wave over a face-owned layer lands only where the daemon mount owns it.
    let faceStore: LarTiddlerStore | null = null;
    if (action.verb === "INGEST") faceStore = await faceWaveTarget(action, opts.faceTarget, ctx.worn);
    if (action.verb === "LOAD" && action.toBag === SECRET_HOME_ID) {
      throw new VerbRefusal("private-home-load", "private-home-load: LOAD cannot target the secret home; land through a working layer");
    }

    // HOUSE CANON NEVER MINTS. A CREATE over a house canon bag writes nothing: the Kahu realm holds its one live document
    // (`landKahuRealm`), and a face outside the cabal reads its floor snapshot. So the seed leads every disk-sourced holding
    // with CREATE on every face and reads clean: the steward's answer names the realm's document, any other face's names
    // the floor, and no face ever mints a catalog entry for canon.
    if (action.verb === "CREATE" && isHouseCanonBag(action.bag)) return createHouseCanon(action, opts);
    // THE ONE PREDICATE, before any other check: a hand outside the Kahu cabal lands nothing in house canon, save an edit the
    // household realm's own face carries (work/edit-not-publish).
    if (opts.kahuReachClearedAtGate !== true) {
      await requireKahuReach(destinationBag(action), opts.kahuReach, action.verb, ctx.asker);
      if (action.verb === "MOVE") await requireKahuReach(action.fromBag, opts.kahuReach, "MOVE out of canon", ctx.asker);
    }

    // W27: a write lands on a working layer, and canon takes it by promotion. No door passes a LOAD into canon;
    // the seed walks this road too. The refusal names the road: a title-less MOVE promotes the whole working layer.
    if (action.verb === "LOAD" && /^lar:\/\/\/ha\.ka\.ba\/bags\/[^/]+$/.test(action.toBag)) {
      const slug = action.toBag.slice(action.toBag.lastIndexOf("/") + 1);
      throw new VerbRefusal("load-into-canon", `load-into-canon: LOAD to=lar:///ha.ka.ba/wikis/${slug}/working, then MOVE from=lar:///ha.ka.ba/wikis/${slug}/working to=lar:///ha.ka.ba/bags/${slug}`);
    }
    // INGEST returns disk edits through the shore's own hash gate; this LOAD door does not govern it.

    // `dry-run=true` / preview: the cap-gate STILL runs (a preview you're not
    // authorized for fails loud the same); only the WRITES are captured + nothing
    // commits. The flag rides the raw args, ignored by the validator.
    const dryRun = args["dry-run"] === true;

    // CREATE — mint a NEW bag; the destination doesn't exist yet, so it bypasses
    // the generic destBag cap + writable-store check. The cap is PLANE-AWARE
    // the catalog plane (household) -> read; the floor plane (temple) -> edit.
    if (action.verb === "CREATE") {
      const grade: "read" | "edit" = action.plane === "floor" ? "edit" : "read";
      const root  = action.plane === "floor" ? FLOOR_DOC_URI : CATALOG_DOC_URI;
      const proof = await ctx.cap(grade, root);
      if (!proof.ok) {
        throw new VerbRefusal("cap-denied", `cap-denied: ${grade} on ${root} required to CREATE in @${action.plane} plane (${proof.reason ?? "no reason"})`);
      }
      if (dryRun) {
        const cap = makeCapturingBagAccess(makeBagAccess(opts));
        const summary = await executeCREATE(action, cap.access, opts, true);
        return { verb, dryRun: true, ...summary, ...projectedEffect(cap.captured) };
      }
      return { verb, ...(await executeCREATE(action, makeBagAccess(opts), opts)) };
    }

    // Cap-verify destination bag (every verb)
    const destBag = destinationBag(action);
    // The edit ask on house canon reads the household edit cap (`withKahuReach`): a face this vessel lit edits an existing canon
    // bag from whichever face it wears.
    const destProof = await ctx.cap("edit", destBag);
    if (!destProof.ok) throw new VerbRefusal("cap-denied", `cap-denied: edit on ${destBag} required (${destProof.reason ?? "no reason"})`);

    // THE SOURCE CARRIES A CAP TOO, and every transfer verb reaches across it. The caller names the
    // source, and this handler reads it with its own reach across both planes — so an unchecked source
    // lets a holder of the destination pull titles out of a bag they hold nothing on. The store offers
    // no second line: read and write share it, and the cap-gate stands as the authority. The routing
    // layer names the destination as well (`bagUrl ?? toBag ?? dest ?? bag ?? targetBag`), so nothing
    // upstream covers it either.
    //
    // AND THE SOURCE SIDE CARRIES THE HEAVIER HALF, which reads backwards until the direction is
    // named. A household bag holds the MORE confidential material and a public plane the less, so a
    // grant outward RELAXES a policy rather than raising one — the act information-flow work calls
    // declassification, and the authority for it belongs to the principal who owns the source policy,
    // never to whoever holds the destination. Robust declassification adds the second half: the
    // DECISION to relax must itself carry integrity, which the destination's own cap supplies.
    //
    // AND THE PRICE FOLLOWS THE DIRECTION. A copy INWARD — a public tiddler shadowed into a more
    // private bag — raises confinement and reaches fewer readers than the original: the recipe stack
    // runs on that shape and it stays cheap at read. A copy OUTWARD relaxes confinement with no
    // return crossing, and belongs to the kahu quorum's signers — no quorum signature surface stands yet,
    // so an outward crossing refuses outright, fail-closed until the quorum can answer for it.
    // MOVE keeps ADMIN whichever way the copy runs, because it tombstones the title where it stood,
    // which mutates the source.
    //
    // The tiers ride `opts.bagTier`, threaded by the vessel over its declared bag manifests.
    // Fail-closed: an absent reader (and a null answer) reads VEIL, and veil meets veil as LATERAL —
    // a vessel that threads no reader keeps exactly the pricing it had before the reader existed.
    if (action.verb === "MOVE" || action.verb === "ADD" || action.verb === "COPY") {
      const tierOf = (bag: string): CapTier => opts.bagTier?.(bag) ?? "veil";
      const cost = crossingDirection({ from: tierOf(action.fromBag), to: tierOf(destBag) });
      if (cost.needsQuorum) {
        throw new VerbRefusal("crossing-outward",
          `crossing-outward: ${action.verb} ${action.fromBag} -> ${destBag} carries ` +
          `${tierOf(action.fromBag)} material into ${tierOf(destBag)} and relaxes confinement — ` +
          `an outward crossing wants the kahu quorum, and no quorum signature rides this invocation`,
        );
      }
      const grade: "read" | "edit" = action.verb === "MOVE" ? "edit" : cost.sourceGrade;
      const srcProof = await ctx.cap(grade, action.fromBag);
      if (!srcProof.ok) throw new VerbRefusal("cap-denied", `cap-denied: ${grade} on ${action.fromBag} required (${srcProof.reason ?? "no reason"})`);
    }

    // Resolve each bag's store by ACCESS — the daemon mounts nothing, it reaches
    // the bag's own doc and writes-then-syncs; the wiki island resolves its own
    // layers. Content writes AND the effect-record ledger both ride these per-bag
    // stores, so each record lands in its affected bag (residency-model#effect-record-surface).
    const access = faceStore !== null ? overDestination(makeBagAccess(opts), destBag, faceStore) : makeBagAccess(opts);

    // Defense in depth: the destination MUST resolve to a writable store. If
    // access resolved nothing, the act refuses `wiki-unreached` at the door (engine.record.puts#/refuses) —
    // a residency write never falls through to the default writable (wiki-layer-ontology#write-law;
    // the confused-deputy guard).
    if (!(await access.write(destBag))) {
      const causes = access.causesOf(destBag);
      const causeLines = causes.length > 0 ? ` The planes answered: ${causes.map((c) => c.replace(/\.+$/, "")).join("; ")}.` : "";
      throw new VerbRefusal("wiki-unreached",
        `wiki-unreached: ${verb} — destination bag "${destBag}" unreachable: ` +
        `not registered, or access resolved nothing. No silent fall-through.${causeLines}` +
        // No promotion writes live canon (lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer): the refusal names the road that does move it.
        (isHouseCanonBag(destBag) ? ` House canon moves by the checkout alone: offer the page to its steward (\`lares meme offer <uri> bag=${destBag.slice(destBag.lastIndexOf("/") + 1)}\`), who carries it into bags/.` : ""),
      );
    }

    // A RETIRED bag takes no landing. DROP wrote the retirement marker into the bag's own doc;
    // every verb the residency table marks as writing into a bag refuses BY NAME and points at
    // CREATE, which mints a fresh doc and re-points the registry entry. Without the refusal a write
    // answers success into a doc CREATE then abandons (M13). Preview refuses the same.
    if (writesBag(verb)) {
      const destStore = await access.write(destBag);
      if (destStore && await storeIsRetired(destStore, destBag)) {
        throw new VerbRefusal("bag-retired",
          `bag-retired: ${verb} ${verb === "CLEAR" ? "of" : "into"} ${destBag} refused — the bag was DROPped and takes no writes. ` +
          `CREATE ${destBag} to stand a fresh bag, then write again.`,
        );
      }
    }

    // `dry-run=true`: run the executor through the capturing access — content writes
    // AND the effect-record ledger are captured, nothing commits.
    if (dryRun) {
      const cap = makeCapturingBagAccess(access);
      const summary = await withEffectRecord(action, (bag) => cap.access.write(bag), () => executeAction(action, cap.access, opts),
        action.verb === "DROP" ? { newId: () => RETIRED_EVENT_ID } : undefined);
      return { verb, dryRun: true, ...summary, ...projectedEffect(cap.captured) };
    }

    // DROP's `bag-retired` record rides the fixed marker id, so a re-DROP keeps the FIRST
    // retirement record (its actor and request) instead of overwriting it.
    if (action.verb === "DROP") {
      const dropStore = await access.write(action.bag);
      const marked = !!dropStore && await storeIsRetired(dropStore, action.bag);
      if (marked) return { verb, ...(await executeAction(action, access, opts)) };
    }
    const summary = await withEffectRecord(action, (bag) => access.write(bag), () => executeAction(action, access, opts),
      action.verb === "DROP" ? { newId: () => RETIRED_EVENT_ID } : undefined);
    return { verb, ...summary };
  };
}

// ── ResidencyAction reconstruction from VerbContext ────────────────────────

/**
 * Re-shape the dispatched Verb + raw args into a typed ResidencyAction.
 * Uses parseResidencyAction (the shared validator). The args field on the
 * Verb may have already been deserialized; we trust whatever shape
 * the dispatcher hands us as long as parseResidencyAction accepts it.
 */
function residencyFromContext(
  verb: ActionVerb,
  args: Readonly<Record<string, unknown>>,
  invocation: Verb,
): ResidencyAction | null {
  const synth: Verb = {
    ...invocation,
    action: verb,
    args,
  };
  return parseResidencyAction(synth);
}

/**
 * The face-named wave's gate. A named face resolves through the island's face resolver alone: no resolver, no document, or
 * a document whose owner names another face refuses by name, and nothing falls back to the daemon mount. An unnamed wave over
 * a face-owned layer lands only where the daemon mount owns the document it resolves to. Answers the named face's store, or
 * null where the wave rides the ordinary access.
 */
async function faceWaveTarget(action: IngestAction, resolve: FaceTargetResolver | undefined, hand?: VerbContext["worn"]): Promise<LarTiddlerStore | null> {
  const face = action.face;
  // THE OPERATOR'S HAND ALONE NAMES ANOTHER FACE (store-door-verbs, the entries that act as a face): a call that rides a session
  // wears that session's face, so an AI seat (or any session) naming a face other than the one it wears refuses by name. The
  // operator's own gestures (the CLI import, a ward credential) ride no session and may name any open face.
  if (face !== undefined && hand !== undefined && hand.ordinal !== face) {
    throw new VerbRefusal("face-hand-refused", `face-hand-refused: this call wears face ${faceWho(hand.ordinal!)}, and only the operator's own hand names another face (${faceWho(face)}); no seat lands one face's memory in another`);
  }
  if (face === undefined) {
    if (!resolve || !isFaceOwnedLayer(action.toBag)) return null;
    const worn = await resolve(null, action.toBag);
    if (worn !== null && worn.owner !== null && worn.owner !== worn.worn) {
      throw new VerbRefusal("ingest-face-foreign", `ingest-face-foreign: ${action.toBag} resolves to a document face ${faceWho(worn.owner)} owns, and this wave names no face; name it (\`face: ${worn.owner}\`) with that face open, or wear it`);
    }
    return null;
  }
  if (!isFaceOwnedLayer(action.toBag)) {
    throw new VerbRefusal("face-layer-unowned", `face-layer-unowned: ${action.toBag} belongs to no face, so a wave naming face ${faceWho(face)} lands nothing there`);
  }
  if (!resolve) throw new VerbRefusal("face-unresolved", `face-unresolved: this island resolves no face's own layer, so the wave naming face ${faceWho(face)} lands nothing (it never lands on the worn face)`);
  const target = await resolve(face, action.toBag);
  if (target === null) throw new VerbRefusal("face-unresolved", `face-unresolved: face ${faceWho(face)} stands shut or holds no document for ${action.toBag}: \`lares pulama light ${face}\`, then seed again`);
  if (target.owner !== face) {
    throw new VerbRefusal("ingest-face-foreign", `ingest-face-foreign: the document for ${action.toBag} files under ${target.owner === null ? "no open face" : `face ${faceWho(target.owner)}`}, never ${faceWho(face)}; no wave lands one face's memory in another`);
  }
  return target.store;
}

/** An access whose destination reads `store`, every other bag through `inner`. */
function overDestination(inner: BagAccess, destBag: string, store: LarTiddlerStore): BagAccess {
  return {
    read: (bag) => (bag === destBag ? Promise.resolve(store) : inner.read(bag)),
    write: (bag) => (bag === destBag ? Promise.resolve(store) : inner.write(bag)),
    causesOf: (bag) => (bag === destBag ? [] : inner.causesOf(bag)),
  };
}

/** Destination bag URI for the cap-verify step + audit. */
function destinationBag(action: ResidencyAction): string {
  switch (action.verb) {
    case "ADD":
    case "COPY":
    case "MOVE":
    case "LOAD":
    case "INGEST":
      return action.toBag;
    case "CLEAR":
    case "DROP":
    case "CREATE":
      return action.bag;
  }
}

// ── Per-verb executors ─────────────────────────────────────────────────────

async function executeAction(action: ResidencyAction, access: BagAccess, opts: ActionHandlerOptions): Promise<Record<string, unknown>> {
  switch (action.verb) {
    case "ADD":   return executeAdd(action, access);
    case "COPY":  return executeCopy(action, access);
    case "MOVE":  return executeMove(action, access);
    case "CLEAR": return executeClear(action, access);
    case "DROP":  return executeDrop(action, access);
    case "LOAD":  return executeLoad(action, access, opts);
    case "INGEST": return executeIngest(action, access, opts);
    case "CREATE": throw new Error("action-handler: CREATE is handled in the reactor (plane-aware gate + mint), not executeAction");
  }
}

/** One file into one layer, by the wave's own decision and landing. `attended`: a hand stands behind it, so it adopts over records it names no beginning in. */
export type CarrierPour = (bag: string, carrier: IngestCarrier, attended: boolean) => Promise<Readonly<Record<string, unknown>>>;

/**
 * A SAVED FILE POURS AS A WAVE OF ONE (`disk-capture.ts` on the host): the same decision, the same merge and the same landing a folder's wave
 * takes, inside the island that shows the page. The caller proved the grant; no ledger entry stands for a person's save.
 */
export function carrierPour(opts: ActionHandlerOptions): CarrierPour {
  return async (bag, carrier, attended) => {
    const act = `disk-capture:${carrier.diskHash}`;
    const action = { verb: "INGEST", requestId: act, sourceUri: "disk-capture", toBag: bag, changeId: act, carriers: [carrier], writer: "disk", ...(attended ? {} : { unattended: true }) } as unknown as IngestAction;
    const { carriers } = await executeIngest(action, makeBagAccess(opts), opts) as { readonly carriers: readonly Readonly<Record<string, unknown>>[] };
    return carriers[0]!;
  };
}

/** Resolve a carrier body by content-address from the corpus CAS (the fs-less worker's
 *  shore). Verbs ride references, never bodies. */
export type CarrierResolver = (cid: string) => Promise<Uint8Array | null>;

/**
 * Resolve a carrier's body to its `text` string. An inline `text` rides straight through
 * A `textCid` resolves from the corpus CAS via `resolveByCid`, then
 * re-verifies `cid == hash(bytes)` — the worker trusts CONTENT, never the host (Island
 * Sovereignty). Only a NON-pointer carrier reaches here (a pointer lands by reference, never
 * resolved), and such a carrier staged its `text` string as utf8 — so utf8-decoding the
 * resolved bytes reproduces the same string. Faults loud on an absent resolver, an absent
 * blob, or a hash mismatch.
 */
/** The carrier bodies one INGEST wave reads off the corpus CAS at once: a count, never a clock. */
const INGEST_BODIES_IN_FLIGHT = 16;

async function resolveCarrierText(
  carrier: { readonly uri?: string; readonly title?: string; readonly text?: string; readonly textCid?: string },
  resolveByCid?: CarrierResolver,
): Promise<string> {
  if (typeof carrier.text === "string") return carrier.text;
  const cid = carrier.textCid;
  const label = carrier.uri ?? carrier.title ?? "(carrier)";
  if (!cid) throw new Error(`carrier ${label} carries neither text nor textCid — a verb rides one body reference`);
  if (!resolveByCid) throw new Error(`carrier ${label} rides textCid ${cid} but this island exposes no resolveByCid (no corpus CAS shore)`);
  const bytes = await resolveByCid(cid);
  if (!bytes) throw new Error(`carrier ${label}: CAS blob ${cid} absent — stage the body before submitting the verb`);
  const got = sha256HexBytesSync(bytes);
  if (got !== cid) throw new Error(`carrier ${label}: CAS integrity fault — textCid ${cid} != hash(bytes) ${got}`);
  return new TextDecoder().decode(bytes);
}

/**
 * True when the doc a registry entry currently names carries the retirement marker — H8's absent-read
 * for CREATE. ONE keyed read of the named doc (no mount, no composite, no scan). An unreachable doc
 * (never arrives) reads not-retired — the already-stood answer still carries SOME doc rather than
 * CREATE faulting on a sync hiccup.
 */
async function bagRetiredDisposition(repo: Repo, bagUri: string, docUrl: string): Promise<boolean> {
  const handle = await findOrThrow(repo, docUrl, `bag ${bagUri} (retirement check)`).catch(() => null);
  const raw = plainRecordOrNull(ownEntry(handle?.doc()?.tiddlers, effectRecordUri(bagUri, RETIRED_EVENT_ID)));
  return isRetirementMarker(raw?.tiddler as Record<string, unknown> | undefined, bagUri);
}

/**
 * CREATE — declarative: "this bag stands". Mints a NEW empty bag at `action.bag`
 * and registers it in the plane's registry (catalog for the household plane,
 * oracle for the system plane) the FIRST time the bag stands. Writes a
 * `creation` effect-record into the new bag on that first mint only. Requires
 * the daemon `reach` (repo + plane registry).
 *
 * Idempotency follows the BAG'S STATE, never a request key: a bag already
 * registered — and NOT RETIRED — answers success with its existing doc
 * (`alreadyStood: true`) — never a second mint, never a second `creation`
 * record. A bag made absent again (CREATE → DROP → CREATE) mints fresh: a
 * registered doc whose own ledger carries a `bag-retired` disposition (DROP's
 * effect record) reads as ABSENT to CREATE — the entry RE-POINTS to the fresh
 * mint (an update to the same registry entry; never a second entry), and the
 * old doc keeps its own history under its own URL. No clock and no ordering is
 * needed: a re-stood bag is always a NEW doc, so a retirement always belongs
 * to the doc the entry currently names.
 */
async function executeCREATE(action: CreateAction, access: BagAccess, opts: ActionHandlerOptions, dryRun = false): Promise<Record<string, unknown>> {
  const reach = opts.reach;
  if (!reach) {
    throw new Error("action-handler/CREATE: no reach — minting + registering a bag requires the daemon reach (repo + plane registry)");
  }
  const registryUrl = action.plane === "floor" ? reach.floorUrl : reach.catalogUrl;
  if (!registryUrl) {
    throw new Error(`action-handler/CREATE: the reach carries no ${action.plane} registry url`);
  }
  // The title law, ahead of any mint: a bag's address stands as a registry title, and a refusal after the
  // mint would leave a fresh document and its cap behind an entry that never lands.
  assertStorableTitle(action.bag);
  // THE ENTRY LANDS ON ITS HALF: the catalog's view routes a user bag's entry into the lit face's catalog (D), and the
  // oracle plane stands whole (sealed-store#/owed, U1).
  const registry = makeCatalogAccessor(reach.repo, registryUrl, action.plane === "floor" ? null : reach.faceCatalogUrl);
  // Already-stood check FIRST — a registered bag whose own doc carries no
  // retirement answers success with its existing doc, never a double-mint and
  // never a second `creation` record. A RETIRED doc falls through to the mint
  // below, which re-points this same registry entry.
  const existing = await registry.urlOf(action.bag).catch(() => null);
  if (existing && !(await bagRetiredDisposition(reach.repo, action.bag, existing))) {
    // `count` reads the standing bag's CONTENT titles (the ledger is audit, not content).
    const standing = await registry.storeOf(action.bag).catch(() => null);
    const count = standing ? (await standing.listVisible()).filter((t) => !isEffectRecordUri(t)).length : 0;
    return { bag: action.bag, plane: action.plane, docUrl: existing, alreadyStood: true, count };
  }
  // A BAG THAT RESOLVES ELSEWHERE STANDS ALREADY. The bag's own resolution answers, never a name list: a house canon
  // bag rests in the Kahu realm (named by the realm's bag entry), and another plane may hold a bag this plane's registry
  // never names. A CREATE over such a bag mints nothing, so a seed may lead every disk-sourced holding with CREATE and
  // never mint a second doc that shadows the one that stands.
  if (!existing) {
    // A probe of its own: the action's access caches what it resolved, and the mint below must reach the fresh doc.
    const resolved = await makeBagAccess(opts).read(action.bag).catch(() => null);
    if (resolved && !(await storeIsRetired(resolved, action.bag))) {
      const count = (await resolved.listVisible()).filter((t) => !isEffectRecordUri(t)).length;
      return { bag: action.bag, plane: action.plane, alreadyStood: true, resolvedElsewhere: true, count };
    }
  }
  // Mint + register inside withEffectRecord so the `creation` ledger record lands
  // after the new bag is reachable (the effect-record rides the new bag's own doc).
  return withEffectRecord(action, (bag) => access.write(bag), async () => {
    if (dryRun) {
      // Preview: skip the mint + registry write; report the would-mint. The
      // `creation` effect-record (written via access.write) is captured by the
      // dry-run access, so it surfaces in wouldLand — nothing commits.
      return { bag: action.bag, plane: action.plane, docUrl: "(dry-run: would mint)", wouldRegister: true, count: 0 };
    }
    const regHandle = await registry.handle();
    // A FACE'S BAG STANDS WHERE ITS NAME COMPUTES, so two devices that make it apart open one document. A bag made again follows
    // the document it retired, which the catalog keeps naming as an earlier canon.
    const home = action.plane === "floor" ? undefined : reach.canonHome;
    const next = home ? await standNextCanon(home, regHandle.doc(), action.bag, existing ?? undefined) : null;
    const handle = next?.canon ?? await reach.repo.create(emptyLarDoc());
    const docUrl = String(handle.url);
    if (next?.after) {
      const entry = catalogEntryFor(ownEntry(regHandle.doc()?.tiddlers, action.bag), action.bag, docUrl, { kind: "registry" }, "lares-verb:CREATE")!;
      await landRecords(regHandle, { [action.bag]: storedRecord(entry), ...retiredCanonEntry(regHandle.doc(), action.bag, next.after, docUrl, "lares-verb:CREATE") });
    } else await nameInCatalog(regHandle, action.bag, docUrl, { kind: "registry" }, "lares-verb:CREATE");
    return { bag: action.bag, plane: action.plane, docUrl, count: 0 };
  });
}

/**
 * What a carrier's lane reads ahead of the write chain: its parse (the text alone decides it) and the floor beneath each title
 * the parse yields. The chain's floor compares read this map, never a second floor read.
 */
type CarrierAhead = {
  readonly parsed: ParsedCarrier;
  readonly floor: ReadonlyMap<string, LarTiddlerRecord | null>;
};

/** The named state a face outside the Kahu cabal reads for a house canon bag: no write, the floor snapshot. */
export const HOUSE_CANON_READS_FLOOR = "house canon, written by the Kahu steward (h0); this face reads the floor" as const;

/**
 * CREATE over a HOUSE CANON bag (`isHouseCanonBag`): it mints nothing and registers nothing, for any hand. The steward's
 * answer names the realm's one live document; a face outside the Kahu cabal answers `resolvedElsewhere` with `readsFloor`
 * (its wikis read the bag's floor snapshot by CID), never a kahu-reach red, so the seed reads clean on every face. A steward
 * whose realm registers no document for the bag refuses by name: the steward's boot lands it (`standKahuCanon`), never a
 * catalog entry.
 */
async function createHouseCanon(action: CreateAction, opts: ActionHandlerOptions): Promise<Record<string, unknown>> {
  const base = { bag: action.bag, plane: action.plane, alreadyStood: true, resolvedElsewhere: true };
  // A HOUSEHOLD READS ITS CANON LIVE from every face (operator ruling 2026-11-28, fork 5): the realm's document answers whoever wears
  // the face; the floor answers a face outside the cabal on a shared tier alone.
  if (!houseCanonIsHousehold() && !(await holdsKahuReach(opts.kahuReach))) return { ...base, readsFloor: true, houseCanon: HOUSE_CANON_READS_FLOOR, count: 0 };
  const url = opts.reach?.systemCanonUrl ? await opts.reach.systemCanonUrl(action.bag).catch(() => null) : null;
  if (!url || !opts.reach) {
    throw new VerbRefusal("house-canon-unlanded", `house-canon-unlanded: ${action.bag} rests in the Kahu realm, and the realm registers no document for it yet; the steward's next boot lands it (standKahuCanon), and no catalog entry ever mints canon`);
  }
  const handle = await findOrThrow(opts.reach.repo, url, action.bag).catch(() => null);
  const count = handle ? (await new AutomergeDocStore(handle, action.bag).listVisible()).filter((t) => !isEffectRecordUri(t)).length : 0;
  return { ...base, docUrl: url, count };
}

/**
 * LOAD — land operator-supplied carriers into toBag. The island never fetches:
 * the operator gesture (which holds the disk grant) sends content WITH the
 * verb; `sourceUri` rides as audit provenance only. Each carrier decomposes at
 * the memetic-wikitext shore (FFZ: parent + ahu-slot children), and every
 * resulting record lands under the action's fresh changeId.
 */
/**
 * A memetic-wikitext carrier opens with the SOH classifier (&#x0001; / &#x0011;).
 * The sniff names the FAMILY, never the parser: a memetic carrier parses through the VM's
 * deserializer module by its type key (`CARRIER_TYPE`), never by an extension the registry
 * would resolve (`parseCarrier`).
 */
// THE CARRIER FRAME RIDES THE CONTROL HEAD. When the sigil sets split into capability domains, the frame
// took `<<^` and the speaking head `<<~` kept every word sigil — so the head now CARRIES the distinction
// rather than merely decorating it, and a frame on the speaking head names a malformed carrier, never an
// older one. Matching both heads would re-fuse the domains the split exists to hold apart.
// THE CODE SET COMES FROM THE DECLARATION (@lararium/memetic-frame marks.ts); the prefix STOPS AT `&` so a namespace
// written as entities ahead of the code is never read AS the code.
const CARRIER_SOH = new RegExp(`<<\\^[^&\\n]*${frameAlt("SOH")}`);

/**
 * A CARRIER'S DECLARATION DECIDES ITS FAMILY, and so its siting. Two declarations speak, in order:
 *
 *   · the `.meta` sidecar's `type`: the same word TW5's folder loader lets win over the extension. A
 *     sidecar naming a type no carrier reader admits sends the body to TW5's own registry, whatever
 *     the body shows; a sidecar naming the carrier type sends it to the memetic shore.
 *   · a LIVE head: a SOH sigil standing outside every fence. A head SHOWN inside a fence opens
 *     nothing, so a document that teaches the frame keeps its own filetype and its sidecar's fields.
 *
 *   · a `.tid` file's OWN FRAME: a header block of `field: value` lines naming its title, a blank line, then the body. The
 *     header stands as that file's sidecar, so the file rides TW5's registry and the header never enters the record's text,
 *     whatever its body holds. A staged memory tiddler rests so, its body a whole framed meme (`bags/daemon-<F>/…/<slug>.tid`):
 *     read as memetic, the re-pour landed the entry with its `title:` line inside the text.
 *
 * The routing never reads the path.
 */
function readsAsMemetic(text: string, meta: string | undefined, tw5: Tw5Deserializer, ext?: string): boolean {
  const declared = meta ? tw5.parseFields(meta)["type"] : undefined;
  if (typeof declared === "string" && declared) return isCarrierType(declared);
  if (tidFramed(text, ext)) return false;
  return maskedExec(text, CARRIER_SOH) !== null;
}

/** A carrier as `parseCarrier` read it: the family its declaration named, and the records its text yields. */
type ParsedCarrier = {
  readonly memetic: boolean;
  readonly fields: Array<Record<string, unknown>>;
  /** What tore the frame, or null: a bag door refuses here, since the held bytes would replace the family standing at the root. */
  readonly tear: string | null;
  /** What the shore said while it read (a fence it laid): the door's receipt carries it, since a bag holds no alert rail. */
  readonly warnings: readonly string[];
};

/** What a carrier's own text says of its reading, beside the records and never on them. */
const SOUND: Pick<ParsedCarrier, "tear" | "warnings"> = { tear: null, warnings: [] };
function wordOf(uri: string, text: string): Pick<ParsedCarrier, "tear" | "warnings"> {
  const tear = tearIn(text), floor = tear === null ? quoteblockFloor(uri, text, false) : null;
  return { tear, warnings: floor ? [floor.message] : [] };
}

/**
 * THE ONE CARRIER PARSE, inside the VM. The declaration names the family (`readsAsMemetic`), and the engine's registry parses
 * either one: a memetic carrier through the deserializer module its type keys, titled by `uri`; a native one by its extension,
 * over `nativeFields`. A native carrier whose declared type rides a POINTER refuses before any parse (the blob law). LOAD and
 * INGEST each read a carrier here, so a carrier yields the same records through either door.
 */
function parseCarrier(
  text: string, carrier: { readonly uri: string; readonly ext?: string | undefined; readonly meta?: string | undefined },
  tw5: Tw5Deserializer, nativeFields: Record<string, unknown> = {},
): ParsedCarrier {
  if (readsAsMemetic(text, carrier.meta, tw5, carrier.ext)) {
    return { memetic: true, fields: tw5.deserialize(CARRIER_TYPE, text, { title: carrier.uri }), ...wordOf(carrier.uri, text) };
  }
  refuseInlinePointerKind(carrier.uri || "(carrier)", carrier.ext, carrier.meta, tw5);
  // A `.mem` whose head never speaks takes this road, and the registry still hands it to the carrier's reader, so its frame gets asked too.
  const type = tw5.contentTypeFromExt(carrier.ext ?? "");
  // A JSON FILE WITH A `.meta` BESIDE IT STANDS AS ONE PAGE, its words untouched (TW5's `loadTiddlersFromFile`); alone, it lists tiddlers.
  if (carrier.meta && type === "application/json") return { memetic: false, fields: [{ ...nativeFields, text, type }], ...SOUND };
  const readByCarrier = type === CARRIER_TYPE;
  return { memetic: false, fields: tw5.deserialize(carrier.ext || "text/plain", text, nativeFields), ...(readByCarrier ? wordOf(carrier.uri, text) : SOUND) };
}

/** Whether a `.tid` file frames itself: every line ahead of its first blank line reads `field: value`, and one names the title. */
function tidFramed(text: string, ext: string | undefined): boolean {
  if (ext !== ".tid") return false;
  const end = text.indexOf("\n\n");
  const head = (end < 0 ? text : text.slice(0, end)).split("\n");
  return head.every((line) => /^[^\s:][^:]*:/.test(line)) && head.some((line) => line.startsWith("title:"));
}

/**
 * THE BLOB LAW's island-side wall: a standalone content carrier whose declared type (the `.meta`
 * sidecar first, else TW5's registry by extension) rides as a POINTER never lands INLINE — its
 * bytes belong in the cid/ tier and the gesture stages them. An island holds no CAS write, so an
 * inline base64 body for a base64 family faults loud rather than materialize in the CRDT.
 */
function refuseInlinePointerKind(label: string, ext: string | undefined, meta: string | undefined, tw5: Tw5Deserializer): void {
  const declared = meta ? tw5.parseFields(meta)["type"] : undefined;
  const type = typeof declared === "string" && declared ? declared : tw5.contentTypeFromExt(ext ?? "");
  if (type && ridesAsPointer(type)) {
    throw new Error(`carrier ${label}: a ${type} body rides a POINTER, never inline — stage it to the cid/ tier (the gesture's cas-stage) and ride textCid + skinny`);
  }
}

/**
 * Land a POINTER — the whole-carrier skinny handle. The body stays in the cid/ tier; the CRDT
 * keeps only the reference (cid + integrity + metadata, NEVER the body). This is what keeps a
 * body from materializing as a CRDT scalar-string and OOMing automerge on sync-apply. Never
 * resolves the bytes (the handle points; each wiki draws it from its own copy, `bodies-by-cid.ts`).
 *
 * The `.meta` sidecar's fields ride UNDER the pointer's own — TW5's folder-loader law (the
 * sidecar merges over the deserialized record) read for a pointer: `type` from the sidecar wins
 * over the extension's (a `.svg` declared `text/xml`, a `.bin` declared `image/png`), tags and
 * custom fields survive, and the computed `textCid` · `_integrity` · `size` win
 * over any stale copy the sidecar carries (a projected `.meta` carries them as ordinary fields).
 * THE BLOB LAW, content-handle.ts.
 */
function skinnyHandleRecord(
  title: string, cid: string, size: number,
  ext: string | undefined, changeId: string, tw5: Tw5Deserializer, meta?: string,
): LarTiddlerRecord {
  const metaFields: Record<string, unknown> = meta ? { ...tw5.parseFields(meta) } : {};
  delete metaFields["title"];
  delete metaFields["text"];
  delete metaFields["_is_skinny"];
  const declared = typeof metaFields["type"] === "string" && metaFields["type"] ? (metaFields["type"] as string) : undefined;
  const mediaType = declared ?? tw5.contentTypeFromExt(ext ?? "");
  const handle = skinnyHandleTiddler(title, cid, size, ext, mediaType);
  // A sidecar's `_canonical_uri` never survives onto a base64-family pointer (the handle omits it by law).
  if (!("_canonical_uri" in handle)) delete metaFields["_canonical_uri"];
  const tiddler = { ...metaFields, ...handle } as unknown as LarTiddlerRecord["tiddler"];
  return { tiddler, meta: { changeId } };
}

async function landSkinnyHandle(
  access: BagAccess, toBag: string, title: string, cid: string, size: number,
  ext: string | undefined, changeId: string, o: ChangeOrigin, tw5: Tw5Deserializer, meta?: string,
): Promise<void> {
  await writeIn(access, toBag, skinnyHandleRecord(title, cid, size, ext, changeId, tw5, meta), o);
}

/** The warnings key, present only where the shore spoke — a clean receipt keeps its shape. */
function withWarnings(receipt: Record<string, unknown>, warnings: readonly string[]): Record<string, unknown> {
  return warnings.length === 0 ? receipt : { ...receipt, warnings: [...warnings] };
}

async function executeLoad(action: LoadAction, access: BagAccess, opts: ActionHandlerOptions): Promise<Record<string, unknown>> {
  const { tw5, resolveByCid, yieldHostTask = yieldToHost } = opts, carriers = action.carriers ?? [];
  if (carriers.length === 0) {
    throw new Error(
      "LOAD: no carriers — the operator gesture supplies content with the verb " +
      "(islands hold no fetch capability; source-uri carries provenance, not an address to dereference)",
    );
  }
  const titles: string[] = [];
  const warnings: string[] = [];
  // REFUSE BEFORE ANY WRITE. Every carrier reads and every refusal fires first; only a LOAD whose every
  // carrier stands sound lands, so a refused carrier never leaves its siblings half-landed.
  // ONE FAMILY PER CARRIER: the records a carrier decomposes into, in order. A family never splits.
  const families: LarTiddlerRecord[][] = [];
  for (const carrier of carriers) {
    // Scenario B: an OVERSIZED RAW shard rides a skinny handle — the body stays in the cid/
    // tier, never entering the CRDT (nor RAM here — the gesture flags it, so we honor the flag
    // WITHOUT resolving the bytes).
    if (carrier.skinny && carrier.textCid) {
      const title = carrier.title;
      if (!title) throw new Error("LOAD: a skinny carrier needs a title (its `lar:` URI) — the handle names the body");
      families.push([skinnyHandleRecord(title, carrier.textCid, carrier.size ?? 0, carrier.ext, action.changeId, tw5, carrier.meta)]);
      continue;
    }
    // The verb rode a reference, never a body: resolve the carrier body from the
    // corpus CAS (or take an inline `text`) BEFORE routing.
    const carrierText = await resolveCarrierText(carrier, resolveByCid);
    // Defense in depth: an un-flagged body that STILL resolves oversized leaves the CRDT
    // (never OOM the doc), provided it names a cid to point at and carries no memetic wrapper.
    if (carrier.textCid && !CARRIER_SOH.test(carrierText) && isOversizedBody(carrier.size ?? carrierText.length) && carrier.title) {
      const title = carrier.title, cid = carrier.textCid;
      families.push([skinnyHandleRecord(title, cid, carrier.size ?? carrierText.length, carrier.ext, action.changeId, tw5, carrier.meta)]);
      continue;
    }
    // The ungated-large-inline wall (the second wall — the TARGET bag doc, not the daemon bag): past
    // the skinny paths, an oversized body that reached the inline routes WOULD materialize a
    // CRDT scalar-string past the automerge capacity. It never may. A memetic carrier decomposes
    // (Scenario A intra-ahu extraction rides a later leg), so the wall reads NON-memetic only.
    if (!CARRIER_SOH.test(carrierText) && isOversizedBody(carrier.size ?? carrierText.length)) {
      throw new Error(`carrier ${carrier.title ?? "(carrier)"}: body ${carrier.size ?? carrierText.length}B would inline oversized — a verb rides a reference, never a body (flag _lar_cas or stage the body to CAS)`);
    }
    // Route by content, inside the VM (`parseCarrier`): a memetic-wikitext carrier decomposes through the
    // engine's memetic deserializer module; any other legal TW5 filetype lands through TW5's OWN registry,
    // resolved from its extension, the carrier title (when named) holding authority.
    // The `.meta` sidecar merges OVER a native carrier's first record AFTER the deserialize — TW5's own
    // folder-loader law (`loadTiddlersFromFile`) — so the sidecar's `type` wins over the
    // extension's and a content carrier keeps its type/tags/custom fields.
    const parsed = parseCarrier(carrierText, { uri: carrier.title ?? "", ext: carrier.ext, meta: carrier.meta }, tw5, carrier.title ? { title: carrier.title } : {});
    const fieldsList = parsed.fields;
    if (!parsed.memetic) {
      if (carrier.meta && fieldsList.length > 0) {
        const metaFields = { ...tw5.parseFields(carrier.meta) };
        if (carrier.title) delete metaFields["title"];
        fieldsList[0] = { ...fieldsList[0], ...metaFields };
      }
      fieldsList.forEach((fields, at) => { fieldsList[at] = tw5.ownWords?.(fields) ?? fields; });
    }
    const tear = parsed.tear;
    if (tear !== null) {
      throw new Error(`LOAD: carrier ${carrier.title ?? "(carrier)"} REFUSED — its frame is torn (${tear}); nothing landed, and any family under that title stands as it stood`);
    }
    // A native carrier never lands a framed root whole (INGEST's own wall): the meme rides its own carrier and splits there.
    const framedRoot = parsed.memetic ? null : fieldsList.map((fields) => framedRootOf({ title: carrier.title ?? "", ...fields })).find((root) => root !== null);
    if (framedRoot) {
      throw new Error(`framed-root-native: LOAD: carrier ${carrier.title ?? "(carrier)"} REFUSED — it reads through the ${carrier.ext || "native"} registry as the framed meme root ${framedRoot}, which never lands whole; write it as a \`.mem\` carrier and its placement splits it. Nothing landed.`);
    }
    // The title law, ahead of any slice: a LOAD lands in slices, so the refusal rides before the first one
    // and no family of the wave lands beside it.
    for (const fields of fieldsList) {
      const title = typeof fields["title"] === "string" && fields["title"] ? fields["title"] as string : carrier.title ?? "";
      assertStorableTitle(title);
    }
    warnings.push(...parsed.warnings);
    const family: LarTiddlerRecord[] = [];
    for (const fields of fieldsList) {
      const own = typeof fields["title"] === "string" ? (fields["title"] as string) : "";
      const title = own || (carrier.title ?? "");
      if (!title) {
        throw new Error("LOAD: carrier produced a record without a title — supply carrier.title or an meta uri-path");
      }
      family.push({ tiddler: { ...fields, title } as LarTiddlerRecord["tiddler"], meta: { changeId: action.changeId } });
    }
    if (family.length > 0) families.push(family);
  }
  // A SLICE LANDS AS ONE STORE CHANGE, AND LOAD YIELDS TO THE HOST BETWEEN SLICES. A slice gathers whole
  // families and closes at the first family boundary at or past the quantum, so a carrier's root and its
  // children ride one change and a peer receives them together. A chain of promises never lets a host task
  // in, so a bulk LOAD would hold the island's thread until its last record landed. LOAD decides nothing
  // between its slices (it reads no standing record and removes none), so a hand edit or another verb that
  // takes the turn in between cannot be overwritten by a decision made before the yield. The executors
  // that DO decide before they write (INGEST's three-way gate, MOVE's read-then-retract) take no yield.
  const o = origin(action);
  const into = await access.write(action.toBag), shown = into !== undefined && into !== null && tw5.enters(opts.composite, action.toBag, into);
  // THE FORK REMEMBERS ITS BASE: beside the wiki, LOAD writes the layer's own store, around `CompositeStore.put`, so a LOAD into a wiki's
  // working layer names each copy's override base itself (`forkingOverrideBase`).
  const fork = isWorkingLayerBag(action.toBag) ? await forkingOverrideBase(access, action.toBag) : null;
  let slice: LarTiddlerRecord[] = [];
  let landedSlices = 0;
  const landSlice = async (): Promise<void> => {
    if (slice.length === 0) return;
    if (landedSlices > 0) await yieldHostTask();
    // Words for a layer this wiki shows enter the wiki, as every hand's do (`landsInLayer`).
    if (shown) await tw5.lands(opts.composite, { act: `LOAD#${action.requestId}`, bag: action.toBag, puts: slice, leaves: [], retracts: [] });
    else await writeFamilyIn(access, action.toBag, fork ? await Promise.all(slice.map(fork)) : slice, o);
    for (const record of slice) titles.push(record.tiddler.title);
    landedSlices++;
    slice = [];
  };
  for (const family of families) {
    slice.push(...family);
    if (slice.length >= LOAD_YIELD_QUANTUM) await landSlice();
  }
  await landSlice();
  return withWarnings({ sourceUri: action.sourceUri, toBag: action.toBag, changeId: action.changeId, count: titles.length, titles }, warnings);
}


/**
 * INGEST — disk -> records through the three-way gate, replace-by-group apply.
 * The gesture supplies diskHash + syncedHash with each carrier (it holds the
 * disk grant and the Synced tree); the island computes only the
 * currentRenderHash from its own merge seat. On an ingest decision the fresh
 * records land under the action's changeId and group members that vanished
 * from the re-parsed carrier tombstone (LOAD never removes; INGEST must).
 * noop/refuse/conflict apply NOTHING — the decision rides the outcome. Memetic and
 * native carriers alike run the ONE `decideIngest` gate (native passes its own congruence
 * `IngestOps`); the refuse leg fires only where a family grades error (memetic), riding
 * dormant for native (a native deserialize throws rather than grading).
 */
/**
 * THE TITLE LAW, read ahead of the write. The store's door refuses a session-form title by throwing, and a
 * throw inside a wave would end the wave with its earlier carriers landed. So a reactor that answers per
 * carrier asks the same law first (`storableTitleFault`, `@lararium/mesh` `title-law.ts`) and names the
 * refusal in that carrier's entry; the door still stands behind it.
 */
function sessionFormRecord(uri: string, titles: readonly string[]): Record<string, unknown> | null {
  for (const title of [uri, ...titles]) {
    const fault = storableTitleFault(title);
    if (fault !== null) return { uri, decision: "refuse", code: SESSION_FORM_TITLE_CODE, reason: fault, warnings: [fault] };
  }
  return null;
}

/** The entry field naming the render the records hold after a decision (the base's records side). */
function recordsSide(canonicalHash: string | undefined): { canonicalHash?: string } {
  return canonicalHash ? { canonicalHash } : {};
}

/**
 * The causal heads of the target bag's document NOW, named on an `ingest` entry after its records landed. The
 * settle word follows them through the wiki's view: the entry names the changes that carried THIS carrier's
 * records, so a view that holds them has the records or a later state. A store with no causal history names
 * none, and the word then follows the render hash alone.
 */
async function landedHeads(access: BagAccess, bag: string): Promise<{ heads?: string[] }> {
  const store = await access.write(bag);
  const heads = typeof store?.getHeads === "function" ? await store.getHeads() : null;
  return heads !== null && heads !== undefined && heads.length > 0 ? { heads: [...heads] } : {};
}

/** How a wave's tiddlers landed: `wiki` entered the wiki, `beneath` left by its shore under a page a layer above covers, `store` by the store of a layer no wiki here shows; and in how many changes. */
interface WaveRoads { changes: number; wiki: number; beneath: number; store: number }

/** The access one wave of files lands through: its own bag stands held (`heldWave`), every other bag as it stood. */
async function waveOver(access: BagAccess, action: IngestAction, opts: ActionHandlerOptions, o: ChangeOrigin): Promise<{ readonly access: BagAccess; readonly over: LarTiddlerStore | null; readonly roads: WaveRoads; readonly held: Pick<HeldWave, "waits" | "land" | "ends"> }> {
  const bag = action.toBag, store = await access.write(bag);
  const roads: WaveRoads = { changes: 0, wiki: 0, beneath: 0, store: 0 }, sizeOf = (change: Pick<LayerChange, "puts" | "leaves">): number => change.puts.length + change.leaves.length;
  if (!store) return { access, over: null, roads, held: { waits: () => false, land: async () => {}, ends: () => {} } };
  const wave = heldWave(store, async (writes) => {
    const change: LayerChange = { act: `INGEST#${action.requestId}`, bag, ...writes };
    if (opts.tw5.enters(opts.composite, bag, store)) {
      const beneath = await opts.tw5.lands(opts.composite, change);
      roads.beneath += beneath;
      roads.wiki += sizeOf(change) - beneath;
    } else { await landsByStore(store, change, o); roads.store += sizeOf(change); }
    roads.changes++;
  });
  return {
    access: { read: async (other) => other === bag ? wave.store : access.read(other), write: async (other) => other === bag ? wave.store : access.write(other), causesOf: (other) => access.causesOf(other) },
    over: await access.read(bag), roads,
    held: wave,
  };
}

/**
 * THE PAGE A FILE WAS DRAWN FROM: the heads the shore's last agreement on it names, where the layer still holds them. Null where the
 * carrier names none, where the layer keeps no history or lacks that version, and where no page stands: a deleted page waits for a hand.
 */
async function drawnFrom(access: BagAccess, bag: string, carrier: IngestAction["carriers"][number]): Promise<{ readonly heads: readonly string[]; readonly readAt: (title: string, heads: readonly string[]) => Record<string, unknown> | null; readonly headsNow: () => readonly string[] | null; readonly editedSince: (title: string) => boolean } | null> {
  const heads = carrier.syncedHeads, store = heads === undefined ? null : await access.read(bag);
  if (heads === undefined || !store?.getAt || store.holdsHeads?.(heads) !== true || !(await holdsRecord(access, bag, carrier.uri))) return null;
  return {
    heads,
    readAt: (title, at) => { const stood = store.getAt!(title, at); return stood && stood.meta?.deleted !== true ? stood.tiddler as unknown as Record<string, unknown> : null; },
    headsNow: () => store.headsNow?.() ?? null,
    editedSince: (title) => store.editedSince?.(title, heads) != null,
  };
}

async function executeIngest(action: IngestAction, access: BagAccess, opts: ActionHandlerOptions): Promise<Record<string, unknown>> {
  const { tw5, resolveByCid } = opts;
  const o = origin(action);
  // THE WAVE LANDS TOGETHER, BY THE ONE ROAD (`layer-landing.ts`): its carriers decide over a held layer, and what they decide enters the
  // wiki in one turn and leaves as one change, at the heads the wave began from, so an edit made meanwhile merges beside it. A bag no wiki
  // here shows (another face's document, one reached by access alone, a preview) takes the same change by its own store.
  const wave = await waveOver(access, action, opts, o);
  access = wave.access;
  // A folder read into a new house names the canon it lay over: each record this wave stands anew names its beginning there.
  access = await beginningAt(access, action, resolveByCid);
  const deletions = action.deletions ?? [];

  // ── the working copies above this canon bag (override-bases.ts) ──
  // INGEST writes canon alone. Before the wave lands, read what canon holds under each title the wiki's working layer
  // shadows; after it lands, the instrument names each copy whose canon moved past its base. Nothing writes: the
  // recipe stack decides what shows, and a top layer always shadows the one under it.
  const overrides = await overrideWatch(access, action.toBag);

  // ── the vanished addresses a wave names (whole-carrier files gone from disk) ──
  // A WAVE TOMBSTONES NO CARRIER. A vanished file stands pending at the vessel's shore until a person
  // answers; the one thing a wave carries for a vanished address is its RE-LINK to the arrived file that
  // holds its bytes. Split BEFORE the carrier loop: a rename's target carrier must skip normal ingest so
  // the re-homed (change-id-preserving) records survive.
  let deletionSummary: Record<string, unknown> | undefined;
  const renameTargets = new Set<string>();
  let renames: readonly { readonly fromUri: string; readonly toUri: string }[] = [];

  if (deletions.length > 0) {
    const paired = pairRenames({
      deletes: deletions.map((d) => ({ uri: d.uri, syncedHash: d.syncedHash })),
      adds:    action.carriers.map((c) => ({ uri: c.uri, diskHash: c.diskHash })),
    });
    // A re-link never re-homes a record onto a title no store may hold (`title-law.ts`: a prototype key, a
    // session-form address): that carrier falls to the gate below and refuses by name, and its vanished
    // source stands as it stood.
    const lawful = paired.renames.filter((r) => storableTitleFault(r.toUri) === null);
    // A RE-LINK RE-HOMES RECORDS THAT STAND. A vanished source that holds no live record leaves nothing
    // to re-home: answered as a rename, the target would skip its own ingest, land no record, and the
    // gesture would still pin a base for it. So such a pair reads as no rename, the target carrier falls
    // to the gate below and lands as itself, and the summary names the source `absent`: the records hold
    // nothing under it, so nothing stays owed for it.
    const sources = (await listLiveTitlesInBag(access, action.toBag)).filter((t) => !isEffectRecordUri(t));
    const holdsFamily = async (uri: string): Promise<boolean> => familyTitles(await familyViewInBag(access, action.toBag, uri, sources), uri).length > 0;
    const absent: string[] = [];
    for (const r of lawful) if (!(await holdsFamily(r.fromUri))) absent.push(r.fromUri);
    // A RE-LINK NEVER LANDS OVER RECORDS THAT STAND AT ITS TARGET. A re-link skips the target's own gate,
    // so over a target that already holds records it would replace them unweighed. Such a pair reads as
    // no rename: the source stands declined, and the target falls to the gate below, where a person's
    // gesture adopts the file and a wave no person stands behind stands off.
    const clear: Array<{ readonly fromUri: string; readonly toUri: string }> = [];
    for (const r of lawful) if (!absent.includes(r.fromUri) && !(await holdsFamily(r.toUri))) clear.push(r);
    renames = clear;
    for (const r of renames) renameTargets.add(r.toUri);
    const settled = new Set([...renames.map((r) => r.fromUri), ...absent]);
    deletionSummary = {
      renames: renames.map((r) => ({ ...r })),
      absent,
      // Every other vanished address the wave named: nothing moved and nothing tombstoned.
      declined: deletions.map((d) => d.uri).filter((uri) => !settled.has(uri)),
    };
  }

  // ── the kāpae an export's shadow files name (the explicit exclusion a disk can speak) ──
  // A shadow file (`<stem>.kapae`) stands where a raised kāpae removed its carrier. Re-poured, it raises the
  // same kāpae here: the root and its fragments tombstone in the target bag, so a copy in any lower layer stays
  // shadowed (kapae.mem, the exclusion law). Remove-wins inside the wave: a carrier the wave names under a
  // shadowed title lands nothing. A title already set aside takes no write, so a re-pour stays quiet.
  const kapaeTitles = [...new Set(action.kapae ?? [])];
  const shadowed = new Set<string>();
  let kapaeSummary: Record<string, unknown> | undefined;
  if (kapaeTitles.length > 0) {
    const raised: string[] = [];
    const standing: string[] = [];
    const refused: Array<Record<string, unknown>> = [];
    const live = await listLiveTitlesInBag(access, action.toBag);
    for (const title of kapaeTitles) {
      const fault = storableTitleFault(title);
      if (fault !== null) { refused.push({ uri: title, code: SESSION_FORM_TITLE_CODE, reason: fault }); continue; }
      shadowed.add(title);
      // The family the kāpae sets aside, by the one family law: the root and its component slots (the orphans a
      // dead root left, where none stands). They leave as ONE change of the bag's document.
      const fragments = familyTitles(await familyViewInBag(access, action.toBag, title, live), title);
      const rootRecord = await readFromBag(access, action.toBag, title);
      if (rootRecord?.meta?.deleted === true && fragments.length === 0) { standing.push(title); continue; }
      await tombstoneFamilyIn(access, action.toBag, [...new Set([title, ...fragments])], o);
      raised.push(title);
    }
    kapaeSummary = { raised, standing, refused };
  }

  const results: Array<Record<string, unknown>> = [];
  // The composite's visible titles, read once a wave and only where a floor compare asks (`floorAnswersFamily`).
  const floorTitles = lazyOnce(() => opts.composite.listVisible());
  const unattended = action.unattended === true;

  // ── the render carriers (rendered-derives.ts, `RenderedRung`) ──
  // THE WAVE'S NAMES: every carrier's address and the title its sidecar names, read whole before any carrier decides, so
  // a render whose source rides this same wave stands on one rung whatever the order.
  const waveNames = new Set<string>();
  for (const c of action.carriers) {
    waveNames.add(c.uri);
    const named = c.meta ? tw5.parseFields(c.meta)["title"] : undefined;
    if (typeof named === "string" && named !== "") waveNames.add(named);
  }
  const sourceStands = async (source: string): Promise<boolean> =>
    waveNames.has(source) || await holdsRecord(access, action.toBag, source) || (await opts.composite.getLive(source)) !== null;
  // One alert per (rung, render title): the rung that warns raises its own and clears the other, and a render that reads
  // settled clears both. The entry carries the warning whatever the rail does.
  const renderAlerts = async (title: string, rung: RenderedRung | null, warning: string | null): Promise<void> => {
    if (!opts.alert) return;
    const key = sha256HexBytesSync(new TextEncoder().encode(title)).slice(0, 32);
    for (const [kindRung, kind] of Object.entries(RENDERED_ALERT_KIND)) {
      const raise = kindRung === rung && warning !== null;
      try { await opts.alert(raise ? { kind, key, message: warning } : { kind, key, message: `${title}: settled`, clear: true }); }
      catch { /* the entry carries the warning; a rail that faults fails no wave */ }
    }
  };

  // ONE CARRIER DECIDES AND LANDS, or answers why it stands off, as one entry. `body` carries the text its file resolved
  // to ahead of the write, and `ahead` the parse and floor its lane read beside it (the wave's carriers, below); a carrier
  // that answers before it reads any body takes neither.
  const landCarrier = async (sent: IngestAction["carriers"][number], body: string | undefined, ahead?: CarrierAhead): Promise<Record<string, unknown>> => {
    // THE FLOOR BENEATH, as the lane read it: every floor compare below serves a title the bag holds none of, so a same-wave
    // write that lands the title first turns the bag read non-null and the early floor never answers. A title the lane never
    // read reads here.
    const floorOf = (title: string): Promise<LarTiddlerRecord | null> =>
      ahead?.floor.has(title) ? Promise.resolve(ahead.floor.get(title)!) : opts.composite.getLive(title);
    // NO RECORD, NO BASE (face-pools A5): a base the gesture read off the pool's HEAD vouches only for a record the house
    // still holds. Where the records hold nothing under the carrier, it drops, and the carrier weighs as one that holds no
    // base: the file lands as an arrival, and no echo of HEAD pins a base for a record that stands nowhere.
    const carrier = sent.headBase === true && sent.syncedHash !== null && !(await holdsRecord(access, action.toBag, sent.uri))
      ? dropHeadBase(sent)
      : sent;
    // A rename's target re-homes from the vanished carrier's records (identity
    // preserved); skip its normal fresh ingest so the re-link is not overwritten.
    if (renameTargets.has(carrier.uri)) {
      return { uri: carrier.uri, decision: "rename-target", note: "re-linked from a vanished carrier" };
    }
    const uri = carrier.uri;
    if (shadowed.has(uri)) {
      const reason = `a kāpae shadow in the same wave sets ${uri} aside, and the shadow holds (remove-wins)`;
      return { uri, decision: "refuse", code: "kapae-holds", reason, warnings: [reason] };
    }
    // The carrier's own address, ahead of every write path below (a skinny handle lands before any parse).
    const sessionFormCarrier = sessionFormRecord(uri, []);
    if (sessionFormCarrier) { return sessionFormCarrier; }
    // Scenario B: an OVERSIZED RAW shard rides a skinny handle — the body stays in the cid/
    // tier, never materializing as a CRDT scalar-string (the automerge OOM wall). The gate
    // runs at content-address grain: the handle's cid IS its render, so an unchanged cid
    // noops and a changed cid replaces the handle. Honored WITHOUT resolving the bytes.
    if (carrier.skinny && carrier.textCid) {
      const current = await readFromBag(access, action.toBag, uri);
      const currentCid = current && typeof current.tiddler["textCid"] === "string" ? (current.tiddler["textCid"] as string) : undefined;
      if (currentCid === carrier.textCid) {
        return { uri, decision: "noop", reason: "cid-matches-current" };
      }
      // RULE 4½ AT THIS GRAIN: a wave no person stands behind never replaces a record that stands where
      // the file holds no base. The handle's cid differs, so the records say something else.
      if (unattended && carrier.syncedHash === null && current !== null && !current.meta?.deleted) {
        return { uri, decision: "conflict", reason: "no-base", grade: "clean", skinny: true, warnings: [conflictWhy(uri, "no-base")] };
      }
      await landSkinnyHandle(access, action.toBag, uri, carrier.textCid, carrier.size ?? 0, carrier.ext, action.changeId, origin(action), tw5, carrier.meta);
      return { uri, decision: "ingest", grade: "clean", skinny: true };
    }
    // The verb rode a reference, never a body: resolve the carrier body from the
    // corpus CAS (or take an inline `text`) BEFORE the three-way gate reads it. This
    // keeps a 16MB body out of the daemon command doc; it lands here, per-carrier, in
    // the TARGET bag doc (each scalar-string field under the automerge capacity wall).
    const carrierText = body ?? await resolveCarrierText(carrier, resolveByCid);
    // Defense in depth: an un-flagged body that STILL resolves oversized leaves the CRDT
    // (never OOM the doc) rather than land as a giant text field.
    if (carrier.textCid && !CARRIER_SOH.test(carrierText) && isOversizedBody(carrier.size ?? carrierText.length)) {
      const current = await readFromBag(access, action.toBag, uri);
      const currentCid = current && typeof current.tiddler["textCid"] === "string" ? (current.tiddler["textCid"] as string) : undefined;
      if (currentCid === carrier.textCid) {
        return { uri, decision: "noop", reason: "cid-matches-current" };
      }
      if (unattended && carrier.syncedHash === null && current !== null && !current.meta?.deleted) {
        return { uri, decision: "conflict", reason: "no-base", grade: "clean", skinny: true, warnings: [conflictWhy(uri, "no-base")] };
      }
      await landSkinnyHandle(access, action.toBag, uri, carrier.textCid, carrier.size ?? carrierText.length, carrier.ext, action.changeId, origin(action), tw5, carrier.meta);
      return { uri, decision: "ingest", grade: "clean", skinny: true };
    }
    // The ungated-large-inline wall (item 5): past the skinny paths, an oversized NON-memetic
    // body would materialize a CRDT scalar-string past the automerge capacity in the TARGET bag.
    // It never may — a verb rides a reference, never a body. A memetic meme decomposes (Scenario A
    // intra-ahu extraction rides a later leg), so the wall reads non-memetic only.
    if (!CARRIER_SOH.test(carrierText) && isOversizedBody(carrier.size ?? carrierText.length)) {
      throw new Error(`carrier ${uri}: body ${carrier.size ?? carrierText.length}B would inline oversized — a verb rides a reference, never a body (flag _lar_cas or stage the body to CAS)`);
    }

    // Route by content, mirroring LOAD: a memetic carrier (SOH heading) decomposes at the
    // shore through the three-way gate; ANY other legal TW5 filetype rides TW5's OWN
    // deserializer registry, keyed by its extension. Both parse inside the VM, through ONE
    // read (`parseCarrier`) the lane may already have taken ahead; a native carrier parses
    // only past its echo, so an unchanged one reads no deserialize here.
    const memetic = readsAsMemetic(carrierText, carrier.meta, tw5, carrier.ext);
    const parse = (): ParsedCarrier => ahead?.parsed ?? parseCarrier(carrierText, { uri, ext: carrier.ext, meta: carrier.meta }, tw5);

    // Records to land + the receipt this carrier rides. The memetic path grades
    // the recover; the native path leans on the registry + the echo gate.
    let freshRecords: Array<Record<string, unknown>>;
    let receipt: Record<string, unknown>;
    // A PACK: a native carrier whose file yields FOREIGN-titled tiddlers (a `.json`
    // array · `.multids` · a `.tid` whose inner title ≠ its path). Its membership
    // rides ASIDE in `$:/config/OriginalTiddlerPaths`, never on the tiddlers.
    let packInfo: { packPath: string; members: string[] } | null = null;
    if (memetic) {
      const parsedFields = parse().fields;
      const sessionForm = sessionFormRecord(uri, parsedFields.map((fields) => String(fields["title"] ?? uri)));
      if (sessionForm) { return sessionForm; }
      // WHAT "SAME" MEANS AT INGEST, for a meme's family: the memetic render carries no stamp, so the gate below already reads a
      // stamp-only difference as one render and writes nothing. A family the bag holds none of, whose every record equals the
      // record the floor answers beneath (every field but the stamps) and whose root the floor holds no other slot of, writes
      // nothing either: a re-pour leaves no live entry the floor already answers.
      if (await floorAnswersFamily(uri, parsedFields.map((fields) => ({ ...fields, title: String(fields["title"] ?? uri) })), access, action.toBag, floorOf, floorTitles)) {
        return { uri, decision: "noop", reason: "floor-equal" };
      }
      // The ONE placement law (place-meme.ts): group · gate · land · tombstone, over a bag sink.
      // The gesture's Synced-tree hash rides as the base the gate merges against.
      // A FILE THAT NAMES NO BEGINNING REMOVES NOTHING: nobody knows whether its writer ever saw a section it leaves out, so that section stays.
      const said = { uri, text: carrierText, baseHash: carrier.syncedHash, hash: renderHash, ops: tw5.memeticOps(), ...(unattended ? { unattended } : {}), ...(carrier.syncedHash === null ? { keepAbsent: true } : {}) };
      const sink = bagMemeSink(access, action.toBag, action.changeId, o, { uri, floor: opts.floorCanon?.(action.toBag) ?? null });
      let placed = await placeMeme(said, sink);
      // THE FILE AND ITS PAGE BOTH MOVED: the file lands on the page it was drawn from, as a put that names its base does, and the store
      // merges it with what the page says now. The page's own render then parts from the file's, so the entry names no render.
      const merges = placed.decision === "conflict" && placed.reason === "both-moved" ? await drawnFrom(access, action.toBag, carrier) : null;
      if (merges !== null) {
        const { composite } = opts, floor = opts.floorCanon?.(action.toBag) ?? null, lower = composite.layerIndexOf(action.toBag) < 0 ? null : restsBeneath(composite, action.toBag);
        // WORDS THAT REST UNDER A MARK SPEAK (a-write-never-refuses-a-moved-page): the file cut a section a lower layer still holds.
        const covered: string[] = [];
        const beneath = async (title: string): Promise<boolean> => {
          const holds = lower === null || Boolean(floor?.read(title)) || await lower(title);
          if (holds && merges.editedSince(title)) covered.push(`${title}: the file cut this section, and words written into it since rest beneath the mark; lower the mark to bring them back`);
          return holds;
        };
        const at = await placeMeme(said, familyAt({ ...sink, readAt: merges.readAt, headsNow: merges.headsNow, beneath }, merges.heads));
        if (at.decision !== "conflict") placed = { ...at, warnings: [...at.warnings, ...covered] };
      }
      const side = (hash: string | undefined): Record<string, unknown> => merges === null ? recordsSide(hash) : { merged: true };
      // An `ingest` receipt carries the placement's warnings — the quoteblock floor's account of a fence
      // it laid, which a bag sink has no rail to raise. An `ingest` and a `noop` entry each carry the hash
      // of the render the records hold after the decision: the records side of the base the gesture pins.
      // A HELD FAMILY TURN NEVER PARKS THE WAVE: the carrier answers `owed` (the write stays queued behind the held turn and lands
      // when it settles) and the wave moves on to its next carrier, whatever family it holds.
      const keeps = placed.decision === "ingest" ? (placed.kept ?? []).map((title) => `${title}: the file leaves this section out and names no beginning, so the section stays and the house draws it back into the file; edit that file to take it out`) : [];
      if (placed.decision === "owed") { return { uri, decision: "owed", reason: placed.reason, root: placed.root, ...(placed.canonicalHash ? { canonicalHash: placed.canonicalHash } : {}) }; }
      return (
        placed.decision === "ingest"  ? withWarnings({ uri, decision: "ingest", grade: placed.grade, landed: placed.landed.length, tombstoned: placed.tombstoned, ...(placed.kept?.length ? { kept: placed.kept } : {}), ...side(placed.canonicalHash) }, [...placed.warnings, ...keeps]) :
        placed.decision === "noop"    ? { uri, decision: "noop", reason: placed.reason, ...side(placed.canonicalHash) } :
        placed.decision === "refuse"  ? { uri, decision: "refuse", grade: placed.grade, warnings: [...placed.warnings] } :
                                        { uri, decision: "conflict", reason: placed.reason, grade: placed.grade, warnings: [...placed.warnings] }
      );
    } else {
      // Native filetype: the echo gate (disk == last-projected) short-circuits
      // an unchanged carrier BEFORE any deserialize (the "zero deserialize" echo),
      // so it stays ahead of the gate call. The projector records the native body
      // hash in the Synced tree, so a re-ingest of an unprojected-back carrier reads
      // this echo. (`decideIngest` re-checks the echo cheaply; keeping it here spares
      // the deserialize.)
      // `digestsEqual` reads tagged digests only; a bare `carrier.syncedHash` never
      // short-circuits here and meets the gate.
      if (carrier.syncedHash !== null && digestsEqual(carrier.diskHash, carrier.syncedHash)) {
        return { uri, decision: "noop", reason: "disk-matches-synced" };
      }
      // The `.meta` sidecar merges OVER the deserialized record AFTER the deserialize — TW5's own
      // folder-loader law (`loadTiddlersFromFile`: `extend({}, tiddlers[0], metadata)`), so the
      // sidecar's `type` wins over the extension's registered type and a content carrier keeps its
      // type/tags/custom fields across a body-only edit. No base `title` is ever passed to the
      // deserialize: a DICTIONARY bundle (`.multids`) takes the base title as a member-title PREFIX
      // (boot.js:1719), which would corrupt every member. Titles come from the content; a title-less
      // SINGLE carrier falls back to the `lar:` URI below.
      const { fields: fieldsList, tear } = parse();
      const metaFields: Record<string, unknown> = carrier.meta ? { ...tw5.parseFields(carrier.meta) } : {};
      delete metaFields["title"];
      // A torn frame the registry held verbatim REFUSES here, before any record lands or tombstones: this door
      // has a refuse channel, and the hold would replace the family standing at the carrier's root.
      if (tear !== null) {
        return { uri, decision: "refuse", grade: "error", warnings: [`${uri}: torn frame refused — ${tear}`] };
      }
      if (carrier.meta && fieldsList.length > 0) fieldsList[0] = { ...fieldsList[0], ...metaFields };
      freshRecords = fieldsList.map((fields) => {
        const own = typeof fields["title"] === "string" ? (fields["title"] as string) : "";
        const record = { ...fields, title: own || uri };
        return tw5.ownWords?.(record) ?? record;
      });
      // A NATIVE CARRIER NEVER LANDS A FRAMED ROOT WHOLE. A record the registry read whose fields name the carrier type over a
      // framed body (a `.tid` header saying `type: text/memetic-wikitext+tiddlywiki`) refuses before anything lands: the meme
      // rides its own carrier, where its meta block names its fields and the placement splits it.
      const framedRoot = freshRecords.map((record) => framedRootOf(record)).find((root) => root !== null);
      if (framedRoot) {
        const reason = `framed-root-native: ${uri} reads through the ${carrier.ext || "native"} registry as the framed meme root ` +
          `${framedRoot}, which never lands whole; write it as a \`.mem\` carrier and its placement splits it`;
        return { uri, decision: "refuse", grade: "error", reason, warnings: [reason] };
      }
      const sessionForm = sessionFormRecord(uri, freshRecords.map((record) => String(record["title"] ?? uri)));
      if (sessionForm) { return sessionForm; }
      // Pack detection: any member whose title is NOT the carrier's own `lar:` URI
      // came from a bundle (the file's tiddlers self-title). Record the WHOLE
      // membership → the pack file path, so REPACK can re-collect it and the
      // projector suppresses per-member explosion. The path mirrors the disk
      // mirror-relative form (`<uri-path><ext>`), TW5-legible for the PR workflow.
      if (freshRecords.some((r) => r["title"] !== uri)) {
        const packPath = (uri.startsWith("lar:///") ? uri.slice("lar:///".length) : uri) + (carrier.ext || "");
        packInfo = { packPath, members: freshRecords.map((r) => String(r["title"])) };
      }

      // The native render congruence — records → the carrier text whose sha256 equals
      // `carrierHash(body, meta)` (the file-info BODY + `.meta`, the digest surface the
      // projector + echo gate share; `bag` excluded, `changeId` rides in meta, so a landed
      // record renders byte-identical to its disk twin). Shared by the single-carrier gate
      // AND the per-member pack gate — each member renders as its OWN single-carrier. `u`
      // selects the record to render (the carrier root, or a lone member); it steers only
      // the disk path, never the hashed body/meta.
      const nativeRender = (u: string, records: readonly Record<string, unknown>[]): string => {
        const c = tw5.renderCarrier(u, records.find((r) => r["title"] === u) ?? records[0]!);
        return c.metaBody === undefined ? c.body : `${c.metaBody}\n\n${c.body}`;
      };

      if (packInfo) {
        // A PACK reconciles PER MEMBER through the ONE three-way gate. Each member
        // runs the single-carrier triangle (echo · canonical-equivalent ·
        // conflict) at member grain, its content-hash the leg, REUSING `decideIngest` (no
        // new comparison logic). The aside hash map (`$:/config/OriginalTiddlerHashes`) holds
        // each member's last-synced content — the per-member merge base — SIBLING to the path
        // map, never fused in. A concurrent wiki-edit + disk-change on one member names WHICH
        // member conflicts; the rest flow. A `.multids` SHARED-field change reshapes every
        // member's render → flags all (broad, but right — a shared field touches each member's
        // carrier form).
        const provRec    = await readFromBag(access, action.toBag, ORIGINAL_TIDDLER_PATHS);
        const prevPaths  = parseProvenance(typeof provRec?.tiddler["text"] === "string" ? (provRec.tiddler["text"] as string) : undefined);
        const hashRec    = await readFromBag(access, action.toBag, ORIGINAL_TIDDLER_HASHES);
        const prevHashes = parseHashes(typeof hashRec?.tiddler["text"] === "string" ? (hashRec.tiddler["text"] as string) : undefined);

        const memberResults: Array<Record<string, unknown>> = [];
        const nextMemberHashes: Record<string, string> = {};
        const currentMemberTitles = new Set<string>(freshRecords.map((r) => String(r["title"])));
        let anyConflict = false;
        let landedCount = 0;
        let floorEqual = 0;

        for (const member of freshRecords) {
          const title = String(member["title"]);
          // The member's OWN single-carrier congruence: it deserializes to itself, renders
          // through the shared native render, declares ∅ structure, never grades.
          const memberOps: IngestOps<Record<string, unknown>> = {
            deserialize: () => ({ records: [member], diagnostics: [], declared: new Set<string>() }),
            render: nativeRender,
            declaredStructure: () => new Set<string>(),
            grade: () => "clean",
          };
          const memberDiskText = nativeRender(title, [member]);
          const memberDiskHash = renderHash(memberDiskText);
          const memberSynced   = hashOfMember(prevHashes, title) ?? null;   // the per-member merge base
          const currentRec     = await readFromBag(access, action.toBag, title);
          const memberCurrentHash = currentRec
            ? renderHash(nativeRender(title, [currentRec.tiddler as unknown as Record<string, unknown>]))
            : (memberSynced ?? "");   // no record → unmoved from base (fresh adoption / re-land, never phantom conflict)
          // WHAT "SAME" MEANS AT INGEST, at member grain: a member whose every field but the stamps equals the record the bag
          // holds writes nothing (its base stays as it stood), and one the bag holds nothing of, equal to the record the floor
          // answers beneath, writes nothing either. The ingest never mints a stamp: a landed member carries the file's own.
          const liveRec = currentRec !== null && !currentRec.meta?.deleted ? currentRec : null;
          if (liveRec !== null && sameButStamps(member, liveRec.tiddler as unknown as Record<string, unknown>)) {
            memberResults.push({ title, decision: "noop", reason: memberCurrentHash === memberDiskHash ? "canonical-equivalent" : "same-but-stamps" });
            nextMemberHashes[title] = memberSynced ?? memberCurrentHash;
            continue;
          }
          if (currentRec === null) {
            const floor = await floorOf(title);
            if (floor !== null && sameButStamps(member, floor.tiddler as unknown as Record<string, unknown>)) {
              memberResults.push({ title, decision: "noop", reason: "floor-equal" });
              floorEqual++;
              continue;
            }
          }
          const decision = decideIngest<Record<string, unknown>>({
            uri:               title,
            diskText:          memberDiskText,
            diskHash:          memberDiskHash,
            syncedHash:        memberSynced,
            currentRenderHash: memberCurrentHash,
            hash:              renderHash,
            ...(unattended ? { unattended } : {}),
            recordsAbsent:     currentRec === null,
          }, memberOps);
          if (decision.kind === "noop") {
            memberResults.push({ title, decision: "noop", reason: decision.reason });
            nextMemberHashes[title] = memberDiskHash;      // content settled — the base tracks disk
            continue;
          }
          if (decision.kind === "conflict") {
            // Surface, never overwrite: leave the record untouched and HOLD the standing base so
            // the conflict re-surfaces next scan (never a silent last-write-wins on this member).
            anyConflict = true;
            memberResults.push({ title, decision: "conflict", reason: decision.reason });
            // A `both-moved` conflict holds its base; a `no-base` one holds none, and none gets minted.
            if (memberSynced !== null) nextMemberHashes[title] = memberSynced;
            continue;
          }
          if (decision.kind === "refuse") {
            // Dormant for native (a native deserialize throws rather than grading); handled so
            // the shared shape stays total should a future native family grade its own faults.
            memberResults.push({ title, decision: "refuse", warnings: [...decision.warnings] });
            nextMemberHashes[title] = memberSynced ?? memberDiskHash;
            continue;
          }
          // ingest — the member's disk edit applies cleanly; land it under the changeId.
          await landInBag(access, action.toBag, { tiddler: member as LarTiddlerRecord["tiddler"], meta: {} }, action.changeId, o);
          // A pack's bytes never pass the carrier's reader, so a member that arrives fenced speaks through its own text.
          const fence = fencedFaults(title, String(member["text"] ?? ""));
          memberResults.push(withWarnings({ title, decision: "ingest" }, fence === null ? [] : [fence]));
          nextMemberHashes[title] = memberDiskHash;
          landedCount++;
        }

        // Members the re-ingest DROPPED from the file (in the prior membership, absent now)
        // tombstone — the aside path map alone holds a pack's prior membership (a pack's foreign-
        // titled members never nest under the carrier URI). A conflicted member stays a
        // CURRENT member → never dropped.
        const dropped = membersOfPack(prevPaths, packInfo.packPath).filter((t) => !currentMemberTitles.has(t));
        for (const t of dropped) await tombstoneIn(access, action.toBag, t, o);

        // Re-stamp BOTH sibling aside maps: membership (path) + per-member content-hash, each only where its words moved, so
        // an equal re-pour writes no change. A pack whose every member the floor answers, over a bag holding neither map,
        // writes neither: the floor answers it whole.
        const floorWhole = floorEqual === freshRecords.length && provRec === null && hashRec === null;
        const nextPaths = recordPack(prevPaths, packInfo.packPath, packInfo.members);
        const pathsText = serializeProvenance(nextPaths);
        if (!floorWhole && (provRec === null || provRec.meta?.deleted || provRec.tiddler["text"] !== pathsText)) {
          await landInBag(access, action.toBag, {
            tiddler: { title: ORIGINAL_TIDDLER_PATHS, type: "application/json", text: pathsText } as LarTiddlerRecord["tiddler"],
            meta: {},
          }, action.changeId, o);
        }
        const nextHashes = recordPackHashes(prevHashes, prevPaths, packInfo.packPath, nextMemberHashes);
        const hashesText = serializeHashes(nextHashes);
        if (!floorWhole && (hashRec === null || hashRec.meta?.deleted || hashRec.tiddler["text"] !== hashesText)) {
          await landInBag(access, action.toBag, {
            tiddler: { title: ORIGINAL_TIDDLER_HASHES, type: "application/json", text: hashesText } as LarTiddlerRecord["tiddler"],
            meta: {},
          }, action.changeId, o);
        }

        // The TOP-LEVEL decision names the whole file: a per-member conflict flips it to `conflict`, so the
        // still-conflicted member re-runs next scan while landed members echo-noop at member grain (the two gates nest:
        // outer whole-file, inner per-member); a file whose members all held still, with none dropped, reads `noop`.
        return ({
          uri,
          decision: anyConflict ? "conflict" : landedCount === 0 && dropped.length === 0 ? "noop" : "ingest",
          filetype: carrier.ext || "text/plain",
          pack: packInfo.packPath,
          landed: landedCount,
          tombstoned: dropped,
          members: memberResults,
        });
      }

      // A SINGLE native carrier runs the SAME `decideIngest` three-way gate a memetic carrier
      // does, parameterized by the NATIVE congruence (the shared `nativeRender` above IS the
      // `≈`). Native declares ∅ structure (the ahu-fidelity guard no-ops) and never grades
      // error (a native deserialize throws), so the gate's refuse + ahu legs ride dormant —
      // but native GAINS the conflict leg that forbids a silent last-write-wins overwrite over
      // a wiki-side edit.
      const nativeOps: IngestOps<Record<string, unknown>> = {
        deserialize: () => ({ records: freshRecords as ReadonlyArray<Record<string, unknown>>, diagnostics: [], declared: new Set<string>() }),
        render: nativeRender,
        declaredStructure: () => new Set<string>(),
        grade: () => "clean",
      };
      // The current render hash the gate compares against: the records' present carrier hash when
      // they hold this carrier, else the hash of NOTHING, as the memetic path reads an empty group. A
      // base never stands in for records that left: with no base the file lands as a fresh adoption
      // (rule 4½), and with a base the gate reads "the records moved" (they left) and stands off, so a
      // record a hand deleted never returns under a stale base.
      // A tombstoned record holds nothing live, as the memetic sink reads it: the carrier left.
      const held = await readFromBag(access, action.toBag, uri);
      const currentRec = held !== null && !held.meta?.deleted ? held : null;
      const currentRenderHash = currentRec
        ? renderHash(nativeRender(uri, [currentRec.tiddler as unknown as Record<string, unknown>]))
        : renderHash("");
      // WHAT "SAME" MEANS AT INGEST (operator, 2026-12-09): the hot TW5 stamps (`STAMP_FIELDS`: created, creator, modified,
      // modifier) merge last-writer-wins and never part a draft, so the compare reads every OTHER field. A file whose
      // non-stamp fields equal the record the bag holds writes nothing (a stamp-only difference included); one equal to the
      // record the floor answers beneath an empty bag writes nothing either, so a re-pour (a founding over the same tree)
      // leaves no live entry the floor already answers. A write that does land carries the file's own stamps, absent where
      // the file holds none: the ingest never mints one.
      if (freshRecords.length === 1 && freshRecords[0]!["title"] === uri) {
        const fileForm = stamplessRender(nativeRender, uri, freshRecords[0]!);
        if (currentRec !== null && stamplessRender(nativeRender, uri, currentRec.tiddler as unknown as Record<string, unknown>) === fileForm) {
          return { uri, decision: "noop", reason: currentRenderHash === renderHash(nativeRender(uri, freshRecords)) ? "canonical-equivalent" : "same-but-stamps", ...recordsSide(currentRenderHash) };
        }
        if (held === null) {
          const floor = await floorOf(uri);
          if (floor !== null && stamplessRender(nativeRender, uri, floor.tiddler as unknown as Record<string, unknown>) === fileForm) {
            return { uri, decision: "noop", reason: "floor-equal" };
          }
        }
      }
      const decision = decideIngest<Record<string, unknown>>({
        uri,
        diskText:          carrierText,
        diskHash:          carrier.diskHash,
        syncedHash:        carrier.syncedHash,
        currentRenderHash,
        hash:              renderHash,
        ...(unattended ? { unattended } : {}),
        recordsAbsent:     currentRec === null,
      }, nativeOps);
      if (decision.kind === "noop") {
        // The records already say what the disk says: their standing render names the base's records side. A render's
        // echo reads here, ahead of every rung, and settles the alerts its title raised.
        if (currentRec && renderedFromOf(currentRec.tiddler) !== null) await renderAlerts(String(currentRec.tiddler["title"] ?? uri), null, null);
        return { uri, decision: "noop", reason: decision.reason, ...(currentRec ? recordsSide(currentRenderHash) : {}) };
      }
      // ONLY THE RENDERER WRITES A RENDERED TIDDLER: a file over a standing render, or one whose records carry
      // `rendered-from`, lands nothing and answers `derived` on its rung, and the wave goes on.
      const standingRender = currentRec !== null && renderedFromOf(currentRec.tiddler) !== null;
      const renderRecord = standingRender
        ? currentRec!.tiddler as unknown as Record<string, unknown>
        : freshRecords.find((record) => renderedFromOf(record) !== null);
      if (renderRecord !== undefined) {
        const source = renderedFromOf(renderRecord)!;
        const title = String(renderRecord["title"] ?? uri);
        const rung = renderedRungOf(standingRender, await sourceStands(source));
        const warning = renderedRungWarning(rung, title, source);
        await renderAlerts(title, rung, warning);
        return withWarnings({ uri, decision: "derived", rung, source, reason: `${rung}: the render of "${source}"` }, warning === null ? [] : [warning]);
      }
      if (decision.kind === "refuse") {
        // Dormant for native today (deserialize throws rather than grading); handled so the
        // shared shape stays total should a future native family grade its own faults.
        return { uri, decision: "refuse", warnings: [...decision.warnings] };
      }
      if (decision.kind === "conflict") {
        // A plain page merges as a meme does: at the page its file was drawn from, where the layer still holds that version.
        const merges = decision.reason === "both-moved" && freshRecords.length === 1 && freshRecords[0]!["title"] === uri ? await drawnFrom(access, action.toBag, carrier) : null;
        const drawn = merges?.readAt(uri, merges.heads) ?? null;
        if (merges !== null && drawn !== null && carrier.syncedHash !== null && digestsEqual(renderHash(nativeRender(uri, [drawn])), carrier.syncedHash)) {
          await landInBag(access, action.toBag, { tiddler: freshRecords[0] as LarTiddlerRecord["tiddler"], meta: {} }, action.changeId, o, merges.heads);
          return withWarnings({ uri, decision: "ingest", filetype: carrier.ext || "text/plain", merged: true, landed: 1, tombstoned: [] }, parse().warnings);
        }
        return { uri, decision: "conflict", reason: decision.reason, filetype: carrier.ext || "text/plain", warnings: [conflictWhy(uri, decision.reason)] };
      }
      freshRecords = decision.records as Array<Record<string, unknown>>;
      receipt = withWarnings({ uri, decision: "ingest", filetype: carrier.ext || "text/plain", ...recordsSide(renderHash(decision.canonicalText)) }, parse().warnings);
    }

    const freshTitles = new Set<string>();
    for (const fields of freshRecords) {
      const title = typeof fields["title"] === "string" ? (fields["title"] as string) : "";
      if (!title) throw new Error(`INGEST: carrier ${uri} produced a record without a title`);
      const record: LarTiddlerRecord = { tiddler: fields as LarTiddlerRecord["tiddler"], meta: {} };
      await landInBag(access, action.toBag, record, action.changeId, o);
      freshTitles.add(title);
    }
    // ONE PAGE, ONE FILE: only a single native carrier lands here (a meme lands through `placeMeme`, a pack per member). Its file
    // holds its own text alone, so a section it calls rests in a file of its own and stays: this file's silence retires nothing.
    return { ...receipt, landed: freshTitles.size, tombstoned: [] };
  };
  // Whether a carrier reads its body at all: a re-link target, a kāpae-shadowed address, a session-form address and a
  // skinny handle each answer before any body resolves.
  const readsBody = (c: IngestAction["carriers"][number]): boolean =>
    !renameTargets.has(c.uri) && !shadowed.has(c.uri) && sessionFormRecord(c.uri, []) === null && !(c.skinny && c.textCid);
  // A CARRIER'S PARSE AND FLOOR, read in its own lane beside its body: the parse reads the text alone, and the floor beneath
  // answers each title it yields, so one hung floor read holds its own carrier and no other. A body the lane cannot parse,
  // or one the chain refuses before any parse (an oversized inline body, a pointer kind), reads nothing ahead: the chain
  // meets it in its own place, where `landCarrier` takes the same parse and its refusal answers there.
  const readAhead = async (c: IngestAction["carriers"][number], text: string): Promise<CarrierAhead | undefined> => {
    if (!CARRIER_SOH.test(text) && isOversizedBody(c.size ?? text.length)) return undefined;
    let parsed: ParsedCarrier;
    try { parsed = parseCarrier(text, c, tw5); } catch { return undefined; }
    const titles = new Set([c.uri, ...parsed.fields.map((fields) => typeof fields["title"] === "string" && fields["title"] !== "" ? fields["title"] as string : c.uri)]);
    const floor = new Map(await Promise.all([...titles].map(async (title) => [title, await opts.composite.getLive(title)] as const)));
    return { parsed, floor };
  };
  // THE WAVE'S CARRIERS. A body that rides a reference waits on the corpus CAS outside the write, `INGEST_BODIES_IN_FLIGHT`
  // of them at once (a count, never a clock), and reads its parse and floor ahead in the same lane, so one hung body or floor
  // read holds its own carrier and no other. Each carrier then decides
  // alone, in the order its body arrived: two carriers never interleave over a record they share (a pack's aside
  // maps, a family's tombstones). A throw admits no further carrier, and the wave answers only after every admitted carrier
  // settles, so nothing lands after the answer. The entries keep the wave's order.
  const entries: Array<Record<string, unknown>> = new Array(action.carriers.length);
  let writing: Promise<unknown> = Promise.resolve();
  let fault: { readonly error: unknown } | null = null;
  let next = 0;
  // THE WAVE LANDS WHERE DECIDING RESTS. A landing begins once no carrier decides and the host had its turn, so carriers that stand ready
  // leave together; what gets decided while a change lands leaves in the next. A carrier that waits on a body or a floor read holds only itself.
  let deciding = 0, landing: Promise<void> | null = null;
  const landsAtRest = (): void => {
    landing ??= (async () => {
      while (deciding === 0 && fault === null && wave.held.waits()) {
        await (opts.yieldHostTask ?? yieldToHost)();
        if (deciding === 0) await wave.held.land();
      }
    })().catch((error: unknown) => { fault ??= { error }; }).finally(() => { landing = null; });
  };
  const lane = async (): Promise<void> => {
    while (fault === null && next < action.carriers.length) {
      const i = next++;
      const sent = action.carriers[i]!;
      try {
        const body = readsBody(sent) ? await resolveCarrierText(sent, resolveByCid) : undefined;
        const ahead = body === undefined ? undefined : await readAhead(sent, body);
        deciding++;
        const decided = writing.then(() => fault === null ? landCarrier(sent, body, ahead) : null).finally(() => { deciding--; });
        writing = decided.catch(() => undefined);
        const entry = await decided;
        landsAtRest();
        if (entry !== null) entries[i] = entry;
      } catch (error) { fault ??= { error }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(INGEST_BODIES_IN_FLIGHT, action.carriers.length) }, lane));
  while (landing !== null) await landing;
  wave.held.ends();
  if (fault !== null) throw (fault as { readonly error: unknown }).error;
  await wave.held.land();
  // The heads after the wave's last change hold every page it landed, so each names them. A pointer and a pack name none.
  const heads = await landedHeads(access, action.toBag);
  results.push(...entries.map((entry) => entry["decision"] === "ingest" && entry["skinny"] !== true && entry["pack"] === undefined ? { ...entry, ...heads } : entry));

  // ── apply the re-links ───────────────────────────────────────────────────
  // A rename re-homes the vanished carrier's whole group to the new URI, PRESERVING each record's
  // change-id (the re-link, never a fresh create). Nothing here removes a carrier the wave only named gone.
  // ONE CHANGE LANDS EVERY MOVE OF THE WAVE: each family under its new titles with each record's change-id preserved (the re-link, never a
  // fresh create), every link this bag holds, and the forwarders. A section's old title RETRACTS TO ABSENT and raises no kāpae, so a lower
  // copy there falls through. A record another layer holds stays as it stands and counts, and the forwarder answers it.
  //
  // THE RENAME RUNS IN THE WIKI THAT HOLDS THE PAGE. Where this worker's wiki mounts the bag, its own engine reads the links and this
  // hand lands them. A bag reached by access alone (another face's layer, a bag no layer here mounts) shows its pages to no wiki in this
  // worker, so its records move under their new titles, every other link keeps its words, and `unfollowed` counts the records that still say an old title.
  if (renames.length > 0) {
    const moves: Move[] = [];
    for (const { fromUri, toUri } of renames) moves.push({ from: fromUri, to: toUri, family: familyTitles(await familyViewInBag(access, action.toBag, fromUri), fromUri) });
    const layer = opts.composite.storeForBag(action.toBag);
    const mounted = layer !== null && (action.face === undefined || wave.over === layer);
    const { caught, waiting } = mounted ? await tw5.relinks(moves, async () => { await layer.deliveriesQuiet?.(); })
      : { caught: new Map<string, Caught>(), waiting: new Set<string>() };
    const plain = (record: LarTiddlerRecord): Record<string, unknown> => structuredClone(record.tiddler) as Record<string, unknown>;
    const put = (fields: Record<string, unknown>, meta: NonNullable<LarTiddlerRecord["meta"]> = {}): LarTiddlerRecord =>
      ({ tiddler: fields as LarTiddlerRecord["tiddler"], meta: structuredClone(meta) });

    // THE WIKI SHOWS THE TOPMOST COPY, so the engine's words land only where this bag holds that copy; any other keeps its own.
    const family = new Set<string>();
    const moved: LarTiddlerRecord[] = [];
    for (const { from, to, family: titles } of moves) for (const title of titles) {
      const record = await readFromBag(access, action.toBag, title);
      if (!record) continue;
      const change = caught.get(title), shown = change !== undefined && !waiting.has(title) && (await opts.composite.resolveTopmost(title))?.bagId === action.toBag;
      family.add(title);
      moved.push(put(retitled(shown ? withCaught(plain(record), change, ["modified", "modifier"]) : plain(record), to + title.slice(from.length)), record.meta));
    }
    const relinked = new Map<string, LarTiddlerRecord>();
    const links = new Map<Move, number>(), unreachable = new Map<Move, number>();
    for (const [title, change] of caught) {
      if (family.has(title) || staysHome(title)) continue;
      const found = await opts.composite.resolveTopmost(title);
      if (!found || found.record.meta?.deleted || found.record.tiddler["plugin-type"] !== undefined) continue;
      const here = found.bagId === action.toBag && !waiting.has(title);
      if (here) relinked.set(title, put(withCaught(plain(found.record), change, ["modifier"]), found.record.meta));
      const count = here ? links : unreachable;
      for (const move of change.by) count.set(move, (count.get(move) ?? 0) + 1);
    }
    // A title one move leaves and another takes holds the arriving record, and no forwarder.
    const taken = new Set(moved.map((record) => String(record.tiddler.title)));
    const puts = [
      ...moved, ...relinked.values(),
      ...moves.filter((move) => family.has(move.from) && !taken.has(move.from))
        .map(({ from, to }) => put({ title: from, type: "text/vnd.tiddlywiki", text: forwarderText(to), "forward-to": to })),
    ];
    const landed = new Set(puts.map((record) => String(record.tiddler.title)));
    await writeFamilyIn(access, action.toBag, puts, o, [...family].filter((title) => !landed.has(title)));
    // The pages no wiki here reads, moved ones included, each by its own fields.
    const unread: Record<string, unknown>[] = mounted ? [] : moved.map((record) => ({ ...record.tiddler, title: "" }));
    if (!mounted) for (const title of await listLiveTitlesInBag(access, action.toBag)) {
      const record = family.has(title) || landed.has(title) || isEffectRecordUri(title) ? null : await readFromBag(access, action.toBag, title);
      if (record) unread.push({ ...record.tiddler, title: "" });
    }
    for (const move of moves) {
      const unfollowed = unread.filter((fields) => says(fields, move.from)).length;
      results.push({ uri: move.to, decision: "rename", from: move.from, relinked: move.family.filter((title) => family.has(title)).length,
        ...(links.has(move) ? { links: links.get(move) } : {}), ...(unreachable.has(move) ? { unreachable: unreachable.get(move) } : {}), ...(unfollowed > 0 ? { unfollowed } : {}) });
    }
  }

  const fresher = overrides ? await overrides.read() : [];
  return {
    sourceUri: action.sourceUri, toBag: action.toBag, changeId: action.changeId, roads: wave.roads,
    // THE WRITER'S PROVENANCE: a wave a watch read off disk names `disk`, beside the records it landed.
    ...(action.writer === "disk" ? { writer: "disk" } : {}),
    carriers: results,
    ...(fresher.length > 0 ? { fresherCanon: fresherSummary(fresher) } : {}),
    ...(deletionSummary ? { deletions: deletionSummary } : {}),
    ...(kapaeSummary ? { kapae: kapaeSummary } : {}),
    // THE WAVE'S HEADS: the target bag's document after every carrier of this wave landed. Entries that stay behind
    // the audit cap name no heads of their own; the gesture follows these through the view for them.
    ...(await landedHeads(access, action.toBag)),
  };
}

function origin(action: ResidencyAction): ChangeOrigin {
  return { kind: "lares-verb", requestId: action.requestId };
}

/**
 * The watch over one canon bag: canon under each working copy, read now, and the read after the wave. Null where the
 * bag names no canon bag, or its wiki holds no working layer this island reaches (a layer never minted shadows nothing).
 */
async function overrideWatch(access: BagAccess, canonBag: string): Promise<{ read(): Promise<FresherCanon[]> } | null> {
  const workingBag = workingLayerOfCanon(canonBag);
  if (workingBag === null) return null;
  const working = await access.read(workingBag).catch(() => null);
  const canon = await access.read(canonBag);
  if (!working || !canon) return null;
  const prior = await snapshotUnderOverrides(working, canon);
  if (prior.size === 0) return null;
  return { read: () => fresherAfterChange(canonBag, workingBag, working, canon, prior) };
}

/**
 * THE FORK STAMP FOR A DOOR THAT WRITES A WORKING LAYER'S OWN STORE, by the composite's rule (`override-base.ts`,
 * `CompositeStore._withOverrideBasesNow`): a record that names its own base, or a tombstone, passes untouched; a title the
 * working layer holds live keeps the base it named; any other title names the carrier identity of the live record the wiki's
 * canon bag holds (`canonOfWorkingLayer`, the bag the fresher read weighs it against). Where the working layer reads nothing
 * here the base stays unknown and the record lands unstamped. An instrument, never a gate.
 */
async function forkingOverrideBase(access: BagAccess, workingBag: string): Promise<(record: LarTiddlerRecord) => Promise<LarTiddlerRecord>> {
  const working = await access.read(workingBag).catch(() => null);
  const canonBag = canonOfWorkingLayer(workingBag);
  const canon = canonBag ? await access.read(canonBag).catch(() => null) : null;
  return async (record) => {
    if (!working || record.meta?.deleted === true || overrideBaseOf(record) !== null || floorBaseOf(record) !== undefined) return record;
    const title = String(record.tiddler.title);
    const held = await working.get(title);
    let marks: Record<string, string> | null = null;
    if (held && held.meta?.deleted !== true) { const base = overrideBaseOf(held); if (base !== null) marks = { [OVERRIDE_BASE_META]: base }; }
    else if (canon) {
      const lower = await canon.get(title);
      if (lower && lower.meta?.deleted !== true) marks = forkMarks(title, lower, canon.headsNow?.());
    }
    return marks === null ? record : { ...record, meta: { ...(record.meta ?? {}), ...marks } };
  };
}

/**
 * EACH SLOT BEGINS WHERE ITS FOLDER SAYS. A wave into a working layer that names the canon its folder lay over (`canonFloor`)
 * stands each new record naming the version that floor held under its title (`meta.floorBase`; null where it held none). Base, file and
 * the canon standing now then meet as in a standing house (`canon-under-edit.ts`): a slot nobody touched says canon's old words and
 * leaves. A title the layer already holds keeps the beginning it named. A floor nobody here can open stamps nothing, and says so.
 */
async function beginningAt(access: BagAccess, action: IngestAction, resolveByCid: ActionHandlerOptions["resolveByCid"]): Promise<BagAccess> {
  if (action.canonFloor === undefined || !isWorkingLayerBag(action.toBag)) return access;
  const cidOf = resolveByCid ? await floorCidsAt(action.canonFloor, resolveByCid) : null;
  if (cidOf === null) {
    console.warn(`[ingest] ${action.sourceUri} lay over canon ${action.canonFloor.slice(0, 12)}…, which rests in no store here: its files take today's canon as their beginning`);
    return access;
  }
  const working = await access.read(action.toBag).catch(() => null);
  const stamp = async (r: LarTiddlerRecord): Promise<LarTiddlerRecord> => {
    if (r.meta?.deleted === true || floorBaseOf(r) !== undefined) return r;
    const held = await working?.get(String(r.tiddler.title));
    return held && held.meta?.deleted !== true ? r : { ...r, meta: { ...(r.meta ?? {}), [FLOOR_BASE_META]: cidOf(String(r.tiddler.title)) } };
  };
  return {
    read: (bag) => access.read(bag),
    causesOf: (bag) => access.causesOf(bag),
    write: async (bag) => {
      const store = await access.write(bag);
      if (!store || bag !== action.toBag) return store;
      return new Proxy(store, {
        get(target, prop, receiver) {
          if (prop === "put") return async (record: LarTiddlerRecord, ...rest: [ChangeOrigin, ...unknown[]]) => (target.put as (...a: unknown[]) => Promise<void>)(await stamp(record), ...rest);
          if (prop === "writeFamily" && typeof target.writeFamily === "function") {
            return async (puts: readonly LarTiddlerRecord[], ...rest: unknown[]) => (target.writeFamily as (...a: unknown[]) => Promise<void>)(await Promise.all(puts.map(stamp)), ...rest);
          }
          const v = Reflect.get(target, prop, receiver) as unknown;
          return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
        },
      });
    },
  };
}

/** The page an override-bases listing answers: the outcome carries at most 32 entries of an array. */
export const OVERRIDE_BASES_PAGE = 32;

/**
 * THE OVERRIDE-BASES READ — every working copy of one layer (`bag`, `lar:///ha.ka.ba/wikis/<slug>/working`) that names the
 * canon record it forked from (its carrier identity), by title, a page at a time (`after` the title the page before ended on). An export reads it
 * to carry each base beside the file, since a base rides the meta envelope and never projects. It reads alone.
 */
export function makeOverrideBasesReactor(opts: ActionHandlerOptions): VerbReactor {
  return async (args, ctx) => {
    const bag = typeof args["bag"] === "string" ? args["bag"] : "";
    if (!isWorkingLayerBag(bag)) return { ok: false, refusal: "override-bases-incomplete", why: "override-bases names a working layer (`bag`: lar:///ha.ka.ba/wikis/<slug>/working)" };
    const proof = await ctx.cap("read", bag);
    if (!proof.ok) throw new VerbRefusal("cap-denied", `cap-denied: read on ${bag} required (${proof.reason ?? "no reason"})`);
    const working = await makeBagAccess(opts).read(bag).catch(() => null);
    const entries: Array<{ title: string; base: string }> = [];
    if (working) {
      for (const title of await working.listVisible()) {
        if (isEffectRecordUri(title)) continue;
        const base = overrideBaseOf(await working.get(title));
        if (base !== null) entries.push({ title, base });
      }
    }
    entries.sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
    const after = typeof args["after"] === "string" ? args["after"] : null;
    const behind = after === null ? entries : entries.filter((r) => r.title > after);
    const taken = behind.slice(0, OVERRIDE_BASES_PAGE);
    const next = behind.length > taken.length ? taken[taken.length - 1]!.title : null;
    return { ok: true, bag, bases: taken, count: entries.length, next };
  };
}

/** The instrument's reading as an outcome names it: the count beside the titles (the outcome caps entries past 32). */
function fresherSummary(fresher: readonly FresherCanon[]): Record<string, unknown> {
  return { working: fresher[0]!.working, titles: fresher.map((f) => f.title), count: fresher.length };
}

/** Read a bag's OWN Manifestation of title (or null if absent / bag unreachable). */
/** Whether the bag holds a live record under `title` (a tombstone holds none). */
async function holdsRecord(access: BagAccess, bag: string, title: string): Promise<boolean> {
  const record = await readFromBag(access, bag, title);
  return record !== null && record.meta?.deleted !== true;
}

/** The carrier with its HEAD base set down: it weighs as one that holds no base. */
function dropHeadBase(carrier: IngestAction["carriers"][number]): IngestAction["carriers"][number] {
  const { headBase: _head, ...rest } = carrier;
  return { ...rest, syncedHash: null };
}

async function readFromBag(access: BagAccess, fromBag: string, title: string): Promise<LarTiddlerRecord | null> {
  const store = await access.read(fromBag);
  return store ? store.get(title) : null;
}

/** Write a record directly into the target bag's store. Fails loud when the bag
 *  has no writable store (no silent fall-through to the default writable). */
async function writeIn(access: Pick<BagAccess, "write">, bag: string, record: LarTiddlerRecord, o: ChangeOrigin, base?: readonly string[]): Promise<void> {
  const store = await access.write(bag);
  if (!store) throw new Error(`action-handler: target bag "${bag}" unreachable — no writable store (no silent misroute).`);
  await store.put(record, o, base ? { base } : undefined);
}

/** Write whole families into the target bag's store as ONE change where the store writes atomically
 *  (`writeFamily`), `retracts` leaving to absent and `tombstones` to a kāpae hide beside them; a store that holds no family write takes them one by one, in order. Fails
 *  loud when the bag has no writable store. */
async function writeFamilyIn(access: BagAccess, bag: string, records: readonly LarTiddlerRecord[], o: ChangeOrigin, retracts: readonly string[] = [], tombstones: readonly string[] = [], base?: readonly string[]): Promise<void> {
  const store = await access.write(bag);
  if (!store) throw new Error(`action-handler: target bag "${bag}" unreachable — no writable store (no silent misroute).`);
  if (typeof store.writeFamily === "function") { await store.writeFamily(records, tombstones, o, retracts.length > 0 || base ? { ...(retracts.length > 0 ? { retracts } : {}), ...(base ? { base } : {}) } : undefined); return; }
  for (const record of records) await store.put(record, o, base ? { base } : undefined);
  for (const title of tombstones) await store.tombstone(title, o);
  for (const title of retracts) await store.remove(title, o);
}

/** Tombstone (KĀPAE hide — shadows lower bags) a title in the bag's own store.
 *  For deliberate deletes (DELETE/DROP/CLEAR). Fails loud when unreachable. */
async function tombstoneIn(access: BagAccess, bag: string, title: string, o: ChangeOrigin): Promise<void> {
  const store = await access.write(bag);
  if (!store) throw new Error(`action-handler: target bag "${bag}" unreachable — cannot tombstone (no silent misroute).`);
  await store.tombstone(title, o);
}

/** Tombstone a family's titles as ONE change where the bag's document writes atomically; title by title where it cannot. */
async function tombstoneFamilyIn(access: BagAccess, bag: string, titles: readonly string[], o: ChangeOrigin): Promise<void> {
  const store = await access.write(bag);
  if (!store) throw new Error(`action-handler: target bag "${bag}" unreachable — cannot tombstone (no silent misroute).`);
  if (titles.length > 1 && typeof store.writeFamily === "function") { await store.writeFamily([], titles, o); return; }
  for (const title of titles) await store.tombstone(title, o);
}

/** HARD-remove (ABSENT — falls through to a lower bag) a title in the bag's own
 *  store, NOT a kāpae tombstone. The retract a MOVE source uses so a canonical
 *  copy beneath surfaces (residency-model anti-pattern #3). Fails loud unreachable. */
async function removeIn(access: BagAccess, bag: string, title: string, o: ChangeOrigin): Promise<void> {
  const store = await access.write(bag);
  if (!store) throw new Error(`action-handler: target bag "${bag}" unreachable — cannot remove (no silent misroute).`);
  await store.remove(title, o);
}

/** Copy a record into the target bag preserving change-id (Anti-pattern #1 defense). */
/** The bag skin of `MemeSink` — `placeMeme` over one bag's store, stamping the change origin. `bag`
 *  is user space: a read hands the record's fields back whole. */
function bagMemeSink(access: BagAccess, bag: string, changeId: string, o: ChangeOrigin, over?: { readonly uri: string; readonly floor: FloorBag | null }): MemeSink {
  // THE OVERLAY READS THROUGH TO THE FLOOR (the-floor): a canon bag's live document holds only what someone changed, so the
  // carrier's family members it holds none of answer from the floor beneath, whole. A member the overlay tombstoned stays gone.
  const floor = over?.floor ?? null;
  const ofFamily = (title: string): boolean => over !== undefined && (title === over.uri || title.startsWith(`${over.uri}#`));
  const fromFloor = (title: string): TiddlerFields | undefined =>
    floor && ofFamily(title) ? floor.read(title)?.tiddler as unknown as TiddlerFields | undefined : undefined;
  const read = async (title: string): Promise<TiddlerFields | undefined> => {
    const own = await readFromBag(access, bag, title);
    return own !== null ? own.tiddler as unknown as TiddlerFields : fromFloor(title);
  };
  return {
    titles: async (under) => {
      const live = await listLiveTitlesInBag(access, bag, under);
      if (!floor) return live;
      const seen = new Set(live);
      const beneath: string[] = [];
      for (const title of floor.titles()) {
        if (seen.has(title) || !ofFamily(title)) continue;
        if (await readFromBag(access, bag, title) === null) beneath.push(title);
      }
      return [...live, ...beneath];
    },
    read,
    land:      (fields) => landInBag(access, bag, { tiddler: fields as LarTiddlerRecord["tiddler"], meta: {} }, changeId, o),
    tombstone: (title) => tombstoneIn(access, bag, title, o),
    tombstoneFamily: (titles) => tombstoneFamilyIn(access, bag, titles, o),
    // A FILE LANDS AS ONE CHANGE, so an island that hears its page finds its sections standing too. A member the file never moved
    // stays out of the change: a second write of the same words would drop the stamp that names the bag the member answers from.
    landFamily: async (records, leaving, _message, base, retracts = []) => {
      // Records that name a base come compared against it (`familyAt`).
      const stood = base ? [] : await Promise.all(records.map((fields) => read(String(fields.title))));
      const moving = records.filter((fields, at) => base !== undefined || !saysTheSame(stood[at], fields)).map((fields) => ({ tiddler: { ...fields } as LarTiddlerRecord["tiddler"], meta: { changeId } }));
      if (moving.length > 0 || leaving.length > 0) await writeFamilyIn(access, bag, moving, o, retracts, leaving.filter((title) => !retracts.includes(title)), base);
    },
  };
}

/**
 * TWO RECORDS READ AS THE SAME where every field but the hot stamps (`STAMP_FIELDS`) compares equal, each in the form TW5's
 * `isEqual` reads it (`compareValue`: an instant by its time, a members field by its list), never by bytes.
 */
function sameButStamps(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const fieldsOf = (r: Record<string, unknown>): string[] => Object.keys(r).filter((k) => !STAMP_FIELDS.has(k) && r[k] !== undefined).sort();
  const fa = fieldsOf(a), fb = fieldsOf(b);
  if (fa.length !== fb.length || fa.some((k, i) => k !== fb[i])) return false;
  return fa.every((k) => JSON.stringify(compareValue(k, a[k], a)) === JSON.stringify(compareValue(k, b[k], b)));
}

/** A value read once, on first ask. */
function lazyOnce<T>(read: () => Promise<T>): () => Promise<T> {
  let held: Promise<T> | null = null;
  return () => (held ??= read());
}

/**
 * THE FLOOR ANSWERS A MEME'S FAMILY: the bag holds none of its records, the floor answers each with every field but the stamps
 * equal, and the floor holds no other slot under its root that the file's family would leave. A founding's re-pour of such a
 * meme writes nothing.
 */
async function floorAnswersFamily(
  uri: string, family: ReadonlyArray<Record<string, unknown>>, access: BagAccess, bag: string,
  floorOf: (title: string) => Promise<LarTiddlerRecord | null>, visible: () => Promise<string[]>,
): Promise<boolean> {
  if (family.length === 0) return false;
  for (const record of family) if (await readFromBag(access, bag, String(record["title"])) !== null) return false;
  for (const record of family) {
    const floor = await floorOf(String(record["title"]));
    if (floor === null || !sameButStamps(record, floor.tiddler as unknown as Record<string, unknown>)) return false;
  }
  const root = rootAddressOf(uri);
  const titles = new Set(family.map((record) => String(record["title"])));
  for (const title of await visible()) if ((title === root || title.startsWith(`${root}#`)) && !titles.has(title)) return false;
  return true;
}

/** A record's carrier render with the hot stamps (`STAMP_FIELDS`) left out: the form two records compare by at ingest. */
function stamplessRender(render: (uri: string, records: readonly Record<string, unknown>[]) => string, uri: string, record: Record<string, unknown>): string {
  return render(uri, [withoutStamps(record)]);
}

async function landInBag(
  access: Pick<BagAccess, "write">,
  toBag: string,
  source: LarTiddlerRecord,
  changeId: string,
  o: ChangeOrigin,
  base?: readonly string[],
): Promise<void> {
  const record: LarTiddlerRecord = {
    // Residency rides the destination doc itself: the store fires every change with its own bag on
    // the ENVELOPE, and the shore's landing book holds it on the wiki side. `bag` is the
    // author's field and travels whole. Cross-bag = cross-doc, so the spread clones into a foreign
    // doc cleanly (no same-doc aliasing).
    tiddler: { ...source.tiddler },
    meta: { ...(source.meta ?? {}), changeId },
  };
  await writeIn(access, toBag, record, o, base);
}

/**
 * THE CHANGE-ID NAMES A TITLE'S LINEAGE. A transfer (ADD, COPY, a live MOVE) carries the SOURCE record's
 * id onto the destination: "same change, different bag". The gesture's own id names the ACT and rides the
 * receipt and the effect record. A source that carries no id takes the gesture's as its first.
 */
function lineageOf(source: LarTiddlerRecord, gestureChangeId: string): string {
  const own = source.meta?.changeId;
  return typeof own === "string" && own !== "" ? own : gestureChangeId;
}

/** A private layer keeps its local names when a record travels outward. */
function transferRecord(source: LarTiddlerRecord, from: string, to: string): LarTiddlerRecord {
  const owner = (bag: string): string | null => {
    if (isFaceOwnedLayer(bag)) return "daemon";
    return /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\/personal$/.exec(bag)?.[1] ?? null;
  };
  const sourceOwner = owner(from);
  if (sourceOwner === null || sourceOwner === owner(to)) return source;
  const { creator: _creator, modifier: _modifier, ...tiddler } = source.tiddler;
  return { ...source, tiddler };
}

/** Whose words a crossing's draft holds: a promoted copy's own, or the ones a copy landed over. */
const PROMOTED = "a copy promoted after canon changed", COVERED = "the page as it stood before a copy landed";

/** A draft an act stood up, for its answer: the page, the draft, the fields that clashed, and the layer it rests in. */
export interface StoodDraft { readonly title: string; readonly draft: string; readonly fields: string; readonly bag: string }

/** What one copy brings to the bag it enters: the record that lands, the heads it meets there, and a draft of the words that clashed with the bag it rests in. */
interface Crossing { readonly record: LarTiddlerRecord; readonly base?: readonly string[] | undefined; readonly draft?: { readonly record: LarTiddlerRecord; readonly home: string } }

/**
 * A COPY MEETS WHAT ITS TARGET SAYS NOW. A page of a wiki's working layer names the version of that wiki's own canon it began from
 * (`override-base.ts`), so a promotion weighs the two. Where canon still says that, the copy lands whole. Where canon moved, that
 * beginning weaves the two (`floorMerge`): a place both changed keeps canon's words, and the copy's stand in a draft. Where nobody can
 * open the beginning, every field that differs stands in the draft.
 * CANON COPIED DOWN INTO ITS OWN WORKING LAYER NAMES THAT CANON AS ITS BEGINNING. A later copy over words a hand has saved since weaves from
 * there. A place both changed takes canon's, as the copying hand asked, and the words it covers wait in a draft.
 * A copy from any other layer, another wiki's working layer among them, names no beginning in its target. It lands as its hand asked,
 * and the words it covers stand in a draft in the target's own wiki: a page copied again and again still takes each new word.
 */
async function crossingOf(access: Pick<BagAccess, "read" | "write">, from: string, to: string, brought: LarTiddlerRecord): Promise<Crossing> {
  const canon = await access.read(to), title = String(brought.tiddler.title);
  const beneath = from === canonOfWorkingLayer(to) ? await access.read(from) : null, heads = beneath?.headsNow?.(), source = await beneath?.get(title);
  // The mark names words the source still says: a page that moved while the act read it leaves unmarked, as a copy with no beginning.
  const marks = source && basesEqual(carrierHashOf(source.tiddler), carrierHashOf(brought.tiddler)) ? forkMarks(title, source, heads) : null;
  const copy: LarTiddlerRecord = marks ? { ...brought, meta: { ...(brought.meta ?? {}), ...marks } } : brought;
  const base = canon?.headsNow?.() ?? undefined, stands = canon ? await canon.get(title) : null;
  if (!canon || !stands || stands.meta?.deleted === true) return { record: copy };
  const now = carrierHashOf(stands.tiddler), said = carrierHashOf(copy.tiddler);
  if (basesEqual(now, said)) return { record: copy, base };
  const named = sha256HexBytesSync(new TextEncoder().encode(JSON.stringify([said, now])));
  const draftBy = (who: string, merge: FloorMerge): LarTiddlerRecord =>
    ({ tiddler: { ...floorDraftOf(title, merge).tiddler, title: clashDraftTitle(title, who, named), "lar-conflict-actor": who } });
  if (canonOfWorkingLayer(from) !== to) {
    const wiki = workingLayerOfCanon(to), home = wiki !== null && await access.write(wiki).catch(() => null) ? wiki : to;
    const began = beneath && marks ? beganFrom(stands, beneath) : null;
    if (began) {
      const merge = floorMerge(title, began, stands, copy), record = { ...copy, tiddler: merge.merged as LarTiddlerRecord["tiddler"] };
      return merge.conflicts.length === 0 ? { record, base } : { record, base, draft: { record: draftBy(COVERED, merge), home } };
    }
    const { set, gone } = movedFields(stands, copy).fields;
    const conflicts = [...Object.keys(set).filter((key) => Object.hasOwn(stands.tiddler, key)), ...gone].filter((key) => key !== "title" && !STAMP_FIELDS.has(key));
    if (conflicts.length === 0) return { record: copy };
    return { record: copy, draft: { record: draftBy(COVERED, { merged: copy.tiddler, conflicts, ours: stands.tiddler, settlesToTheirs: false }), home } };
  }
  if (basesEqual(now, overrideBaseOf(copy))) return { record: copy, base };
  const merge = floorMerge(title, beganFrom(copy, canon), copy, stands), record = { ...copy, tiddler: merge.merged as LarTiddlerRecord["tiddler"] };
  return merge.conflicts.length === 0 ? { record, base } : { record, base, draft: { record: draftBy(PROMOTED, merge), home: from } };
}

/**
 * EVERY COPY CROSSES BY ONE ROAD (ADD, COPY, MOVE, a whole layer). The drafts stand first: where one
 * cannot be written the act stops there, with nothing landed and every copy still in its layer. Each record keeps its own change-id (its
 * lineage); the gesture's id names the act. Answers the drafts that stood up.
 */
export async function carryOver(access: Pick<BagAccess, "read" | "write">, action: { readonly fromBag: string; readonly toBag: string; readonly changeId: string }, copies: ReadonlyMap<string, LarTiddlerRecord>, o: ChangeOrigin): Promise<{ drafts?: StoodDraft[] }> {
  const { fromBag, toBag, changeId } = action, crossings: Crossing[] = [], drafts: StoodDraft[] = [];
  for (const copy of copies.values()) crossings.push(await crossingOf(access, fromBag, toBag, transferRecord(copy, fromBag, toBag)));
  for (const { draft } of crossings) if (draft) {
    await writeIn(access, draft.home, draft.record, o);
    const { tiddler } = draft.record;
    drafts.push({ title: String(tiddler["draft.of"]), draft: String(tiddler.title), fields: String(tiddler["lar-conflict-fields"]), bag: draft.home });
  }
  for (const { record, base } of crossings) await landInBag(access, toBag, record, lineageOf(record, changeId), o, base);
  return drafts.length > 0 ? { drafts } : {};
}

async function executeAdd(action: AddAction, access: BagAccess): Promise<Record<string, unknown>> {
  const source = await readFromBag(access, action.fromBag, action.title);
  if (!source) throw new Error(`ADD: source bag ${action.fromBag} does not hold ${action.title}`);
  const drafts = await carryOver(access, action, new Map([[action.title, source]]), origin(action));
  return { title: action.title, fromBag: action.fromBag, toBag: action.toBag, changeId: action.changeId, ...drafts };
}

async function executeCopy(action: CopyAction, access: BagAccess): Promise<Record<string, unknown>> {
  const source = await readFromBag(access, action.fromBag, action.title);
  if (!source) throw new Error(`COPY: source bag ${action.fromBag} does not hold ${action.title}`);
  // A slot copies only with the root that holds it: a lone slot would land rootless in the target.
  const read = consequence(await familyViewInBag(access, action.fromBag, action.title), { kind: "copy", title: action.title, toBag: action.toBag });
  if (read.refusals.some((r) => r.code === "slot-without-root")) throw new SlotWithoutRootRefusal("COPY", action.title, read.family);
  const drafts = await carryOver(access, action, new Map([[action.title, source]]), origin(action));
  return { title: action.title, fromBag: action.fromBag, toBag: action.toBag, changeId: action.changeId, mode: "overwrite", ...drafts };
}

/**
 * A FAMILY IN ONE BAG, read by the one family law (`@lararium/mesh/family`): a carrier rests as a root and
 * the component slots its parent edges and `kahea` calls name. Residency acts that touch a carrier carry
 * the whole family, so a slot never orphans from its root. The view names the live titles under the root address and
 * reads the records the address grammar lets a component hold: the title, its root address, and each
 * `<root>#…` title. A `<root>/path` title stands as its own meme and never joins.
 */
async function familyViewInBag(access: BagAccess, bag: string, title: string, titles?: readonly string[]): Promise<FamilyView> {
  const address = rootAddressOf(title);
  const live = (titles ?? await listLiveTitlesInBag(access, bag, address)).filter((t) => !isEffectRecordUri(t));
  const prefix = `${address}#`;
  const records = new Map<string, Record<string, unknown>>();
  for (const t of live) {
    if (t !== title && t !== address && !t.startsWith(prefix)) continue;
    const rec = await readFromBag(access, bag, t);
    if (rec && !rec.meta?.deleted) records.set(t, rec.tiddler as unknown as Record<string, unknown>);
  }
  return familyViewOf(() => live, (t) => records.get(t));
}

/** The record under a title and every component beneath it. A bag may hold an edited section while its root rests in canon: the titles under the address then name it. */
function familyTitles(view: FamilyView, title: string): string[] {
  return view.read(title) !== undefined ? componentsBeneath(view, title) : looseUnder(view, title);
}

/**
 * A TOMBSTONED FAMILY. A dead record carries no edge to read, so the address grammar alone names what
 * composed onto it: the title and each `<title>#…` title. A `<title>/path` title never joined it.
 */
function tombstonedFamily(titles: readonly string[], title: string): string[] {
  return titles.filter((t) => t === title || t.startsWith(`${title}#`));
}

export class SlotWithoutRootRefusal extends Error {
  readonly code = "SLOT_WITHOUT_ROOT";
  constructor(verb: string, title: string, root: string | null) {
    super(`slot-without-root: ${verb}: ${title} names a slot${root ? ` of ${root}` : ""}; a slot moves only with the root that holds it. Name the root${root ? ` (${root})` : ""} and its whole family follows.`);
    this.name = "SlotWithoutRootRefusal";
  }
}

async function executeMove(action: MoveAction, access: BagAccess): Promise<Record<string, unknown>> {
  const o = origin(action);
  // A bag never moves a title onto itself: landing and then retracting in one bag would delete the title.
  if (action.fromBag === action.toBag) throw new MoveWithinOneBagRefusal(action.title ?? "(the whole layer)", action.fromBag);
  if (action.title === undefined) return executeLayerMove(action, access, o);
  const rootRecord = await readFromBag(access, action.fromBag, action.title);
  if (rootRecord?.meta?.deleted) {
    // THE TOMBSTONE ROAD. The source record stands as a tombstone, so the move carries the delete down.
    // Everything gets read and refused BEFORE the first write: both bags must take a write, and the
    // target must hold the title (or the hand must have asked for a shadow).
    const sourceStore = await access.write(action.fromBag);
    if (!sourceStore) throw new Error(`MOVE: source bag "${action.fromBag}" unreachable — cannot retract its tombstone (no silent misroute).`);
    const targetRecord = await readFromBag(access, action.toBag, action.title);
    const targetHoldsTitle = targetRecord !== null && targetRecord.meta?.deleted !== true;
    if (!targetHoldsTitle && action.shadow !== true) throw new TombstoneTargetHoldsNothingRefusal(action.title, action.toBag);
    // The family reads from the SOURCE: the title's own tombstone plus every tombstone of its group there
    // (a store that lists none answers the title alone plus each group member the target holds live).
    const lister = (await access.read(action.fromBag)) as (LarTiddlerStore & { listTombstoned?: () => string[] }) | null;
    const sourceTombstones = typeof lister?.listTombstoned === "function"
      ? tombstonedFamily(lister.listTombstoned().filter((t) => !isEffectRecordUri(t)), action.title)
      : [];
    const family = new Set<string>([action.title, ...sourceTombstones]);
    if (typeof lister?.listTombstoned !== "function") {
      for (const t of tombstonedFamily((await listLiveTitlesInBag(access, action.toBag)).filter((x) => !isEffectRecordUri(x)), action.title)) {
        if ((await readFromBag(access, action.fromBag, t))?.meta?.deleted) family.add(t);
      }
    }
    // A member's delete takes place where the target holds that member; under a shadow ask every member
    // lands. A member the target does not hold stays a tombstone in the source and the answer names it.
    const carried: string[] = [];
    const left: string[] = [];
    for (const t of family) {
      if (t === action.title || action.shadow === true) { carried.push(t); continue; }
      const held = await readFromBag(access, action.toBag, t);
      if (held !== null && held.meta?.deleted !== true) carried.push(t); else left.push(t);
    }
    // A MARK MAKES NO DRAFT: the target's words rest beneath it, whatever they say by now, and the answer names each page that holds some.
    const beneath: string[] = [];
    for (const t of carried) { const held = await readFromBag(access, action.toBag, t); if (held && held.meta?.deleted !== true) beneath.push(t); }
    for (const t of carried) await tombstoneIn(access, action.toBag, t, o);
    for (const t of carried) await removeIn(access, action.fromBag, t, o);
    return {
      title: action.title, fromBag: action.fromBag, toBag: action.toBag, changeId: action.changeId,
      moved: carried.length, carried: "tombstone", shadow: action.shadow === true && !targetHoldsTitle,
      ...(beneath.length > 0 ? { beneath } : {}),
      ...(left.length > 0 ? { left, note: `the target holds no record for ${left.length} tombstoned member(s) of this title's group; each stays a tombstone in ${action.fromBag}` } : {}),
    };
  }
  if (action.shadow === true) throw new ShadowRequiresTombstoneRefusal(action.title);
  // Family MOVE: a MOVE of a carrier root carries its WHOLE family (the root and its component slots, by
  // the one family law), so promotion publishes a meme entire and never orphans a slot from its root
  // (#shore-law). The consequence names what moves: a slot subject refuses (`slot-without-root`: the
  // caller names the root), and a `root/path` title stands as its own meme and stays.
  const read = consequence(await familyViewInBag(access, action.fromBag, action.title), { kind: "move", title: action.title, toBag: action.toBag });
  if (read.refusals.some((r) => r.code === "slot-without-root")) throw new SlotWithoutRootRefusal("MOVE", action.title, read.family);
  const group = read.acts.filter((entry) => entry.act === "put").map((entry) => entry.title);
  if (group.length === 0) throw new Error(`MOVE: source bag ${action.fromBag} does not hold ${action.title}`);
  // Order: land the whole group first, then tombstone the source group. If a
  // land fails, the source stays intact (no orphaned deaccession); a tombstone
  // failure after land surfaces the error (the atomicity gap stands: a landed
  // group is not rolled back).
  const landed = new Map<string, LarTiddlerRecord>();
  for (const t of group) {
    const source = await readFromBag(access, action.fromBag, t);
    if (!source) continue;
    landed.set(t, source);
  }
  const drafts = await carryOver(access, action, landed, o);
  const { moved, kept } = await leaveSource(access, action.fromBag, landed, o);
  return { title: action.title, fromBag: action.fromBag, toBag: action.toBag, changeId: action.changeId, moved, ...(kept > 0 ? { kept } : {}), ...drafts };
}

/**
 * THE MOVED RECORDS LEAVE THEIR SOURCE. Each retracts to absent, never a kāpae: a move relocates, so the title falls through to where the
 * record now rests below. A WRITE THAT LANDS ON THE SOURCE AFTER ITS RECORD'S LANDING IS NEVER LOST: a record leaves only while it still
 * holds the fields that landed (the store tests and removes in one change). One another hand wrote or deleted since stays where it
 * stands, above the landed copy, for the next promotion, and the answer counts it kept.
 */
async function leaveSource(access: BagAccess, bag: string, landed: ReadonlyMap<string, LarTiddlerRecord>, o: ChangeOrigin): Promise<{ moved: number; kept: number }> {
  const source = await access.write(bag);
  if (!source) throw new Error(`action-handler: target bag "${bag}" unreachable — cannot remove (no silent misroute).`);
  let moved = 0, kept = 0;
  for (const [title, record] of landed) {
    await source.remove(title, o, { only: record });
    if ((await source.get(title)) === null) moved++; else kept++;
  }
  return { moved, kept };
}

/**
 * THE LAYER MOVE: a MOVE naming the two bags and no title promotes the WHOLE source layer, every live title it holds,
 * into the target in one act (W27: a write lands on a working layer, and canon takes it by promotion). A seed that
 * LOADed a holding onto a wiki's working layer cannot name what landed (the answer rides bounded; a memetic record
 * takes its name from its head), so promotion names the layer, never a list. Order as the titled road keeps it: every
 * title lands first, then each retracts (hard-remove, never a tombstone, so canon shows through below). The answer
 * names the bags and the count; the titles ride the effect records and the dry run's projection, never a list here.
 */
async function executeLayerMove(action: MoveAction, access: BagAccess, o: ChangeOrigin): Promise<Record<string, unknown>> {
  const titles = (await listLiveTitlesInBag(access, action.fromBag)).filter((t) => !isEffectRecordUri(t));
  const landed = new Map<string, LarTiddlerRecord>();
  for (const t of titles) {
    const source = await readFromBag(access, action.fromBag, t);
    if (!source || source.meta?.deleted) continue;
    landed.set(t, source);
  }
  const drafts = await carryOver(access, action, landed, o);
  const { moved, kept } = await leaveSource(access, action.fromBag, landed, o);
  return { fromBag: action.fromBag, toBag: action.toBag, changeId: action.changeId, moved, kept, ...drafts };
}

export class TombstoneTargetHoldsNothingRefusal extends Error {
  readonly code = "TOMBSTONE_TARGET_HOLDS_NOTHING";
  constructor(title: string, bag: string) {
    super(`MOVE: ${title} in ${bag}: this bag does not hold the title; to hide it for everyone who composes this bag above its holders, ask for a shadow (shadow=true)`);
    this.name = "TombstoneTargetHoldsNothingRefusal";
  }
}

export class MoveWithinOneBagRefusal extends Error {
  readonly code = "MOVE_WITHIN_ONE_BAG";
  constructor(title: string, bag: string) {
    super(`MOVE: ${title}: from= and to= both name ${bag}; a move needs two bags. Name the bag the title moves into.`);
    this.name = "MoveWithinOneBagRefusal";
  }
}

export class ShadowRequiresTombstoneRefusal extends Error {
  readonly code = "SHADOW_REQUIRES_TOMBSTONE";
  constructor(title: string) {
    super(`MOVE: ${title}: shadow=true rides a tombstone alone; source record is live. Choose a tombstone source or omit shadow=true.`);
    this.name = "ShadowRequiresTombstoneRefusal";
  }
}

async function executeClear(action: ClearAction, access: BagAccess): Promise<Record<string, unknown>> {
  // M11: the audit log survives CLEAR. Enumerate CONTENT titles only — the
  // bag's own effect-record ledger (`isEffectRecordUri`) never tombstones, so
  // a second CLEAR on an already-cleared bag answers clearedCount:0 while the
  // first CLEAR's `bag-cleared` record still reads visible.
  const titles = (await listLiveTitlesInBag(access, action.bag)).filter((t) => !isEffectRecordUri(t));
  const o = origin(action);
  for (const title of titles) {
    await tombstoneIn(access, action.bag, title, o);
  }
  return { bag: action.bag, clearedCount: titles.length };
}

async function executeDrop(action: DropAction, access: BagAccess): Promise<Record<string, unknown>> {
  // DROP tombstones contents (same as CLEAR) and the `bag-retired` marker (written by the
  // reactor under the fixed RETIRED_EVENT_ID) retires the bag: write verbs refuse it by name, and
  // CREATE reads it as absent and re-points the registry entry to a fresh doc. The registry entry
  // STAYS: it is the name's only pointer to the retired doc, whose ledger "never leaves" (the
  // deaccession record persists with the bag), and it is what lets a write be refused BY NAME
  // rather than as a generic unreachable bag. Recipes are wiki-owned, and one bag can sit in many
  // recipes, so a recipe slot is the wiki's own edit (`lares wiki remove-bag`), never a bag verb's.
  //
  // M11: the audit log survives DROP too — the same content-only filter CLEAR
  // uses, so the bag's ledger (including the `bag-retired` disposition this
  // very DROP writes via withEffectRecord) never gets tombstoned.
  const titles = (await listLiveTitlesInBag(access, action.bag)).filter((t) => !isEffectRecordUri(t));
  const o = origin(action);
  for (const title of titles) {
    await tombstoneIn(access, action.bag, title, o);
  }
  return { bag: action.bag, retiredCount: titles.length, note: "bag retired; writes refuse until CREATE stands a fresh bag; recipe-edit removes a wiki's slot" };
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Enumerate live tiddler titles residing in `bag` — read from the bag's OWN
 *  store (its Manifestations), independent of any cascade shadowing. Empty when
 *  the bag is unreachable. `under` asks for the titles beginning so: a landing that asked for every title at each
 *  carrier would weigh the whole bag once per page. */
async function listLiveTitlesInBag(access: BagAccess, bag: string, under?: string): Promise<string[]> {
  const store = await access.read(bag);
  return store ? store.listVisible(under) : [];
}
