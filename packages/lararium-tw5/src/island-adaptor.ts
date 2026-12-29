/**
 * Wiki shore between CompositeStore and TW5. Tiddlers are invariants and every write replaces a tiddler
 * under a title; a draft is an ordinary tiddler carrying `draft.of`, a convention of the editing surface.
 * ONE ROAD CARRIES EVERY TIDDLER (lar:///ha.ka.ba/memory/rulings/all-tiddlers-take-one-save-path): the shore reads `draft.of` only to
 * keep where a draft began.
 *
 * INBOUND. The landed ledger records each wave's absolute result. WaveLanding meets queued waves with
 * unsent hands before the synchronous engine applier receives a change. A landed draft's record also says where it began.
 *
 * OUTBOUND, THE PER-TITLE PATH. A mark names a TITLE. The one Drain (`drain.ts`) holds every owed title and writes one at a time: what
 * leaves at the flush is the title's state in the wiki at that flush. A state
 * equal to the landed value with nothing sent since leaves nothing; a title the store never saw and the
 * wiki does not hold raises no tombstone; a state that differs from a write still in flight leaves after
 * it. A value handed in that the wiki does not hold (`saveTiddler` with a free-standing tiddler) is the one
 * case that rides pinned, and only while the wiki does not hold it. A placed root's marked slot children
 * ride its family, so the family lands as one change. A refused write raises
 * `$:/temp/lares/alert/unsaved/<title>`, keeps the title owed, arms no timer, and clears when a later write
 * of the title is acknowledged. A delete of a title that landed from a layer beneath the working layer
 * writes nothing there: it lands a tombstone in the working layer, which shadows the title (kāpae).
 *
 * INBOUND, THE COMPOSITION. A bagged wave lands what the composition resolves for its title: the topmost
 * layer holding any record, a tombstone included, with that layer's bag and heads; no layer holding a
 * record lands the title absent. A lower layer's record never lands over a higher layer's.
 *
 * WHERE A DRAFT BEGAN (draft-book.ts). At a draft's first write the shore keeps its target's base: the ledger's bag and heads for a
 * target that stands, else the bag the cascade routes the target to plus that bag's heads, marked `absent`. The base persists on the
 * draft's STORE record as `lar-draft-base-bag` and `lar-draft-base-heads`, so it follows the draft to another device. The wiki's draft
 * NEVER holds the two fields: the shore strips them from what a wave applies and compares, so TiddlyWiki never copies them and
 * `isDraftModified` reads true only for a person's edit. A draft that turns to another page begins there afresh.
 *
 * ONE TICK OF THE WIKI. A `change` dispatch that saves some titles and removes others (a draft saved, a page renamed) lets its removals
 * leave once every save of that tick rests: each waits on the saves' durable receipts, so words that move between titles always rest under
 * one of them, and a refused save holds the removals back. A save whose tick lets a draft of that title go builds where the draft began.
 * Every other write builds on what its hand last read. A refused write leaves its title owed.
 *
 * THE CROSS-BAG CHECK. A write whose destination bag differs from the bag its base names reads the source
 * bag at the base heads and at its current heads, immediately before the destination write is issued. An
 * unmoved source lands in the destination carrying destination-side heads only where the ledger holds
 * them. A moved source lands nothing: the hand surfaces as a parallel draft in the draft bag (persistence
 * awaited and tracked) and the source's record lands in the wiki again. Source heads never ride into the
 * destination.
 *
 * TEARDOWN. `stop()` never drops a hand: it closes the Drain, which writes every owed title (a failure answers
 * by name, never a hang), and awaits parallel-draft persistence. `awaitWikiDispatch()` lets a teardown deliver the wiki's queued `change` dispatch to the
 * bridge before the bridge unhooks.
 *
 * RECEIPTS WHERE AN ACT OR A VOTUM MOVES A RECORD; THE CRDT REMEMBERS EVERY HAND (comms-ux-enacts landing 13). A write an act
 * moved (tagged `<act>#<request>` as it crosses into the wiki, `wearNext`'s third word) stamps a receipt for that act's own
 * answer: the face it wore, the title, the record hash before and after, the bag, the act. The act asks first
 * (`collectReceipts`) and `done()` hands them back; nothing else keeps a receipt, no ring stands and no record lands. A hand's
 * own save, `$:/state` and `$:/temp` flicker, drafts, mirror and nalu waves and the shore's echo stamp nothing and compute no
 * digest: the CRDT already names their actor. The tag binds to the exact tiddler value the tagged write left (the dispatch that
 * carries it), never the title alone, so a later hand of the title leaves as its own.
 *
 * CUSTODY ONLY FACE AGAINST FACE (landing 13). Where the island seats a custody port (`caps.custody`) and it names another
 * face holding the bag a write routes to, the write never saves as the worn face: it rides as a VOTUM addressed to that face
 * (`ShoreCustody.vow`, the face intent plane), which the holder's own actor drains under mayAct: the plane's intent and outcome
 * record the handoff and its drain (an act that asked also gets the votum's receipt), and the wiki takes the holder's standing record back, so the wiki never shows a write its store never kept. A vow
 * that fails leaves the title owed, on the alert rail, as a refused store write does.
 *
 * Schema: lar:///ha.ka.ba/lares/api/lararium/schema/island-adaptor
 */

import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerStore, LarTiddlerRecord, LarTiddlerMeta, LarTiddlerChange, ChangeOrigin, WriteFence, MemeProjection } from "@lararium/mesh/tiddler-store";
import type { ParallelDraftsChange, ParallelDraftsReader, RestsBeneath, RestsBeneathReader } from "@lararium/mesh/parallel-drafts";
import { DRAFT_BESIDE_ALERT_PREFIX } from "./record-port-projection.js";
import type { SlotUri } from "@lararium/mesh/wiki-recipe";
import type { IslandSeed } from "./island-seed.js";
import { headsEqual, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { toLarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { fieldStringsOf } from "@lararium/mesh/carrier-form";
import { isVolatileVmUri } from "@lararium/mesh/lar-uris";
import { WAVE } from "./kilo.js";
import { clashDraftTitle, conflictWords, draftsOffLive, handAt, pageMeant } from "@lararium/mesh/parallel-drafts";
import { componentsBeneath, fragmentMarkOf, isFragmentTitle, partOwnerOf, type FamilyFields, type FamilyView } from "@lararium/mesh/family";
import { BAG_PATHS_CONFIG, routeBag, type RouteVerdict } from "./bag-cascade.js";
import { closedOver, savesPrivate, sayWaiting, waitingDraft } from "./closed-layer.js";
import { pointerOrWords } from "./pointer-or-words.js";
import type { TW5Engine } from "./tw5-vm.js";
import { ReceiptCapabilityUnavailable, type ReceiptCapability, type ReceiptHold } from "./receipt.js";
import type { LaresTw5Extension } from "./types/lares-globals.js";
import { splitBodyTiddler, quoteblockFence } from "./deserializer.js";
import { familyRefsOf, framedRootOf, wikiFamilyView } from "./place-meme.js";
import { bagOfLayers, seatLayerAnswers, type BagOf } from "./bag-of.js";
import { canonOfLayers } from "./canon-standing.js";
import { seatFresher } from "./override-bases.js";
import { LandedLedger, same } from "./landed-ledger.js";
import { naluFieldsOf, naluLands } from "./nalu-form.js";
import { islandTap } from "@lararium/mesh/nalu";
import { WaveLanding } from "./wave-landing.js";
import { Drain, macrotask, type DrainOutcome, type DrainSettling } from "./drain.js";
import {
  DRAFT_BASE_BAG, DRAFT_BASE_FIELDS, DRAFT_BASE_HEADS, DRAFT_BASE_TITLE, contentKey, draftBaseFields, readDraftBase, withoutDraftBase,
  type DraftBase,
} from "./draft-book.js";

/** The wiki's live write layer — where a save the cascade cannot route still lands. */
const CURRENT_WIKI_BAG = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
/** The pointer the herm's records (`lar:///ha.ka.ba/herm/…`) route through: the wiki's working layer, or nothing (`layerPointersOf`). */
const CURRENT_WIKI_HERM = "lar:///ha.ka.ba/lararium/config/current-wiki-herm";
/**
 * Why a herm record finds no bag, with its cure: the herm's records rest in the herm's working layer alone, which the place
 * holds under every face (herm-working); an empty pointer means the floor key stands shut or the wiki mounts no working layer.
 */
export const HERM_UNROUTED_WHY = "that tiddler holds nothing: the herm's records rest in the herm's working layer (lar:///ha.ka.ba/wikis/herm/working), " +
  "which the place holds under every face, and this wiki mounts none. Cure: unlock the vessel (`lares wear`) so the floor key stands, " +
  "and the herm mounts its working layer at its next stand; no personal layer stands in for it";

/** TW5's built-in alert tag — tiddlers carrying it surface in the alerts area. */
const TW5_ALERT_TAG = "$:/tags/Alert";

/** The alert a parallel draft that could not persist raises — one per draft, holding the draft itself. */
export function parallelDraftAlertTitle(draftTitle: string): string {
  return `$:/temp/lares/alert/parallel-draft/${draftTitle}`;
}

/** The line that says words rest beneath a mark whose hand never saw them: one per page and words, in the wiki's draft layer. */
export const RESTS_BENEATH_PREFIX = "$:/lares/rests-beneath/";

/** The alert a hand whose store write was refused raises — one per title, cleared when a later write lands. */
export function unsavedHandAlertTitle(title: string): string {
  return `$:/temp/lares/alert/unsaved/${title}`;
}

/** The alert a title whose landing failed raises until a later wave lands it. */
export function landingFailedAlertTitle(title: string): string {
  return `$:/temp/lares/alert/landing-failed/${title}`;
}

/** True for a title that never persists: the volatile VM plane, the watch records (`stay-home`'s `WATCH_RECORD_PREFIX`: a watch
 *  lives as long as the engine that answers it), the herm's wave records (`WAVE`: each road resends its wave to an engine that
 *  mounts, and a wave record that reached the store would echo back through the landing queue and move a road of its own
 *  thread), alert rail, and TW5 core prompts. */
export function neverPersists(title: string): boolean {
  return isVolatileVmUri(title) || title.startsWith("$:/state/lares/watch/") || title.startsWith(WAVE) || title.startsWith("$:/temp/lares/alert/") || title.startsWith("$:/temp/confirm/") || title.startsWith("$:/temp/alerts/");
}

/**
 * A rule whose last step names its slot through a text reference: `…then{<title>}]`. The cascade walk
 * hands back the same empty answer for `then[]` and for a `then{pointer}` over a pointer that holds
 * nothing, and they mean opposite things: the first withholds by decision, the second chose a slot this
 * wiki cannot name. The rule's own spelling tells them apart.
 */
const ROUTES_BY_REFERENCE = /then\{([^}]+)\}\]\s*$/;

/** The alert a save with no bag to land in raises — one per slot pointer that holds nothing. */
export function unroutedSaveAlertTitle(reference: string): string {
  return `$:/temp/lares/alert/unrouted-save/${reference}`;
}

/**
 * A SAVE WITH NO BAG TO LAND IN. The cascade chose to route the title and the slot it routes to has no
 * name in this wiki: the pointer the rule dereferences (`reference`) holds nothing. The write stops, and
 * the refusal carries everything a person needs to read it: the title, the rule and the pointer.
 */
export class UnroutedSaveRefusal extends Error {
  override readonly name = "UnroutedSaveRefusal";
  constructor(readonly title: string, readonly rule: string, readonly reference: string, readonly why = "that tiddler holds nothing") {
    super(`unrouted-save: "${title}" has no bag to land in — the routing rule ${rule} names its bag through ${reference}, and ${why}`);
  }
}

/**
 * The store the adaptor writes through: one that lands a family, and a tombstone, in the bag the
 * cascade NAMES. Every production wiring hands it the wiki's `CompositeStore` (`island-recipe`), and a
 * store that could only write to its own default would land a routed save in a bag no rule chose.
 */
export type IslandStore = LarTiddlerStore & Pick<CompositeStore, "writeFamily" | "tombstoneInBag" | "storeForBag" | "resolveLayered" | "resolveAll" | "defaultWritableBagId" | "layerIndexOf"> & Partial<Pick<CompositeStore, "unknownBeneath" | "standsNow">>;

export class LandingDoorUnavailableError extends Error {
  override readonly name = "LandingDoorUnavailableError";
  constructor() { super("the TW5 engine must provide applyNalu for the wiki shore — boot the wiki with the nalu-engine module of this build"); }
}

/** A second shore asked for an engine's queue door while another holds it. */
export class LandingDoorOccupiedError extends Error {
  override readonly name = "LandingDoorOccupiedError";
  constructor() { super("another wiki shore holds this engine's queue door — stop that shore before a second one lands waves into the same wiki"); }
}

/** What a landing's prepare read (everything that awaited), and the `sent` it saw, for the apply to check against. */
interface PreparedLanding {
  readonly record: LarTiddlerRecord | null;
  readonly bag: string | undefined;
  readonly heads: readonly string[] | undefined;
  readonly sentHas: boolean;
  readonly sentValue: unknown;
  /** The composition cut the prepare read against, captured before its first await. */
  readonly cut: CompositionCut;
}

/** A composition cut: each layer's bag in order, and the heads its store read then (null: the store names none). */
type CompositionCut = ReadonlyArray<readonly [bag: string, heads: readonly string[] | null]>;

type CrestLand = (change: LarTiddlerChange) => void;
/** The engine's crest door bound to its engine, or a bare run (handing the bare applier) where the engine's applier carries none. */
function crestDoorOf(lares: LaresTw5Extension["lares"], bare: CrestLand): <T>(run: (land: CrestLand) => T) => T {
  const door = lares?.applyNaluCrest;
  // `bind` keeps the door's generic signature (`call` would widen its return to unknown).
  return typeof door === "function" ? door.bind(lares) : (run) => run(bare);
}

/**
 * How an apply ended: landed (or nothing to land), a standing hand leaves first, an own write moved since the prepare, or the
 * composition the prepare read moved under the title (a layer joined or left, or a layer's content for the title changed).
 */
type LandingVerdict = "landed" | "hand" | "stale" | "moved";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toTW5FieldStrings(
  tw5: TW5Engine,
  tiddler: unknown,
): Record<string, string> {
  const candidate = tiddler as { getFieldStrings?: () => Record<string, string>; fields?: Record<string, unknown> } | null;
  if (candidate?.getFieldStrings) return candidate.getFieldStrings();

  const Tiddler = tw5.$tw.Tiddler;
  if (candidate?.fields && typeof candidate.fields === "object") {
    return new Tiddler(candidate.fields).getFieldStrings();
  }
  if (tiddler && typeof tiddler === "object") {
    return new Tiddler(tiddler as Record<string, unknown>).getFieldStrings();
  }
  return {};
}

/**
 * The child slot addresses a placed text names through its `kahea` references, rooted at `rootUri`. A
 * reference quoted inside a code fence names no child.
 */
function kaheaChildUris(rootUri: string, text: string): Set<string> {
  // The one family law's own reading of the text (`familyRefsOf`): the component calls alone.
  return new Set(familyRefsOf(rootUri, { text }).filter((ref) => ref.kind === "kahea").map((ref) => ref.to));
}

/** A component leaving with its root: whether the wiki still holds it, and the acknowledgements it had before the write. */
interface LeavingRider { readonly uri: string; readonly acks: number; readonly standing: boolean }
/** What leaves with one title: the riders its own change carries, and the members another layer takes. */
interface Leaving { readonly riders: LeavingRider[]; readonly apart: string[] }

function extractFields(tw5: TW5Engine, tiddler: unknown): Record<string, string> {
  return pointerOrWords(tw5.$tw, toTW5FieldStrings(tw5, tiddler));
}

/** The act a receipt names where no door or act tagged the write: a hand in the wiki (a person's edit, a startup action). */
export const HAND_ACT = "hand";

/** The act a parallel draft's receipt names where no act tagged the hand it keeps: the shore surfacing a conflict. */
export const PARALLEL_DRAFT_ACT = "parallel-draft";

/** A put's rest (`IslandAdaptor.titlesRested`): `rested` true once every title sits on disk, else false with the reason. */
export type TitlesRested = { readonly rested: true; readonly noFile?: readonly { readonly title: string; readonly why: string }[]; readonly filed?: boolean } | { readonly rested: false; readonly code: "unrouted" | "refused" | "closed" | "unreceipted"; readonly why: string };

/** The disk projector's reading of one title's file once it settles: the files that stand, or why none does. */
export type FileReader = (title: string) => Promise<{ readonly files: readonly string[] } | { readonly why: string }>;

/** A door's act over several titles of one layer, to land as one change (`IslandAdaptor.landWhole`). */
export interface WholeAct {
  readonly act: string;
  readonly face?: string | null | undefined;
  /** What the act meets as it enters the wiki, and again as its change enters the layer. */
  readonly fence?: WriteFence | undefined;
  readonly bag: string;
  readonly puts: readonly Readonly<Record<string, string>>[];
  /** What a record carries beside its fields, by title: the store keeps it, and the wiki never shows it. */
  readonly metas?: ReadonlyMap<string, LarTiddlerMeta> | undefined;
  readonly leaves: readonly string[];
  /** The leaving titles a named mode takes to absent, the others to a kāpae; unnamed, the shore reads the layers beneath and chooses. */
  readonly retracts?: readonly string[] | undefined;
  /** What the act lands under a page a higher layer shows: the shore writes it in the same change, and the wiki keeps showing the page above. */
  readonly beneath?: { readonly puts: readonly LarTiddlerRecord[]; readonly leaves: readonly string[] } | undefined;
  /** The heads the act read, and the change's own message. */
  readonly base?: readonly string[] | undefined;
  readonly message?: string | undefined;
  /** One title a person moved on a page of this island: it leaves as this wiki's own save does, at what this wiki holds (`_baseFor`). */
  readonly own?: true | undefined;
}
/** The value a title held when its hand left or stood aside; null where the hand took the title away. */
interface SettledHand { readonly value: unknown }
interface Whole extends WholeAct {
  readonly titles: readonly string[];
  readonly kept: ReadonlyMap<string, Readonly<Record<string, string>>>;
  /** Each title as the wiki held it before the act. */
  readonly stood: ReadonlyMap<string, unknown>;
  /** The titles whose own hand still waited on its save before the act: a refusal gives that hand back its place. */
  readonly owed: ReadonlySet<string>;
  /** The titles whose refused words went to a draft before the act: their alert outlives it. */
  readonly aside: ReadonlySet<string>;
  refused?: { readonly error: unknown };
  /** True once a layer took the act's change. */
  landed?: boolean;
}

/** The act's records and removals, entered into the wiki in one turn. */
export function enterWhole(tw5: TW5Engine, act: Pick<WholeAct, "puts" | "leaves">): void {
  const { wiki, Tiddler } = tw5.$tw;
  for (const put of act.puts) wiki.addTiddler(new Tiddler(withoutDraftBase(put) as { title: string }));
  for (const title of act.leaves) wiki.deleteTiddler(title);
}

/** What one write an act moved leaves for that act's answer: who moved which record, from what to what, by which act. */
export interface ShoreReceipt {
  readonly kind: "save" | "delete" | "votum";
  readonly title: string;
  /** The face the write wore: the door's named face, else the engine's worn face; null at the veil floor. */
  readonly face: string | null;
  /** The record hash the store last landed for the title, null where none stood. */
  readonly before: string | null;
  /** The record hash that left (a votum: the hash it proposes), null for a delete. */
  readonly after: string | null;
  /** The bag the write landed in (a votum: the bag its holder keeps). */
  readonly bag: string;
  /** The act or verb that moved it (`<verb>#<request>`, an act's `acts/` title), `hand` where none named one. */
  readonly act: string;
  /** A votum's intent id and the face it rides to. */
  readonly votum?: { readonly id: string; readonly holder: string } | undefined;
}

/** A write that crosses into a layer another face holds, as the shore hands it to the intent plane. */
export interface ShoreVotum {
  /** The face that holds the bag: the votum's audience. */
  readonly holder: string;
  /** The face the write wore, the vower. */
  readonly vower: string | null;
  /** The door verb the holder's own actor runs when it drains the votum. */
  readonly verb: "tiddler-put" | "tiddler-delete";
  /** The verb's arguments: the bag, the title, the fields a put lands, the base it builds on. */
  readonly args: Readonly<Record<string, unknown>>;
  /** The act that moved the write. */
  readonly act: string;
}

/** The face-against-face custody the island seats at its shore. */
export interface ShoreCustody {
  /** The face holding `bag` where the worn face `face` writes into a layer another face holds; null where the write is the face's own. */
  holderOf(bag: string, face: string | null): string | null | Promise<string | null>;
  /** Issue the votum on the holder's intent plane; resolves with its intent id. */
  vow(votum: ShoreVotum): Promise<string>;
}

/** How many record digests the shore computed for receipts and vota: an ordinary save computes none (the instrument the burst red reads). */
let recordHashRuns = 0;
export function shoreRecordHashRuns(): number { return recordHashRuns; }

/** The record hash a receipt names: the digest of every field the record carries, its residency stamp and draft base left out. */
export function shoreRecordHash(fields: Readonly<Record<string, string>> | null): string | null {
  if (fields === null) return null;
  recordHashRuns++;
  const { [DRAFT_BASE_BAG]: _baseBag, [DRAFT_BASE_HEADS]: _baseHeads, [DRAFT_BASE_TITLE]: _baseTitle, ...own } = fields;
  return `sha256-${sha256HexBytesSync(canonicalJsonBytes(own))}`;
}

// ---------------------------------------------------------------------------
// IslandAdaptor
// ---------------------------------------------------------------------------

export class IslandAdaptor implements MemeProjection, ParallelDraftsReader, RestsBeneathReader {
  readonly name = "lararium-island";
  readonly ledger = new LandedLedger();
  /**
   * The heads of each bag's document this shore has landed in the wiki, from the envelope of the last change it
   * landed (the heads AT that change, never the layer's heads when the shore looked). The settle word follows
   * the heads a gesture landed through this account (`landedCovers`).
   */
  private readonly landedHeads = new Map<string, readonly string[]>();
  /** The heads each bag's document stood at as its layer joined live: a layer whose records moved nothing in the wiki lands no change to say so. */
  private readonly joinedHeads = new Map<string, readonly string[]>();
  /** THE one drain: every owed title, one write in flight across the shore. */
  private drain: Drain = this._newDrain();
  private landing: WaveLanding | null = null;
  private engineApply: ((change: LarTiddlerChange) => void) | null = null;
  /** Run inside ONE engine crest (an open one carries it); bare until the landing queue installs the engine's door. */
  private crested: <T>(run: () => T) => T = (run) => run();
  /** The open crest's land hand: every apply writes through it while a crest stands. */
  private crestHand: CrestLand | null = null;
  /** The queue door this shore installed at `$tw.lares.enqueueNalu`; null while it holds none. */
  private door: ((change: LarTiddlerChange) => void) | null = null;
  private readonly sent = new Map<string, unknown>();
  private readonly handBase = new Map<string, { bag: string; heads: readonly string[] }>();
  private readonly lastWriteBag = new Map<string, string>();
  /** Titles this shore wrote whose wave has not landed: the store stands ahead of the ledger for them. */
  private readonly unlanded = new Set<string>();
  private readonly handed = new Map<string, unknown | null>();
  /** Where each draft began, by the draft's title, and the title it stands apart from (see `draft-book.ts`). */
  private readonly began = new Map<string, DraftBase & { readonly of: string }>();
  /** The rest holds of the acts this change dispatch began; they rest with what the dispatch marked. */
  private readonly actHolds: Array<{ hold: ReceiptHold; members: readonly string[] }> = [];
  /**
   * THE FACE A TOOL DOOR'S HAND WORE, by title: a verb that lands a record through the wiki (`wiki.addTiddler`) names
   * its session's face here before the hand, and the drain's write of that title carries it on its origin
   * (`ChangeOrigin.face`), so the record lands under the face's actor. It stands until a write of the title is taken
   * (or the title settles with nothing to write), so a refused write retries under the same face.
   */
  private readonly handFaces = new Map<string, string | null>();
  /** THE ACT A WRITE CROSSED WITH, by title (`wearNext`'s third word): the receipt of the title's next write names it. */
  private readonly handActs = new Map<string, string>();
  /** The act and face bound to the exact tiddler value a tagged write left in the wiki (keyed by the value, never the title). */
  private readonly valueTags = new WeakMap<object, { readonly act: string; readonly face: string | null }>();
  /** The receipts an act asked to carry in its answer, by its act (`<act>#<request>`); nothing else keeps a receipt. */
  private readonly collectors = new Map<string, ShoreReceipt[]>();
  /** The face the engine wears: a receipt names it where no door named the write's face. */
  wornFace: string | null = null;
  /** Parallel-draft persistence in flight. */
  private readonly surfacings = new Set<Promise<void>>();

  private _unsubscribe: (() => void) | null = null;

  constructor(
    private readonly tw5:   TW5Engine,
    private readonly store: IslandStore,
    readonly instanceId:    string,
    /** This hearth's short name (`hearthName`): a wiki's instance id reads the same on every device, so the drafts this shore stands name the hearth too. */
    private readonly hearth?: string,
  ) {}

  /**
   * Install the shore queue door before the mount's waves or any other inbound caller. One shore owns an
   * engine's door: a second shore on the same engine refuses by `LandingDoorOccupiedError`. A shore that
   * stopped installs a fresh queue and its door again.
   */
  /** The capabilities the kernel hands this adaptor: the receipt a save act waits on before its result leaves, null where no vessel issues one. */
  caps: { receipt: ReceiptCapability | null; custody?: ShoreCustody | null | undefined } = { receipt: null };
  /**
   * True when the vessel declared a receipt grant for this island and it stands as no view (production storage-backed islands): a durable
   * acknowledgement then refuses by name (`ReceiptCapabilityUnavailable`) while `caps.receipt` stays absent.
   */
  receiptRequired = false;

  installLandingQueue(yieldHost?: () => Promise<void>): void {
    if (this.landing) return;
    const lares = (this.tw5.$tw as unknown as LaresTw5Extension).lares;
    if (typeof lares?.applyNalu !== "function") throw new LandingDoorUnavailableError();
    if (lares.enqueueNalu !== undefined) throw new LandingDoorOccupiedError();
    const apply = lares.applyNalu.bind(lares);
    // THE ONE DOOR: every apply this shore makes, a slice's or the async road's, writes through the crest's own land hand.
    const door = crestDoorOf(lares, apply);
    this.crested = (run) => {
      if (this.crestHand) return run();
      return door((land) => {
        this.crestHand = land;
        try { return run(); } finally { this.crestHand = null; }
      });
    };
    const landing = new WaveLanding(
      {
        landOne: (change) => this._landOne(change),
        prepare: async (change) => {
          const prepared = await this._prepareLanding(change);
          return () => this._applyLanding(change, prepared) === "landed";
        },
      },
      yieldHost,
      (title, error) => {
        console.warn(`[wave-landing] ${error.message}`);
        this._addAlertIfChanged({
          title: landingFailedAlertTitle(title),
          text: `Landing "${title}" failed. The wiki may show an older value for it until the next change arrives; the shore tries again then.`,
          tags: TW5_ALERT_TAG,
          "alert-kind": "landing-failed",
          "landing-title": title,
          error: error.message,
        });
      },
      (title) => {
        const alert = landingFailedAlertTitle(title);
        if (this.tw5.$tw.wiki.getTiddler(alert)) this.tw5.$tw.wiki.deleteTiddler(alert);
      },
      (landed) => { for (const hear of [...this.sliceHearers]) hear(landed); },
      // THE ENGINE'S CREST DOOR: each slice's applies land as one crest the engine names (`applyNaluCrest`). An engine whose
      // applier carries no door (a fake engine) lands the same run bare, in the same one tick.
      this.crested,
      // THE SHORE'S QUEUE STANDS ON THE WAVE BOARD: its depth, its owed titles and its actual landings read beside every seat.
      islandTap("landing"),
    );
    this.landing = landing;
    this.engineApply = apply;
    this.door = (change) => landing.enqueue(change);
    lares.enqueueNalu = this.door;
    // THE WIKI ASKS ITS LAYERS where a title rests and what it holds of canon (`bag-of`); a store that answers no such question leaves the seat empty.
    if (typeof this.store.standsNow === "function") {
      const layers = this.store as CompositeStore;
      // THE LAYER ANSWERS FOR THE WORDS THAT SHOW. Words a hand wrote and no wave landed yet name the layer they go to; words a wave left
      // name the layer it brought them from (the landing book, written in the same step as the page); the layers answer for the rest.
      const stands = bagOfLayers(layers);
      const bagOf: BagOf = (title) => (this.drain.owes(title) ? this._routeAtOrAboveWorking(title) : null) ?? this.lastWriteBag.get(title) ?? this.ledger.bagOf(title) ?? stands(title);
      const answers = seatLayerAnswers(this.tw5.$tw.wiki, { bagOf, canonOf: canonOfLayers(layers, this.instanceId) });
      const fresher = seatFresher(this.tw5.$tw.wiki, layers);
      this.unseatAnswers = () => { answers(); fresher(); };
    }
  }

  private unseatAnswers: (() => void) | null = null;
  private readonly sliceHearers = new Set<(landed: number) => void>();
  /** Hear each slice the shore's queue lands (the entries it landed), until the returned unsubscribe: the kernel's breath rides it. */
  onSliceLanded(hear: (landed: number) => void): () => void {
    this.sliceHearers.add(hear);
    return () => { this.sliceHearers.delete(hear); };
  }

  /**
   * WAVE ZERO TEACHES THE BOOKS WHERE EACH SEED TITLE LIVES. Per title the seed read resolved, the ledger entry names the seed's
   * bag and heads beside what the wiki holds NOW (a startup action's write over a preload included, so it reads as landed and
   * never saves), and a draft among the seed says where it began. Each layer's heads at the read stand as landed (`landedCovers`).
   * `start` then stands an entry for every other synced title the wiki holds. No replay re-lands a title the wiki already holds: a
   * change after the read reaches the shore as a wave.
   */
  standFromSeed(seed: Pick<IslandSeed, "stands" | "layerHeads">): void {
    const wiki = this.tw5.$tw.wiki;
    for (const [bag, heads] of seed.layerHeads) this._noteLanded(bag, heads);
    for (const [title, stand] of seed.stands) {
      this.ledger.set(title, { tiddler: wiki.getTiddler(title) ?? null, bag: stand.bag, ...(stand.heads !== undefined ? { heads: stand.heads } : {}) });
      this._learnDraft(title, naluLands({ title, record: stand.record }) ? stand.record : null);
    }
  }

  /**
   * ONE ENTRY PER SYNCED TITLE, as TiddlyWiki's syncer stands after the boot pass (`Syncer.readTiddlerInfo` over
   * `getSyncedTiddlers`): every ordinary tiddler the wiki holds that may persist (`neverPersists` plays `$:/config/SyncFilter`)
   * and holds no entry yet reads as landed with no bag, holding the wiki's value. A title no layer holds (a status title, the
   * story, a startup action's creation) stands synced, so the change TW5 raises for it after the bridge stands reads as foam
   * and sends nothing; only a later move of it saves.
   */
  private _standSyncedEntries(): void {
    const wiki = this.tw5.$tw.wiki;
    this.syncedAtStart.clear();
    for (const title of wiki.filterTiddlers("[all[tiddlers]]")) {
      if (neverPersists(title) || this.ledger.landedOf(title) !== undefined) continue;
      this.syncedAtStart.set(title, wiki.getTiddler(title) ?? null);
    }
  }

  /**
   * THE START BASELINE, TW5's `readTiddlerInfo` for titles no layer answered: what the wiki held when the shore started, for every
   * persisting title the seed's entries did not cover (a startup action's creation, a rig's own writes). The landed ledger keeps what
   * a LAYER holds, and its readers (the delete's retract or kāpae, the save's route) read it so; this baseline answers only "has the
   * title moved since the start", the one question the hand decision and the bridge ask. A title leaves it the first time it moves.
   */
  private readonly syncedAtStart = new Map<string, unknown>();

  /** The value the hand decision compares against: the landed entry where a layer answered, else the start baseline. */
  private _knownOf(title: string): unknown | null {
    const entry = this.ledger.landedOf(title);
    if (entry) return entry.tiddler;
    return this.syncedAtStart.has(title) ? (this.syncedAtStart.get(title) ?? null) : null;
  }

  /**
   * THE SEED CHECKPOINT: resolves once the mount's own waves (the slot pointers, boot-set ground, the boot's gap) have drained.
   * It orders nothing on the shore itself; the kernel awaits it (`seedDrained`) so behavior arms over a wiki the seed reached.
   */
  armSeedCheckpoint(): Promise<void> {
    this.installLandingQueue();
    return this.landing!.checkpoint();
  }

  /** The slot children a family call put, by address, until a landing wave or a different state replaces them. */
  private readonly familyPlaced = new Map<string, LarTiddlerRecord>();

  landingIdle(): Promise<void> { return this.landing?.idle() ?? Promise.resolve(); }

  /** Every hand marked before this island boundary leaves; rejects with the first refusal among them. */
  async boundary(): Promise<void> {
    const outcome = await this._drainNow();
    if (outcome.kind === "failed") throw outcome.error;
  }

  /**
   * A lifecycle REQUEST (the end of a change dispatch, the page's visibilitychange/pagehide over its port): an idle pump starts now and a
   * refused title may try again. Best effort, never the guarantee.
   */
  requestDrain(): void { this.drain.kick(); }

  /** The bridge read one change dispatch whole: the drain starts, and the acts it began rest with what the dispatch marked. */
  dispatchEnded(): void {
    this.drain.kick({ retry: false });
    if (this.actHolds.length === 0) return;
    const holds = this.actHolds.splice(0);
    const marked = this.drain.titles();
    // A whole-drain target the Drain displaced (`superseded`: it keeps the oldest and the newest) never says the acts' writes rest: the hold
    // asks again for the generation marked by now. An empty bag list releases the receipt at once, so the hold waits on a real rest.
    void this._whenAllRested().then((outcome) => {
      // A bag the island holds no replica of (the vessel's own temp plane) names no heads: the store call that wrote it already answered.
      const receipt = this.caps.receipt;
      const held = (bag: string): boolean => receipt?.holds?.(bag) ?? true;
      for (const { hold, members } of holds) {
        const bags = [...new Set([...members, ...marked])].filter((title) => !this.drain.owes(title)).map((title) => this.lastWriteBag.get(title));
        // A member the drain still owes was refused: the act's verdict reads false and names it, never `applied`. Once every generation
        // marked by the rest's ask reads acked, a member still owed owes a LATER act's mark (the next draft under the same title, typed
        // while this rest returned): this act's own writes rest, and its verdict reads kept.
        const owed = outcome.kind === "acked" ? [] : members.filter((title) => this.drain.owes(title));
        void hold.done([...new Set(bags.filter((bag): bag is string => bag !== undefined && held(bag)))], owed.length > 0 ? { titles: owed, refused: true } : { titles: members });
      }
    });
  }

  private readonly _yield = macrotask();
  private _newDrain(): Drain {
    return new Drain({
      write: (title) => this._drainWrite(title),
      schedule: this._yield,
    });
  }

  /** THE one resting loop while a boundary drain pends: every further boundary or handsRested caller joins it, none starts its own. */
  private _resting: Promise<DrainOutcome> | null = null;
  /** A caller joined the resting loop after its last ask: the loop asks once more, so that caller's marks-so-far rest before it answers. */
  private _restAgain = false;

  /**
   * Start the drain now and await every generation marked so far. While one such wait pends, a further call JOINS it: repeated
   * production signals under a hung receipt (an act's boundary, handsRested) hold one loop, never one re-ask loop each.
   */
  private _drainNow(close = false): Promise<DrainOutcome> {
    this.drain.kick();
    if (close) return this.drain.close();
    if (this._resting) { this._restAgain = true; return this._resting; }
    return (this._resting = this._restingLoop());
  }

  /** The shared loop: `_whenAllRested`, asked once more for a caller that joined after the last ask. It clears its own seat before it answers. */
  private async _restingLoop(): Promise<DrainOutcome> {
    try {
      for (;;) {
        this._restAgain = false;
        const outcome = await this._whenAllRested();
        if (outcome.kind === "acked" && this._restAgain) continue;
        return outcome;
      }
    } finally { this._resting = null; }
  }

  /** Every generation marked so far rests: a `superseded` whole-drain target was handed forward to a newer one and never read as rested, so ask again for the generation marked by now. */
  private async _whenAllRested(): Promise<DrainOutcome> {
    for (;;) {
      const outcome = await this.drain.whenAcked();
      if (outcome.kind !== "superseded") return outcome;
    }
  }

  /** One title's turn in the drain: an owed title keeps its own generation, an unmarked hand marks; the pump starts, the landing awaits. */
  private async _drainTitle(title: string): Promise<DrainOutcome> {
    const gen = this.drain.owes(title) ? undefined : this.drain.mark(title);
    // A wave arriving after a refusal is a request: the refused hand tries again ahead of it. A wave meeting the flight asks nothing of it.
    this.drain.kick({ demand: false, only: title });
    // `superseded` hands the title forward to its newer hand, which this turn then awaits; it never reads as written.
    let outcome = await this.drain.whenSettled(title, gen);
    while (outcome.kind === "superseded" && this.drain.owes(title)) outcome = await this.drain.whenSettled(title);
    return outcome;
  }

  /** A caller's answer for a title: resolves when its latest state rests, rejects with the refusal that holds it. */
  private _answer(title: string, gen?: number): Promise<void> {
    return this.drain.whenSettled(title, gen).then((outcome) => {
      if (outcome.kind === "failed") throw outcome.error;
      if (outcome.kind === "abandoned") throw new Error(`[island-adaptor] the shore closed before "${title}" left`);
      // `acked`: this generation rests. `superseded`: a newer hand of the title displaced it and carries its state forward; the call is
      // neither saved nor failed, and the title's saved/unsaved state reads the title's LATEST outcome (the drain's slot and its alerts),
      // never this promise.
    });
  }

  /**
   * THE DRAIN'S ONE WRITE: the title's flush SUBMITS, and its DURABLE receipt SETTLES beside the next title's write (`settled`). A
   * refusal anywhere keeps the title owed in the drain, a refused receipt raises the title's unsaved alert by name, and a rename's
   * source waiting behind this target returns to the wiki.
   */
  private async _drainWrite(title: string): Promise<DrainSettling> {
    await this._flushHand(title);
    // A REFUSED RECEIPT STAYS OWED: the write's own wave may land before the next try and settle the value, and the store that took it
    // has still promised nothing. The next try asks the same bag again, so no draft leaves on a write no vessel received.
    const bag = this.lastWriteBag.get(title) ?? this.unreceipted.get(title);
    const settled = this._ackDurably(bag).then(() => { this.unreceipted.delete(title); }, (error: unknown) => {
      if (bag !== undefined) this.unreceipted.set(title, bag);
      this.failedAtTeardown.set(title, error);
      this._raiseUnsaved(title, this.lastWriteBag.get(title), error);
      throw error;
    });
    return { settled };
  }

  /** The bag of each title whose last write the store took and no receipt covers. */
  private readonly unreceipted = new Map<string, string>();

  /** A written bag's durable receipt. Its ask leaves in this call's own turn (the capability counts it asking until it posts). */
  private _ackDurably(bag: string | undefined): Promise<void> {
    if (bag === undefined) return Promise.resolve();
    const receipt = this.caps.receipt;
    if (!receipt) return this.receiptRequired ? Promise.reject(new ReceiptCapabilityUnavailable()) : Promise.resolve();
    // A bag the island holds no replica of (the vessel's own temp plane) names no heads here: the store call that wrote it already answered.
    return receipt.holds?.(bag) ?? true ? receipt.ack([bag]) : Promise.resolve();
  }
  /** The titles waiting for a write (owed, not in flight at their latest state, not parked behind an act's target). */
  pendingTitles(): string[] { return this.drain.pending(); }

  /**
   * Resolves once every hand the wiki raised before this call rests in the store. The wiki's own pending
   * `change` dispatch runs first, so every edit made so far has marked its title; the drain then answers for every
   * generation marked so far, and parallel-draft persistence runs to its end. A refusal among them rejects the
   * call. A test or a teardown asks this to rest every hand already marked.
   */
  async handsRested(): Promise<void> {
    await this.awaitWikiDispatch();
    const outcome = await this._drainNow();
    await Promise.allSettled([...this.surfacings]);
    if (outcome.kind === "failed") throw outcome.error;
  }

  /**
   * A PUT'S REST (ruling 2026-12-09, "acknowledge only after durable"): resolves once each title the put landed has settled in
   * the drain on a DURABLE receipt (the vessel's storage-backed Repo flushed it, no hold resting in memory), or names why
   * not. The wiki's pending `change` dispatch runs first, so the put's own edit has marked its title. The wait rides the
   * drain's settle event and holds no timer. A title no layer routes answers `rested: false` by name: the engine holds it alone.
   *
   * A SHORE WITH NO RECEIPT CAPABILITY STILL WAITS ITS DRAIN (a named wiki's engine on the daemon island: its documents ride the
   * island's Repo, and no vessel receipt answers for them). The put answers once each title's write stands in its layer's
   * document, then `rested: false` by name, since no store answered for the rest. A put that answered ahead of its write let a
   * sitting's close read the documents' heads before the write reached them, so the close committed without the sitting's last
   * edits (lar:///sitting.close.awaits-its-puts).
   */
  async titlesRested(titles: readonly string[]): Promise<TitlesRested> {
    await this.awaitWikiDispatch();
    for (const title of new Set(titles)) {
      if (!this.drain.owes(title)) {
        if (this.tw5.$tw.wiki.getTiddler(title) !== undefined && (neverPersists(title) || !this.routesSave(title))) return { rested: false, code: "unrouted", why: `"${title}" routes to no layer that rests: the engine holds it alone` };
        continue;
      }
      this.drain.kick({ demand: false, only: title });
      let outcome = await this.drain.whenSettled(title);
      while (outcome.kind === "superseded" && this.drain.owes(title)) outcome = await this.drain.whenSettled(title);
      if (outcome.kind === "failed") return { rested: false, code: "refused", why: `"${title}": ${outcome.error.message}` };
      if (outcome.kind === "abandoned") return { rested: false, code: "closed", why: `"${title}": the shore closed before the write rested` };
    }
    if (!this.caps.receipt) return { rested: false, code: "unreceipted", why: "no receipt capability stands over this shore: the record stands in its layer's document, and no vessel store answered for its rest" };
    const read = this._fileReader;
    if (read === null) return { rested: true };
    const noFile: { title: string; why: string }[] = [];
    for (const title of new Set(titles)) {
      if (neverPersists(title) || isFragmentTitle(title)) continue;   // a section rests in its page's file
      const answer = await read(title);
      if ("why" in answer) noFile.push({ title, why: answer.why });
    }
    return { rested: true, filed: noFile.length === 0, ...(noFile.length > 0 ? { noFile } : {}) };
  }

  /** The reader a vessel seats where a disk projector mounts: a put's answer says "on disk" from what it reads. */
  seatFileReader(read: FileReader | null): void { this._fileReader = read; }
  private _fileReader: FileReader | null = null;

  /** True when a wiki notification repeats the value the last wave left. */
  isFoam(title: string, value: unknown | null): boolean {
    const foam = same(this._knownOf(title), value);
    if (!foam) this.syncedAtStart.delete(title);
    return foam;
  }

  /**
   * Resolves once the wiki has delivered the `change` dispatch queued by every edit made so far. A teardown
   * that unhooks the bridge awaits this first, so an edit whose notification has not yet fired still meets
   * the bridge and reaches `stop()` as a marked hand.
   */
  awaitWikiDispatch(): Promise<void> {
    return new Promise<void>((resolve) => this.tw5.$tw.utils.nextTick(resolve));
  }

  /** True while a hand stands for the title: owed to the drain (a removal parked behind its target owes no hand), or sent and not yet landed. */
  holdsHand(title: string): boolean {
    return (this.drain.owes(title) && !this.drain.parked(title)) || this.sent.has(title);
  }

  /**
   * A landing in two halves (WaveLanding's `SliceLander`): `_prepareLanding` does every read that awaits (the composition's
   * answer for the title, its heads); `_applyLanding` decides the hand and writes the wiki in one
   * synchronous call, so a slice of applies shares one wiki tick. Everything the hand decision reads (the drain, `sent`, the
   * ledger, the wiki's standing value, a removal that waits) it reads at APPLY, so a hand typed while the slice prepared still
   * leaves ahead of the wave. A write of this shore's own that moved `sent` since the prepare declines the apply: the change
   * takes the whole road (`_landOne`), which resolves the composition afresh.
   */
  private async _prepareLanding(change: LarTiddlerChange): Promise<PreparedLanding> {
    const title = change.title;
    // THE CUT FIRST: the composition heads stand captured before any read awaits, so the apply can tell whether they moved.
    const cut = this._compositionCut();
    let heads = change.heads;
    let record = change.record;
    let bag = change.bag;
    // THE WIKI SHOWS WHAT THE COMPOSITION RESOLVES: the topmost layer holding any record for the title, a
    // tombstone included (kāpae), never the emitting layer's record over a higher layer's.
    if (change.bag) {
      const resolved = await this.store.resolveLayered(title);
      record = resolved?.record ?? null;
      bag = resolved?.bagId ?? change.bag;
      heads = resolved ? resolved.heads : this._headsOfBag(change.bag);
    }
    return { record, bag, heads, sentHas: this.sent.has(title), sentValue: this.sent.get(title), cut };
  }

  /** The composition as it stands now, read synchronously: every layer's bag in order and the heads its store reads. */
  private _compositionCut(): CompositionCut {
    const bags = (this.store as { layerIds?: readonly string[] }).layerIds ?? [];
    return bags.map((bag) => [bag, (this._storeFor(bag) as { headsNow?: () => readonly string[] | null } | null)?.headsNow?.() ?? null] as const);
  }

  /**
   * Whether the title's composition moved since `cut`, read synchronously at apply: a layer joined, left or reordered, or a layer's
   * heads moved AND the title's content in that layer moved with them (`_sourceMoved`). Per title, so a hot bag that never touches
   * this title moves nothing here.
   */
  private _cutMoved(title: string, cut: CompositionCut): boolean {
    const now = this._compositionCut();
    if (now.length !== cut.length) return true;
    for (let i = 0; i < cut.length; i++) {
      const [bag, heads] = cut[i]!, [bagNow, headsNow] = now[i]!;
      if (bag !== bagNow) return true;
      if (heads === null || headsNow === null) { if (heads !== headsNow) return true; continue; }
      if (!headsEqual(heads, headsNow) && this._sourceMoved(title, bag, heads)) return true;
    }
    return false;
  }

  /** True while the wiki holds a value of `title` some hand wrote and no store has yet: a marked save, or a write the bridge has not heard. */
  unsentHand(title: string): boolean {
    const wiki = this.tw5.$tw.wiki;
    const standing = wiki.getTiddler(title) ?? null;
    // A marked title holds a hand even when its state has returned to the landed value: the flush decides
    // from the state at flush, and a write still in flight for it must be superseded before this wave lands.
    if (this.drain.owes(title) && !this.drain.parked(title)) return true;
    // A SHADOW CARRIES NO HAND. TiddlyWiki answers a plugin's shadow where the wiki holds no record of its
    // own; nobody wrote it and no wave landed it. A hand that reveals a shadow marks the title (the bridge
    // saves what the wiki shows), so an unmarked shadow meets a wave as an empty title does and the wave
    // lands over it.
    if (standing !== null && typeof wiki.tiddlerExists === "function" && !wiki.tiddlerExists(title)) return false;
    // A HAND THE BRIDGE HAS NOT HEARD YET: the wiki moved past this shore's own unlanded write (a save deleted its draft) and the
    // change dispatch that tells it still waits on the wiki's tick. Where that write was the title's first, the wiki and the ledger
    // both read empty, so only the sent value shows the move.
    if (this.sent.has(title)) return !same(standing, this.sent.get(title) ?? null) || (!same(standing, this._knownOf(title)) && this.sent.get(title) !== standing);
    return !same(standing, this._knownOf(title));
  }

  /** Let each waiting hand of `titles` leave for its store, and the waves behind it land. A refused save stays owed on the alert rail. */
  async handsLeave(titles: readonly string[]): Promise<void> {
    await this.awaitWikiDispatch();
    for (const title of titles) if (this.drain.owes(title)) await this._drainTitle(title);
    await this.landingIdle();
  }

  /**
   * `landed` when the change landed (or had nothing to land); `hand` when a hand stands and must leave first; `stale` when an
   * own write moved `sent` since the prepare. Either of the last two writes nothing and takes `_landOne`. `settled` names the one
   * value whose hand already left or stood aside: the change lands over that value alone, and words typed since stand as a hand.
   */
  private _applyLanding(change: LarTiddlerChange, prepared: PreparedLanding, settled?: SettledHand, cutSettled = false): LandingVerdict {
    const title = change.title;
    const wiki = this.tw5.$tw.wiki;
    const envelopeHeads = change.heads;
    const { record } = prepared;
    let { bag, heads } = prepared;
    const entry = this.ledger.landedOf(title);
    if (bag === undefined) {
      bag = entry?.bag;
      if (heads === undefined) heads = entry?.heads;
    }
    const live = naluLands({ title, record });
    // The draft-base fields live in the store record; the wiki's draft never holds them.
    const applied = live ? { ...record!, tiddler: withoutDraftBase(record!.tiddler as Record<string, unknown>) } as LarTiddlerRecord : record;
    // THE NALU FORM the applier writes (`naluFieldsOf`): the value this landing would leave, compared with what stands. Wave zero
    // preloaded the seed through the same form and stood the books from it (`standFromSeed`), so no landing re-lands a preload.
    const incoming = live ? new this.tw5.$tw.Tiddler(naluFieldsOf({ title, record, ...(bag !== undefined ? { bag } : {}) })) : null;
    const standing = wiki.getTiddler(title) ?? null;
    if (this.landing?.isStopped()) return "landed";
    // A REMOVAL WAITING BEHIND ITS TICK'S SAVES owns the view of its title: a queued wave of the title's earlier write never lands it back.
    const handSettled = settled !== undefined && same(standing, settled.value);
    if (!handSettled && standing === null && this.drain.parked(title)) return "landed";
    if (!handSettled && this.unsentHand(title)) return "hand";
    // AN OWN WRITE MOVED SINCE THE PREPARE: the composition the prepare read misses it, so the wave never lands a stale answer over it.
    if (this.sent.has(title) !== prepared.sentHas || this.sent.get(title) !== prepared.sentValue) return "stale";
    // THE COMPOSITION MOVED SINCE THE PREPARE: its answer may stand older than the store now holds, so the change prepares afresh.
    if (!cutSettled && this._cutMoved(title, prepared.cut)) return "moved";
    // A page that moved between layers with its words unmoved still lands: the wiki tells its readers, who weigh the layer it rests in now.
    const applies = !same(incoming, standing) || (live && bag !== undefined && entry?.bag !== undefined && entry.bag !== bag);
    if (applies) {
      const write = this.crestHand ?? this.engineApply;
      if (!write) throw new LandingDoorUnavailableError();
      write({ ...change, record: applied, ...(bag !== undefined ? { bag } : {}) });
    }
    this.familyPlaced.delete(title);
    this.ledger.set(title, { tiddler: wiki.getTiddler(title) ?? null, ...(bag !== undefined ? { bag } : {}), ...(heads !== undefined ? { heads } : {}) });
    if (change.bag !== undefined && envelopeHeads !== undefined && envelopeHeads.length > 0) this._noteLanded(change.bag, envelopeHeads);
    this._learnDraft(title, live ? record : null);
    this.sent.delete(title);
    this.handBase.delete(title);
    this.unlanded.delete(title);
    if (applies) this.lastWriteBag.delete(title);
    return "landed";
  }

  /** The single-change road: prepare and apply back to back, and where a hand stands, the hand leaves through the drain first. */
  private async _landOne(change: LarTiddlerChange, settled?: SettledHand, heard = false, cutSettled = false): Promise<void> {
    const title = change.title;
    const wiki = this.tw5.$tw.wiki;
    const prepared = await this._prepareLanding(change);
    const verdict = this.crested(() => this._applyLanding(change, prepared, settled, cutSettled));
    if (verdict === "landed") return;
    // The composition moved during the prepare: prepare once afresh, and land that newer cut whatever moves after it (a hot source
    // never holds the title in an endless chase; its own later wave follows).
    if (verdict === "moved") return this._landOne(change, settled, heard, true);
    // An own write moved during the prepare: resolve afresh (the next prepare reads the moved `sent`).
    if (verdict === "stale") return this._landOne(change, settled, heard);
    // A hand the drain does not owe yet waits on the wiki's own change dispatch, which tells the bridge first: a save's act then
    // owns its draft's removal, and the wave decides again against what the bridge heard.
    if (!heard && !this.drain.owes(title)) { await this.awaitWikiDispatch(); return this._landOne(change, settled, true); }
    // The hand leaves through the drain ahead of the wave, never around the write in flight: the wave lands only once the hand's
    // own write answers, and a newer hand marked meanwhile goes first again.
    for (let pass = 0; pass < 8; pass++) {
      const outcome = await this._drainTitle(title);
      // NO WAVE WAITS ON A REFUSED HAND, AND NO HAND VANISHES UNDER A WAVE. Every field syncs through the CRDT, and a conflict
      // surfaces as parallel drafts (the house's one conflict shape): a value the person wrote that the store refused stands as a
      // parallel draft of the title before the store's change lands over the page, so the person's words live on as a draft.
      if (outcome.kind === "failed") {
        if (!this.drain.owes(title)) throw outcome.error;
        return this._landOne(change, { value: await this._standsAside(title, change.bag) });
      }
      const wrote = this.lastFlushWrote.get(title) === true;
      const latest = wiki.getTiddler(title) ?? null;
      const currentEntry = this.ledger.landedOf(title);
      const unsent = (this.drain.owes(title) && !this.drain.parked(title))
        || (!same(latest, currentEntry ? currentEntry.tiddler : null) && !(this.sent.has(title) && this.sent.get(title) === latest));
      if (wrote) {
        if (unsent) continue;
        return;
      }
      // A newer hand marked while the flush had nothing to write goes first too.
      return this._landOne(change, this.drain.owes(title) && !this.drain.parked(title) ? undefined : { value: latest });
    }
  }

  /**
   * A HAND THE STORE REFUSED STANDS ASIDE for what lands over it, a wave or an act: its words stand as a draft of the page.
   * THE REFUSAL OUTLIVES THE PAINT: the alert the refusal raised marks that other words landed over the hand, so the hand's next flush,
   * reading the page equal to what landed, never clears it. The mark rides the alert, in the wiki. Answers the value it set aside: words
   * typed while the draft was being written are a newer hand.
   */
  private async _standsAside(title: string, bag?: string): Promise<unknown> {
    const standing = this.tw5.$tw.wiki.getTiddler(title) ?? null;
    const source = bag ?? this.handBase.get(title)?.bag ?? this.ledger.landedOf(title)?.bag;
    if (standing !== null && source !== undefined && !same(standing, this._knownOf(title))) {
      await this._surfaceHand(title, extractFields(this.tw5, standing), source);
    }
    this._markUnsavedLandedOver(title);
    return standing;
  }

  /**
   * Walk the in-wiki bag-path cascade (`bag-cascade.routeBag`) over this engine's wiki.
   *
   * ── THE CASCADE ROUTES; IT DOES NOT DECIDE WHETHER TO WRITE ───────────────────────────────────
   * Everything a hand edits and saves — memes, `.tid`s, and every other TW5 filetype — travels
   * through the CRDT and round-trips. The cascade answers WHICH slot; the only thing that may
   * withhold a write is a rule that NAMES what it withholds. A gap, or a rule routing through a pointer
   * that holds nothing, read as a withholding drops the write in silence — the promise resolves, the
   * wiki shows the edit, nothing persists, and the tiddler is gone on the next boot — so `_destination`
   * tells each apart. `fields` names a record the wiki does not hold yet: the rules read it as if it stood there under `title`.
   */
  private _routeBag(title: string, fields?: Readonly<Record<string, unknown>>): RouteVerdict {
    const wiki = this.tw5.$tw.wiki;
    if (!fields) return routeBag(wiki, title);
    const tiddler = new this.tw5.$tw.Tiddler(fields as Record<string, unknown>);
    return routeBag({
      getTiddler: (t: string) => (t === title ? tiddler : wiki.getTiddler(t)),
      getTiddlerText: (t: string, fallback?: string) => wiki.getTiddlerText?.(t, fallback),
      filterTiddlers: (filter: string, widget?: unknown, source?: unknown) => wiki.filterTiddlers(filter, widget as never, source as never),
    }, title);
  }

  /**
   * Resolve a write's destination, and say so out loud when the cascade cannot.
   *
   * A GAP IS A BUG IN THE CASCADE, never a property of the tiddler, so it MUST NOT pass as a quiet
   * no-op. The write still lands — at the write layer, which is where an unrouted save belongs — and
   * the console carries the title that had no rule, because the alternative is an operator losing
   * work and having nothing to read.
   */
  private _destination(title: string): SlotUri | null {
    return this._settle(title, this._routeBag(title));
  }

  /**
   * Whether a save of `title` would land in a layer this composition mounts (at or above its working layer), asked without
   * raising anything: a probe stands no alert and writes no console line. A caller that opens engine-local state (the
   * island's own default story) asks first, so a composition with no layer for that state keeps it in the engine and
   * never owes a save it cannot make.
   */
  routesSave(title: string): boolean {
    try { return this._settle(title, this._routeBag(title), true) !== null; }
    catch (err) { if (err instanceof UnroutedSaveRefusal) return false; throw err; }
  }

  /**
   * Hold `title`'s present wiki value as landed with no bag: the engine keeps it, no store hears it, and the bridge reads the
   * notification the write raised as foam, so no save stands owed. Called in the same synchronous turn as the write, before
   * TW5 dispatches its `change`. A title a hand already holds stays with that hand.
   */
  keepInEngine(title: string): void {
    if (this.holdsHand(title)) return;
    this.ledger.set(title, { tiddler: this.tw5.$tw.wiki.getTiddler(title) ?? null });
  }

  /**
   * Act on a cascade verdict: a slot the composition mounts at or above the working layer lands there, a
   * named withholding skips (null), a gap falls to the write layer, and every other answer THROWS the named
   * refusal after raising it on the alert rail: a rule that routes through an empty pointer, a gap while
   * the write layer itself has no name, a slot the composition does not mount, a slot beneath the working
   * layer, and any route through the write-layer pointer while no working layer mounts.
   *
   * THE CASCADE AND ITS POINTERS STEER NOTHING INTO CANON. They choose among the layers a hand may write:
   * the working layer and the layers above it. The composition's own layer order answers which those are,
   * so no wiki tiddler, edited by hand or by a peer, lands a save beneath the working layer.
   */
  private _settle(title: string, verdict: RouteVerdict, probe = false): SlotUri | null {
    // A PROBE ASKS WHERE A SAVE WOULD LAND and raises nothing: the refusal it throws stands on no alert rail and in no console.
    const refuse = (rule: string, reference: string, why?: string): UnroutedSaveRefusal =>
      probe ? new UnroutedSaveRefusal(title, rule, reference, why) : this._refuseUnrouted(title, rule, reference, why);
    if (verdict.kind === "withheld") {
      const reference = ROUTES_BY_REFERENCE.exec(verdict.rule)?.[1];
      if (reference === undefined) return null;
      throw refuse(verdict.rule, reference, reference === CURRENT_WIKI_HERM ? HERM_UNROUTED_WHY : undefined);
    }
    let uri: string;
    let rule: string;
    let reference: string;
    if (verdict.kind === "slot") {
      uri = verdict.uri;
      rule = verdict.rule;
      reference = ROUTES_BY_REFERENCE.exec(verdict.rule)?.[1] ?? verdict.uri;
    } else {
      const fallback = this.tw5.$tw.wiki.getTiddlerText?.(CURRENT_WIKI_BAG, "") ?? "";
      if (!probe) console.warn(
        `[island-adaptor] no cascade rule routes "${title}" (${verdict.why}) — ` +
        (fallback ? `writing to the write layer ${fallback}. ` : "and no write layer resolves. ") +
        `Add a rule to ${BAG_PATHS_CONFIG}; a save must never vanish for want of one.`,
      );
      rule = `(no rule: ${verdict.why})`;
      reference = CURRENT_WIKI_BAG;
      if (!fallback) throw refuse(rule, reference);
      uri = fallback;
    }
    const working = this.store.defaultWritableBagId();
    if (!working && reference === CURRENT_WIKI_BAG) throw refuse(rule, reference, "this wiki mounts no working layer");
    const index = this.store.layerIndexOf(uri);
    if (index < 0) throw refuse(rule, reference, `it names ${uri}, a bag this wiki does not mount`);
    if (working && index < this.store.layerIndexOf(working)) {
      throw refuse(rule, reference, `it names ${uri}, a layer beneath this wiki's working layer; a bag changes only by a residency move`);
    }
    return uri as SlotUri;
  }

  /**
   * The slot the cascade routes `title` to when the composition mounts it at or above the working layer,
   * else null. Raises nothing: a reader that needs the refusal asks `_destination`.
   */
  private _routeAtOrAboveWorking(title: string): string | null {
    const verdict = this._routeBag(title);
    if (verdict.kind !== "slot") return null;
    const working = this.store.defaultWritableBagId();
    const index = this.store.layerIndexOf(verdict.uri);
    return working && index >= 0 && index >= this.store.layerIndexOf(working) ? verdict.uri : null;
  }

  /**
   * Whether `bag` holds a record for `title` at this instant (a tombstone counts; an absent entry does not).
   * The ledger names where a title landed; a residency move may have retracted that record since, with its
   * wave still queued, so the bag's own store answers. A store with no synchronous reader answers yes.
   */
  private _holdsRecord(bag: string, title: string): boolean {
    const reader = this._storeFor(bag) as { readNow?: (title: string) => { record: LarTiddlerRecord | null } } | null;
    return typeof reader?.readNow === "function" ? reader.readNow(title).record !== null : true;
  }

  /**
   * Where a hand's save of `title` lands. The cascade names the layer; a title that already lives in a
   * layer above that one stays where it lives, so the wiki shows the edit: a record a higher layer holds
   * (a tombstone included) shadows whatever lands beneath it. A title living beneath the working layer
   * never draws a save down: the cascade's layer takes it and shadows the lower record.
   */
  private _saveBag(title: string, probe = false, fields?: Readonly<Record<string, unknown>>): SlotUri | null {
    const routed = this._settle(title, this._routeBag(title, fields), probe);
    if (routed === null) return null;
    const lives = this.lastWriteBag.get(title) ?? this.ledger.landedOf(title)?.bag;
    const working = this.store.defaultWritableBagId();
    if (!lives || !working || !this._holdsRecord(lives, title)) return routed;
    const livesAt = this.store.layerIndexOf(lives);
    return livesAt >= this.store.layerIndexOf(working) && livesAt > this.store.layerIndexOf(routed) ? lives as SlotUri : routed;
  }

  /**
   * Where a hand's save of `title` would land, asked as a probe: no alert stands and no console line prints. Null where the
   * cascade routes the title to no layer this composition mounts (a save of it would refuse). A writer that lands words on
   * a person's behalf (the shore's keeper) asks first, and writes only where the save lands in the bag it means. `fields` carries
   * the record to save where the wiki does not hold it yet (a page's own new draft).
   */
  saveBagOf(title: string, fields?: Readonly<Record<string, unknown>>): SlotUri | null {
    try { return this._saveBag(title, true, fields); }
    catch (err) { if (err instanceof UnroutedSaveRefusal) return null; throw err; }
  }

  /**
   * Where a hand's delete of `title` lands: the layer its record rests in, by the same rule the shore's own deletes keep
   * (`_tombstoneBag`), so a draft that rests in the working layer leaves it. A title no layer landed goes where a save would.
   */
  deleteBagOf(title: string): SlotUri | null {
    const landed = this.lastWriteBag.get(title) ?? this.ledger.landedOf(title)?.bag;
    return landed ? this._tombstoneBag(title, landed) as SlotUri : this.saveBagOf(title);
  }

  /**
   * RAISE THE REFUSAL WHERE A PERSON READS IT, and hand it back for the caller to throw.
   *
   * One alert per pointer that holds nothing, on TiddlyWiki's own alert rail (the page template renders
   * `$:/tags/Alert`): it names the pointer, the rule, and every title refused under it this session, so
   * a burst of saves reads as one statement rather than a wall. The wiki keeps each title exactly as
   * the person wrote it — the alert says those words stand in this page alone.
   *
   * The alert lives under `$:/temp/`, whose own pointer may hold nothing too; its save then refuses
   * quietly, since an alert about an alert would recurse without end and the rail already shows it.
   */
  private _refuseUnrouted(title: string, rule: string, reference: string, why?: string): UnroutedSaveRefusal {
    const refusal = new UnroutedSaveRefusal(title, rule, reference, why);
    const priorWhy = this._unroutedWhy.get(reference);
    this._unroutedWhy.set(reference, refusal.why);
    if (title.startsWith(unroutedSaveAlertTitle(""))) return refusal;
    let titles = this._unrouted.get(reference);
    if (!titles) this._unrouted.set(reference, titles = new Set());
    const changedReason = priorWhy !== undefined && priorWhy !== refusal.why;
    if (titles.has(title) && !changedReason) return refusal;
    titles.add(title);
    console.warn(`[island-adaptor] ${refusal.message}`);
    this._addAlertIfChanged({
      title: unroutedSaveAlertTitle(reference),
      text: `Nothing you save here reaches a bag: the routing rule <code>${rule}</code> names its bag through ` +
        `<code>${reference}</code>, and ${this._unroutedWhy.get(reference) ?? refusal.why}. What you wrote stands in this page alone ` +
        `and leaves with it — ${titles.size === 1 ? "this title" : `these ${titles.size} titles`}:\n\n` +
        [...titles].map((t) => `* <$text text=${JSON.stringify(t)}/>`).join("\n"),
      tags: TW5_ALERT_TAG,
      "alert-kind": "unrouted-save",
      reference,
      rule,
    });
    return refusal;
  }

  /** The titles refused under each empty pointer this session — the alert's own list. */
  private readonly _unrouted = new Map<string, Set<string>>();
  private readonly _unroutedWhy = new Map<string, string>();

  /**
   * Hand a complete envelope to the shore queue; the engine applier receives changes at landing.
   */
  private _enqueue(change: LarTiddlerChange): void {
    this.installLandingQueue();
    this.landing!.enqueue(change);
  }

  // ---------------------------------------------------------------------------
  // MemeProjection — inbound CRDT→wiki via the shore landing queue
  // ---------------------------------------------------------------------------

  /**
   * Forward each complete change envelope to the shore queue. The queue compares standing values
   * with landed state and meets pending hands before the packed engine applies a slice.
   * Landing resolves each bagged change through the composition (`resolveLayered`): the wiki shows the
   * topmost layer's record, so a tombstone in one bag never deletes a title another layer holds above it,
   * and a lower layer's record never lands over a higher layer's. Every bagged wave requires the
   * composition reader; only an unbagged wave lands its own record.
   */
  onUriChanged(change: LarTiddlerChange): void {
    this.installLandingQueue();
    this._noteOwnWrite(change);
    this._trueBeneath(change.title);
    this._enqueue(change);
  }

  /**
   * Own writes return with the heads the next hand must build on; every envelope is a wave.
   * An own-origin envelope IS the store's acknowledgment of this shore's write, whatever the store
   * (a store with no heads names none); `writtenAt` then says where the hand's next write builds.
   * A redelivery (the store's debounced re-read of a write it already fired) acknowledges nothing: it still lands as a wave.
   * A write beneath a page a higher layer shows acknowledges no hand of that page, whose next save still builds where the page rests.
   */
  private _noteOwnWrite(change: LarTiddlerChange): void {
    if (change.redelivery) return;
    if (change.origin.kind === "tw-local" && change.origin.instanceId === this.instanceId) {
      if (change.origin.act !== undefined && this.beneath.get(change.origin.act)?.has(change.title)) return;
      this.writeAcks.set(change.title, (this.writeAcks.get(change.title) ?? 0) + 1);
      if (change.writtenAt && change.bag) this.handBase.set(change.title, { bag: change.bag, heads: change.writtenAt });
    }
  }

  /**
   * A changeset carries the envelopes of whole store changes (a family write, or the union of the change
   * events a provider gathered). It enters the queue as ONE grain: the queue lands it inside one slice, so
   * the wiki dispatches a root and its children together.
   */
  onChangeset(changes: readonly LarTiddlerChange[]): void {
    this.installLandingQueue();
    for (const change of changes) { this._noteOwnWrite(change); this._trueBeneath(change.title); }
    this.landing!.enqueueFamily(changes);
  }

  /**
   * onSyncComplete is observability-only under the unified-nalu model.
   * A late layer's replay and live changes share the shore queue and its host-task slices.
   */
  onSyncComplete(_islandId = "automerge"): void {
    // intentionally empty
  }

  // ---------------------------------------------------------------------------
  // ParallelDraftsReader — a surfaced parallel draft persists (operator ruling)
  // ---------------------------------------------------------------------------

  /**
   * A merge on a bag this wiki READS left concurrent values on one record, and its doc store raised
   * them as attributed TW5 drafts (`parallel-drafts.ts`). Automerge drops a conflict from
   * `getConflicts` on the next write to that property, so a draft nobody keeps dies there. This wiki
   * keeps every draft that carries a value the live record does not: it lands in the bag the cascade
   * routes a `draft.of` tiddler to — THIS wiki's draft bag (`[is[draft]…]` → `current-wiki-draft` →
   * `wikis/<slug>/draft`) — through the one write path, and arrives back here as an inbound change, so
   * the wiki shows it (a quiet badge on the target, `parallel-drafts-badge.tid`) until a human
   * discards it; its deletion uses the landed ledger's bag and heads.
   *
   * Nothing here decides: the live value stays the CRDT's merge, and the winner's own draft (every
   * conflicted field live) is the live record, so it is never copied. A disk conflict's drafts arrive by
   * another road (the disk capture's own wiki writes, `@lararium/node` disk-capture). Words lost inside a draft, where two devices held it, stand
   * beside it as another draft of the same page, and an alert names the page.
   */
  onParallelDrafts(change: ParallelDraftsChange): Promise<void> {
    // A VISITOR'S VIEW TAKES NO WRITE, so it stands no draft: the page's own wiki hears the same merge and stands it there.
    if (this.store.defaultWritableBagId() === null) return Promise.resolve();
    // The answer settles once the drafts stand kept (or refused onto the alert rail): a store that
    // surfaces before it writes waits on it.
    return this._track(this.surfacings, this._persistParallelDrafts(change).then(() => undefined), true);
  }

  /**
   * WORDS REST BENEATH A MARK WHOSE HAND NEVER SAW THEM (`unseen.ts`). A mark makes no draft (ruling: a write never refuses a moved page), so
   * a line says it: a plain alert in the wiki's draft layer. Its title and its `lar-conflict-words` name the very words, so a line somebody
   * closed never stands again, here or on another of their devices, as a closed draft never does. Everybody who may write the layer reads
   * it: a device takes a new actor name at each opening, so nothing in the history tells the writer's own device from the rest.
   */
  onRestsBeneath({ title: page, bag, words }: RestsBeneath): void {
    if (this.store.defaultWritableBagId() === null || bag === undefined || (this.store as { writableStoreForBag?: (bag: string) => unknown }).writableStoreForBag?.(bag) === null) return;
    const layer = wikiSlotUri(this.instanceId, "draft"), title = RESTS_BENEATH_PREFIX + words;
    if (!this._storeFor(layer) || layer === bag || (this._storeFor(layer) as { everHeldWords?: (words: string) => boolean } | null)?.everHeldWords?.(words)) return;
    const line = { title, page, bag, "lar-conflict-words": words, tags: TW5_ALERT_TAG, component: "A page set aside", type: "text/vnd.tiddlywiki",
      text: "<$link to={{!!page}}/> was set aside by somebody who had not seen its newest words. The words rest beneath the mark, and writing to the page again lifts it." };
    // An earlier line for this page speaks of older words.
    const older = this._beneathLines(page).filter((held) => held.fields["bag"] === bag && held.fields["title"] !== title).map((held) => String(held.fields["title"]));
    void this._track(this.surfacings, this.store.writeFamily([{ tiddler: line } as LarTiddlerRecord], [], { kind: "crdt-remote", edgeIsland: bag }, { bag: layer, born: true, ...(older.length > 0 ? { retracts: older } : {}) }).then(() => undefined), true);
  }

  /** The lines standing, for one page or for all. */
  private _beneathLines(page?: string): Array<{ readonly fields: Record<string, unknown> }> {
    const wiki = this.tw5.$tw.wiki;
    return wiki.getTiddlersWithTag(TW5_ALERT_TAG).filter((title) => title.startsWith(RESTS_BENEATH_PREFIX))
      .flatMap((title) => { const line = wiki.getTiddler(title); return line && (page === undefined || line.fields["page"] === page) ? [line] : []; });
  }

  /** A line leaves once no mark covers its page's words in the layer it names: a hand wrote there again, or the page left whole. */
  private _trueBeneath(page?: string): void {
    for (const { fields } of this._beneathLines(page)) {
      const held = this._storeFor(String(fields["bag"])) as { readNow?: (title: string) => { record: LarTiddlerRecord | null } } | null;
      if (held?.readNow && held.readNow(String(fields["page"])).record?.meta?.deleted !== true)
        void this._track(this.surfacings, this.store.writeFamily([], [], { kind: "crdt-remote", edgeIsland: String(fields["bag"]) }, { bag: wikiSlotUri(this.instanceId, "draft"), retracts: [String(fields["title"])] }).then(() => undefined));
    }
  }

  /** Track a task until it settles; the landing queue's seed checkpoint waits on it when asked. */
  private _track(set: Set<Promise<void>>, task: Promise<void>, seedWaits = false): Promise<void> {
    const tracked = task.catch((error: unknown) => { console.warn(`[island-adaptor] tracked task failed: ${String(error)}`); });
    set.add(tracked);
    if (seedWaits) this.landing?.track(tracked);
    void tracked.finally(() => set.delete(tracked));
    return tracked;
  }

  /**
   * Persist the drafts of a surfacing into the draft bag and answer when every one is acknowledged. A
   * draft whose write is refused falls to the standing unkept-draft alert, which holds its text.
   */
  private async _persistParallelDrafts(change: ParallelDraftsChange): Promise<LarTiddlerRecord[]> {
    const kept = draftsOffLive(change.drafts);
    const unheld: LarTiddlerRecord[] = [];
    const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: change.bag ?? "automerge" };
    for (const draft of kept) {
      let bag: SlotUri | null;
      // A draft with no bag to land in already stands refused on the alert rail; the next draft still gets its turn.
      try { bag = this._draftDestination(draft); } catch (err) { if (err instanceof UnroutedSaveRefusal) { unheld.push(draft); continue; } throw err; }
      if (bag === null) { unheld.push(draft); continue; }
      const of = String(draft.tiddler["draft.of"] ?? "");
      // These words stood in the draft layer once, here or on another device: a person may have written on in that draft, or closed it.
      const words = draft.tiddler["lar-conflict-words"];
      if (typeof words === "string" && (this._storeFor(bag) as { everHeldWords?: (words: string) => boolean } | null)?.everHeldWords?.(words)) {
        // The other device stood it first, or this wiki opens anew over it: while it waits, a person hears.
        if (bag === change.bag && (await this._storeFor(bag)?.get(draft.tiddler.title))) this._sayBeside(of);
        continue;
      }
      const draftFace = this._receiptFace(of);
      const draftAct = this.handActs.get(of) ?? PARALLEL_DRAFT_ACT;
      try {
        // CUSTODY HOLDS FOR A SURFACED DRAFT TOO: a draft bag another face holds takes it as a votum there, never as the worn face.
        if (this.caps.custody && await this._rodeAsVotum(draft.tiddler.title, bag, fieldStringsOf(draft.tiddler as never), draftFace, draftAct)) continue;
        await this.store.writeFamily([draft], [], origin, { bag, born: true });
        if (bag === change.bag) this._sayBeside(of);
        // A PARALLEL DRAFT THE SHORE PERSISTS STAMPS ITS RECEIPT: the hand it keeps, under the act that hand crossed with.
        if (this._collecting(draftAct)) this._stamp({ kind: "save", title: draft.tiddler.title, face: draftFace, before: null, after: shoreRecordHash(fieldStringsOf(draft.tiddler as never)), bag, act: draftAct });
      } catch (err: unknown) { this._surfaceUnkeptDraft(draft, bag, err); }
    }
    return unheld;
  }

  /** Say on the alert rail that a draft of `page` met another device's words, one alert a page. It lists the drafts as they stand. */
  private _sayBeside(page: string): void {
    this._addAlertIfChanged({
      title: DRAFT_BESIDE_ALERT_PREFIX + page,
      text: "<$link to={{!!page}}><$text text={{!!page}}/></$link>: two devices held one draft of this page apart. The words one of them would have lost wait beside it" +
        "<$list filter=\"[all[tiddlers]has[lar-conflict-actor]field:draft.of{!!page}]\" emptyMessage=\", and have left since.\"> · <$link/></$list>",
      tags: TW5_ALERT_TAG,
      "alert-kind": "draft-beside",
      page,
    });
  }

  /**
   * The bag the cascade routes THIS draft to. The draft is not in the wiki yet, so the cascade reads
   * its fields through a view that answers the draft under its own title — the same rule a saved
   * draft rides, read once, never a second spelling of it. The verdict settles as a save's does: a
   * named withholding is a lawful quiet skip, a gap falls to the write layer and says so, and a route
   * with no bag behind it throws the named refusal.
   */
  private _draftDestination(draft: LarTiddlerRecord): SlotUri | null {
    return this._settle(draft.tiddler.title, this._routeBag(draft.tiddler.title, draft.tiddler));
  }

  /**
   * A DRAFT THAT COULD NOT PERSIST SURFACES WHOLE. Automerge drops the conflict from `getConflicts` on
   * the next write to the property, so once the persist fails this alert is the only surviving copy of
   * the draft: it embeds the draft's text (fenced, so its sigils stay inert), the bag the write aimed
   * at, and the error, on the wiki's alert rail. `$:/temp/…` never persists — it holds the draft for
   * the operator to keep, and nothing here decides.
   */
  private _surfaceUnkeptDraft(draft: LarTiddlerRecord, bag: SlotUri, err: unknown): void {
    const title = draft.tiddler.title;
    const error = err instanceof Error ? err.message : String(err);
    const draftOf = String(draft.tiddler["draft.of"] ?? title);
    const text = typeof draft.tiddler.text === "string" ? draft.tiddler.text : "";
    console.warn(`[island-adaptor] a parallel draft of "${draftOf}" could not persist in ${bag}: ${error} — held on the alert rail`);
    this._addAlertIfChanged({
      title: parallelDraftAlertTitle(title),
      text: `A parallel draft of [[${draftOf}]] could not persist in ${bag} (${error}). ` +
        `This alert holds the only surviving copy of its text:\n\n${quoteblockFence(text)}`,
      tags: TW5_ALERT_TAG,
      "alert-kind": "parallel-draft",
      "draft-title": title,
      "draft-of": draftOf,
      "draft-text": text,
      bag,
      error,
    });
  }

  /** Alert rail writes are idempotent at their source; temp records never enter the CRDT road. */
  private _addAlertIfChanged(fields: Record<string, unknown>): void {
    const title = String(fields.title ?? "");
    const current = this.tw5.$tw.wiki.getTiddler(title) ?? null;
    const next = new this.tw5.$tw.Tiddler(fields);
    if (same(current, next)) return;
    this.tw5.$tw.wiki.addTiddler(next);
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  start(): () => void {
    this._standSyncedEntries();
    if (typeof this.store.addProjection === "function") {
      this._unsubscribe = this.store.addProjection(this);
    } else {
      this._unsubscribe = this.store.subscribe((change) => this.onUriChanged(change));
    }
    // A page written again while this wiki stood shut leaves its line behind.
    this._trueBeneath();
    return () => this.stop();
  }

  /**
   * Resolves with the titles that never reached durable storage (a refused write or receipt), by name; an empty list means every
   * owed title rests.
   */
  async stop(): Promise<string[]> {
    await this.landing?.stop();
    // An act whose dispatch end never reached the shore rests with the drain like any other: its receipt asks before the door shuts.
    if (this.actHolds.length > 0) this.dispatchEnded();
    // The drain closes: every owed title leaves, a title refused before the close tries once more, and a failure answers by name rather
    // than hanging.
    const closing = this._drainNow(true);
    await closing;
    await Promise.allSettled([...this.surfacings]);
    for (const [title, error] of this.failedAtTeardown) console.warn(`[island-adaptor] teardown write for "${title}" failed: ${String(error)}`);
    // A title the closed drain still holds never rested (its write or its receipt refused, or a removal behind a refused target).
    const unsaved = [...new Set([...this.failedAtTeardown.keys(), ...this.drain.titles()])].filter((title) => !neverPersists(title));
    this.failedAtTeardown.clear();
    // The door leaves with the shore that installed it, and only that one.
    const lares = (this.tw5.$tw as unknown as LaresTw5Extension).lares;
    if (lares && this.door !== null && lares.enqueueNalu === this.door) delete lares.enqueueNalu;
    this.unseatAnswers?.();
    this.unseatAnswers = null;
    this.door = null;
    this.landing = null;
    this.engineApply = null;
    this.crested = (run) => run();
    // A stopped shore holds no account of the wiki: a restart stands its entries afresh from the wiki (`start`), so no stale
    // landed value reads a later change as foam.
    this.ledger.clear();
    this.landedHeads.clear();
    this.joinedHeads.clear();
    this.sent.clear();
    this.handBase.clear();
    this.lastWriteBag.clear();
    this.unreceipted.clear();
    this.unlanded.clear();
    this.began.clear();
    this.actHolds.length = 0;
    // A restarted shore drains through a fresh drain.
    this.drain = this._newDrain();
    this._unsubscribe?.();
    this._unsubscribe = null;
    return unsaved;
  }

  private readonly failedAtTeardown = new Map<string, unknown>();
  private readonly writeAcks = new Map<string, number>();

  private _handBaseFor(title: string, bag: string): readonly string[] | undefined {
    const hand = this.handBase.get(title);
    if (hand?.bag === bag) return hand.heads;
    const entry = this.ledger.landedOf(title);
    return entry?.bag === bag ? entry.heads : undefined;
  }

  // ---------------------------------------------------------------------------
  // Bases and the cross-bag check
  // ---------------------------------------------------------------------------

  /**
   * Keep the heads of the last change this shore landed for `bag`. The landing queue lands waves in the order the
   * store raised them, so the latest landing carries the latest heads; the note costs one map write per landing,
   * and the causal comparison waits for a settle word's look (`landedCovers`).
   */
  private _noteLanded(bag: string, heads: readonly string[]): void {
    this.landedHeads.set(bag, heads);
  }

  /**
   * True where this shore has landed, in the wiki, every change of `bag`'s document up to `named`: the heads of
   * its last landed change cover them, and no wave of the bag stays owed (its landing failed twice), since a later
   * title's landing moves the bag's heads past a wave the wiki never took. A store with no causal history, and a bag
   * this shore landed nothing of, answer false.
   */
  landedCovers(bag: string, named: readonly string[]): boolean {
    const have = this.landedHeads.get(bag);
    if (have === undefined || this.landing?.owesBag(bag) === true) return false;
    return this._storeFor(bag)?.coversHeads?.(have, named) === true;
  }

  /** A layer joined the standing composition with its document at `heads`, its visible records already queued ahead of this word. */
  onLayerJoined(bag: string, heads: readonly string[]): void { this.joinedHeads.set(bag, heads); }

  /**
   * The heads of `bag`'s document this shore has landed in the wiki, or null while any wave waits or a wave of the bag stays owed:
   * a joining layer's first record already names heads its last record has yet to land.
   */
  landedHeadsOf(bag: string): readonly string[] | null {
    if (this.landing === null || !this.landing.quiet() || this.landing.owesBag(bag)) return null;
    return this.landedHeads.get(bag) ?? this.joinedHeads.get(bag) ?? null;
  }

  /** The store of any layer for `bag`, or null when the composite offers none (a double without layers). */
  private _storeFor(bag: string): LarTiddlerStore | null {
    return typeof this.store.storeForBag === "function" ? this.store.storeForBag(bag) : null;
  }

  /** The heads of `bag`'s document this wiki last heard, or undefined where it heard none. */
  private _seenHeads(bag: string): readonly string[] | undefined { return this.landedHeads.get(bag) ?? this.joinedHeads.get(bag); }

  /** The heads a bag's store reads now, or undefined when the store offers none. */
  private _headsOfBag(bag: string): readonly string[] | undefined {
    const source = this._storeFor(bag) as { headsNow?: () => readonly string[] | null } | null;
    return source?.headsNow?.() ?? undefined;
  }

  /**
   * Whether a title's record in `bag` differs, as content (its tiddler fields and live-versus-deleted,
   * never `meta` ceremony), between `heads` and the bag's heads now. A store offering neither read
   * answers unmoved; heads the store cannot read answer moved, so a landing reads the title again.
   */
  private _sourceMoved(title: string, bag: string, heads: readonly string[]): boolean {
    const source = this._storeFor(bag) as {
      headsNow?: () => readonly string[] | null;
      getAt?: (title: string, heads: readonly string[]) => LarTiddlerRecord | null;
    } | null;
    if (!source || typeof source.headsNow !== "function" || typeof source.getAt !== "function") return false;
    const now = source.headsNow();
    if (!now) return false;
    try { return contentKey(source.getAt(title, heads)) !== contentKey(source.getAt(title, now)); }
    catch { return true; }
  }

  /** True where the last thing this wiki sent or landed for `title` reads as its absence. */
  private _knownGone(title: string): boolean {
    return this.sent.has(title) ? this.sent.get(title) === null : this.ledger.landedOf(title)?.tiddler === null;
  }

  /**
   * The heads a write of `title` to `dest` builds on: where its hand read it, in that layer. A title this hand read elsewhere, or nowhere,
   * builds on what this wiki last saw of the layer, so another hand's copy it has yet to see stands beside this one. AUTOMERGE MERGES;
   * the shore says where an edit began and weighs nothing (lar:///ha.ka.ba/memory/rulings/a-write-never-refuses-a-moved-page).
   */
  private _baseFor(title: string, dest: string): readonly string[] | undefined {
    const heads = this._handBaseFor(title, dest) ?? this._seenHeads(dest);
    return heads !== undefined && heads.length > 0 ? heads : undefined;
  }

  /**
   * Where a hand's tombstone for `title` lands, given the bag the title landed from. A tombstone shadows
   * only from above (kāpae), so the composition's own layer order decides, never a wiki pointer:
   *   - the working layer is the composition's default writable;
   *   - a title that landed from the working layer or a layer above it (a draft, a personal record) is
   *     tombstoned in that layer, where the record lives, while that layer still holds a record for it;
   *   - a title that landed from any layer beneath the working layer (a canon bag, writable or read-only),
   *     from a bag the composition does not mount, or from a layer whose record a residency move has since
   *     retracted is never written there: the tombstone lands where a
   *     save of the title would (the layer the cascade names at or above the working layer: the temp slot
   *     for session state, the personal slot for a person's view state), else in the working layer.
   * A composition with no working layer refuses by the standing named road.
   */
  private _tombstoneBag(title: string, landedBag: string): string {
    const working = this.store.defaultWritableBagId();
    if (!working) throw this._refuseUnrouted(title, "(a delete shadows from the working layer)", CURRENT_WIKI_BAG, "this wiki mounts no working layer");
    const landedIndex = this.store.layerIndexOf(landedBag);
    if (landedIndex >= 0 && landedIndex >= this.store.layerIndexOf(working) && this._holdsRecord(landedBag, title)) return landedBag;
    return this._routeAtOrAboveWorking(title) ?? working;
  }

  /** True where `bag` holds a live record of `title` whose fields differ from `state`, a wiki tiddler. */
  private _holdsOther(title: string, bag: string, state: unknown): boolean {
    const reader = this._storeFor(bag) as { readNow?: (title: string) => { record: LarTiddlerRecord | null } } | null;
    const record = reader?.readNow?.(title).record;
    if (!record || record.meta?.deleted) return false;
    return !same(new this.tw5.$tw.Tiddler(naluFieldsOf({ title, record, bag })), state);
  }

  /**
   * A WRITE ANSWERED. One the store acknowledged stands ahead of the ledger. One it took nothing of equals what stood at its base, and no
   * envelope follows: where the bag moved since, the wiki takes the bag's record, so its older words never leave again as a hand's.
   */
  private _took(title: string, bag: string | undefined, state: unknown, acknowledged: boolean): void {
    if (acknowledged) this.unlanded.add(title);
    else if (state !== null && bag !== undefined && this._holdsOther(title, bag, state)) this._relandFrom(title, bag);
    else this.sent.delete(title);
  }

  /** Re-land the bag's current record for `title` through the landing queue. */
  private _relandFrom(title: string, bag: string): void {
    const source = this._storeFor(bag) as {
      headsNow?: () => readonly string[] | null;
      getAt?: (title: string, heads: readonly string[]) => LarTiddlerRecord | null;
    } | null;
    const heads = source?.headsNow?.() ?? undefined;
    if (heads && typeof source?.getAt === "function") {
      this._enqueue({ title, record: source.getAt(title, heads), origin: { kind: "crdt-remote", edgeIsland: bag }, bag, heads });
    }
  }

  /**
   * A hand the store refused: its value stands as a parallel draft of the title in the draft bag (persistence awaited and tracked), and
   * the store's record lands in the wiki again, so the wiki never disagrees with the store.
   */
  private async _surfaceHand(title: string, fields: Record<string, string>, sourceBag: string): Promise<void> {
    const bare = withoutDraftBase(fields);
    const words = (draft: Record<string, unknown>): string => {
      const { title: _title, "draft.of": _of, "draft.title": _wanted, ...own } = fieldStringsOf(draft as never);
      return JSON.stringify(Object.entries(own).filter(([name]) => !name.startsWith("lar-")).sort());
    };
    // ONE DRAFT PER HAND: its words name it, and where a person wrote on in the draft of the same words, theirs join the name.
    const who = handAt(this.instanceId, this.hearth), page = pageMeant(title, bare), ops = [`cross-bag:${who}`];
    let name: string;
    for (;;) {
      name = clashDraftTitle(page["draft.of"], who, conflictWords(ops, bare));
      const stands = (await this.store.resolveLayered(name))?.record;
      if (!stands || stands.meta?.deleted || words(stands.tiddler as Record<string, unknown>) === words(bare)) break;
      ops.push(words(stands.tiddler as Record<string, unknown>));
    }
    const draft = toLarTiddlerRecord({
      ...bare,
      ...page,
      title: name,
      "lar-conflict-fields": "*",
      "lar-conflict-live": "",
      "lar-conflict-actor": who,
      ...(this.hearth ? { "lar-conflict-hearth": this.hearth } : {}),
      "lar-conflict-ops": `cross-bag:${who}`,
    });
    let unheld: LarTiddlerRecord[] = [draft];
    await this._track(this.surfacings, this._persistParallelDrafts({ title, bag: sourceBag, drafts: [draft] }).then((left) => { unheld = left; }));
    // A hand no draft holds stands on the alert rail before the source's record lands over it.
    for (const left of unheld) this._surfaceUnkeptDraft(left, "no draft bag" as SlotUri, new Error("the draft route names no bag for this wiki"));
    this._relandFrom(title, sourceBag);
  }

  /** A refused store write stays on the alert rail until a later write of the title is acknowledged. */
  private _raiseUnsaved(title: string, bag: string | undefined, error: unknown): void {
    if (error instanceof UnroutedSaveRefusal) return;
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[island-adaptor] write of "${title}" to ${bag ?? "its bag"} refused: ${message} — it stays owed`);
    this._addAlertIfChanged({
      title: unsavedHandAlertTitle(title),
      text: `The edit of <code>${title}</code> could not be stored in <code>${bag ?? "its bag"}</code> (${message}). ` +
        `It stays owed: the next change to this title, or closing the wiki, tries again.`,
      tags: TW5_ALERT_TAG,
      "alert-kind": "unsaved-hand",
      "hand-title": title,
      bag: bag ?? "",
      error: message,
    });
  }

  private _clearUnsaved(title: string): void {
    const wiki = this.tw5.$tw.wiki;
    if (wiki.getTiddler(unsavedHandAlertTitle(title))) wiki.deleteTiddler(unsavedHandAlertTitle(title));
  }

  /** Stamp a standing refusal alert: the store's change landed over the refused hand, so only an acknowledged write clears it. */
  private _markUnsavedLandedOver(title: string): void {
    const wiki = this.tw5.$tw.wiki;
    const alert = wiki.getTiddler(unsavedHandAlertTitle(title)) as { fields?: Record<string, unknown> } | undefined;
    if (!alert || alert.fields?.["landed-over"] === "yes") return;
    this._addAlertIfChanged({ ...alert.fields, "landed-over": "yes" });
  }

  /** True where the title's refusal alert stands with the store's change landed over it: a settle by the page alone keeps it. */
  private _unsavedLandedOver(title: string): boolean {
    const alert = this.tw5.$tw.wiki.getTiddler(unsavedHandAlertTitle(title)) as { fields?: Record<string, unknown> } | undefined;
    return alert?.fields?.["landed-over"] === "yes";
  }

  // ---------------------------------------------------------------------------
  // Where a draft began, and one tick of a wiki
  // ---------------------------------------------------------------------------

  /** The base a draft of `target` carries when it opens: the layer its save lands in, at the heads this wiki last saw there. */
  private _captureBase(target: string): DraftBase {
    const entry = this.ledger.landedOf(target);
    const own = this.unlanded.has(target) ? this.handBase.get(target) : undefined;
    if (own) return { baseBag: own.bag, baseHeads: own.heads, absent: false };
    const absent = entry?.tiddler == null, bag = this._saveBag(target);
    if (bag === null) return { baseHeads: [], absent };
    return { baseBag: bag, baseHeads: (entry?.bag === bag ? entry.heads : this._seenHeads(bag)) ?? this._headsOfBag(bag) ?? [], absent };
  }

  /** A hand wrote a draft: where it began gets kept once, at its first write, and again only where it turns to another page. Fields found on a wiki tiddler are never read. */
  private _teachDraft(title: string, fields: Record<string, string>): void {
    const of = (fields["draft.of"] ?? "").trim();
    if (this.began.get(title)?.of === of) return;
    // The draft's own route settles first: its refusal names the draft pointer. An act names its layer, so its draft asks no route.
    if (!this.wholes.has(title)) this._destination(title);
    let base: DraftBase;
    try { base = this._captureBase(of); }
    catch (error) {
      // The target's refusal already stands on the alert rail; the draft persists ordinarily with no base.
      if (!(error instanceof UnroutedSaveRefusal)) throw error;
      base = { baseHeads: [], absent: true };
    }
    this.began.set(title, { of, ...base });
  }

  /** A landed draft's own record says where it began; a record that left, or carries no `draft.of`, says nothing. */
  private _learnDraft(title: string, record: LarTiddlerRecord | null): void {
    const fields = record && !record.meta?.deleted ? record.tiddler as Record<string, unknown> : null, of = String(fields?.["draft.of"] ?? "").trim();
    if (!fields || !of) { this.began.delete(title); return; }
    const known = this.began.get(title), base = readDraftBase(fields);
    if (base && !(known?.of === of && known.baseBag)) this.began.set(title, { of, ...base });
  }

  /**
   * ONE TICK OF THE WIKI BEGINS, told before its writes. A save whose tick also lets a draft of that title go builds where the draft began,
   * so words another hand saved meanwhile stay; a page this hand has seen leave gets written anew, which lifts a kāpae
   * (lar:///ha.ka.ba/memory/rulings/a-write-never-refuses-a-moved-page). A tick that saves and removes answers as one act.
   */
  tickBegins(saves: readonly string[], leaves: readonly string[]): void {
    for (const leaving of leaves) {
      const draft = this.began.get(leaving);
      if (draft?.baseBag && saves.includes(draft.of) && !this._knownGone(draft.of)) this.handBase.set(draft.of, { bag: draft.baseBag, heads: draft.baseHeads });
    }
    const hold = saves.length > 0 && leaves.length > 0 ? this.caps.receipt?.begin() : undefined;
    if (hold) this.actHolds.push({ hold, members: [...saves, ...leaves].filter((title) => !neverPersists(title)) });
  }

  /** One `writeFamily` call for one (bag, base); a base outside the document's history retries without it. */
  private _issueGroup(bag: string, base: readonly string[] | undefined, puts: LarTiddlerRecord[], deletes: string[], origin: ChangeOrigin, retracts: readonly string[] = [], message?: string): Promise<void> {
    const named = { ...(retracts.length > 0 ? { retracts } : {}), ...(message !== undefined ? { message } : {}) };
    return this.store.writeFamily(puts, deletes, origin, { bag: bag as SlotUri, ...(base ? { base } : {}), ...named }).catch(async (error: unknown) => {
      if (!base || !(error instanceof Error) || !error.message.includes("requested base contains heads outside this document history")) throw error;
      console.warn(`[island-adaptor] retrying a write to ${bag} without unavailable base`);
      await this.store.writeFamily(puts, deletes, origin, { bag: bag as SlotUri, ...named });
    });
  }

  /**
   * HOW A HAND'S DELETE LEAVES (operator ruling 2026-11-20: a kāpae is needed only where a record beneath would otherwise
   * surface). Each member of the delete splits by its own layers: a member with a live record in a layer beneath `bag`
   * leaves as a tombstone that keeps that record hidden (the browser's delete of a canon tiddler stays gone); any other
   * member retracts to absent from `bag`, so no tombstone rises over nothing. A layer beneath `bag` this composition could
   * not read (a recipe slot the composer skipped, a stand-in for an unread document: `unknownBeneath`) counts as holding
   * every member, since another face's composition of the same recipe reads what it holds. A member that took an edit past the heads
   * the hand read (`base`) leaves as a tombstone too: the key leaving would take those newer words in silence, and the kāpae keeps them beneath.
   */
  private async _leavesAs(bag: string, members: readonly string[], base?: readonly string[]): Promise<{ tombstones: string[]; retracts: string[] }> {
    if (this.store.unknownBeneath?.(bag)) return { tombstones: [...members], retracts: [] };
    const at = this.store.layerIndexOf(bag);
    const tombstones: string[] = [];
    const retracts: string[] = [];
    for (const member of members) {
      const lower = (await this.store.resolveAll(member)).some((entry) => this.store.layerIndexOf(entry.bagId) < at)
        || (base !== undefined && this._storeFor(bag)?.editedSince?.(member, base) != null);
      (lower ? tombstones : retracts).push(member);
    }
    return { tombstones, retracts };
  }

  // ---------------------------------------------------------------------------
  // The per-title flush
  // ---------------------------------------------------------------------------

  /** Whether the last finished flush of each title had its own write acknowledged. */
  private readonly lastFlushWrote = new Map<string, boolean>();

  /** True when the wiki's state for a slot child carries the persisted fields the family call put for it. */
  private _matchesPlaced(placed: LarTiddlerRecord, state: unknown): boolean {
    const fields = extractFields(this.tw5, state);
    const put = placed.tiddler as unknown as Record<string, unknown>;
    const keys = new Set([...Object.keys(fields), ...Object.keys(put)]);
    for (const key of keys) {
      if (Object.hasOwn(fields, key) !== Object.hasOwn(put, key) || String(fields[key]) !== String(put[key])) return false;
    }
    return true;
  }

  /**
   * ONE ACT ENTERS THE WIKI AND LEAVES AS ONE CHANGE. Each record the act lands and each title it takes away enters the wiki in this
   * one turn, as any hand's edit does; the shore then writes them all to `bag` in one `writeFamily`, at the heads the act read
   * (`base`), so no vessel reads the act half done and Automerge merges whatever landed meanwhile. A refused act leaves the wiki as it
   * stood, and the caller hears the refusal. Resolves once every title settled. What lies `beneath` a page a higher layer shows rides
   * the same change and never enters the wiki; an act that lies beneath whole goes straight to its write.
   */
  async landWhole(act: WholeAct): Promise<void> {
    const wiki = this.tw5.$tw.wiki;
    const titles = [...act.puts.map((put) => put["title"]!), ...act.leaves], aside = new Set<string>();
    // WORDS THAT WAIT GO FIRST, as they do ahead of a wave: saved where the store takes them, kept as a draft where it refuses.
    for (const title of act.own ? [] : titles.filter((title) => this.unsentHand(title))) {
      await this.awaitWikiDispatch();
      if (!this.drain.owes(title) || (await this._drainTitle(title)).kind !== "failed") continue;
      await this._standsAside(title, act.bag);
      aside.add(title);
    }
    const whole: Whole = { ...act, titles, aside, kept: new Map(act.puts.map((put) => [put["title"]!, put])), stood: new Map(titles.map((title) => [title, wiki.getTiddler(title) ?? null])), owed: new Set(titles.filter((title) => this.unsentHand(title))) };
    if (titles.length === 0) return this._flushWhole(whole);
    for (const title of titles) {
      this.wholes.set(title, whole);
      this.wearNext(title, act.face, act.act);
    }
    enterWhole(this.tw5, act);
    await this.awaitWikiDispatch();
    const settle = () => Promise.allSettled(titles.map((title) => this._answer(title)));
    let answers = await settle();
    // AN ACT NEVER ANSWERS LANDED FOR WORDS NO LAYER TOOK: where no hand of it reached the drain, the act asks for its own write.
    if (!whole.landed && !whole.refused) {
      for (const title of titles) if (!neverPersists(title)) this.drain.mark(title);
      answers = await settle();
    }
    if (whole.refused) {
      // The act left the wiki again, so a title no newer hand took owes the store nothing.
      await this.awaitWikiDispatch();
      for (const title of titles) {
        this.returned.delete(title);
        if (!whole.owed.has(title) && (wiki.getTiddler(title) ?? null) === whole.stood.get(title)) this.drain.forget(title);
      }
      throw whole.refused.error;
    }
    for (const answer of answers) if (answer.status === "rejected") throw answer.reason;
    if (whole.landed || titles.every(neverPersists)) return;
    for (const title of titles) if (this.wholes.get(title) === whole) this.wholes.delete(title);
    throw new Error(`[island-adaptor] the act "${act.act}" entered the wiki and no write of it reached "${act.bag}": ${titles.map((title) => `"${title}"`).join(", ")}`);
  }

  /** Each title a refused act put back, and what stands there again: the putting back speaks for no hand, so it owes the store nothing. */
  private readonly returned = new Map<string, unknown>();

  /** The titles acts write beneath a page a higher layer shows, by act, while that write leaves. */
  private readonly beneath = new Map<string, ReadonlySet<string>>();

  /** The acts owed whole, by each title they hold. */
  private readonly wholes = new Map<string, Whole>();

  /** Write a whole act: each title's state in the wiki now, in one change. */
  private async _flushWhole(whole: Whole): Promise<void> {
    const wiki = this.tw5.$tw.wiki, { bag, titles } = whole;
    const base = whole.base ?? (!whole.own ? undefined : wiki.getTiddler(titles[0]!) ? this._baseFor(titles[0]!, bag) : this._handBaseFor(titles[0]!, bag));
    const origin: ChangeOrigin = { kind: "tw-local", instanceId: this.instanceId, act: whole.act, ...(whole.face !== undefined ? { face: whole.face } : {}), ...(whole.fence ? { fence: whole.fence } : {}) };
    const collecting = this._collecting(whole.act);
    const states = new Map(titles.map((title) => [title, wiki.getTiddler(title) ?? null] as const));
    const before = new Map(collecting ? titles.map((title) => [title, this._landedHash(title)] as const) : []);
    const acks = new Map(titles.map((title) => [title, this.writeAcks.get(title) ?? 0] as const));
    const puts: LarTiddlerRecord[] = [], after = new Map<string, string | null>();
    try {
      if (this.receiptRequired && !this.caps.receipt) throw new ReceiptCapabilityUnavailable();
      for (const [title, state] of states) {
        if (state === null) { after.set(title, null); continue; }
        const fields = extractFields(this.tw5, state);
        // A draft's base rests in its store record alone, so the act carries it past the wiki.
        const kept = whole.kept.get(title) ?? {};
        const draftBase = Object.fromEntries(DRAFT_BASE_FIELDS.flatMap((name) => kept[name] === undefined ? [] : [[name, kept[name]]]));
        puts.push(toLarTiddlerRecord({ ...fields, ...draftBase, title }, whole.metas?.get(title)));
        if (collecting) after.set(title, shoreRecordHash(fields));
      }
      const under = whole.beneath ?? { puts: [], leaves: [] };
      puts.push(...under.puts);
      const gone = [...titles.filter((title) => states.get(title) === null), ...under.leaves];
      const leaves = whole.retracts === undefined ? await this._leavesAs(bag, gone, base)
        : { retracts: gone.filter((title) => whole.retracts!.includes(title)), tombstones: gone.filter((title) => !whole.retracts!.includes(title)) };
      for (const [title, state] of states) this.sent.set(title, state);
      this.beneath.set(whole.act, new Set([...under.puts.map((record) => String(record.tiddler.title)), ...under.leaves]));
      try { await this._issueGroup(bag, base, puts, leaves.tombstones, origin, leaves.retracts, whole.message); }
      finally { this.beneath.delete(whole.act); }
      whole.landed = true;
    } catch (error) {
      whole.refused = { error };
      for (const [title, state] of states) {
        if (this.wholes.get(title) === whole) this.wholes.delete(title);
        this.sent.delete(title);
        this.lastFlushWrote.set(title, false);
        // A newer hand of a title stands: only the act's own value leaves the wiki.
        if ((wiki.getTiddler(title) ?? null) !== state) continue;
        const stood = whole.stood.get(title) as Parameters<typeof wiki.addTiddler>[0] | null;
        if (stood === null) wiki.deleteTiddler(title); else wiki.addTiddler(stood);
        if (!whole.owed.has(title)) this.returned.set(title, wiki.getTiddler(title) ?? null);
      }
      throw error;
    }
    for (const [title, state] of states) {
      if (this.wholes.get(title) === whole) this.wholes.delete(title);
      const acknowledged = (this.writeAcks.get(title) ?? 0) > acks.get(title)!;
      this.lastFlushWrote.set(title, acknowledged);
      this.lastWriteBag.set(title, bag);
      this._took(title, bag, state, acknowledged);
      this.failedAtTeardown.delete(title);
      if (!whole.aside.has(title)) this._clearUnsaved(title);
      if (state === null) this.began.delete(title);
      if (collecting) this._stamp({ kind: state === null ? "delete" : "save", title, face: this._receiptFace(title), before: before.get(title) ?? null, after: after.get(title) ?? null, bag, act: whole.act });
    }
  }

  /**
   * A HAND THAT MEANS A SHARED PAGE THIS FACE CANNOT WRITE stands as a draft of it (`closed-layer`), and the page shows the shared words
   * again. The page's own flight writes the draft, so a shore that closes keeps the words, and a refused draft leaves the hand owed on the
   * page as typed. False where the save may land.
   */
  private async _waitsAsDraft(title: string, fields: Record<string, string>, state: unknown, act: string): Promise<boolean> {
    const wiki = this.tw5.$tw.wiki, layers = this.store as CompositeStore, closed = await closedOver(layers, wiki, title);
    if (closed === null) return false;
    const { waitsFor, rests, shows } = closed, draft = await waitingDraft(layers, this.tw5, title, fields, shows);
    if (!draft.stood) {
      const bag = this._settle(draft.title, this._routeBag(draft.title, draft.fields));
      if (bag === null) return false;
      const entry = this.ledger.landedOf(title), face = this._receiptFace(title), tiddler = new this.tw5.$tw.Tiddler(draft.fields as { title: string });
      const stood = wiki.getTiddler(draft.title) ?? null, begun = this.began.get(draft.title);
      // Newer words in the draft of an earlier save keep where that one began.
      const base: DraftBase = draft.renews && begun?.of === title && begun.baseBag === waitsFor ? begun : { baseBag: waitsFor, baseHeads: (entry?.bag === waitsFor ? entry.heads : this._seenHeads(waitsFor)) ?? this._headsOfBag(waitsFor) ?? [], absent: false };
      const kept = { ...draft.fields, ...draftBaseFields(base) };
      this.began.set(draft.title, { ...base, of: title });
      this.sent.set(draft.title, tiddler);
      wiki.addTiddler(tiddler);
      try {
        if (!(this.caps.custody && await this._rodeAsVotum(draft.title, bag, kept, face, act))) {
          await this.store.writeFamily([toLarTiddlerRecord({ ...kept, title: draft.title })], [], { kind: "tw-local", instanceId: this.instanceId, ...this._handFace(title), ...(act !== HAND_ACT ? { act } : {}) }, { bag });
          if (this._collecting(act)) this._stamp({ kind: "save", title: draft.title, face, before: null, after: shoreRecordHash(draft.fields), bag, act });
        }
      } catch (error) {
        this.sent.delete(draft.title);
        if (begun) this.began.set(draft.title, begun); else this.began.delete(draft.title);
        if ((wiki.getTiddler(draft.title) ?? null) === tiddler) { if (stood) wiki.addTiddler(stood); else wiki.deleteTiddler(draft.title); }
        this._raiseUnsaved(title, bag, error);
        throw error;
      }
      // The page's receipt answers for the layer its words went to.
      this.lastWriteBag.set(title, bag);
    }
    await sayWaiting(layers, draft, waitsFor);
    if (this.handed.get(title) === state) this.handed.delete(title);
    for (const book of [this.handFaces, this.handActs, this.handBase, this.failedAtTeardown]) book.delete(title);
    this._clearUnsaved(title);
    // A newer hand of the page stands and waits in its own turn.
    if ((wiki.getTiddler(title) ?? null) === state) {
      const shared = this._knownOf(title) as Parameters<typeof wiki.addTiddler>[0] | null;
      if (shared !== null) wiki.addTiddler(shared); else this._relandFrom(title, rests);
    }
    return true;
  }

  /** The drain's write of one title: its state at flush leaves (an act's standing removal leaves as its tombstone). */
  private async _flushHand(title: string): Promise<void> {
    const whole = this.wholes.get(title);
    if (whole) return this._flushWhole(whole);
    if (this.returned.has(title)) {
      const stands = this.returned.get(title);
      this.returned.delete(title);
      if ((this.tw5.$tw.wiki.getTiddler(title) ?? null) === stands) { this.lastFlushWrote.set(title, false); return; }
    }
    // ABSOLUTE STATE: what leaves is the title's state at flush. A caller that handed a value the wiki does
    // not hold (`handed`) is the one exception, and its value stands in for the wiki's.
    const state = this.handed.has(title) ? this.handed.get(title)! : this.tw5.$tw.wiki.getTiddler(title) ?? null;
    // A state equal to what the last wave landed, with nothing sent since, owes the store nothing: the hand
    // returned to the landed value inside its window. A title the store never saw and the wiki does not
    // hold raises no tombstone. A state identical to the value already sent owes nothing either.
    const landed = this.ledger.landedOf(title);
    // The ledger never answers for a title this shore wrote whose wave has not landed, nor for a title it holds no entry or start
    // baseline of (a store change still in flight to the wiki reads the same as a title nobody saw): there the state leaves and the
    // store decides. TW5's syncer answers the same way: only a title its `readTiddlerInfo` entry covers can read as settled.
    const placed = this.familyPlaced.get(title);
    const placedByFamily = placed !== undefined && state !== null && this._matchesPlaced(placed, state);
    const settled = placedByFamily || (this.sent.has(title)
      ? this.sent.get(title) === state
      : !this.unlanded.has(title) && (landed !== undefined || this.syncedAtStart.has(title)) && same(state, this._knownOf(title)));
    if (!placedByFamily) this.familyPlaced.delete(title);
    if (settled) {
      this.handFaces.delete(title);
      this.handActs.delete(title);
      if (this.handed.get(title) === state) this.handed.delete(title);
      if (!this.sent.has(title)) this.handBase.delete(title);
      this.lastFlushWrote.set(title, false);
      this.failedAtTeardown.delete(title);
      if (!this._unsavedLandedOver(title)) this._clearUnsaved(title);
      return;
    }
    const ackBefore = this.writeAcks.get(title) ?? 0;
    // THE RECEIPT'S WITNESSES, read before the write leaves: the face it wears, the act it crossed with, the value it replaces.
    // The tag the state's own value carries wins; a state no tagged write left reads the title's pending tag, else a hand's.
    const tag = state !== null && typeof state === "object" ? this.valueTags.get(state) : undefined;
    const receiptFace = tag ? tag.face : this._receiptFace(title);
    const receiptAct = tag?.act ?? this.handActs.get(title) ?? HAND_ACT;
    // THE ACT TRAVELS ON THE CHANGE'S ORIGIN, so the door that made it knows its own write when the store tells it.
    const origin: ChangeOrigin = { kind: "tw-local", instanceId: this.instanceId, ...this._handFace(title), ...(receiptAct !== HAND_ACT ? { act: receiptAct } : {}) };
    // A RECEIPT ONLY WHERE AN ACT ASKED FOR ONE: a hand's save computes no digest and stamps nothing (the CRDT names its actor).
    const collecting = this._collecting(receiptAct);
    const receiptBefore = collecting ? this._landedHash(title) : null;
    let receiptAfter: string | null = null;
    let writeBag: string | undefined;
    let task: Promise<void>;
    if (state !== null) {
      const fields = extractFields(this.tw5, state);
      if (savesPrivate(this.store as CompositeStore) && fields["draft.of"] === undefined) {
        this.lastFlushWrote.set(title, false);
        try { if (await this._waitsAsDraft(title, fields, state, receiptAct)) return; }
        catch (error) { this.failedAtTeardown.set(title, error); throw error; }
      }
      // THE PLACEMENT LAW AT THE SHORE. A framed meme root (the carrier type, a SOH head still in its text) never leaves whole:
      // the engine's own face places it over the wiki, and the records the placement lands drain as any hand's do. A placement
      // the gate refuses leaves the title owed, the refusal on the alert rail. A draft persists whole until it saves back.
      if (fields["draft.of"] === undefined && framedRootOf({ ...fields, title }) !== null) {
        this.handed.delete(title);
        this.lastFlushWrote.set(title, false);
        await this._placeFramedRoot(title, String(fields["text"] ?? ""));
        return;
      }
      const draft = fields["draft.of"] !== undefined ? this.began.get(title) : undefined;
      if (fields["draft.of"] !== undefined) for (const name of DRAFT_BASE_FIELDS) delete fields[name];
      if (draft?.baseBag) Object.assign(fields, draftBaseFields(draft));
      let dest: SlotUri | null;
      try { dest = this._saveBag(title); }
      catch (error) {
        // A refused route leaves the title owed: marked, with the refusal on the alert rail.
        this.lastFlushWrote.set(title, false);
        this.failedAtTeardown.set(title, error);
        throw error;
      }
      if (dest === null) {
        this.handed.delete(title);
        this.lastFlushWrote.set(title, false);
        return;
      }
      writeBag = dest;
      // Only a seated custody port takes a turn here: with none, the write leaves in the same turn as ever.
      if (this.caps.custody && await this._votumLeaves(title, dest, fields, state, receiptFace, receiptAct)) return;
      if (collecting) receiptAfter = shoreRecordHash(fields);
      const base = this._baseFor(title, dest);
      this.sent.set(title, state);
      task = this._writeMeme(title, fields, origin, dest, base).catch(async (error: unknown) => {
        if (!(error instanceof Error) || !error.message.includes("requested base contains heads outside this document history")) throw error;
        console.warn(`[island-adaptor] retrying "${title}" without unavailable base`);
        await this._writeMeme(title, fields, origin, dest);
      });
    } else {
      const entry = this.ledger.landedOf(title);
      const landedBag = this.lastWriteBag.get(title) ?? entry?.bag ?? this.handBase.get(title)?.bag ?? this._routeAtOrAboveWorking(title) ?? this.store.defaultWritableBagId();
      if (!landedBag) {
        this.handed.delete(title);
        this.lastFlushWrote.set(title, false);
        return;
      }
      const bag = this._tombstoneBag(title, landedBag);
      writeBag = bag;
      if (this.caps.custody && await this._votumLeaves(title, bag, null, null, receiptFace, receiptAct)) return;
      this.sent.set(title, null);
      const base = this._handBaseFor(title, bag);
      // THE FAMILY LEAVES AS ONE CHANGE. A record's delete takes every component beneath it: root and slots
      // ride one `writeFamily`, so no peer ever reads a dead root over live children. A title that holds
      // no component leaves as the single tombstone it always was.
      const leaving = this._leavingWith(title, bag);
      for (const rider of leaving.riders) this.sent.set(rider.uri, null);
      const issued = this._leavesAs(bag, [title, ...leaving.riders.map((rider) => rider.uri)], base).then((leaves) => leaving.riders.length > 0 || leaves.retracts.length > 0
        ? this._issueGroup(bag, base, [], leaves.tombstones, origin, leaves.retracts)
        : this.store.tombstoneInBag(bag, title, origin, base ? { base } : undefined)
          .catch(async (error: unknown) => {
            if (!(error instanceof Error) || !error.message.includes("requested base contains heads outside this document history")) throw error;
            console.warn(`[island-adaptor] retrying "${title}" without unavailable base`);
            await this.store.tombstoneInBag(bag, title, origin);
          }));
      task = issued.then(
        () => { this._settleLeaving(leaving, bag); },
        (error: unknown) => { this._returnLeaving(leaving, bag, error); throw error; },
      );
    }
    try {
      await task;
      if (writeBag && this.receiptRequired && !this.caps.receipt) throw new ReceiptCapabilityUnavailable();
      // The store took this state for `writeBag`: the title's state stands there, by this write or because
      // an equal state already stood (a noop). A noop fires no envelope, so no return wave lands over `sent`
      // and none clears `unlanded`: only an acknowledged write stands ahead of the ledger.
      const acknowledged = (this.writeAcks.get(title) ?? 0) > ackBefore;
      // The write of this hand stood: the face it wore leaves with it, and the title's next hand names its own.
      if (origin.face !== undefined && this.handFaces.get(title) === origin.face) this.handFaces.delete(title);
      if (this.handActs.get(title) === receiptAct) this.handActs.delete(title);
      if (writeBag && collecting) this._stamp({ kind: state === null ? "delete" : "save", title, face: receiptFace, before: receiptBefore, after: receiptAfter, bag: writeBag, act: receiptAct });
      this.lastFlushWrote.set(title, acknowledged);
      if (writeBag) this.lastWriteBag.set(title, writeBag);
      this._took(title, writeBag, state, acknowledged);
      if (this.handed.get(title) === state) this.handed.delete(title);
      this.failedAtTeardown.delete(title);
      this._clearUnsaved(title);
      if (state === null && writeBag) this.began.delete(title);
    } catch (error) {
      // The title stays owed in the drain, so the next change, wave or teardown tries again;
      // no timer is armed, because a timer would decide when the refusal ends.
      this.sent.delete(title);
      this.lastFlushWrote.set(title, false);
      this.failedAtTeardown.set(title, error);
      this._raiseUnsaved(title, writeBag, error);
      throw error;
    }
  }

  // ---------------------------------------------------------------------------
  // Outbound TW5→CRDT
  // ---------------------------------------------------------------------------
  //
  // ── THE VOLATILE VM PLANE NEVER LEAVES THE WIKI ───────────────────────────────────────────────
  // `lar:///lararium.local.vm/…` is each daemon VM's own scratch (lar-uris: "never persisted through
  // IslandAdaptor, never synced via Automerge"; verb-dispatcher: durable meaning begins at the
  // OUTCOME, never the invocation). A verb invocation carries the CALLER'S WHOLE PAYLOAD, so
  // `act LOAD` over the corpus writes ~7 MB of carriers into one scratch tiddler.
  //
  // The cascade's `[prefix[lar:]…]` catch-all admits the plane by its spelling, and a live `change`
  // listener carries every wiki edit outbound. Persisting the plane would land the caller's whole payload
  // in the CRDT a second time as ONE monolithic record: a change of that size exhausts the automerge WASM
  // module's linear memory, and a terminated module projects nothing afterwards.
  //
  // So the refusal sits HERE, in the module the law names, ahead of the cascade — the cascade routes
  // among bags and stays the operator's to edit, and no edit of it may re-open this.

  /**
   * NAME THE FACE THE NEXT HAND OF `title` WEARS: a tool door that lands a record through the wiki calls this before its
   * `addTiddler` (or `deleteTiddler`). `undefined` clears it, so a hand no session made rides the engine's actor.
   */
  wearNext(title: string, face: string | null | undefined, act?: string): void {
    if (face === undefined) this.handFaces.delete(title);
    else this.handFaces.set(title, face);
    // THE ACT TAGS AS IT CROSSES: the receipt of the title's next write names it; a hand no act names reads `hand`.
    if (act === undefined) this.handActs.delete(title);
    else this.handActs.set(title, act);
  }

  /** NAME THE HEADS THE NEXT HAND OF `title` BUILDS ON: the write lands at them in `bag`, beside whatever landed since. */
  landAt(title: string, bag: string, heads: readonly string[]): void {
    this.handBase.set(title, { bag, heads });
  }

  /**
   * AN ACT ASKS FOR ITS RECEIPTS, AND NOTHING ELSE KEEPS ONE: the act names itself (`<act>#<request>`) before it writes, and
   * `done()` drains every owed write and answers the receipts its writes left, for the act's own answer. No ring stands and
   * no record lands: a hand's save stamps nothing (the CRDT names its actor), and a write no collector asks for computes no digest.
   */
  collectReceipts(act: string): { done(): Promise<ShoreReceipt[]> } {
    const kept: ShoreReceipt[] = [];
    this.collectors.set(act, kept);
    return {
      done: async () => {
        // The act's writes reach the bridge on the wiki's next dispatch; then every owed write drains.
        try { await this.awaitWikiDispatch(); await this.boundary(); } finally { if (this.collectors.get(act) === kept) this.collectors.delete(act); }
        return kept;
      },
    };
  }

  /** True where an act asked for its receipts: only then does a write it moved compute a digest pair. */
  collects(act: string): boolean {
    return this._collecting(act);
  }

  /** A write stamps only where an ACT moved it and asked: a hand's save and a surfaced draft never stamp, whoever asks. */
  private _collecting(act: string): boolean {
    return act !== HAND_ACT && act !== PARALLEL_DRAFT_ACT && this.collectors.has(act);
  }

  /**
   * A WRITE AN ACT MOVED PAST THE SHORE (a door's `bag=` landing or a layer's one change inside that act) joins the act's receipts.
   * A face left unnamed reads as the engine's worn face; with no collector for the act, nothing keeps it.
   */
  stampDoorWrite(receipt: Omit<ShoreReceipt, "face"> & { readonly face?: string | null | undefined }): void {
    this._stamp({ ...receipt, face: receipt.face === undefined ? this.wornFace : receipt.face });
  }

  /** Hand one receipt to the act that asked for it; a receipt no act asked for goes nowhere. */
  private _stamp(receipt: ShoreReceipt): void {
    this.collectors.get(receipt.act)?.push(receipt);
  }

  /**
   * The flush's custody turn: where the write rides as a votum, the title settles here (nothing saves as the worn face) and the
   * holder's standing record lands back in the wiki; the votum's outcome reaches the wiki as the holder's own wave. A vow that
   * fails leaves the title owed on the alert rail, as a refused store write does.
   */
  private async _votumLeaves(title: string, bag: string, fields: Record<string, string> | null, state: unknown, face: string | null, act: string): Promise<boolean> {
    let rode: boolean;
    try { rode = await this._rodeAsVotum(title, bag, fields, face, act); }
    catch (error) {
      this.lastFlushWrote.set(title, false);
      this.failedAtTeardown.set(title, error);
      this._raiseUnsaved(title, bag, error);
      throw error;
    }
    if (!rode) return false;
    this.handFaces.delete(title);
    this.handActs.delete(title);
    if (this.handed.get(title) === state) this.handed.delete(title);
    this.lastFlushWrote.set(title, false);
    this.failedAtTeardown.delete(title);
    this._clearUnsaved(title);
    // The hand counts as handed off (`sent`), so the holder's record lands over it rather than meeting it as a hand to save again.
    this.sent.set(title, state);
    this._relandFrom(title, bag);
    return true;
  }

  /** The hash of the value the store last landed for the title, or null where none stood. */
  private _landedHash(title: string): string | null {
    const known = this._knownOf(title);
    return known === null || known === undefined ? null : shoreRecordHash(extractFields(this.tw5, known));
  }

  /** The face a title's write wears for its receipt: the door's named face, else the engine's. */
  private _receiptFace(title: string): string | null {
    return this.handFaces.has(title) ? this.handFaces.get(title)! : this.wornFace;
  }

  /**
   * CUSTODY FACE AGAINST FACE: where the custody port names another face holding `bag`, the write rides as a votum to that face
   * and never saves here. Answers true where it rode (the receipt stamped, the holder's record landing back in the wiki).
   */
  private async _rodeAsVotum(title: string, bag: string, fields: Record<string, string> | null, face: string | null, act: string): Promise<boolean> {
    const custody = this.caps.custody;
    if (!custody) return false;
    const holder = await custody.holderOf(bag, face);
    if (holder === null || holder === face) return false;
    const before = this._landedHash(title);
    let bare: Record<string, string> | null = null;
    if (fields !== null) {
      bare = withoutDraftBase(fields);
    }
    // A put patches over what stands: a field the hand dropped rides as `unset`, so the holder lands the hand's record whole.
    const known = this._knownOf(title);
    const dropped = bare === null || known === null || known === undefined ? []
      : Object.keys(extractFields(this.tw5, known)).filter((name) => name !== "title" && !Object.hasOwn(bare!, name));
    const args: Record<string, unknown> = bare === null
      ? { bag, title, ...(before !== null ? { base: before } : {}) }
      : { bag, title, fields: bare, ...(dropped.length > 0 ? { unset: dropped } : {}), ...(before !== null ? { base: before } : { create: true }) };
    const id = await custody.vow({ holder, vower: face, verb: bare === null ? "tiddler-delete" : "tiddler-put", args, act });
    this._stamp({ kind: "votum", title, face, before, after: shoreRecordHash(bare), bag, act, votum: { id, holder } });
    return true;
  }

  /** The origin field naming the face the title's pending hand wore, or nothing. */
  private _handFace(title: string): { readonly face?: string | null } {
    return this.handFaces.has(title) ? { face: this.handFaces.get(title)! } : {};
  }

  saveTiddler(tiddler: unknown): Promise<void> {
    const fields = extractFields(this.tw5, tiddler);
    const title  = fields["title"] ?? "";

    // THE VOLATILE VM PLANE NEVER PERSISTS, and no cascade edit may lift that.
    if (neverPersists(title)) return Promise.resolve();

    // THE ACT BINDS TO THE VALUE IT WROTE: a door's or an act's tag rides the exact tiddler this dispatch carries, so a later
    // hand of the same title (a new value) never wears it, and the receipt names who made the state that leaves.
    const pendingAct = this.handActs.get(title);
    if (pendingAct !== undefined && tiddler !== null && typeof tiddler === "object") {
      this.valueTags.set(tiddler, { act: pendingAct, face: this._receiptFace(title) });
      this.handActs.delete(title);
    }

    // A draft's base is captured at its first write; a title that carries no `draft.of` is no draft.
    if (fields["draft.of"] !== undefined) {
      try { this._teachDraft(title, fields); }
      catch (error) { return Promise.reject(error); }
    } else this.began.delete(title);

    if (!this.drain.owes(title) && !this.handBase.has(title)) {
      const entry = this.ledger.landedOf(title);
      if (entry?.bag && entry.heads) this.handBase.set(title, { bag: entry.bag, heads: entry.heads });
    }
    // A mark names the title; the flush reads the wiki. Only a value the wiki does not hold rides pinned.
    if ((this.tw5.$tw.wiki.getTiddler(title) ?? null) === tiddler) this.handed.delete(title);
    else this.handed.set(title, tiddler);
    return this._answer(title, this.drain.mark(title));
  }

  /** `behind` names the saves of the same tick: this removal leaves once each of them rests. */
  deleteTiddler(title: string, behind: readonly string[] = []): Promise<void> {
    // Nothing volatile ever landed, so nothing volatile gets a tombstone (see `saveTiddler`).
    if (neverPersists(title)) return Promise.resolve();
    // A DELETE ROUTES LIKE A SAVE, and the tiddler is already gone from the wiki when this runs — so
    // a rule reading a FIELD (`draft.of`) would route its creation and drop its deletion, leaving a
    // record that resurrects on the next boot. The landed ledger answers first; a title never
    // seen this session falls back to the cascade's title read. `_tombstoneBag` then picks the bag by the
    // composition's layer order: the landed layer when it sits at or above the working layer, the working
    // layer when the title landed beneath it.
    if (!this.drain.owes(title) && !this.handBase.has(title)) {
      const entry = this.ledger.landedOf(title);
      if (entry?.bag && entry.heads) this.handBase.set(title, { bag: entry.bag, heads: entry.heads });
    }
    if (this.tw5.$tw.wiki.getTiddler(title)) this.handed.set(title, null);
    else this.handed.delete(title);
    return this._answer(title, this.drain.markAfter(title, behind));
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /** The wiki as the one family law reads it (`@lararium/mesh/family`). A title the wiki dropped reads by its last landed words; `landedFirst` reads the page as it stood before the edit in hand. */
  private _familyView(landedFirst = false): FamilyView {
    const wiki = this.tw5.$tw.wiki, plain = wikiFamilyView(wiki as never);
    const landed = (title: string): FamilyFields | undefined => (this.ledger.landedOf(title)?.tiddler as { fields?: FamilyFields } | null | undefined)?.fields;
    return wikiFamilyView(wiki as never, { read: (title) => landedFirst ? landed(title) ?? plain.read(title) : plain.read(title) ?? landed(title) });
  }

  /** Every component beneath a title, at every depth; a title the wiki dropped still names them by its landed words. */
  private _beneath(title: string, landedFirst = false): string[] {
    return componentsBeneath(this._familyView(landedFirst), title).filter((uri) => uri !== title);
  }

  /**
   * WHAT LEAVES WITH A TITLE (the one family law, `@lararium/mesh/family`): every component beneath it. A
   * component the wiki still holds (the delete named the root alone) and a component the wiki already
   * dropped and still owes the store (the meme door removed the family title by title) both ride the
   * title's own change, where the router lands their tombstone in the same bag. A component whose tombstone
   * lands in another layer leaves `apart`, on its own road: cross-bag atomicity cannot exist.
   */
  private _leavingWith(title: string, bag: string): Leaving {
    const wiki = this.tw5.$tw.wiki;
    const riders: LeavingRider[] = [];
    const apart: string[] = [];
    const routed = (uri: string): string | null => {
      try { return this._tombstoneBag(uri, this.lastWriteBag.get(uri) ?? (this.ledger.landedOf(uri)?.bag as string | undefined) ?? bag); }
      catch (error) { if (error instanceof UnroutedSaveRefusal) return null; throw error; }
    };
    for (const uri of this._beneath(title)) {
      if (neverPersists(uri) || this.sent.has(uri)) continue;
      const standing = wiki.getTiddler(uri) !== undefined;
      // One the wiki already dropped rides only while the shore still owes its leaving.
      if (!standing && (!this.drain.owes(uri) || this.handed.has(uri))) continue;
      const to = routed(uri);
      if (to === bag) riders.push({ uri, acks: this.writeAcks.get(uri) ?? 0, standing });
      else if (standing) apart.push(uri);
    }
    return { riders, apart };
  }

  /** The family's change landed: the wiki drops each member it still holds, and each rider reads as written. */
  private _settleLeaving(leaving: Leaving, bag: string): void {
    const wiki = this.tw5.$tw.wiki;
    for (const rider of leaving.riders) {
      this.lastWriteBag.set(rider.uri, bag);
      if (rider.standing && wiki.getTiddler(rider.uri)) wiki.deleteTiddler(rider.uri);
      // A member the store took as a noop raises no envelope, so no return wave will clear its `sent`.
      if ((this.writeAcks.get(rider.uri) ?? 0) === rider.acks && this.sent.get(rider.uri) === null && !rider.standing) this.sent.delete(rider.uri);
    }
    // A member another layer holds leaves through its own delete: the router shadows it from where its save would land.
    for (const uri of leaving.apart) if (wiki.getTiddler(uri)) wiki.deleteTiddler(uri);
  }

  /** The family's change was refused: each rider returns to its own owed road. */
  private _returnLeaving(leaving: Leaving, bag: string, error: unknown): void {
    for (const rider of leaving.riders) {
      if (this.sent.get(rider.uri) !== null) continue;
      this.sent.delete(rider.uri);
      if (rider.standing) continue;
      this.drain.mark(rider.uri);
      this._raiseUnsaved(rider.uri, bag, error);
    }
  }

  /**
   * Place a framed root through the engine's meme face (`$tw.lares.meme.place`, the three-way gate over the wiki): the root
   * and its slots land in the wiki as their records, and each drains as its own owed title. A refusal throws, and the title
   * stays owed with the refusal on the alert rail.
   */
  private async _placeFramedRoot(title: string, text: string): Promise<void> {
    const face = (this.tw5.$tw as unknown as LaresTw5Extension).lares?.meme;
    if (!face) throw new Error(`framed-root-unplaced: "${title}" holds a framed meme and this engine carries no meme face to place it`);
    const answer = await face.place(title, text);
    const receipt = answer.decision === "owed" ? await answer.settled! : answer;
    if (receipt.decision === "ingest" || receipt.decision === "noop") return;
    const why = receipt.reason ?? receipt.warnings[0] ?? receipt.diagnostics[0]?.message ?? receipt.decision;
    throw new Error(`framed-root-refused: the gate answered ${receipt.decision} over "${title}": ${why}`);
  }

  /**
   * Write a saved tiddler to the store as its meme FAMILY: the root, the slot children its body
   * splits into (Path H auto-split), and the tombstones of the children it leaves undeclared.
   *
   * ONE CHANGE. Root and children route to the ONE bag the cascade names, so they share one doc, and
   * the family lands through `writeFamily` as a single atomic change — no peer ever sees a root
   * pointing at a tombstoned child.
   *
   * AN ORPHAN IS SHADOWED LIKE ANY HAND DELETE. A child's tombstone routes through `_tombstoneBag`: the
   * landed layer when it sits at or above the working layer, the working layer when the child landed
   * beneath it. An orphan whose tombstone lands in the family's target bag rides the family's own
   * change; one that lands in another layer goes in its own call. A marked child the wiki dropped
   * follows the same router. No hand's tombstone is written beneath the working layer.
   *
   * A DRAFT NEVER SPLITS. A tiddler carrying `draft.of` (the draft switch, recipe-layer-model) is an
   * edit buffer over its target: its body persists whole, ahu blocks and all. Splitting it would
   * rewrite its text to `kahea` refs while its children — titled under the draft, never `lar:` — land
   * nowhere, and routing them by `draft.of` would overwrite the target's live slots before the draft
   * is ever kept. The split happens when TW5 saves the draft back under its target's title.
   */
  private async _writeMeme(
    title:  string,
    fields: Record<string, string>,
    origin: ChangeOrigin,
    targetBag: SlotUri,
    base?: readonly string[],
  ): Promise<void> {
    const { puts, tombstones, strays, split } = this._buildFamily(title, fields, targetBag);
    // The family call carries these children: a later flush of a child whose wiki state matches the record the family put owes the
    // store nothing, so a carrier placed across several change batches leaves its children once, with the root.
    for (const record of puts) if (record.tiddler.title !== title) this.familyPlaced.delete(record.tiddler.title);

    // A PLACED ROOT CARRIES ITS MARKED SLOTS. The flush reads the wiki's state, and a root the wiki already
    // holds in placed form splits into no children: its slot children stand as their own wiki tiddlers, each
    // with its own mark. They ride this family so the root and its slots still land as one change: a marked
    // child the wiki holds joins the puts, a marked child the wiki dropped joins the tombstones, and each
    // reads as sent so its own flush finds nothing left to write.
    const rode: Array<{ uri: string; value: unknown | null; acks: number }> = [];
    if (!split && !isFragmentTitle(title) && fields["draft.of"] === undefined) {
      const wiki = this.tw5.$tw.wiki;
      const marked = (uri: string): boolean => this.drain.owes(uri) && !this.handed.has(uri);
      let beneath: Set<string> | undefined;
      // Slot children carry the root's address plus a fragment, so the marked titles alone name them.
      for (const uri of this.drain.titles()) {
        if (!uri.startsWith(`${title}#`) || !marked(uri)) continue;
        const entry = this.ledger.landedOf(uri);
        if (((entry?.bag as SlotUri | undefined) ?? targetBag) !== targetBag) continue;
        const standing = wiki.getTiddler(uri) as { fields?: Record<string, unknown> } | undefined;
        if (standing) {
          // A component at any depth rides its root's change (the one family law reads the calls).
          beneath ??= new Set(this._beneath(title));
          if (!beneath.has(uri)) continue;
          const persistedSlot = extractFields(this.tw5, standing);
          puts.push(toLarTiddlerRecord({ ...withoutDraftBase(persistedSlot), title: uri }));
          rode.push({ uri, value: standing, acks: this.writeAcks.get(uri) ?? 0 });
        } else if (entry?.tiddler) {
          // A dropped child is a hand's delete: it rides this family only where the router lands it in this
          // bag. Anywhere else its own flush carries it, through the same router.
          let chosen: string;
          try { chosen = this._tombstoneBag(uri, targetBag); } catch (error) { if (error instanceof UnroutedSaveRefusal) continue; throw error; }
          if (chosen !== targetBag) continue;
          if (!tombstones.includes(uri)) tombstones.push(uri);
          rode.push({ uri, value: null, acks: this.writeAcks.get(uri) ?? 0 });
        }
      }
      for (const member of rode) this.sent.set(member.uri, member.value);
    }

    try {
      await this.store.writeFamily(puts, tombstones, origin, { bag: targetBag, ...(base ? { base } : {}) });
      for (const { uri, slot } of strays) {
        // A refused stray already has its own absent hand; that hand owns its retry.
        if (this.drain.owes(uri) && this.handed.has(uri) && this.handed.get(uri) === null) continue;
        try { await this.store.tombstoneInBag(slot, uri, origin); }
        catch (strayError) {
          // Owed as absent: its own hand retries the tombstone though the wiki still holds the orphan at its landed value.
          this.handed.set(uri, null);
          this.failedAtTeardown.set(uri, strayError);
          this._raiseUnsaved(uri, slot, strayError);
          this.drain.mark(uri);
        }
      }
    } catch (error) {
      for (const member of rode) {
        if (this.sent.get(member.uri) !== member.value) continue;
        this.sent.delete(member.uri);
        this.drain.mark(member.uri);
        this._raiseUnsaved(member.uri, targetBag, error);
      }
      for (const record of puts) if (record.tiddler.title !== title) this.familyPlaced.delete(record.tiddler.title);
      throw error;
    }
    for (const record of puts) if (record.tiddler.title !== title) this.familyPlaced.set(record.tiddler.title, record);
    // A member the store took as a noop raises no envelope, so no return wave will clear its `sent`.
    for (const member of rode) {
      if ((this.writeAcks.get(member.uri) ?? 0) === member.acks && this.sent.get(member.uri) === member.value) this.sent.delete(member.uri);
    }
  }

  /**
   * Build a saved tiddler's meme FAMILY: the one transformation the flush and a discrete act share. The
   * root, the slot children its body splits into (Path H auto-split) and the tombstones of the children it
   * does not declare come back as `puts` and `tombstones`; an orphan living in another bag comes back in
   * `strays`. On a record carrying no `draft.of`, the two draft-base fields never persist.
   */
  private _buildFamily(
    title:  string,
    fields: Record<string, string>,
    targetBag: SlotUri,
  ): { puts: LarTiddlerRecord[]; tombstones: string[]; strays: Array<{ uri: string; slot: SlotUri }>; split: boolean } {
    const bodyText = fields["text"] ?? "";
    // A slot child saved at its own address splits under the fragment it already carries: its own
    // slots compose onto that ONE path (`#/a/z`), never a second fragment (`#/a#/z`).
    const cut = fragmentMarkOf(title);
    const isDraft = fields["draft.of"] !== undefined;
    // A RECORD THAT HOLDS NO TEXT LANDS WITH NONE: a pointer names its bytes elsewhere, and an empty `text` beside that name
    // would read as its whole body (`readPointerAddress`), so no reader would ask for the bytes.
    const { parent, children }: ReturnType<typeof splitBodyTiddler> = isDraft || fields["text"] === undefined
      ? { parent: { ...fields, title }, children: [] }
      : cut < 0
        ? splitBodyTiddler(title, "", bodyText, fields)
        : splitBodyTiddler(title.slice(0, cut), title.slice(cut), bodyText, fields);
    // `bag` is the author's and rides through whole.
    const persist = <T extends Record<string, unknown>>(record: T, draft: boolean): T => {
      return (draft ? record : withoutDraftBase(record)) as unknown as T;
    };

    const puts: LarTiddlerRecord[] = [toLarTiddlerRecord({ ...persist(parent, isDraft), title })];
    const tombstones: string[] = [];
    const strays: Array<{ uri: string; slot: SlotUri }> = [];
    if (isDraft) return { puts, tombstones, strays, split: false };

    const newChildren = new Set<string>();
    for (const child of children) {
      const childTitle = String(child["title"] ?? "");
      if (!childTitle.startsWith("lar:")) continue;
      newChildren.add(childTitle);
      puts.push(toLarTiddlerRecord({ ...persist(child, false), title: childTitle }));
    }

    // WHAT AN EDIT DROPS: the page as it last landed, less the page as it reads now, at every depth. A section leaves once nothing in the
    // page calls it; a house part leaves where a body typed whole brings none. A text that never called a title drops nothing.
    const rootUri = cut < 0 ? title : title.slice(0, cut);
    const typed = new Map<string, FamilyFields>([[title, parent], ...children.map((child) => [String(child["title"] ?? ""), child] as const)]);
    const standsNow = this._familyView();
    const now = wikiFamilyView(this.tw5.$tw.wiki as never, {
      read: (uri) => {
        const owner = children.length > 0 ? partOwnerOf(uri) : null;
        return typed.get(uri) ?? (owner !== null && typed.has(owner) ? undefined : standsNow.read(uri));
      },
    });
    const kept = new Set([...kaheaChildUris(rootUri, String(parent["text"] ?? "")), ...componentsBeneath(now, title)]);
    const orphans = this._beneath(title, true).filter((uri) => !kept.has(uri) && !newChildren.has(uri));
    for (const uri of orphans) {
      const slot = this._tombstoneBag(uri, (this.ledger.landedOf(uri)?.bag as string | undefined) ?? targetBag) as SlotUri;
      if (slot === targetBag) tombstones.push(uri);
      else strays.push({ uri, slot });
    }
    return { puts, tombstones, strays, split: children.length > 0 };
  }
}
