/**
 * tiddler-verbs — `wiki-filter` / `tiddler-get` / `wiki-render` / `tiddler-put` / `tiddler-delete` / `wiki-status`,
 * the TIDDLER DOOR: every act TiddlyWiki defines over one record or one wiki's engine, answered by the island's own
 * `$tw` and never by a second parser (lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout #/a-lean, Shape D, lane 1).
 *
 * The contract every skin (this, the CLI's `lares get|put|delete|rename`, the MCP seat's `tiddler_*|wiki_*`) carries verbatim:
 *
 *   wiki-filter    { recipe, filter, fields?, collapse?, match?, context?, depth?, after?, limit?, maxBytes? } → { recipe, filter, titles | entries, total, next, asOf, withheld? }
 *                                                                         (`match` adds each entry's `lines: [{n, text, cut?}]` and `matches`; `depth: "card"` each entry's
 *                                                                          `has` line, `depth: "whole"` the has line and the text, or its matching lines beside `match`)
 *   tiddler-get    { recipe, title, meme?, aperture?, slot?, after?, fields?, maxBytes? }
 *                                                                         → { has, recipe, address?, title, lens, tiddler?: { fields, hash, textHash, bag, position, family?, omitted? } | null,
 *                                                                             meme?: { uri, text?, canonicalHash, bytes, slots, slot?, page? }, aperture, next, note? }
 *                                                                         (a bare affordance root no record titles reads the carrier the stack seats: `title` names it, `address` the root)
 *   wiki-render    { recipe, title | text, type?, form?, after?, maxBytes? } → { recipe, title, form, text, bytes, truncated, next }
 *   tiddler-put    { recipe | bag [realm], title, text?, fields?, unset?, tagsAdd?, tagsRemove?, cut?, base?, create?, dry? }
 *                                                                         → { recipe?, title, decision: put|noop|conflict|exists, bag, layer?, created, changed, hash, textHash, position, family?,
 *                                                                             canonicalHash?, landed?, kept?, tombstoned?, warnings? }
 *   tiddler-delete { recipe | bag [realm], title, base?, family?, mode?, dry? } → { recipe? | bag, title, decision: removed|absent|conflict|refused, mode: plain|kapae|reveal|cut, tombstoned, retracted, hash?,
 *                                                                             parent?, canonicalHash?, landed?, kept?, refusal?, why?, consequence? }
 *   tiddler-rename { recipe, title, to, base?, dry? }                    → { recipe, title, to, decision: renamed|absent|conflict|refused, forwarder?, relinked?, moved?, skipped?, unreachable?, withheld?, hash?, already?, refusal?, why?, consequence? }
 *   wiki-status    { recipe }                                             → { recipe, working, layers: [{ bag, mounted: writable|read-only|promotion-only, read, write, working?, why? }] }
 *
 * A DRY WRITE LANDS NOTHING (comms-ux-enacts landing 7; `mu=_` on the call, `dry: "summary" | "diff"` here). Put, delete and
 * rename walk the same law to the last step: every fence, the ocap, the base, the family law and the three-way gate. A put
 * runs whole over a DRY SEAT (`drySeatOf`), the real seat beneath an overlay that takes every landing and every tombstone, so
 * its answer names what the real put then lands, hash for hash; a delete and a rename stop at the step before their first
 * write. The answer adds `dry` (the depth), `needs` (the base the real call takes: `base`, and `carrierBase` on a family) and,
 * at `diff`, `diff` (each record the call would move: its fields before and after, its text line by line, `lineDiff`).
 *
 * EVERY WIKI ITS ENGINE. `recipe: "default"` answers through the daemon island's live `$tw.wiki`, the daemon mount's daemon
 * wiki. `recipe: <slug>` answers in THAT wiki's own island where the vessel wakes one, or through an engine here (`wiki-engine`: the one per-face engine machinery laid over
 * the wiki's recipe as the face sees it, its canon by reference, the shared working layer and the face's personal
 * layer), which the island's door (`wikis`) composes on the first ask and closes when cold; a write lands in that engine's
 * write layer (`working`, or the face's `personal` where it holds no writer's seat). A wiki the door reaches no engine for
 * (no recipe names it, none of its layers stands for the face, or the island holds no door) refuses `wiki-unreached` by
 * name; `recipe: "daemon"` refuses the same way, since the daemon wiki answers to `default` alone. A reactor reads exactly one
 * of `recipe` / `bag`; the one call (`modules/call.ts`) fills the container from the live `#/takes/container` entry's `default/`
 * param before it dispatches here, so a call never meets a missing container, and naming both refuses `one-of-doubled` there.
 *
 * REACTORS REGISTER BY ADDRESS (`TIDDLER_CALL_SEATS`): each verb here answers one affordance address through the registry
 * `call` dispatches through (`VerbTable.answer`), so `call("get", {title})` lands on `tiddler-get` and its answer carries the
 * carrier receipt.
 *
 * A BAG TAKES ONE RECORD THROUGH ITS OWN STORE. `bag: <slug>` names one bag and no wiki, so no engine runs: a get reads the
 * record from that bag (`bagGet`), a put lands it there and a delete removes it there (`bagSeat`), under the reach and the
 * gates every bag placement walks (a lit sibling's own lane, a realm steward's write, a wiki's instance slot addressed as a
 * bag, a layer the island mounts writable; the Kahu predicate, then the edit cap). The one put law reads the same over a
 * bag as over a wiki, and the answer names the `bag` in place of a `recipe`. The verbs that compute in an engine (a filter,
 * a render, a status, a rename, an action) refuse a bag by name (`wiki-not-anchored`).
 *
 * THE FENCES. The caller's face decides reach: every read asks the face's read cap on the anchor's working bag, and a
 * record another bag answers stays out where the face holds no read on that bag (`withheld` counts them). A filter and a
 * render COMPUTE over a reader's view of the wiki (`readerView`) that holds none of those records, so no operator and
 * no transclusion reads what the face may not: the gate stands inside the engine, never only on the answer. Every write
 * asks the Kahu predicate and the face's write cap on the bag the cascade lands in (wikis-first: the working layer).
 * A title that stays home (`offerWithheldTitle`: the temp and state namespaces, the control and secret homes, `cap/**`;
 * and the volatile VM plane, the daemon's own scratch and verb trail)
 * answers no read and takes no write. Every other record lands natively, as a person's edit in the wiki lands it: a `$:/`
 * title or tag, a module or plugin field and a script type alike (the island holds a document's code as data; its code
 * comes from the floor-admitted preloads alone). A RENDERED TIDDLER (`rendered-from`) takes no put and no delete here:
 * only the renderer writes it, and both refuse `rendered-derives`. No caller's action string rides these doors: an action string
 * runs only as a CARRIER'S OWN ACT (`carrier-act`, landing 13), the `acts/<title>` tiddler a carrier's skin line names, live on
 * the engine under the caller's face, its writes tagged with the act so its answer carries their receipts (the CRDT remembers every hand), and its writing
 * messages (`tm-rename-tiddler`, `tm-relink-tiddler`) through the rename door.
 *
 * THE FAMILY LAW (`@lararium/mesh/family`) DECIDES WHERE A RECORD STANDS AND WHAT A DELETE MOVES. `position` and
 * `family` read through `familyOf`; a delete reads its `consequence` before anything lands, over the reader's view,
 * so a record the face may not read enters no consequence. A plain tiddler leaves. A meme root or slot answers its
 * consequence and `decision: "refused"` (`refusal: "tiddler-delete-in-a-family"`) unless the call names the family act
 * (`family: true`); with it the consequence's acts land as ONE change per layer. A SLOT LEAVES BY THE EXPLICIT CUT: a delete
 * that names `<root>#/<slot>` lands as the put on the slot's parent with `cut` naming it (`cutSlot`), so the parent's text sheds
 * the call, the family reseals, and the answer (`mode: "cut"`) names what the cut tombstoned.
 *
 * A PUT MOVES A FAMILY'S TEXT THROUGH THE THREE-WAY GATE. A root and its slots stand as tiddlers; a text put on one lands as
 * the family (the record takes its place, the carrier recomposes, the gate re-splits and reseals in the root's turn), and a
 * first record of the carrier type founds its family the same way. The answer adds `canonicalHash`, `landed`, `kept`, `tombstoned`. ABSENCE NEVER
 * DELETES: a slot the new text omits stays standing by reference (`kept`); `cut` names the slots that leave.
 * `base` names the heads a read handed back; a hash of the words names no beginning, and the put lands and says so. A PARTIAL BASE
 * (a slot's read, a page short of the end) guards a put on a slot within the span it read and refuses `base-outside-span`
 * beyond it; a put that speaks for the whole carrier refuses it (`base-from-partial`). A slot's text put needs no base and
 * moves the slot's own record alone: its standing `$preamble` / `$postamble` carriage stays.
 *
 * A DELETE DELETES PLAINLY; ONLY A LOWER LAYER MAKES IT A CHOICE (lar:///ha.ka.ba/lares/api/pono/kapae #/core-cut). With
 * no `mode` named, each record leaves its own layer to absent (`mode: "plain"` in the answer): no tombstone rises and no
 * `.kapae` shadow lands on disk, since nothing beneath needs hiding. Where a lower layer holds the title too, or a member
 * rests in a layer this face cannot remove it from, the plain delete refuses `delete-mode-needed` and names both
 * meanings, and the caller names one. `kapae`: a tombstone in a writable layer at or above the working layer, which
 * shadows every record of the title beneath, so the wiki reads the title gone and the lower layers keep theirs. `reveal`:
 * the topmost record retracts to absent and the record beneath surfaces; it refuses `reveal-top-unwritable` where the
 * face cannot write the layer that holds the topmost record. Each act of the consequence names the layers that hold the
 * title (`holds`) and what the wiki reads afterward (`shadowed: [bags]` or `reveals: bag | null`). One mode covers a
 * whole family, and each layer takes its members as one change. A kāpae over a title the wiki reads absent still answers: a plain
 * delete retracts a tombstone that hides nothing, and a reveal retracts one that hides a lower record.
 *
 * EVERY ANSWER STAYS BOUNDED. A filter pages by entries and bytes under a cursor that names the answer it continues
 * (`pageFilterAnswer`, the one page law the record port's `filter` ask shares); a render and a get hold a byte cap.
 *
 * Runs daemon-side (a plain module, never a plugin tiddler).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/tiddler-verbs
 */

import { isUserId } from "@lararium/mesh/user-id";
import { leaveTheWalk } from "./leave-the-walk.js";
import { naluOut } from "./nalu-out.js";
import { pageDrafted, routeBag } from "./bag-cascade.js";
import { forwarderAt, forwarderText, namedByAny, relinkCaught } from "./relink-caught.js";
import { laidMark, MARK_PREFIX } from "./forwarder-pass.js";
import { baseWord, HEADS_WORD } from "@lararium/mesh/crossing/call";
import { NoWorkingLayerRefusal, type CompositeStore } from "@lararium/mesh/composite-store";
import { bagsOf, restsIn, type BagOf } from "./bag-of.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { faceBagWord } from "@lararium/mesh/handed-wiki";
import { DAEMON_BAG_ID, assertStorableTitle, wikiCardOf } from "@lararium/mesh/lar-uris";
import { isPrivateBag, visitUnsearched } from "@lararium/mesh/cross-face-reach";
import type { FaceWikis } from "./face-wikis.js";
import { PLACE_WIKIS } from "@lararium/mesh/recipe-planes";
import { bookReader, landsOn, placeAt, sharersSaid, type BookReader, type LeadAsked, type Led } from "@lararium/mesh/book-reader";
import { CROSS_LISTENABLE, crossingRead, unreachedAnswer, type CrossingEvent } from "@lararium/mesh/crossing/papalohe";
import { PIN_HASH, refSplit } from "@lararium/mesh/spirit-summons";
import { verifyCidBytes } from "@lararium/mesh/cas-transit";
import { ridesAsPointer } from "@lararium/mesh/content-handle";
import { isContentAddress, POINTER_ADDRESS_FIELDS, POINTER_DIGEST_CODE, POINTER_INTEGRITY_CODE, pointerCid, readPointerAddress } from "@lararium/mesh/pointer-address";
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { refuseEffectLedgerWrite } from "@lararium/mesh/effect-record";
import { GLOBAL_IMPORT } from "./rendered-tiddler.js";
import { refuseRenderedWrite, renderedWriteFault, RENDERED_DERIVES_REASON } from "@lararium/mesh/rendered-derives";
import { requireKahuReach, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { wikiSlotOf } from "@lararium/mesh/wiki-island-reach";
import { asksTheDirectory, FLOOR_BAG, HERM_WIKI_SLUG, isHermWiki, isPlaceWiki, wikiBagUri, wikiSlotKindOf, DAEMON_WIKI_SLUG, defaultWritableSlot } from "@lararium/mesh/wiki-recipe";
import { type ChangeOrigin, type LarTiddlerRecord, type EditedSince, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { landsInLayer, type LayerChange } from "./layer-landing.js";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { STAMP_FIELDS, datedWords, formOf, parseTitleList, stringifyDate, stringifyList } from "@lararium/mesh/field-form";
import { draftsOffLive } from "@lararium/mesh/parallel-drafts";
import { askerRefusal } from "@lararium/mesh/hand-refusal";
import { consequence, familyOf, isDraft, isFragmentTitle, partOwnerOf, retractsOf, rootAddressOf, tombstonesOf, type Consequence, type DeleteMode, type FamilyPosition, type FamilyView } from "@lararium/mesh/family";
import { anchorBagOf, bagUriOf, OWN_LAYER_WORDS, ownLayerOf, readBagStore, readContainer, refuseUnstackedLayer, writeBagOf, writeBagStore, type MemeVerbOptions } from "./meme-verbs.js";
import { composeMemberCarrier, CUT_NOT_OMITTED_CODE, dropKaheaCalls, familyReadingIn, framesCarrier, isMemeRoot, placeMeme, readMeme, leaveBy, leavingOf, removeMeme, wikiFamilyView, wikiMemeSink, stageMemeTitle, STAGE_PATH_SHAPE_CODE, STAGE_MEME_PREFIX, type MemeSink } from "./place-meme.js";
import { familyAt, stoodFor, stringsOf } from "./family-at.js";
import { retitled } from "./ingest-gate.js";
import { READ_PAGE_BYTES, byteLength, cardBase, memeBase, readBase, rankAsked, hasLine, memeGradient, pageOfSlot, param, partialSpanOf, slotHasLines, tagTokens, type CarrierSlot, type ApertureEcho } from "./read-gradient.js";
import { readCarrierShape } from "./carrier-shape.js";
import { sectionWords, type TiddlerFields } from "./deserializer.js";
import { arrivingBagOf, arrivingBags, PAGE_AWAITED } from "./floor-arriving.js";
import { canonStanding, HERM_CANON } from "./canon-standing.js";
import { isHouseAlert, staysHome, withheldFromDoor, doorWithheldReason, withheldFromReads } from "./stay-home.js";
import { filtersText, functionPragmasOf } from "./house-filters.js";
import { FLEETING, overView, viewOfReach, weighReach, type Reach } from "./reader-view.js";
import { pageFilterAnswer, filterCursor, checkFilter, visitFilterOf, lineLensOf, matchingLines, WIKI_FILTER_ENTRIES, WIKI_FILTER_BYTES, WIKI_ANSWER_BYTES_MAX, type FilterEntry, type FilterPage, type FilterWiki, type VisitFilter } from "./filter-page.js";
import { idsNamed } from "./filters/lar-who.js";
import { bookOf, type BookWiki } from "./filters/lar-book.js";
import { referencesTurned, type ReferenceAsks } from "./references-turned.js";
import { noWikis, notAWiki, seatFor, wikiAsked, wikiCard, wikiNamed, WIKI_CARDS_PLUGIN, type ReachedWiki, type WikiDirectory } from "./wiki-directory.js";
import { optionalStringArg, stringArg } from "./handler-args.js";
import { collectEvents } from "./meme-ast/scanner.js";
import { cutTrees, TREE_DEPTH_MAX, type ParseNode, type WidgetLike } from "./parse-tree-cut.js";
import type { TW5Engine } from "./tw5-vm.js";
import { CALL_MESSAGE, wornOrigin, callHostNow, speakerIn, speaksFrom, watchWithdrawn } from "./verb-dispatcher.js";
import { KILO_POINTER, owes, passesOf, sourceOf } from "./kilo-place.js";
import { isBenchSlot } from "@lararium/mesh/config-defaults";
import { heedChanges } from "./wiki-changes.js";
import { titleUnder, HERM_UNANSWERED, hermTitle, hermUnansweredWords, mentionsOf, movedWords, newerArrivesWords, wikiTitle, type Mentions, type MovedTo } from "@lararium/mesh/wiki-title";
import { CallRefusal, templateOf, evaluatorOf, type CallEvaluator, type EvaluatorWiki, callPackOf, callReaderOf, type CallReader, cureCall, floorReaderOf, type CallFloor, type CallSeat, type CallVoice, type MacroCallParse } from "./modules/call.js";
import { addressOf, faceOfVisit, foldAddressParams, foldRenameTarget, reachAsking, wikiAddressOf, type AddressReach } from "@lararium/mesh/address-fold";
import { dryDepthOf, muWordsOf } from "./modules/mu.js";
import { APERTURE_RANKS, filterRangeArgs, reachesWhole, readRangeArgs, type ApertureRank } from "./modules/aperture.js";
import { newWatchId, watchBookOf, watchTitleOf, WATCH_ID, type WatchWiki } from "./modules/watch.js";
import { wikiCollectReceipts, wikiCollectsAct, wikiHandsLeave, wikiHasShore, wikiHoldsHand, wikiLandsAt, wikiLandsWaves, wikiLandsWhole, wikiStampsReceipt, wikiTitlesRested, wikiWearsNext } from "./island-recipe.js";
import type { TitlesRested } from "./island-adaptor.js";
import { pointerOrWords } from "./pointer-or-words.js";
import { kindIndex, kindOf } from "./memory-kinds.js";
import { FACE_PROFILE, stageRead } from "./memory-profile.js";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { COMPACTION_WORD } from "@lararium/mesh/spirit-shrine";
import { CATALOG_SLUG, refuseCatalogWrite } from "./catalog-wiki.js";
import { refuseTw5DocsWrite } from "./tw5-docs-library.js";
import type { CallSource, VerbContext, VerbReactor } from "./verb-dispatcher.js";
import type { FaceVisits } from "@lararium/mesh/address-fold";
import type { WikiGrantAsked } from "@lararium/mesh/island-protocol";
import { namesWholeWiki, readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { missOf } from "./miss.js";
import type { Miss } from "@lararium/mesh/wiki-title";

export interface TiddlerVerbOptions extends Partial<Pick<MemeVerbOptions, "reach" | "libraryWritable" | "slotStore" | "realmReadable" | "realmWritable" | "realmRefusal" | "recipeOf" | "writeSlot" | "faceLane">> {
  readonly composite: CompositeStore;
  /** The daemon island's engine: its live `$tw.wiki` answers every verb here. Read lazily, at verb time. */
  readonly tw5: Pick<TW5Engine, "$tw">;
  /** This door serves one bag's record beside its wiki by that bag's own store: no engine of the wiki stands here. */
  readonly bagsAlone?: true;
  /** The titles a held watch had answered before its wiki moved: it goes on from them. The door hands these over, never a caller. */
  readonly answered?: readonly string[];
  /**
   * THE NAMED WIKIS' DOOR: a registered wiki's own engine under the island's worn face (`wiki-engine`), or null where the face
   * reaches no such wiki. `write` asks for the face's write layer of it (minted where none stands). Absent: every named wiki
   * refuses `wiki-unreached`.
   */
  readonly wikis?: {
    of(slug: string, need: { readonly write: boolean }): Promise<NamedWikiEngine | null>;
    /** The carriers of a wiki that runs in its own island alone, as that island hands them; null where the wiki answers by `of`. */
    carriers?(slug: string, ctx: VerbContext): Promise<CallReader | null>;
    /** A record read that names its wiki, answered in that wiki's own island; absent, the caller's own read answers by `of`. */
    get?: VerbReactor;
  };
  /** Set on a named wiki's engine options alone: the wiki this engine composes. Absent: the daemon anchor. */
  readonly wiki?: { readonly slug: string; readonly gate?: string };
  readonly kahuReach?: KahuReachSource;
  /** A house canon bag's floor snapshot, where the floor this island mounted carries one (it rests public by CID). */
  readonly floorCanon?: (bag: string) => LarTiddlerStore | null;
  /** The corpus CAS, by CID alone: a whole read takes a pointer's bytes here and verifies them. Absent: a pointer answers its handle. */
  readonly resolveByCid?: (cid: string) => Promise<Uint8Array | null>;
  /**
   * EACH FACE'S REALM, BOUND TO ITS DAEMON WIKI (a-realm-always-holds-its-own-wiki): `<realm>:lar:///x` folds to that face's daemon
   * wiki, never to a wiki of the face's own name. Maps a face's pet name to the space its daemon wiki rests in (the worn face:
   * `default`). Absent: no face names a realm here, and only a labelled realm folds by name.
   */
  readonly faceRealms?: (ctx: VerbContext) => Readonly<Record<string, string>>;
  /** THE REALMS THE HOUSE LABELS (`config/realm-labels`), read at each call: each (owner, slug) a label names reads as the prefixed word
   *  `<owner>:<slug>` of the wiki the book already binds to that slug. A label names a wiki and seats no one. */
  readonly realmLabels?: () => ReadonlyArray<import("@lararium/mesh/island").RealmWord>;
  /** The wikis the asking face's own catalog names, where that face stands lit beside the one this engine wears; null for the worn face. */
  readonly wikisOf?: (ctx: VerbContext) => Promise<FaceWikis | null>;
  /** Where no vessel hands its books over (a wiki's own thread): put one word to the house that placed this call. */
  readonly leads?: ((asked: LeadAsked) => Promise<Led>) | undefined;
  /** Whether a bag of this very address stands in a catalog this island reads. Absent: none does. */
  readonly bagStands?: (uri: string) => Promise<boolean>;
  /** The id of each bag the asking face made and calls by this word. Absent: its words name no bag. */
  readonly bagsCalled?: (word: string, ctx: VerbContext) => Promise<readonly string[]>;
  /** Whether the face that asks wears this engine's own book of names, read off its proven presenter. Absent: one face alone asks here. */
  readonly wearsBook?: (ctx: VerbContext) => boolean;
  /** A PUT TO ANOTHER FACE'S REALM LEAVES A RECORD THERE (a-face-leaves-things-for-another-at-once): the island that holds the faces vows it to that face's own hand and answers by the drain. */
  readonly leave?: (input: import("./verb-dispatcher.js").LeaveInput) => Promise<import("./verb-dispatcher.js").LeaveAnswer>;
  /** The other faces this house holds, asked per call: a lit face's realm folds to a visit, a dark one's refuses by name. */
  readonly visits?: (ctx: VerbContext) => FaceVisits;
  /**
   * EVERY WIKI THE LIT FACES REACH, asked per call (one-ask-visits-every-wiki): each wiki with the standing road that opens it, the
   * faces that stand locked, and how the asking face spells an address. Absent: no wiki lists here, and a `:visit` refuses.
   */
  readonly directory?: (ctx: VerbContext) => Promise<WikiDirectory<VisitedEngine>>;
}

/**
 * A wiki a visit opened. Its own island answers the visit's asks (`ask`, the `wiki-visited` read sent across), so no second engine of it
 * stands; or it stands in this island, and answers through the options its engine reads by. A visit reads alone, so no road to leave a
 * thing for another face rides either.
 */
export type VisitedEngine = {
  /** The space the asking face reads the wiki as, for its answers' addresses. */
  readonly space: string;
  readonly visited?: string;
} & (
  | { readonly ask: (args: Readonly<Record<string, unknown>>) => Promise<Record<string, unknown>> }
  | { readonly ask?: undefined; readonly opts: TiddlerVerbOptions & { readonly leave?: never }; readonly cap: VerbContext["cap"] }
);

/** What the named wikis' door answers: the wiki's own engine and composition, and the bag a read gates on where no write layer stands. */
export interface NamedWikiEngine {
  readonly tw5: Pick<TW5Engine, "$tw">;
  readonly composite: CompositeStore;
  readonly gate?: string;
}

// ── THE BOUNDS AND THE PAGE LAW live in `filter-page.ts`, the leaf the record port's `filter` ask shares ──

export { pageFilterAnswer, checkFilter, WIKI_FILTER_ENTRIES, WIKI_FILTER_BYTES, WIKI_ANSWER_BYTES_MAX } from "./filter-page.js";
export type { FilterPage, FilterPageQuery, FilterEntry, FilterWiki } from "./filter-page.js";
/** The bytes one render or one get answers by default. */
export const WIKI_RENDER_BYTES = 65_536;

const utf8 = new TextEncoder();
const bytesOf = (value: unknown): number => utf8.encode(typeof value === "string" ? value : JSON.stringify(value)).length;
const digestOf = (value: unknown): string => sha256HexBytesSync(canonicalJsonBytes(value));

function countArg(raw: unknown, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && /^[0-9]+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  return Number.isInteger(n) && n >= 1 ? Math.max(min, Math.min(n, max)) : fallback;
}

/** A list argument: an array of names (the MCP seat), or one comma-joined string (the CLI). */
function namesArg(raw: unknown): string[] | null {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" && raw.trim() !== "" ? raw.split(",") : null;
  if (list === null) return null;
  return list.map((name) => String(name).trim()).filter((name) => name !== "");
}

/**
 * The fields an `unset` names: an array (the MCP seat) or one string (the CLI), each entry parted on commas AND spaces, as a
 * field name holds neither. `unset='catma hooili'` names two fields, never one field no record carries (a silent noop).
 */
function unsetNames(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  return list.flatMap((entry) => String(entry).split(/[,\s]+/)).filter((name) => name !== "");
}

const flagOn = (raw: unknown): boolean => raw === true || raw === "true" || raw === "1";

// ── THE ENGINE, AS THIS DOOR READS IT ─────────────────────────────────────────────────────────────────

interface EngineTiddler { fields: Record<string, unknown>; getFieldString(name: string): string; getFieldStrings(): Record<string, string> }
interface EngineWiki extends FilterWiki {
  isShadowTiddler(title: string): boolean;
  getShadowSource(title: string): string | null;
  filterTiddlers(filter: string, widget?: unknown, iterator?: unknown): string[];
  makeTiddlerIterator(titles: string[]): unknown;
  parseTiddler(title: string): unknown;
  makeWidget(parser: unknown, options: { variables: Record<string, string> }): { render(container: unknown, nextSibling: null): void };
  getTiddler(title: string): EngineTiddler | undefined;
  tiddlerExists(title: string): boolean;
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  relinkTiddler(from: string, to: string, options?: unknown): void;
  each(callback: (tiddler: EngineTiddler, title: string) => void): void;
  eachShadow(callback: (tiddler: EngineTiddler, title: string) => void): void;
  eachTiddlerPlusShadows(callback: (tiddler: EngineTiddler, title: string) => void): void;
  eachShadowPlusTiddlers(callback: (tiddler: EngineTiddler, title: string) => void): void;
  allTitles(): string[];
  allShadowTitles(): string[];
  renderText(outputType: string, textType: string, text: string, options?: { variables?: Record<string, string> }): string;
  parseText(type: string, text: string): { tree?: unknown[] };
}
interface Engine {
  wiki: EngineWiki;
  rootWidget: unknown;
  fakeDocument: { createElement(name: string): { innerHTML: string; textContent: string } };
  Tiddler: new (...fields: Array<Record<string, unknown>>) => EngineTiddler;
  utils: { parseStringArray(value: string): string[] | null; stringifyList(list: readonly string[]): string };
}
const engineOf = (opts: TiddlerVerbOptions): Engine => opts.tw5.$tw as unknown as Engine;

/** The config tiddler naming where a `lar:` save lands in a wiki (`island-recipe` seeds it). */
const CURRENT_WIKI_HERM = "lar:///ha.ka.ba/lararium/config/current-wiki-herm";
/** The herm's own records, by name: the bag-paths cascade sends them to the herm's layer. */
const HERM_RECORDS = "lar:///ha.ka.ba/herm/";

/** A record's fields as strings, as TiddlyWiki writes them. */
function readRecord(tiddler: EngineTiddler): { fields: Record<string, string> } {
  return { fields: tiddler.getFieldStrings() };
}

const sha = (value: string): string => `sha256-${value}`;
/** The base a writer hands back: a digest over every field the record carries (the residency stamp left out). */
const hashOf = (fields: Record<string, string>): string => sha(digestOf(fields));
/**
 * A BASE IS DOCUMENT HEADS (`heads:<h1>,<h2>`): the moment a reader saw, handed back as it came. A write lands at those heads and merges
 * from there, so a meme or tiddler that moved since keeps both hands' words (a field two hands moved reads as a draft, a delete raises the kāpae).
 */
const HEADS_BASE = HEADS_WORD;
const headsBase = (heads: readonly string[] | null | undefined, card = false): string | null =>
  heads && heads.length > 0 ? cardBase(baseWord(heads), card) : null;
const headsOfBase = (base: string | null): string[] | null =>
  base !== null && base.startsWith(HEADS_BASE) ? base.slice(HEADS_BASE.length).split(",").filter((head) => head !== "") : null;
const sameHeads = (a: readonly string[], b: readonly string[] | null | undefined): boolean =>
  b !== null && b !== undefined && a.length === b.length && a.every((head) => b.includes(head));
/**
 * THE ACT A DOOR WRITE CROSSES WITH (landing 13): the invocation's action and its request id, `<action>#<request>`. The shore's
 * receipt of each record the door lands names it; a carrier's act hands its own `acts/` title as the action, so every write
 * the act moves (its own action string's and the doors its messages reach) reads as that act.
 */
const actOf = (ctx: VerbContext): string => `${ctx.invocation.action || "verb"}#${ctx.invocation.requestId}`;
const textHashOf = (fields: Record<string, string>): string | null =>
  typeof fields["text"] === "string" ? sha(sha256HexBytesSync(utf8.encode(fields["text"]))) : null;

// ── FAMILY POSITION ───────────────────────────────────────────────────────────────────────────────────

export type TiddlerPosition = FamilyPosition;

// ── THE GATES ─────────────────────────────────────────────────────────────────────────────────────────

interface Anchor {
  readonly engine: Engine;
  /** The bag the door gates on: the write layer, or (a named wiki's read where no write layer stands) its canon. */
  readonly bag: string;
  /** The wiki as the caller names it: `default`, or a named wiki's slug. Every answer carries it. */
  readonly recipe: string;
  /** The wiki's own slug: `daemon` for the anchor. */
  readonly slug: string;
}

const refuseUnreached = (verb: string, why: string): VerbRefusal =>
  new VerbRefusal("wiki-unreached", `wiki-unreached: ${verb} — ${why}; \`lares wiki status\` names the wikis this face reaches, and a hostless \`lar:///<path>\` names its daemon wiki (\`lar://<wiki>/<path>\` another, \`herm:lar:///<path>\` the herm every face shares).`);

/**
 * THE NAMED WIKI'S OPTIONS: where the call names a registered wiki, the options its own engine answers under, or null where
 * the anchor answers (`recipe: "default"`, a bag, or options already a named wiki's). A wiki the door reaches no engine for
 * refuses `wiki-unreached` before a cap ask, a read or a write.
 */
async function namedWikiOptions(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, verb: string, write: boolean): Promise<TiddlerVerbOptions | null> {
  if (opts.wiki) return null;
  const target = readContainer(args, verb);
  // THE TW5 DOCS LIBRARY AND THE CATALOG TAKE NO WRITE, named as a wiki or as a bag (`tw5-docs-name`, `catalog-wiki`).
  if (write) { refuseTw5DocsWrite(target.recipe, verb); refuseTw5DocsWrite(target.bag, verb); refuseCatalogWrite(target.recipe, verb); refuseCatalogWrite(target.bag, verb); }
  if (target.recipe === null || target.recipe === "default") return null;
  if (opts.bagsAlone) return null;
  const slug = target.recipe;
  if (slug === DAEMON_WIKI_SLUG) throw refuseUnreached(verb, `the daemon wiki answers to \`recipe: "default"\` alone`);
  if (!opts.wikis) throw refuseUnreached(verb, `this island holds no door to a named wiki's engine, so "${slug}" answers nothing here`);
  const engine = await opts.wikis.of(slug, { write });
  if (engine === null) throw refuseUnreached(verb, `no wiki "${slug}" this face reaches: no recipe names it, or none of its layers stands for this face`);
  const { wikis: _door, ...rest } = opts;
  return { ...rest, tw5: engine.tw5, composite: engine.composite, wiki: { slug, ...(engine.gate !== undefined ? { gate: engine.gate } : {}) } };
}

/** A reactor that answers the anchor itself, and a named wiki in that wiki's own engine. */
/**
 * THE DOOR READS THE ADDRESS TOO: a door verb run straight (a terminal's `wiki render`, `wiki parse`, a rename) folds `title=lar://<wiki>/…`
 * (and a rename's `to=`) through the one fold the call verb stands on (`foldAddressParams`), so the wiki word the address carries picks the
 * engine and no second reader stands. A hostless title passes as given; a refusal names itself; another lit face's wiki folds to its `target`, which the cross-face door reads.
 */
export async function foldedDoorArgs(opts: DoorReachOptions, verb: string, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Readonly<Record<string, unknown>>> {
  if ((ctx as { addressFolded?: unknown }).addressFolded === true) return args;
  const title = args["title"];
  if (typeof args["bag"] === "string") return args;
  // A NAMED WIKI SPEAKS A WORD TOO: `recipe=notes` reads by the asker's book, as `lar://notes/` does.
  if (typeof args["recipe"] === "string") {
    const word = args["recipe"].trim();
    if (word === "" || word === "default" || word === DAEMON_WIKI_SLUG || isPlaceWiki(word)) return args;
    const { names } = await reachAsking({ names: await namesFor(opts, ctx) }, (asking) => asking.names.lead({ wiki: word })), space = landsOn(names.lead({ wiki: word })), several = names.shared({ wiki: word });
    if (several.length > 0) throw new VerbRefusal("address-word-shared", `address-word-shared: recipe=${word} names ${several.length} wikis; name one: ${sharersSaid(several)}`);
    return space === null || space === "default" || space === word ? args : { ...args, recipe: space };
  }
  // A wiki named whole answers a survey of its layers, and a span that renders or parses in it.
  const whole = namesWholeWiki(title) && (verb === "wiki-status" || ((verb === "wiki-render" || verb === "wiki-parse") && typeof args["text"] === "string" && args["text"] !== ""));
  if (typeof title !== "string" || !(whole || /^(?:[a-z][a-z0-9-]*:)*lar:\/\/[^/]|^(?:[a-z][a-z0-9-]*:)+lar:\/\/\//i.test(title.trim()))) return args;
  const reach = await reachAsking({ ...await doorReach(opts, ctx), whole }, (asking) => {
    for (const said of [title, args["to"]]) if (typeof said === "string") foldAddressParams({ title: said }, asking.names, asking);
  });
  const read = foldAddressParams(args, reach.names, reach);
  const folded = verb === "tiddler-rename" ? foldRenameTarget(args, read, reach.names, reach) : read;
  if (folded.refusal !== undefined) throw new VerbRefusal(folded.refusal.reason, `${folded.refusal.reason}: ${folded.refusal.detail}`);
  return folded.params;
}

type DoorReachOptions = Pick<TiddlerVerbOptions, "tw5" | "faceRealms" | "visits" | "realmLabels" | "wikisOf" | "leads">;

/** The worn wiki's own word at every door, the wikis every house stands, and the catalog, which reads and takes no save. */
const AT_EVERY_DOOR: readonly string[] = ["default", ...PLACE_WIKIS, CATALOG_SLUG];
/**
 * WHAT THE ASKING FACE CALLS THINGS, read at each call: its own names book where the vessel opens it, the wikis its catalog names, and
 * those somebody handed over. With no vessel to say, the house's wikis and the wiki this engine runs answer by the words they run under,
 * and any other word gets asked back, one at a time (`leads`).
 */
export async function namesFor(opts: DoorReachOptions & Pick<TiddlerVerbOptions, "wiki">, ctx: VerbContext): Promise<BookReader> {
  const face = await opts.wikisOf?.(ctx) ?? null;
  const names = bookReader({ mine: face?.mine ?? null, handed: face?.handed ?? [], house: [...AT_EVERY_DOOR, ...face?.slugs ?? [], ...(opts.wiki === undefined ? [] : [opts.wiki.slug])], realms: opts.realmLabels?.() ?? [] });
  return opts.leads === undefined ? names : { ...names, ask: opts.leads };
}

/** The book, the faces and the realms a door folds an address over, read live at each call. */
async function doorReach(opts: DoorReachOptions, ctx: VerbContext): Promise<AddressReach> {
  const realms = opts.realmLabels?.() ?? [], names = await namesFor(opts, ctx);
  return { names, faces: opts.faceRealms?.(ctx), visits: opts.visits?.(ctx), realms };
}

/**
 * A WIKI'S STATUS SAYS WHOSE WIKI ANSWERED (`address`), in front of every road that reaches it: the caller's own wiki under its face's
 * realm, a named one under its word, and another lit face's under that face's realm. A wiki no word reaches answers without one.
 */
export function statusByAddress(opts: DoorReachOptions, run: VerbReactor): VerbReactor {
  return async (args, ctx) => {
    const answer = await run(args, ctx) as Record<string, unknown>;
    if (typeof answer["recipe"] !== "string") return answer;
    const reach = await doorReach(opts, ctx);
    const visited = answer["visit"] === true ? faceOfVisit(answer["face"], reach) : undefined;
    const wiki = answer["visit"] === true && typeof answer["wiki"] === "string" ? answer["wiki"] : answer["recipe"];
    const address = visited === null ? null : wikiAddressOf(wiki, reach, visited);
    return address === null ? answer : { address, ...answer };
  };
}

/** The ctx mark a render reads: the whole address of the wiki that answers, set where that wiki stands elsewhere than the reader's. */
interface LinksAt { readonly linksAt?: string }

/**
 * THE HAND THAT CARRIES A CROSSING READS ITS WORD (`crossingRead`): the wiki that sent the msg holds no names, so the put reads the word by
 * the names of the face it wears. A word that leads nowhere, and a wiki that refuses the msg, answer home: the receipt lands beside the
 * origin's msg and its person sees what went unreached. Every other put passes as given.
 */
export function carriesCrossings(opts: DoorReachOptions & Pick<TiddlerVerbOptions, "wiki">, put: VerbReactor): VerbReactor {
  return async (args, ctx) => {
    if (ctx.invocation.listenable !== CROSS_LISTENABLE) return put(args, ctx);
    const asked = args as unknown as CrossingEvent["args"], { names } = await reachAsking({ names: await namesFor(opts, ctx) }, (asking) => crossingRead(asked, (word) => placeAt(word, asking.names))), home = unreachedAnswer(asked);
    const read = crossingRead(asked, (word) => placeAt(word, names));
    try {
      if (read === null) throw new VerbRefusal("unreached", `unreached: ${asked.recipe} leads to no one wiki here, so ${asked.title} stayed home`);
      return await put({ ...read }, ctx);
    } catch (fault) {
      if (home !== null && fault instanceof VerbRefusal) await put({ ...home }, ctx);
      throw fault;
    }
  };
}

/**
 * A VISITOR'S LINKS LEAVE WHOLE (lar:///ha.ka.ba/kina/the-house-speaks-part-of-the-address#The click, drawn at home): a render that
 * answers for a meme/tiddler in another wiki than the reader's (another lit face's visit, or another wiki's address) draws in that
 * wiki's own engine, and hands it that wiki's address (`wikiAddressOf`, the one speller), so TiddlyWiki's own link widget spells
 * each href through the house cascade (`lar.address`). The reader's own wiki keeps today's hrefs. The fold stands once, here.
 */
export function renderByAddress(opts: DoorReachOptions, run: VerbReactor): VerbReactor {
  return async (spoken, ctx) => {
    const args = await foldedDoorArgs(opts, "wiki-render", spoken, ctx);
    const folded = { ...ctx, addressFolded: true } as VerbContext;
    if (args["form"] !== "html") return run(args, folded);
    const reach = await doorReach(opts, ctx);
    const visited = faceOfVisit(args["target"], reach);
    const space = typeof args["recipe"] === "string" && args["recipe"] !== "" ? args["recipe"] : "default";
    if (visited === null || (visited === undefined && space === (reach.here ?? "default"))) return run(args, folded);
    const linksAt = wikiAddressOf(space, reach, visited);
    return run(args, linksAt === null ? folded : { ...folded, linksAt } as VerbContext);
  };
}

/** The variables a render for a reader elsewhere sets: TiddlyWiki's link widget runs the cascade over each link's target. */
const linksAtVariables = (at: string | undefined): Record<string, string> => at === undefined ? {} : {
  "lares-links-at": at,
  "tv-filter-export-link": "[lar.address<lares-links-at>encodeuricomponent[]addprefix[#]]",
};

// ── THE WIKIS' CARDS ──────────────────────────────────────────────────────────────────────────────────

/** A wiki's card follows its recipe and its seats, so no hand writes one. */
function refuseCardWrite(args: Readonly<Record<string, unknown>>, verb: string): void {
  for (const title of [args["title"], args["to"]]) {
    if (typeof title === "string" && wikiCardOf(title) !== null) {
      throw new VerbRefusal("wiki-card-derived", `wiki-card-derived: ${verb} — ${title.trim()} tells about a wiki and follows its recipe and its seats, so no hand writes it; nothing moved.`);
    }
  }
}

/** Whether a read may look at a card: a card's own title, or words that list the wikis. The other reads take no census. */
export const asksForCards = (args: Readonly<Record<string, unknown>>): boolean =>
  (typeof args["title"] === "string" && wikiCardOf(args["title"]) !== null)
  || [args["filter"], args["text"]].some(asksTheDirectory);

/** One directory per call: the cards a list reads and the roads a visit walks come off the same census. */
const DIRECTORIES = new WeakMap<VerbContext, Promise<WikiDirectory<VisitedEngine>>>();
function directoryOf(opts: TiddlerVerbOptions, ctx: VerbContext): Promise<WikiDirectory<VisitedEngine>> | null {
  let held = DIRECTORIES.get(ctx);
  if (held === undefined && opts.directory !== undefined) DIRECTORIES.set(ctx, held = opts.directory(ctx));
  return held ?? null;
}

/**
 * LAY EVERY WIKI'S CARD where this read runs, as shadows no store holds; a set that stands as it reads lays nothing. A hostless card
 * title (`lar:///ha.ka.ba/wikis/notes`) then names the one card it means: the asking face's own first.
 */
const LAID = new WeakMap<object, string>();
async function withCards(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Readonly<Record<string, unknown>>> {
  const directory = await directoryOf(opts, ctx);
  const engine = opts.tw5 as Pick<TW5Engine, "$tw"> & Partial<Pick<TW5Engine, "setShadowTiddlers">>;
  if (directory === null || typeof engine.setShadowTiddlers !== "function") return args;
  const cards = directory.wikis.map(wikiCard);
  const said = JSON.stringify(cards), wiki = engine.$tw.wiki as object;
  if (LAID.get(wiki) !== said) { engine.setShadowTiddlers(WIKI_CARDS_PLUGIN, cards); LAID.set(wiki, said); }
  const title = args["title"];
  if (typeof title !== "string" || wikiCardOf(title)?.realm !== null) return args;
  const named = wikiNamed(title, directory);
  return named === null ? args : { ...args, title: wikiCard(named.wiki)["title"] };
}

/** Whether an ask visits every wiki: such an ask runs where the roads into all of them stand. */
export const asksAVisit = (args: Readonly<Record<string, unknown>>): boolean => typeof args["filter"] === "string" && args["filter"].includes(":visit");

/** What a verb carries from the door into a wiki's own island: the facts the door alone reads for this ask. */
export async function askedAtDoor(opts: TiddlerVerbOptions & Pick<MemeVerbOptions, "recipesStacking">, args: Readonly<Record<string, unknown>>, ctx: VerbContext, slug: string): Promise<Omit<WikiGrantAsked, "act">> {
  const { linksAt } = ctx as LinksAt, signsAs = await ctx.signsAs?.(speaksFrom(slug)) ?? null;
  const directory = asksForCards(args) ? await directoryOf(opts, ctx) : null;
  const { bag } = readContainer(args, "");
  const stacking = bag === null ? undefined : await opts.recipesStacking?.(bagUriOf(bag));
  return {
    ...(linksAt === undefined ? {} : { linksAt }),
    ...(signsAs === null ? {} : { signsAs }),
    ...(stacking === undefined ? {} : { stacking }),
    ...(directory === null ? {} : { cards: { asker: directory.asker, wikis: directory.wikis.map(({ open: _open, ...card }) => card) } }),
  };
}

/** Every title a reader's view holds, shadows beside the stored ones. */
const titlesSeen = (view: EngineWiki): string[] => [...view.allTitles(), ...view.allShadowTitles()];

/** The miss at a title, over the titles in reach less those that stay in the live engine. */
const missAt = (title: string, titles: readonly string[]): Miss => missOf(title, titles.filter((t) => !staysHome(t)));

/** THE ONE ANSWER OF A READ THAT FINDS NOTHING: `tiddler` null, and beside it what the titles in reach say of the address. */
const missAnswer = (answered: Readonly<Record<string, unknown>>, title: string, titles: readonly string[]): Record<string, unknown> =>
  ({ ...answered, title, tiddler: null, miss: missAt(title, titles) });

function everyWiki(verb: string, write: boolean, make: (opts: TiddlerVerbOptions) => VerbReactor): (opts: TiddlerVerbOptions) => VerbReactor {
  return (opts) => {
    const anchor = make(opts);
    return async (rawArgs, ctx) => {
      let args = await foldedDoorArgs(opts, verb, rawArgs, ctx);
      // The cross-face door answers a visit before this one, so a `target` the fold names here reached an island with no such door.
      if (args["target"] !== rawArgs["target"]) throw refuseUnreached(verb, `title=${String(rawArgs["title"])} names another face's wiki, and this island holds no door to it`);
      const named = await namedWikiOptions(opts, args, verb, write);
      await refuseUnstackedLayer(named ?? opts, readContainer(args, verb), verb);
      const active = named ?? opts;
      if (write) refuseCardWrite(args, verb);
      else if (asksForCards(args)) args = await withCards(active, args, ctx);
      const answer = await (named ? make(named)(args, ctx) : anchor(args, ctx));
      // A PAGE STILL TRAVELLING SAYS SO: a miss names the bag that carries it, and an older copy that stands says a newer one comes. The
      // read asks the island to try those bytes again (`PAGE_AWAITED`).
      if (verb === "tiddler-get" && typeof answer["title"] === "string") {
        const { wiki } = engineOf(active), arriving = arrivingBagOf(wiki, answer["title"]);
        if (arriving !== null) {
          (wiki as unknown as { dispatchEvent?: (type: string, title: string) => void }).dispatchEvent?.(PAGE_AWAITED, answer["title"]);
          if (answer["miss"] !== undefined) return { ...answer, miss: { ...(answer["miss"] as Miss), arriving } };
          return { ...answer, note: [answer["note"], newerArrivesWords(arriving)].filter((said) => typeof said === "string").join("; ") };
        }
      }
      // A delete or a rename that finds nothing says so as a read does.
      if (answer["decision"] !== "absent" || answer["shows"] !== undefined || typeof args["title"] !== "string" || readContainer(args, verb).bag !== null) return answer;
      const { view } = await viewFor(active, anchorOf(active, args, verb), ctx.cap);
      return { ...answer, miss: { ...missAt(args["title"], titlesSeen(view)), ...(answer["miss"] as Miss | undefined) } };
    };
  };
}

/** The wiki this call reaches: the container law, then the anchor or the named wiki these options compose. */
function wikiOf(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, verb: string): { readonly recipe: string; readonly slug: string } {
  const target = readContainer(args, verb);
  const recipe = opts.wiki?.slug ?? "default";
  if (target.recipe !== recipe || target.bag) {
    // A bag's own doors: one record reads, lands and leaves there with no engine running.
    const door = "A bag takes one record through its own store: `lares get title=<title> bag=<slug>` · `lares put title=<title> bag=<slug> because=<reason>` (a put below the engine names why; the wiki's own address, `lar://<wiki>/<path>`, rides the engine) · `lares delete title=<title> bag=<slug> because=<reason>` (a family: `lares delete title=<root> bag=<slug> because=<reason> family=true`); `lares get meme=true bag=<slug>` lists its roots.";
    const named = target.bag ? `bag "${target.bag}" names one layer of a wiki's stack, and the engine runs the whole stack` : `wiki "${target.recipe}" names another engine than this one`;
    throw new VerbRefusal("wiki-not-anchored", `wiki-not-anchored: ${verb} runs in a wiki's own engine; ${named}. ${door} To use ${verb}, name the wiki in the address, \`lar://<wiki>/<path>\` (a hostless \`lar:///<path>\` names the daemon wiki)${verb === "wiki-filter" ? "; `title=lar://<wiki>/` beside the filter names the wiki whole" : ", or where the call carries no title, with `recipe=<slug>`"}.`);
  }
  return { recipe, slug: opts.wiki?.slug ?? DAEMON_WIKI_SLUG };
}

/** The container law, then the anchor: the daemon wiki, or the named wiki these options compose. */
function anchorOf(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, verb: string, write = false): Anchor {
  const { recipe, slug } = wikiOf(opts, args, verb);
  // A READ NEEDS NO LAYER TO SAVE IN: a visit reads past the temp layer that names it, so the daemon wiki's shared layer gates the read.
  if (!opts.wiki) return { engine: engineOf(opts), bag: write ? anchorBagOf(opts) : writeBagOf(opts) || defaultWritableSlot(DAEMON_WIKI_SLUG), recipe, slug };
  // The herm's own records take the herm's layer; every other title takes the bag the wiki's cascade names.
  const herm = String(args["title"] ?? "").startsWith(HERM_RECORDS) ? (engineOf(opts).wiki as { getTiddlerText?: (t: string, d?: string) => string }).getTiddlerText?.(CURRENT_WIKI_HERM, "") : "";
  const layer = herm || writeBagOf(opts);
  // An engine a read woke names the layer a write would mint, though none stands; the read gates on the wiki's canon then.
  if (layer && (write || opts.wiki.gate === undefined || opts.composite.storeForBag(layer))) return { engine: engineOf(opts), bag: layer, recipe, slug };
  if (write || opts.wiki.gate === undefined) {
    throw new NoWorkingLayerRefusal(`The ${verb} into wiki "${slug}"`, "This face holds no layer of the wiki a write lands in (no writer's seat in its working layer and no personal layer of it).");
  }
  return { engine: engineOf(opts), bag: opts.wiki.gate, recipe, slug };
}

/**
 * True for a title that stays home: it answers no read here and takes no write. The volatile VM plane
 * (`lar:///lararium.local.vm/…`) stays home with the temp namespaces: it holds the daemon VM's own scratch, the verb
 * trail among it (each call's invocation rests at `…/verbs/<requestId>` while its reactor runs), never shared truth.
 * A read that counted it would move the answer it reads, and a paged filter would refuse its own cursor on every call.
 */


function refuseWithheld(title: string, verb: string, read = false): void {
  if (read ? withheldFromReads(title) : withheldFromDoor(title)) throw new VerbRefusal("tiddler-withheld", doorWithheldReason(title, verb));
}

/** A bag that rests public: the floor, which carries public bags alone, or one bag the floor carries. No face needs a cap on it. */
const openToAll = (opts: TiddlerVerbOptions, bag: string): boolean => bag === FLOOR_BAG || (opts.floorCanon?.(bag) ?? null) !== null;

/**
 * THE CALLER'S FACE DECIDES REACH. The door's own gate asks the face's read cap on the anchor's working bag. Past it, a
 * record rests in one of the layers the wiki mounts (`wiki.bagOf`): the face reads it where it holds a read on that bag,
 * where the bag rests public (`openToAll`), or where the bag names the daemon wiki's own device-local temp slot.
 * A record no layer holds belongs to the engine itself. One ask per bag per verb.
 */
async function reachOf(opts: TiddlerVerbOptions, anchor: Anchor, cap: VerbContext["cap"]): Promise<(bag: string | null) => Promise<boolean>> {
  const proof = await cap("read", anchor.bag);
  if (!proof.ok) throw new Error(`cap-denied: read on ${anchor.bag} required (${proof.reason ?? "no reason"})`);
  const memo = new Map<string, Promise<boolean>>([[anchor.bag, Promise.resolve(true)]]);
  return (bag) => {
    if (bag === null) return Promise.resolve(true);
    let known = memo.get(bag);
    if (!known) {
      known = (async () => {
        if (wikiSlotKindOf(anchor.slug, bag) === "temp" || openToAll(opts, bag)) return true;
        return (await cap("read", bag)).ok;
      })();
      memo.set(bag, known);
    }
    return known;
  };
}

/** Whether the face reads a record: its title leaves home, and the bag that answered it stands outside `hidden`. */
type Visible = (title: string, tiddler: EngineTiddler | undefined) => boolean;

/**
 * The view a read verb computes over, and the predicate that built it. The door's own gate runs first (`reachOf`); then
 * each bag any record names answers the face's reach once, so the predicate itself reads no cap and stays synchronous
 * inside the engine.
 */
/** The face a watch names as the one that bound it: the presenter the session door verified for the face worn, never a
 *  free-text claim or a bare ordinal; null where the call rode no session (and so names no face to attribute). */
export const watchFaceOf = (ctx: Pick<VerbContext, "worn">): string | null => ctx.worn?.presenter ?? null;

async function viewFor(opts: TiddlerVerbOptions, anchor: Anchor, cap: VerbContext["cap"]): Promise<{ view: EngineWiki; visible: Visible; bagOf: Reach["bagOf"]; mayRead: (bag: string | null) => Promise<boolean>; bagRead: (title: string) => Promise<string | null>; pragmas: string }> {
  const mayRead = await reachOf(opts, anchor, cap);
  const wiki = anchor.engine.wiki;
  const reach = await weighReach(wiki, anchor.bag, mayRead, opts.composite);
  const text = await filtersText(opts.composite, wiki, mayRead);
  const document = (engineOf(opts) as unknown as { fakeDocument?: { createElement(tag: string): unknown } }).fakeDocument;
  // ONE ASK FOR ONE PAGE: the bag that answers it, once this reader may read it. Unknown never reads as the engine's own.
  const bagRead = async (title: string): Promise<string | null> => {
    const rests = reach.restsAt(title);
    if (rests === undefined) throw new VerbRefusal("layer-unknown", `layer-unknown: "${title}" stands in this wiki, and no layer names it yet, so nobody reads it here; ask again once the wiki has settled.`);
    if (!(await mayRead(rests))) throw new Error(`cap-denied: read on ${rests} required (the bag that answers "${title}")`);
    return reach.bagOf(title, undefined);
  };
  return { view: viewOfReach(wiki, reach, document ? { text, document } : null), visible: reach.visible, bagOf: reach.bagOf, mayRead, bagRead, pragmas: functionPragmasOf(text) };
}

/** What a sibling door reads of a reader's view: each record, one record, a filter run under the house widget. */
export interface ReaderViewWiki {
  each(callback: (tiddler: { readonly fields: Readonly<Record<string, unknown>> }, title: string) => void): void;
  getTiddler(title: string): { readonly fields: Readonly<Record<string, unknown>> } | undefined;
  filterTiddlers(filter: string): string[];
}

/**
 * THE READER'S VIEW, LENT TO A SIBLING DOOR (the msg door, `msg-verbs.ts`): the wiki a call's container reaches (the daemon wiki,
 * or a named wiki in its own engine), read as the caller's face may read it (`viewFor`), beside the whole wiki and the predicate
 * that built the view, so the door counts what the view withholds. A bag names no engine and refuses `wiki-not-anchored`.
 */
export async function readerViewOf(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, ctx: VerbContext, verb: string): Promise<{ readonly recipe: string; readonly view: ReaderViewWiki; readonly wiki: ReaderViewWiki; readonly visible: (title: string) => boolean }> {
  const at = (await namedWikiOptions(opts, args, verb, false)) ?? opts;
  const anchor = anchorOf(at, args, verb);
  const { view, visible } = await viewFor(at, anchor, ctx.cap);
  const wiki = anchor.engine.wiki;
  return { recipe: anchor.recipe, view: view as unknown as ReaderViewWiki, wiki: wiki as unknown as ReaderViewWiki, visible: (title) => visible(title, wiki.getTiddler(title)) };
}

/**
 * THE FAMILY VIEW THIS DOOR READS THROUGH: the one family law over a wiki (the reader's view, so a hidden record
 * enters no reading), lent the anchor's layer facts. Every write at the anchor lands in the working layer, so a record
 * another layer answers takes its tombstone there as a shadow; a record's version reads as the `hash` a writer holds.
 */
function familyViewAt(anchor: Anchor, wiki: EngineWiki, layers?: LayerFacts): FamilyView {
  return wikiFamilyView(wiki as never, {
    bagOf: (title) => {
      const top = layers?.of.get(title)?.[0];
      if (top) return top.bag;
      const tiddler = wiki.getTiddler(title);
      return tiddler ? (restsIn(wiki as object, title) ?? anchor.bag) : null;
    },
    writable: (bag) => (layers ? layers.writable.has(bag) : bag === anchor.bag),
    workingBag: () => anchor.bag,
    ...(layers ? { layersOf: (title: string) => layers.of.get(title) ?? [] } : {}),
    version: (title) => { const tiddler = wiki.getTiddler(title); return tiddler ? hashOf(readRecord(tiddler).fields) : null; },
  });
}

/** What the composition holds for a delete's candidates: each title's layers, topmost first, and the layers this face's delete may write. */
interface LayerFacts {
  readonly of: Map<string, Array<{ bag: string; state: "live" | "kapae" }>>;
  readonly writable: Set<string>;
}

/**
 * THE BAG WHOSE WRITE PROOF ADMITS A WRITE TO `bag`. A wiki's temp slot stands device-local, registered nowhere, so no cap names
 * it: a put reaches it under the working layer's proof (`requireWrite` on the anchor, then the cascade routes session state up
 * into temp), and every yang names its yin, so what that face's put laid there its delete removes, under the same proof
 * (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin). Every other layer answers for itself.
 */
function writeProofBagOf(slug: string, bag: string, working: string | null): string {
  return working !== null && wikiSlotKindOf(slug, bag) === "temp" ? working : bag;
}

/** The layers a delete reads (topmost first, minus those the face may not read) and the ones its delete may write. */
async function layerReach(
  opts: TiddlerVerbOptions, anchor: Anchor, cap: VerbContext["cap"], mayRead: (bag: string | null) => Promise<boolean>, asker?: VerbContext["asker"],
): Promise<{ readable: string[]; writable: Set<string> }> {
  const composite = opts.composite;
  const stack = [...composite.layerIds].reverse();
  const workingIndex = composite.layerIndexOf(anchor.bag);
  const writable = new Set<string>();
  const readable: string[] = [];
  for (const bag of stack) {
    if (!(await mayRead(bag))) continue;
    readable.push(bag);
    if (!composite.hasWritableBag(bag) || workingIndex < 0 || composite.layerIndexOf(bag) < workingIndex) continue;
    const proof = writeProofBagOf(anchor.slug, bag, anchor.bag);
    try {
      await requireKahuReach(proof, opts.kahuReach, "tiddler delete", asker);
      if ((await cap("edit", proof)).ok) writable.add(bag);
    } catch { /* a layer the Kahu predicate keeps from this hand takes no delete of its */ }
  }
  return { readable, writable };
}

/**
 * THE LAYERS A DELETE READS. For the target and every title that composes onto its root address (the only titles a
 * component can hold): each mounted layer that holds a record, topmost first, live or a raised kāpae, minus the layers
 * the face may not read. A layer takes this face's delete where the island mounts it writable at or above the working
 * layer (a tombstone shadows only from above, and a canon layer beneath takes no hand's delete: the adaptor's own rule)
 * and the Kahu predicate and the face's write cap both admit it.
 */
async function layerFactsFor(
  opts: TiddlerVerbOptions, anchor: Anchor, cap: VerbContext["cap"], view: EngineWiki, mayRead: (bag: string | null) => Promise<boolean>, title: string,
  asker?: VerbContext["asker"],
): Promise<LayerFacts> {
  const composite = opts.composite;
  const { readable, writable } = await layerReach(opts, anchor, cap, mayRead, asker);
  const address = rootAddressOf(title);
  const prefix = `${address}#`;
  const of: LayerFacts["of"] = new Map();
  for (const candidate of view.allTitles()) {
    if (candidate !== title && candidate !== address && !candidate.startsWith(prefix)) continue;
    const held: Array<{ bag: string; state: "live" | "kapae" }> = [];
    for (const bag of readable) {
      const record = await composite.storeForBag(bag)?.get(candidate);
      if (record) held.push({ bag, state: record.meta?.deleted ? "kapae" : "live" });
    }
    of.set(candidate, held);
  }
  return { of, writable };
}

/** Where a title stands, as an answer names it: its position, and its family's root. */
function placeOf(anchor: Anchor, wiki: EngineWiki, title: string): { position: TiddlerPosition; family: string | null } {
  const reading = familyOf(familyViewAt(anchor, wiki), title);
  return { position: reading.position, family: reading.root };
}
const placeFields = (place: { position: TiddlerPosition; family: string | null }): Record<string, unknown> =>
  ({ position: place.position, ...(place.family ? { family: place.family } : {}) });

/** The write gate, in the one order every write door keeps: the Kahu predicate, then the face's write cap on the landing bag. */
async function requireWrite(opts: TiddlerVerbOptions, anchor: Anchor, cap: VerbContext["cap"], verb: string, asker?: VerbContext["asker"]): Promise<void> {
  await requireKahuReach(anchor.bag, opts.kahuReach, verb, asker);
  const proof = await cap("edit", anchor.bag);
  if (!proof.ok) throw new Error(`cap-denied: edit on ${anchor.bag} required (${proof.reason ?? "no reason"})`);
}

// ── wiki-filter ───────────────────────────────────────────────────────────────────────────────────────

/**
 * ONE ENTRY'S COLLAPSED FORM. A meme root answers the bytes of its whole carrier and its slots (`{slot, bytes, first}`), built by the
 * skinny grain of `memeGradient`, the builder `lares get title=… aperture=measure` reads; a pointer answers the `size` it names; any other
 * record answers the bytes of its text. The slots unfold one at a time by `lares get title=<root> slot=#/<name> aperture=arc`.
 */
async function collapseOf(
  sink: Pick<MemeSink, "titles" | "read">, title: string, fields: Record<string, string>,
): Promise<{ bytes: number; slots?: CarrierSlot[] }> {
  if (isMemeRoot(title, fields) && !isPointer(fields)) {
    const meme = await readMeme(title, sink);
    if (meme !== null) {
      const read = memeGradient(meme, { aperture: "measure" });
      return { bytes: read.bytes, slots: read.slots };
    }
  }
  if (isPointer(fields)) return { bytes: Number(fields["size"]) || 0 };
  return { bytes: byteLength(fields["text"] ?? "") };
}

/** A filter's depth (`depth`, the seat's reading of `mu`): `card` or `whole`, null where none rides; any other word refuses by name. */
function filterDepthOf(raw: unknown): "card" | "whole" | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (raw === "card" || raw === "whole") return raw;
  throw new VerbRefusal("filter-depth-unknown", `filter-depth-unknown: a filter's depth reads card or whole (got ${JSON.stringify(raw)}); a call names it as \`aperture=measure\` or \`aperture=arc\`.`);
}

/** One record a filter answered, where it stands: the wiki that holds it and the view the reader reads it through. */
interface Hit { readonly anchor: Anchor; readonly view: EngineWiki; readonly title: string }

/** A filter over the reader's view; the answer gate then drops a hidden TITLE an index still named, and counts it. */
function answeredBy(view: EngineWiki, visible: Visible, anchor: Anchor, filter: string): { titles: string[]; withheld: number } {
  const answered = view.filterTiddlers(filter);
  const titles = answered.filter((title) => visible(title, anchor.engine.wiki.getTiddler(title)));
  return { titles, withheld: answered.length - titles.length };
}

/**
 * ONE PAGE OVER WHAT A FILTER ANSWERED, in one wiki: `all` names each record as the answer spells it, and `at` says where it stands.
 */
async function pageOver(opts: TiddlerVerbOptions, all: readonly string[], at: (name: string) => Hit, args: Readonly<Record<string, unknown>>): Promise<FilterPage> {
  const window = pageWindow(all, args);
  const entryOf = await entriesOver(opts, window.names, at, args);
  return pageFilterAnswer(all, { ...window.query, ...(entryOf ? { entryOf } : {}) });
}

/** The window of names one page reads, and the cursor and caps it closes by. */
function pageWindow(all: readonly string[], args: Readonly<Record<string, unknown>>): { names: readonly string[]; query: { after?: string; limit: number; maxBytes: number } } {
  const limit = countArg(args["limit"], WIKI_FILTER_ENTRIES, 1, WIKI_FILTER_ENTRIES), after = optionalStringArg(args, "after");
  const { offset } = filterCursor(all, after);
  return { names: all.slice(offset, offset + limit), query: { ...(after === undefined || after === null ? {} : { after }), limit, maxBytes: countArg(args["maxBytes"], WIKI_FILTER_BYTES, 64, WIKI_ANSWER_BYTES_MAX) } };
}

/** The words of a call that say what each entry carries. */
const PAGE_LENS = ["match", "context", "fields", "collapse", "depth"] as const;

/** What each entry of a window carries (fields, depth, collapse, matching lines), read through its wiki's view; null where a page lists names alone. */
async function entriesOver(opts: TiddlerVerbOptions, window: readonly string[], at: (name: string) => Hit, args: Readonly<Record<string, unknown>>): Promise<((name: string) => FilterEntry) | null> {
  // A misspelt lines lens refuses by name (`filter-context-alone`, `filter-context-range`, `filter-match-*`).
  const lens = lineLensOf(args["match"], args["context"]);
  const names = namesArg(args["fields"]);
  const collapse = flagOn(args["collapse"]);
  const depth = filterDepthOf(args["depth"]);
  // THE COLLAPSE LENS: each entry of the page's window carries its bytes, and a meme root its slots, read through the one skinny
  // builder (`collapseOf`: `readMeme` and `memeGradient` at the skinny grain, the has-stack `lares get title=… aperture=measure` answers).
  // The window reads ahead of the page law, which stays sync; an entry the byte cap leaves for the next page costs one wasted read.
  const collapsed = new Map<string, { bytes: number; slots?: CarrierSlot[]; withheld?: number }>();
  if (collapse) {
    // The reader's titles and each wiki's read once for the whole window, never once per entry.
    const listed = new Map<EngineWiki, { readable: string[]; readableSet: Set<string>; held: string[] }>();
    for (const name of window) {
      const { anchor, view, title } = at(name);
      let lists = listed.get(view);
      if (lists === undefined) { const readable = view.allTitles(); listed.set(view, lists = { readable, readableSet: new Set(readable), held: anchor.engine.wiki.allTitles() }); }
      const { readable, readableSet, held } = lists;
      const sink = { titles: () => readable, read: (t: string) => (view.getTiddler(t) as { fields?: TiddlerFields } | undefined)?.fields };
      const entry = await collapseOf(sink, title, readRecord(view.getTiddler(title)!).fields);
      // As `lares get title=… meme=true` names it: slot records this face may not read never enter the slots, and the entry says so.
      const prefix = `${title}#`;
      const withheldSlots = entry.slots === undefined ? 0 : held.filter((t) => t.startsWith(prefix) && !staysHome(t) && !readableSet.has(t)).length;
      collapsed.set(name, withheldSlots > 0 ? { ...entry, withheld: withheldSlots } : entry);
    }
  }
  // THE LINES LENS (S5): `match` names the words (or a `/regexp/`) a line must hold and `context` the lines around each; every
  // entry then carries its record's matching lines, read off the same view the filter ran on, so a sweep takes no read per title.
  // A record that holds no text (a pointer) carries no lines; a withheld title never reaches an entry.
  // THE DEPTH (`mu`, landing 6): `card` hands each entry its has line (`*?`, a page of has lines); `whole` adds the record's text,
  // or beside `match` its matching lines (`*!`, a page whose entries carry their lines). Both read the same view the filter ran on.
  const plain = names === null && !collapse && lens === null && depth === null;
  return plain ? null : (name: string): FilterEntry => {
    const { anchor, view, title } = at(name);
    const tiddler = view.getTiddler(title);
    const record = tiddler ? readRecord(tiddler) : null;
    const held = record?.fields ?? {}, layer = record === null ? null : restsIn(anchor.engine.wiki as object, title) ?? null;
    const fields: Record<string, string> = {};
    for (const field of names ?? []) if (typeof held[field] === "string") fields[field] = held[field]!;
    if (depth === "whole" && lens === null && typeof held["text"] === "string") fields["text"] = held["text"];
    const lines = lens !== null && typeof held["text"] === "string" ? matchingLines(held["text"], lens) : {};
    const has = depth !== null && record !== null
      ? { has: recordHas(name, held, { layer }, placeOf(anchor, view, title), headsBase(writtenHeads(opts, anchor, layer), depth === "card" || typeof fields["text"] !== "string")) }
      : {};
    return { title: name, ...has, fields, ...collapsed.get(name), ...lines };
  };
}

// ── :visit ────────────────────────────────────────────────────────────────────────────────────────────

/** The layers a visit leaves unsearched: what one face keeps for itself, its unsaved edits, and one engine's own session. */
const keptBack = (bag: string): boolean => isPrivateBag(bag) || /^lar:\/\/\/ha\.ka\.ba\/wikis\/[^/]+\/temp$/.test(bag);

/**
 * A WIKI AS ITS SHARED LAYERS READ IT: each record a personal or temp layer answered (or hid under a tombstone) reads from the
 * next shared layer beneath it, or reads absent. A wiki those layers leave untouched answers itself.
 */
async function sharedWikiOf(opts: TiddlerVerbOptions, anchor: Anchor, unsearched: (bag: string) => boolean = keptBack): Promise<Anchor> {
  const { engine } = anchor, { wiki } = engine, composite = opts.composite;
  const layers = [...composite.layerIds].reverse();
  const shared = layers.filter((bag) => !unsearched(bag));
  const covered = new Set<string>();
  const rests = bagsOf(wiki, composite);
  wiki.each((_tiddler, title) => { if (unsearched(rests(title) ?? "")) covered.add(title); });
  // A record a private layer deletes stands in no engine, and a shared layer beneath still holds it for every other reader.
  const kept = layers.filter(unsearched).map((bag) => composite.storeForBag(bag)).filter((store) => store !== null);
  for (const bag of kept.length > 0 ? shared : []) {
    for (const title of await composite.storeForBag(bag)?.listVisible() ?? []) {
      if (covered.has(title) || wiki.tiddlerExists(title)) continue;
      for (const store of kept) if ((await store.get(title))?.meta?.deleted === true) { covered.add(title); break; }
    }
  }
  if (covered.size === 0) return anchor;
  const under = new Map<string, EngineTiddler | undefined>(), beneath = new Map<string, string>();
  for (const title of covered) {
    let found: EngineTiddler | undefined;
    for (const bag of shared) {
      const record = await composite.storeForBag(bag)?.get(title);
      if (!record) continue;
      if (record.meta?.deleted !== true) { found = new engine.Tiddler({ ...record.tiddler, title }); beneath.set(title, bag); }
      break;
    }
    under.set(title, found);
  }
  const view = Object.create(wiki) as EngineWiki & Record<string, unknown>;
  const standing = [...under].filter((entry): entry is [string, EngineTiddler] => entry[1] !== undefined);
  const over = (run: EngineWiki["each"]): EngineWiki["each"] => (callback) => {
    run((tiddler, title) => { if (!under.has(title)) callback(tiddler, title); });
    for (const [title, tiddler] of standing) callback(tiddler, title);
  };
  // A covered page answers for the layer it reads from here, never for the private one above it.
  view["bagOf"] = ((title) => (under.has(title) ? beneath.get(title) ?? null : rests(title))) satisfies BagOf;
  view.getTiddler = (title) => (under.has(title) ? under.get(title) : wiki.getTiddler(title));
  view.tiddlerExists = (title) => (under.has(title) ? under.get(title) !== undefined : wiki.tiddlerExists(title));
  view.each = over((callback) => wiki.each(callback));
  view.eachTiddlerPlusShadows = over((callback) => wiki.eachTiddlerPlusShadows(callback));
  view.eachShadowPlusTiddlers = over((callback) => wiki.eachShadowPlusTiddlers(callback));
  view.allTitles = () => [...wiki.allTitles().filter((title) => !under.has(title)), ...standing.map(([title]) => title)];
  // The engine's indexes hold the layers above; a lookup scans this wiki instead.
  view["getIndexer"] = () => null;
  view["caches"] = Object.create(null);
  view["globalCache"] = Object.create(null);
  view[FLEETING] = true;
  return { ...anchor, engine: Object.create(engine, { wiki: { value: view } }) as Engine };
}

/**
 * THE OPTIONS ANOTHER FACE'S VISIT READS BY, in the engine that stands for the wiki: its shared layers alone, over a composition that
 * holds no other. The daemon document stays out as well, since it holds the vessel's own state. `end` lets the composition go.
 */
export async function visitedOptions<O extends TiddlerVerbOptions>(opts: O): Promise<{ readonly opts: O; readonly end: () => void }> {
  const hidden = (bag: string): boolean => keptBack(bag) || bag === DAEMON_BAG_ID;
  const { engine } = await sharedWikiOf(opts, anchorOf(opts, { recipe: opts.wiki?.slug ?? "default" }, "wiki-visited"), hidden);
  const { view, end } = opts.composite.viewOver(opts.composite.layerIds.filter((bag) => !hidden(bag)));
  return { opts: { ...opts, composite: view, tw5: { $tw: engine as unknown as TW5Engine["$tw"] } }, end };
}

/** One record a visit found in a wiki, as that wiki tells it: `print` names its fields whole, `built` an address the filter only spelled. */
interface VisitFound { readonly title: string; readonly stands: boolean; readonly bag: string; readonly print: string; readonly built: boolean }

/** A record's fields, whole and in one order, as one short word: two readings of one record print alike. */
function printOf(tiddler: EngineTiddler): string {
  const { fields } = readRecord(tiddler);
  return sha256HexBytesSync(canonicalJsonBytes(fields));
}

/**
 * WHAT A VISIT ASKS OF ONE WIKI, answered where that wiki stands and off its shared layers alone. With `filter`: every record the run
 * finds, and how many this reader may not read. With `names`: one page's entries, each under the name the asking wiki gave it.
 */
async function visitedHere(opts: TiddlerVerbOptions, cap: VerbContext["cap"], args: Readonly<Record<string, unknown>>): Promise<Record<string, unknown>> {
  const anchor = await sharedWikiOf(opts, anchorOf(opts, args, "wiki-visited"));
  const { view, visible, bagOf } = await viewFor(opts, anchor, cap);
  const names = args["names"];
  if (Array.isArray(names)) {
    const titles = new Map<string, string>((names as [string, string][]).filter(([, title]) => visible(title, anchor.engine.wiki.getTiddler(title))));
    const window = [...titles.keys()], entryOf = await entriesOver(opts, window, (name) => ({ anchor, view, title: titles.get(name)! }), args);
    return { entries: entryOf === null ? [] : window.map(entryOf) };
  }
  const { titles, withheld } = answeredBy(view, visible, anchor, stringArg(args, "filter"));
  return { withheld, found: titles.map((title): VisitFound => {
    const tiddler = view.getTiddler(title);
    return { title, stands: tiddler !== undefined, bag: bagOf(title, tiddler) ?? "", print: tiddler === undefined ? "" : printOf(tiddler), built: builtAddress(view, title) };
  }) };
}

/** A wiki's own island answers a visit's ask here (`visitedHere`). */
export const makeWikiVisitedReactor = everyWiki("wiki-visited", false, (opts: TiddlerVerbOptions): VerbReactor => (args, ctx) => visitedHere(opts, ctx.cap, args));

/**
 * ONE ASK VISITS EVERY WIKI (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki). What stands before `:visit` lists wikis
 * here; each then answers the visit's run in its own engine, under the seat of the asking face or of the first lit face that holds
 * one. Answers group by wiki in the list's order, each under its own address, and nothing ranks across them. A record one bag holds
 * answers once, under the wiki whose own bag it rests in where that wiki answers too. A wiki that fails names itself and the rest go on.
 */
async function visitEveryWiki(opts: TiddlerVerbOptions, here: EngineWiki, visit: VisitFilter, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const directory = await directoryOf(opts, ctx);
  if (directory === null) throw new VerbRefusal("visit-unreached", "visit-unreached: this island lists no wikis, so :visit reaches none from here; run it through get on a standing house.");
  if (visit.head !== "") checkFilter(here, visit.head);
  checkFilter(here, visit.body);
  const asks = new Map<ReachedWiki<VisitedEngine>, string>();
  for (const title of visit.head === "" ? [] : here.filterTiddlers(visit.head)) {
    const named = await wikiAsked(title, directory);
    if (named === null) throw notAWiki(title, directory);
    if (!asks.has(named.wiki)) asks.set(named.wiki, seatFor(named.wiki, named.seat === null ? visit.seats : [named.seat]));
  }
  if (asks.size === 0) throw noWikis(visit.head, directory);

  const names = await namesFor(opts, ctx);
  // A page of many wikis stands in none of them, so the asking face's own records name their realm too (`here` blank), where its label
  // gives it one that folds back.
  const abroad = { ...directory.reach, names }, nowhere = Object.keys(directory.reach.faces ?? {}).length === 0 ? abroad : { ...abroad, here: "" };
  const failed: { wiki: string; reason: string }[] = [...directory.unread];
  const answered: Array<{ wiki: ReachedWiki<VisitedEngine>; face: string; ask: (args: Readonly<Record<string, unknown>>) => Promise<Record<string, unknown>>; hits: Map<string, VisitFound>; withheld: number }> = [];
  for (const [wiki, face] of asks) {
    try {
      const road = await wiki.open(face);
      if (road === null) throw new VerbRefusal("wiki-unreached", `wiki-unreached: none of its layers stands for ${face}`);
      const ask = road.ask ?? ((asked) => visitedHere(road.opts, road.cap, { recipe: road.opts.wiki?.slug ?? "default", ...asked }));
      const { found, withheld } = await ask({ filter: visit.body }) as unknown as { found: VisitFound[]; withheld: number };
      const hits = new Map<string, VisitFound>();
      for (const hit of found) hits.set(hit.built ? hit.title : addressOf(hit.title, road.space, road.visited === undefined ? nowhere : abroad, road.visited) ?? titleUnder(wiki.place, hit.title), hit);
      answered.push({ wiki, face, ask, hits, withheld });
    } catch (fault) {
      failed.push({ wiki: wiki.place, reason: fault instanceof Error ? fault.message : String(fault) });
    }
  }

  // A FACE THAT LOCKED WHILE ITS WIKIS ANSWERED says nothing: asked once more, after the last word was read and before any leaves.
  const speaking = answered.filter(({ wiki, face }) => {
    if (directory.stands(face)) return true;
    failed.push({ wiki: wiki.place, reason: `face-not-open: ${face} locked before its answer left` });
    return false;
  });

  // ONE RECORD, ONE ANSWER: the same bag and title carrying the same words. A face's own layer of its daemon wiki shares a bag's name
  // with every other face's, so there the wiki counts too.
  // The house's canon reads as one place, live or off the floor beneath, and the herm answers for it wherever the herm was asked.
  const canon = new Set<string>(HERM_CANON);
  const holders = new Map<string, Array<{ wiki: ReachedWiki<VisitedEngine>; address: string; hit: VisitFound }>>();
  for (const { wiki, hits } of speaking) {
    for (const [address, hit] of hits) {
      if (!hit.stands) continue;
      const key = JSON.stringify([canon.has(hit.bag) ? FLOOR_BAG : hit.bag, hit.title, hit.bag.startsWith("lar:///ha.ka.ba/wikis/") ? [wiki.realm, wiki.slug] : null]);
      const held = holders.get(key);
      if (held === undefined) holders.set(key, [{ wiki, address, hit }]);
      else held.push({ wiki, address, hit });
    }
  }
  const echoes = new Set<string>();
  for (const held of holders.values()) {
    const { bag } = held[0]!.hit;
    const first = held.find(({ wiki }) => canon.has(bag) ? isHermWiki(wiki.slug) : wikiBagUri(wiki.runs ?? wiki.slug) === bag) ?? held[0]!;
    for (const other of held) if (other !== first && other.hit.print === first.hit.print) echoes.add(other.address);
  }

  // PAGES RUN WIKI BY WIKI, so a full first page hides the wikis behind it: `found` counts each one's own answers beside every page.
  const at = new Map<string, { hit: VisitFound; from: number }>();
  const found: { wiki: string; total: number }[] = [];
  for (const [from, { wiki, hits }] of speaking.entries()) {
    const before = at.size;
    // A record answers before an address some filter only spelled.
    for (const [address, hit] of hits) if (!echoes.has(address) && at.get(address)?.hit.stands !== true) at.set(address, { hit, from });
    if (at.size > before) found.push({ wiki: wiki.place, total: at.size - before });
  }
  // EACH WIKI WRITES ITS OWN ENTRIES of the one page, off its own records.
  const all = [...at.keys()], window = pageWindow(all, args);
  let entries: Map<string, FilterEntry> | null = null;
  if (await entriesOver(opts, [], () => { throw new Error("an empty window reads no record"); }, args) !== null) {
    entries = new Map();
    const lens = Object.fromEntries(PAGE_LENS.filter((name) => args[name] !== undefined).map((name) => [name, args[name]]));
    for (const [from, { ask }] of speaking.entries()) {
      const names = window.names.filter((address) => at.get(address)!.from === from).map((address) => [address, at.get(address)!.hit.title]);
      if (names.length === 0) continue;
      for (const entry of (await ask({ names, ...lens }))["entries"] as FilterEntry[]) entries.set(entry.title, entry);
    }
  }
  const page = pageFilterAnswer(all, { ...window.query, ...(entries === null ? {} : { entryOf: (address: string) => entries.get(address) ?? { title: address, fields: {} } }) });
  const withheld = speaking.reduce((sum, one) => sum + one.withheld, 0);
  return {
    ...(page.entries ? { entries: page.entries } : { titles: page.titles }),
    total: page.total, next: page.next, asOf: page.asOf,
    ...(withheld > 0 ? { withheld } : {}),
    visited: { asked: asks.size, found, failed, locked: [...directory.locked], unsearched: visitUnsearched([...asks.keys()].map((wiki) => wiki.slug)) },
  };
}

/** Whether a filter's answer already reads as an address to another wiki, with no record this reader sees at those letters. */
function builtAddress(view: EngineWiki, title: string): boolean {
  if (view.getTiddler(title) !== undefined) return false;
  const read = readQualifiedLar(title);
  return read.ok && [read.lar.owner, read.lar.who, read.lar.slug].some((word) => word !== null);
}

/** THE CARRIERS A CALL PLANS BY, handed to the door that plans it: whole, or the hash alone where the door holds them as they stand (`as`). */
export const makeWikiCarriersReactor = everyWiki("wiki-carriers", false, (opts: TiddlerVerbOptions): VerbReactor => async (args, ctx) => {
  const { view } = await viewFor(opts, anchorOf(opts, args, "wiki-carriers"), ctx.cap);
  const pack = callPackOf(view as never);
  return args["as"] === pack.as ? { as: pack.as } : { pack };
});

export const makeWikiFilterReactor = everyWiki("wiki-filter", false, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const anchor = anchorOf(opts, args, "wiki-filter");
    const filter = stringArg(args, "filter");
    if (!filter.trim()) throw new Error("wiki-filter: args.filter is required (a TiddlyWiki filter, e.g. \"[tag[memory]sort[title]]\")");
    const { view, visible } = await viewFor(opts, anchor, ctx.cap);
    const visit = visitFilterOf(view, filter);
    if (visit !== null) return { recipe: anchor.recipe, filter, ...await visitEveryWiki(opts, view, visit, args, ctx) };
    checkFilter(view, filter);
    const { titles, withheld } = answeredBy(view, visible, anchor, filter);
    const page = await pageOver(opts, titles, (title) => ({ anchor, view, title }), args);
    const built = (page.entries?.map((entry) => entry.title) ?? page.titles ?? []).filter((title) => builtAddress(view, title));
    // A SEARCH COVERS THE PAGES THAT ARRIVED: the view hides temp titles, so the answer itself names the bags still travelling here.
    const arriving = arrivingBags(anchor.engine.wiki);
    return {
      recipe: anchor.recipe, filter,
      ...(page.entries ? { entries: page.entries } : { titles: page.titles }),
      ...(built.length > 0 ? { built } : {}),
      total: page.total, next: page.next, asOf: page.asOf,
      ...(arriving.length > 0 ? { arriving } : {}),
      ...(withheld > 0 ? { withheld } : {}),
    };
  };
});

// ── filter-watch ──────────────────────────────────────────────────────────────────────────────────────

/** Why a held watch's signal ends where its wiki moves and its caller stays. */
export const WIKI_MOVES = "wiki-moves";

/**
 * THE WATCH (lar:///engine.filter.watches, comms-ux-enacts landing 16): a filter subscription that stands as a tiddler
 * (`$:/state/lares/watch/<id>`) the wiki's own `change` event moves (`modules/watch.ts`, the watch book). One call binds the watch
 * over the caller's reader view and HOLDS: it answers `changed` when its watch tiddler's digest moves, at once where the caller's
 * `asOf` already reads stale, `ended` where `until` answers any title (the watch then drops), and `removed` where the watch left
 * meanwhile. No clock ends the hold: the call holds until one of those events or the caller's withdrawal. The answer's `asOf` is the cursor the next call hands back, so a loop of
 * held calls misses no change between them: the watch tiddler keeps moving while no call holds it.
 *
 * A DROPPED LINE DROPS THE WATCH: the call's own signal (the dispatcher aborts it when the vessel withdraws the ask, on a socket
 * that closed, a `session:cancel`, or the caller's face closing) ends the hold, drops the watch and its record, and refuses `watch-withdrawn`. `mu=unask`
 * (`unask: true` here) drops the watch `id` names. The record names the face that bound it, the presenter the session door
 * verified (`watchFaceOf`), as attribution; any face of the house reads, re-binds or unasks it, and a call that rode no session
 * refuses `watch-faceless`.
 */
export const makeFilterWatchReactor = everyWiki("filter-watch", false, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const anchor = anchorOf(opts, args, "filter-watch");
    const wiki = anchor.engine.wiki;
    const book = watchBookOf(wiki as unknown as WatchWiki);
    const named = optionalStringArg(args, "id");
    if (named !== null && !WATCH_ID.test(named)) throw new VerbRefusal("watch-id-malformed", `watch-id-malformed: a watch id reads lower-case words and dashes, 64 at most (got ${JSON.stringify(named.slice(0, 80))}); hand back the \`id\` a watch answered, or drop \`id\` to start one.`);
    // THE FACE THAT BINDS IS THE ONE THE SESSION DOOR VERIFIED: a call that rode no session names no face to attribute.
    const face = watchFaceOf(ctx);
    if (face === null) throw new VerbRefusal("watch-faceless", "watch-faceless: a watch names the face that bound it, and this call rode no session of a face; call it on one (`lares watch filter=<filter>` opens one for the worn face; `lares wear N` turns the face first).");
    if (flagOn(args["unask"])) {
      if (named === null) throw new VerbRefusal("watch-unnamed", "watch-unnamed: unask drops the watch its id names; `lares watch id=<id> mu=unask` (list the live watches: `lares get filter='[prefix[$:/state/lares/watch/]]'`).");
      const gone = book.unask(named);
      return { has: hasLine("lar:///engine.filter.watches", [param("band", gone ? "removed" : "absent"), param("id", named)]), recipe: anchor.recipe, id: named, title: watchTitleOf(named), band: gone ? "removed" : "absent" };
    }
    const filter = stringArg(args, "filter");
    if (!filter.trim()) throw new VerbRefusal("param-needed", "param-needed: a watch names its `filter` (a TiddlyWiki filter, e.g. `lares watch filter='[tag[memory]]'`).");
    const until = optionalStringArg(args, "until") ?? undefined;
    // A WATCH READS THE VIEW ITS REACH NAMES NOW: `reweigh` asks the door's own gate first (a face that lost the anchor's read refuses
    // there), then every bag, before each re-run.
    const stand = () => viewFor(opts, anchor, ctx.cap);
    let lasting = await stand();
    checkFilter(lasting.view, filter);
    if (until !== undefined) checkFilter(lasting.view, until);
    const view = {
      filterTiddlers: (f: string): string[] => lasting.view.filterTiddlers(f),
      getTiddler: (t: string) => lasting.view.getTiddler(t),
    };
    const id = named ?? newWatchId();
    const bound = book.bind({ id, filter, recipe: anchor.recipe, face, until, view, visible: (t, tiddler) => lasting.visible(t, tiddler as EngineTiddler | undefined), reweigh: async () => { lasting = await stand(); } });
    // A watch that stood before its wiki moved goes on from the titles it had answered.
    if (opts.answered) bound.answeredTitles = [...opts.answered];
    // The entry the book holds now: a later call under the same id re-binds it, and this hold answers what that one reads.
    const current = () => book.entry(id) ?? bound;
    const answer = (band: "changed" | "ended" | "removed"): Record<string, unknown> => {
      const entry = current();
      const page = pageFilterAnswer(entry.titles, { limit: WIKI_FILTER_ENTRIES });
      const names = namesArg(args["fields"]);
      const previous = new Set(entry.answeredTitles);
      const entered = band === "changed" ? entry.titles.filter((title) => !previous.has(title)) : [];
      const render = Object.hasOwn(args, "render") ? (typeof args["render"] === "string" && args["render"] !== "" ? args["render"] : "$:/lares/templates/ewer-arrival") : null;
      const rendered = render === null ? undefined : entered.map((title) => lasting.view.renderText("text/plain", "text/vnd.tiddlywiki", '<$tiddler tiddler=<<ewer-title>>><$transclude $tiddler=<<ewer-template>> $mode="block"/></$tiddler>', { variables: { "ewer-title": title, "ewer-template": render } }));
      const entries = band === "changed" && names !== null ? entry.titles.filter((title) => !previous.has(title)).map((title) => {
        const record = entry.view.getTiddler(title);
        const held = record ? readRecord(record as EngineTiddler).fields : {};
        const fields: Record<string, string> = {};
        for (const name of names) if (typeof held[name] === "string") fields[name] = held[name]!;
        return { title, fields };
      }) : undefined;
      if (band !== "removed") entry.answeredTitles = [...entry.titles];
      return {
        has: hasLine("lar:///engine.filter.watches", [param("band", band), param("id", id), param("asOf", entry.digest), param("total", entry.titles.length)]),
        recipe: anchor.recipe, id, title: entry.title, filter, band, asOf: entry.digest,
        ...(band === "removed" ? {} : { titles: page.titles, total: page.total }),
        ...(entries !== undefined ? { entries } : {}),
        ...(rendered !== undefined ? { rendered } : {}),
        ...(until !== undefined ? { until } : {}),
      };
    };
    const ends = (): boolean => {
      if (book.untilAnswers(current()).length === 0) return false;
      book.end(id);
      return true;
    };
    const asOf = optionalStringArg(args, "asOf");
    const baseline = bound.digest;
    book.hold(id, 1);
    try {
      return await new Promise<Record<string, unknown>>((resolve, reject) => {
        const watchWiki = wiki as unknown as WatchWiki;
        let settled = false;
        const finish = (): void => {
          settled = true;
          leaveTheWalk(watchWiki, heard);
          ctx.signal?.removeEventListener("abort", withdrawn);
        };
        // THE HELD CALL HEARS ITS OWN WATCH TIDDLER through the wiki's change event, as a widget's refresh does.
        function heard(changed: Record<string, { deleted?: boolean }>): void {
          if (settled || !Object.hasOwn(changed, bound.title)) return;
          const now = book.entry(id);
          if (changed[bound.title]?.deleted === true || now === undefined) { finish(); resolve(answer("removed")); return; }
          if (now.digest === baseline) return;
          finish();
          resolve(ends() ? answer("ended") : answer("changed"));
        }
        function withdrawn(): void {
          finish();
          if (ctx.signal?.reason === WIKI_MOVES) { resolve({ band: "moved", id, asOf: current().digest, had: current().answeredTitles }); return; }
          if (book.entry(id) === bound) book.end(id);
          reject(watchWithdrawn(id));
        }
        if (ctx.signal?.aborted === true) { withdrawn(); return; }
        // SUBSCRIBE FIRST, THEN COMPARE: a change that lands while the call binds reaches `heard` or the comparison below.
        watchWiki.addEventListener("change", heard);
        ctx.signal?.addEventListener("abort", withdrawn, { once: true });
        if (ends()) { finish(); resolve(answer("ended")); return; }
        const now = current().digest;
        if ((asOf !== null && asOf !== now) || now !== baseline) { finish(); resolve(answer("changed")); }
      });
    } finally {
      book.hold(id, -1);
    }
  };
});

// ── tiddler-get ───────────────────────────────────────────────────────────────────────────────────────

/** A slot's own title under its root: `#/name`, with the `#/` supplied where a caller wrote the bare name. */
function slotTitle(root: string, slot: string): string {
  return `${root}${slot.startsWith("#") ? slot : `#/${slot.replace(/^\/+/, "")}`}`;
}

/** What a get answers of a record: the named fields, or every field less the text the grain leaves home, under the byte cap (the largest fields leave first, by name). */
function narrowRecord(fields: Record<string, string>, title: string, args: Readonly<Record<string, unknown>>, textHome: boolean, carryWhole = false): { shown: Record<string, string>; omitted: string[] } {
  const names = namesArg(args["fields"]);
  const omitted: string[] = [];
  let shown: Record<string, string> = fields;
  if (names !== null) {
    shown = { title };
    for (const name of names) if (typeof fields[name] === "string") shown[name] = fields[name]!;
  } else if (textHome && typeof fields["text"] === "string") {
    const { text: _text, ...rest } = fields;
    shown = rest;
    omitted.push("text");
  }
  // THE BYTE CAP: the largest fields leave first, by name, and the hashes still speak for the whole record. AN EXPLICIT FAT (or
  // whole, or resolved) READ CARRIES THE RECORD WHOLE: the gradient's default answers the card past a page, so a caller who asks
  // for the text gets it, unless it names its own cap.
  const maxBytes = countArg(args["maxBytes"], WIKI_ANSWER_BYTES_MAX, 256, WIKI_ANSWER_BYTES_MAX);
  if (!(carryWhole && args["maxBytes"] === undefined) && bytesOf(shown) > maxBytes) {
    shown = { ...shown };
    for (const name of Object.keys(shown).filter((n) => n !== "title").sort((x, y) => bytesOf(shown[y]) - bytesOf(shown[x]))) {
      if (bytesOf(shown) <= maxBytes) break;
      delete shown[name];
      omitted.push(name);
    }
  }
  return { shown, omitted };
}

/** Base64 of raw bytes, engine-agnostic (no Buffer on a browser island). */
function base64Of(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** The pointer fields a has line carries verbatim. */
const POINTER_FIELDS = ["_canonical_uri", "textCid", "_integrity", "size"] as const;

/** A POINTER: a record that names its body by address (`_canonical_uri`, `textCid`) and holds no text of it. */
const isPointer = (fields: Record<string, string>): boolean =>
  typeof fields["text"] !== "string" && (typeof fields["_canonical_uri"] === "string" || typeof fields["textCid"] === "string");

/** A blob type: a body TiddlyWiki carries as base64 (an image, a font, a binary), which a read leaves home unless asked. */
function isBlob(engine: Engine, fields: Record<string, string>): boolean {
  const type = fields["type"] ?? "";
  const info = (engine as unknown as { config?: { contentTypeInfo?: Record<string, { encoding?: string }> } }).config?.contentTypeInfo;
  return info?.[type]?.encoding === "base64" || /^(image|audio|video|font)\//.test(type) || fields["encoding"] === "base64";
}

/** Where an answer came from, as the has line's provenance names it: the wiki (and the layer that answered) or the bag. */
interface Provenance { readonly recipe?: string; readonly bag?: string; readonly layer?: string | null; readonly floor?: boolean; readonly heads?: readonly string[] | null; /** The layer read here takes this reader's writes, so its heads serve a family's write as its base. */ readonly takesWrites?: boolean }
const provenanceParams = (from: Provenance): string[] => [
  ...(from.recipe !== undefined ? [param("recipe", from.recipe)] : []),
  ...(from.bag !== undefined ? [param("bag", from.bag)] : []),
  ...(from.layer ? [param("layer", from.layer)] : []),
  ...(from.floor ? [param("floor", true)] : []),
];

/** The record's has line: provenance, the record's own tags, the wire's measure keys, the pointer fields verbatim, the tagline. */
function recordHas(title: string, fields: Record<string, string>, from: Provenance, place: { position: string; family?: string | null }, base: string | null): string {
  const measures = [
    ...(fields["type"] ? [param("type", fields["type"])] : []),
    param("position", place.position),
    ...(place.family && place.family !== title ? [param("family", place.family)] : []),
    ...(typeof fields["text"] === "string" ? [param("bytes", byteLength(fields["text"]))] : []),
    ...(base !== null ? [param("base", base)] : []),
    ...POINTER_FIELDS.filter((name) => typeof fields[name] === "string" && fields[name] !== "").map((name) => param(name, fields[name]!)),
  ];
  return hasLine(title, [...provenanceParams(from), ...tagTokens(fields["tags"]), ...measures], fields["description"] ?? fields["role"] ?? fields["caption"]);
}

/**
 * A TITLE AS A REFUSAL'S CURE SPELLS IT IN A CALL: `title="<address>"`, hostless for the daemon wiki and `lar://<wiki>/…` for another.
 * The reactor holds no names book, so a wiki reads by the word it runs under, which opens it for everyone.
 */
export const calledIn = (recipe: string, title: string): string => {
  const address = addressOf(title, recipe, { names: bookReader({ mine: null, house: ["default", recipe] }) });
  return `title="${address ?? wikiTitle(recipe, title)}"`;
};
/** A family's root as a cure's call spells it where the refusal names no one title. */
const rootIn = (recipe: string): string => (recipe === "default" ? "title=<root>" : `title=lar://${recipe}/<root>`);
/** The wiki whole, as a listing's call names it: nothing for the daemon wiki. */
const wholeIn = (recipe: string): string => (recipe === "default" ? "" : ` title=${wikiTitle(recipe)}`);

/** The ports a read reaches beyond the engine: the corpus CAS, by CID alone (a web2 address names its body and never fetches). */
type CasPort = TiddlerVerbOptions["resolveByCid"];

/**
 * WHAT A POINTER'S BODY STANDS AS, on every answer that names one. `verified`: the bytes the content tier holds hash to the
 * digest the pointer names (the answer carries them, or the put read them). `owed`: no verified byte rode this answer (the handle
 * went unread, the tier holds none, a web2 address names them), so `owes` names what stands open and `cure` the act that
 * closes it. A pointer never answers clean on a body nobody verified.
 */
interface PointerBody {
  readonly cid?: string;
  readonly uri?: string;
  readonly integrity?: string;
  readonly body: "verified" | "owed";
  readonly owes?: string;
  readonly cure?: string;
  /** A put alone: the fields the door wrote to seat the pointer as the house reads it. */
  readonly seated?: readonly string[];
}
const CURE_READ = "read the body: `lares get title=<address> form=text` (MCP `aperture=\"arc\"`), the address as this answer's has line names it";
const CURE_STAGE = "`lares bag cas` surveys the content tier; an ingest of the file stages its bytes by their hash, and a resolved read then verifies them";
const CURE_SOURCE = "fetch the bytes by hand, stage them into the content tier, and put the pointer by their hash (`_canonical_uri` as `ni:///sha-256;<base64url>`)";
const CURE_NAME = "name the bytes in `_canonical_uri` as `ni:///sha-256;<base64url>`, `cid:<sha256 hex>` or `lar:///ha.ka.ba/cid/<sha256 hex>`";

/** What the record lens answers: the fields it shows, what it left home, and the range it applied and why. */
interface RecordRead {
  readonly pointer?: PointerBody;
  readonly fields: Record<string, string>;
  readonly shown: Record<string, string>;
  readonly omitted: string[];
  readonly aperture: ApertureEcho;
  readonly next: { readonly aperture: "arc" } | null;
}

/**
 * THE RECORD LENS ON THE GRADIENT. No range named: a pointer answers its handle (the name travels, the body stays home); a blob
 * answers its card (the blob law); a record whose text fits one page answers whole; a longer one answers its card, with `next`
 * naming arc. Pulse to measure leave the text home (a pointer: its handle); arc and theme carry it, and read a pointer's bytes from
 * the local CAS by CID and verify them, while a web2 `_canonical_uri` stays named, never fetched.
 */
async function recordRead(engine: Engine, held: Record<string, string>, title: string, args: Readonly<Record<string, unknown>>, asked: ApertureRank | null, cas: CasPort): Promise<RecordRead> {
  const named = namesArg(args["fields"]) !== null;
  const whole = asked !== null && reachesWhole(asked);
  const done = (fields: Record<string, string>, textHome: boolean, why: string, next: RecordRead["next"], pointer?: PointerBody): RecordRead => {
    const { shown, omitted } = narrowRecord(fields, title, args, textHome, whole);
    // THE ECHO NAMES WHAT RODE: arc only where the text rode (named fields or the byte cap may leave it home).
    const rode = typeof shown["text"] === "string";
    const said = named ? `the named fields (${rode ? "the text among them" : "the text left home"})`
      : !textHome && !rode && typeof fields["text"] === "string" ? `${why}; the byte cap left the text home` : why;
    return { fields, shown, omitted, aperture: { asked, applied: rode ? "arc" : "measure", why: said }, next, ...(pointer ? { pointer } : {}) };
  };
  if (isPointer(held)) {
    // ONE POINTER NAMES ONE DIGEST: names that disagree refuse before any byte reads.
    const reading = readPointerAddress(held);
    if (reading.kind === "refused" && reading.code === POINTER_INTEGRITY_CODE) throw new VerbRefusal(reading.code, `${reading.code}: "${title}": ${reading.why}. No byte read.`);
    const cid = pointerCid(held);
    const web2 = cid === null && typeof held["_canonical_uri"] === "string";
    const integrity = reading.kind === "address" ? reading.integrity : held["_integrity"];
    const names = { ...(cid !== null ? { cid } : {}), ...(web2 ? { uri: held["_canonical_uri"]! } : {}), ...(integrity ? { integrity } : {}) };
    // AN UNREAD OR UNVERIFIED POINTER ANSWERS OWED, NEVER CLEAN.
    const owed = (owes: string, cure: string): PointerBody => ({ ...names, body: "owed", owes, cure });
    const unnamed = owed("the pointer names no content address", CURE_NAME);
    const source = owed("a web2 address names the body and the door never fetches it", CURE_SOURCE);
    // The whole range on a pointer asks for the body itself.
    if (whole) {
      if (web2) return done(held, false, `a web2 \`_canonical_uri\` names the body and the door never fetches it (web3 only): ${held["_canonical_uri"]}`, null, source);
      if (cid === null) return done(held, false, "the pointer names no CID to resolve", null, unnamed);
      const bytes = cas ? await cas(cid) : null;
      if (!bytes) {
        const miss = cas ? `the local CAS holds no bytes for ${cid}` : "this island holds no CAS shore to resolve from";
        return done(held, false, miss, null, owed(miss, CURE_STAGE));
      }
      // A WRONG DIGEST REFUSES BY NAME: bytes that hash otherwise never splice, and never answer as a quiet handle.
      if (!verifyCidBytes(bytes, cid)) throw new VerbRefusal(POINTER_DIGEST_CODE, `${POINTER_DIGEST_CODE}: the bytes the content tier holds for ${cid} hash otherwise, so "${title}" answers no body. ${CURE_STAGE}. No byte spliced.`);
      const text = isBlob(engine, held) ? base64Of(bytes) : new TextDecoder().decode(bytes);
      return done({ ...held, text }, false, `the body resolved from the local CAS by CID ${cid}, verified`, null, { ...names, body: "verified" });
    }
    const why = web2 ? "a pointer: its web2 `_canonical_uri` names the body, never fetched" : "a pointer: the handle names its body by CID";
    const unread = web2 ? source : cid === null ? unnamed : owed("unread: the handle names the body and this answer carries none of it", CURE_READ);
    return done(held, false, why, web2 || cid === null ? null : { aperture: "arc" }, unread);
  }
  if (whole) return done(held, false, "asked: the record with its text", null);
  if (asked !== null) return done(held, true, "asked: the fields, the text left home", { aperture: "arc" });
  if (isBlob(engine, held)) return done(held, true, "a blob: its body stays home (the blob law)", { aperture: "arc" });
  const bytes = typeof held["text"] === "string" ? byteLength(held["text"]) : 0;
  if (bytes <= READ_PAGE_BYTES) return done(held, false, `fits one page (${bytes} of ${READ_PAGE_BYTES} bytes)`, null);
  return done(held, true, `the text runs past one page (${bytes} of ${READ_PAGE_BYTES} bytes): the fields first`, { aperture: "arc" });
}

/**
 * THE HEADS A READ HANDS BACK name the layer a write of the title lands in: its own layer where a hand writes there (the wiki's working
 * layer), else the working layer, which holds nothing of the title yet. A save from them starts where the reader stood.
 */
const writtenHeads = (opts: TiddlerVerbOptions, anchor: Anchor, layer: string | null | undefined): readonly string[] | null =>
  opts.composite.storeForBag(layer != null && opts.composite.layerIndexOf(layer) > opts.composite.layerIndexOf(anchor.bag) ? layer : anchor.bag)?.headsNow?.() ?? null;

/** A record lens answer: the has line first, then the record with its range and next. */
function recordAnswer(from: Provenance & { readonly answered: Record<string, unknown> }, title: string, read: RecordRead, bag: string | null, place: { position: TiddlerPosition; family?: string | null }, note?: string): Record<string, unknown> {
  // A CARD'S BASE NAMES THE CARD: an answer that left the text home hands a marked base, which no text write takes.
  const base = headsBase(from.heads, typeof read.fields["text"] === "string" && typeof read.shown["text"] !== "string");
  const hash = hashOf(read.fields);
  // A FORWARDER SAYS FIRST WHERE ITS RECORD WENT: a rename leaves one at the title it leaves, its text a bare transclusion.
  const to = read.fields["forward-to"];
  const movedTo: MovedTo | null = to ? { title: to, words: movedWords(to) } : null;
  return {
    has: recordHas(title, movedTo === null ? read.fields : { ...read.fields, description: movedTo.words }, from, place, base),
    ...(movedTo !== null ? { movedTo } : {}),
    ...from.answered, title, lens: "record",
    tiddler: {
      fields: read.shown, hash, ...(base !== null ? { base } : {}), textHash: textHashOf(read.fields), bag, position: place.position,
      ...(place.family ? { family: place.family } : {}),
      ...(read.omitted.length > 0 ? { omitted: read.omitted } : {}),
    },
    aperture: read.aperture, next: read.next,
    ...(read.pointer ? { pointer: read.pointer } : {}),
    ...(note ? { note } : {}),
  };
}

/**
 * A PUT SEATS A POINTER. A record that lands with no `text` and a content address (`_canonical_uri` as `ni:///sha-256;…`,
 * `cid:…` or a `lar:` cid name, or a `textCid`) lands as the pointer every reader in the house already reads (THE BLOB LAW,
 * clause 3): `textCid` carries the CAS key, `_integrity` the RFC 6920 name of the same digest. A type that rides as a pointer by kind (an image, audio, video, a font, a PDF) sheds its content-address
 * `_canonical_uri`, which TiddlyWiki's image widget would emit as a dead `src`; a utf8 type keeps the address as written.
 *
 * Names that disagree, or an address under no spelling the house reads, refuse by name and nothing lands. Bytes the content
 * tier already holds verify here: a wrong digest refuses, a right one stamps `size` and answers `verified`. Bytes the tier
 * lacks leave the pointer `owed`, never clean. Only a put that moves a pointer field seats one: a tag or field patch over a
 * standing pointer leaves it as it stood. The address names a hash and nothing else: no version, no counter, no clock.
 */
async function seatPointer(title: string, before: Record<string, string> | null, next: Record<string, string>, cas: CasPort): Promise<PointerBody | null> {
  if (!POINTER_ADDRESS_FIELDS.some((name) => (before?.[name] ?? undefined) !== (next[name] ?? undefined))) return null;
  const reading = readPointerAddress(next);
  if (reading.kind === "inline" || reading.kind === "source") return null;
  if (reading.kind === "refused") throw new VerbRefusal(reading.code, `${reading.code}: "${title}": ${reading.why}. Nothing moved.`);
  const { cid, integrity } = reading;
  const authored = { ...next };
  next["textCid"] = cid;
  next["_integrity"] = integrity;
  const canonical = next["_canonical_uri"];
  if (canonical !== undefined && isContentAddress(canonical) && ridesAsPointer(next["type"] ?? "")) delete next["_canonical_uri"];
  const bytes = cas ? await cas(cid) : null;
  if (bytes && !verifyCidBytes(bytes, cid)) throw new VerbRefusal(POINTER_DIGEST_CODE, `${POINTER_DIGEST_CODE}: the bytes the content tier holds for ${cid} hash otherwise, so "${title}" lands no pointer at them. ${CURE_STAGE}. Nothing moved.`);
  if (bytes) next["size"] = String(bytes.length);
  const seated = Object.keys({ ...authored, ...next }).filter((name) => authored[name] !== next[name]).sort();
  return bytes
    ? { cid, integrity, body: "verified", seated }
    : { cid, integrity, body: "owed", owes: cas ? `the local CAS holds no bytes for ${cid}` : "this island holds no CAS shore to verify against", cure: CURE_STAGE, seated };
}

/**
 * THE MEME LENS: the root and its slot children recomposed into one carrier, sealed by its bcc, on the gradient (`memeGradient`).
 * A title that names a slot child recomposes from its root and points at the slot. A record that holds no meme answers the record
 * with a plain line saying so (graceful, never a refusal); a pointer root answers its handle. Every answer carries `base/` (the
 * canonical hash a `lares put` on the root or a slot takes as its `base`); a skinny answer carries one has line per top-level slot beneath the root's.
 */
async function memeAnswer(
  engine: Engine, sink: Pick<MemeSink, "titles" | "read"> & { readonly inReach?: () => string[] }, from: Provenance & { readonly answered: Record<string, unknown> }, named: string,
  args: Readonly<Record<string, unknown>>, asked: ApertureRank | null, cas: CasPort, placeOfTitle: (title: string, fields: Record<string, string>) => { position: TiddlerPosition; family?: string | null },
  withheld = 0,
): Promise<Record<string, unknown>> {
  const slotArg = optionalStringArg(args, "slot");
  const root = rootAddressOf(named);
  const pointed = named !== root && isFragmentTitle(named) ? named.slice(root.length) : null;
  const slot = slotArg ? (slotArg.startsWith("#") ? slotArg : `#/${slotArg.replace(/^\/+/, "")}`) : pointed;
  const rootHeld = await sink.read(root);
  const fieldsOf = (record: Record<string, unknown>): Record<string, string> => {
    const fields = new engine.Tiddler(record).getFieldStrings();
    return fields;
  };
  if (!rootHeld || !isMemeRoot(root, rootHeld)) {
    // THE TITLE ANSWERS ITSELF: a parent that holds no meme owns no slot, so `<parent>#/<slot>` names the tiddler bearing that very
    // title, never the parent.
    const title = slot === null ? named : `${root}${slot}`;
    const record = title === root ? rootHeld : await sink.read(title);
    if (!record) return missAnswer({ ...from.answered, lens: "meme" }, title, sink.inReach?.() ?? await sink.titles());
    const fields = fieldsOf(record as Record<string, unknown>);
    const read = await recordRead(engine, fields, title, args, asked, cas);
    return recordAnswer(from, title, read, from.layer ?? from.bag ?? null, placeOfTitle(title, fields), `${title} holds no meme: the record answers`);
  }
  const rootFields = fieldsOf(rootHeld as Record<string, unknown>);
  if (isPointer(rootFields)) {
    const read = await recordRead(engine, rootFields, root, args, asked, cas);
    return recordAnswer(from, root, read, from.layer ?? from.bag ?? null, placeOfTitle(root, rootFields), `${root} holds a pointer: its body rests in the content tier`);
  }
  const meme = await readMeme(root, sink);
  if (meme === null) return missAnswer({ ...from.answered, lens: "meme" }, root, sink.inReach?.() ?? await sink.titles());
  const read = memeGradient(meme, { aperture: asked, after: optionalStringArg(args, "after"), slot });
  const base = memeBase(meme.canonicalHash, read, slot);
  // THE VERSION THIS READ SAW: a write that hands it back merges section by section (`familyAt`), where the carrier's hash can only say "moved".
  const version = from.takesWrites ? headsBase(from.heads) : null;
  const measures = [param("type", CARRIER_TYPE), param("position", "root"), param("slots", read.slots.length), param("bytes", read.bytes), param("base", version !== null ? memeBase(version, read, slot) : base)];
  const rootLine = hasLine(root, [...provenanceParams(from), ...tagTokens(rootFields["tags"]), ...measures], rootFields["description"] ?? rootFields["role"]);
  // Each narrow band carries only the structure it promises; JSON and the has-stack share that projection.
  const slots = read.aperture.applied !== "measure" ? read.slots
    : asked === "pulse" ? []
    : asked === "beat" ? read.slots.filter((s) => (s.depth ?? 0) === 0).map((s) => ({ ...s, first: null }))
    : read.slots;
  const lines = read.aperture.applied === "measure" ? [rootLine, ...slotHasLines(slots)] : [rootLine];
  // THE COMPOSITION READING rides a whole carrier answered in one: the join of a root and its slots is where a two-headed carrier
  // comes into being, so the read names its faults (report, never refuse; `child-grade-decision.mem` #/measured entries 11, 13).
  const shape = read.text !== undefined && !read.page && !slot ? readCarrierShape(read.text) : null;
  // A SLOT'S SPAN RIDES `slotText`, a name no JSON reader mistakes for the whole carrier; the whole (or a page of it) rides `text`.
  const carried = read.text === undefined ? {} : slot ? { slotText: read.text } : { text: read.text };
  return {
    has: lines.join("\n"),
    ...from.answered, title: root, lens: "meme",
    meme: {
      uri: root, ...carried, canonicalHash: base, ...(version !== null ? { base: memeBase(version, read, slot) } : {}), bytes: read.bytes,
      slots, ...(slot ? { slot } : {}), ...(read.page ? { page: read.page } : {}),
    },
    aperture: read.aperture, next: read.next,
    ...(shape && shape.faults.length > 0 ? { shape: { check: shape.marks.check, faults: shape.faults } } : {}),
    // THE RECOMPOSITION NAMES WHAT IT LEFT OUT: slot records this face may not read never enter the carrier, and the answer says so.
    ...(withheld > 0 ? { withheld, note: `${withheld} slot record${withheld === 1 ? "" : "s"} of this meme ${withheld === 1 ? "rests" : "rest"} in a layer this face may not read: withheld from the carrier, which reads short of them` } : {}),
  };
}

/**
 * A READ AT GIVEN HEADS (`at=heads:…`, the heads a delete's `covered` names): the meme/tiddler as its layer held it there, through the
 * sink's own `readAt`. Heads the layer never held refuse `read-at-unheld`; a title absent at those heads answers null.
 */
function readAtHeads(sink: Pick<MemeSink, "holdsHeads" | "readAt">, title: string, at: string, call: string): { readonly heads: readonly string[]; readonly record: Record<string, unknown> | null } {
  const heads = headsOfBase(at);
  if (heads === null || heads.length === 0 || !sink.readAt || sink.holdsHeads?.(heads) !== true) {
    throw new VerbRefusal("read-at-unheld", `read-at-unheld: this layer holds no heads "${at}" in its history; \`at\` takes the \`heads:…\` a delete's \`covered\` or a read's base names, in the layer that answered it (\`lares get ${call}\` reads it as it stands). The read answers nothing.`);
  }
  return { heads, record: sink.readAt(title, heads) };
}

/**
 * A BAG'S RECORD, READ FROM THAT ONE BAG. The reach and the read gate are every bag read's own (`readBagStore`: a mounted layer, an
 * instance slot, a bag by access, the floor snapshot where the face holds no read on a live house canon document, which the answer
 * names with `floor: true`). The record answers as the wiki door answers one: fields as TiddlyWiki writes them, `hash`, `textHash`,
 * the `bag`, and a `position` the bag's own titles decide (a title with `#` titles below it stands a root, one with `#/` in it a slot).
 * The answer names the bag in place of a wiki (`recipe` stays out), since no engine ran.
 */
async function bagGet(
  opts: TiddlerVerbOptions, container: ReturnType<typeof readContainer>, title: string, args: Readonly<Record<string, unknown>>, ctx: VerbContext, asked: ApertureRank | null,
): Promise<Record<string, unknown>> {
  const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
  const { bag, sink, floor } = await readBagStore(opts as unknown as MemeVerbOptions, { recipe: container.recipe, bag: container.bag! }, origin, ctx.cap);
  const engine = engineOf(opts);
  const at = optionalStringArg(args, "at");
  const past = at !== null && !flagOn(args["meme"]) ? readAtHeads(sink, title, at, `${calledIn(container.recipe ?? "default", title)} bag=${bag}`) : null;
  const from = { bag, floor: floor === true, heads: past?.heads ?? sink.headsNow?.() ?? null, takesWrites: floor !== true, answered: { bag, ...(floor ? { floor: true } : {}) } };
  const titles = await sink.titles();
  const placeIn = (t: string): { position: TiddlerPosition; family?: string | null } => {
    const root = rootAddressOf(t);
    const position: TiddlerPosition = titles.some((x) => x.startsWith(`${t}#`)) ? "root" : isFragmentTitle(t) && root !== t ? "slot" : "plain";
    return { position, ...(position === "slot" ? { family: root } : {}) };
  };
  if (flagOn(args["meme"])) return memeAnswer(engine, sink, from, title, args, asked, opts.resolveByCid, placeIn);
  const held = past !== null ? past.record : await sink.read(title);
  if (!held) return missAnswer(from.answered, title, titles);
  const fields = new engine.Tiddler(held as Record<string, unknown>).getFieldStrings();
  const read = await recordRead(engine, fields, title, args, asked, opts.resolveByCid);
  return recordAnswer(from, title, read, bag, placeIn(title), past !== null ? `as it stood at ${at}` : undefined);
}

/**
 * A WORD THE LENS OR THE RANGE DOES NOT READ REFUSES BY NAME (`read-word-unread`), before anything reads: an answer that silently
 * dropped a word would misreport what it applied. `after` continues the meme's whole carrier alone; `fields` and `maxBytes` narrow a
 * record and no carrier; a slot names one slot, which the has-stack (pulse to measure) never narrows to.
 */
function refuseUnreadWords(args: Readonly<Record<string, unknown>>, title: string, lens: boolean, asked: ApertureRank | null, slot: string | null): void {
  const unread = (word: string, why: string): VerbRefusal =>
    new VerbRefusal("read-word-unread", `read-word-unread: tiddler-get reads no \`${word}\` here; ${why}. The read answers nothing.`);
  if (!lens && optionalStringArg(args, "after")) throw unread("after", "a cursor continues a meme's whole carrier (`meme: true`, `aperture=arc`), and a record answers in one");
  if (lens && args["fields"] !== undefined) throw unread("fields", "the meme lens answers the carrier, never a field subset; drop `meme` to narrow the record");
  if (lens && args["maxBytes"] !== undefined) throw unread("maxBytes", "the meme lens pages its carrier on slot boundaries; the byte cap narrows a record alone");
  if (lens && args["at"] !== undefined) throw unread("at", "a read at heads answers one record as its layer held it; drop `meme` and read each record at those heads");
  const slotted = slot !== null || (title.includes("#/") && rootAddressOf(title) !== title);
  if (lens && slotted && asked !== null && !reachesWhole(asked)) throw unread("slot", "a slot names one slot, and the has-stack reads them all; drop the slot, or read its span at `aperture=arc`");
}

/** `<title>@<64 hex>`: a title with the sha256 its reader holds (the one split rule, `refSplit`); null where no pin trails. */
const pinOf = (title: string): { readonly head: string; readonly hash: string } | null => {
  const ref = refSplit(title);
  return ref.hash !== null && PIN_HASH.test(ref.hash) ? { head: ref.head, hash: ref.hash } : null;
};

export const makeTiddlerGetReactor = everyWiki("tiddler-get", false, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const container = readContainer(args, "tiddler-get");
    const pinnedName = stringArg(args, "title");
    if (!pinnedName) throw new Error("tiddler-get: args.title is required (the tiddler's title; a meme's root lar: URI beside `slot` reads one slot)");
    // A TRAILING `@<64 hex>` PINS THE TITLE (the shrine pin's form `<uri>@<sha256>`): the title reads, and the pin checks the
    // record's hash once it answers. A record titled by the whole string reads unpinned.
    const pin = pinOf(pinnedName);
    const named = pin !== null && opts.tw5.$tw.wiki.getTiddler(pinnedName) === undefined ? pin.head : pinnedName;
    const pinHex = named === pinnedName ? null : pin!.hash;
    const asked = rankAsked(args["aperture"]);
    const lens = flagOn(args["meme"]);
    const slot = optionalStringArg(args, "slot");
    refuseUnreadWords(args, named, lens, asked, slot);
    // The meme lens reads the slot inside the recomposed carrier; the record lens reads the slot's own record.
    let title = slot && !lens ? slotTitle(named, slot) : named;
    // A BAG PICKS ONE LAYER OF THE WIKI'S STACK: the record reads from that layer through the one sink and its read gate.
    if (container.bag !== null) {
      refuseWithheld(title, "tiddler-get");
      return await bagGet(opts, container, title, args, ctx, asked);
    }
    const anchor = anchorOf(opts, args, "tiddler-get");
    // AN OPEN HOUSE ALERT READS here (`withheldFromReads`): the wiki's own engine holds it; a bag's store never does. The meme
    // lens never reads one: an alert holds no meme, so the lens keeps the door's whole stay-home law.
    refuseWithheld(title, "tiddler-get", !lens);
    const { view, bagRead } = await viewFor(opts, anchor, ctx.cap);
    const engine = anchor.engine;
    const wiki = engine.wiki;
    const answered = { recipe: anchor.recipe };
    const placeIn = (t: string): { position: TiddlerPosition; family?: string | null } => placeOf(anchor, view, t);
    if (lens) {
      // The meme lens reads through the reader's view, so a record this face may not read enters no carrier.
      const top = wiki.getTiddler(rootAddressOf(title)) ?? wiki.getTiddler(title);
      const bag = top ? await bagRead(top.fields["title"] as string) : null;
      const sink = { titles: () => view.allTitles(), inReach: () => titlesSeen(view), read: (t: string) => (view.getTiddler(t) as { fields?: TiddlerFields } | undefined)?.fields };
      const prefix = `${rootAddressOf(title)}#`;
      const withheld = wiki.allTitles().filter((t) => t.startsWith(prefix) && !staysHome(t) && !view.tiddlerExists(t)).length;
      const over = await canonStanding(opts.composite, anchor.slug, title, true);
      return memeAnswer(engine, sink, { recipe: anchor.recipe, layer: bag, heads: writtenHeads(opts, anchor, bag), takesWrites: true, answered: { ...answered, ...over } }, title, args, asked, opts.resolveByCid, placeIn, withheld);
    }
    // A READ AT HEADS reads the wiki's own layer as it stood there, through the wiki seat's sink (`readAtHeads`).
    const at = optionalStringArg(args, "at");
    if (at !== null) {
      const past = readAtHeads((await wikiSeat(opts, anchor, ctx)).sink, title, at, calledIn(anchor.recipe, title));
      if (!past.record) return missAnswer(answered, title, titlesSeen(view));
      const fields = stringsOf(past.record);
      const read = await recordRead(engine, fields, title, args, asked, opts.resolveByCid);
      return recordAnswer({ recipe: anchor.recipe, layer: anchor.bag, heads: past.heads, answered }, title, read, anchor.bag, placeIn(title), `as it stood at ${at}`);
    }
    // A HOUSE ALERT READS THROUGH THE VIEW, so it leaves redacted (`redactedAlert`); every other record reads as the engine holds it.
    const tiddler = isHouseAlert(title) ? view.getTiddler(title) : wiki.getTiddler(title);
    if (!tiddler) return missAnswer(answered, title, titlesSeen(view));
    const { fields } = readRecord(tiddler), bag = await bagRead(title);
    if (pinHex !== null) {
      const held = [hashOf(fields), textHashOf(fields) ?? ""].map((h) => h.replace(/^sha256[-:]/, ""));
      if (!held.includes(pinHex)) throw new VerbRefusal("pin-mismatch", `pin-mismatch: "${title}" holds ${held[0]} (its base), and the title pins ${pinHex}; read it unpinned (\`lares get title=${title}\`) for the record as it stands, or name the hash it holds. Nothing read.`);
    }
    const read = await recordRead(engine, fields, title, args, asked, opts.resolveByCid);
    // A READ THAT ANSWERS "MOVED TO" LAYS ITS MARK (forwarder-pass.ts), only where the mark lacks: the quiet forwarders are the ones with none.
    const mark = laidMark(title, fields, wiki.getTiddler(`${MARK_PREFIX}${title}`)?.fields as Record<string, string> | undefined);
    if (mark !== null) wiki.addTiddler(new engine.Tiddler(mark));
    const over = await canonStanding(opts.composite, anchor.slug, title);
    return recordAnswer({ recipe: anchor.recipe, layer: bag, heads: writtenHeads(opts, anchor, bag), answered: { ...answered, ...over } }, title, read, bag, placeIn(title));
  };
});

/**
 * A CANON PAGE A WIKI LACKS ANSWERS FROM THE HERM (lar:///ha.ka.ba/memory/rulings/the-herm-answers-for-canon), named as the herm's own
 * (`herm:lar:///…`). It rides around the one door every wiki's read passes, so a wiki in its own island hears it as the daemon wiki does.
 *   · The wiki answers first: a page of its own at a canon address stands.
 *   · Canon alone answers for a miss, at a `lar:///` title alone. A plain title (`Filters`) hears the herm's address for it, never the page. A page saved in the shared herm keeps its miss here, since its reader would take it for this wiki's, and the miss names the herm's address for it.
 *   · A canon page edited in the herm answers whole, edit and all, and says canon lacks it yet; one deleted there stays a miss.
 *   · A read of one bag, of a past state or of another face asks for that place and hears that place alone.
 *   · A silent herm leaves the miss standing, and at a `lar:///` title says so.
 */
export function canonFromTheHerm(get: VerbReactor): VerbReactor {
  return async (args, ctx) => {
    const answer = await get(args, ctx) as Record<string, unknown>;
    const missed = answer["title"], asked = args["title"];
    if (answer["miss"] === undefined || typeof missed !== "string" || typeof asked !== "string") return answer;
    if (answer["recipe"] === HERM_WIKI_SLUG || answer["visit"] === true || namesOnePlace(args)) return answer;
    const rooted = missed.startsWith("lar:///");
    const { slot, ...rest } = args;
    const pin = pinOf(asked);
    const title = pin === null || pinOf(missed) !== null ? missed : `${missed}@${pin.hash}`;
    try {
      const held = await get({ ...rest, ...(flagOn(args["meme"]) && slot !== undefined ? { slot } : {}), title, recipe: HERM_WIKI_SLUG }, ctx) as Record<string, unknown>;
      if (held["miss"] !== undefined) {
        const { arriving } = held["miss"] as Miss;
        return arriving === undefined || !rooted ? answer : { ...answer, miss: { ...(answer["miss"] as Miss), arriving } };
      }
      if (rooted && held["canon"] === "edited") return noted(held, "edited in the herm; canon does not carry this edit yet");
      if (rooted && held["canon"] === "held") return held;
      return { ...answer, miss: { ...(answer["miss"] as Miss), hermHolds: hermTitle(missed) } };
    } catch (e) {
      // A pin the herm's page breaks names a real difference, so its reader hears it.
      if (e instanceof VerbRefusal && e.reason === "pin-mismatch") throw e;
      return rooted ? { ...answer, miss: { ...(answer["miss"] as Miss), hermSilent: true } } : answer;
    }
  };
}

/**
 * A RENDER, A PARSE AND A PROJECTION OF A CANON PAGE A WIKI LACKS draw in the herm, in the engine that holds the page. The wrapped read
 * decides (`canonFromTheHerm`): only where it answers the title from the herm does the verb run there; any other absence stands refused.
 */
export function drawnInTheHerm(run: VerbReactor, get: VerbReactor, titleArg = "title"): VerbReactor {
  return async (args, ctx) => {
    try { return await run(args, ctx); } catch (absent) {
      const title = args[titleArg];
      if (!(absent instanceof VerbRefusal) || absent.reason !== "tiddler-absent" || typeof title !== "string" || namesOnePlace(args)) throw absent;
      const held = await get({ title, ...(args["recipe"] === undefined ? {} : { recipe: args["recipe"] }) }, ctx) as Record<string, unknown>;
      if (held["recipe"] !== HERM_WIKI_SLUG || !held["tiddler"]) throw absent;
      return run({ ...args, recipe: HERM_WIKI_SLUG }, ctx);
    }
  };
}

/** Whether a call names one bag, a past state or another face: it asks that place alone, and never the herm. */
const namesOnePlace = (args: Readonly<Record<string, unknown>>): boolean => ["bag", "at", "target"].some((word) => args[word] !== undefined);

type Around = NonNullable<CallSeat["around"]>;

/** What the herm answers: the pages it found, and why they may fall short of all its canon holds (null: they cover it whole). */
interface HermSaid { readonly pages: readonly string[]; readonly lacks: string | null }
const HERM_SILENT: HermSaid = { pages: [], lacks: "the herm gave no answer" };

/** The pages the herm answers this face about `title`, asked by the end of a filter that starts from it. Canon alone counts as lacking: TiddlyWiki's manual may still travel. */
async function hermPages(doors: Parameters<Around>[1], title: string, question: string, ctx: VerbContext): Promise<HermSaid> {
  const ask = doors("wiki-filter"), named = !title.includes("]") ? `[[${title}]]` : !title.includes('"') ? `"${title}"` : `'${title}'`;
  const pages: string[] = [], canon = HERM_CANON;
  let lacks: string | null = null;
  if (ask === undefined) return HERM_SILENT;
  try {
    for (let after: unknown = null; ;) {
      const page = await ask({ recipe: HERM_WIKI_SLUG, filter: `${named} ${question}`, ...(after === null ? {} : { after }) }, ctx);
      pages.push(...page["titles"] as string[]);
      if ((page["arriving"] as string[] | undefined)?.some((bag) => canon.includes(bag))) lacks = "canon still arrives in the herm";
      if ((after = page["next"] ?? null) === null) return { pages, lacks };
    }
  } catch { return HERM_SILENT; }
}

/** An answer with one more note beside what it already says. */
const noted = (answer: Record<string, unknown>, note: string): Record<string, unknown> => ({ ...answer, note: [answer["note"], note].filter(Boolean).join("; ") });

/** THE ADDRESS PICKS THE WIKI: a put that makes a page lands here whatever the herm holds, and its answer names the herm's page of that name. */
const putNamesTheHerm: Around = (run, doors) => async (args, ctx) => {
  const answer = await run(args, ctx), title = answer["title"];
  if (answer["decision"] !== "put" || answer["created"] !== true || typeof title !== "string" || args["recipe"] === HERM_WIKI_SLUG || namesOnePlace(args)) return answer;
  const held = await hermPages(doors, title, "+[is[tiddler]]", ctx);
  if (held.pages.length > 0) return noted(answer, hermHoldsWords(title));
  return held.lacks === null ? answer : noted(answer, `${held.lacks}, so nobody knows whether it holds a page by this name`);
};
const hermHoldsWords = (title: string): string => `the herm holds a page by this name; to edit that one, put to ${hermTitle(title)}`;

/** A filter that searches by words, as TiddlyWiki spells it: the `search` operator, plain or by a field. */
const SEARCHES = /[[\]]!?search[:[{<]/;
/**
 * A SEARCH KEEPS TO ITS OWN WIKI, AND SAYS WHAT THE HERM FINDS BY THE SAME WORDS: canon rests there alone, so a search that stayed silent
 * would read as "nothing of the kind". Two wikis' pages never mix in one list; the note carries the ask that opens the herm's.
 */
const searchNamesTheHerm: Around = (run, doors) => async (args, ctx) => {
  const answer = await run(args, ctx), filter = args["filter"];
  if (typeof filter !== "string" || !SEARCHES.test(filter) || answer["recipe"] === HERM_WIKI_SLUG || answer["found"] !== undefined || args["after"] !== undefined || namesOnePlace(args)) return answer;
  try {
    const held = await doors("wiki-filter")?.({ recipe: HERM_WIKI_SLUG, filter }, ctx);
    if (held === undefined) return noted(answer, HERM_SILENT.lacks!);
    const total = Number(held["total"]);
    return total > 0 ? noted(answer, `the herm finds ${total} by the same words: lares get title=lar://herm/ filter='${filter.replaceAll("'", "'\\''")}'`) : answer;
  } catch { return noted(answer, "the herm gave no answer, so canon went unsearched"); }
};

/** The pages that name the title a filter starts from. */
const NAMED_BY = ":map:flat[lares.mentions<currentTiddler>] :and[!is[blank]sort[title]]";
/** The canon pages a rename of that title would have to rewrite, by the relinker's own reading. */
const CANON_LINKS = `+[relink:backreferences[]sort[title]] :filter[lar.bag[]regexp[^(${HERM_CANON.join("|")})$]]`;
/** Whether the herm's engine carries the relinker: without it TiddlyWiki reads `relink` as a field's name, and finds nothing. */
const RELINKS = "+[modules[]match[$:/plugins/flibbles/relink/js/filteroperators/relink.js]]";

/** WHAT THE HERM SAYS OF A TITLE THAT LEAVES crosses with the verb: the pages there that name it, and for a rename the canon that links it
 *  (or, in words, why the herm cannot say, which refuses the rename) and the new title, where the herm holds a page by it. */
const leavesPastTheHerm = (rename: boolean): Around => (run, doors) => async (args, ctx) => {
  const title = args["title"];
  if (typeof title !== "string" || args["recipe"] === HERM_WIKI_SLUG || namesOnePlace(args)) return run(args, ctx);
  const named = await hermPages(doors, title, NAMED_BY, ctx);
  const past: Record<string, unknown> = { ...args, hermNames: named.pages };
  if (rename) {
    past["hermHolds"] = (await hermPages(doors, String(args["to"]), "+[is[tiddler]]", ctx)).pages[0];
    const links = (await hermPages(doors, "filteroperator", RELINKS, ctx)).pages.length > 0 ? await hermPages(doors, title, CANON_LINKS, ctx) : HERM_SILENT;
    past["hermLinks"] = links.lacks ?? links.pages;
  }
  const answer = await run(past, ctx);
  // A DELETE THAT FOUND NOTHING HERE names the herm's page, where canon rests: that address sets it aside (the-herm-answers-for-canon).
  const miss = answer["miss"] as Miss | undefined;
  if (!rename && answer["decision"] === "absent" && miss?.shipped === undefined && answer["already"] === undefined) {
    const held = await hermPages(doors, title, "+[is[tiddler]]", ctx);
    return held.pages.length > 0 ? { ...answer, miss: { kind: "nothing-here", ...miss, hermHolds: hermTitle(title), forEveryFace: true } satisfies Miss } : answer;
  }
  return named.lacks !== null && ["removed", "renamed"].includes(String(answer["decision"])) ? noted(answer, `${named.lacks}, so pages there that name this title may go uncounted`) : answer;
};

/** Those pages, less each one this wiki still stacks from another place: its own reading already counts that copy. */
function hermOnly(anchor: Anchor, said: unknown): string[] {
  return !Array.isArray(said) ? [] : said.map(String).filter((title) => {
    const held = anchor.engine.wiki.getTiddler(title), bag = held ? restsIn(anchor.engine.wiki as object, title) : null;
    return held === undefined || (bag != null && wikiSlotKindOf(anchor.slug, bag) !== null);
  });
}

// ── wiki-render ───────────────────────────────────────────────────────────────────────────────────────

const WIKITEXT = "text/vnd.tiddlywiki";
const RENDER_FORMS: Readonly<Record<string, string>> = { text: "text/plain", html: "text/html" };

/** Prepare native --render output inside the caller's permission-filtered wiki. A node shore publishes the bytes. */
export const makeWikiRenderOutReactor = everyWiki("wiki-render-out-prepare", true, (opts: TiddlerVerbOptions): VerbReactor => async (args, ctx) => {
  const anchor = anchorOf(opts, args, "wiki-render-out-prepare", true);
  if (anchor.recipe === "default" || wikiSlotKindOf(anchor.slug, anchor.bag) !== "working") throw new VerbRefusal("render-output-grant-denied", "render-output-grant-denied: this face holds no writer's seat in the selected wiki's working layer");
  const allowed = await ctx.cap("edit", anchor.bag);
  if (!allowed.ok) throw new VerbRefusal("render-output-grant-denied", `render-output-grant-denied: write on ${anchor.bag} required`);
  if (args["output"] !== "workspace") throw new VerbRefusal("render-output-substrate-refused", "render-output-substrate-refused: only a node workspace grants output");
  const filter = stringArg(args, "filter");
  const filename = optionalStringArg(args, "filename") ?? "[is[tiddler]addsuffix[.html]]";
  const type = optionalStringArg(args, "type") ?? "text/html";
  const template = optionalStringArg(args, "template");
  const rawVariables = args["variables"];
  if (rawVariables !== undefined && (!rawVariables || typeof rawVariables !== "object" || Array.isArray(rawVariables) || Object.values(rawVariables).some((v) => typeof v !== "string")))
    throw new VerbRefusal("render-variables-malformed", "render-variables-malformed: variables must pair names with string values");
  const variables = (rawVariables ?? {}) as Record<string, string>;
  const { view } = await viewFor(opts, anchor, ctx.cap);
  const engine = anchor.engine;
  const titles = view.filterTiddlers(filter);
  if (titles.length > 128) throw new VerbRefusal("render-count-budget", "render-count-budget: the selection exceeds 128 sources");
  const files: Array<{ name: string; text: string; source: string }> = [];
  const skipped: string[] = [];
  let bytes = 0;
  for (const title of titles) {
    // The filename filter runs as the selection does: under the house widget over the reader's view, never the engine's root.
    const names = view.filterTiddlers(filename, undefined, view.makeTiddlerIterator([title]));
    if (names.length === 0 || names[0] === "") { skipped.push(title); continue; }
    const parser = view.parseTiddler(template ?? title);
    const widget = view.makeWidget(parser, { variables: { ...variables, currentTiddler: title, storyTiddler: title } });
    const container = engine.fakeDocument.createElement("div");
    widget.render(container, null);
    const text = type === "text/html" ? container.innerHTML : container.textContent;
    bytes += utf8.encode(text).length;
    if (bytes > 4_194_304) throw new VerbRefusal("render-byte-budget", "render-byte-budget: output exceeds four MiB");
    files.push({ name: names[0]!, text, source: title });
  }
  return { recipe: anchor.recipe, files, skipped };
});

/** The titles a source transcludes by name, as the wiki's own parser reads it: a computed name, a filter and a code block name none. */
function transclusionTargetsOf(wiki: EngineWiki, type: string, source: string): string[] {
  const found = new Set<string>();
  const walk = (nodes: readonly ParseNode[] | undefined): void => {
    for (const node of nodes ?? []) {
      const target = node.type === "transclude" ? node.attributes?.["$tiddler"] : undefined;
      if (target?.type === "string" && typeof target.value === "string" && target.value !== "") found.add(target.value);
      walk(node.children);
    }
  };
  walk(wiki.parseText(type, source).tree as readonly ParseNode[]);
  return [...found];
}

export const makeWikiRenderReactor = everyWiki("wiki-render", false, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const anchor = anchorOf(opts, args, "wiki-render");
    const title = optionalStringArg(args, "title");
    const span = typeof args["text"] === "string" && args["text"] !== "" ? args["text"] : null;
    if ((title === null) === (span === null)) throw new Error("wiki-render: name exactly one of args.title (a tiddler to render) or args.text (a wikitext span to wikify)");
    const form = optionalStringArg(args, "form") ?? "text";
    const outputType = RENDER_FORMS[form];
    if (!outputType) throw new Error(`wiki-render: args.form reads "text" or "html"; got "${form}"`);
    if (title !== null) refuseWithheld(title, "wiki-render", true);
    const { view, pragmas, bagRead } = await viewFor(opts, anchor, ctx.cap);
    // THE HOUSE'S FUNCTIONS RIDE AFTER THE GLOBAL IMPORT, from canon alone: a working-layer `$:/tags/Global` tiddler never shadows one.
    const globals = pragmas === "" ? GLOBAL_IMPORT : `${GLOBAL_IMPORT}${pragmas}\n\n`;
    const wiki = anchor.engine.wiki;
    // A RENDER FOR A READER ELSEWHERE (`renderByAddress`) hands the engine that wiki's address; each link spells itself from it.
    const links = form === "html" ? linksAtVariables((ctx as LinksAt).linksAt) : {};
    let rendered: string;
    if (title !== null) {
      // An alert renders through the view, so one this reader may not read stands absent here too.
      const tiddler = isHouseAlert(title) ? view.getTiddler(title) : wiki.getTiddler(title);
      if (!tiddler) throw new VerbRefusal("tiddler-absent", `tiddler-absent: no tiddler stands at "${title}" in wiki "${anchor.recipe}"; wiki-render renders a title that stands, or a span passed as args.text.`);
      await bagRead(title);
      rendered = view.renderText(outputType, WIKITEXT,
        // The blank lines keep the wrapper in block mode, so no stray paragraph wraps the tiddler's own blocks.
        `${globals}<$tiddler tiddler=<<lares-render-title>>>\n\n<$transclude $tiddler=<<lares-render-title>> $mode="block"/>\n\n</$tiddler>`,
        { variables: { ...links, "lares-render-title": title } });
    } else {
      const type = optionalStringArg(args, "type") ?? WIKITEXT;
      // A CARRIER'S PAGE HANDS ITS CALL'S PARAMS as variables: words alone, never wikitext the span did not write.
      const given = typeof args["variables"] === "object" && args["variables"] !== null && !Array.isArray(args["variables"]) ? Object.fromEntries(Object.entries(args["variables"]).filter(([, v]) => typeof v === "string")) as Record<string, string> : {};
      // The carrier type reads as a superset of wikitext, so the import pragma leads both; any other type renders as it stands.
      rendered = view.renderText(outputType, type, type === WIKITEXT || type === CARRIER_TYPE ? `${globals}${span}` : span!, { variables: { ...given, ...(args["variables"] === undefined ? {} : await speakerIn(ctx, opts.wiki?.slug)), ...links } });
    }
    // A BLANK RENDER NAMES ITS CAUSE: an answer of nothing, whose source transcludes a title the reader may not read or the
    // wiki does not hold, refuses by name. A template that truly renders nothing (every target stands and reads) stays blank.
    if (rendered === "") {
      const source = title !== null ? String(wiki.getTiddler(title)?.fields["text"] ?? "") : span!;
      for (const target of transclusionTargetsOf(wiki, WIKITEXT, source)) {
        const held = wiki.tiddlerExists(target) || wiki.isShadowTiddler(target);
        if (!held) throw new VerbRefusal("render-template-absent", `render-template-absent: the render transcludes "${target}", which stands in no layer of wiki "${anchor.recipe}" now; it answered blank where it would have rendered. Ask again once the record lands.`);
        if (!view.tiddlerExists(target)) throw new VerbRefusal("render-template-withheld", `render-template-withheld: the render transcludes "${target}", which this reader may not read (its bag answered no grant), so it would have answered blank.`);
      }
    }
    // THE BYTE CAP, WITH A CURSOR: the cursor names the render it continues (an offset and the render's digest), so a
    // wiki that moved between two pages refuses by name and never splices two renders.
    const asOf = sha256HexBytesSync(utf8.encode(rendered)).slice(0, 16);
    let offset = 0;
    const after = optionalStringArg(args, "after");
    if (after !== null) {
      const cursor = /^([0-9]{1,9})\.([0-9a-f]{16})$/.exec(after);
      if (!cursor) throw new VerbRefusal("render-cursor-malformed", `render-cursor-malformed: "${after}" reads as no cursor; hand back a render's own \`next\`, or drop \`after\`.`);
      if (cursor[2] !== asOf) throw new VerbRefusal("render-cursor-stale", "render-cursor-stale: the wiki moved and this render reads otherwise now; drop `after` and render again.");
      offset = Math.min(Number(cursor[1]), rendered.length);
    }
    const maxBytes = countArg(args["maxBytes"], WIKI_RENDER_BYTES, 16, WIKI_ANSWER_BYTES_MAX);
    let end = offset;
    let size = 0;
    while (end < rendered.length) {
      const point = rendered.codePointAt(end)!;
      const cost = point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
      if (size + cost > maxBytes && end > offset) break;
      size += cost;
      end += point > 0xffff ? 2 : 1;
    }
    return {
      recipe: anchor.recipe, title, form, text: rendered.slice(offset, end), bytes: bytesOf(rendered),
      truncated: end < rendered.length, next: end < rendered.length ? `${end}.${asOf}` : null,
    };
  };
});

// ── wiki-parse ───────────────────────────────────────────────────────────────────────────────────────

/** How many wrapper widgets a leading pragma block builds: the render's widget tree reads past them to the span's own. */
function pragmaDepthOf(view: EngineWiki, globals: string): number {
  let depth = 0;
  let nodes = (view.parseText(WIKITEXT, globals).tree ?? []) as readonly ParseNode[];
  while (nodes.length === 1 && depth < TREE_DEPTH_MAX) { depth++; nodes = nodes[0]!.children ?? []; }
  return depth;
}

/**
 * THE TREES A RENDER WALKS (lar:///engine.wiki.parses): the wiki's own engine parses a title or a span
 * (`wiki.parseText(type, text).tree`), and `aperture` cuts what answers: pulse the node types · beat the nodes with their
 * attributes · measure the widget tree the render built · arc the transclusion edges it followed · theme the whole. Read
 * reach and the withheld law ride exactly as `wiki-render`'s; a parse fires no action and dispatches no message.
 */
export const makeWikiParseReactor = everyWiki("wiki-parse", false, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const anchor = anchorOf(opts, args, "wiki-parse");
    const title = optionalStringArg(args, "title");
    const span = typeof args["text"] === "string" && args["text"] !== "" ? args["text"] : null;
    if ((title === null) === (span === null)) throw new Error("wiki-parse: name exactly one of args.title (a tiddler to parse) or args.text (a wikitext span)");
    const rank = rankAsked(args["aperture"]) ?? "beat";
    if (title !== null) refuseWithheld(title, "wiki-parse", true);
    const { view, pragmas, bagRead } = await viewFor(opts, anchor, ctx.cap);
    const globals = pragmas === "" ? GLOBAL_IMPORT : `${GLOBAL_IMPORT}${pragmas}\n\n`;
    let type = optionalStringArg(args, "type") ?? WIKITEXT;
    let text = span ?? "";
    if (title !== null) {
      const tiddler = isHouseAlert(title) ? view.getTiddler(title) : anchor.engine.wiki.getTiddler(title);
      if (!tiddler) throw new VerbRefusal("tiddler-absent", `tiddler-absent: no tiddler stands at "${title}" in wiki "${anchor.recipe}"; wiki-parse parses a title that stands, or a span passed as args.text.`);
      const { fields } = readRecord(tiddler);
      await bagRead(title);
      type = fields["type"] || WIKITEXT;
      text = fields["text"] ?? "";
    }
    const wikitext = type === WIKITEXT || type === CARRIER_TYPE;
    // The parse tree reads the words as written; the widget tree reads them as the render runs them, the house's globals in scope.
    const tree = (view.parseText(type, text).tree ?? []) as readonly ParseNode[];
    const widgets = (): { children: readonly WidgetLike[]; text: string } => {
      const parser = view.parseText(type, wikitext ? `${globals}${text}` : text);
      const root = view.makeWidget(parser, { variables: title !== null ? { currentTiddler: title, storyTiddler: title } : {} }) as WidgetLike & { render(container: unknown, next: null): void };
      const container = anchor.engine.fakeDocument.createElement("div");
      root.render(container, null);
      let children = root.children ?? [];
      for (let depth = wikitext ? pragmaDepthOf(view, globals) : 0; depth > 0 && children.length === 1; depth--) children = children[0]!.children ?? [];
      return { children, text: container.textContent };
    };
    const cut = cutTrees({ tree, title, widgets }, rank);
    const maxBytes = countArg(args["maxBytes"], WIKI_RENDER_BYTES, 16, WIKI_ANSWER_BYTES_MAX);
    const bytes = bytesOf(cut);
    if (bytes > maxBytes) {
      throw new VerbRefusal("parse-byte-budget", `parse-byte-budget: the ${rank} cut reads ${bytes} bytes, past the cap of ${maxBytes}; ask a narrower aperture (pulse · beat · measure · arc · theme) or a larger max-bytes.`);
    }
    // A mark left open reads as prose, so the trees never show it: the answer names each one and its line.
    const unclosed = (wikitext ? collectEvents(text) : []).filter((event) => event.unclosed)
      .map((event) => ({ mark: event.sigilName, line: text.slice(0, event.pos).split("\n").length }));
    return { recipe: anchor.recipe, title, type, bytes, ...(unclosed.length > 0 ? { unclosed } : {}), ...cut };
  };
});

// ── tiddler-put ───────────────────────────────────────────────────────────────────────────────────────

/** The stage meme law (`place-meme.ts`), on a plain record: a title under the memory stage reads one or two lowercase path
 *  segments. A slot's title (`<root>#/x`) reads its root's path: the fragment names a slot inside that family, never a segment. */
function refuseMalformedStagePath(title: string): void {
  if (!title.startsWith(STAGE_MEME_PREFIX)) return;
  try { stageMemeTitle(rootAddressOf(title).slice(STAGE_MEME_PREFIX.length)); }
  catch (fault) { throw new VerbRefusal(STAGE_PATH_SHAPE_CODE, fault instanceof Error ? `${fault.message} (${title})` : String(fault)); }
}

/** The field patch a put names: string values alone, at most 256 of them. */
function patchArg(raw: unknown): Record<string, string> {
  if (raw === undefined || raw === null || raw === "") return {};
  let value: unknown = raw;
  if (typeof raw === "string") {
    try { value = JSON.parse(raw); }
    catch { throw new VerbRefusal("fields-malformed", "fields-malformed: args.fields reads as a JSON object of field names to string values."); }
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new VerbRefusal("fields-malformed", "fields-malformed: args.fields reads as an object of field names to string values.");
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 256) throw new VerbRefusal("fields-malformed", "fields-malformed: a put names at most 256 fields.");
  for (const [name, held] of entries) {
    if (name.trim() === "" || typeof held !== "string") throw new VerbRefusal("fields-malformed", `fields-malformed: field "${name}" must carry a string value (a list rides as TiddlyWiki writes it, e.g. "one [[two words]]").`);
  }
  return value as Record<string, string>;
}

const OWN_STAMPS: ReadonlySet<string> = new Set([...STAMP_FIELDS, "bag", "revision"]);
const stampsAlone = (fields: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(Object.entries(fields).filter(([name]) => OWN_STAMPS.has(name)));
const stampless = (fields: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(Object.entries(fields).filter(([name]) => !OWN_STAMPS.has(name)));

/** How many times one put re-reads a record that moved under its admission before it answers `conflict`. */
const PUT_SETTLE_ROUNDS = 16;

/** Where a title stands, as a put's answer names it. */
type Place = { position: TiddlerPosition; family: string | null };
const PLAIN_PLACE: Place = { position: "plain", family: null };
/** The place of a section nobody wrote yet that its page's text already calls: its first words join that family. Null where no text calls it. */
const calledSlot = async (title: string, sink: PutSeat["sink"]): Promise<Place | null> => {
  if (!isFragmentTitle(title)) return null;
  const root = rootAddressOf(title), { edges } = await familyReadingIn(root, sink);
  return edges.some((edge) => edge.to === title && edge.via === "kahea") ? { position: "slot", family: root } : null;
};

/**
 * WHERE A PUT LANDS, as the one put law reads it. A wiki's seat stands over that wiki's live engine: the record reads off
 * `$tw.wiki` and lands through it, so the in-wiki cascade routes it to the working layer as a person's edit would. A bag's
 * seat stands over that one bag's own store, no engine running. The law above the seat (the patch, the base, the family's
 * walls, the three-way gate, the pointer, the executable wall) reads the same on both.
 */
interface PutSeat {
  /** The moment this seat dates a hand's words by, as TW5 spells it. A bag's own store holds none: words laid there came from elsewhere and keep the dates they brought. */
  readonly moment?: string;
  /** The container an answer names first: `recipe` for a wiki; a bag's answer names its `bag` alone. */
  readonly answered: Record<string, unknown>;
  /** The bag the put lands in, and the slot of a named wiki that bag stands as (`working`, `personal`). */
  readonly landing: { readonly bag: string; readonly layer?: string };
  /** A title as a cure's call spells it in this container: its address, and the layer beside it where the call named one. */
  readonly calls: (title: string) => string;
  /** The same call for a title still standing as a placeholder: `title=<root>`, at its wiki address, with its layer beside it. */
  readonly root: string;
  /** The container beside a listing: the wiki whole by its address, and the layer where the call named one, each with a leading space. */
  readonly lists: string;
  /** The wiki a seat's executable record names to its exec lei. */
  readonly wiki: string;
  /** The family's sink: the three-way gate reads and lands through it. */
  readonly sink: MemeSink;
  /** True where this wiki's own watcher places owed streams (its kilo pointer names `placement`); a bag's seat names none. */
  readonly places?: () => boolean;
  /** The record under a title, its fields as strings, or null where none stands; a record this face may not read refuses. */
  read(title: string): Promise<Record<string, string> | null>;
  /** What the wiki shows of a title this layer holds no copy of, from the layers beneath: where a page's first copy above begins. */
  beneath?(title: string): Promise<Record<string, string> | null>;
  /** True where `create` finds a record standing. */
  exists(title: string): Promise<boolean>;
  place(title: string): Promise<Place>;
  /** A record as the family recompose reads a member of this seat. */
  member(next: Record<string, unknown>): TiddlerFields;
  /** A record as it would read once it lands, landing nothing: the fields the sink would hold and the strings a read answers. */
  settle(next: Record<string, unknown>): Settled;
  /**
   * THE SWAP: `next` lands only where the record still hashes as the round read it; false sends the round back. A wiki's
   * swap runs its re-read and its `addTiddler` in one synchronous step, so no other hand slips between them.
   */
  swap(title: string, liveHash: string | null, next: Record<string, string>, base?: readonly string[], message?: string): boolean | Promise<boolean>;
  /**
   * A WIKI SEAT'S REST: resolves once each title the put landed sits on disk (its drain settled on a durable receipt), or
   * names why not. A bag's seat carries none: its store call itself answers.
   */
  rest?(titles: readonly string[]): Promise<TitlesRested>;
}

/**
 * WHO LEFT THIS, where the layer it lands in may name them. A leave runs under the receiving face, so its sender supplies the id
 * they sign by in their own daemon wiki, and a private daemon wiki alone keeps it. Any other wiki may stand shared: a page the receiving face's
 * hand wrote under the sender's id would join the two faces for whoever reads it (lar:///ha.ka.ba/memory/rulings/no-roster-joins-one-humans-faces), so what
 * lands there names nobody. A put, and the forwarder a rename leaves, both ask here.
 */
function leaverAt(opts: TiddlerVerbOptions, bag: string, recipe: unknown, args: Readonly<Record<string, unknown>>): string | null {
  const slot = wikiSlotOf(bag), leftAs = args["leftAs"];
  const ownDaemon = slot === null ? !opts.wiki && recipe === "default" : slot.slug === DAEMON_WIKI_SLUG;
  return ownDaemon && typeof leftAs === "string" && isUserId(leftAs) ? leftAs : null;
}

/**
 * EVERY SAVE IN A WIKI NAMES ITS WRITER, as TiddlyWiki's own save does from `$:/status/UserName`: the terminal and the page sign by one id
 * (`userIdOf`), another in each wiki (lar:///ha.ka.ba/course/a-users-name-is-no-key). A place wiki (the herm) serves every face of this vessel,
 * so its layers name none, and a bag outside a wiki's own layers names none either: canon travels with no writer.
 */
async function writerAt(opts: TiddlerVerbOptions, seat: PutSeat, ctx: VerbContext, args: Readonly<Record<string, unknown>>): Promise<string | null> {
  const slot = wikiSlotOf(seat.landing.bag), signs = slot === null ? !opts.wiki && seat.answered["recipe"] === "default" : !isPlaceWiki(slot.slug);
  if (!signs) return null;
  if (typeof args["leftAs"] === "string" && isUserId(args["leftAs"])) return leaverAt(opts, seat.landing.bag, seat.answered["recipe"], args);
  return args["leftBy"] ? null : await ctx.signsAs?.(slot?.slug ?? DAEMON_WIKI_SLUG) ?? null;
}

/** A record as it reads once it lands: the fields a sink holds and the strings a read answers (the residency stamp left out). */
interface Settled { readonly fields: TiddlerFields; readonly strings: Record<string, string> }

/** Why a write rests nowhere yet, in words and by its code; `unrouted` names a title no layer keeps, which owes nothing. */
const unrested = (rest: Extract<TitlesRested, { rested: false }>): Record<string, unknown> => ({ restWhy: rest.why, restCode: rest.code });

/** The decisions beside `put` that tell a caller its words stand as it asked. */
const SAYS_DONE: ReadonlySet<unknown> = new Set(["removed", "renamed", "noop"]);

/**
 * AN ACT SAYS DONE AFTER ITS TITLES REST. A delete, a rename and a put that finds its words already standing wait once, on the drain's own
 * settle, for every title they moved; one that rests nowhere answers `rested: false` and why. A second put of words whose first save faulted
 * reads the same as the first, so nobody lets go of the only copy.
 */
async function afterRest(rest: (titles: readonly string[]) => Promise<TitlesRested>, moved: Readonly<Record<string, unknown>>, answer: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!SAYS_DONE.has(answer["decision"]) || (answer["dry"] !== undefined && answer["dry"] !== false)) return answer;
  const titles = ["title", "to", "parent", "tombstoned", "retracted", "landed", "relinked"].flatMap((key) => moved[key]).filter((title): title is string => typeof title === "string" && title !== "");
  const read = await rest(titles);
  return read.rested || read.code === "unrouted" ? answer : { ...answer, rested: false, ...unrested(read) };
}

/** A reactor whose every done waits for its rest (`afterRest`). */
const restsFirst = (make: (opts: TiddlerVerbOptions) => VerbReactor) => (opts: TiddlerVerbOptions): VerbReactor => {
  const run = make(opts);
  return async (args, ctx) => { const answer = await run(args, ctx); return afterRest((titles) => wikiTitlesRested(opts.tw5, titles), answer, answer); };
};

/**
 * A PUT ANSWERS ONLY AFTER DURABLE (ruling 2026-12-09): on a wiki seat, a landed put waits until every title it moved sits
 * on disk, then answers `rested: true`; a vessel that refuses the rest answers `rested: false` with its reason. The wait
 * rides the drain's settle event, never a timer. A put that moved nothing, and a bag's seat, answer as they stood.
 *
 * THE BASE NAMES THE HEADS AFTER THIS WRITE: the wiki seat's write reaches its layer through the shore, so the heads read at the swap
 * stand before it, and a delete at them would read this put's own words as another hand's. Once the rest settles, the base reads
 * the layer's heads again, and only where the meme/tiddler stands there as this put landed it; otherwise the answer hands no base.
 */
async function restedPut(seat: PutSeat, title: string, put: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!seat.rest) return put;
  if (put["decision"] !== "put") return afterRest(seat.rest, { ...put, title }, put);
  const titles = [title, ...(Array.isArray(put["landed"]) ? put["landed"] as string[] : []), ...(Array.isArray(put["tombstoned"]) ? put["tombstoned"] as string[] : [])].filter((t) => t !== "");
  const rest = await seat.rest(titles);
  const { base: handed, ...said } = put;
  const heads = seat.sink.headsNow?.();
  const stands = heads ? seat.sink.readAt?.(title, heads) : null;
  const base = stands && hashOf(stringsOf(stands)) === put["hash"] ? headsBase(heads) : null;
  return { ...said, ...(handed !== undefined && base !== null ? { base } : {}), rested: rest.rested, ...(rest.rested ? { ...(rest.filed !== undefined ? { filed: rest.filed } : {}), ...(rest.noFile ? { noFile: rest.noFile } : {}) } : unrested(rest)) };
}

/**
 * A wiki's seat: the anchor's live engine, read through the reader's view. `laneBag` names the layer the title rests in. A `marked` write
 * lands as one whole act, since its change carries the mark (`leaveMark`).
 */
async function wikiSeat(opts: TiddlerVerbOptions, anchor: Anchor, ctx: VerbContext, laneBag: string = anchor.bag, marked = false): Promise<PutSeat> {
  const { wiki, Tiddler } = anchor.engine;
  const { view, bagRead } = await viewFor(opts, anchor, ctx.cap);
  const face = wornOrigin(ctx.worn).face;
  const act = actOf(ctx);
  const bare = wikiMemeSink(wiki as unknown as Parameters<typeof wikiMemeSink>[0]);
  // THE FACE CROSSES THE HOP: the shore's write of each title carries the session's worn face on its origin.
  const lane = opts.composite.storeForBag(laneBag);
  const plain: MemeSink = {
    ...bare,
    // THE WIKI'S LAYER KEEPS HISTORY: the heads a caller handed back name a version this layer holds, and the shore lands the write there.
    ...(lane?.headsNow ? { headsNow: () => lane.headsNow!() } : {}),
    ...(lane?.holdsHeads ? { holdsHeads: (heads: readonly string[]) => lane.holdsHeads!(heads) } : {}),
    ...(lane?.carriesMessage ? { carriesMessage: (message: string) => lane.carriesMessage!(message) } : {}),
    ...(lane?.headsSaying ? { headsSaying: (message: string) => lane.headsSaying!(message) } : {}),
    ...(lane?.getAt ? { readAt: (title: string, heads: readonly string[]) => { const at = lane.getAt!(title, heads); return at && !at.meta?.deleted ? at.tiddler as Record<string, unknown> : null; } } : {}),
    ...(lane?.parallelDrafts ? { crossed: (title: string) => draftsOffLive(lane.parallelDrafts!(title)).map((draft) => draft.tiddler as Record<string, unknown>) } : {}),
    below: async (title) => {
      const at = opts.composite.layerIndexOf(laneBag), under = (await opts.composite.resolveAll(title)).find(({ bagId }) => opts.composite.layerIndexOf(bagId) < at);
      return under ? under.record.tiddler as Record<string, unknown> : null;
    },
    setAside: async (title) => (await lane?.get(title))?.meta?.deleted === true,
    land: async (fields, at) => {
      const landed = String((fields as { title?: unknown }).title ?? "");
      wikiWearsNext(opts.tw5, landed, face, act);
      if (at) wikiLandsAt(opts.tw5, landed, laneBag, at);
      await bare.land(fields);
    },
    tombstone: (gone, _message, at) => { wikiWearsNext(opts.tw5, gone, face, act); if (at) wikiLandsAt(opts.tw5, gone, laneBag, at); return bare.tombstone(gone); },
  };
  const whole = marked && wikiHasShore(opts.tw5), sink = whole ? shownLayerSink(opts, laneBag, plain, act, wornOrigin(ctx.worn)) : plain;
  const layer = opts.wiki ? wikiSlotKindOf(anchor.slug, laneBag) : null;
  return {
    rest: (titles) => wikiTitlesRested(opts.tw5, titles),
    answered: { recipe: anchor.recipe },
    moment: stringifyDate(new Date()),
    places: () => { const pointer = wiki.getTiddler(KILO_POINTER); return passesOf(pointer ? stringsOf(pointer.fields) : undefined).has("placement"); },
    landing: { bag: laneBag, ...(layer ? { layer } : {}) },
    calls: (title) => calledIn(anchor.recipe, title),
    root: rootIn(anchor.recipe),
    lists: wholeIn(anchor.recipe),
    wiki: anchor.recipe,
    sink,
    read: async (title) => {
      const standing = wiki.getTiddler(title);
      if (!standing) return null;
      await bagRead(title);
      return readRecord(standing).fields;
    },
    exists: async (title) => wiki.tiddlerExists(title),
    place: async (title) => placeOf(anchor, view, title),
    member: (next) => (new Tiddler(next) as unknown as EngineTiddler).fields as TiddlerFields,
    settle: (next) => { const record = new Tiddler(next); return { fields: record.fields as TiddlerFields, strings: readRecord(record).fields }; },
    swap: (title, liveHash, next, at, message) => {
      const now = wiki.getTiddler(title);
      const stands = now ? hashOf(readRecord(now).fields) : null;
      if (stands !== liveHash) return false;
      if (whole) return Promise.resolve(sink.land(new Tiddler(next).fields as unknown as TiddlerFields, at, message)).then(() => true);
      wikiWearsNext(opts.tw5, title, face, act);
      if (at) wikiLandsAt(opts.tw5, title, laneBag, at);
      wiki.addTiddler(new Tiddler(next));
      return true;
    },
  };
}

/**
 * A HOT LAYER OF THIS WIKI, NAMED BY ITS BAG. The words change, so the write enters the wiki and the shore lands it in the layer the call
 * named, as one change. Where a layer above holds one of the titles, or hides it, the write edits nothing shown, and the shore
 * writes that title beneath the page above, in the same change. A hand still waiting on its save leaves first, and this write stands on the heads before it, so both merge.
 */
function shownLayerSink(opts: TiddlerVerbOptions, bag: string, layered: MemeSink, act: string, worn: ReturnType<typeof wornOrigin>): MemeSink {
  const enter = async (records: readonly TiddlerFields[], leaves: readonly string[], change: { readonly retracts?: readonly string[] | undefined; readonly base?: readonly string[] | undefined; readonly message?: string | undefined }): Promise<void> => {
    await landsInLayer(opts.tw5, opts.composite, {
      act, ...worn, bag, puts: records.map((fields) => ({ tiddler: fields as unknown as LarTiddlerRecord["tiddler"] })), leaves, retracts: [], ...change,
      base: change.base ?? layered.headsNow?.() ?? undefined,
    } as LayerChange);
  };
  return {
    ...layered,
    land: (fields, base, message) => enter([fields], [], { base, message }),
    tombstone: (title, message, base) => enter([], [title], { retracts: [], base, message }),
    landFamily: (records, leaving, message, base, retracts = []) => enter(records, leaving, { retracts, base, message }),
    leaveFamily: (tombstones, retracts, change) => enter([], [...tombstones, ...retracts], { retracts, base: change?.base, message: change?.message }),
  };
}

/**
 * A BAG'S SEAT: that one bag's own store, by the reach and the write gate every bag placement walks (`writeBagStore`: a lit
 * sibling's own lane, a realm steward's write, a wiki's instance slot addressed as a bag, a layer the island mounts
 * writable, an unmounted library bag by its registry entry; the Kahu predicate, then the edit cap). No engine composes the bag, so position reads by the family law over
 * the bag's own titles, and a record lands as TiddlyWiki writes its fields.
 */
async function bagSeat(opts: TiddlerVerbOptions, container: ReturnType<typeof readContainer>, verb: string, ctx: VerbContext, because: string | null = null): Promise<PutSeat> {
  const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
  const { bag, sink: bare, layer } = await writeBagStore(opts as unknown as MemeVerbOptions, { recipe: container.recipe, bag: container.bag! }, origin, ctx.cap, verb, ctx.asker);
  const read = async (title: string): Promise<Record<string, string> | null> => {
    const held = await bare.read(title);
    return held ? stringsOf(held as Record<string, unknown>) : null;
  };
  // A BAG'S OWN STORE PASSES BY THE SHORE (landing 13): where an act asked for its receipts, each record this seat lands or
  // removes joins them; any other put reads nothing more and digests nothing (the CRDT names its actor).
  const act = actOf(ctx);
  const stamp = (kind: "save" | "delete", title: string, before: Record<string, string> | null, after: Record<string, string> | null): void =>
    wikiStampsReceipt(opts.tw5, { kind, title, face: wornOrigin(ctx.worn).face, before: before ? hashOf(before) : null, after: after ? hashOf(after) : null, bag, act });
  const stamped = async (lands: readonly TiddlerFields[], gone: readonly string[], write: () => unknown): Promise<void> => {
    const landing = lands.map((fields) => stringsOf(fields as Record<string, unknown>)), titles = landing.map((fields) => fields["title"] ?? "");
    const before = await Promise.all([...titles, ...gone].map(read));
    await write();
    titles.forEach((title, i) => stamp("save", title, before[i] ?? null, landing[i]!));
    gone.forEach((title, i) => stamp("delete", title, before[titles.length + i] ?? null, null));
  };
  const layered: MemeSink = !wikiCollectsAct(opts.tw5, act) ? bare : {
    ...bare,
    land: (fields, base, message) => stamped([fields], [], () => bare.land(fields, base, message)),
    landFamily: (records, leaving, message, base, retracts) => stamped(records, leaving, () => bare.landFamily!(records, leaving, message, base, retracts)),
    leaveFamily: (tombstones, retracts, change) => stamped([], [...tombstones, ...retracts], () => bare.leaveFamily!(tombstones, retracts, change)),
  };
  const sink = opts.faceLane || !layer || !wikiHasShore(opts.tw5) || !opts.composite.hasWritableBag(bag) ? layered : shownLayerSink(opts, bag, layered, act, wornOrigin(ctx.worn));
  return {
    answered: because === null ? {} : { because },
    landing: { bag, ...(layer ? { layer } : {}) },
    ...(because === null && !opts.faceLane && layer ? { beneath: async (title: string) => (await standsBeneath(opts, bag, title, ctx))?.fields ?? null } : {}),
    calls: (title) => `${calledIn(container.recipe ?? "default", title)} bag=${container.bag!}`,
    root: `${rootIn(container.recipe ?? "default")} bag=${container.bag!}`,
    lists: `${wholeIn(container.recipe ?? "default")} bag=${container.bag!}`,
    wiki: container.bag!,
    sink,
    read,
    exists: async (title) => (await sink.read(title)) !== undefined,
    place: async (title) => { const reading = await familyReadingIn(title, sink); return { position: reading.position, family: reading.root }; },
    member: (next) => next as unknown as TiddlerFields,
    settle: (next) => ({ fields: next as unknown as TiddlerFields, strings: stringsOf(next) }),
    swap: async (title, liveHash, next, base, message) => {
      const now = await read(title);
      if ((now ? hashOf(now) : null) !== liveHash) return false;
      await sink.land(next as unknown as TiddlerFields, base, message);
      return true;
    },
  };
}


/**
 * THE REASONS A PUT STANDS BELOW THE ENGINE. A wiki's own layers (`bag=personal`, `bag=working`) take any hand its gates
 * let in, and ask no reason: the write enters the wiki and lands in that layer (`shownLayerSink`). Beneath them a tiddler moves by
 * the residency verbs, and a `bag=` write stands only where the call names why (`because=`); the receipt echoes the reason.
 */
const BAG_PUT_REASONS: readonly string[] = ["genesis", "custody", "canon-copy-up", "realm-book", "sibling-lane"];

/** The reason a bag put names, null for a wiki's own layer that names none, or a refusal that names the cure. */
function bagPutReason(args: Readonly<Record<string, unknown>>, container: ReturnType<typeof readContainer>, verb: "put" | "delete" = "put"): string | null {
  const bag = container.bag!, named = args["because"], layer = ownLayerOf(container);
  if (layer === "temp") throw new VerbRefusal("layer-in-one-engine", `layer-in-one-engine: the temp layer lives in one running wiki and leaves with it, so no ${verb} reaches it from outside; ${OWN_LAYER_WORDS.map((word) => `bag=${word}`).join(", ")} stand open. Nothing moved.`);
  if (typeof named === "string" && BAG_PUT_REASONS.includes(named.trim())) return named.trim();
  const unread = typeof named === "string" && named.trim() !== "";
  if (layer !== null && !unread) return null;
  const said = unread ? `because="${String(named).trim()}" names none of them` : "the call names no reason";
  const refusal = `bag-${verb}-unreasoned`;
  throw new VerbRefusal(refusal, `${refusal}: a ${verb} ${verb === "put" ? "into" : "from"} bag "${bag}" writes beneath the wiki's own layers, and ${said}. ${verb === "put" ? "Put" : "Delete"} through the wiki by its address (\`lar://<wiki>/<path>\`, or \`lar:///<path>\` for the daemon wiki), or into one of its own layers (${OWN_LAYER_WORDS.map((word) => `bag=${word}`).join(", ")}); move a tiddler between bags with \`lares lar:///carriage.bag.moves title=<title> from=<bag> to=<bag>\`. A house write that must stand there names why: \`because=${BAG_PUT_REASONS.join("|")}\`. Nothing moved.`);
}

/** The copy of `title` that shows once `bag`'s own leaves, and its layer, where the asker may read that layer: null where nothing stands beneath. */
async function standsBeneath(opts: TiddlerVerbOptions, bag: string, title: string, ctx: VerbContext): Promise<{ readonly bag: string; readonly fields: Record<string, string> } | null> {
  const { composite } = opts;
  for (const under of composite.layerIds.slice(0, Math.max(0, composite.layerIndexOf(bag))).reverse()) {
    const held = await composite.storeForBag(under)?.get(title) ?? null;
    if (held === null) continue;
    return held.meta?.deleted === true || !(openToAll(opts, under) || (await ctx.cap("read", under)).ok) ? null : { bag: under, fields: stringsOf(held.tiddler as Record<string, unknown>) };
  }
  return null;
}

/**
 * THE MARK A WRITE RIDES (lar:///ha.ka.ba/memory/forge/design/the-mark-rides-the-change), the change's own message: a votum's id, which the
 * receiving door names, or the word a sender names in `once`, so a save sent again after its answer went astray moves nothing.
 */
const leaveMark = (args: Readonly<Record<string, unknown>>): string | undefined => {
  const named = (key: string): string | null => typeof args[key] === "string" && args[key] !== "" ? args[key] as string : null;
  const left = named("leftId"), once = named("once");
  return left !== null ? `votum:${left}` : once !== null ? `once:${once}` : undefined;
};

/**
 * A BASE THAT NAMES THE SENDER'S EARLIER SAVE (`once:<word>`): the write stands on that save as its writer saw it. Where this layer carries no
 * such save, the words before these never came, so nothing moves.
 */
function afterSaid(sink: Pick<MemeSink, "headsSaying">, args: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  const base = args["base"];
  if (typeof base !== "string" || !base.startsWith("once:")) return args;
  const heads = sink.headsSaying?.(base) ?? null;
  if (heads === null) throw new VerbRefusal("base-unlanded", `base-unlanded: this write follows the save "${base.slice(5)}", which this layer never took. Send that one first. Nothing moved.`);
  return { ...args, base: headsBase(heads) };
}

/**
 * The layer a put lands in and reads its versions from: a layer above the write layer where the page rests there, since the shore keeps
 * an edit where its page lives; else the write layer. A draft (one that stands, or one this put makes) asks for the page it names.
 */
function draftLaneOf(opts: TiddlerVerbOptions, anchor: Anchor, args: Readonly<Record<string, unknown>>): string {
  const { wiki } = anchor.engine, { composite } = opts, title = String(args["title"] ?? "");
  const page = pageDrafted(wiki.getTiddler(title)) ?? pageDrafted({ fields: patchArg(args["fields"]) });
  const routed = page === undefined ? null : routeBag(wiki as never, page);
  const lanes = [...[title, ...(page === undefined ? [] : [page])].map((name) => bagsOf(wiki, composite)(name) ?? null), routed?.kind === "slot" ? routed.uri : null]
    .filter((bag): bag is string => bag !== null && composite.layerIndexOf(bag) > composite.layerIndexOf(anchor.bag) && composite.hasWritableBag(bag));
  return lanes.sort((a, b) => composite.layerIndexOf(b) - composite.layerIndexOf(a))[0] ?? anchor.bag;
}

/** The seat a put names: the bag's own store where the call names a bag (a lit sibling's lane among them), else the wiki's engine. */
async function putSeatOf(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<PutSeat> {
  const container = readContainer(args, "tiddler-put");
  if (container.bag !== null) {
    const because = bagPutReason(args, container);
    // The daemon wiki stands on its working layer first, and its own others join a little later: until then no page would show the words.
    if (because === null && !opts.faceLane && container.recipe === "default" && opts.composite.storeForBag(bagUriOf(container.bag)) === null) {
      throw new VerbRefusal("layer-unlaid", `layer-unlaid: the daemon wiki has not laid its ${ownLayerOf(container)} layer yet, as after a raise, so no page would show these words. Put again in a while, or with no bag= to rest them in its working layer. Nothing moved.`);
    }
    return bagSeat(opts, container, "tiddler put", ctx, because);
  }
  const anchor = anchorOf(opts, args, "tiddler-put", true);
  await requireWrite(opts, anchor, ctx.cap, "tiddler put", ctx.asker);
  return wikiSeat(opts, anchor, ctx, draftLaneOf(opts, anchor, args), leaveMark(args) !== undefined);
}

/**
 * THE BASE A PUT NAMES: the heads its reader stood at, for a tiddler and for a whole family alike. A PARTIAL BASE
 * (one slot's read, `partial:#/a:<hash>`; a page short of the end, `partial:pN:<hash>`) names a carrier its reader saw in
 * part, so it guards a put WITHIN THE SPAN IT READ: a put whose title names that slot or a slot nested in it, or a slot
 * the page carried (recomputed from the carrier the base names). Beyond the
 * span the put refuses `base-outside-span`, and a partial that names no readable span refuses the same. A put that speaks
 * for the whole carrier (its title names the root) refuses a partial base by `readBase`'s own law (`base-from-partial`).
 */
async function putBaseOf(raw: string | null, title: string, writesText: boolean, seat: PutSeat): Promise<string | null> {
  const root = rootAddressOf(title);
  const slot = title.startsWith(`${root}#/`) ? title.slice(root.length) : null;
  if (raw === null || slot === null || !raw.startsWith("partial:")) return readBase(raw, "tiddler-put", writesText);
  const span = partialSpanOf(raw);
  if (!span || !/^partial:(?:#\/[^:]+|p[1-9][0-9]*):.+$/.test(raw)) {
    throw new VerbRefusal("base-outside-span", `base-outside-span: this partial base names no readable span; read the slot again (\`lares get ${seat.calls(title)} aperture=arc\`) or the whole carrier (\`lares get ${seat.calls(root)} aperture=arc\`) and put against that base. The span guards honest base reuse and grants no authorization. Nothing moved.`);
  }
  const base = readBase(raw, "tiddler-put", true, "accept");
  const outside = (why: string): VerbRefusal => new VerbRefusal("base-outside-span", `base-outside-span: this base came from ${why}, and ${slot} lies outside it; read ${slot} (\`lares get ${seat.calls(title)} aperture=arc\`) or the whole carrier (\`lares get ${seat.calls(root)} aperture=arc\`) and put against that base. Nothing moved.`);
  if ("slot" in span) {
    if (slot !== span.slot && !slot.startsWith(`${span.slot}/`)) throw outside(`a read of the slot ${span.slot}`);
  } else {
    const given = headsOfBase(base), known = given !== null && seat.sink.holdsHeads?.(given) === true;
    const standing = await readMeme(root, known ? familyAt(seat.sink, given) : seat.sink);
    if (standing && (known || standing.canonicalHash === base) && pageOfSlot(standing.text, slot) !== span.page) throw outside(`page ${span.page} of the whole carrier`);
  }
  return base;
}

/**
 * What a write says of the words it met. A put alone answers `stepped`: whether the other hand's words left the page; `draft` then names
 * the call that opens them in the page's own wiki.
 */
export interface CoveredWords { readonly named: readonly { readonly title: string; readonly by: string }[]; readonly at?: string; readonly words: string; readonly stepped?: boolean; readonly draft?: string;
  /** The draft a delete left, by its title in the page's own wiki. */ readonly draftTitle?: string }

/** A meme or tiddler where a write met another hand's words: whose they read, and each field both moved with the writer's own value. */
interface Crossing { readonly title: string; readonly by: string; readonly mine: Readonly<Record<string, string>> }

/** The word an answer speaks for the hand a page's `modifier` keeps, as `crossingsOf` says. */
function spokenHand(hand: string, before: string, writer: { readonly key: string | null; readonly spoken: string | null }): string {
  const own = hand !== "" && (hand === writer.key || hand === writer.spoken);
  if (hand === "" || (own && before === hand)) return "another hand";
  return own ? writer.spoken ?? hand.slice(0, 8) : isUserId(hand) ? hand.slice(0, 8) : hand;
}

/**
 * WHERE A WRITE AT OLDER HEADS CROSSES ANOTHER HAND: each field both sides moved from the version the writer read, to different
 * values. Stamps lose no act, and a list or structure merges by its members, so neither counts. A `modifier` that held still since the read
 * and names this writer proves nothing: a hand that writes none leaves whichever name it met, so those words read as another hand's.
 * The page keeps a key; the answer speaks this writer's own by the pet name the leave carries, and any other key short.
 */
async function crossingsOf(sink: Pick<MemeSink, "readAt" | "headsNow" | "below">, base: readonly string[], landing: readonly Record<string, unknown>[], writer: { readonly key: string | null; readonly spoken: string | null }): Promise<Crossing[]> {
  const now = sink.headsNow?.() ?? null;
  if (now === null) return [];
  return (await Promise.all(landing.map(async (record): Promise<Crossing[]> => {
    const title = String(record["title"] ?? ""), stands = sink.readAt?.(title, now) ?? null;
    if (stands === null) return [];
    const was = stringsOf(await stoodFor(sink, title, base) ?? {}), theirs = stringsOf(stands), mine = stringsOf(record);
    const both = Object.keys(theirs).filter((name) => !STAMP_FIELDS.has(name) && theirs[name] !== was[name] && mine[name] !== was[name] && mine[name] !== theirs[name]
      && !["members", "structure"].includes(formOf(stands, name)));
    return both.length === 0 ? [] : [{ title, by: spokenHand(theirs["modifier"] ?? "", was["modifier"] ?? "", writer), mine: Object.fromEntries(both.map((name) => [name, mine[name] ?? ""])) }];
  }))).flat();
}

/**
 * THE ANSWER OF A PUT THAT CROSSED, read once it landed: the store chose which side reads live, and the shore keeps the other whole as a
 * draft. It names both sides, the draft, and who may open it; where the other hand's words stepped down, the read that shows them too.
 */
async function crossedAnswer(crossed: readonly Crossing[], heads: readonly string[] | null, seat: PutSeat, writer: string | null): Promise<{ covered: CoveredWords } | null> {
  if (crossed.length === 0) return null;
  await seat.rest?.(crossed.map(({ title }) => title));
  const now = seat.sink.headsNow?.() ?? null, at = headsBase(heads);
  const met = crossed.map(({ title, by, mine }) => {
    const live = stringsOf((now === null ? null : seat.sink.readAt?.(title, now)) ?? {}), drafts = (seat.sink.crossed?.(title) ?? []).map(stringsOf);
    // Lines apart merge into one text with no draft, so a field that rests by the line crossed only where a draft carries it.
    const clashed = new Set(drafts.flatMap((draft) => (draft["lar-conflict-fields"] ?? "").split(" ")));
    const names = Object.keys(mine).filter((name) => formOf(live, name) !== "lines" || clashed.has(name) || clashed.has("*")), won = names.filter((name) => (live[name] ?? "") === mine[name]), lost = names.filter((name) => !won.includes(name));
    const draftOf = (fields: readonly string[], ours: boolean): string | undefined => drafts.find((draft) => fields.some((name) => ((draft[name] ?? "") === mine[name]) === ours))?.["title"];
    return { title, by, won, lost, theirs: draftOf(won, false), ours: draftOf(lost, true) };
  }).filter(({ won, lost }) => won.length + lost.length > 0);
  if (met.length === 0) return null;
  // The record another hand has most to hear about leads: its words stepped down, and the writer never wrote them.
  const first = met.find((one) => one.won.length > 0 && one.by !== writer) ?? met.find((one) => one.won.length > 0) ?? met[0]!;
  const { title, by, won, lost } = first;
  const rests = (draft: string | undefined): string => draft === undefined ? "rests in the page's history" : `rests whole as the draft "${draft}"`;
  const said = [
    ...(won.length > 0 ? [`your ${won.join(", ")} reads live, and ${by}'s ${rests(first.theirs)}`] : []),
    ...(lost.length > 0 ? [`${by}'s ${lost.join(", ")} reads live, and yours ${rests(first.ours)}`] : []),
  ].join("; ");
  const more = met.length > 1 ? ` ${met.length - 1} more of its records crossed too.` : "";
  const words = `the page moved since you read it: ${said}. A draft rests beside its page, and whoever reads that layer may open it.${more}${won.length > 0 && at !== null ? ` To read ${by}'s words as they stood: lares get ${seat.calls(title)} at=${at}` : ""}`;
  const slug = /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\//.exec(seat.landing.bag)?.[1] ?? DAEMON_WIKI_SLUG;
  return { covered: { named: [{ title, by }], ...(at !== null ? { at } : {}), words, stepped: won.length > 0,
    ...(first.theirs !== undefined ? { draft: calledIn(slug === DAEMON_WIKI_SLUG ? "default" : slug, first.theirs) } : {}) } };
}

/**
 * THE ONE PUT LAW, over a seat. THE LANDING, AS A COMPARE-AND-SWAP. A wiki serializes every writer that passes through it in
 * this process: its `addTiddler` runs synchronously on the event loop, and the shore's drain carries each title's wiki state
 * to the store in the order the wiki took it. A writer that reaches a store directly (a bag's seat, INGEST, a face lane, a
 * peer's wave) meets the drain's per-field merge instead, where two writes of one field resolve last-writer-wins. A round
 * reads the record, decides, awaits admission, then re-reads it; only a record that still hashes as it read lands (`swap`).
 * A record that moved meanwhile sends the round back to read again (a base the
 * moved record fails to match answers `conflict`), bounded, and a round that never settles answers `conflict`.
 */
async function putThrough(opts: TiddlerVerbOptions, seat: PutSeat, title: string, asked: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const args = afterSaid(seat.sink, asked);
  // TiddlyWiki's own list reading, engine-free (`field-form`), so a bag's seat composes no engine to parse a tag list.
  const listOf = (raw: unknown): string[] => Array.isArray(raw) ? raw.map(String) : typeof raw === "string" ? [...(parseTitleList(raw) ?? [])] : [];
  // A CUT NAMES THE SLOTS THAT LEAVE: rooted paths (`#/a`), as a list or one TiddlyWiki list string. Absence never cuts.
  const cutRaw = args["cut"];
  const cut: string[] = listOf(cutRaw);
  const offPath = cut.filter((slot) => !/^#\/[^$\s]/.test(slot));
  if (offPath.length > 0) throw new VerbRefusal("cut-malformed", `cut-malformed: a cut names a slot by its rooted path (\`#/name\`, \`#/name/child\`); got ${offPath.map((slot) => `"${slot}"`).join(", ")}. Nothing moved.`);

  for (let round = 0; ; round++) {
    const before = await seat.read(title);
    const standing = before !== null;
    const liveHash = before ? hashOf(before) : null;
    const place = standing ? await seat.place(title) : await calledSlot(title, seat.sink) ?? PLAIN_PLACE;
    const answer = (decision: string, more: Record<string, unknown>): Record<string, unknown> =>
      ({ ...seat.answered, title, decision, ...seat.landing, ...more, ...placeFields(place) });
    const restsAt = headsBase(seat.sink.headsNow?.());
    const unmoved = { ...(restsAt !== null ? { base: restsAt } : {}), created: false, changed: [], hash: liveHash, textHash: before ? textHashOf(before) : null };
    if (round >= PUT_SETTLE_ROUNDS) return answer("conflict", { ...unmoved, unsettled: round });
    // A LEAVE THIS DOCUMENT ALREADY CARRIES ANSWERS AS LANDED, AND MOVES NOTHING: the receiving door names the votum it runs (`leftId`), and the
    // change that landing wrote carries that id as its own message. A run that meets its own id again (the house stopped after the
    // page landed and before its receipt rested) never answers `exists` or `conflict` for a page it left.
    const mark = leaveMark(args);
    if (mark !== undefined && await seat.sink.carriesMessage?.(mark)) return answer("noop", { ...unmoved, already: mark });
    // A NEW WRITE LIFTS A KĀPAE (lar:///ha.ka.ba/lares/api/pono/kapae): a page that reads absent here and rests set aside returns, and the answer says so in one line.
    const lifts = !standing && (await seat.sink.setAside?.(title)) === true;

    // CREATE-ONLY ON REQUEST, and the base where one rides: either answers before any field moves.
    if (flagOn(args["create"]) && (await seat.exists(title))) return answer("exists", unmoved);
    // A TEXT WRITE BY ANY PATH: `text`, a field patch naming `text`, or an unset of it. A card's base takes none of them.
    const writesText = cut.length > 0 || typeof args["text"] === "string" || Object.prototype.hasOwnProperty.call(patchArg(args["fields"]), "text") || unsetNames(args["unset"]).includes("text");
    const base = await putBaseOf(optionalStringArg(args, "base"), title, writesText, seat);
    // A WRITE LANDS AT THE HEADS IT READ (lar:///ha.ka.ba/memory/rulings/a-write-never-refuses-a-moved-page): a base that names heads this layer holds
    // lands there, and the store's own road merges the words beside whatever landed after (a field two hands moved stands as a draft, a meme or tiddler
    // set aside keeps the words beneath the mark). A base that names no known heads, a hash of the words among them, reads as no base, and the answer says so.
    let basisHeads: readonly string[] | undefined;
    let basis: Record<string, string> | undefined;
    let baseNote: string | undefined;
    if (base !== null) {
      const given = headsOfBase(base);
      if (given === null || seat.sink.holdsHeads?.(given) !== true) {
        baseNote = `the base names no heads this layer holds, so the write landed with no base (read the page again for the base to hand back)`;
      } else if (!sameHeads(given, seat.sink.headsNow?.()) && cut.length === 0) {
        const read = await stoodFor(seat.sink, title, given);
        // A MEMBER'S WRITE LANDS AT ITS READ, whether this layer held the family there or a layer beneath it did.
        if (place.position === "plain" || (read !== null && await stoodFor(seat.sink, place.family ?? title, given) !== null)) {
          basisHeads = given;
          basis = stringsOf(read ?? { title });
        }
      }
    }

    // THE PATCH: named fields set, named fields unset, tags added and removed; the text moves only where the caller names it.
    // A SECTION PUT BACK AS IT READ: the fence heading its words holds its fields, as its file does.
    const section = place.position !== "plain" && isFragmentTitle(title) && typeof args["text"] === "string" ? sectionWords(args["text"]) : null;
    const patch = { ...(section === null ? {} : stringsOf(section.fields)), ...patchArg(args["fields"]) };
    if (patch["title"] !== undefined && patch["title"] !== title) throw new VerbRefusal("fields-malformed", "fields-malformed: a put never re-titles; `fields.title` must match args.title or stay absent.");
    // A PAGE'S FIRST COPY IN A LAYER ABOVE BEGINS AS THE PAGE SHOWS, so a patch of one field covers the shared page with all its words.
    const shown = before === null && basis === undefined && !lifts ? await seat.beneath?.(title) ?? null : null;
    // A WHOLE TIDDLER SAYS EVERY FIELD, as another TiddlyWiki trades one: a field it lacks leaves, and the stamps stay this wiki's own.
    const whole = flagOn(args["whole"]), stood = basis ?? before ?? shown ?? {};
    const next: Record<string, string> = whole ? { ...stampsAlone(stood), ...stampless(patch), title } : { ...stood, ...patch, title };
    if (isBenchSlot(title) && patch["state"] === "ready") {
      if (!patch["build"] && !patch["staged"] && next["tree"]) {
        next["build"] = "landing";
        next["staged"] = next["tree"];
      } else if (!patch["build"] || !patch["staged"]) {
        throw new VerbRefusal("bench-marks-required", "bench-marks-required: readying a bench names both build and staged, or a tree for a landing build. Nothing moved.");
      }
    }
    // A new owing starts a fresh placement; the needs and all other fields still belong to the stream.
    if (sourceOf(title) !== null && patch["breath"] === "owed" && ["hum", "refused", "cut"].includes(before?.["breath"] ?? "")) {
      for (const name of ["place", "pid", "bench", "exit", "why", "refused", "doors-only", "log"]) delete next[name];
    }
    if (typeof args["text"] === "string") next["text"] = section?.text ?? args["text"];
    // A cut takes the slot's call out of this record's text, so the text omits what the cut names.
    if (cut.length > 0 && typeof next["text"] === "string") next["text"] = dropKaheaCalls(title, next["text"], new Set(cut));
    for (const name of unsetNames(args["unset"])) if (name !== "title") delete next[name];
    if (isBenchSlot(title) && patch["state"] === "ready" && (!next["build"] || !next["staged"])) {
      throw new VerbRefusal("bench-marks-required", "bench-marks-required: readying a bench keeps both build and staged. Nothing moved.");
    }
    const add = listOf(args["tagsAdd"]);
    const remove = new Set(listOf(args["tagsRemove"]));
    let tags = listOf(next["tags"] ?? "");
    if (add.length > 0 || remove.size > 0) {
      tags = [...tags.filter((tag) => !remove.has(tag)), ...add.filter((tag) => !tags.includes(tag) && !remove.has(tag))];
      if (tags.length > 0) next["tags"] = stringifyList(tags); else delete next["tags"];
    }
    // WORDS PUT OVER A POINTER TAKE ITS PLACE, as the shore lets any such page leave (`pointer-or-words`).
    if (typeof args["text"] === "string" && !POINTER_ADDRESS_FIELDS.some((name) => patch[name] !== undefined)) {
      const leaves = pointerOrWords(next);
      for (const name of Object.keys(next)) if (!Object.hasOwn(leaves, name)) delete next[name];
      Object.assign(next, leaves, patch["size"] === undefined ? {} : { size: patch["size"] });
    }
    // A POINTER SEATS BEFORE ANYTHING COMPARES: the record that lands reads as the house pointer, verified or owed.
    const pointer = await seatPointer(title, before, next, opts.resolveByCid);
    if (bytesOf(next) > 1_048_576) throw new VerbRefusal("fields-malformed", "fields-malformed: one record carries at most 1048576 bytes through this door.");

    // A FAMILY READS AS TIDDLERS. A meme root and its slots stand as ordinary records, and a put moves any of them: a field or
    // tag patch lands as it lands anywhere; a text write lands THROUGH the three-way gate (below), which re-splits the
    // family and reseals its block check. A family's `type` derives from the text at each split, so
    // no put sets it; a new slot joins through its parent's text, and a fragment address founds no meme.
    // A called section's first words may name the carrier type its family gives it at the split: the same word, so it moves nothing.
    if (!standing && place.position !== "plain" && next["type"] === CARRIER_TYPE) delete next["type"];
    const moved = (name: string): boolean => (before?.[name] ?? undefined) !== (next[name] ?? undefined);
    const started = basis ?? before ?? {};
    const structural = Object.keys({ ...started, ...next }).filter((name) => started[name] !== next[name] && (name === "text" || name === "type"));
    const member = place.position !== "plain";
    // A RECORD FOUNDS ITS FAMILY where it stands in no family yet and names the carrier type, or where its text frames a whole
    // carrier and it names no type at all (the carrier's own head mark says what it holds). A plain record founds as a first
    // record does: the carrier it now holds lands through the placement, never whole.
    const framed = typeof next["text"] === "string" && framesCarrier(next["text"]);
    // The mesh's root law decides it, drafts included: a draft holds its page's whole frame and unfinished words, and founds nothing.
    const founds = !member && isMemeRoot(title, next["type"] === undefined && framed ? { ...next, type: CARRIER_TYPE } : next);
    const carriage = structural.filter((name) => name !== "text");
    if (member && carriage.length > 0) {
      throw new VerbRefusal("family-carriage-derives", `family-carriage-derives: "${title}" stands as a meme ${place.position} and this put moves ${carriage.map((n) => `\`${n}\``).join(", ")}; a family's \`type\` derives from its text at each split, and no put sets it. Put the text alone (\`lares put ${seat.calls(title)} text=…\`) and the split re-mints it; a field or tag patch lands in the same put. Nothing moved.`);
    }
    // A FRAGMENT ADDRESS UNDER A STANDING ROOT NAMES A SLOT: one the family does not hold joins through its parent's text alone.
    const strays = !standing && !member && !founds && isFragmentTitle(title) && isMemeRoot(rootAddressOf(title), await seat.sink.read(rootAddressOf(title)));
    if (!standing && !isDraft(next) && !founds && (next["type"] === CARRIER_TYPE || strays)) {
      const parent = rootAddressOf(title);
      throw new VerbRefusal("family-joins-by-text", `family-joins-by-text: "${title}" would land as a slot no parent text calls; a slot joins its family through its parent's text, and a fragment address founds no meme. Write the slot's \`<<~ ahu slot=…>>\` block into the parent's text (\`lares put ${seat.calls(parent)} text=…\`) and the split lands the slot. Nothing moved.`);
    }
    const familyWrite = founds || (member && (structural.includes("text") || cut.length > 0));
    if (cut.length > 0 && !(member && standing)) {
      throw new VerbRefusal("cut-not-omitted", `cut-not-omitted: a cut names slots of a standing meme family, and "${title}" stands as ${standing ? "a plain tiddler" : "no record"}. Name the family's root or the slot's parent (\`lares put ${seat.root} cut-slot='#/slot'\`). Nothing moved.`);
    }
    // ONLY THE RENDERER WRITES A RENDERED TIDDLER: a put over one, or one that would land carrying `rendered-from`, refuses.
    refuseRenderedWrite(title, before, next, "tiddler put");
    refuseMalformedStagePath(title);

    // WHAT THIS WRITE MOVES reads against the copy it starts from: the heads its base names, else the record as it stands.
    const from = basis ?? before ?? {};
    const movedHere = (): string[] => Object.keys({ ...from, ...next }).filter((name) => from[name] !== next[name]);
    const changed = movedHere();
    if (standing && (changed.length === 0 || !Object.keys({ ...before, ...next }).some(moved)) && cut.length === 0) return answer("noop", { ...unmoved, ...(pointer ? { pointer } : {}) });

    const leaver = typeof args["leftBy"] === "string" && args["leftBy"] !== "" ? args["leftBy"] : null, signs = await writerAt(opts, seat, ctx, args);
    const writer = { key: signs, spoken: leaver };
    // A whole carrier names its own fields, and its landing signs it (`hand`). A stamp follows an actual edit, never a no-op.
    const speaksWhole = familyWrite && title === (place.family ?? title) && typeof next["text"] === "string" && moved("text") && framesCarrier(next["text"]);
    if ((whole || patch["modifier"] === undefined) && !unsetNames(args["unset"]).includes("modifier") && !speaksWhole) {
      if (signs === null) delete next["modifier"]; else next["modifier"] = signs;
      // A new page names who made it, as TiddlyWiki's own save does.
      if (!standing && signs !== null && next["creator"] === undefined) next["creator"] = signs;
    }
    // A text that names no copy it started from says what it covers: the words as they stood, a family's as one carrier.
    const unread = standing && writesText && cut.length === 0 && (base === null || baseNote !== undefined);
    const spoken = async (record: Readonly<Record<string, string>> | null): Promise<string> => (familyWrite ? (await readMeme(place.family ?? title, seat.sink))?.text : undefined) ?? record?.["text"] ?? "";
    const stoodText = unread ? await spoken(before) : "";
    const coversUnread = async (record: Readonly<Record<string, string>> | null): Promise<{ covered: CoveredWords } | null> =>
      unread ? unreadAnswer(title, spokenHand(before!["modifier"] ?? "", "", writer), stoodText, await spoken(record), restsAt, seat.calls) : null;
    // The heads before this write: they hold whatever words it may cross.
    const stoodAt = basisHeads !== undefined ? seat.sink.headsNow?.() ?? null : null;

    // THE THREE-WAY GATE, INSIDE THE PUT. A text write on a family member, or a first record that founds, lands as the
    // family: the member's record takes its place in a copy of the family, the one recompose frames the carrier
    // (`composeMemberCarrier`), and `placeMeme` lands it in the root's own turn under the hash it composed over. A root
    // text that frames a whole carrier (its own head mark) speaks for the family as it stands. ABSENCE NEVER DELETES: a slot
    // the new text omits stays standing by reference (`kept`), as a folded read hands it back; a slot leaves only where
    // `cut` names it (`tombstoned`), or by its own delete. A SLOT'S TEXT MOVES THE SLOT'S OWN RECORD: its standing
    // `$preamble` and `$postamble` carriage stays, since the recompose reads every record the put did not name.
    if (familyWrite) {
      const root = place.family ?? title;
      let carrier: { text: string; baseHash: string | null } | null = null;
      // THE FAMILY AS THE WRITER READ IT: the split compares against that version, and only the sections this write moved land, there.
      const crossed: Crossing[] = [];
      const sink = basisHeads !== undefined ? familyAt(seat.sink, basisHeads, async (moves) => { crossed.push(...await crossingsOf(seat.sink, basisHeads!, moves, writer)); }) : seat.sink;
      if (speaksWhole) {
        // An unset beside a whole carrier refuses as a field beside it does, even one naming a field no record carries.
        const beside = [...new Set([...changed.filter((name) => name !== "text" && name !== "title" && !(name === "type" && founds)), ...unsetNames(args["unset"]).map((name) => `unset ${name}`)])];
        if (beside.length > 0) throw new VerbRefusal("carrier-speaks-whole", `carrier-speaks-whole: this text frames a whole carrier, which names its fields in its own meta block, and the put also moves ${beside.map((n) => `\`${n}\``).join(", ")}. Send the carrier alone, or write those fields into its \`toml meta\` block; a field patch lands as its own put. Nothing moved.`);
        carrier = { text: next["text"]!, baseHash: basisHeads === undefined ? null : (await readMeme(root, sink))?.canonicalHash ?? null };
      } else {
        const composed = await composeMemberCarrier({ uri: root, title, fields: seat.member(next) }, sink);
        if (composed.kind === "carrier") carrier = { text: composed.text, baseHash: composed.canonicalHash };
      }
      // No carrier stands at the root (an orphaned slot, a root that left): the record lands plainly, below.
      if (carrier !== null) {
        const vet = async (records: readonly Record<string, unknown>[]): Promise<void> => {
          for (const record of records) {
            const landing = String(record["title"] ?? root);
            refuseEffectLedgerWrite(landing, "tiddler put");
            refuseRenderedWrite(landing, null, record, "tiddler put");
          }
        };
        // The record this round read still stands as it read; a record that moved sends the round back.
        const now = await seat.read(title);
        if ((now ? hashOf(now) : null) !== liveHash) continue;
        const receipt = await placeMeme({ uri: root, text: carrier.text, baseHash: carrier.baseHash, vet, keepAbsent: true, cut, holdAnswer: true, ...(seat.moment !== undefined ? { moment: seat.moment } : {}), ...(speaksWhole ? { hand: signs } : {}), ...(mark !== undefined ? { message: mark } : {}), ...(ctx.signal ? { signal: ctx.signal } : {}) }, sink);
        if (receipt.decision === "refuse") {
          const cutWall = receipt.diagnostics.find((d) => d.code === CUT_NOT_OMITTED_CODE);
          if (cutWall) throw new VerbRefusal(CUT_NOT_OMITTED_CODE, cutWall.message);
          throw new VerbRefusal("family-gate-refused", `family-gate-refused: with this text the family of "${root}" no longer reads as one carrier: ${receipt.warnings.join("; ") || "the gate named no finding"}. Mend the text and put again; \`lares get ${seat.calls(root)} aperture=arc\` shows the carrier as it stands. Nothing moved.`);
        }
        const landed = await seat.read(title);
        const landedAt = headsBase(seat.sink.headsNow?.());
        const family = { ...(landedAt !== null ? { base: landedAt } : {}), canonicalHash: receipt.canonicalHash ?? null, landed: receipt.landed, kept: receipt.kept ?? [], tombstoned: receipt.tombstoned, ...(receipt.warnings.length > 0 ? { warnings: receipt.warnings } : {}), ...(baseNote !== undefined ? { note: baseNote } : {}), ...await crossedAnswer(crossed, stoodAt, seat, leaver), ...await coversUnread(landed) };
        // The family moved while this put composed over it: the round reads again.
        if (receipt.decision === "conflict") continue;
        if (receipt.decision === "noop" && cut.length > 0) {
          throw new VerbRefusal(CUT_NOT_OMITTED_CODE, `${CUT_NOT_OMITTED_CODE}: "${title}" calls none of ${cut.map((slot) => `\`${slot}\``).join(", ")}, so the cut moved nothing. Name the slot's parent as the put's title (\`lares get${seat.lists} meme=true tree=true\` shows which record calls it). Nothing moved.`);
        }
        if (receipt.decision === "noop") return answer("noop", { ...unmoved, ...family });
        const hash = landed ? hashOf(landed) : null;
        return {
          ...seat.answered, title, decision: "put", ...seat.landing, created: !standing, changed, hash, textHash: landed ? textHashOf(landed) : null,
          ...family, ...placeFields(await seat.place(title)),
        };
      }
    }
    const crossed = basisHeads !== undefined ? await crossingsOf(seat.sink, basisHeads, [next], writer) : [];
    // THE SWAP: the record lands only where it still stands as this round read it.
    const dated = seat.moment === undefined ? next : datedWords(standing || basis ? from : null, next, seat.moment);
    if (!(await seat.swap(title, liveHash, dated, basisHeads, mark))) continue;
    const landed = (await seat.read(title)) ?? dated;
    // A WRITE THAT LANDS BENEATH A MARK RAISED SINCE ITS READ keeps its words and tells its writer.
    const beneath = basisHeads !== undefined && (await seat.sink.setAside?.(title)) === true;
    const notes = [
      lifts ? `${title} stood set aside (a kāpae); this write lifted it and its words stand` : null,
      beneath ? `${title} was set aside since you read it; your words rest beneath the mark (a new write to this title lifts it)` : null,
      baseNote ?? null,
      // Every daemon wiki stacks the herm's pages, so the door that takes the write tells its hand; no watcher refuses the page.
      seat.places?.() === false && owes(next) && sourceOf(title) !== null ? `nobody places work from this wiki, so this stream wakes no one here; lay it at ${title.replace(/^lar:\/\/\//, "lar://herm/")}` : null,
    ].filter((note): note is string => note !== null);
    const hash = hashOf(landed);
    return {
      ...answer("put", { created: !standing, changed, hash, textHash: textHashOf(landed), ...(pointer ? { pointer } : {}), ...(headsBase(seat.sink.headsNow?.()) !== null ? { base: headsBase(seat.sink.headsNow?.()) } : {}), ...(notes.length > 0 ? { note: notes.join("; ") } : {}), ...await crossedAnswer(crossed, stoodAt, seat, leaver), ...await coversUnread(landed) }),
    };
  }
}

// ── THE DRY PATH (comms-ux-enacts landing 7) ──────────────────────────────────────────────────────────

/** How deep a dry write answers: the summary (`_`, `_?`), or the summary and the full diff (`_!`). */
type DryDepth = "summary" | "diff";

/** The depth a write's `dry` arg names (the call's seat folds a `_` carry into it), or null for a write that lands. */
function dryOf(args: Readonly<Record<string, unknown>>): DryDepth | null {
  const raw = args["dry"];
  if (raw === "diff") return "diff";
  return raw === "summary" || raw === true || raw === "true" ? "summary" : null;
}

/** A dry seat: the real seat beneath an overlay holding what the run would land (a record as it would read, null where it leaves). */
interface DrySeat extends PutSeat { readonly overlay: Map<string, Settled | null> }

/**
 * THE DRY SEAT: the real seat beneath an overlay. Every read sees the overlay first; every landing (`swap`, the sink's `land`)
 * and every removal (`tombstone`, `leaveFamily`) writes the overlay alone, settled as the real seat would read it back. So the
 * one put law, the family recompose and the three-way gate run whole over it and answer what the real call lands, while the
 * store, the wiki and the shore take nothing (no face rides `wikiWearsNext`, no alert rail rises).
 */
function drySeatOf(seat: PutSeat): DrySeat {
  const overlay = new Map<string, Settled | null>();
  const real = seat.sink;
  const { beneath } = real;
  // The layer's history reads through, so a write at an older version, a repeated leave and a kāpae answer as the real write answers them.
  const past = Object.fromEntries((["headsNow", "holdsHeads", "readAt", "below", "setAside", "carriesMessage", "headsSaying"] as const)
    .flatMap((name) => { const read = real[name]; return read === undefined ? [] : [[name, (read as (...asked: unknown[]) => unknown).bind(real)]]; })) as Partial<MemeSink>;
  const sink: MemeSink = {
    ...past,
    titles: async () => {
      const held = new Set(await real.titles());
      for (const [title, next] of overlay) { if (next === null) held.delete(title); else held.add(title); }
      return [...held];
    },
    read: async (title) => (overlay.has(title) ? overlay.get(title)?.fields : await real.read(title)),
    land: (fields) => { overlay.set(String((fields as { title?: unknown }).title ?? ""), seat.settle(fields as unknown as Record<string, unknown>)); },
    tombstone: (gone) => { overlay.set(gone, null); },
    leaveFamily: (tombstones, retracts) => { for (const gone of [...tombstones, ...retracts]) overlay.set(gone, null); },
    // A sink that knows its layers still answers which removal raises a kāpae; the removal itself lands in the overlay.
    ...(beneath !== undefined ? { beneath: (title: string) => beneath.call(real, title) } : {}),
  };
  const shown = (title: string): Record<string, string> | null => { const next = overlay.get(title); return next ? { ...next.strings } : null; };
  return {
    ...seat,
    sink,
    overlay,
    read: async (title) => (overlay.has(title) ? shown(title) : seat.read(title)),
    exists: async (title) => (overlay.has(title) ? overlay.get(title) !== null : seat.exists(title)),
    // Where the run moved nothing yet the real seat's reading stands; past that the family law reads over the overlay.
    place: async (title) => {
      if (overlay.size === 0) return seat.place(title);
      const reading = await familyReadingIn(title, sink);
      return { position: reading.position, family: reading.root };
    },
    swap: async (title, liveHash, next, heads) => {
      const now = overlay.has(title) ? shown(title) : await seat.read(title);
      if ((now ? hashOf(now) : null) !== liveHash) return false;
      const from = heads === undefined ? null : stringsOf(real.readAt?.(title, heads) ?? {});
      // At an older version the fields this write moved land over the record as it stands now.
      const merged: Record<string, string> = from === null ? next : { ...now, title };
      if (from !== null) for (const name of Object.keys({ ...from, ...next })) {
        if (from[name] === next[name]) continue;
        if (next[name] === undefined) delete merged[name]; else merged[name] = next[name]!;
      }
      overlay.set(title, seat.settle(merged));
      return true;
    },
  };
}

/** The most cells a line diff's table spans; past it the diff answers every old line removed and every new line added. */
const LINE_DIFF_CELLS = 4_000_000;

/**
 * A LINE DIFF, unified: `@@ -a,n +b,m @@` hunk heads, then each line under ` ` (kept), `-` (leaves) or `+` (lands), three lines of
 * context around each change. The longest common run of lines decides what stays; a text pair past `LINE_DIFF_CELLS` answers
 * the whole middle removed and added, never a guess.
 */
export function lineDiff(before: string, after: string, context = 3): string[] {
  const a = before === "" ? [] : before.split("\n");
  const b = after === "" ? [] : after.split("\n");
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const midA = a.slice(head, a.length - tail);
  const midB = b.slice(head, b.length - tail);
  const ops: Array<{ readonly op: " " | "-" | "+"; readonly line: string }> = a.slice(0, head).map((line) => ({ op: " " as const, line }));
  if (midA.length * midB.length <= LINE_DIFF_CELLS) {
    const n = midA.length;
    const m = midB.length;
    const run = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) run[i]![j] = midA[i] === midB[j] ? run[i + 1]![j + 1]! + 1 : Math.max(run[i + 1]![j]!, run[i]![j + 1]!);
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) { ops.push({ op: " ", line: midA[i]! }); i++; j++; }
      else if (run[i + 1]![j]! >= run[i]![j + 1]!) { ops.push({ op: "-", line: midA[i]! }); i++; }
      else { ops.push({ op: "+", line: midB[j]! }); j++; }
    }
    for (; i < n; i++) ops.push({ op: "-", line: midA[i]! });
    for (; j < m; j++) ops.push({ op: "+", line: midB[j]! });
  } else {
    for (const line of midA) ops.push({ op: "-", line });
    for (const line of midB) ops.push({ op: "+", line });
  }
  for (const line of a.slice(a.length - tail)) ops.push({ op: " ", line });
  // Each op's line number on either side, before it.
  const atA: number[] = [];
  const atB: number[] = [];
  let na = 0;
  let nb = 0;
  for (const { op } of ops) { atA.push(na); atB.push(nb); if (op !== "+") na++; if (op !== "-") nb++; }
  const changed = ops.flatMap((entry, k) => (entry.op === " " ? [] : [k]));
  const out: string[] = [];
  for (let g = 0; g < changed.length;) {
    let last = g;
    while (last + 1 < changed.length && changed[last + 1]! - changed[last]! <= 2 * context + 1) last++;
    const from = Math.max(0, changed[g]! - context);
    const to = Math.min(ops.length, changed[last]! + context + 1);
    const span = ops.slice(from, to);
    const countA = span.filter((entry) => entry.op !== "+").length;
    const countB = span.filter((entry) => entry.op !== "-").length;
    out.push(`@@ -${atA[from]! + (countA > 0 ? 1 : 0)},${countA} +${atB[from]! + (countB > 0 ? 1 : 0)},${countB} @@`);
    for (const entry of span) out.push(`${entry.op}${entry.line}`);
    g = last + 1;
  }
  return out;
}

/** One record a dry run would move: how (`create`, `change`, `remove`, `retract`, `move`), its fields before and after, its text diff. */
interface DryChange {
  readonly title: string;
  readonly act: "create" | "change" | "remove" | "retract" | "move";
  readonly fields: Record<string, { readonly before: string | null; readonly after: string | null }>;
  /** The text, line by line (`lineDiff`), where it moves. */
  readonly text?: readonly string[];
  /** A move's new title. */
  readonly to?: string;
}

/** The change between a record as it stands and as it would read (null: absent), or null where nothing moves. */
function changeOf(title: string, before: Record<string, string> | null, after: Record<string, string> | null): DryChange | null {
  if (before === null && after === null) return null;
  const fields: Record<string, { before: string | null; after: string | null }> = {};
  for (const name of [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].sort()) {
    if (name === "text") continue;
    const was = before?.[name] ?? null;
    const now = after?.[name] ?? null;
    if (was !== now) fields[name] = { before: was, after: now };
  }
  const textMoves = (before?.["text"] ?? null) !== (after?.["text"] ?? null);
  if (before !== null && after !== null && !textMoves && Object.keys(fields).length === 0) return null;
  return {
    title, act: before === null ? "create" : after === null ? "remove" : "change", fields,
    ...(textMoves ? { text: lineDiff(before?.["text"] ?? "", after?.["text"] ?? "") } : {}),
  };
}

const changesOf = (entries: ReadonlyArray<DryChange | null>): DryChange[] => entries.filter((entry): entry is DryChange => entry !== null);

/** The diff a dry seat's overlay holds: each record it would move, read against the real seat beneath. */
async function dryDiffOf(shadow: DrySeat, seat: PutSeat): Promise<DryChange[]> {
  const entries: Array<DryChange | null> = [];
  for (const title of [...shadow.overlay.keys()].sort()) {
    const held = await seat.sink.read(title);
    const before = held ? seat.settle(held as unknown as Record<string, unknown>).strings : null;
    entries.push(changeOf(title, before, shadow.overlay.get(title)?.strings ?? null));
  }
  return changesOf(entries);
}

/** The removals a delete would land, read off a wiki (the reader's view): each record as it stands, leaving. */
function removalsOf(wiki: EngineWiki, titles: readonly string[]): DryChange[] {
  return changesOf(titles.map((title) => { const held = wiki.getTiddler(title); return changeOf(title, held ? readRecord(held).fields : null, null); }));
}

/** A dry answer: the real call's answer as it would land, its depth, the base it needs, and at `diff` every record it would move. */
function dryAnswer(answer: Record<string, unknown>, depth: DryDepth, needs: Record<string, unknown>, diff: readonly DryChange[] | null): Record<string, unknown> {
  return { ...answer, dry: depth, needs, ...(diff !== null ? { diff } : {}), note: [answer["note"], "a dry run: the door walked its law to the last step and landed nothing"].filter(Boolean).join("; ") };
}

/** The base a write on `title` takes: the heads its layer stands at. */
async function baseNeeded(seat: PutSeat, title: string): Promise<Record<string, unknown>> {
  return { base: (await seat.read(title)) === null ? null : headsBase(seat.sink.headsNow?.()) };
}

/** A DRY PUT: the one put law, whole, over a dry seat; the answer names what the real put lands, hash for hash. */
async function dryPut(opts: TiddlerVerbOptions, seat: PutSeat, title: string, args: Readonly<Record<string, unknown>>, ctx: VerbContext, depth: DryDepth): Promise<Record<string, unknown>> {
  const needs = await baseNeeded(seat, title);
  const shadow = drySeatOf(seat);
  const answer = await putThrough(opts, shadow, title, args, ctx);
  return dryAnswer(answer, depth, needs, depth === "diff" ? await dryDiffOf(shadow, seat) : null);
}

/** The put over the seat its container names; a delete lands a slot's cut through it. A dry put lands nothing (`dryPut`). */
function tiddlerPut(opts: TiddlerVerbOptions): VerbReactor {
  return async (args, ctx) => {
    // THE CONTAINER FIRST, then the title: a call that names no container refuses before anything reads.
    const container = readContainer(args, "tiddler-put");
    const title = stringArg(args, "title");
    if (!title) throw new Error("tiddler-put: args.title is required");
    // The live wiki seat can answer before its asynchronous store write runs. Apply the store's existing
    // title law here so that answer never calls a session-form title landed.
    assertStorableTitle(title);
    refuseWithheld(title, "tiddler-put");
    if (container.bag !== null && staysHome(title)) throw new VerbRefusal("tiddler-withheld", `tiddler-withheld: "${title}" stays in the live engine; put it with no bag, and the daemon wiki takes it.`);
    refuseEffectLedgerWrite(title, "tiddler-put");
    const seat = await putSeatOf(opts, args, ctx);
    const dry = dryOf(args);
    const answer = dry === null ? await restedPut(seat, title, await putThrough(opts, seat, title, args, ctx)) : await dryPut(opts, seat, title, args, ctx, dry);
    const covers = seat.landing["layer"] === "personal" && !opts.faceLane ? (await standsBeneath(opts, String(seat.landing["bag"]), title, ctx))?.bag ?? null : null;
    return covers === null ? answer : { ...answer, covers };
  };
}

export const makeTiddlerPutReactor = everyWiki("tiddler-put", true, tiddlerPut);

// An entry names a verified floor shadow and the sole record its native action may change.
// The caller supplies values only; no action text or message name crosses this door.
interface AdmittedWikiAction {
  readonly title: string;
  readonly target: string;
  readonly values: readonly string[];
}
const ADMITTED_WIKI_ACTIONS: Readonly<Record<string, AdmittedWikiAction>> = {
  "sidebar-layout": {
    title: "$:/core/ui/KeyboardShortcuts/change-sidebar-layout",
    target: "$:/themes/tiddlywiki/vanilla/options/sidebarlayout",
    values: ["fixed-fluid", "fluid-fixed"],
  },
};

export const makeWikiActionReactor = everyWiki("wiki-action", true, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const allowed = new Set(["recipe", "name", "expected", "resulting"]);
    const unknown = Object.keys(args).find((key) => !allowed.has(key));
    if (unknown) throw new VerbRefusal("wiki-action-parameter", `wiki-action-parameter: unknown parameter "${unknown}"`);
    const name = stringArg(args, "name");
    const action = Object.hasOwn(ADMITTED_WIKI_ACTIONS, name) ? ADMITTED_WIKI_ACTIONS[name] : undefined;
    if (!action) throw new VerbRefusal("wiki-action-unknown", `wiki-action-unknown: no admitted action "${name}"`);
    const expected = stringArg(args, "expected");
    const resulting = stringArg(args, "resulting");
    if (!action.values.includes(expected) || !action.values.includes(resulting) || expected === resulting)
      throw new VerbRefusal("wiki-action-parameter", `wiki-action-parameter: ${name} needs distinct admitted expected and resulting layout values`);
    const anchor = anchorOf(opts, args, "wiki-action", true);
    refuseWithheld(action.target, "wiki-action");
    refuseEffectLedgerWrite(action.target, "wiki-action");
    await requireWrite(opts, anchor, ctx.cap, "wiki action", ctx.asker);
    const wiki = anchor.engine.wiki as EngineWiki & {
      isShadowTiddler(title: string): boolean;
      getShadowSource(title: string): string | undefined;
      getTiddlerText(title: string, fallback?: string): string;
    };
    // A tiddler overriding the shadow would move the action bytes outside the pinned floor.
    if (!wiki.isShadowTiddler(action.title) || wiki.tiddlerExists(action.title) || wiki.getShadowSource(action.title) !== "$:/core")
      throw new VerbRefusal("wiki-action-origin", `wiki-action-origin: "${action.title}" needs its unoverridden floor shadow`);
    const { view } = await viewFor(opts, anchor, ctx.cap);
    const before = view.getTiddler(action.target);
    const beforeFields = before ? readRecord(before).fields : null;
    const observed = beforeFields?.["text"] ?? "";
    if (observed !== expected)
      return { has: hasLine(name, [param("recipe", anchor.recipe), param("decision", "conflict")]), recipe: anchor.recipe, name,
        title: action.target, decision: "conflict", expected, observed, resulting: observed };

    // The native widget receives a one-call copy-on-write view. Its add/delete ports can
    // record only this entry's target, so no mutation reaches the authoritative wiki yet.
    let candidate: EngineTiddler | null = null;
    let changed = 0;
    const sandbox = overView(view);
    sandbox.addTiddler = (record) => {
      const next = record as EngineTiddler;
      if (next.fields["title"] !== action.target || ++changed > 1)
        throw new VerbRefusal("wiki-action-scope", `wiki-action-scope: ${name} tried a change outside its single admitted target`);
      candidate = next;
    };
    sandbox.deleteTiddler = () => { throw new VerbRefusal("wiki-action-scope", `wiki-action-scope: ${name} tried to delete a record`); };
    const root = (opts.tw5.$tw as unknown as { rootWidget: { wiki: EngineWiki; invokeActionString(s: string): void } }).rootWidget;
    const widget = Object.create(root) as typeof root;
    widget.wiki = sandbox;
    widget.invokeActionString(wiki.getTiddlerText(action.title));
    const nextFields = candidate ? readRecord(candidate).fields : null;
    if (changed !== 1 || nextFields?.["text"] !== resulting)
      throw new VerbRefusal("wiki-action-result", `wiki-action-result: ${name} did not produce the requested layout`);
    const put = await makeTiddlerPutReactor(opts)({ recipe: anchor.recipe, title: action.target,
      text: resulting, ...(beforeFields ? { base: headsBase(opts.composite.storeForBag(anchor.bag)?.headsNow?.()) ?? undefined } : { create: true }) }, ctx);
    return { has: hasLine(name, [param("recipe", anchor.recipe), param("decision", String(put["decision"]))]),
      recipe: anchor.recipe, name, action: action.title, title: action.target, expected,
      resulting: put["decision"] === "put" ? resulting : observed, decision: put["decision"],
      receipt: ctx.invocation.requestId, change: put };
  };
});

// ── carrier-act (comms-ux-enacts landing 13) ──────────────────────────────────────────────────────────

/** The daemon verb a carrier's own act runs through: `call` reaches it for an address whose skin line names `acts/<title>`. */
export const CARRIER_ACT_VERB = "carrier-act";

/** The `tm-*` messages that write: each runs through the door's own reactor, so it leaves a receipt as any door write does. */
export const WRITING_MESSAGES: ReadonlySet<string> = new Set(["tm-rename-tiddler", "tm-relink-tiddler"]);

interface ActEvent { readonly type: string; readonly param?: unknown; readonly paramObject?: Record<string, unknown>; readonly tiddlerTitle?: string }
interface ActWidget {
  wiki: EngineWiki;
  eventListeners: Record<string, Array<(event: ActEvent) => unknown>>;
  invokeActionString(actions: string, triggeringWidget?: unknown, event?: unknown, variables?: Record<string, string>): unknown;
}

/** One message an act sent, as its answer names it: a writing message with the door's decision, any other passed on. */
interface ActMessage { readonly type: string; readonly from?: string; readonly to?: string; readonly decision?: string; readonly refused?: string; /** A call's word, and the title its answer names. */ readonly word?: string; readonly title?: string; /** What the door says beside a rename. */ readonly note?: string; /** What a call asks, for the door that makes it. */ readonly params?: Readonly<Record<string, unknown>> }

/**
 * The messages that reach a door of their own past the wiki: a hand's prompt (`tm-clear-password` seeds a custody clear a person
 * may confirm) and a host's render (`tm-download-file` renders a template and hands the text to the host). Each runs through
 * that door's own check when an act sends it; every other message passes to the engine's listeners untouched.
 */
export const HAND_MESSAGES: ReadonlySet<string> = new Set(["tm-clear-password"]);
export const RENDERING_MESSAGES: ReadonlySet<string> = new Set(["tm-download-file"]);
/** The message an act refuses by, its code in `param` and its words in `why`: the capture run hears it, so nothing has landed. */
const ACT_REFUSES = "tm-lares-refuse";

/**
 * A CARRIER BRINGS ITS OWN ACT (fork 11, the operator's trust lens): `{recipe, act, text?, address?, params?, dry?}`. The `acts/` tiddler's
 * action string runs LIVE on the wiki's engine under the caller's face, as a person's click would, the bound params as its
 * variables: no sandbox stands around a trusted act, and THE DOOR KEEPS ITS GUARDS, as every write door does:
 *
 *   the cap    the Kahu predicate and the face's write cap on the bag the act lands in (`requireWrite`), before anything runs;
 *   the reach  the act reads through the face's reader view (`viewFor`), live and dry alike, so a record the face may not read
 *              reaches no write and no answer;
 *   the title  every title the act would write meets the put door's own refusals first (`tiddler-withheld`, the effect ledger,
 *              `rendered-derives`, a collapse rule's hand, and a meme family, which moves through the three-way gate of the put
 *              door alone): the act runs once over a capture view, every title it would move meets them, and a refusal there
 *              lands nothing. The live run meets them again at each write.
 *
 * Every write crosses into the wiki tagged with the act (`<act>#<request>`), so the receipt of each record it moved rides this answer
 * (receipts where an act or a votum moves a record; the CRDT remembers every hand), and custody holds face against face at the shore (a write into another face's layer rides as a votum there).
 *
 * MESSAGES FLOW THROUGH THEIR DOORS. A writing message (`tm-rename-tiddler`, `tm-relink-tiddler`) runs through the rename door,
 * in the order the act sent it, once the action string returns; each walks that door dry in the capture pass first, so a rename
 * the door refuses refuses the act before anything lands (`act-message-refused`). THE HERM ANSWERS FOR IT FIRST: the call door hands
 * over what the herm says of each title (`herm`, one entry per title); a title it has not asked about yet rides back in `asks`, with
 * nothing landed, and the door asks and runs the act again (`runCarrierAct`). A hand's prompt (`HAND_MESSAGES`) meets the hand gate's reading
 * of the asker (a seat refuses `hand-act-only`, an unread line `hand-unattested`). A host's render (`RENDERING_MESSAGES`) passes
 * only where the template renders the same through the face's reader view as through the whole wiki (else `act-message-withheld`).
 * A verb tiddler an act would mint stays home at the title guard. Every other message passes untouched.
 *
 * A CALL AN ACT SENDS RIDES THE CALL DOOR (`<$action-call>`, `CALL_MESSAGE`): once the action string returns and its writes stand,
 * each call rides back in `messages` with its `params`, and the door that took the outer call makes it (`runCarrierAct`), under the
 * same asker and face. This wiki runs none: it may stand on an island that door never reaches into.
 *
 * A PREVIEW LANDS NOTHING (`dry`, the call's `_` carry): the capture run's answer, what the act would write and every message
 * it would send (listed, never run), read through the reader view.
 */
const carrierAct = (opts: TiddlerVerbOptions): VerbReactor => async (args, ctx) => {
  const act = stringArg(args, "act");
  if (!act) throw new Error(`${CARRIER_ACT_VERB}: args.act names the action tiddler the carrier's skin line names (acts/<title>)`);
  const address = optionalStringArg(args, "address") ?? act;
  const anchor = anchorOf(opts, args, CARRIER_ACT_VERB, true);
  await requireWrite(opts, anchor, ctx.cap, "carrier act", ctx.asker);
  const engine = anchor.engine;
  const wiki = engine.wiki;
  type Reading = EngineWiki & { getTiddlerText(title: string, fallback?: string): string | undefined; renderTiddler(outputType: string, title: string, options?: { variables?: Record<string, unknown> }): string };
  const { view, pragmas } = await viewFor(opts, anchor, ctx.cap);
  const reading = view as Reading;
  // The words travel with the call, off the wiki that holds the card; an act the caller names alone reads here.
  const held = optionalStringArg(args, "text") ?? reading.getTiddlerText(act);
  if (held === undefined) {
    throw new CallRefusal("act-missing", `${address} names its act ${act}, and no such tiddler stands in ${anchor.recipe} for this face`, cureCall("get", { title: `${address}#/skins` }));
  }
  // AN ACT READS THE HOUSE'S FUNCTIONS as a page does; one that rests in a carrier's slot stands in its fenced block.
  const actions = `${pragmas}\n\n${templateOf(held) ?? held}`;
  const raw = args["params"];
  const named = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const variables = { ...Object.fromEntries(Object.entries(named).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])), ...await speakerIn(ctx, anchor.recipe) };
  const dry = dryOf(args);
  const face = wornOrigin(ctx.worn).face;
  const crossing = `${act}#${ctx.invocation.requestId}`;
  const actCtx: VerbContext = { ...ctx, invocation: { ...ctx.invocation, action: act } };
  const titleOf = (t: unknown): string => String((t as { fields?: { title?: unknown }; title?: unknown }).fields?.title ?? (t as { title?: unknown }).title ?? "");
  const tiddlerOf = (t: unknown): EngineTiddler => ((t as { fields?: unknown }).fields ? t as EngineTiddler : new engine.Tiddler(t as Record<string, unknown>));
  const root = engine.rootWidget as ActWidget;

  /** THE TITLE GUARD: the put door's own refusals, read against the whole wiki's standing record. */
  const guard = (title: string, incoming: Record<string, string> | null): void => {
    refuseWithheld(title, "carrier act");
    refuseEffectLedgerWrite(title, CARRIER_ACT_VERB);
    const standing = wiki.getTiddler(title);
    const before = standing ? readRecord(standing).fields : null;
    refuseRenderedWrite(title, before, incoming, "carrier act");
    if (isFragmentTitle(title) || isMemeRoot(title, before ?? undefined) || isMemeRoot(title, incoming ?? undefined)) {
      throw new CallRefusal("act-family-write", `the act ${act} would move "${title}", a meme family's record, and a family moves through the put door's three-way gate alone (it re-splits and reseals); nothing landed`, cureCall("put", { title, text: "<the whole carrier>" }));
    }
  };

  // THE CAPTURE RUN: the act over a capture view of the reader view, every message stopped and listed.
  const captured = new Map<string, EngineTiddler | null>();
  const sent: ActMessage[] = [];
  const capture = overView(view);
  capture.addTiddler = (t) => { const tiddler = tiddlerOf(t); captured.set(titleOf(tiddler), tiddler); };
  capture.deleteTiddler = (title) => { captured.set(title, null); };
  capture.getTiddler = (title) => (captured.has(title) ? captured.get(title) ?? undefined : view.getTiddler(title));
  capture.tiddlerExists = (title) => (captured.has(title) ? captured.get(title) !== null : view.tiddlerExists(title));
  const preview = Object.create(root) as ActWidget;
  preview.wiki = capture;
  preview.eventListeners = new Proxy({}, { get: (_t, type) => (typeof type === "string" ? [(event: ActEvent) => {
    if (type === ACT_REFUSES) throw new CallRefusal(String(event.param ?? "act-refused"), String(event.paramObject?.["why"] ?? `the act ${act} refuses`));
    sent.push(messageOf(event));
    return false;
  }] : undefined) }) as ActWidget["eventListeners"];
  preview.invokeActionString(actions, preview, undefined, variables);
  const writes = [...captured].map(([title, t]) => ({ title, fields: t === null ? null : readRecord(t).fields }));
  for (const { title, fields } of writes) guard(title, fields);
  // EVERY RENAME THE ACT WOULD SEND WALKS THE RENAME DOOR DRY FIRST: a rename the door refuses refuses the act, so no earlier
  // write or rename lands before a later one refuses. Each walks the wiki as it stands (a rename that leans on an earlier one in
  // the same act reads absent here and refuses: send the second from a later act).
  const rename = makeTiddlerRenameReactor(opts);
  const herm = Array.isArray(args["herm"]) ? args["herm"] as Record<string, unknown>[] : null;
  const renameOf = ({ from, to }: ActMessage): Record<string, unknown> => ({ ...herm?.find((said) => said["title"] === from), recipe: anchor.recipe, title: from, to });
  for (const message of sent) {
    if (!WRITING_MESSAGES.has(message.type)) continue;
    if (message.from === undefined || message.to === undefined) {
      throw new CallRefusal("message-malformed", `the act ${act} sends ${message.type} without both a from and a to; nothing landed`, cureCall("get", { title: act }));
    }
    const walked = await rename({ ...renameOf(message), dry: "summary" }, actCtx);
    if (walked["decision"] !== "renamed") {
      throw new CallRefusal("act-message-refused", `the act ${act} sends ${message.type} "${message.from}" → "${message.to}", which the rename door answers ${String(walked["decision"])}${walked["refusal"] ? ` (${String(walked["why"])})` : ""}; nothing landed`, cureCall("rename", { title: message.from, to: message.to, mu: "_" }));
    }
  }
  const asks = herm === null ? [] : sent.filter((message) => WRITING_MESSAGES.has(message.type) && !herm.some((said) => said["title"] === message.from));
  if (asks.length > 0) return { recipe: anchor.recipe, act, decision: "asks", asks: asks.map(({ from, to }) => ({ title: from, to })) };
  if (dry !== null) {
    return { has: hasLine(address, [param("recipe", anchor.recipe), param("act", act), param("decision", "dry")]),
      recipe: anchor.recipe, address, act, decision: "dry", dry, writes, messages: sent };
  }

  // LIVE: the reader view's reads, the live wiki's writes, each guarded and tagged with the act as it crosses. The act asks the shore
  // for the receipts its writes leave, and they ride this answer (no ring keeps them past it).
  const collector = wikiCollectReceipts(opts.tw5, crossing);
  const wrote: string[] = [];
  const removed: string[] = [];
  const messages: ActMessage[] = [];
  // A write moves the live wiki, and the standing view lets go of what moved, so the act's next read sees what it just wrote.
  const live = Object.create(view) as EngineWiki;
  live.addTiddler = (t) => {
    const tiddler = tiddlerOf(t);
    const title = titleOf(tiddler);
    guard(title, readRecord(tiddler).fields);
    wikiWearsNext(opts.tw5, title, face, crossing);
    wrote.push(title);
    wiki.addTiddler(tiddler);
  };
  live.deleteTiddler = (title) => {
    guard(title, null);
    wikiWearsNext(opts.tw5, title, face, crossing);
    removed.push(title);
    wiki.deleteTiddler(title);
  };
  const widget = Object.create(root) as ActWidget;
  widget.wiki = live;
  const owed: ActEvent[] = [];
  const passOn = (event: ActEvent): unknown => {
    for (const handler of root.eventListeners?.[event.type] ?? []) handler.call(root, event);
    return false;
  };
  const own: Record<string, Array<(event: ActEvent) => unknown>> = { ...(root.eventListeners ?? {}) };
  for (const type of [...WRITING_MESSAGES, CALL_MESSAGE]) own[type] = [(event: ActEvent) => { owed.push(event); return false; }];
  for (const type of HAND_MESSAGES) {
    own[type] = [(event: ActEvent) => {
      // THE HAND GATE'S READING OF THE ASKER: a seat or an unread line asks no person's confirmation through an act.
      const code = askerRefusal(ctx.asker);
      if (code !== null) { messages.push({ ...messageOf(event), refused: code }); return false; }
      messages.push({ ...messageOf(event), decision: "passed" });
      return passOn(event);
    }];
  }
  for (const type of RENDERING_MESSAGES) {
    own[type] = [(event: ActEvent) => {
      // THE READER VIEW DECIDES A RENDER: a template that renders otherwise through the whole wiki reads what this face may not.
      const template = typeof event.param === "string" && event.param !== "" ? event.param : "$:/core/save/all";
      const options = { variables: event.paramObject ?? {} };
      let same = false;
      try { same = reading.renderTiddler("text/plain", template, options) === (wiki as unknown as Reading).renderTiddler("text/plain", template, options); } catch { same = false; }
      if (!same) { messages.push({ ...messageOf(event), refused: "act-message-withheld" }); return false; }
      messages.push({ ...messageOf(event), decision: "passed" });
      return passOn(event);
    }];
  }
  widget.eventListeners = own;
  // A live run that refuses mid-way still lets its collector go: what landed before the refusal drains, and nothing keeps it.
  try { widget.invokeActionString(actions, widget, undefined, variables); }
  catch (fault: unknown) { void collector.done().catch(() => {}); throw fault; }
  for (const event of owed) {
    const message = messageOf(event);
    if (event.type === CALL_MESSAGE) { messages.push({ ...message, params: { ...event.paramObject } }); continue; }
    if (message.from === undefined || message.to === undefined) { messages.push({ ...message, refused: "message-malformed" }); continue; }
    try {
      const answer = await rename(renameOf(message), actCtx);
      messages.push({ ...message, decision: String(answer["decision"]), ...(typeof answer["note"] === "string" ? { note: answer["note"] } : {}) });
    } catch (fault: unknown) {
      messages.push({ ...message, refused: fault instanceof VerbRefusal ? fault.reason : fault instanceof Error ? fault.message : String(fault) });
    }
  }
  // AN ACT MAY ANSWER (`answer`): a record it wrote this run rides back whole, read through the reader view, so one call acts and reads.
  const answer = optionalStringArg(args, "answer");
  const answered = answer !== null && wrote.includes(answer) ? reading.getTiddler(answer) : undefined;
  return { has: hasLine(address, [param("recipe", anchor.recipe), param("act", act), param("decision", "acted")]),
    recipe: anchor.recipe, address, act, decision: "acted", wrote: [...new Set(wrote)], removed: [...new Set(removed)], messages, receipt: crossing, receipts: await collector.done(),
    ...(answered ? { answered: readRecord(answered as EngineTiddler).fields } : {}) };
};
export const makeCarrierActReactor = everyWiki(CARRIER_ACT_VERB, true, carrierAct);

/** The ewer's act (`tiddlers/ewer-pour.tid`) and the plane its marks rest in, one data tiddler per stream and wiki. */
export const EWER_ACT = "$:/lares/ewer/pour";
export const EWER_MARKS = "$:/state/lares/ewer/";
const EWER_KEY = /^[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*){0,3}$/;

/** The pages one ewer may owe a look, past which its next pour looks at every pin again. */
const EWER_OWED = 512;
interface OwedPages { readonly shrine: string; pages: Set<string> | null }
const OWED_PAGES = new WeakMap<object, Map<string, OwedPages>>();

/**
 * WHAT MOVED SINCE A EWER'S MARKS LAST STOOD TRUE, off the wiki's own change road: a page under its shrine, or a letter. `take` answers
 * them and starts afresh (null: this ewer has heard nothing yet, so its pour looks at every pin); `keep` puts them back where the
 * pour left words unreceived. One ewer reads one face's pins, so another face, or other pins, starts its own.
 */
function owedPages(wiki: EngineWiki, name: string, shrine: string): { take(): string[] | null; keep(taken: string[] | null): void } {
  let ewers = OWED_PAGES.get(wiki);
  if (ewers === undefined) {
    const held = ewers = new Map<string, OwedPages>();
    OWED_PAGES.set(wiki, held);
    heedChanges(wiki, (title) => {
      if (title === null) { held.clear(); return; }
      const letter = wiki.getTiddler(title)?.fields["msg-to"] !== undefined;
      for (const [ewer, at] of held) {
        if (at.pages === null || !(letter || title.startsWith(at.shrine))) continue;
        // A title a list cannot quote, or a session long gone: the next pour looks at every pin.
        if (title.includes("]]") || at.pages.size >= EWER_OWED) held.delete(ewer); else at.pages.add(title);
      }
    });
  }
  const book = ewers;
  return {
    take: () => { const pages = book.get(name)?.pages ?? null; book.set(name, { shrine, pages: new Set() }); return pages === null ? null : [...pages]; },
    keep: (taken) => { const at = book.get(name); if (taken === null) book.delete(name); else for (const title of taken) at?.pages?.add(title); },
  };
}

/**
 * THE EWER'S ONE DOOR (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext): one hearing runs the ewer's act live as a carrier's act,
 * its marks at `$:/state/lares/ewer/<key>` and its pins, words and self as the act's variables. The act compares each pin's length
 * and digest to its mark, moves the marks and renders what moved; the answer carries `heard` (null where nothing moved) and
 * `pending`. `count` (a Stop) runs it dry: the count alone, nothing moved. The marks rest in the wiki, so a seat that restarts
 * reads the same marks and hands what landed while it stood down.
 *
 * A WORD MAY COME TWICE AND NEVER VANISHES: a pour OFFERS its words, the marks it would move, and those alone, resting beside the marks at
 * `<marks>/offered` under the offer's digest, which the answer carries (`offer`). The marks move once an ask names that digest in
 * `ewer-got`, so only a listener the words reached can clear them; a session that died, a lost answer and a face that turned all
 * leave them to pour again. An ask that names no `ewer-got` takes whatever offer stands.
 */
export const makeEwerPourReactor = everyWiki("ewer-pour", true, (opts: TiddlerVerbOptions): VerbReactor => {
  const act = carrierAct(opts);
  return async (args, ctx) => {
    const key = stringArg(args, "key");
    if (!EWER_KEY.test(key)) throw new VerbRefusal("ewer-key-malformed", `ewer-key-malformed: a ewer's key reads lower-case words joined by \`/\`, four at most (got ${JSON.stringify(key.slice(0, 80))})`);
    const marks = `${EWER_MARKS}${key}`, offered = `${marks}/offered`;
    const raw = args["params"];
    const named = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const count = args["count"] === true || args["count"] === "true";
    const anchor = anchorOf(opts, args, "ewer-pour", true);
    const wiki = anchor.engine.wiki;
    const pins = String(named["ewer-pins"] ?? ""), shrine = String(named["ewer-shrine"] ?? "");
    const owed = owedPages(wiki, `${key} ${ctx.worn?.presenter ?? ""} ${shrine} ${pins}`, shrine);
    // No mark laid yet, or a page moved unnamed: this pour looks at every pin.
    const taken = owed.take(), moved = wiki.tiddlerExists(marks) ? taken : null;
    if (moved !== null && moved.length === 0 && !wiki.tiddlerExists(offered)) {
      await requireWrite(opts, anchor, ctx.cap, "ewer pour", ctx.asker);
      return { key, marks, heard: null, pending: 0 };
    }
    const looks = moved === null ? {} : { "ewer-pins": moved.map((title) => `[[${title}]]`).join(" ") };
    let settled = false;
    try {
      const done = await act({ ...(typeof args["recipe"] === "string" ? { recipe: args["recipe"] } : {}), act: EWER_ACT, params: { "ewer-got": "*", ...Object.fromEntries(Object.entries(named).filter(([k]) => k.startsWith("ewer-"))), ...looks, "ewer-marks": marks }, answer: offered, ...(count ? { dry: "summary" } : {}) }, ctx);
      const fields = count ? (done["writes"] as Array<{ title: string; fields: Record<string, string> | null }>).find((w) => w.title === offered)?.fields : done["answered"] as Record<string, string> | undefined;
      const heard = count || typeof fields?.["heard"] !== "string" || fields["heard"] === "" ? null : fields["heard"];
      // An offer this pour wrote keeps its pages owed, even one a turned face took back.
      settled = !count && fields === undefined && !wiki.tiddlerExists(offered);
      return { key, marks, heard, pending: Number(fields?.["pending"] ?? 0), ...(heard !== null ? { offer: fields!["offer"] } : {}) };
    } finally { if (!settled) owed.keep(moved); }
  };
});

/** A message as an act's answer names it: its type, and a rename's `from` and `to` (the navigator's own reading of the event). */
function messageOf(event: ActEvent): ActMessage {
  const params = event.paramObject ?? {};
  if (event.type === CALL_MESSAGE) return { type: event.type, word: typeof event.param === "string" ? event.param : "" };
  const from = typeof params["from"] === "string" ? params["from"] : event.tiddlerTitle;
  const to = typeof params["to"] === "string" ? params["to"] : undefined;
  return { type: event.type, ...(typeof from === "string" ? { from } : {}), ...(to !== undefined ? { to } : {}) };
}

// ── tiddler-rename ────────────────────────────────────────────────────────────────────────────────────

/**
 * A SYSTEM TITLE TAKES NO RENAME, for a seat and a hand alike. A rename leaves a forwarder at the title it moves from and
 * relinks every tag and list that names it; the engine reads a `$:/` title as a setting, as a tag that hooks each tagged record into
 * boot or render, or as code. A forwarder there would answer as the setting, and a relink onto a system tag would hang every
 * tagged record on it with no record of theirs passing the seat's wall. The put and the delete move such a record by hand.
 */
function refuseSystemTitleRename(named: string, title: string, to: string, recipe: string): void {
  if (!named.startsWith("$:/")) return;
  throw new VerbRefusal("rename-system-title", `rename-system-title: "${named}" names a system title, and a rename leaves a forwarder at the title it moves from and relinks every tag and list onto the new one: the engine would read the forwarder as the setting, or hang every tagged record on a system tag. Land the record under its new title with \`lares put ${calledIn(recipe, to)}\`, then clear the standing one with \`lares delete ${calledIn(recipe, title)}\`. Nothing moved.`);
}

/** The titles Relink's report marks impossible for a rename, or none when the offering stands absent from the wiki. */
function relinkImpossibles(wiki: EngineWiki, tw: unknown, from: string, to: string): string[] {
  const UTILS = "$:/plugins/flibbles/relink/js/utils.js";
  const twish = tw as { modules?: { titles?: Record<string, unknown>; execute(title: string): unknown } } | undefined;
  if (!twish?.modules?.titles?.[UTILS]) return [];
  const utils = twish.modules.execute(UTILS) as { getIndexer(wiki: unknown): { relinkLookup(from: string, to: string, options: Record<string, unknown>): Record<string, Record<string, { impossible?: boolean }>> } };
  const records = utils.getIndexer(wiki).relinkLookup(from, to, {});
  return Object.keys(records).filter((name) => Object.values(records[name]!).some((entry) => entry.impossible === true));
}

/**
 * THE RENAME DOOR over TiddlyWiki's own relink. The record moves to `to` with its fields; every reference the engine's
 * relinkers rewrite (the core's tags and list fields, and whatever relinker a plugin mounts) follows; the title it leaves stays as
 * a FORWARDER, a pointer tiddler whose `forward-to` names the new title and whose text transcludes it, so an old road keeps
 * answering. A meme root re-titles through the family law's rename (its slots follow; one forwarder stands at the root's first title).
 *
 * THE FENCES, in the order put and delete keep them: no padded title (the relink trims), withheld titles, the effect ledger and the collapse rule on BOTH
 * titles, then the system-title wall on both (`rename-system-title`), the Kahu predicate and the write cap, then the
 * rendered-record guard. The move lands in the working layer alone, and a layer reads from a record's STAMP
 * and never from a guess: a record resting in any other layer, or carrying no stamp (the engine's own, or a write the shore
 * still carries), refuses `rename-source-layer` (a copy-up would hand its content to a layer with other readers), and a
 * `lar:` title that stands in another layer too takes a hand alone (`hand-act-only`).
 *
 * THE DECISION READS THE WHOLE WIKI; THE ANSWER READS THE FACE'S VIEW. The family law runs twice: over the whole wiki, so a
 * member the face cannot see strands nothing, and over the reader's view, whose consequence alone rides the answer. A
 * record the face may not read reaches no answer by title (no act, leave, refusal, version or cure names it); `withheld`
 * counts them. A title the caller named that such a record holds refuses `rename-target-stands` with no bag and no cure.
 *
 * THE RELINK RUNS AS A DRY RUN FIRST. The engine's relinkers run with the wiki's writes captured, never applied: a referrer
 * that stays home, or a draft open in another layer, keeps its fields and counts `skipped`; each other record they would rewrite must rest in the working
 * layer, else the rename refuses `rename-referrers-unreachable` with a COUNT (`unreachable`, never titles), and nothing
 * moves. WITH THE RELINK OFFERING LOADED, a referrer it marks impossible (a link the new title cannot fit, as a list or tag field
 * cannot quote a title holding `]]`) refuses `rename-relink-impossible`, naming the titles the face reads and counting the rest.
 * THE RELINK FOLLOWS THE MOVE: a family member the relinkers rewrite (a slot tagged to its root, a record that lists
 * itself) lands once, under its new title, with its relinked fields.
 *
 * THE RENAME LANDS AS ONE CHANGE. The door works the whole move out first (`RenamePlan`: each record that lands, each title that
 * leaves) and writes none of it; a dry run answers that plan, and a live one enters the wiki in the same synchronous stretch, whole
 * (`wikiLandsWhole`). The shore writes it to the working layer as one change at the heads the plan read, so another vessel reads all of
 * the rename or none, and an edit that landed there meanwhile merges beside it. A title whose hand still waits on its save lets that
 * hand leave first.
 *
 * THE SAME ASK SENT AGAIN LANDS NOTHING TWICE: an old title that already forwards to the new one answers `renamed` with `already`. A rename
 * another face left carries its votum's id as the change's own message (`leaveMark`), so a replay meets that mark and answers the same.
 */
const RENAME_SETTLE_ROUNDS = 16;
/** One rename, worked out and not yet written: what lands and what leaves, and the words its answer says. */
interface RenamePlan {
  /** Every record that lands, under the title it lands at: the moved record or family, each relinked referrer, the forwarder. */
  readonly puts: ReadonlyArray<{ readonly title: string; readonly fields: Record<string, string> }>;
  /** The titles that leave: each slot's own, and over a page beneath the root's own too. */
  readonly leaves: readonly string[];
  readonly members: readonly string[];
  /** The members the relinkers rewrote, and each referrer outside the family they rewrote. */
  readonly relinkedMembers: readonly string[];
  readonly relinks: readonly string[];
  readonly root: boolean;
  readonly skipped: number;
  readonly answers: Record<string, unknown>;
}
/** A record moved between the plan and its landing: the round reads again. */
export const makeTiddlerRenameReactor = everyWiki("tiddler-rename", true, restsFirst((opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const anchor = anchorOf(opts, args, "tiddler-rename", true);
    const title = stringArg(args, "title");
    if (!title) throw new Error("tiddler-rename: name args.title (the record to move)");
    const to = stringArg(args, "to");
    if (!to) throw new Error("tiddler-rename: name args.to (the new title)");
    // THE ENGINE'S RELINK TRIMS BOTH TITLES: a padded title would pass each fence as one title and relink as another.
    for (const named of [title, to]) {
      if (named !== named.trim()) throw new VerbRefusal("fields-malformed", `fields-malformed: a rename's titles carry no leading or trailing space (the engine's relink trims both, so it would relink another title than the one named); got "${named}".`);
    }
    for (const named of [title, to]) {
      refuseWithheld(named, "tiddler-rename");
      refuseEffectLedgerWrite(named, "tiddler-rename");
      refuseSystemTitleRename(named, title, to, anchor.recipe);
    }
    await requireWrite(opts, anchor, ctx.cap, "tiddler rename", ctx.asker);
    if (to.includes("```")) throw new VerbRefusal("fields-malformed", "fields-malformed: a new title carries no triple backtick (the forwarder quotes it).");
    refuseMalformedStagePath(to);
    const { wiki, Tiddler } = anchor.engine;
    const { view, visible, mayRead, bagRead } = await viewFor(opts, anchor, ctx.cap);
    const { readable } = await layerReach(opts, anchor, ctx.cap, mayRead, ctx.asker);
    const act = actOf(ctx);
    /** A standing record this face reads. */
    const seen = (name: string): boolean => { const held = wiki.getTiddler(name); return held !== undefined && visible(name, held); };
    const store = opts.composite.storeForBag(anchor.bag);
    const target = (member: string): string => (member === title ? to : to + member.slice(title.length));
    // A RENAME THIS LAYER ALREADY CARRIES ANSWERS AS LANDED: the change one votum wrote names that votum (`leaveMark`).
    const mark = leaveMark(args);
    if (mark !== undefined && await store?.carriesMessage?.(mark)) return { recipe: anchor.recipe, title, to, decision: "renamed", forwarder: title, relinked: [], already: mark };
    const reaches = `\`lares wiki status title=${wikiTitle(anchor.recipe)}\` names the layers this face reaches`;

    for (let round = 0; ; round++) {
      const standing = wiki.tiddlerExists(title) ? wiki.getTiddler(title) : undefined;
      if (!standing) return { recipe: anchor.recipe, title, to, decision: "absent" };
      const { fields } = readRecord(standing), bag = await bagRead(title);
      const hash = hashOf(fields);
      const refusedAs = (refusal: string, why: string, more: Record<string, unknown> = {}): Record<string, unknown> =>
        ({ recipe: anchor.recipe, title, to, decision: "refused", refusal, why: `${refusal}: ${why}`, hash, ...more,
          // A DRY RENAME THE DOOR WOULD REFUSE answers the refusal and says it ran dry.
          ...(dryOf(args) !== null ? { dry: dryOf(args), note: "a dry run: the door walked its law to the refusal and landed nothing" } : {}) });
      if (round >= RENAME_SETTLE_ROUNDS) return { recipe: anchor.recipe, title, to, decision: "conflict", hash, unsettled: round };
      if (fields["forward-to"] === to && fields["text"] === forwarderText(to) && wiki.tiddlerExists(to) && seen(to)) {
        const stood = { recipe: anchor.recipe, title, to, decision: "renamed", forwarder: title, relinked: [], hash: hashOf(readRecord(wiki.getTiddler(to)!).fields), already: true };
        return dryOf(args) === null ? stood : dryAnswer(stood, dryOf(args)!, { base: null }, null);
      }
      if (to === title) return refusedAs("rename-same-title", `"${title}" already stands at that title; name a different new title.`);

      // THE LAYERS: the record, and every member of its family, move out of the working layer alone, and only a stamp names a layer.
      if (bag === null) {
        return refusedAs("rename-source-layer", `"${title}" carries no layer's stamp (the engine's own record, or a write the shore still carries to its layer), so this door reads no layer it rests in and moves nothing on a guess. \`lares get ${calledIn(anchor.recipe, title)}\` names its bag once it lands; rename it then. Nothing moved.`);
      }
      if (bag !== anchor.bag) {
        return refusedAs("rename-source-layer", `"${title}" rests in ${bag}, not in the working layer ${anchor.bag}; a rename would copy its content into a layer with other readers. A hand that writes ${bag} renames it there. Nothing moved.`);
      }
      // OVER A PAGE THAT STANDS BENEATH, a rename takes one copy (recipe-layer-model#/delete-reveals-or-shadows): this layer's copy goes to the new
      // title with its sections, and `title` shows the page beneath. No forwarder covers that page, and every link to it still reads.
      const beneath = await standsBeneath(opts, anchor.bag, title, ctx);
      const lets = beneath === null ? null : consequence(familyViewAt(anchor, view, await layerFactsFor(opts, anchor, ctx.cap, view, mayRead, title, ctx.asker)), { kind: "delete", title, mode: "reveal" })
        .acts.flatMap((entry) => entry.act === "retract" && entry.bag === anchor.bag ? [entry.title] : []);
      // A `lar:` title another layer holds too takes a hand alone where the rename would cover that page: with the new page, or with the forwarder.
      for (const named of [title, to]) {
        if (!named.startsWith("lar:///") || (named === title && beneath !== null)) continue;
        for (const other of readable) {
          if (other === anchor.bag) continue;
          const held = await opts.composite.storeForBag(other)?.get(named);
          // The booked asker reads as the hand gate's verdict (`askerRefusal`), never a bare compare.
          const code = held && !held.meta?.deleted ? askerRefusal(ctx.asker) : null;
          if (code !== null) {
            throw new VerbRefusal(code, `${code}: "${named}" also stands in ${other}, a layer a rename would shadow, so a person alone renames it; a seat proposes. Ask the operator to run \`lares rename ${calledIn(anchor.recipe, title)} to="${to}"\` on their own terminal.`);
          }
        }
      }
      const rendered = renderedWriteFault(title, fields, null, "tiddler rename");
      if (rendered !== null) return refusedAs(RENDERED_DERIVES_REASON, rendered.slice(RENDERED_DERIVES_REASON.length + 2) + " Nothing moved.");
      /** THE PLAN, read in one synchronous stretch: the whole move, or the refusal that stops it, or null where the record moved past this round's read. */
      const plan = (): RenamePlan | { readonly refusal: Record<string, unknown> } | null => {
        const refused = (...said: Parameters<typeof refusedAs>): { readonly refusal: Record<string, unknown> } => ({ refusal: refusedAs(...said) });
        const now = wiki.getTiddler(title);
        if ((now ? hashOf(readRecord(now).fields) : null) !== hash) return null;
        // THE FAMILY LAW reads what a rename moves over the whole wiki (a member the face cannot see would strand): a slot
        // refuses, a root takes its slots, every member rests in the working layer. The answer carries the reading over the
        // face's own view, and a count of what the whole reading named beyond it.
        const read: Consequence = consequence(wikiFamilyView(wiki as never), { kind: "rename", title, to });
        const shown: Consequence = consequence(wikiFamilyView(view as never), { kind: "rename", title, to });
        const named = new Set<string>([...read.acts.map((entry) => entry.title), ...read.leaves.map((entry) => entry.title), ...read.orphans, ...read.refusals.map((entry) => entry.title)]);
        const withheld = [...named].filter((name) => wiki.getTiddler(name) !== undefined && !seen(name)).length;
        const answers = { consequence: shown, ...(withheld > 0 ? { withheld } : {}) };
        if (read.refusals.length > 0) {
          const first = read.refusals[0]!;
          let why = `a member of this family refuses the rename (${first.code}); nothing moved.`;
          if (first.code === "slot-without-root") {
            why = read.family !== null && seen(read.family)
              ? `"${title}" stands as a slot of ${read.family}; rename the root (\`lares rename ${calledIn(anchor.recipe, read.family)} to=<new>\`) and its slots follow. Nothing moved.`
              : `"${title}" stands as a slot, and no root this face reads stands over it; a family moves from its root, by a hand that reads it. \`lares get ${calledIn(anchor.recipe, title)}\` reads where this face sees it stand. Nothing moved.`;
          } else if (first.code === "rename-target-stands") {
            const taken = read.refusals.filter((entry) => entry.code === "rename-target-stands").map((entry) => entry.title);
            const open = taken.find(seen);
            const closed = taken.filter((name) => !seen(name)).length;
            why = open !== undefined
              ? `"${open}" already stands; run \`lares delete ${calledIn(anchor.recipe, open)}\` to clear it (or name another title), then rename again. Nothing moved.`
              : `${closed} title${closed === 1 ? "" : "s"} this rename would take already stand${closed === 1 ? "s" : ""}, held by records this face may not read; name another title (${reaches}). Nothing moved.`;
          }
          return refused(first.code, why, answers);
        }
        if (read.position !== "plain" && read.position !== "root") return refused("tiddler-rename-in-a-family", `"${title}" stands as a meme ${read.position}; nothing moved.`, answers);
        const members = read.acts.filter((entry) => entry.act === "retitle").map((entry) => entry.title);
        for (const member of members) {
          const record = wiki.getTiddler(member);
          // A section the page beneath holds stays there, and the new page takes a copy.
          if (record && lets !== null && restsIn(wiki as object, member) !== null && seen(member)) continue;
          if (!record || restsIn(wiki as object, member) !== anchor.bag) {
            return refused("rename-source-layer", `a member of "${title}"'s family rests outside the working layer ${anchor.bag} (or carries no layer's stamp), so the family would split across layers. A hand that writes that layer renames it there (${reaches}). Nothing moved.`, answers);
          }
        }

        // DRY RUN: the engine's relinkers run with every write captured, so each record they would rewrite is known before
        // anything moves. The wiki takes its own `addTiddler` back exactly as it held it.
        // EVERY TITLE THAT MOVES CARRIES ITS OWN REFERENCES: the root's pass, then one for each section something names. A pass reads
        // what the passes before it wrote, so a record naming the root and a section keeps both changes.
        const moving = [title, ...members.filter((member) => member !== title && namedByAny(wiki, member))];
        const captured = relinkCaught<EngineTiddler>(wiki, moving.map((member) => [member, target(member)] as const));
        // A REFERRER THAT STAYS HOME takes no write here (the door writes none of its plane): it keeps its fields and counts. So does a draft
        // open in another layer: the person typing in it hears where the page went and follows by a press (`templates/draft/page-moved`).
        const waits = (name: string): boolean => wiki.getTiddler(name)?.fields["draft.of"] !== undefined && restsIn(wiki as object, name) !== anchor.bag;
        let skipped = 0;
        const ownFamily = new Set(members);
        const reads = (name: string): boolean => lets !== null && !ownFamily.has(name) && restsIn(wiki as object, name) !== anchor.bag;
        for (const name of [...captured.keys()]) if (staysHome(name) || waits(name) || reads(name)) { captured.delete(name); skipped++; }
        const links = lets === null ? hermOnly(anchor, args["hermLinks"]) : [];
        const unreachable = [...captured.keys()].filter((name) => {
          const held = wiki.getTiddler(name);
          return !held || (restsIn(wiki as object, name) !== anchor.bag && !(lets !== null && ownFamily.has(name)));
        }).length + links.length;
        if (unreachable > 0) {
          return refused("rename-referrers-unreachable", `${unreachable} record${unreachable === 1 ? "" : "s"} naming "${title}" rest outside the working layer ${anchor.bag} (or carry no layer's stamp), which this face may not rewrite, so the rename would leave stale references. A hand that writes those layers renames it, or those records move to the working layer first (${reaches}).${links.length > 0 ? ` In the herm: ${saidAtHerm(links).join(" · ")}${links.length > MENTIONS_SAID ? " · …" : ""}.` : ""} Nothing moved.`, { unreachable });
        }
        // RELINK'S IMPOSSIBLES: a reference the relinkers cannot rewrite (a new title that fits no delimiter the link stands in, a `lar:///`
        // title renamed to a non-URI) is marked impossible and left stale, silently. The door asks Relink's report and refuses by name.
        const impossible = [...new Set(moving.flatMap((member) => relinkImpossibles(wiki, opts.tw5.$tw, member, target(member))))].filter((name) => !staysHome(name) && !waits(name) && wiki.getTiddler(name)?.fields["plugin-type"] === undefined);
        // A PLUGIN IS NEVER REWRITTEN: Relink marks any plugin quoting the title impossible, and no hand edits a plugin in place (it moves
        // through a rebuild or an offering), so the cure would name nothing runnable. The plugin keeps its quote, as under the core's own relink.
        if (impossible.length > 0) {
          const open = impossible.filter(seen);
          const closed = impossible.length - open.length;
          const one = impossible.length === 1;
          const who = open.length > 0 ? `: ${open.map((name) => `"${name}"`).join(", ")}${closed > 0 ? ` and ${closed} more held by records this face may not read` : ""}` : ` (${closed} held by records this face may not read)`;
          return refused("rename-relink-impossible", `${impossible.length} reference${one ? "" : "s"} to "${title}" cannot follow it to "${to}" (the new title fits no link ${one ? "that record holds" : "those records hold"} it in), so the rename would leave ${one ? "it" : "them"} stale${who}. Rename to a title that fits the link, or edit ${open.length > 0 ? "the referrer" : "those referrers"} by hand first${open.length > 0 ? ` (\`lares get ${calledIn(anchor.recipe, open[0]!)}\` reads ${open.length === 1 ? "it" : "the first"})` : ""}. Nothing moved.`, { impossible: impossible.length });
        }
        if (lets === null && typeof args["hermLinks"] === "string") return refused(HERM_UNANSWERED, `${hermUnansweredWords(title, args["hermLinks"])}. Nothing moved.`);
        const family = ownFamily;
        const landing = (record: Record<string, unknown>): Record<string, string> => readRecord(new Tiddler(record)).fields;
        const standsAs = (name: string): Record<string, string> => readRecord(captured.get(name) ?? wiki.getTiddler(name)!).fields;
        const relinks = [...captured.keys()].filter((name) => !family.has(name));
        // THE PAGE THAT MOVED AND EACH PAGE WHOSE LINKS FOLLOWED TAKE THE DATE, as TW5's own `renameTiddler` stamps them; a section carried along keeps its own.
        const moment = stringifyDate(new Date());
        const leftAs = leaverAt(opts, anchor.bag, anchor.recipe, args);
        return {
          puts: [
            ...members.map((member) => ({ title: target(member), fields: landing({ ...retitled(standsAs(member), target(member)), ...(member === title ? { modified: moment } : {}) }) })),
            ...relinks.map((name) => ({ title: name, fields: landing({ ...standsAs(name), modified: moment }) })),
            // WHO LEFT IT: a rename another face left keeps its sender's id on the forwarder, where that layer may name them.
            ...lets !== null ? [] : [{ title, fields: landing({ ...forwarderAt(title, to), created: moment, modified: moment, ...(leftAs === null ? {} : { modifier: leftAs }) }) }],
          ],
          leaves: lets === null ? members.filter((member) => member !== title) : [...new Set([title, ...lets])],
          members, relinkedMembers: members.filter((member) => captured.has(member)), relinks, root: read.position === "root", skipped, answers,
        };
      };
      const planned = plan();
      if (planned === null) continue;
      if ("refusal" in planned) return planned.refusal;
      const { members, relinks, puts, leaves, answers } = planned;
      const fieldsAt = new Map(puts.map((put) => [put.title, put.fields]));
      const standingAt = (name: string): Record<string, string> | null => { const held = wiki.getTiddler(name); return held ? readRecord(held).fields : null; };
      const moves = Object.fromEntries(members.map((member) => [member, target(member)]));
      const renamed = {
        recipe: anchor.recipe, title, to, decision: "renamed", ...(beneath === null ? { forwarder: title } : { shows: beneath.bag }), relinked: [...planned.relinkedMembers.map(target), ...relinks],
        hash: hashOf(fieldsAt.get(to)!), ...(planned.skipped > 0 ? { skipped: planned.skipped } : {}), ...mentionsWith([], hermOnly(anchor, args["hermNames"])),
        // THE ADDRESS PICKS THE WIKI: the new title lands here whatever the herm holds by it.
        ...(args["hermHolds"] === to ? { note: hermHoldsWords(to) } : {}),
      };
      // A DRY RENAME (landing 7) stops here, every fence passed: it answers the plan, landing none of it.
      const dry = dryOf(args);
      if (dry !== null) {
        const entries: Array<DryChange | null> = [...(beneath === null ? [changeOf(title, fields, fieldsAt.get(title)!)] : []),
          ...(planned.root ? members.map((member): DryChange => ({ title: member, act: "move", to: target(member), fields: {} })) : [changeOf(to, null, fieldsAt.get(to)!)]),
          ...relinks.map((name) => changeOf(name, standingAt(name), fieldsAt.get(name)!))];
        // THE PREVIEW NAMES WHAT THE MOVE WOULD LEAVE BEHIND: a record outside the family that the relinkers left untouched yet
        // quotes the moved title in its text (wikitext or prose, where no relink plugin mounts) keeps a stale quote. The titles this
        // face reads ride by name; the rest ride as a count.
        const stale: string[] = [];
        wiki.each((record, name) => {
          if (moves[name] !== undefined || fieldsAt.has(name)) return;
          const text = readRecord(record).fields["text"];
          if (typeof text === "string" && text.includes(title)) stale.push(name);
        });
        // EVERY LIST NAMES ONLY TITLES THIS FACE READS and counts the rest under `withheld` (the door's own withheld law).
        const named = (titles: readonly string[]): { count: number; titles: string[]; withheld?: number } => {
          const open = titles.filter(seen).sort();
          return { count: titles.length, titles: open, ...(titles.length > open.length ? { withheld: titles.length - open.length } : {}) };
        };
        const heldMoves = members.filter(seen);
        const preview = {
          moves: { count: members.length, titles: Object.fromEntries(heldMoves.map((member) => [member, target(member)])), ...(members.length > heldMoves.length ? { withheld: members.length - heldMoves.length } : {}) },
          relinks: named(relinks),
          stays: named(stale),
          ...(beneath === null ? { forwarder: title } : { shows: beneath.bag }),
        };
        return dryAnswer({ ...renamed, preview, ...(planned.root ? { moves } : {}), ...answers },
          dry, { base: null }, dry === "diff" ? changesOf(entries) : null);
      }
      // THE ONE CHANGE. A title whose hand still waits on its save lets that hand leave first, so no older save lands over the move.
      const touched = [...puts.map((put) => put.title), ...leaves];
      const waiting = touched.filter((name) => wikiHoldsHand(opts.tw5, name));
      if (waiting.length > 0) { await wikiHandsLeave(opts.tw5, waiting); continue; }
      await wikiLandsWhole(opts.tw5, { act, ...wornOrigin(ctx.worn), bag: anchor.bag, puts: puts.map((put) => ({ ...put.fields, title: put.title })), leaves, ...(lets === null ? {} : { retracts: leaves }), base: store?.headsNow?.() ?? undefined, message: mark });
      // THE NEXT READ SEES IT: the answer leaves once the shore landed the change in the wiki.
      await wikiLandsWaves(opts.tw5);
      return { ...renamed, ...(planned.root ? { moved: Object.fromEntries(members.map((member) => [target(member), hashOf(fieldsAt.get(target(member))!)])) } : {}), ...answers };
    }
  };
}));

// ── tiddler-delete ────────────────────────────────────────────────────────────────────────────────────

/** True where a title stands as a section a text calls: the delete that cuts. A part leaves with the title it hangs on. */
const cutsAsSlot = (reading: { readonly position: string; readonly title: string }): boolean => reading.position === "slot" && partOwnerOf(reading.title) === null;

/**
 * A SLOT LEAVES BY THE EXPLICIT CUT. A delete that names `<root>#/<slot>` lands as the put on the slot's parent with `cut`
 * naming that slot: the parent's text sheds the slot's call, the three-way gate re-splits and reseals the family in the
 * root's turn, and the slot (with the slots and carriage beneath it) leaves by name. The answer names what the cut
 * tombstoned, the parent whose text moved, and the carrier hash the family reads now. `base` guards the slot's own record
 * (`sha256-…`) or the family's carrier (`sha256:…`). A cut names no layer, so a `mode` refuses `delete-mode-unread`.
 */
async function cutSlot(
  opts: TiddlerVerbOptions, seat: PutSeat, from: Record<string, unknown>, title: string, parent: string, hash: string, base: string | null,
  mode: string | null, ctx: VerbContext, read?: Consequence, left: { readonly leftId?: unknown; readonly once?: unknown } = {},
): Promise<Record<string, unknown>> {
  if (mode !== null) {
    throw new VerbRefusal("delete-mode-unread", `delete-mode-unread: "${title}" stands as a slot, which leaves by a cut of its parent's text, and a cut names no layer for \`mode: "${mode}"\` to choose; drop the mode (\`lares delete ${seat.calls(title)} because=<reason>\`). Nothing moved.`);
  }
  const slot = title.slice(rootAddressOf(title).length);
  const carrierBase = base !== null && base.startsWith("sha256:") ? base : null;
  const answer = (decision: string, more: Record<string, unknown>): Record<string, unknown> =>
    ({ ...from, title, decision, mode: "cut", tombstoned: [], retracted: [], hash, parent, ...more, ...(read ? { consequence: read } : {}) });
  // THE CUT READS THE LIVE TEXT: a carrier hash the family moved past covers the newer edit (the slot's words stay in history) and refuses nothing.
  const stale = carrierBase !== null && (await readMeme(parent, seat.sink))?.canonicalHash !== carrierBase;
  const stood = seat.sink.headsNow?.();
  const put = await putThrough(opts, seat, parent, { cut: [slot], ...left }, ctx);
  const family = { canonicalHash: put["canonicalHash"] ?? null, landed: put["landed"] ?? [], kept: put["kept"] ?? [] };
  return answer("removed", { tombstoned: put["tombstoned"] ?? [], ...family, ...coveredAnswer(title, stale ? { by: "another hand", draft: null } : null, stood, seat.calls) });
}

/** A slot's cut, dry or landing: a dry cut runs the put on the parent over a dry seat and answers what it would land. */
async function cutOrDry(
  opts: TiddlerVerbOptions, seat: PutSeat, from: Record<string, unknown>, title: string, parent: string, hash: string, base: string | null,
  mode: string | null, ctx: VerbContext, dry: DryDepth | null, read?: Consequence, left?: { readonly leftId?: unknown; readonly once?: unknown },
): Promise<Record<string, unknown>> {
  if (dry === null) return cutSlot(opts, seat, from, title, parent, hash, base, mode, ctx, read, left);
  const carrier = await readMeme(rootAddressOf(title), seat.sink);
  const shadow = drySeatOf(seat);
  const answer = await cutSlot(opts, shadow, from, title, parent, hash, base, mode, ctx, read);
  return dryAnswer(answer, dry, { base: headsBase(seat.sink.headsNow?.()), ...(carrier ? { carrierBase: carrier.canonicalHash } : {}) }, dry === "diff" ? await dryDiffOf(shadow, seat) : null);
}

/** How many titles that still name a deleted one its answer spells. */
const MENTIONS_SAID = 5;
/** Where a compaction's carry rests: a later stream reads it, so it keeps its own kind, and a mentions line still says it after the living. */
const HOOILI_STAGE = stageTitleOf(`${COMPACTION_WORD}/`);

/**
 * The titles of `named` that read as the past, for the order a mentions line says them alone (it keeps nothing and frees nothing): the
 * memory stage's kind `log` (streams, oracle casts) by the profile this wiki binds or the one the house ships (`memory-kinds`), a
 * record's own `memory-kind` winning in either, and every compaction carry.
 */
function pastAmong(view: EngineWiki, named: readonly string[]): ReadonlySet<string> {
  const fieldsOf = (title: string): Record<string, unknown> | undefined => view.getTiddler(title)?.fields;
  const kinds = ["", FACE_PROFILE].map((profile) => stageRead(fieldsOf, profile)).map(({ schema, profile }) => ({ schema, index: kindIndex(profile, (filter) => view.filterTiddlers(filter)) }));
  return new Set(named.filter((title) => title.startsWith(HOOILI_STAGE) || kinds.some(({ schema, index }) => kindOf(title, fieldsOf(title), schema, index).kind === "log")));
}

/** WHO STILL NAMES A TITLE THAT LEAVES, over the reader's own view (the house's `lares.mentions`), the records that still live first; it holds no delete back. */
function stillNamed(view: EngineWiki, title: string, herm: readonly string[]): { mentions: Mentions } | null {
  // `:map` answers one blank title where its run finds nothing.
  const named = view.filterTiddlers(`[all[]] ${NAMED_BY}`, undefined, view.makeTiddlerIterator([title]));
  const past = named.length > 1 ? pastAmong(view, named) : new Set<string>();
  const said = [...named.filter((name) => !past.has(name)), ...named.filter((name) => past.has(name))];
  return mentionsWith(said, herm);
}

/** The first of the herm's pages an answer spells, each at its herm address. */
const saidAtHerm = (herm: readonly string[]): string[] => herm.slice(0, MENTIONS_SAID).map(hermTitle);

/** Who still names a title: this wiki's pages, then the herm's; null where nobody does. */
const mentionsWith = (named: readonly string[], herm: readonly string[]): { mentions: Mentions } | null =>
  named.length + herm.length === 0 ? null : { mentions: mentionsOf(named.length + herm.length, named.slice(0, MENTIONS_SAID), saidAtHerm(herm)) };

/**
 * WHAT A DELETE NEVER READ: the meme/tiddler that took a newer edit, whose edit, and `at`, the heads where those words last stood. Where the
 * page leaves plainly they rest as the draft `over` names, which the page's own wiki stands as it hears the delete; beneath a kāpae they
 * stay under the mark. The answer names the read that brings them back either way.
 */
function coveredAnswer(title: string, over: Pick<EditedSince, "by" | "draft"> | null, heads: readonly string[] | null | undefined, calls: (title: string) => string): { covered: CoveredWords } | null {
  if (over === null) return null;
  const at = headsBase(heads), { by, draft } = over;
  const words = draft === null ? `set aside over ${by}'s newer edit; those words stay in history${at === null ? "" : `: lares get ${calls(title)} at=${at}`}`
    : `deleted over ${by}'s newer edit, which this delete had not read; those words rest whole as a draft: lares get ${calls(draft)}`;
  return { covered: { named: [{ title, by }], ...(at !== null ? { at } : {}), words, ...(draft === null ? {} : { draft: calls(draft), draftTitle: draft }) } };
}
/**
 * A SAVE THAT NAMES NO COPY IT STARTED FROM proves no reading: it lands, and its answer names the lines that stood there and left, whose they
 * read, and `at`, the heads that still hold them. No draft rises, since a hand that rewrites its own page saves this way too.
 */
function unreadAnswer(title: string, by: string, was: string, now: string, at: string | null, calls: (title: string) => string): { covered: CoveredWords } | null {
  // Each line that stays answers for one line that stood, so a line said twice and kept once counts as one that left.
  const stays = now.split("\n"), gone = was.split("\n").filter((line) => {
    if (line.trim() === "") return false;
    const at = stays.indexOf(line);
    if (at !== -1) stays.splice(at, 1);
    return at === -1;
  }).length;
  if (gone === 0) return null;
  const words = `covers ${gone} line${gone === 1 ? "" : "s"} that stood here, and this save named no copy it started from${at === null ? "" : `; the page as it stood: lares get ${calls(title)} at=${at}`}`;
  return { covered: { named: [{ title, by }], ...(at === null ? {} : { at }), words, stepped: true } };
}
/** A page made anew since a delete's reading stays: the page its hand read has left already. */
const madeAnew = (title: string, by: string): Record<string, unknown> => ({ title, decision: "absent", tombstoned: [], retracted: [], note: `the page this delete read has left, and ${by} made another of that name since, so it stays; read it, then delete with the base that read gives` });

/**
 * A BAG'S DELETE, IN THAT ONE BAG. The reach and the write gate are the bag put's own (`bagSeat`). A plain record leaves its
 * bag; a meme root answers `refused` (`tiddler-delete-in-a-family`) unless the call names the family act (`family: true`),
 * which removes the root and its slots through the store as ONE change (`removeMeme`); a slot leaves by the explicit cut
 * (`cutSlot`). A sink that knows its layers raises a kāpae only where a lower layer would surface and retracts plainly
 * elsewhere; any other bag's store takes a tombstone. Out of a wiki's own layer, no reason named, the copy leaves plainly and one beneath shows again. `base` reads the record's hash, or on a family the carrier's
 * canonical hash. Words a delete at older heads never read come back as a draft; a stale carrier hash raises the kāpae over the newer edit. The answer names either (`covered`). A bag holds one layer, so a `mode` refuses `delete-mode-unread`.
 */
async function bagDelete(opts: TiddlerVerbOptions, container: ReturnType<typeof readContainer>, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const title = stringArg(args, "title");
  if (!title) throw new Error("tiddler-delete: args.title is required");
  refuseWithheld(title, "tiddler-delete");
  if (staysHome(title)) throw new VerbRefusal("tiddler-withheld", `tiddler-withheld: "${title}" stays in the live engine; delete it with no bag, and the daemon wiki takes it.`);
  refuseEffectLedgerWrite(title, "tiddler-delete");
  const mode = optionalStringArg(args, "mode");
  const because = bagPutReason(args, container, "delete");
  const held = await bagSeat(opts, container, "tiddler delete", ctx, because);
  // A PLAIN DELETE TAKES YOUR COPY (operator ruling 2026-12-25): out of a wiki's own layer the copy leaves plainly, and one beneath shows again.
  const seat: PutSeat = because === null ? { ...held, sink: { ...held.sink, beneath: async () => false } } : held;
  const from = { ...seat.landing, ...seat.answered };
  const mark = leaveMark(args);
  if (mark !== undefined && await seat.sink.carriesMessage?.(mark)) return { ...from, title, decision: "absent", tombstoned: [], retracted: [], already: mark };
  const before = await seat.read(title);
  if (!before) return { ...from, title, decision: "absent", tombstoned: [], retracted: [] };
  const hash = hashOf(before);
  const reading = await familyReadingIn(title, seat.sink);
  const refused = (refusal: string, why: string): Record<string, unknown> =>
    ({ ...from, title, decision: "refused", mode: "plain", refusal, why: `${refusal}: ${why}`, tombstoned: [], retracted: [], hash });
  const rendered = renderedWriteFault(title, before, null, "tiddler delete");
  if (rendered !== null) return refused(RENDERED_DERIVES_REASON, rendered.slice(RENDERED_DERIVES_REASON.length + 2) + " Nothing moved.");
  const base = readBase(optionalStringArg(afterSaid(seat.sink, args), "base"), "tiddler-delete", false);
  const dry = dryOf(args);
  if (cutsAsSlot(reading)) return cutOrDry(opts, seat, from, title, reading.parent!, hash, base, mode, ctx, dry, undefined, { leftId: args["leftId"], once: args["once"] });
  if (mode !== null) {
    throw new VerbRefusal("delete-mode-unread", `delete-mode-unread: a mode chooses between the layers of a wiki's stack (\`kapae\`, \`reveal\`), and a bag holds one layer; drop the mode (\`lares delete ${seat.calls(title)} because=<reason>\`), or name the wiki in the address (\`lar://<wiki>/<path>\`). Nothing moved.`);
  }
  if (reading.position !== "plain" && !flagOn(args["family"])) {
    return refused("tiddler-delete-in-a-family", `"${title}" stands as a meme ${reading.position} of ${reading.root}, and this delete would move the family's records. Name the family act (\`family: true\`; \`lares delete ${seat.calls(reading.root ?? title)} because=<reason> family=true\`) to remove the root and its slots as one change. Nothing moved.`);
  }
  const carrierBase = base !== null && base.startsWith("sha256:") ? base : null;
  if (reading.position === "root") {
    // A DRY FAMILY REMOVAL runs the removal over a dry seat: the consequence and the split it reads, landing nothing.
    const shadow = dry !== null ? drySeatOf(seat) : null;
    // A carrier hash the family moved past covers the newer edit instead of refusing: every member leaves as a kāpae, its words in history.
    const stale = carrierBase !== null && (await readMeme(title, seat.sink))?.canonicalHash !== carrierBase;
    const stood = seat.sink.headsNow?.();
    const receipt = await removeMeme({ uri: title, covers: stale, ...(mark !== undefined ? { message: mark } : {}) }, shadow?.sink ?? seat.sink);
    const answer = {
      ...from, title, decision: receipt.decision, mode: "plain", tombstoned: receipt.tombstoned, retracted: receipt.retracted ?? [], hash, ...coveredAnswer(title, stale && receipt.decision === "removed" ? { by: "another hand", draft: null } : null, stood, seat.calls),
      ...(receipt.canonicalHash !== undefined ? { canonicalHash: receipt.canonicalHash } : {}), ...(receipt.consequence ? { consequence: receipt.consequence } : {}),
    };
    if (dry === null || shadow === null) return answer;
    const needs = { base: headsBase(seat.sink.headsNow?.()), ...(receipt.canonicalHash !== undefined ? { carrierBase: receipt.canonicalHash } : {}) };
    return dryAnswer(answer, dry, needs, dry === "diff" ? await dryDiffOf(shadow, seat) : null);
  }
  // A DELETE LANDS AT THE HEADS IT READ: the newer words of one that moved since come back as a draft, and nothing refuses.
  // A base that names no heads this layer holds reads as no base.
  const given = base !== null && carrierBase === null ? headsOfBase(base) : null;
  const leftAt = given !== null && seat.sink.holdsHeads?.(given) === true && !sameHeads(given, seat.sink.headsNow?.()) ? given : undefined;
  const sink = seat.sink;
  // A KEY LEAVING TAKES A NEWER EDIT WITH IT, and the store raises those words as a draft: the answer names whose they read and the draft.
  // Where a reason named hides a page beneath, the kāpae rises and the words stay under it.
  const over = leftAt ? sink.editedSince?.(title, leftAt) ?? null : null;
  if (over?.anew) return { ...from, ...madeAnew(title, over.by) };
  const leaving = await leavingOf(sink, [title], false);
  const answer = { ...from, title, decision: "removed", mode: "plain", ...leaving, hash, ...coveredAnswer(title, over && leaving.tombstoned.length > 0 ? { ...over, draft: null } : over, sink.headsNow?.(), seat.calls) };
  if (dry !== null) return dryAnswer(answer, dry, { base: headsBase(sink.headsNow?.()) }, dry === "diff" ? changesOf([changeOf(title, before, null)]) : null);
  await leaveBy(sink, leaving, { ...(mark !== undefined ? { message: mark } : {}), ...(leftAt !== undefined ? { base: leftAt } : {}) });
  return answer;
}

/** The layers of a wiki that take writes, the topmost first: a delete reads the hand's earlier saves, and its own first sending, in whichever took them. */
const writtenLayers = ({ composite }: Pick<TiddlerVerbOptions, "composite">): Array<{ readonly bag: string; readonly store: LarTiddlerStore }> =>
  [...composite.layerIds].reverse().filter((bag) => composite.hasWritableBag(bag)).flatMap((bag) => { const store = composite.storeForBag(bag); return store ? [{ bag, store }] : []; });

export const makeTiddlerDeleteReactor = everyWiki("tiddler-delete", true, restsFirst((opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    // A BAG PICKS ONE LAYER OF THE WIKI'S STACK: the delete lands in that layer through its own store.
    const container = readContainer(args, "tiddler-delete");
    if (container.bag !== null) return bagDelete(opts, container, args, ctx);
    const title = stringArg(args, "title");
    if (!title) throw new Error("tiddler-delete: args.title is required");
    refuseWithheld(title, "tiddler-delete");
    refuseEffectLedgerWrite(title, "tiddler-delete");
    const anchor = anchorOf(opts, args, "tiddler-delete", true);
    await requireWrite(opts, anchor, ctx.cap, "tiddler delete", ctx.asker);
    const written = writtenLayers(opts);
    const stoodOn = afterSaid({ headsSaying: (said) => { for (const { store } of written) { const heads = store.headsSaying?.(said) ?? null; if (heads !== null) return heads; } return null; } }, args);
    const named = optionalStringArg(args, "mode");
    if (named !== null && named !== "kapae" && named !== "reveal") {
      throw new VerbRefusal("delete-mode-unknown", `delete-mode-unknown: args.mode reads "kapae" (a tombstone that keeps a lower layer's record of the title hidden) or "reveal" (the topmost record retracts and the one beneath surfaces); got "${named}". Name none for a plain delete.`);
    }
    // A DELETE THIS LAYER ALREADY CARRIES MOVES NOTHING: another face's delete names its votum in the change (`leaveMark`), so a replay spares what stands there since.
    const mark = leaveMark(args);
    if (mark !== undefined) for (const { store } of written) if (await store.carriesMessage?.(mark)) return { recipe: anchor.recipe, title, decision: "absent", tombstoned: [], retracted: [], already: mark };
    const wiki = anchor.engine.wiki;
    const standing = wiki.tiddlerExists(title) ? wiki.getTiddler(title) : undefined;
    if (!standing) return await retractBareKapae(opts, anchor, args, ctx, title, named);
    const { view, mayRead, bagRead } = await viewFor(opts, anchor, ctx.cap);
    const { fields } = readRecord(standing), bag = await bagRead(title);
    const hash = hashOf(fields);

    // A PLAIN DELETE where no mode is named: the record leaves its own layer and nothing stays set aside. It reads as
    // a reveal, so the reveal's consequence answers it, and a copy beneath shows again (`shows` names its bag); where a
    // member rests in a layer this face cannot retract from, the delete refuses `delete-mode-needed` below.
    const mode: DeleteMode = named === "kapae" ? "kapae" : "reveal";
    const modeName = named ?? "plain";

    // THE FAMILY LAW DECIDES WHAT A DELETE MOVES: the consequence gets read first, over the reader's view and the
    // layers the composition holds, and a refusal lands nothing. The read stays meme-aware (never `bare`): this door
    // strands no slot.
    const layers = await layerFactsFor(opts, anchor, ctx.cap, view, mayRead, title, ctx.asker);
    const read: Consequence = consequence(familyViewAt(anchor, view, layers), { kind: "delete", title, mode });
    const refused = (refusal: string, why: string, more: Record<string, unknown> = {}): Record<string, unknown> =>
      ({ recipe: anchor.recipe, title, decision: "refused", mode: modeName, refusal, why: `${refusal}: ${why}`, tombstoned: [], retracted: [], hash, consequence: read, ...more });
    const tombstones = tombstonesOf(read);
    const retracts = retractsOf(read);
    const moves = tombstones.length + retracts.length;
    // A SLOT LEAVES BY THE EXPLICIT CUT (`cutSlot`): the put on its parent, with the slot named. A slot whose parent this
    // face reads none of stands orphaned, and a record that carries no slot name of its own (a carriage part, a fragment a
    // hand laid) takes no cut: each leaves as the consequence below reads it.
    const standsAs = familyOf(familyViewAt(anchor, view, layers), title);
    // A SLOT STANDS AS ITS OWN TIDDLER (lar:///ha.ka.ba/kina/one-section-edit-has-no-way-back): where another layer's copy stands beneath, a plain
    // delete takes this layer's copy and that one shows. The parent keeps every word, so nothing gets cut and no call dangles.
    const live = layers.of.get(title)?.filter((layer) => layer.state === "live") ?? [];
    // A PLAIN DELETE TAKES THE COPY ITS HAND READ. Heads name one layer's document, so the layer where this title stood at them held that copy.
    // Above the page that shows now, the copy has left already, and the page beneath stays, for nobody asked for it. Beneath the page that shows,
    // the copy leaves from its own layer, and the words on top, which this hand never read, stay. Hiding (`way=kapae`) asks for the page itself.
    const base = readBase(optionalStringArg(stoodOn, "base"), "tiddler-delete", false);
    const givenHeads = base !== null ? headsOfBase(base) : null;
    const rests = live[0]?.bag ?? anchor.bag, lane = opts.composite.storeForBag(rests);
    if (named !== "kapae" && givenHeads !== null && lane?.holdsHeads?.(givenHeads) !== true) {
      const stood = written.find(({ store }) => { const then = store.holdsHeads?.(givenHeads) === true ? store.getAt?.(title, givenHeads) : null; return then && then.meta?.deleted !== true; })?.bag;
      if (stood !== undefined && opts.composite.layerIndexOf(stood) > opts.composite.layerIndexOf(rests)) {
        return { recipe: anchor.recipe, title, decision: "absent", tombstoned: [], retracted: [], left: stood, shows: rests };
      }
      if (named === null && stood !== undefined && stood !== rests && opts.composite.layerIndexOf(stood) >= opts.composite.layerIndexOf(anchor.bag)) {
        return { ...await bagDelete(opts, { ...container, bag: stood }, args, ctx), shows: rests };
      }
    }
    const shows = read.acts.find((entry) => entry.act === "retract" && entry.title === title)?.reveals ?? null;
    const letsGo = shows !== null;
    const stays = named !== "kapae" && live.length > 0 && read.refusals.some((entry) => entry.code === "reveal-top-unwritable" && entry.title === title);
    // HIDING A SLOT A LAYER BENEATH HOLDS MARKS THAT SLOT ALONE: the page keeps its text and the call, so lowering the mark gives the page back
    // whole, and a later change beneath still shows. Over nothing beneath a mode names nothing, and the cut answers.
    const hides = named === "kapae" && live.some((layer) => layer.bag !== anchor.bag);
    if (!letsGo && !stays && !hides && cutsAsSlot(standsAs)) {
      const fault = renderedWriteFault(title, fields, null, "tiddler delete");
      if (fault !== null) return refused(RENDERED_DERIVES_REASON, fault.slice(RENDERED_DERIVES_REASON.length + 2) + " Nothing moved.");
      const cut = await cutOrDry(opts, await wikiSeat(opts, anchor, ctx), { recipe: anchor.recipe }, title, standsAs.parent!, hash, base, named, ctx, dryOf(args), read);
      return cut["decision"] === "removed" ? { ...cut, ...stillNamed(view, title, hermOnly(anchor, args["hermNames"])) } : cut;
    }
    // THE FAMILY WORD GUARDS WHAT THE HAND NEVER NAMED: a root whose delete moves its own record alone hides nothing, so it leaves plainly.
    if (!letsGo && (moves > 1 || read.position !== "root") && !((stays || hides) && standsAs.position === "slot") && read.position !== "plain" && !flagOn(args["family"])) {
      return refused("tiddler-delete-in-a-family", `"${title}" stands as a meme ${read.position} of ${read.family}; this delete would move ${moves} record${moves === 1 ? "" : "s"} (the consequence names each). Name the family act (\`family: true\`; \`lares delete ${calledIn(anchor.recipe, read.family ?? title)} family=true\`) to land it as one change. Nothing moved.`);
    }
    const rendered = renderedWriteFault(title, fields, null, "tiddler delete");
    if (rendered !== null) return refused(RENDERED_DERIVES_REASON, rendered.slice(RENDERED_DERIVES_REASON.length + 2) + " Nothing moved.");
    if (named === null) {
      // A PLAIN DELETE TAKES ONE COPY, as TiddlyWiki's own delete of an edited shadow does: the copy beneath shows, and `shows` names its bag. A
      // record this face cannot retract stays, so hiding it takes the word `way=kapae`.
      // Where a page shows from beneath, a section kept there belongs to that page, so it holds this copy back no more than any other.
      const kept = read.refusals.find((entry) => entry.code === "reveal-top-unwritable")?.title
        ?? (letsGo ? undefined : read.leaves.find((entry) => entry.why.startsWith("reveal-keeps:"))?.title);
      if (kept !== undefined) {
        const rests = layers.of.get(kept)?.find((layer) => layer.state === "live")?.bag ?? bag ?? "a lower layer";
        return refused("delete-mode-needed", `"${kept}" rests in ${rests}, a layer this face's delete cannot remove it from, so a plain delete would leave it standing. \`way=kapae\` raises a tombstone in ${anchor.bag} that hides it; ${rests} keeps its record. Nothing moved.`, { "hides-in": anchor.bag });
      }
    }
    if (read.refusals.length > 0) {
      const first = read.refusals[0]!;
      const why = first.code === "reveal-top-unwritable"
        ? `a reveal retracts the topmost record of "${first.title}", and this face writes no record in the layer that holds it (${layers.of.get(first.title)?.[0]?.bag ?? "none"}); \`mode: "kapae"\` shadows it from the working layer instead. Nothing moved.`
        : `"${first.title}" refuses this delete; nothing moved.`;
      return refused(first.code, why);
    }
    // A slot its parent calls leaves with the call: the parent's text would move, and that rides a put of the parent's text. A hidden slot
    // stays called, and the call finds the mark.
    const dangling = letsGo || hides ? undefined : read.acts.find((entry) => entry.act === "put") ?? read.leaves.find((entry) => entry.why === "reference-dangles:kahea");
    if (dangling) {
      return refused("tiddler-delete-in-a-family", `"${title}" stands as a slot "${dangling.title}" calls by \`kahea\`; the call leaves with the slot, and the parent's text moves by its own put: \`lares put ${calledIn(anchor.recipe, dangling.title)} cut-slot='${String(title).slice(rootAddressOf(title).length)}'\` cuts the slot and its call in one put.`);
    }
    // A record no mounted layer holds (the engine's own, or a wiki with no store beneath it) has nothing to retract.
    const unheld = named === "reveal" ? read.acts.find((entry) => entry.act === "retract" && (entry.holds?.length ?? 0) === 0) : undefined;
    if (unheld) return refused("reveal-top-unwritable", `no mounted layer holds a record of "${unheld.title}", so a reveal has nothing to retract; \`mode: "kapae"\` removes it. Nothing moved.`);
    // AN UNREAD LAYER BENEATH HOLDS UP NO PLAIN DELETE (recipe-layer-model#/delete-reveals-or-shadows): my copy leaves, a copy down there would show once
    // somebody reads that layer, as any copy beneath does, and the answer says so ahead of it, over a page that shows from lower still too.
    const unknown = (under: string): boolean => opts.composite.unknownBeneath?.(under) === true;
    const unread = named === null && (shows === null || !unknown(shows)) && read.acts.some((entry) => entry.act === "retract" && unknown(entry.bag ?? anchor.bag));
    // A DELETE LANDS AT THE HEADS IT READ: heads this wiki's layer holds name the version the shore removes the record from.
    const leftAt = givenHeads !== null && lane?.holdsHeads?.(givenHeads) === true && !sameHeads(givenHeads, lane.headsNow?.()) ? givenHeads : undefined;
    // WORDS THIS DELETE NEVER READ come back as a draft, whether or not a page shows from beneath; `way=kapae` keeps them under its mark.
    const over = leftAt && retracts.includes(title) ? lane?.editedSince?.(title, leftAt) ?? null : null;
    if (over?.anew && named !== "kapae") return { recipe: anchor.recipe, ...madeAnew(title, over.by) };
    const marks = over !== null && named === "kapae";
    const removed = { recipe: anchor.recipe, title, decision: "removed", mode: modeName, ...(shows !== null ? { shows } : {}),
      ...(unread ? { note: `a layer beneath stands unread here; where it holds a copy of "${title}", that copy shows once the layer gets read (\`way=kapae\` hides it)` } : {}),
      tombstoned: !marks ? tombstones : [...tombstones, title], retracted: !marks ? retracts : retracts.filter((member) => member !== title),
      hash, consequence: read, ...coveredAnswer(title, over && marks ? { ...over, draft: null } : over, lane?.headsNow?.(), (name) => calledIn(anchor.recipe, name)), ...stillNamed(view, title, hermOnly(anchor, args["hermNames"])) };
    // A DRY DELETE (landing 7) stops here, every fence passed: the consequence, the split between kāpae and retract, landing none.
    const dry = dryOf(args);
    if (dry !== null) {
      return dryAnswer(removed, dry, { base: headsBase(lane?.headsNow?.()) }, dry === "diff" ? removalsOf(view, [...tombstones, ...retracts]) : null);
    }

    // A PLAIN DELETE RIDES TW5: the wiki's own `deleteTiddler` removes the
    // record, the shore routes the removal over the wiki's own recipe stack as a hand's delete routes, and the projection
    // mirrors what the wiki then holds. The door reads no layer's flags here, and moves no other record: a stream entry
    // leaves alone, and the chain rule (a stream burns whole or from an end) lives in o-takiage. Over an unread layer the shore would raise a
    // kāpae for a hand's delete, so that one names its retract below.
    if (named === null && !unread && read.position === "plain" && mark === undefined && shows === null) {
      wikiWearsNext(opts.tw5, title, wornOrigin(ctx.worn).face, actOf(ctx));
      if (leftAt) wikiLandsAt(opts.tw5, title, rests, leftAt);
      wiki.deleteTiddler(title);
      return removed;
    }

    // A NAMED MODE, A FAMILY ACT OR A MARKED DELETE chooses per layer: each layer's members leave the wiki in one turn, and the shore lands them as ONE
    // change (tombstones and retracts together). A record no layer holds leaves through the live wiki, as a hand's delete.
    const perBag = new Map<string, { tombstones: string[]; retracts: string[] }>();
    const byHand: string[] = [];
    for (const entry of read.acts) {
      if (entry.act !== "tombstone" && entry.act !== "retract") continue;
      if (entry.bag === null || (entry.holds?.length ?? 0) === 0 || !opts.composite.hasWritableBag(entry.bag)) { byHand.push(entry.title); continue; }
      const group = perBag.get(entry.bag) ?? { tombstones: [], retracts: [] };
      (entry.act === "tombstone" || (marks && entry.title === title) ? group.tombstones : group.retracts).push(entry.title);
      perBag.set(entry.bag, group);
    }
    for (const [landing, group] of perBag) {
      await wikiLandsWhole(opts.tw5, { act: actOf(ctx), ...wornOrigin(ctx.worn), bag: landing, puts: [], leaves: [...group.tombstones, ...group.retracts], retracts: group.retracts,
        ...(leftAt && landing === rests ? { base: leftAt } : {}),
        ...(mark !== undefined ? { message: mark } : {}) });
    }
    for (const member of byHand) { wikiWearsNext(opts.tw5, member, wornOrigin(ctx.worn).face, actOf(ctx)); wiki.deleteTiddler(member); }
    return removed;
  };
}));

/**
 * A TOMBSTONE OVER A TITLE THE WIKI READS ABSENT still answers a delete. Where the wiki reads the title absent and a layer this
 * face may write holds a raised kāpae over it, a plain delete (or a reveal) retracts that kāpae to absent: the title
 * reads as it did before the kāpae rose, and the projector lowers its shadow file. A kāpae that hides a live record
 * beneath it (or over an unread layer: `unknownBeneath`) retracts only under `mode: "reveal"`, since the record would surface; no mode named refuses
 * `delete-mode-needed`, and `mode: "kapae"` answers absent (the kāpae it asks for already stands). A root address takes
 * its tombstoned slots with it only under `family: true`, as a standing family does.
 */
async function retractBareKapae(
  opts: TiddlerVerbOptions, anchor: Anchor, args: Record<string, unknown>, ctx: VerbContext, title: string, named: string | null,
): Promise<Record<string, unknown>> {
  // A PAGE A PLUGIN SHIPS reads here and rests in no layer, so a delete has no copy to take, and its answer names the plugin.
  const shipped = anchor.engine.wiki.getShadowSource(title);
  const absent = { recipe: anchor.recipe, title, decision: "absent", tombstoned: [], retracted: [], ...(shipped ? { miss: { shipped } } : {}) };
  if (named === "kapae") return absent;
  const { mayRead } = await viewFor(opts, anchor, ctx.cap);
  const { readable, writable } = await layerReach(opts, anchor, ctx.cap, mayRead, ctx.asker);
  const recordsOf = async (candidate: string): Promise<Array<{ bag: string; state: "live" | "kapae" }>> => {
    const held: Array<{ bag: string; state: "live" | "kapae" }> = [];
    for (const bag of readable) {
      const record = await opts.composite.storeForBag(bag)?.get(candidate);
      if (record) held.push({ bag, state: record.meta?.deleted ? "kapae" : "live" });
    }
    return held;
  };
  /** The retract a candidate takes: its topmost record, where that record stands as a kāpae in a layer this face writes. */
  const retractOf = async (candidate: string) => {
    const held = await recordsOf(candidate);
    const top = held[0];
    if (top === undefined || top.state !== "kapae" || !writable.has(top.bag)) return null;
    const beneath = held[1];
    return { title: candidate, act: "retract" as const, bag: top.bag, holds: held.filter((layer) => layer.state === "live").map((layer) => layer.bag),
      // An unread layer beneath (`unknownBeneath`) counts as holding a record the kāpae hides.
      reveals: beneath !== undefined && beneath.state === "live" ? beneath.bag : opts.composite.unknownBeneath?.(top.bag) === true ? "an unread layer" : null };
  };
  const target = await retractOf(title);
  if (target === null) return absent;
  // The slots a root address held, tombstoned with it: each layer this face writes names its own.
  const slots = new Set<string>();
  if (rootAddressOf(title) === title) {
    for (const bag of writable) {
      const store = opts.composite.storeForBag(bag) as (LarTiddlerStore & { listTombstoned?: () => string[] }) | null | undefined;
      for (const candidate of store?.listTombstoned?.() ?? []) if (candidate.startsWith(`${title}#`)) slots.add(candidate);
    }
  }
  const acts = [target];
  for (const slot of [...slots].sort()) { const entry = await retractOf(slot); if (entry !== null) acts.push(entry); }
  const consequence = { act: "delete", target: title, position: acts.length > 1 ? "root" : "plain", family: acts.length > 1 ? title : null, acts, leaves: [], orphans: [], refusals: [] };
  const mode = named ?? "plain";
  const refused = (refusal: string, why: string): Record<string, unknown> =>
    ({ recipe: anchor.recipe, title, decision: "refused", mode, refusal, why: `${refusal}: ${why}`, tombstoned: [], retracted: [], consequence });
  if (acts.length > 1 && !flagOn(args["family"])) {
    return refused("tiddler-delete-in-a-family", `"${title}" stands as a kāpae over a meme root whose ${acts.length - 1} slot${acts.length === 2 ? "" : "s"} stand tombstoned with it; name the family act (\`family: true\`, \`family=true\`) to retract them as one change. Nothing moved.`);
  }
  const surfacing = acts.find((entry) => entry.reveals !== null);
  if (surfacing !== undefined && named !== "reveal") {
    return refused("delete-mode-needed", `the kāpae over "${surfacing.title}" in ${surfacing.bag} hides a record in ${surfacing.reveals}; \`way=reveal\` retracts the kāpae and lets ${surfacing.reveals}'s surface, and \`way=kapae\` keeps it hidden (it already stands). Nothing moved.`);
  }
  const dry = dryOf(args);
  if (dry !== null) {
    const answer = { recipe: anchor.recipe, title, decision: "removed", mode, tombstoned: [], retracted: acts.map((entry) => entry.title), consequence };
    return dryAnswer(answer, dry, { base: null }, dry === "diff" ? acts.map((entry): DryChange => ({ title: entry.title, act: "retract", fields: {} })) : null);
  }
  const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
  const perBag = new Map<string, string[]>();
  for (const entry of acts) perBag.set(entry.bag, [...(perBag.get(entry.bag) ?? []), entry.title]);
  for (const [landing, retracts] of perBag) {
    await naluOut(opts.composite, { bag: landing, retracts, origin });
    // A kāpae retracted holds no record before or after; where an act asked for its receipts, the retract joins them (landing 13).
    for (const member of retracts) wikiStampsReceipt(opts.tw5, { kind: "delete", title: member, face: wornOrigin(ctx.worn).face, before: null, after: null, bag: landing, act: actOf(ctx) });
  }
  return { recipe: anchor.recipe, title, decision: "removed", mode, tombstoned: [], retracted: acts.map((entry) => entry.title), consequence };
}

/** Whether `bag` stands as this wiki's canon: a named wiki's gate, else the daemon wiki's per-face canon (`bags/daemon-<F>`). */
function isCanonLayer(opts: TiddlerVerbOptions, slug: string, bag: string): boolean {
  if (opts.wiki !== undefined) return opts.wiki.gate === bag;
  return slug === DAEMON_WIKI_SLUG && /^lar:\/\/\/ha\.ka\.ba\/bags\/daemon-[^/]+$/.test(bag);
}

// ── wiki-status ───────────────────────────────────────────────────────────────────────────────────────

export const makeWikiStatusReactor = everyWiki("wiki-status", false, (opts: TiddlerVerbOptions): VerbReactor => {
  return async (args, ctx) => {
    const { recipe, slug } = wikiOf(opts, args, "wiki-status");
    // A wiki with no working layer attached still answers its status: `working` reads null and no layer takes a write.
    let working: string | null = null;
    if (opts.wiki) working = opts.composite.defaultWritableBagId() ?? null;
    else { try { working = anchorBagOf(opts); } catch { working = null; } }
    const layers: Array<Record<string, unknown>> = [];
    for (const bag of opts.composite.layerIds) {
      // CANON TAKES NO LANE WRITE: it mounts writable so a promotion (an ACTION verb) can land in it, and `defaultWritable: false` keeps
      // every put off it (`recipe-layer-model` #/the-recipe-stack). Status names it `promotion-only`, never a writable door.
      if (isCanonLayer(opts, slug, bag) && opts.composite.hasWritableBag(bag)) {
        const read = openToAll(opts, bag) || (await ctx.cap("read", bag)).ok;
        layers.push({ bag, mounted: "promotion-only", read, write: false });
        continue;
      }
      const mounted = opts.composite.hasWritableBag(bag);
      // The TW5 docs library reads freely (`reachOf`), and its status says so.
      const read = openToAll(opts, bag) || (await ctx.cap("read", bag)).ok || wikiSlotKindOf(slug, bag) === "temp";
      let write = false;
      let why: string | undefined;
      if (mounted) {
        const proofBag = writeProofBagOf(slug, bag, working);
        try {
          await requireKahuReach(proofBag, opts.kahuReach, "wiki status", ctx.asker);
          const proof = await ctx.cap("edit", proofBag);
          write = proof.ok;
          if (!proof.ok) why = proof.reason ?? "cap-denied";
        } catch (fault) { why = fault instanceof Error ? fault.message : String(fault); }
      }
      layers.push({ bag, mounted: mounted ? "writable" : "read-only", read, write, ...(bag === working ? { working: true } : {}), ...(why !== undefined ? { why } : {}) });
    }
    // A bag the recipe stacks and nothing here names stands absent by the id or the word the recipe gives it.
    const top = opts.composite.layerIds.at(-1);
    const absent = top === undefined ? [] : opts.composite.unreadBeneath(top).flatMap(({ bag, why }) => { const named = why === "not-mounted" ? faceBagWord(bag) : null; return named === null ? [] : [{ bag, word: named }]; });
    return { recipe, working, layers, ...(absent.length > 0 ? { absent } : {}) };
  };
});

// ── the call's seats ──────────────────────────────────────────────────────────────────────────────────

/**
 * THE TIDDLER DOOR'S SEATS IN THE CALL REGISTRY (comms-ux-enacts landing 4): each core-verb carrier's address and the daemon
 * verb that answers it. A param's neutral name reads as its camelCase arg (`max-bytes` → `maxBytes`); a seat names the
 * exceptions (`tag-add` → `tagsAdd`, `cut-slot` → `cut`) and folds a param that names another's value (a get's `all` reads the
 * whole walk; a put's `slot` folds into its title, `<root>#/x`).
 */
export const TIDDLER_CALL_SEATS: Readonly<Record<string, CallSeat>> = Object.freeze({
  // Realm acts inherit the wiki from their address (`recipe rides/inside`) and reuse the daemon's registered promotion doors.
  "lar:///realm.kapae.flags": { verb: "kapae-flag" },
  "lar:///realm.kapae.lowers": { verb: "kapae-lower" },
  "lar:///realm.kapae.raises": { verb: "kapae-raise" },
  "lar:///realm.offer.commits": { verb: "promote-commit" },
  "lar:///realm.offer.drops": { verb: "promote-drop" },
  "lar:///realm.offer.orphans": { verb: "promote-orphan" },
  "lar:///realm.offer.prepares": { verb: "promote-prepare" },
  "lar:///realm.offer.reads": { verb: "promote-list" },
  // Sharing remains a hand act; this seat routes to the same hand-gated store door as `lares wiki share`.
  "lar:///realm.wiki.shares": {
    verb: "share-set",
    fold: ({ recipe, ...args }) => ({ ...args, ...(recipe !== undefined ? { slug: recipe } : {}), kind: "wiki" }),
  },
  // A guest's own act on a shared wiki. A switch reaches the act as a plain yes or nothing.
  "lar:///engine.wiki.leaves": { verb: "leave-wiki", fold: ({ back, list, ...args }) => ({ ...args, ...(flagOn(back) ? { back: true } : {}), ...(flagOn(list) ? { list: true } : {}) }) },
  // A CALL THAT NAMES NO WIKI READS THE VESSEL'S SURVEY; one that names any reads that wiki's layers.
  "lar:///engine.layer.reads": { verb: "wiki-status", others: ["wiki-survey"], verbOf: (args) => (["recipe", "title", "bag", "target"].some((name) => args[name] !== undefined) ? "wiki-status" : "wiki-survey") },
  "lar:///engine.record.reads": {
    verb: "tiddler-get",
    // THE RANGE (the keyword head): the plan's `aperture` rank rides into the read, which takes the seed's own dial; the call
    // picks the lens it opens (`readRangeArgs`). None keeps the gradient. The `mu` lens leaves the reactor's args (its cell
    // names how the answer reads; the read's bytes stand the same). `form=text` (a terminal's text alone, landing 8) asks arc
    // where no range or cursor names one; the form itself shapes the terminal's print.
    fold: ({ form, mu: _mu, aperture, ...args }) => {
      const titled = typeof args["title"] === "string" && args["title"] !== "";
      const slotted = (typeof args["slot"] === "string" && args["slot"] !== "") || (titled && String(args["title"]).includes("#/"));
      const rank = rankArg(aperture);
      const read = rank !== null && titled ? { ...args, ...readRangeArgs(rank, slotted) } : args;
      return form === "text" && read["aperture"] === undefined && read["after"] === undefined ? { ...read, aperture: "arc" } : read;
    },
    // THE FAMILY LISTING (handed forward by landing 4): a get with `meme` and no title lists the families this view holds.
    others: ["meme-list"],
    verbOf: (args) => (!(typeof args["title"] === "string" && args["title"] !== "") && flagOn(args["meme"]) ? "meme-list" : "tiddler-get"),
  },
  // `all` (a terminal following every cursor) shapes the terminal's walk and leaves the reactor's args.
  "lar:///engine.filter.pages": {
    verb: "wiki-filter",
    fold: ({ mu: _mu, aperture, all: _all, ...args }) => { const rank = rankArg(aperture); return rank !== null ? { ...args, ...filterRangeArgs(rank) } : args; },
    around: searchNamesTheHerm,
  },
  // THE WATCH (landing 16): `as-of` reads as the reactor's `asOf`; a Rest carry (`00`, the seed's unask) drops the watch `id` names.
  "lar:///engine.filter.watches": { verb: "filter-watch", fold: ({ mu, ...args }) => (mu === "00" ? { ...args, unask: true } : args) },
  "lar:///engine.record.puts": {
    verb: "tiddler-put",
    dry: true,
    around: putNamesTheHerm,
    args: { "tag-add": "tagsAdd", "tag-remove": "tagsRemove", "cut-slot": "cut" },
    fold: (raw) => {
      const { slot, ...args } = dryArgs(raw, "put");
      return typeof slot === "string" && slot !== "" && typeof args["title"] === "string" ? { ...args, title: `${args["title"]}${slot}` } : args;
    },
  },
  // A delete's choice rides its own key, `way=kapae|reveal` (the set panel's `mode` stays the shared key, the keyword head); the
  // reactor reads it as `mode`.
  "lar:///engine.record.removes": { verb: "tiddler-delete", dry: true, args: { way: "mode" }, fold: (args) => dryArgs(args, "delete"), around: leavesPastTheHerm(false) },
  "lar:///engine.record.renames": { verb: "tiddler-rename", dry: true, fold: (args) => dryArgs(args, "rename"), around: leavesPastTheHerm(true) },
  // THE SIDEBAR ACT (landing 9): `wiki(verb="act")`'s one admitted action seats as a carrier and rides `call` by its address; the
  // reactor's own table names the action (`sidebar-layout`), so the call carries values alone, never action text.
  "lar:///render.sidebar.lays": { verb: "wiki-action", fold: ({ face: _face, ...args }) => ({ ...args, name: "sidebar-layout" }) },
});

/**
 * THE WRITE DOORS' DEPTH (landing 7): a dry carry folds into the reactor's `dry` arg (`_` and `_?` the summary, `_!` the diff,
 * `dryDepthOf`), and the door walks its law to the last step, landing nothing. Any other carry a layer above tables on a write
 * door refuses `mu-cell-empty` and names the plain call, so a depth never lands as a write. The `mu` leaves the args.
 */
function dryArgs(args: Record<string, unknown>, word: string): Record<string, unknown> {
  const { mu, ...rest } = args;
  // Rest, the Cup (`?0`, the write's default: the receipt's has line) and the Sword (`!0`, the receipt asserted) land the write.
  if (typeof mu !== "string" || mu === "00" || mu === "?0" || mu === "!0") return rest;
  const depth = dryDepthOf(mu);
  if (depth !== null) return { ...rest, dry: depth };
  // The fold reads reactor spellings; the cure names the title alone, the plain call a reader completes.
  const title = typeof rest["title"] === "string" ? { title: rest["title"] } : {};
  throw new CallRefusal("mu-cell-empty", `the ${word} door answers its receipt (?0 cup · !0 sword) and the dry band alone (_0 pentacle · _? overview · _! precision), and ${mu} (${muWordsOf(mu)}) names none, so it lands nothing`, cureCall(word, title));
}

/** The aperture rank a plan carried (the call seats the rank word), or null where none rides. */
function rankArg(raw: unknown): ApertureRank | null {
  // The plan hands `N/rank` where the caller named its number, else the rank alone: the band rides after the slash.
  const rank = typeof raw === "string" ? raw.slice(raw.indexOf("/") + 1) : null;
  return rank !== null && (APERTURE_RANKS as readonly string[]).includes(rank) ? rank as ApertureRank : null;
}

/**
 * Where the daemon `call` reads: THE HERM FINDS EVERY COMMAND (lar:///ha.ka.ba/course/the-herm-stands-first). The herm's island hands
 * its carriers as one pack, read through the calling face's own view there, and each call resolves and binds over them; the wiki the
 * params name then does the work and lends no words. A command a person writes seats in the herm, in a layer every face shares or in
 * the face's own there.
 *
 * An island that holds no door to the herm (a rig over one engine) reads the named wiki's stack, and `floor` beneath it where a rig seats one.
 * A sigil reads through the daemon engine's own macro-call parser.
 */
export function tiddlerCallSource(opts: TiddlerVerbOptions, floor: () => CallFloor | null | Promise<CallFloor | null> = () => null): CallSource {
  return {
    // The host's clock seam: the time of an act a carrier's `takes/time needs/always` arg asks for, stamped once at the call.
    now: callHostNow,
    // The parser reads at the call, never at registration: a host that seats the verb before its engine boots (or a rig that
    // boots none) registers cleanly, and a sigil met with no engine answers `sigil-malformed` through callOfSigil's own path.
    get parse(): MacroCallParse | undefined {
      const utils = (opts.tw5?.$tw as unknown as { utils?: { parseMacroInvocationAsTransclusion?: MacroCallParse } } | undefined)?.utils;
      return utils?.parseMacroInvocationAsTransclusion?.bind(utils);
    },
    // THE EVALUATOR: a sigil's nested calls and typed values evaluate in the daemon engine's own `$tw.wiki` (its tiddlers and
    // global macros, a root widget, no actions), NOT the named recipe's view: the sigil parses before its params name a recipe.
    get evaluator(): CallEvaluator | undefined {
      const tw = opts.tw5?.$tw as unknown as { wiki?: EvaluatorWiki; fakeDocument?: { createElement(tag: string): unknown } } | undefined;
      return tw?.wiki === undefined ? undefined : evaluatorOf(tw.wiki, tw.fakeDocument);
    },
    // THE NAMES THE CALLER READS BY, asked afresh at each call, so a wiki named a moment ago answers at once.
    names: (ctx) => namesFor(opts, ctx),
    ...(opts.bagStands ? { bagStands: opts.bagStands } : {}),
    ...(opts.bagsCalled ? { bagsCalled: opts.bagsCalled } : {}),
    keysOf: (ctx) => (name) => {
      const wiki = opts.tw5?.$tw.wiki as unknown as Parameters<typeof idsNamed>[1] | undefined;
      if (!wiki || opts.wearsBook?.(ctx) === false) return [];
      return idsNamed(name, wiki);
    },
    // A PUT'S WORDS TURN BY THE PEN'S OWN RULE (`references-turned.ts`), read by the daemon engine's parser and the speaking face's book.
    // A page of that very name keeps its link; only the daemon wiki's pages read from here, so a put elsewhere leaves a bare name as typed.
    referencesOf: (ctx, address) => (text, type, elsewhere) => {
      const wiki = opts.tw5?.$tw.wiki as unknown as (BookWiki & Parameters<typeof idsNamed>[1] & { parseText: ReferenceAsks["parse"]; tiddlerExists(title: string): boolean; isShadowTiddler(title: string): boolean }) | undefined;
      if (!wiki) return { text, moved: [], two: new Map() };
      return referencesTurned(text, type, opts.wearsBook?.(ctx) === false ? [] : bookOf(wiki).map((entry) => entry.name), {
        parse: (as, words) => wiki.parseText(as, words), address, ids: (name) => idsNamed(name, wiki),
        stands: (title) => elsewhere || wiki.tiddlerExists(title) || wiki.isShadowTiddler(title),
      });
    },
    ...(opts.realmLabels === undefined ? {} : { realms: opts.realmLabels }),
    ...(opts.leave === undefined ? {} : { leave: opts.leave }),
    ...(opts.faceRealms === undefined ? {} : { faces: opts.faceRealms }),
    ...(opts.visits === undefined ? {} : { visits: opts.visits }),
    readerOf: async (ctx, params) => {
      const asked = params["recipe"];
      const recipe = typeof asked === "string" && asked.trim() !== "" ? asked.trim() : "default";
      const handed = async (slug: string): Promise<CallReader | null> => (await opts.wikis?.carriers?.(slug, ctx)) ?? null;
      // Where the herm runs in this same island (a relay, a rig), its engine hands the same carriers.
      const beside = async (): Promise<CallReader | null> => {
        const engine = (await opts.wikis?.of(HERM_WIKI_SLUG, { write: false })) ?? null;
        if (engine === null) return null;
        const wiki = (await namedWikiOptions(opts, { recipe: HERM_WIKI_SLUG }, "call", false))!;
        return callReaderOf((await viewFor(wiki, anchorOf(wiki, { recipe: HERM_WIKI_SLUG }, "call"), ctx.cap)).view as never);
      };
      const herm = (await handed(HERM_WIKI_SLUG)) ?? (await beside());
      // THE HERM READS EVERY COMMAND (the-herm-takes-every-command): the wiki a call names does the work and lends no words.
      if (herm !== null) return herm;
      let named = recipe === "default" ? null : await handed(recipe);
      if (named === null) {
        const wiki = (await namedWikiOptions(opts, { recipe }, "call", false)) ?? opts;
        named = callReaderOf((await viewFor(wiki, anchorOf(wiki, { recipe }, "call"), ctx.cap)).view as never);
      }
      return floorReaderOf(named, await floor());
    },
    // THE MACHINA'S VOICE (landing 21): Iris-Sprite's templates render in the anchor's own engine, read at the call; a rig that
    // boots no engine renders none and the plain words stand.
    get voice(): CallVoice | undefined {
      const wiki = (opts.tw5?.$tw as unknown as { wiki?: { renderText?: (out: string, type: string, text: string, o?: { variables?: Record<string, string> }) => string } } | undefined)?.wiki;
      const renderText = wiki?.renderText;
      if (wiki === undefined || typeof renderText !== "function") return undefined;
      return {
        render: (template, variables) => renderText.call(wiki, "text/plain", "text/vnd.tiddlywiki", template, { variables: { ...variables } }),
      };
    },
  };
}

