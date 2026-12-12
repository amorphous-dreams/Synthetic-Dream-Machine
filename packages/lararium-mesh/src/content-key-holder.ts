/**
 * content-key-holder — the one place a vessel holds bare content keys, and every act that needs one.
 *
 * BARE KEYS LIVE HERE, IN MEMORY ALONE, AND ONLY WHILE THE VESSEL STANDS UNLOCKED. The holder lives where the
 * vessel's key-shore seat lives. A caller hands it a body and takes back a sealed value, or hands it a
 * reference and takes back the body. No method answers a key, no refusal names one, and nothing here writes
 * one to rest: a key rests only inside a lockbox.
 *
 * NOTHING PRIVATE RESTS FOR THE HOLDER. At its first ask it opens every lockbox its seat opens, reads each
 * payload, and counts each key version record under the key that payload delivered. Every bag id, locator
 * and lineage it holds comes from those lockboxes. `lock` overwrites every key and forgets every reading,
 * and every later ask refuses `holder-locked`.
 *
 * A KEY REACHES REST BEFORE ANY VALUE SEALS UNDER IT. A mint wraps and stores the lockbox, signs and verifies
 * the key version record, counts the version, then stores the record. A stop between leaves a lockbox no
 * record names: it delivers nothing. A sealed value reaches rest before the manifest that names it, and the
 * manifest before its index lines.
 *
 * ONE MANIFEST FOR EACH WRITE BATCH. A seal of a blob, or of a batch of document values (`sealValues`: changes and
 * checkpoints, each under its own logical reference with its own parent addresses), signs one manifest, and that
 * manifest cites the heads of what this vessel verified under the same key version: the verified manifests no other
 * verified manifest cites, which carry every one it read and keep a seal's work flat as the bag's ledger grows.
 * The heads rest in an own note per founding and key version, so a fresh reading reads them without walking the
 * manifest shelf; the note caches and authorizes nothing (`#notedHeads`).
 *
 * A FROM-NOW ADMISSION OPENS ON A FRESH CHECKPOINT. The document store cuts the base (present values alone) under
 * the drawn version before any lockbox wraps; once the version's record rests the base seals there as a `fresh`
 * checkpoint, and no change seals under a span an admission opened until that checkpoint stands.
 *
 * A SESSION SIGNS, OR NOTHING MINTS. A founding, a roll, a join, a manifest and a hand-over each take the
 * signer of the session that acts. A caller that hands none meets `signer-unavailable`.
 *
 * ONE BAG MAY HOLD RIVAL FOUNDINGS. Each founding names a locator of its own and keeps a lineage of its own
 * here. Reads search every founding; a write goes under the founding this vessel wrote under; a removal rolls
 * each founding the vessel holds a head in.
 *
 * A READER COUNTS WHAT IT CAN CHECK. A version whose parents it holds no key for counts as a base (see
 * `content-key-lineage`), under a license the reader verifies itself: its own ledger's raise, an admission act
 * it verified, or a join proof under a parent it holds. No record another writer signed stands in for that
 * evidence: a hand-over record states who handed a span and to whom, and licenses nothing. The holder counts
 * afresh whenever a lockbox arrives, so a base lasts only while its parent stays unheld.
 *
 * TWO UNLIKE VERIFIED RECORDS UNDER ONE VERSION REFUSE BOTH, BEFORE ANY TRANSITION COUNTS. The holder compares
 * the facts of every record it verified under one id first. A record that fails this reader's evidence still
 * conflicts, so no reader's ledger and no arrival order picks one of the two.
 *
 * A VESSEL UNDER ITS OWN SHADOW PERFORMS NO KEY ACT: it founds nothing, mints nothing, joins nothing, hands
 * nothing over, hands no parcel on and serves no reader, so no wrap of its own ever seats it and no key leaves
 * by its hand. Three acts wrap no key and hand none on, and they run under the shadow: a seal under a head the
 * vessel already holds, the receipt of what another hand wrapped for it, and the choice of the head it writes
 * under (sealed-store#/the-store, a house reading).
 *
 * A LOCK ENDS AN ACT IN FLIGHT. Every write to rest passes one door that checks the lock first (`#rest`), and
 * every answer checks it again, so a locked holder rests nothing further and answers `holder-locked`.
 *
 * A BACKUP BUNDLE'S MEMORY SECTION LEAVES AND ENTERS HERE, SEALED. `cutMemory` seals the keys this holder counted
 * and holds, for the bags its caller names, to a public key the cut hands in, and answers ciphertext beside a
 * list that names no key. `importMemory` opens a section inside the holder, judges each entry apart, and lands
 * what passes as a lockbox for this vessel's own seat under a `memory-import` record. A cut hands keys beyond
 * the holder and an import wraps one for the vessel's own seat, so each refuses under the vessel's own shadow.
 * An import adds and never replaces (sealed-store#/the-store, the memory section and the import door).
 *
 * A ROLL'S REPLACEMENT SIGNS ITS RE-SEAL (the road's #/rulings, the re-seal proof). `resealBlob` opens a body sealed under
 * a version a removal successor follows, seals it again under that successor, and signs one `re-seal` record naming both
 * versions, both addresses, the entry it replaces and the removal acts behind the roll; nothing rests unless every
 * signature landed. `judgeReseals` reads each re-seal record a reader holds and judges every binding its history covers.
 *
 * Platform-blind: it asks a store, a key shore and its vessel's readings through ports.
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { constantTimeBytesEqual, hex, hexToBytes, utf8Bytes, type RandomProvider } from "./crypto.js";
import { openPrivateBody, sealPrivateBody, type SealedPrivateBody } from "./ciphertext-cas.js";
import {
  KeyLineage, LINEAGE_REFUSALS, factOfPlan, planAdmissionFromNow, planFounding, planJoin, planRemovalRolls, sameFact, versionsToHandOver, writeHead,
  type HistoryDeclaration, type KeyRollPlan, type KeyVersionFact, type RollerPorts, type RollOutcome,
} from "./content-key-lineage.js";
import type { KeysHeldApart } from "./face-proof-subjects.js";
import { openMemorySection, sealMemorySection, type MemoryEntry } from "./memory-section.js";
import { wrapLockbox, openLockbox, type KeyParcel, type LockboxWrapShore, type ReaderId } from "./lockbox-wrap.js";
import {
  isWellFormedText, keyVersionIdOf, mintContentKey, openChunk, readContentKey, readKeyVersionId, readSealedAddress, sealChunk,
  type AuthorizedAddress, type ContentKey, type KeyVersionId, type SealContext, type SealedAddress,
} from "./sealed-chunk.js";
import {
  authorizeFromManifest, bagLocatorOf, entryLocatorOf, factOfRecord, indexEntriesOf, joinProofOf, joinProven, judgeReseal, readBagLocator, readRecord,
  headsNoteTagOf, readRecordId, recordIdOf, recordWriterSubject, signRecord, writerStandsStill,
  type BagLocator, type CheckpointBody, type HandOverBody, type KeyVersionBody, type KeyVersionPrivate, type LockboxRecord, type ManifestBody, type ManifestEntry,
  type ReadRecordRefusalName, type RecordBodies, type RecordId, type RecordKind, type RecordPrivates, type RecordSigner, type ResealBody,
  type RecordCertificate, type ResealVerdict, type SealedRecord, type VerifiedRecord, type WriterStanding,
} from "./sealed-records.js";
import type { SeatRoll } from "./seat-duties.js";
import { indexEntryNameOf, type SealedStore } from "./sealed-store-rest.js";
import { yieldToHost, type HostTaskYield } from "./host-task.js";

// ── Refusals ────────────────────────────────────────────────────────────────────────────────────
export const HOLDER_REFUSALS = [
  "holder-locked",            // the vessel locked: every key got overwritten
  "signer-unavailable",       // no session signer stands behind the act
  "bag-malformed",            // the bag id reads as no well-formed text
  "bag-unfounded",            // no founding of this bag stands here
  "founding-forked",          // rival foundings stand, and this vessel wrote under none: a person chooses
  "founding-owned-elsewhere", // another seat founds this bag (a realm working layer's owner), and this seat holds no lockbox of it yet
  "head-ambiguous",           // several heads held, none written under: a person chooses
  "join-across-spans",        // every head held, in unlike spans: that join opens on a fresh base
  "no-head-held",             // this vessel holds no head's key
  "own-edge-shadowed",        // a vessel under its own shadow performs no key act
  "wrap-failed",              // the key shore wrapped no lockbox
  "record-refused",           // the record did not sign, or did not read back
  "count-refused",            // the lineage refused the version this vessel minted
  "store-failed",             // a write to rest failed
  "seal-refused",             // the sealed value did not seal
  "reference-unknown",        // no manifest under a held version names the reference
  "value-absent",             // the manifest names an address this vessel holds no bytes for
  "open-refused",             // the value did not open (the cause names the opener's refusal)
  "version-unknown",          // the named version stands in no lineage this vessel counted
  "history-closed",           // the span's writers never declared its history shareable
  "opener-not-counted",       // this vessel never counted the span's opener, so it reads no declaration
  "reader-not-standing",      // the reader holds no seat in the bag's key group, or stands set aside
  "reader-unreached",         // this vessel holds no contact card for the reader
  "fresh-base-unavailable",   // a new span opens on a fresh base, and no hand here cuts one
  "seat-not-standing",        // this vessel's own seat stands in no key group of its face: an import wraps for nobody
  "memory-malformed",         // a memory section does not open, or opens to no whole entries
  "roll-owed",                // a counted raise still owes this bag its removal roll: nothing seals under a head that precedes it
  "chain-absent",             // no chain stands (no session asked, no dial composed): the holder reads no record
  "values-malformed",         // a write batch names no value, or a value reads as no change or checkpoint
  "head-not-rolled",          // the head this vessel writes under follows no removal: a replacement owes no re-seal
  "replaced-other-span",      // the body rests only under a version of another span: a replacement never carries it across
  "value-current",            // a version at or after the roll already names the body: no replacement stays owed
] as const;
export type HolderRefusalName = (typeof HOLDER_REFUSALS)[number];
/** A refusal names what stopped the act. `cause` carries another module's own refusal name, never a key. */
export interface HolderRefusal { readonly refusal: HolderRefusalName; readonly cause?: string }

// ── Ports ───────────────────────────────────────────────────────────────────────────────────────
/** This vessel's own evidence for one bag's key transitions. */
export interface BagEvidence {
  /** This vessel's own ledger counts the raise, on an edge of the bag's own scope. `by` names the certificate the removal
   *  version's record signed under, so an act a realm derives from its own state binds to who rolled. */
  raiseCounts(act: string, by?: { readonly certificate: RecordCertificate }): boolean;
  /** This vessel verified the admission act. `by` names the version that cites it: its parents, the history its span
   *  declares, and the certificate its record signed under, so an act a realm derives binds to who opened what. */
  admissionVerifies(act: string, by?: AdmissionEvidence): boolean;
}
/** The version an admission act opens, as its verified record states it. */
export interface AdmissionEvidence {
  readonly parents: readonly KeyVersionId[];
  readonly history: HistoryDeclaration;
  readonly certificate: RecordCertificate;
}
export interface ContentKeyHolderPorts {
  /** Durable rest for lockboxes, records and index lines. It holds no secret. */
  readonly store: SealedStore;
  /** The key shore that wraps and opens lockboxes. */
  readonly shore: LockboxWrapShore;
  /** The readers the bag's key group holds NOW with standing, by this vessel's own reading: every seated
   *  identifier, less each party this vessel's edge reading sets aside. */
  readersOf(bagId: string): Promise<readonly ReaderId[]>;
  /** This vessel's own reading of who may write a bag. */
  readonly standing: WriterStanding;
  /**
   * ANOTHER SEAT FOUNDS THIS BAG (cabal-realm#/the-working-layer): a realm working layer's bag founds under its realm owner's
   * holder alone, so a seated face whose holder holds no lockbox of it yet refuses rather than found a rival key. Answers the
   * cure a person runs (a `lares …` line), or null where this seat may found. Absent: every seat founds its own bags.
   */
  readonly foundingOwnedElsewhere?: (bagId: string) => Promise<string | null>;
  /**
   * EACH NEW LOCKBOX CHAINS THE PREVIOUS KEYS (a realm working layer, cabal-realm#/the-working-layer): a version minted in a span declared
   * shareable carries every earlier key of the span in its box, so a reader seated later needs the head's box alone. Absent
   * or false: a box carries its own key, and the past reaches a reader only by an explicit hand-over.
   */
  readonly chainsKeys?: (bagId: string) => Promise<boolean>;
  /**
   * THE ROSTER'S REMOVALS (a realm working layer): each removal the vessel's ledger counts for the bag's realm, with the reader it
   * left out. A ROLL DERIVES FROM STATE (Keyhive's `has_pcs_key`): where a removed reader holds a box of the head this vessel
   * writes under and the head follows no successor for that removal, the next seal mints one first, leaving that reader out
   * (`rollRoster` runs the same act at once). The vessel notes which readers each of its boxes served. Absent or null: the
   * bag rolls only on the counted raises a seat roll hands it.
   */
  readonly realmRemovals?: (bagId: string) => Promise<readonly { readonly act: string; readonly reader: ReaderId }[] | null>;
  evidenceOf(bagId: string): Promise<BagEvidence>;
  /** Does this vessel read a shadow over its own edge in the bag's scope? */
  ownEdgeShadowed(bagId: string): Promise<boolean>;
  /** This vessel's own seat in its face's key group: its identifier on the key shore where that seat stands,
   *  null where it stands in none. An import names it in the record it signs. */
  ownSeat(): Promise<ReaderId | null>;
  /** The sealed values' own rest: bytes by address. */
  readonly values: {
    read(address: SealedAddress): Promise<Uint8Array | null>;
    write(address: SealedAddress, sealed: Uint8Array): Promise<void>;
  };
  /**
   * Cut the fresh base a new span opens on, under the version just drawn, BEFORE any lockbox for that version
   * wraps: the document store answers it with a document of present values alone. Once the version's record
   * rests, the base seals under it as a `fresh` checkpoint. Absent, or null: no span opens, and a from-now
   * admission refuses `fresh-base-unavailable`.
   */
  readonly freshBase?: (args: { readonly bagId: string; readonly founding: BagLocator; readonly keyVersion: KeyVersionId }) => Promise<FreshBase | null>;
  /** V7: does a cut base read as a fresh base (one founding change, no earlier operation: `readsAsFreshBase`)? A span
   *  opens on a cut that reads fresh alone, so a closed history never carries an earlier change across. Absent: the
   *  holder reads the cut's shape alone. */
  readonly readsAsFreshBase?: (plaintext: Uint8Array) => boolean;
  readonly apart?: KeysHeldApart;
  readonly random?: Pick<RandomProvider, "getRandomValues">;
  /** The host-task yield a walk over the manifest shelf takes every `WALK_STRIDE` manifests, so the island answers its
   *  other asks while one walk runs; `yieldToHost` when absent. It paces and decides nothing. */
  readonly yieldHost?: HostTaskYield;
}

// ── Readings a door may show ────────────────────────────────────────────────────────────────────
/** One founding of one bag, as this vessel reads it. Every field reads opaque: none names a key. */
export interface FoundingReading {
  readonly founding:  BagLocator;
  readonly heads:     readonly KeyVersionId[];
  readonly held:      readonly KeyVersionId[];
  readonly forked:    boolean;
  /** Does this vessel write under this founding? */
  readonly written:   boolean;
  /** The history its heads' span declared at its opening (`shareable` or `closed`); null where heads sit in unlike spans. */
  readonly history:   HistoryDeclaration | null;
  /** The admission act that opened its heads' one span, where an admission opened it; absent otherwise. */
  readonly openedBy?: string;
  /** The readers some counted version's mint could not serve. */
  readonly unserved:  readonly ReaderId[];
  /** Keys a lockbox delivered that no counted record names, with what stopped each record. */
  readonly uncounted: readonly { readonly keyVersion: KeyVersionId; readonly why: string }[];
}
export interface BagReading {
  readonly bagId:     string;
  readonly foundings: readonly FoundingReading[];
  /** More than one founding stands: rival foundings, shown at every door. */
  readonly rival:     boolean;
}
/** The act prefix of a roll the holder derives from the boxes it wrapped (a served reader the roster leaves out). */
// STORED BYTES: this prefix rests in every key a founding writes; it spells stored data, and a rename lands only through a re-founding.
export const REALM_STATE_ROLL_ACT = "working-removal:roll:";
/**
 * The act prefix of a from-now admission a realm working layer's owner derives from the closed heads it admits past: a working layer
 * founded `closed` before its realm bound it opens a `shareable` span for the roster under this act, the act naming those
 * heads (never a clock). A seat the realm seats verifies it as the roll's prefix counts: from the realm alone.
 */
// STORED BYTES: this prefix rests in every key a founding writes; it spells stored data, and a rename lands only through a re-founding.
export const REALM_ADMISSION_ACT = "working-admission:from-now:";

export interface MintOutcome { readonly keyVersion: KeyVersionId; readonly founding: BagLocator; readonly unserved: readonly ReaderId[] }

// ── The memory section ──────────────────────────────────────────────────────────────────────────
/** One version a memory section carries, as a cut names it for a person: no key. */
export interface MemoryHolding { readonly bagId: string; readonly founding: BagLocator; readonly keyVersion: KeyVersionId }
/** What the import door answers for one entry. Each entry draws exactly one. */
export const MEMORY_OUTCOMES = [
  "imported",               // the entry passed every check and landed: a record, then a lockbox for this seat
  "held",                   // this vessel already counts and holds that version: nothing changed
  "key-forged",             // the key does not recompute to the version id its entry names, under the bag it names
  "record-unverified",      // no key version record under that locator and id verifies under the key
  "version-conflicted",     // two unlike verified records stand under that id, or the lineage holds it conflicted
  "transition-uncounted",   // the record verifies, and the lineage does not count the version on this vessel's evidence
] as const;
export type MemoryOutcome = (typeof MEMORY_OUTCOMES)[number];
export interface MemoryImportResult {
  readonly bagId:      string;
  readonly keyVersion: string;
  readonly outcome:    MemoryOutcome;
  /** Another module's own refusal name, never a key: what stopped a record or a transition. */
  readonly cause?:     string;
}
/** The fresh base a new span opens on: a document of present values alone, as the document store cut it. */
export interface FreshBase {
  readonly plaintext: Uint8Array;
  /** The checkpoint's logical reference inside the bag: 64 lower-case hex. */
  readonly ref:       string;
  /** The base's causal frontier, in the document engine's own ids. */
  readonly frontier:  readonly string[];
}
/** One value a write batch seals into a bag's document store. */
export interface DocumentValue {
  readonly role:      "change" | "checkpoint";
  /** The value's logical reference inside the bag: a change's id, a checkpoint's id, as 64 lower-case hex. */
  readonly ref:       string;
  /** A change: the addresses of the values that hold its causal parents. A checkpoint: the addresses it covers. */
  readonly parents:   readonly SealedAddress[];
  readonly plaintext: Uint8Array;
  /** A checkpoint: its causal frontier, in the document engine's own ids. */
  readonly frontier?: readonly string[];
}
export interface SealedValues {
  readonly keyVersion:  KeyVersionId;
  readonly founding:    BagLocator;
  /** The one manifest this batch signed. */
  readonly manifest:    RecordId;
  readonly values:      readonly { readonly role: DocumentValue["role"]; readonly ref: string; readonly address: SealedAddress }[];
  /** The checkpoint record each checkpoint of the batch signed. */
  readonly checkpoints: readonly RecordId[];
  readonly founded?:    MintOutcome;
  readonly joined?:     MintOutcome;
}
/** One opened document value, with the face whose session signed the manifest that authorized it. */
export interface OpenedValue {
  readonly plaintext:  Uint8Array;
  readonly keyVersion: KeyVersionId;
  readonly address:    SealedAddress;
  /** The proof subject of the manifest's writer at its own anchor (`recordWriterSubject`). */
  readonly writer:     string;
  /** The change's own writer, as the manifest names it under its signature: `session:<session key>` or `peer:<actor>`. */
  readonly changeWriter: string;
}
/** The writer a manifest names where the signing session made the change itself. */
const sessionWriter = (signer: RecordSigner): string => `session:${signer.certificate.sessionKey}`;
const HEX64 = /^[0-9a-f]{64}$/;
/** The longest peer name a seal takes: `peer:` and this many characters sit within the manifest writer's own bound. */
export const PEER_WRITER_BOUND = 500;
const sortedText = (values: readonly string[]): string[] => [...new Set(values)].sort(ascending);
/** A batch reads whole, or names nothing: every value a change or a checkpoint, its reference hex, its parents addresses. */
function readDocumentValues(values: unknown): DocumentValue[] | null {
  if (!Array.isArray(values) || values.length === 0) return null;
  const out: DocumentValue[] = [];
  for (const value of values as DocumentValue[]) {
    if (typeof value !== "object" || value === null || (value.role !== "change" && value.role !== "checkpoint")) return null;
    if (typeof value.ref !== "string" || !HEX64.test(value.ref) || !(value.plaintext instanceof Uint8Array) || !Array.isArray(value.parents)) return null;
    const parents = value.parents.map(readSealedAddress);
    if (parents.some((one) => one === null)) return null;
    const frontier = value.frontier ?? [];
    if (!Array.isArray(frontier) || frontier.some((id) => typeof id !== "string" || id.length === 0)) return null;
    out.push({ role: value.role, ref: value.ref, parents: sortedText(parents as SealedAddress[]) as SealedAddress[], plaintext: value.plaintext, frontier: sortedText(frontier) });
  }
  return out;
}
function readFreshBase(value: unknown): FreshBase | null {
  if (typeof value !== "object" || value === null) return null;
  const { plaintext, ref, frontier } = value as FreshBase;
  if (!(plaintext instanceof Uint8Array) || typeof ref !== "string" || !HEX64.test(ref) || !Array.isArray(frontier)) return null;
  if (frontier.some((id) => typeof id !== "string" || id.length === 0)) return null;
  return { plaintext, ref, frontier: sortedText(frontier) };
}

/** A replacement a roll's successor re-sealed: the new body, the manifest that names it, and the re-seal record it signed. */
export interface ResealedBlob {
  readonly body:     SealedPrivateBody;
  readonly manifest: RecordId;
  readonly reseal:   RecordId;
  /** The version the replaced value sealed under. */
  readonly replaced: KeyVersionId;
  readonly founding: BagLocator;
  /** The join of the heads the replacement wrote under, where one minted for it. */
  readonly joined?:  MintOutcome;
}
/** What a reader judges of one re-seal record it holds: its bindings' verdict, or the refusal its reading met. */
export type ResealJudgement = { readonly id: RecordId } & (ResealVerdict | { readonly verdict: "refused"; readonly refusal: ReadRecordRefusalName });

export interface SealedBlob extends MintlessSeal { readonly founded?: MintOutcome; readonly joined?: MintOutcome }
interface MintlessSeal { readonly body: SealedPrivateBody; readonly manifest: RecordId; readonly founding: BagLocator }

// ── Internals ───────────────────────────────────────────────────────────────────────────────────
interface Line {
  readonly locator:  BagLocator;
  lineage:           KeyLineage;
  /** Every key a lockbox delivered for this founding, counted or not. */
  readonly keys:     Map<KeyVersionId, ContentKey>;
  /** The verified record of each counted version, and the bytes it travels as. */
  readonly records:  Map<KeyVersionId, VerifiedRecord<"key-version">>;
  readonly carried:  Map<KeyVersionId, SealedRecord<"key-version">>;
  readonly why:      Map<KeyVersionId, string>;
  readonly manifests: Map<RecordId, VerifiedRecord<"manifest">>;
  /** The heads of each version's manifests, once a seal asked: the verified manifests no other verified manifest
   *  cites. A reading taken afresh (an arrival, a chain) starts with none and counts them once.
   *  THE INVARIANT: a manifest reaches this vessel's rest by two doors only. Its own seal moves the counted heads
   *  (`#rested`); a foreign one arrives through `receive()`, which takes the reading afresh, so the heads start empty and
   *  count from rest at the next seal. No third door writes a manifest, so the cache never stands stale; a new door
   *  MUST do one of the two (sealed-doc-store test H1 holds the arrival leg). */
  readonly heads:    Map<KeyVersionId, Set<RecordId>>;
  /** Beside each counted heads set: the manifests the count read and refused (no verified manifest cites them), and
   *  the names of the index lines that rested under the version when the count stood. Both ride the heads note
   *  (`#notedHeads`). */
  readonly refused:  Map<KeyVersionId, Set<RecordId>>;
  readonly indexLines:     Map<KeyVersionId, Set<string>>;
  /** A removal version stands in this founding's rest, verified under its own key, whether or not this reader's
   *  evidence counted it: the seat rolled here once (`holdsRemoval`). */
  rolled?: boolean;
}
interface Bag { readonly bagId: string; readonly lines: Map<BagLocator, Line> }

/** The holder took no reading: its standing names no chain yet (no session asked). Nothing read, nothing settled. */
export class ChainAbsent extends Error {
  override readonly name = "ChainAbsent";
  constructor() { super("content-key holder: no chain stands yet (no session asked), so the holder reads no record and settles no roll"); }
}

const ascending = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** How many manifests a walk over the shelf verifies between two host-task yields. A count, never a clock. */
const WALK_STRIDE = 64;
/** The copies one pass over the manifest shelf carries, by id: every copy under one id shares its clear part, so its
 *  founding and version. A walk verifies from these and never asks the store for one id again (an ask that lists the
 *  shelf under a prefix: once per manifest, a walk quadratic in the shelf). */
function copiesById(resting: readonly SealedRecord<"manifest">[]): Map<RecordId, SealedRecord<"manifest">[]> {
  const out = new Map<RecordId, SealedRecord<"manifest">[]>();
  for (const carried of resting) {
    const id = recordIdOf("manifest", carried.body);
    const copies = out.get(id);
    if (copies === undefined) out.set(id, [carried]); else copies.push(carried);
  }
  return out;
}
/** Does a line stand on the same footing as the line an earlier reading counted: the same keys, byte for byte, the same
 *  counted versions under the same records, the same roll? Then every manifest the earlier reading verified under it
 *  verifies alike, and only the writer's standing may read otherwise. */
function sameFooting(was: Line, now: Line): boolean {
  if (was.keys.size !== now.keys.size || was.records.size !== now.records.size || (was.rolled === true) !== (now.rolled === true)) return false;
  for (const [version, key] of now.keys) {
    const held = was.keys.get(version);
    if (held === undefined || held.length !== key.length || held.some((byte, at) => byte !== key[at])) return false;
  }
  for (const [version, record] of now.records) if (was.records.get(version)?.id !== record.id) return false;
  return true;
}
const refuse = (refusal: HolderRefusalName, cause?: string): HolderRefusal => (cause === undefined ? { refusal } : { refusal, cause });
const isRefusal = (value: object): value is HolderRefusal => "refusal" in value;
const bare = (reader: string): string => reader.trim().toLowerCase().replace(/^0x/, "");
const ownNote = (what: string, ...parts: readonly string[]): string => `${what}.${hex(sha256(utf8Bytes(parts.join("\n"))))}`;
const said = (err: unknown): string => (err instanceof Error ? err.message : String(err));
/** The vessel's own note for one bag and one reader whose seat a roll named. Its name and its bytes read opaque:
 *  a digest of the bag and the reader names it, and it holds a digest of each raise that roll answered. */
const leftNote = (bagId: string, reader: string): string => ownNote("left", bagId, reader);
const digestsOf = (note: Uint8Array | null): string[] => {
  if (note === null || note.length % 32 !== 0) return [];
  const out: string[] = [];
  for (let at = 0; at < note.length; at += 32) out.push(hex(note.subarray(at, at + 32)));
  return out;
};

/** THE HEADS NOTE of one founding and one key version: the heads a count stood on, the manifests it refused, and a
 *  digest of the index line names that rested under the version then, under a tag keyed to the version's content key
 *  (`headsNoteTagOf`). Its name reads opaque (a digest of the founding and the version). It caches and authorizes
 *  nothing: a note whose tag fails reads as none, every id it names verifies again before it counts, and any doubt
 *  walks the shelf. */
interface HeadsNote { readonly indexLines: string; readonly heads: readonly RecordId[]; readonly refused: readonly RecordId[] }
const headsNote = (locator: BagLocator, keyVersion: KeyVersionId): string => ownNote("heads", locator, keyVersion);
/** The bytes that clear a heads note: an own note's latest write replaces, and empty bytes read as no note. */
const NO_NOTE = new Uint8Array(0);
/** The digest of a line set: its names sorted, one to a line. Only the exact set reads the same. */
const linesDigestOf = (names: Iterable<string>): string => hex(sha256(utf8Bytes([...names].sort().join("\n"))));
const EMPTY_LINES = linesDigestOf([]);
/** The index line names a manifest rests: each carries the manifest's id, so none repeats another's. */
const lineNamesOf = (manifest: VerifiedRecord<"manifest">): string[] => indexEntriesOf(manifest).map(indexEntryNameOf);
const headsNoteBody = (note: HeadsNote): Uint8Array =>
  utf8Bytes(JSON.stringify({ heads: [...note.heads].sort(ascending), refused: [...note.refused].sort(ascending), indexLines: note.indexLines }));
function encodeHeadsNote(note: HeadsNote, key: ContentKey, locator: BagLocator, keyVersion: KeyVersionId): Uint8Array {
  const body = headsNoteBody(note);
  return utf8Bytes(JSON.stringify({ heads: [...note.heads].sort(ascending), refused: [...note.refused].sort(ascending), indexLines: note.indexLines, tag: headsNoteTagOf(key, locator, keyVersion, body) }));
}
/** A heads note that reads whole and carries its own tag; null for anything else. A note that names neither a head nor a
 *  refusal over lines that rest names no count a walk could stand, and reads as none. */
function readHeadsNote(bytes: Uint8Array | null, key: ContentKey, locator: BagLocator, keyVersion: KeyVersionId): HeadsNote | null {
  if (bytes === null || bytes.length === 0) return null;
  let raw: unknown;
  try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch { return null; }
  if (typeof raw !== "object" || raw === null) return null;
  const { indexLines, heads, refused, tag } = raw as Record<string, unknown>;
  const ids = (value: unknown): RecordId[] | null =>
    Array.isArray(value) && value.every((id) => readRecordId(id) !== null) ? [...new Set(value as RecordId[])] : null;
  const h = ids(heads), r = ids(refused);
  if (typeof indexLines !== "string" || !/^[0-9a-f]{64}$/.test(indexLines) || typeof tag !== "string" || !/^[0-9a-f]{64}$/.test(tag) || h === null || r === null) return null;
  const note: HeadsNote = { indexLines, heads: h, refused: r };
  if (!constantTimeBytesEqual(hexToBytes(tag), hexToBytes(headsNoteTagOf(key, locator, keyVersion, headsNoteBody(note))))) return null;
  if (h.length === 0 && r.length === 0 && indexLines !== EMPTY_LINES) return null;
  return note;
}

/** The one content-key holder of an unlocked vessel. */
export class ContentKeyHolder {
  readonly #ports: ContentKeyHolderPorts;
  #bags: Map<string, Bag> | null = null;
  /** The chain the cached reading was taken under (`WriterStanding.chainOf`). */
  #bagsChain: string | null | undefined = undefined;
  /** The register set the cached reading was taken under (`WriterStanding.registeredOf`). */
  #bagsRegistered: string | undefined = undefined;
  #locked = false;
  #turn: Promise<unknown> = Promise.resolve();

  constructor(ports: ContentKeyHolderPorts) { this.#ports = ports; }

  get locked(): boolean { return this.#locked; }

  /** Overwrite every key, forget every reading, and refuse every later ask. */
  lock(): void {
    this.#locked = true;
    for (const bag of this.#bags?.values() ?? []) for (const line of bag.lines.values()) {
      for (const key of line.keys.values()) key.fill(0);
      line.keys.clear(); line.records.clear(); line.carried.clear(); line.manifests.clear(); line.heads.clear(); line.refused.clear(); line.indexLines.clear(); line.why.clear();
    }
    this.#bags?.clear();
    this.#bags = null;
  }

  /** One act at a time: a mint, a seal and a reload never interleave. */
  #inTurn<T>(act: () => Promise<T | HolderRefusal>): Promise<T | HolderRefusal> {
    const run = this.#turn.then(async (): Promise<T | HolderRefusal> => {
      if (this.#locked) return refuse("holder-locked");
      try {
        const answer = await act();
        // A lock that landed while the act ran ends it: nothing it learned leaves.
        return this.#locked ? refuse("holder-locked") : answer;
      } catch (err) { return this.#locked ? refuse("holder-locked") : err instanceof ChainAbsent ? refuse("chain-absent") : refuse("store-failed", said(err)); }
    });
    this.#turn = run.catch(() => undefined);
    return run;
  }

  /** The one door to rest: a locked holder rests nothing further, at whichever write the lock lands before. */
  async #rest<T>(write: () => Promise<T>): Promise<T> {
    if (this.#locked) throw new Error("the holder locked before this write");
    return write();
  }

  /** Hand the walk's stretch back to the host, so the island answers its other asks; a lock that landed meanwhile ends
   *  the walk before it reads on. */
  async #yieldHost(): Promise<void> {
    await (this.#ports.yieldHost ?? yieldToHost)();
    if (this.#locked) throw new Error("the holder locked while it walked the manifest shelf");
  }

  // ── The reading: lockboxes, then records ──────────────────────────────────────────────────────
  async #loaded(): Promise<Map<string, Bag>> {
    // NO CHAIN, NO READING. Under a standing whose chain does not stand yet, every record reads as no writer's, so a
    // reading taken then would found rivals and settle rolls as unfounded. The holder refuses to read, and a reading
    // taken under one chain gives way when another stands.
    // THE REGISTER SET DECIDES WHO WRITES TOO: a founding record reads `writer-not-capable` over a bag the face has not
    // registered, so a reading taken under one register set gives way when the set reads otherwise, and a bag the face
    // registers after the reading founds at the next ask. A reload reads rest alone: nothing a caller booked rides on it.
    const chain = this.#ports.standing.chainOf?.();
    if (chain === null) throw new ChainAbsent();
    if (this.#bags !== null && this.#bagsChain === chain && this.#bagsRegistered === this.#ports.standing.registeredOf?.()) return this.#bags;
    return this.#reload();
  }

  /** Does the standing read writers under a chain now? A holder whose standing names none takes no reading. */
  #chainStands(): boolean { return this.#ports.standing.chainOf?.() !== null; }

  /** Does any lockbox at rest open for this seat? It reads no record, so it needs no chain; each key it opens it
   *  overwrites at once. A seat that opens none holds no key under any chain. */
  async #opensAnyLockbox(): Promise<boolean> {
    const { store, shore } = this.#ports;
    for (const lockbox of await store.lockboxes()) {
      const opened = await openLockbox({ lockbox, shore });
      if ("payload" in opened) { opened.payload.key.fill(0); return true; }
    }
    return false;
  }

  /**
   * Read rest afresh: open every lockbox this seat opens, then count every record under the key it delivered.
   *
   * A LINE ON THE SAME FOOTING KEEPS WHAT IT VERIFIED. Where a founding's keys and counted records read as the earlier
   * reading's did (`sameFooting`), the manifests that reading verified carry over, each asked its writer's standing again
   * where the chain or the register set moved (`writerStandsStill`). The counted heads carry too, while the standing
   * stands still and no manifest arrived (`arrived`): a manifest whose writer stood for nothing under the standing the
   * earlier reading took may stand under this one, and an arrival may sit anywhere in the ledger, so either takes the
   * count afresh at the next seal, from one pass over the shelf.
   */
  async #reload(arrived = false): Promise<Map<string, Bag>> {
    const { store, shore } = this.#ports;
    // The chain this reading is taken under: a reading taken under none (a vessel ask before any session) gives way
    // at the first `#loaded` once a chain stands.
    const chain = this.#ports.standing.chainOf?.();
    const registered = this.#ports.standing.registeredOf?.();
    const bags = new Map<string, Bag>();
    const forget = (): void => { for (const bag of bags.values()) for (const line of bag.lines.values()) for (const key of line.keys.values()) key.fill(0); };
    try {
      for (const lockbox of await store.lockboxes()) {
        const opened = await openLockbox({ lockbox, shore });
        if (!("payload" in opened)) continue;
        const { bagId, locator, keyVersion, key, chain } = opened.payload;
        let bag = bags.get(bagId);
        if (!bag) { bag = { bagId, lines: new Map() }; bags.set(bagId, bag); }
        let line = bag.lines.get(locator);
        if (!line) { line = { locator, lineage: KeyLineage.empty(), keys: new Map(), records: new Map(), carried: new Map(), why: new Map(), manifests: new Map(), heads: new Map(), refused: new Map(), indexLines: new Map() }; bag.lines.set(locator, line); }
        if (line.keys.has(keyVersion)) key.fill(0); else line.keys.set(keyVersion, key);
        // A CHAINED BOX (a span declared shareable) delivers each earlier key of its span too: the records count each alike.
        for (const link of chain ?? []) { if (line.keys.has(link.keyVersion)) link.key.fill(0); else line.keys.set(link.keyVersion, link.key); }
      }
      const records = await store.records("key-version");
      for (const bag of bags.values()) {
        const evidence = await this.#ports.evidenceOf(bag.bagId);
        for (const line of bag.lines.values()) this.#count(bag, line, records, evidence);
      }
    } catch (err) { forget(); throw err; }
    if (this.#locked) { forget(); throw new Error("the holder locked while it read its lockboxes"); }
    const standingMoved = this.#bags === null || chain !== this.#bagsChain || registered !== this.#bagsRegistered;
    for (const bag of bags.values()) for (const line of bag.lines.values()) {
      const was = this.#bags?.get(bag.bagId)?.lines.get(line.locator);
      if (was === undefined || !sameFooting(was, line)) continue;
      for (const [id, manifest] of was.manifests) {
        if (standingMoved && !writerStandsStill(manifest, { bagId: bag.bagId, standing: this.#ports.standing, followsRemoval: this.#follows })) continue;
        line.manifests.set(id, manifest);
      }
      if (!standingMoved && !arrived) for (const [version, heads] of was.heads) {
        line.heads.set(version, new Set(heads));
        line.refused.set(version, new Set(was.refused.get(version) ?? []));
        if (was.indexLines.has(version)) line.indexLines.set(version, new Set(was.indexLines.get(version)!));
      }
    }
    // Keys the earlier reading held leave with it.
    for (const bag of this.#bags?.values() ?? []) for (const line of bag.lines.values()) for (const key of line.keys.values()) key.fill(0);
    this.#bags = bags;
    this.#bagsChain = chain;
    this.#bagsRegistered = registered;
    return bags;
  }

  /** Count one founding's records, parents before children, until a pass counts none. */
  #count(bag: Bag, line: Line, records: readonly SealedRecord<"key-version">[], evidence: BagEvidence): void {
    const reader = (key: ContentKey) => ({ bagId: bag.bagId, locator: line.locator, key, standing: this.#ports.standing, followsRemoval: this.#follows, ...(this.#ports.apart ? { apart: this.#ports.apart } : {}) });
    // Verify each record once, under the key its own lockbox delivered.
    const pending: { carried: SealedRecord<"key-version">; verified: VerifiedRecord<"key-version"> }[] = [];
    for (const carried of records) {
      if (carried.body.bag !== line.locator) continue;
      const key = line.keys.get(carried.body.keyVersion);
      if (key === undefined) continue;
      const read = readRecord("key-version", carried, reader(key));
      if (!("record" in read)) { line.why.set(carried.body.keyVersion, read.cause ? `${read.refusal}:${read.cause}` : read.refusal); continue; }
      // A founding's locator must recompute from the founding key: no founding borrows another's name.
      if (read.record.private.cause.kind === "founding" && bagLocatorOf(key, bag.bagId) !== line.locator) { line.why.set(carried.body.keyVersion, "founding-locator-mismatch"); continue; }
      if (read.record.private.cause.kind === "removal") line.rolled = true;
      pending.push({ carried, verified: read.record });
    }
    // Two unlike verified facts under one id refuse both BEFORE any transition counts. A record that fails this
    // reader's evidence still conflicts: no ledger and no arrival order picks between the two.
    const stated = new Map<KeyVersionId, KeyVersionFact>();
    const unlike = new Set<KeyVersionId>();
    for (const { verified } of pending) {
      const fact = factOfRecord(verified);
      const first = stated.get(fact.keyVersion);
      if (first === undefined) stated.set(fact.keyVersion, fact);
      else if (!sameFact(first, fact)) unlike.add(fact.keyVersion);
    }
    // Neither record of such a pair reaches the count, so no version that cites the id finds it standing.
    for (let i = pending.length - 1; i >= 0; i--) if (unlike.has(pending[i]!.verified.body.keyVersion)) pending.splice(i, 1);
    let lineage = KeyLineage.empty();
    for (let moved = true; moved && pending.length > 0;) {
      moved = false;
      for (let i = 0; i < pending.length; i++) {
        const { carried, verified } = pending[i]!;
        const version = verified.body.keyVersion;
        const fact = factOfRecord(verified);
        const heldParents = new Map<KeyVersionId, ContentKey>();
        for (const parent of fact.parents) { const key = line.keys.get(parent); if (key !== undefined) heldParents.set(parent, key); }
        const unheld = fact.parents.filter((parent) => !heldParents.has(parent));
        // Each cause answers to this reader's OWN evidence. A join proves under each parent this reader holds,
        // and with none held it proves nothing: no record another writer signed stands in for a proof.
        const result = lineage.count(fact, {
          raiseCounts: (act) => evidence.raiseCounts(act, { certificate: verified.certificate }),
          admissionVerifies: (act) => evidence.admissionVerifies(act, { parents: fact.parents, history: fact.history, certificate: verified.certificate }),
          joinProven: () => joinProven(verified, heldParents),
        }, unheld);
        if ("lineage" in result) {
          lineage = result.lineage;
          line.records.set(version, verified); line.carried.set(version, carried); line.why.delete(version);
        } else {
          // No conflict reaches this count: every unlike pair left `pending` above.
          line.why.set(version, result.refusal);
          if (result.refusal === "parent-unknown") continue;   // a parent may count later in this pass
        }
        pending.splice(i, 1); i -= 1; moved = true;
      }
    }
    // The lineage holds each such id conflicted from here on, and the conflict shows at every door.
    for (const version of unlike) { lineage = lineage.conflict(version); line.why.set(version, "version-conflict"); }
    // A version that left the standing readings (a conflict in its past) leaves the records with it.
    for (const version of [...line.records.keys()]) if (!lineage.has(version)) { line.records.delete(version); line.carried.delete(version); line.why.set(version, "version-conflict"); }
    line.lineage = lineage;
  }

  /** THE LINEAGE A STANDING READS (`WriterStanding.holdsWrite`): does `keyVersion` descend from a successor minted for the
   *  removal `act`, in whichever founding this vessel counted it? A version no founding counted yet follows none. */
  readonly #follows = (keyVersion: KeyVersionId, act: string): boolean => {
    for (const bag of this.#bags?.values() ?? []) for (const line of bag.lines.values()) if (line.lineage.has(keyVersion)) return line.lineage.followsRemoval(keyVersion, act);
    return false;
  };

  /** The versions of one founding this vessel may seal or open under: counted, with the key in hand. */
  #usable(line: Line): Set<KeyVersionId> {
    return new Set([...line.keys.keys()].filter((version) => line.lineage.has(version)));
  }
  async #noteHead(line: Line, head: KeyVersionId): Promise<void> { await this.#ports.store.noteOwn(`write-head.${line.locator}`, hexToBytes(head)); }
  async #lastHead(line: Line): Promise<KeyVersionId | null> {
    const note = await this.#ports.store.own(`write-head.${line.locator}`);
    return note === null ? null : readKeyVersionId(hex(note));
  }
  /** The founding this vessel writes under: the only one, or the one it wrote under. */
  async #writeLine(bag: Bag | undefined): Promise<Line | HolderRefusal> {
    const lines = [...(bag?.lines.values() ?? [])].filter((line) => !line.lineage.unfounded);
    if (lines.length === 0) return refuse("bag-unfounded");
    if (lines.length === 1) return lines[0]!;
    const written: Line[] = [];
    for (const line of lines) if ((await this.#lastHead(line)) !== null) written.push(line);
    return written.length === 1 ? written[0]! : refuse("founding-forked");
  }

  // ── Mints ─────────────────────────────────────────────────────────────────────────────────────
  /** Mint one version: wrap, rest the lockbox, sign, verify, count, rest the record. `drawn` hands in a key
   *  the caller already drew (a founding derives its locator from it); the mint owns it from then on. */
  async #mint(bag: Bag, line: Line, plan: KeyRollPlan, signer: RecordSigner, leaveOut: readonly ReaderId[], drawn?: ContentKey): Promise<MintOutcome | HolderRefusal> {
    const { store, shore, random } = this.#ports;
    const key = drawn ?? mintContentKey(random);
    let kept = false;
    try {
      const keyVersion = keyVersionIdOf(key, bag.bagId);
      const fact = factOfPlan(plan, keyVersion);
      // A version that opens a span on a from-now admission takes a fresh base first: the admitting vessel
      // answers for that base before any lockbox for the version wraps.
      let base: FreshBase | null = null;
      if (plan.cause.kind === "admission") {
        base = this.#ports.freshBase === undefined ? null : this.#freshOrNull(readFreshBase(await this.#ports.freshBase({ bagId: bag.bagId, founding: line.locator, keyVersion })));
        if (base === null) return refuse("fresh-base-unavailable");
      }
      const out = new Set(leaveOut.map(bare));
      const readers = (await this.#ports.readersOf(bag.bagId)).filter((reader) => !out.has(bare(reader)));
      if (this.#locked) return refuse("holder-locked");
      // EACH NEW LOCKBOX CHAINS THE PREVIOUS KEYS of a span declared shareable (Keyhive's Envelope idea): a version that
      // continues such a span carries every earlier key of it this vessel holds, so a late reader needs the head's box alone.
      const chain = (await this.#ports.chainsKeys?.(bag.bagId)) === true ? this.#chainOf(line, fact.span === keyVersion ? null : fact.span, keyVersion) : [];
      const wrapped = await wrapLockbox({ payload: { bagId: bag.bagId, locator: line.locator, keyVersion, key, ...(chain.length > 0 ? { chain } : {}) }, readers, shore, ...(random ? { random } : {}) });
      if (!("lockbox" in wrapped)) return refuse("wrap-failed", wrapped.cause ?? wrapped.refusal);
      await this.#rest(() => store.putLockbox(wrapped.lockbox));
      if ((await this.#ports.realmRemovals?.(bag.bagId)) != null) await this.#noteServed(line, keyVersion, wrapped.served);
      const body: KeyVersionBody = { bag: line.locator, keyVersion, parents: fact.parents, span: fact.span };
      const joinProofs = plan.cause.kind === "join" ? fact.parents.map((parent) => joinProofOf(line.keys.get(parent)!, keyVersion)) : [];
      const secret: KeyVersionPrivate = { cause: plan.cause, history: plan.history, joinProofs, unserved: [...new Set(wrapped.unreached.map(bare))].sort(ascending) };
      const signed = await this.#sign("key-version", body, secret, bag.bagId, line.locator, key, signer);
      if (isRefusal(signed)) return signed;
      const heldParents = new Map(fact.parents.map((parent) => [parent, line.keys.get(parent)!] as const));
      const evidence = await this.#ports.evidenceOf(bag.bagId);
      const counted = line.lineage.count(factOfRecord(signed.verified), {
        raiseCounts: (act) => evidence.raiseCounts(act, { certificate: signed.verified.certificate }),
        admissionVerifies: (act) => evidence.admissionVerifies(act, { parents: fact.parents, history: fact.history, certificate: signed.verified.certificate }),
        joinProven: () => joinProven(signed.verified, heldParents),
      });
      if (!("lineage" in counted)) return refuse("count-refused", counted.refusal);
      await this.#rest(() => store.putRecord(signed.carried));
      if (this.#locked) return refuse("holder-locked");
      line.lineage = counted.lineage;
      line.keys.set(keyVersion, key); kept = true;
      if (plan.cause.kind === "removal") line.rolled = true;
      line.records.set(keyVersion, signed.verified); line.carried.set(keyVersion, signed.carried);
      // THE SPAN OPENS ON ITS BASE: the key rests, so the base seals under it before any change can.
      if (base !== null) {
        const cut = await this.#restFreshBase(bag, line, keyVersion, key, fact.span, base, signer);
        if (cut !== true) return cut;
      }
      return { keyVersion, founding: line.locator, unserved: secret.unserved };
    } finally {
      if (!kept) key.fill(0);
    }
  }

  /** Sign one record and read it back as any reader would: a record its own writer cannot verify never rests. */
  async #sign<K extends RecordKind>(kind: K, body: RecordBodies[K], secret: RecordPrivates[K], bagId: string, locator: BagLocator, key: ContentKey, signer: RecordSigner):
    Promise<{ carried: SealedRecord<K>; verified: VerifiedRecord<K> } | HolderRefusal> {
    const signed = await signRecord({ kind, body, private: secret, bagId, key, signer, ...(this.#ports.random ? { random: this.#ports.random } : {}) });
    if (!("record" in signed)) return refuse("record-refused", signed.cause ? `${signed.refusal}:${signed.cause}` : signed.refusal);
    const read = readRecord(kind, signed.record, { bagId, locator, key, standing: this.#ports.standing, followsRemoval: this.#follows, ...(this.#ports.apart ? { apart: this.#ports.apart } : {}) });
    if (!("record" in read)) return refuse("record-refused", read.cause ? `${read.refusal}:${read.cause}` : read.refusal);
    return { carried: signed.record, verified: read.record };
  }

  /** Seal a from-now admission's fresh base under the version just counted: the value, its `fresh` checkpoint record
   *  and the manifest that names it, each at rest before the version serves any change. */
  async #restFreshBase(bag: Bag, line: Line, keyVersion: KeyVersionId, key: ContentKey, span: KeyVersionId, base: FreshBase, signer: RecordSigner): Promise<true | HolderRefusal> {
    const { store, random } = this.#ports;
    const context: SealContext = { bagId: bag.bagId, keyVersion, role: "checkpoint", logicalRef: hexToBytes(base.ref) };
    const sealed = sealChunk({ key, context, plaintext: base.plaintext, ...(random ? { random } : {}) });
    if (!("chunk" in sealed)) return refuse("seal-refused", sealed.refusal);
    const checkpoint: CheckpointBody = { bag: line.locator, keyVersion, span, base: "fresh", address: sealed.chunk.address, covers: [] };
    const record = await this.#sign("checkpoint", checkpoint, { frontier: [...base.frontier] }, bag.bagId, line.locator, key, signer);
    if (isRefusal(record)) return record;
    const manifest: ManifestBody = { bag: line.locator, keyVersion, parents: [], entries: [{ role: "checkpoint", address: sealed.chunk.address, locator: entryLocatorOf(key, context), parents: [] }] };
    const named = await this.#sign("manifest", manifest, { writer: sessionWriter(signer) }, bag.bagId, line.locator, key, signer);
    if (isRefusal(named)) return named;
    // THE CHECKPOINT RECORD RESTS LAST (P2-6): the base's standing reads that record, so it stands only once its value,
    // its manifest and their index lines rest; a stop before it leaves the base unstood, and the repair cuts it afresh.
    await this.#rest(() => this.#ports.values.write(sealed.chunk.address, sealed.chunk.sealed));
    await this.#noteAhead(line, named.verified);
    const id = await this.#rest(() => store.putRecord(named.carried));
    await this.#rest(() => store.putIndexEntries(indexEntriesOf(named.verified)));
    this.#rested(line, id, named.verified);
    await this.#rest(() => store.putRecord(record.carried));
    return true;
  }

  /** Does the span `head` sits in stand on its fresh base, where an admission opened it? A span its founding, a
   *  removal or a join of one span opened needs none. The base stands where a `fresh` checkpoint record of the span's
   *  opener verifies under the opener's key and its value rests. */
  async #freshBaseStands(bag: Bag, line: Line, head: KeyVersionId): Promise<boolean> {
    const span = line.lineage.fact(head)?.span;
    const opener = span === undefined ? null : line.lineage.fact(span);
    if (span === undefined || opener === null || opener.cause.kind !== "admission") return true;
    const key = line.keys.get(span);
    if (key === undefined) return false;
    for (const carried of await this.#ports.store.records("checkpoint")) {
      const { body } = carried;
      if (body.bag !== line.locator || body.keyVersion !== span || body.span !== span || body.base !== "fresh") continue;
      const read = readRecord("checkpoint", carried, { bagId: bag.bagId, locator: line.locator, key, standing: this.#ports.standing, followsRemoval: this.#follows, ...(this.#ports.apart ? { apart: this.#ports.apart } : {}) });
      if ("record" in read && (await this.#ports.values.read(body.address)) !== null) return true;
    }
    return false;
  }

  /**
   * The parents a new manifest cites: the heads of what this vessel verified under one version of one founding, the
   * verified manifests no other verified manifest cites. Each head names its own parents, so the heads carry every
   * manifest the writer read, and a seal's work stays the same however long the ledger grows. The first seal of a
   * reading counts the heads from rest once; each manifest this vessel rests then moves them (`#rested`).
   *
   * THE COUNT VERIFIES FROM THE TOP DOWN, AND ONLY WHAT IT MUST. One pass over the shelf carries every copy by id, and
   * the clear parts name each manifest's parents, so the citations read without opening anything. A manifest a VERIFIED
   * manifest cites stands as no head whatever its own reading, so it never needs verifying here; a manifest that no
   * manifest cites, or whose every citer failed its reading, verifies, and stands a head where it holds. The ids hash
   * their parents, so the citations run acyclic and the walk ends. Over an honest ledger it verifies the heads alone; a
   * reading of every manifest at rest costs ~5.5 ms apiece, ~48 s over 8,797 manifests inside the island.
   *
   * THE NOTE COMES FIRST. A count rests its heads in the version's own note, and each manifest this vessel rests moves
   * it; a fresh reading reads the note and verifies the ids it names (`#notedHeads`), and walks only where the note
   * stands absent or in doubt. Even the one pass reads, parses and hashes every manifest's bytes: ~14 s over 102 MB.
   */
  async #cited(bag: Bag, line: Line, key: ContentKey, keyVersion: KeyVersionId): Promise<RecordId[]> {
    let heads = line.heads.get(keyVersion);
    const noted = heads === undefined ? await this.#notedHeads(bag, line, key, keyVersion) : null;
    if (noted !== null) {
      heads = new Set(noted.heads);
      line.heads.set(keyVersion, heads);
      line.refused.set(keyVersion, new Set(noted.refused));
      line.indexLines.set(keyVersion, noted.indexLines);
    }
    if (heads === undefined) {
      // ONE PASS: the copies the shelf's one listing carries verify here, by id, and no manifest asks the store again.
      const mine = new Map<RecordId, SealedRecord<"manifest">[]>();
      for (const [id, copies] of copiesById(await this.#ports.store.records("manifest"))) {
        const { body } = copies[0]!;
        if (body.bag === line.locator && body.keyVersion === keyVersion) mine.set(id, copies);
      }
      /** Per manifest: how many of its citers stand undecided, and whether a verified one cites it. */
      const citedBy = new Map<RecordId, { pending: number; byVerified: boolean }>();
      for (const copies of mine.values()) for (const parent of new Set(copies[0]!.body.parents)) {
        if (!mine.has(parent)) continue;
        const tally = citedBy.get(parent) ?? { pending: 0, byVerified: false };
        tally.pending += 1;
        citedBy.set(parent, tally);
      }
      const todo = [...mine.keys()].filter((id) => !citedBy.has(id)).sort(ascending);
      heads = new Set<RecordId>();
      const refused = new Set<RecordId>();
      let walked = 0;
      while (todo.length > 0) {
        const id = todo.pop()!;
        const copies = mine.get(id)!;
        if (++walked % WALK_STRIDE === 0) await this.#yieldHost();
        const manifest = await this.#manifest(bag, line, key, id, copies);
        if (manifest !== null) heads.add(id); else refused.add(id);
        for (const parent of new Set(copies[0]!.body.parents)) {
          const tally = citedBy.get(parent);
          if (tally === undefined) continue;
          tally.pending -= 1;
          if (manifest !== null) tally.byVerified = true;
          // Every citer failed its reading: the parent stands uncited by anything verified, so it reads in turn.
          else if (tally.pending === 0 && !tally.byVerified) todo.push(parent);
        }
      }
      line.heads.set(keyVersion, heads);
      line.refused.set(keyVersion, refused);
      // The note rests ahead of the manifest this count serves (`#noteAhead`).
      line.indexLines.set(keyVersion, new Set((await this.#ports.store.heldNames(line.locator, keyVersion)).indexLines));
    }
    return [...heads].sort(ascending);
  }

  /**
   * THE HEADS A NOTE NAMES, where every check holds; null sends the count to the walk. The note's tag verifies under the
   * version's content key (a hand that holds no key forges none), the names of the version's index lines digest to what
   * the note saw (every manifest rested under the version adds lines whose names carry its id, so a genuine earlier note
   * serves again only over its exact line set), every head it names verifies under this founding and version and no other
   * named head cites it, and every manifest it names refused still fails its reading (a standing that moved may admit
   * one, and then the heads move under it). The walk visits the heads and the refused alone, so a note whose every visit
   * reads alike stands for the walk. Whatever a note gets wrong sends the count to the walk; it never admits a manifest
   * that fails its reading, and no clock decides whether it serves.
   */
  async #notedHeads(bag: Bag, line: Line, key: ContentKey, keyVersion: KeyVersionId): Promise<{ readonly heads: readonly RecordId[]; readonly refused: readonly RecordId[]; readonly indexLines: Set<string> } | null> {
    const { store } = this.#ports;
    const note = readHeadsNote(await store.own(headsNote(line.locator, keyVersion)), key, line.locator, keyVersion);
    if (note === null) return null;
    const indexLines = new Set((await store.heldNames(line.locator, keyVersion)).indexLines);
    if (linesDigestOf(indexLines) !== note.indexLines) return null;
    const cited = new Set<RecordId>();
    for (const id of note.heads) {
      const manifest = await this.#manifest(bag, line, key, id);
      if (manifest === null || manifest.body.bag !== line.locator || manifest.body.keyVersion !== keyVersion) return null;
      for (const parent of manifest.body.parents) cited.add(parent);
    }
    if (note.heads.some((id) => cited.has(id))) return null;
    for (const id of note.refused) if ((await this.#manifest(bag, line, key, id)) !== null) return null;
    return { heads: note.heads, refused: note.refused, indexLines };
  }

  /**
   * THE NOTE RESTS AHEAD OF ITS MANIFEST: the heads and lines the version will hold once this manifest and its lines rest,
   * written before either does, or a clear where no count stands. Every stop between then reads as doubt: a manifest that
   * never rested fails the noted head's reading, and one whose lines never rested leaves a line set the note's digest never
   * saw; either sends the next count to the walk. A note that fails to rest leaves the seal standing: the lines the
   * manifest adds move the line set past the earlier note's, and the next count walks.
   */
  async #noteAhead(line: Line, manifest: VerifiedRecord<"manifest">): Promise<void> {
    const version = manifest.body.keyVersion;
    const heads = line.heads.get(version), indexLines = line.indexLines.get(version), key = line.keys.get(version);
    let bytes: Uint8Array = NO_NOTE;
    if (heads !== undefined && indexLines !== undefined && key !== undefined) {
      const after = new Set(heads);
      for (const parent of manifest.body.parents) after.delete(parent);
      after.add(manifest.id);
      const note = { indexLines: linesDigestOf(new Set([...indexLines, ...lineNamesOf(manifest)])), heads: [...after], refused: [...(line.refused.get(version) ?? [])] };
      bytes = encodeHeadsNote(note, key, line.locator, version);
    }
    try { await this.#rest(() => this.#ports.store.noteOwn(headsNote(line.locator, version), bytes)); }
    catch (err) { if (this.#locked) throw err; }
  }

  /** A manifest this vessel rested and verified: it joins the reading, and where the heads stand counted it takes the
   *  place of every head it cites, and its lines join the set the note digests (`#noteAhead` wrote that note already). */
  #rested(line: Line, id: RecordId, manifest: VerifiedRecord<"manifest">): void {
    line.manifests.set(id, manifest);
    const version = manifest.body.keyVersion;
    const heads = line.heads.get(version), indexLines = line.indexLines.get(version);
    if (heads === undefined || indexLines === undefined) { line.heads.delete(version); line.indexLines.delete(version); return; }
    for (const parent of manifest.body.parents) heads.delete(parent);
    heads.add(id);
    for (const name of lineNamesOf(manifest)) indexLines.add(name);
  }

  /** The earlier keys of a shareable span this vessel holds, for a box that chains them; none for a closed span or none named. */
  #chainOf(line: Line, span: KeyVersionId | null, except: KeyVersionId): { readonly keyVersion: KeyVersionId; readonly key: ContentKey }[] {
    if (span === null || line.lineage.historyOfSpan(span) !== "shareable") return [];
    return line.lineage.versionsOfSpan(span).filter((version) => version !== except && line.keys.has(version)).sort(ascending).map((version) => ({ keyVersion: version, key: line.keys.get(version)! }));
  }
  /** THE READERS A VERSION'S BOXES SERVED, as this vessel's own note (the roster's state-derived check reads it). Its name and
   *  its bytes read opaque: a digest of the founding and the version names it, and it holds a digest of each served reader. */
  async #noteServed(line: Line, keyVersion: KeyVersionId, served: readonly ReaderId[]): Promise<void> {
    const name = ownNote("served", line.locator, keyVersion);
    const known = new Set(digestsOf(await this.#ports.store.own(name)));
    const before = known.size;
    for (const reader of served) known.add(hex(sha256(utf8Bytes(bare(reader)))));
    if (known.size !== before) await this.#rest(() => this.#ports.store.noteOwn(name, hexToBytes([...known].sort(ascending).join(""))));
  }
  /** Did a box of `keyVersion` (this vessel's own wrap) serve `reader`? */
  async #served(line: Line, keyVersion: KeyVersionId, reader: ReaderId): Promise<boolean> {
    return digestsOf(await this.#ports.store.own(ownNote("served", line.locator, keyVersion))).includes(hex(sha256(utf8Bytes(bare(reader)))));
  }

  /**
   * THE ROLL THE ROSTER OWES, DERIVED FROM STATE: each removal the vessel's ledger counts for the bag whose reader a box of `head`
   * served, and that `head` follows no successor for. Where any stands, one successor mints for the head's span, every such
   * reader left out, and it becomes the head. Null: nothing owed. A vessel under its own shadow mints nothing.
   */
  async #rollForRoster(bag: Bag, line: Line, head: KeyVersionId, signer: RecordSigner): Promise<MintOutcome | HolderRefusal | null> {
    const removals = (await this.#ports.realmRemovals?.(bag.bagId)) ?? null;
    if (removals === null) return null;
    const owed: { act: string; reader: ReaderId }[] = [];
    for (const removal of removals) {
      if (line.lineage.followsRemoval(head, removal.act)) continue;
      if (await this.#served(line, head, removal.reader)) owed.push(removal);
    }
    // THE ROLL READS THE BOXES TOO: a reader a box of the head served that the roster leaves out owes a successor even where
    // no removal line names it (a revoke whose line never landed), so the roll never rests on a note alone.
    const acts = new Set(owed.map((o) => o.act));
    // Only the realm's founder derives it: a seated face's replica may read a seat it never ingested as absent.
    const gone = (await this.#ports.foundingOwnedElsewhere?.(bag.bagId)) == null ? await this.#goneReaders(bag.bagId, line, head) : [];
    if (gone.length > 0) {
      const act = `${REALM_STATE_ROLL_ACT}${hex(sha256(utf8Bytes(`${head}\n${gone.join("\n")}`)))}`;
      if (!line.lineage.followsRemoval(head, act)) acts.add(act);
    }
    if (acts.size === 0) return null;
    if (await this.#ports.ownEdgeShadowed(bag.bagId)) return refuse("own-edge-shadowed");
    const span = line.lineage.fact(head)!.span;
    const planned = planRemovalRolls(line.lineage, { acts: [...acts], held: this.#usable(line), ownEdgeShadowed: false });
    if (!("plans" in planned)) return refuse("count-refused", planned.refusal);
    const plan = planned.plans.find((one) => one.span === span);
    if (plan === undefined) return null;
    return this.#mint(bag, line, plan, signer, owed.map((o) => o.reader));
  }

  /** The digests of readers a box of `head` served that the roster's readers leave out, ascending. */
  async #goneReaders(bagId: string, line: Line, head: KeyVersionId): Promise<string[]> {
    const served = digestsOf(await this.#ports.store.own(ownNote("served", line.locator, head)));
    if (served.length === 0) return [];
    const standing = new Set((await this.#ports.readersOf(bagId)).map((reader) => hex(sha256(utf8Bytes(bare(reader))))));
    return served.filter((digest) => !standing.has(digest)).sort(ascending);
  }

  /** Found a bag: its first version, under a locator its own key derives. */
  async #found(bags: Map<string, Bag>, bagId: string, history: HistoryDeclaration, signer: RecordSigner): Promise<{ line: Line; minted: MintOutcome } | HolderRefusal> {
    const planned = planFounding(KeyLineage.empty(), history);
    if (!("plan" in planned)) return refuse("count-refused", planned.refusal);
    // A founding wraps a key for this vessel's own seat: a vessel under its own shadow founds nothing.
    if (await this.#ports.ownEdgeShadowed(bagId)) return refuse("own-edge-shadowed");
    const key = mintContentKey(this.#ports.random);
    const bag = bags.get(bagId) ?? { bagId, lines: new Map<BagLocator, Line>() };
    const line: Line = { locator: bagLocatorOf(key, bagId), lineage: KeyLineage.empty(), keys: new Map(), records: new Map(), carried: new Map(), why: new Map(), manifests: new Map(), heads: new Map(), refused: new Map(), indexLines: new Map() };
    const minted = await this.#mint(bag, line, planned.plan, signer, [], key);
    if (isRefusal(minted)) return minted;
    bag.lines.set(line.locator, line);
    bags.set(bagId, bag);
    return { line, minted };
  }

  /** The head this vessel seals under in one founding, joining sibling heads of one span where it holds them all. */
  async #head(bag: Bag, line: Line, signer: RecordSigner): Promise<{ head: KeyVersionId; joined?: MintOutcome } | HolderRefusal> {
    const usable = this.#usable(line);
    const last = await this.#lastHead(line);
    const choice = writeHead(line.lineage, usable, last ?? undefined);
    // A head already held: the seal draws no key and wraps for nobody, so it runs under the vessel's own
    // shadow. Each reader's own standing check judges the manifest it signs.
    if ("head" in choice) return { head: choice.head };
    if ("refusal" in choice) return refuse(choice.refusal);
    if ("ambiguous" in choice) return refuse("head-ambiguous");
    // Every head held: a capable writer joins them. Heads of unlike spans join onto a fresh base, which the
    // document store's own checkpoint supplies; here that join refuses by name.
    if (new Set(choice.joinOwed.map((head) => line.lineage.fact(head)!.span)).size > 1) return refuse("join-across-spans");
    if (await this.#ports.ownEdgeShadowed(bag.bagId)) return refuse("own-edge-shadowed");
    const planned = planJoin(line.lineage, { held: usable, historyForNewSpan: "closed", ownEdgeShadowed: false });
    if (!("plan" in planned)) return refuse("count-refused", planned.refusal);
    const joined = await this.#mint(bag, line, planned.plan, signer, []);
    return isRefusal(joined) ? joined : { head: joined.keyVersion, joined };
  }

  // ── Seal and open ─────────────────────────────────────────────────────────────────────────────
  /**
   * Seal one private body into its bag. A bag no key ever served gets founded first: `founding` declares the
   * span's history, and a founding with no declaration stands closed. The sealed value rests, then the
   * manifest that names it, then the index lines.
   */
  sealBlob(args: { readonly bagId: string; readonly plaintext: Uint8Array; readonly signer: RecordSigner | null; readonly founding?: { readonly history: HistoryDeclaration };
    /** The raises the vessel counted whose removal roll still owes this bag (sealed-store road, step 2: a removed
     *  device opens nothing a vessel seals after it counts the raise). The head this seal writes under must follow
     *  every one, or the seal refuses `roll-owed` and seals nothing. A founding takes no exemption: its first version
     *  follows no removal, so no bag founds while a raise in its scope stays owed. Read twice inside the holder's
     *  turn: before any key mints, and again at the commit point, after every signature and before the first byte
     *  rests, so a raise counted while the seal signed still refuses it. */
    readonly owedActs?: () => readonly string[] }): Promise<SealedBlob | HolderRefusal> {
    return this.#inTurn<SealedBlob>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if (args.signer === null) return refuse("signer-unavailable");
      const { store, random } = this.#ports;
      const placed = await this.#place(args.bagId, args.signer, args.founding, args.owedActs);
      if (isRefusal(placed)) return placed;
      const { bag, line, at, founded, owesRoll } = placed;
      const key = line.keys.get(at.head)!;
      const sealed = sealPrivateBody(args.plaintext, { bagId: args.bagId, key }, random);
      if (!("body" in sealed)) return refuse("seal-refused", sealed.refusal);
      const { body } = sealed;
      const context: SealContext = { bagId: args.bagId, keyVersion: at.head, role: "blob", logicalRef: hexToBytes(body.ref) };
      const manifest: ManifestBody = {
        bag: line.locator, keyVersion: at.head, parents: await this.#cited(bag, line, key, at.head),
        entries: [{ role: "blob", address: body.cid, locator: entryLocatorOf(key, context), parents: [] }],
      };
      const signed = await this.#sign("manifest", manifest, { writer: sessionWriter(args.signer) }, args.bagId, line.locator, key, args.signer);
      if (isRefusal(signed)) return signed;
      // THE COMMIT POINT. Every signature this seal waited on has landed; nothing of the value rests yet. A raise the
      // vessel counted meanwhile binds it here: the head must still follow every owed raise, or nothing rests.
      if (owesRoll()) return refuse("roll-owed");
      // A lock that landed while the manifest signed overwrote the key, so the record above never read back.
      await this.#rest(() => this.#ports.values.write(body.cid, body.ciphertext));
      await this.#noteAhead(line, signed.verified);
      const id = await this.#rest(() => store.putRecord(signed.carried));
      await this.#rest(() => store.putIndexEntries(indexEntriesOf(signed.verified)));
      await this.#rest(() => this.#noteHead(line, at.head));
      this.#rested(line, id, signed.verified);
      return { body, manifest: id, founding: line.locator, ...(founded ? { founded } : {}), ...(at.joined ? { joined: at.joined } : {}) };
    });
  }

  /** Where a seal writes: the founding (founding the bag first where none stands), the head, and the owed-roll check
   *  the seal reads again at its commit point. */
  async #place(bagId: string, signer: RecordSigner, founding: { readonly history: HistoryDeclaration } | undefined, owedActs: (() => readonly string[]) | undefined):
    Promise<{ bag: Bag; line: Line; at: { head: KeyVersionId; joined?: MintOutcome }; founded?: MintOutcome; owesRoll: () => boolean } | HolderRefusal> {
    const bags = await this.#loaded();
    let founded: MintOutcome | undefined;
    let line = await this.#writeLine(bags.get(bagId));
    if (isRefusal(line)) {
      if (line.refusal !== "bag-unfounded") return line;
      // A founding follows no removal: while a raise in the bag's scope stays owed, no first version mints.
      if ((owedActs?.() ?? []).length > 0) return refuse("roll-owed");
      // ONE FOUNDER PER REALM BAG: a seat that does not found this bag waits for the founder's lockbox, never mints a rival.
      const elsewhere = (await this.#ports.foundingOwnedElsewhere?.(bagId)) ?? null;
      if (elsewhere !== null) return refuse("founding-owned-elsewhere", elsewhere);
      const made = await this.#found(bags, bagId, founding?.history ?? "closed", signer);
      if (isRefusal(made)) return made;
      line = made.line; founded = made.minted;
    }
    const bag = bags.get(bagId)!;
    let at = await this.#head(bag, line, signer);
    if (isRefusal(at)) return at;
    // A ROLL DERIVES FROM STATE: a removed reader still holding the head's box owes a successor before anything seals.
    const rolled = await this.#rollForRoster(bag, line, at.head, signer);
    if (rolled !== null) { if (isRefusal(rolled)) return rolled; at = { head: rolled.keyVersion }; }
    const written = line;
    const owesRoll = (): boolean => (owedActs?.() ?? []).some((act) => !written.lineage.followsRemoval(at.head, act));
    if (owesRoll()) return refuse("roll-owed");
    return { bag, line, at, owesRoll, ...(founded ? { founded } : {}) };
  }

  /**
   * Seal one write batch of document values (changes and checkpoints) into its bag, under ONE manifest that cites
   * the heads of what this vessel verified under the same version. Each checkpoint also signs a `continuation`
   * checkpoint record naming what it covers. A span an admission opened takes no change until its fresh checkpoint
   * stands (`fresh-base-unavailable`). The values rest, then each checkpoint record, the manifest and its index lines.
   */
  sealValues(args: { readonly bagId: string; readonly values: readonly DocumentValue[]; readonly signer: RecordSigner | null;
    /** The actor of a peer's change the batch rests as received; absent: the signing session wrote it. */
    readonly peer?: string;
    readonly founding?: { readonly history: HistoryDeclaration }; readonly owedActs?: () => readonly string[] }): Promise<SealedValues | HolderRefusal> {
    return this.#inTurn<SealedValues>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      const values = readDocumentValues(args.values);
      if (values === null) return refuse("values-malformed");
      if (args.peer !== undefined && !(isWellFormedText(args.peer) && args.peer.length > 0 && args.peer.length <= PEER_WRITER_BOUND)) return refuse("values-malformed");
      if (args.signer === null) return refuse("signer-unavailable");
      const signer = args.signer;
      const { store, random } = this.#ports;
      const placed = await this.#place(args.bagId, signer, args.founding, args.owedActs);
      if (isRefusal(placed)) return placed;
      const { bag, line, at, founded, owesRoll } = placed;
      if (!(await this.#freshBaseStands(bag, line, at.head))) return refuse("fresh-base-unavailable");
      const key = line.keys.get(at.head)!;
      const span = line.lineage.fact(at.head)!.span;
      const sealed: { value: DocumentValue; address: SealedAddress; bytes: Uint8Array }[] = [];
      const entries: ManifestEntry[] = [];
      for (const value of values) {
        const context: SealContext = { bagId: args.bagId, keyVersion: at.head, role: value.role, logicalRef: hexToBytes(value.ref) };
        const out = sealChunk({ key, context, plaintext: value.plaintext, ...(random ? { random } : {}) });
        if (!("chunk" in out)) return refuse("seal-refused", out.refusal);
        sealed.push({ value, address: out.chunk.address, bytes: out.chunk.sealed });
        entries.push({ role: value.role, address: out.chunk.address, locator: entryLocatorOf(key, context), parents: value.parents });
      }
      const checkpoints: SealedRecord<"checkpoint">[] = [];
      for (const { value, address } of sealed) {
        if (value.role !== "checkpoint") continue;
        const body: CheckpointBody = { bag: line.locator, keyVersion: at.head, span, base: "continuation", address, covers: value.parents };
        const signed = await this.#sign("checkpoint", body, { frontier: [...(value.frontier ?? [])] }, args.bagId, line.locator, key, signer);
        if (isRefusal(signed)) return signed;
        checkpoints.push(signed.carried);
      }
      const manifest: ManifestBody = { bag: line.locator, keyVersion: at.head, parents: await this.#cited(bag, line, key, at.head), entries };
      const signed = await this.#sign("manifest", manifest, { writer: args.peer !== undefined ? `peer:${args.peer}` : sessionWriter(signer) }, args.bagId, line.locator, key, signer);
      if (isRefusal(signed)) return signed;
      // THE COMMIT POINT, as a blob's seal reads it: a raise counted while the batch signed binds it here.
      if (owesRoll()) return refuse("roll-owed");
      for (const { address, bytes } of sealed) await this.#rest(() => this.#ports.values.write(address, bytes));
      const checkpointIds: RecordId[] = [];
      for (const record of checkpoints) checkpointIds.push(await this.#rest(() => store.putRecord(record)));
      await this.#noteAhead(line, signed.verified);
      const id = await this.#rest(() => store.putRecord(signed.carried));
      await this.#rest(() => store.putIndexEntries(indexEntriesOf(signed.verified)));
      await this.#rest(() => this.#noteHead(line, at.head));
      this.#rested(line, id, signed.verified);
      return {
        keyVersion: at.head, founding: line.locator, manifest: id, checkpoints: checkpointIds,
        values: sealed.map(({ value, address }) => ({ role: value.role, ref: value.ref, address })),
        ...(founded ? { founded } : {}), ...(at.joined ? { joined: at.joined } : {}),
      };
    });
  }

  /**
   * Open one document value by its role and logical reference, as `openBlob` opens a blob: the entry locator under
   * each version this vessel may open, the line, the verified manifest, the address it authorizes. The answer names
   * the face whose session signed that manifest, so the document store judges it against the session's face.
   */
  openValue(args: { readonly bagId: string; readonly role: DocumentValue["role"]; readonly ref: string }): Promise<OpenedValue | HolderRefusal> {
    return this.#inTurn<OpenedValue>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if ((args.role !== "change" && args.role !== "checkpoint") || typeof args.ref !== "string" || !HEX64.test(args.ref)) return refuse("open-refused", "reference-malformed");
      const bag = (await this.#loaded()).get(args.bagId);
      if (!bag || ![...bag.lines.values()].some((line) => this.#usable(line).size > 0)) return refuse("bag-unfounded");
      let met: HolderRefusal = refuse("reference-unknown");
      for (const line of bag.lines.values()) for (const keyVersion of this.#usable(line)) {
        const key = line.keys.get(keyVersion)!;
        const context: SealContext = { bagId: args.bagId, keyVersion, role: args.role, logicalRef: hexToBytes(args.ref) };
        for (const indexLine of await this.#ports.store.linesAt(line.locator, keyVersion, entryLocatorOf(key, context))) {
          const manifest = await this.#manifest(bag, line, key, indexLine.manifest);
          const authorized = manifest === null ? null : authorizeFromManifest(manifest, key, context);
          if (manifest === null || authorized === null) continue;
          const sealed = await this.#ports.values.read(authorized.address);
          if (sealed === null) { met = refuse("value-absent"); continue; }
          const opened = openChunk({ key, context, sealed, authorized });
          if ("plaintext" in opened) {
            return { plaintext: opened.plaintext, keyVersion, address: authorized.address, writer: recordWriterSubject(manifest.certificate), changeWriter: manifest.private.writer };
          }
          met = refuse("open-refused", opened.refusal);
        }
      }
      return met;
    });
  }

  /** A manifest this vessel verified under one counted version's key, by its id. `copies`: the copies under that id a
   *  walk's one pass already carries; absent, the store reads them by id. */
  async #manifest(bag: Bag, line: Line, key: ContentKey, id: RecordId, copies?: readonly SealedRecord<"manifest">[]): Promise<VerifiedRecord<"manifest"> | null> {
    const known = line.manifests.get(id);
    if (known) return known;
    for (const carried of copies ?? await this.#ports.store.record("manifest", id)) {
      const read = readRecord("manifest", carried, { bagId: bag.bagId, locator: line.locator, key, standing: this.#ports.standing, followsRemoval: this.#follows, ...(this.#ports.apart ? { apart: this.#ports.apart } : {}) });
      if ("record" in read) { line.manifests.set(id, read.record); return read.record; }
    }
    return null;
  }

  /**
   * Open one private body by the digest its pointer names. The holder derives the entry locator under each
   * version it may open, finds the line, verifies the manifest the line names, and opens the address that
   * manifest authorizes. Answers the whole body or one named refusal.
   */
  openBlob(args: { readonly bagId: string; readonly ref: string }): Promise<{ readonly plaintext: Uint8Array; readonly keyVersion: KeyVersionId } | HolderRefusal> {
    return this.#inTurn<{ readonly plaintext: Uint8Array; readonly keyVersion: KeyVersionId }>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if (typeof args.ref !== "string" || !/^[0-9a-f]{64}$/.test(args.ref)) return refuse("open-refused", "reference-malformed");
      const bag = (await this.#loaded()).get(args.bagId);
      // A bag stands founded here once some founding of it holds a version this vessel may open under.
      if (!bag || ![...bag.lines.values()].some((line) => this.#usable(line).size > 0)) return refuse("bag-unfounded");
      let met: HolderRefusal = refuse("reference-unknown");
      for (const line of bag.lines.values()) for (const keyVersion of this.#usable(line)) {
        const key = line.keys.get(keyVersion)!;
        const context: SealContext = { bagId: args.bagId, keyVersion, role: "blob", logicalRef: hexToBytes(args.ref) };
        for (const indexLine of await this.#ports.store.linesAt(line.locator, keyVersion, entryLocatorOf(key, context))) {
          const manifest = await this.#manifest(bag, line, key, indexLine.manifest);
          const authorized = manifest === null ? null : authorizeFromManifest(manifest, key, context);
          if (authorized === null) continue;
          const ciphertext = await this.#ports.values.read(authorized.address);
          if (ciphertext === null) { met = refuse("value-absent"); continue; }
          const opened = openPrivateBody({ ciphertext, under: { bagId: args.bagId, key }, ref: args.ref, authorized });
          if ("plaintext" in opened) return { plaintext: opened.plaintext, keyVersion };
          met = refuse("open-refused", opened.refusal);
        }
      }
      return met;
    });
  }

  // ── The re-seal ───────────────────────────────────────────────────────────────────────────────
  /**
   * Replace one body after a roll: open it under the version it sealed under, seal it again under the head this vessel
   * writes under, which a removal must have minted (`head-not-rolled` otherwise), and sign one `re-seal` record for the
   * replacement under that head. The replacement, its manifest, its index lines, then its re-seal record rest, and only
   * once every signature landed. The replaced value stays at rest: a removed reader keeps what it already read.
   */
  resealBlob(args: { readonly bagId: string; readonly ref: string; readonly signer: RecordSigner | null; readonly owedActs?: () => readonly string[] }): Promise<ResealedBlob | HolderRefusal> {
    return this.#inTurn<ResealedBlob>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if (typeof args.ref !== "string" || !HEX64.test(args.ref)) return refuse("open-refused", "reference-malformed");
      if (args.signer === null) return refuse("signer-unavailable");
      const signer = args.signer;
      const { store, random } = this.#ports;
      const known = (await this.#loaded()).get(args.bagId);
      // A replacement founds nothing: a bag no key here serves holds no body to replace.
      if (!known || ![...known.lines.values()].some((line) => this.#usable(line).size > 0)) return refuse("bag-unfounded");
      // THE HEAD THIS REPLACEMENT WILL WRITE UNDER, read before any key act, so every refusal below lands before a join
      // of the heads mints (`#place` mints it only once the replacement stands ready).
      const written = await this.#writeLine(known);
      if (isRefusal(written)) return written;
      const lineage = written.lineage;
      const choice = writeHead(lineage, this.#usable(written), (await this.#lastHead(written)) ?? undefined);
      if ("refusal" in choice) return refuse(choice.refusal);
      if ("ambiguous" in choice) return refuse("head-ambiguous");
      const tips = "head" in choice ? [choice.head] : [...choice.joinOwed];
      const spans = new Set(tips.map((tip) => lineage.fact(tip)!.span));
      if (spans.size > 1) return refuse("join-across-spans");
      const span = [...spans][0]!;
      // THE ROLL IT ANSWERS: the nearest removal within the head's span, the head itself first. A head after that removal (a
      // join, a later write) still owes the replacement; a span with no removal owes none.
      const nearest = lineage.nearestRemoval(tips, span);
      const roll = nearest !== null && "removal" in nearest ? nearest.removal : null;
      if (roll === null || roll.cause.kind !== "removal") return refuse("head-not-rolled");
      const acts = roll.cause.acts;
      // THE REPLACED VALUE: the body under a version that roll rolled past. THE SPAN FENCE (#/epochs: an inviter never widens
      // the audience for another writer's past): only a version of the head's own span may hand its body on, and a body
      // that rests under another span alone refuses by name. Where the body rests under several such versions, the newest
      // hands it on: one no other of them descends from, the lowest id among equals.
      let otherSpan = false, current = false;
      const candidates: { keyVersion: KeyVersionId; address: SealedAddress; entry: string; authorized: AuthorizedAddress }[] = [];
      for (const keyVersion of this.#usable(written)) {
        // A version at or after the roll that already names the body holds the replacement itself (or a write after it).
        const after = keyVersion === roll.keyVersion || lineage.descends(keyVersion, roll.keyVersion);
        if (!after && !lineage.descends(roll.keyVersion, keyVersion)) continue;
        const oldKey = written.keys.get(keyVersion)!;
        const context: SealContext = { bagId: args.bagId, keyVersion, role: "blob", logicalRef: hexToBytes(args.ref) };
        const entry = entryLocatorOf(oldKey, context);
        for (const indexLine of await store.linesAt(written.locator, keyVersion, entry)) {
          const manifest = await this.#manifest(known, written, oldKey, indexLine.manifest);
          const authorized = manifest === null ? null : authorizeFromManifest(manifest, oldKey, context);
          if (authorized === null) continue;
          if (after) current = true;
          else if (lineage.fact(keyVersion)!.span !== span) otherSpan = true;
          else candidates.push({ keyVersion, address: authorized.address, entry, authorized });
          break;
        }
      }
      // A RETRY NEVER DUPLICATES: a body the roll's side already names refuses by name.
      if (current) return refuse("value-current");
      // A REPLACEMENT A STOP LEFT HALF-RESTED: its value and its re-seal record rest, and no manifest names it yet. The
      // retry finishes that one under the version its record rides under, never a second.
      for (const carried of await store.records("re-seal")) {
        const under = carried.body.keyVersion;
        if (carried.body.bag !== written.locator || !this.#usable(written).has(under)) continue;
        if (under !== roll.keyVersion && !lineage.descends(under, roll.keyVersion)) continue;
        const underKey = written.keys.get(under)!;
        const read = readRecord("re-seal", carried, { bagId: args.bagId, locator: written.locator, key: underKey, standing: this.#ports.standing, followsRemoval: this.#follows, ...(this.#ports.apart ? { apart: this.#ports.apart } : {}) });
        if (!("record" in read) || read.record.private.ref !== args.ref || read.record.private.role !== "blob") continue;
        const rested = await this.#ports.values.read(carried.body.to);
        if (rested === null) return refuse("value-absent");
        const context: SealContext = { bagId: args.bagId, keyVersion: under, role: "blob", logicalRef: hexToBytes(args.ref) };
        const manifest: ManifestBody = {
          bag: written.locator, keyVersion: under, parents: await this.#cited(known, written, underKey, under),
          entries: [{ role: "blob", address: carried.body.to, locator: entryLocatorOf(underKey, context), parents: [] }],
        };
        const named = await this.#sign("manifest", manifest, { writer: sessionWriter(signer) }, args.bagId, written.locator, underKey, signer);
        if (isRefusal(named)) return named;
        await this.#noteAhead(written, named.verified);
        const id = await this.#rest(() => store.putRecord(named.carried));
        await this.#rest(() => store.putIndexEntries(indexEntriesOf(named.verified)));
        this.#rested(written, id, named.verified);
        return { body: { cid: carried.body.to, ciphertext: rested, keyVersion: under, ref: args.ref }, manifest: id, reseal: recordIdOf("re-seal", carried.body), replaced: carried.body.replaced, founding: written.locator };
      }
      const newest = candidates
        .filter((c) => !candidates.some((d) => d !== c && lineage.descends(d.keyVersion, c.keyVersion)))
        .sort((p, q) => ascending(p.keyVersion, q.keyVersion))[0];
      if (newest === undefined) return refuse(otherSpan ? "replaced-other-span" : "reference-unknown");
      const ciphertext = await this.#ports.values.read(newest.address);
      if (ciphertext === null) return refuse("value-absent");
      const opened = openPrivateBody({ ciphertext, under: { bagId: args.bagId, key: written.keys.get(newest.keyVersion)! }, ref: args.ref, authorized: newest.authorized });
      if (!("plaintext" in opened)) return refuse("open-refused", opened.refusal);
      const old = { keyVersion: newest.keyVersion, address: newest.address, entry: newest.entry, plaintext: opened.plaintext };
      // NOW THE KEY ACT: place the write; a join of the heads mints here where one is owed.
      const placed = await this.#place(args.bagId, signer, undefined, args.owedActs);
      if (isRefusal(placed)) { old.plaintext.fill(0); return placed; }
      const { bag, line, at, owesRoll } = placed;
      const key = line.keys.get(at.head)!;
      const sealed = sealPrivateBody(old.plaintext, { bagId: args.bagId, key }, random);
      old.plaintext.fill(0);
      if (!("body" in sealed)) return refuse("seal-refused", sealed.refusal);
      const { body } = sealed;
      const context: SealContext = { bagId: args.bagId, keyVersion: at.head, role: "blob", logicalRef: hexToBytes(body.ref) };
      const manifest: ManifestBody = {
        bag: line.locator, keyVersion: at.head, parents: await this.#cited(bag, line, key, at.head),
        entries: [{ role: "blob", address: body.cid, locator: entryLocatorOf(key, context), parents: [] }],
      };
      const named = await this.#sign("manifest", manifest, { writer: sessionWriter(signer) }, args.bagId, line.locator, key, signer);
      if (isRefusal(named)) return named;
      const resealBody: ResealBody = { bag: line.locator, keyVersion: at.head, replaced: old.keyVersion, from: old.address, to: body.cid, entry: old.entry };
      const reseal = await this.#sign("re-seal", resealBody, { acts: [...acts], role: "blob", ref: args.ref }, args.bagId, line.locator, key, signer);
      if (isRefusal(reseal)) return reseal;
      // THE COMMIT POINT, as a blob's seal reads it: a raise counted while the replacement signed binds it here.
      if (owesRoll()) return refuse("roll-owed");
      // THE RECORD RESTS BEFORE THE MANIFEST: a stop between leaves a `to` no manifest names yet, which every reader reads
      // unverified (the safe direction), and the next try finishes it.
      await this.#rest(() => this.#ports.values.write(body.cid, body.ciphertext));
      const resealId = await this.#rest(() => store.putRecord(reseal.carried));
      await this.#noteAhead(line, named.verified);
      const id = await this.#rest(() => store.putRecord(named.carried));
      await this.#rest(() => store.putIndexEntries(indexEntriesOf(named.verified)));
      await this.#rest(() => this.#noteHead(line, at.head));
      this.#rested(line, id, named.verified);
      return { body, manifest: id, reseal: resealId, replaced: old.keyVersion, founding: line.locator, ...(at.joined ? { joined: at.joined } : {}) };
    });
  }

  /**
   * Judge every re-seal record this vessel holds for one bag: each reads as any record under the version it rides under,
   * then its bindings read against the key versions and manifests this vessel verified. A record under a version this
   * vessel holds no key for reads nothing, so every binding stays unverified.
   */
  judgeReseals(bagId: string): Promise<readonly ResealJudgement[] | HolderRefusal> {
    return this.#inTurn<readonly ResealJudgement[]>(async () => {
      if (!isWellFormedText(bagId)) return refuse("bag-malformed");
      const bag = (await this.#loaded()).get(bagId);
      if (!bag) return refuse("bag-unfounded");
      const out: ResealJudgement[] = [];
      let resting: Map<RecordId, SealedRecord<"manifest">[]> | null = null;
      let walked = 0;
      for (const carried of await this.#ports.store.records("re-seal")) {
        const id = recordIdOf("re-seal", carried.body);
        const line = bag.lines.get(carried.body.bag);
        if (line === undefined) continue;
        // COUNTED KEYS ALONE: a key a lockbox delivered for a version this vessel never counted opens no binding.
        const counted = new Map([...this.#usable(line)].map((version) => [version, line.keys.get(version)!] as const));
        const key = counted.get(carried.body.keyVersion);
        if (key === undefined) { out.push({ id, verdict: "unverified", missing: ["successor", "replaced", "from", "to"] }); continue; }
        const read = readRecord("re-seal", carried, { bagId, locator: line.locator, key, standing: this.#ports.standing, followsRemoval: this.#follows, ...(this.#ports.apart ? { apart: this.#ports.apart } : {}) });
        if (!("record" in read)) { out.push({ id, verdict: "refused", refusal: read.refusal }); continue; }
        const manifests: VerifiedRecord<"manifest">[] = [];
        for (const version of [carried.body.replaced, carried.body.keyVersion]) {
          const versionKey = counted.get(version);
          if (versionKey === undefined) continue;
          resting ??= copiesById(await this.#ports.store.records("manifest"));
          for (const [id, copies] of resting) {
            if (copies[0]!.body.bag !== line.locator || copies[0]!.body.keyVersion !== version) continue;
            // The judge reads every manifest of both versions: it yields as any walk does, and a lock ends it.
            if (++walked % WALK_STRIDE === 0) await this.#yieldHost();
            const verified = await this.#manifest(bag, line, versionKey, id, copies);
            if (verified !== null) manifests.push(verified);
          }
        }
        out.push({ id, ...judgeReseal(read.record, { bagId, lineage: line.lineage, keys: counted, manifests }) });
      }
      return out;
    });
  }

  // ── The roll ──────────────────────────────────────────────────────────────────────────────────
  /**
   * The ports the content-key roll asks (`contentKeyRollSink`). The vessel supplies its own readings: the
   * bags a scope reaches, and the signer of the session whose act answered the raise.
   */
  rollerPorts(vessel: {
    bagsOf(scope: string): readonly string[] | Promise<readonly string[]>;
    signer(): RecordSigner | null;
    report?(outcome: RollOutcome): void;
  }): RollerPorts {
    return {
      bagsOf: (scope) => vessel.bagsOf(scope),
      lineagesOf: async (bagId) => {
        // No chain standing: the holder reads nothing, so the roll reads `unknown-bag` and comes again.
        if (this.#locked || !this.#chainStands()) return null;
        const bag = (await this.#inTurn(async () => (await this.#loaded()).get(bagId) ?? { bagId, lines: new Map<BagLocator, Line>() })) as Bag | HolderRefusal;
        if (isRefusal(bag)) return null;
        return [...bag.lines.values()].filter((line) => !line.lineage.unfounded).map((line) => ({ founding: line.locator, lineage: line.lineage, held: this.#usable(line) }));
      },
      ownEdgeShadowed: async (_scope, bagId) => this.#ports.ownEdgeShadowed(bagId),
      // A SEAT THAT LEFT STANDS OWED NO EARLIER KEY. The roll that names a seat rests one note for the bag and
      // that reader: a digest of each raise the roll answered. The note needs no version in hand, so a version
      // that arrives later still meets it (`#owedStill`).
      seatLeft: async (bagId, roll) => {
        const settled = await this.#inTurn<true>(async () => {
          for (const reader of seatOf(roll).map(bare)) {
            const name = leftNote(bagId, reader);
            const known = new Set(digestsOf(await this.#ports.store.own(name)));
            const before = known.size;
            for (const raise of roll.raiseCids) known.add(hex(sha256(utf8Bytes(raise))));
            if (known.size !== before) await this.#rest(() => this.#ports.store.noteOwn(name, hexToBytes([...known].sort(ascending).join(""))));
          }
          return true;
        });
        if (settled !== true) throw new Error("the note for a seat that left did not rest");
      },
      mint: async (bagId, founding, plan, roll) => {
        const minted = await this.#inTurn<KeyVersionFact>(async () => {
          const signer = vessel.signer();
          if (signer === null) return refuse("signer-unavailable");
          const bag = (await this.#loaded()).get(bagId);
          const line = bag?.lines.get(founding as BagLocator);
          if (!bag || !line) return refuse("bag-unfounded");
          if (await this.#ports.ownEdgeShadowed(bagId)) return refuse("own-edge-shadowed");
          // The lineage may have moved since the plan got cut: plan again, here, under the turn.
          const again = planRemovalRolls(line.lineage, { acts: plan.cause.kind === "removal" ? plan.cause.acts : [], held: this.#usable(line), ownEdgeShadowed: false });
          const same = "plans" in again ? again.plans.find((one) => one.span === plan.span) : undefined;
          if (!same) return refuse("count-refused", "refusal" in again ? again.refusal : "the span owes no roll");
          const out = await this.#mint(bag, line, same, signer, seatOf(roll));
          return isRefusal(out) ? out : line.lineage.fact(out.keyVersion)!;
        });
        return isRefusal(minted) ? null : minted;
      },
      report: (outcome) => { vessel.report?.(outcome); },
    };
  }

  // ── The from-now admission ────────────────────────────────────────────────────────────────────
  /**
   * Mint the version a from-now admission owes: a successor that opens a new span, wrapped for the readers the
   * key group holds now, the newcomer among them. `act` names the admission act this vessel verified; `history`
   * declares the new span. The newcomer receives this version alone. The span's fresh base belongs to the
   * document store, which cuts it before a document change seals under the new version. The same act entered again
   * mints nothing: it answers the version that act opened, and cuts that span's fresh base where a stop left none.
   */
  admitFromNow(args: { readonly bagId: string; readonly act: string; readonly history: HistoryDeclaration; readonly signer: RecordSigner | null }): Promise<readonly MintOutcome[] | HolderRefusal> {
    return this.#inTurn<readonly MintOutcome[]>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if (args.signer === null) return refuse("signer-unavailable");
      const bag = (await this.#loaded()).get(args.bagId);
      const lines = [...(bag?.lines.values() ?? [])].filter((line) => !line.lineage.unfounded);
      if (!bag || lines.length === 0) return refuse("bag-unfounded");
      if (await this.#ports.ownEdgeShadowed(args.bagId)) return refuse("own-edge-shadowed");
      const minted: MintOutcome[] = [];
      let met: HolderRefusal = refuse("no-head-held");
      for (const line of lines) {
        // THE SAME ACT ENTERED AGAIN (its causal id, never a clock): the version it opened stands, so no second one
        // mints. Where a stop left that span without its fresh base, the base cuts now, once, and the span opens.
        const entered = this.#openedBy(line, args.act);
        if (entered !== null) {
          const out = await this.#reopen(bag, line, entered, args.signer);
          if (isRefusal(out)) return out;
          minted.push(out);
          continue;
        }
        const planned = planAdmissionFromNow(line.lineage, { act: args.act, held: this.#usable(line), history: args.history, ownEdgeShadowed: false });
        if (!("plan" in planned)) { met = refuse(planned.refusal === "no-head-held" ? "no-head-held" : "count-refused", planned.refusal); continue; }
        const out = await this.#mint(bag, line, planned.plan, args.signer, []);
        if (isRefusal(out)) return out;
        minted.push(out);
      }
      return minted.length > 0 ? minted : met;
    });
  }

  /** The counted version one admission act opened its span with, in one founding; null where that act opened none. */
  #openedBy(line: Line, act: string): KeyVersionId | null {
    for (const id of line.records.keys()) {
      const fact = line.lineage.fact(id);
      if (fact !== null && fact.span === id && fact.cause.kind === "admission" && fact.cause.act === act) return id;
    }
    return null;
  }

  /** A cut base the holder's own reading names no fresh base reads as no base at all. */
  #freshOrNull(base: FreshBase | null): FreshBase | null {
    if (base === null || this.#ports.readsAsFreshBase === undefined) return base;
    try { return this.#ports.readsAsFreshBase(base.plaintext) ? base : null; } catch { return null; }
  }

  /** Open the span an admission's version opened: cut its fresh base where none stands, under that version's own key. */
  async #reopen(bag: Bag, line: Line, version: KeyVersionId, signer: RecordSigner): Promise<MintOutcome | HolderRefusal> {
    const key = line.keys.get(version);
    const record = line.records.get(version);
    if (key === undefined || record === undefined) return refuse("no-head-held");
    const outcome: MintOutcome = { keyVersion: version, founding: line.locator, unserved: [...record.private.unserved] };
    if (await this.#freshBaseStands(bag, line, version)) return outcome;
    const base = this.#ports.freshBase === undefined ? null : this.#freshOrNull(readFreshBase(await this.#ports.freshBase({ bagId: bag.bagId, founding: line.locator, keyVersion: version })));
    if (base === null) return refuse("fresh-base-unavailable");
    if (this.#locked) return refuse("holder-locked");
    const cut = await this.#restFreshBase(bag, line, version, key, version, base, signer);
    return cut === true ? outcome : cut;
  }

  // ── The hand-over ─────────────────────────────────────────────────────────────────────────────
  /**
   * Hand one span's keys to one reader, by an explicit act. Wraps one lockbox for each version of the head's
   * span to that reader alone, signs a hand-over record under the head, and answers one parcel for each
   * version. `missing` names the versions of the span this vessel holds no key for.
   */
  handOver(args: { readonly bagId: string; readonly reader: ReaderId; readonly from?: KeyVersionId; readonly signer: RecordSigner | null;
    /** ONE BOX FOR THE SPAN: the head's lockbox carries every earlier key of the span (a chained box), in place of one box per
     *  version. The hand-over record names every version alike. */
    readonly chained?: boolean }):
    Promise<{ readonly parcels: readonly KeyParcel[]; readonly record: SealedRecord<"hand-over">; readonly missing: readonly KeyVersionId[] } | HolderRefusal> {
    return this.#inTurn<{ readonly parcels: readonly KeyParcel[]; readonly record: SealedRecord<"hand-over">; readonly missing: readonly KeyVersionId[] }>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if (args.signer === null) return refuse("signer-unavailable");
      const { store, shore, random } = this.#ports;
      const bag = (await this.#loaded()).get(args.bagId);
      let line: Line | HolderRefusal;
      let from = args.from;
      if (from !== undefined) {
        line = [...(bag?.lines.values() ?? [])].find((one) => one.lineage.has(from!)) ?? refuse("version-unknown");
      } else {
        line = await this.#writeLine(bag);
        if (!isRefusal(line)) {
          const choice = writeHead(line.lineage, this.#usable(line), (await this.#lastHead(line)) ?? undefined);
          if (!("head" in choice)) return refuse("refusal" in choice ? choice.refusal : "head-ambiguous");
          from = choice.head;
        }
      }
      if (isRefusal(line)) return line;
      if (await this.#ports.ownEdgeShadowed(args.bagId)) return refuse("own-edge-shadowed");
      const usable = this.#usable(line);
      const span = line.lineage.fact(from!)!.span;
      // The opener alone states the declaration its span opened with.
      if (!line.lineage.has(span)) return refuse("opener-not-counted");
      const planned = versionsToHandOver(line.lineage, { from: from!, held: usable });
      if (!("versions" in planned)) return refuse(planned.refusal === "history-closed" ? "history-closed" : "no-head-held");
      const reader = bare(args.reader);
      if (!(await this.#ports.readersOf(args.bagId)).some((one) => bare(one) === reader)) return refuse("reader-not-standing");
      const handed = planned.versions.filter((version) => usable.has(version));
      const lockboxes: { version: KeyVersionId; lockbox: LockboxRecord }[] = [];
      for (const version of args.chained === true ? [from!] : handed) {
        const chain = args.chained === true ? handed.filter((one) => one !== version).sort(ascending).map((one) => ({ keyVersion: one, key: line.keys.get(one)! })) : [];
        const wrapped = await wrapLockbox({ payload: { bagId: args.bagId, locator: line.locator, keyVersion: version, key: line.keys.get(version)!, ...(chain.length > 0 ? { chain } : {}) }, readers: [args.reader], shore, ...(random ? { random } : {}) });
        if (!("lockbox" in wrapped)) return refuse("wrap-failed", wrapped.cause ?? wrapped.refusal);
        // Nothing rests for a reader this vessel cannot seat: the first wrap says so, before any lockbox lands.
        if (wrapped.unreached.length > 0) return refuse("reader-unreached");
        lockboxes.push({ version, lockbox: wrapped.lockbox });
      }
      const body: HandOverBody = { bag: line.locator, keyVersion: from!, span, versions: [...handed].sort(ascending) };
      const signed = await this.#sign("hand-over", body, { reader }, args.bagId, line.locator, line.keys.get(from!)!, args.signer);
      if (isRefusal(signed)) return signed;
      for (const { lockbox } of lockboxes) await this.#rest(() => store.putLockbox(lockbox));
      await this.#rest(() => store.putRecord(signed.carried));
      if ((await this.#ports.realmRemovals?.(args.bagId)) != null) for (const { version } of lockboxes) await this.#noteServed(line, version, [args.reader]);
      const ops = await shore.opsFor(args.reader);
      const parcels = lockboxes.map(({ version, lockbox }): KeyParcel => ({ lockbox, record: line.carried.get(version)!, ops }));
      return { parcels, record: signed.carried, missing: planned.versions.filter((version) => !usable.has(version)) };
    });
  }

  /** The parcels one reader needs for every version of one bag this vessel counted: each lockbox it holds for
   *  that version, the version's record, and the key shore's public operations for that reader. A parcel carries
   *  a lockbox to a reader, so a vessel under its own shadow hands none on. */
  parcelsFor(args: { readonly bagId: string; readonly reader: ReaderId }): Promise<readonly KeyParcel[] | HolderRefusal> {
    return this.#inTurn<readonly KeyParcel[]>(async () => {
      const bag = (await this.#loaded()).get(args.bagId);
      if (!bag) return refuse("bag-unfounded");
      if (await this.#ports.ownEdgeShadowed(args.bagId)) return refuse("own-edge-shadowed");
      const ops = await this.#ports.shore.opsFor(args.reader);
      const parcels: KeyParcel[] = [];
      for (const line of bag.lines.values()) for (const [version, record] of line.carried) {
        for (const lockbox of await this.#ports.store.lockboxes(version)) if (lockbox.bag === line.locator) parcels.push({ lockbox, record, ops });
      }
      return parcels;
    });
  }

  /**
   * Take what the member lane delivered: parcels, and any records that travel beside them (a hand-over record,
   * manifests). Everything rests first; the holder then reads its lockboxes afresh and counts again, so a base
   * whose parent just arrived stands only where that parent now counts. A receipt wraps nothing and hands
   * nothing on, so it runs under the vessel's own shadow: the hand that wrapped answered for whom it served.
   */
  receive(args: { readonly parcels: readonly KeyParcel[]; readonly records?: readonly SealedRecord[] }): Promise<{ readonly bags: readonly BagReading[] } | HolderRefusal> {
    return this.#inTurn<{ readonly bags: readonly BagReading[] }>(async () => {
      const { store, shore } = this.#ports;
      await shore.ingest(args.parcels.flatMap((parcel) => [...parcel.ops]));
      for (const parcel of args.parcels) { await this.#rest(() => store.putLockbox(parcel.lockbox)); await this.#rest(() => store.putRecord(parcel.record)); }
      const arrived = new Set<RecordId>();
      const cleared = new Set<string>();
      for (const record of args.records ?? []) {
        // AN ARRIVAL CLEARS THE HEADS NOTE of its founding and version before it rests, once for each pair: the next
        // count walks once.
        if (record.kind === "manifest") {
          const { bag, keyVersion } = (record as SealedRecord<"manifest">).body;
          const note = headsNote(bag, keyVersion);
          if (!cleared.has(note)) { cleared.add(note); await this.#rest(() => store.noteOwn(note, NO_NOTE)); }
        }
        const id = await this.#rest(() => store.putRecord(record));
        if (record.kind === "manifest") arrived.add(id);
      }
      const before = new Set<KeyVersionId>();
      for (const bag of this.#bags?.values() ?? []) for (const line of bag.lines.values()) for (const version of this.#usable(line)) before.add(version);
      const bags = await this.#reload(arrived.size > 0);
      // A manifest enters the index once this vessel verified it under a version it counted: each manifest that
      // just arrived, and each resting manifest of a version this reading counted for the first time.
      await this.#indexAfter(bags, before, arrived);
      return { bags: [...bags.values()].map((bag) => this.#reading(bag, null)) };
    });
  }

  // ── The memory section: the cut and the import door ───────────────────────────────────────────
  /**
   * Seal the memory section of a backup bundle: every key this vessel COUNTED AND HOLDS among `bags`, one entry
   * per bag and key version, sealed to `to` (the public half of the pair the bundle key derives). Answers the
   * ciphertext and a list that names bags and versions and no key. A cut hands keys beyond the holder, so it
   * refuses under the vessel's own shadow; it reads that shadow once, here, before it gathers anything.
   *
   * `shadowRead`: the caller read this vessel's own shadow at the entry of the act this cut belongs to, and read
   * none. The holder then reads none of its own: an act reads its shadow ONCE, so a raise the vessel counts
   * while the act runs binds its next act and never this one (custody#/the-cut).
   */
  cutMemory(args: { readonly bags: readonly string[]; readonly to: Uint8Array; readonly shadowRead?: boolean }): Promise<{ readonly section: Uint8Array; readonly holds: readonly MemoryHolding[] } | HolderRefusal> {
    return this.#inTurn<{ readonly section: Uint8Array; readonly holds: readonly MemoryHolding[] }>(async () => {
      const named = [...new Set(args.bags)].sort(ascending);
      if (!named.every((bagId) => isWellFormedText(bagId))) return refuse("bag-malformed");
      if (args.shadowRead !== true) for (const bagId of named) if (await this.#ports.ownEdgeShadowed(bagId)) return refuse("own-edge-shadowed");
      // A SEAT THAT OPENS NO LOCKBOX HOLDS NOTHING UNDER ANY CHAIN (a vessel that dials no hearth composes none):
      // its section carries no entry, and no reading caches. One that opens a lockbox counts under the chain alone.
      const bags = !this.#chainStands() && !(await this.#opensAnyLockbox()) ? new Map<string, Bag>() : await this.#loaded();
      const entries: MemoryEntry[] = [];
      const holds: MemoryHolding[] = [];
      for (const bagId of named) for (const line of [...(bags.get(bagId)?.lines.values() ?? [])].sort((a, b) => ascending(a.locator, b.locator))) {
        for (const keyVersion of [...this.#usable(line)].sort(ascending)) {
          // The entry borrows the holder's own key for the moment of the seal: the seal copies it into its image.
          entries.push({ bagId, locator: line.locator, keyVersion, key: line.keys.get(keyVersion)! });
          holds.push({ bagId, founding: line.locator, keyVersion });
        }
      }
      if (this.#locked) return refuse("holder-locked");
      let section: Uint8Array;
      try { section = sealMemorySection(entries, args.to); } catch (err) { return refuse("seal-refused", said(err)); }
      return { section, holds };
    });
  }

  /**
   * THE IMPORT DOOR. Open a memory section inside the holder (`secret`: the section pair's secret half) and land
   * what passes. The act refuses whole, before any entry lands: no session signer, no seat of this vessel's own,
   * its own shadow over a bag an entry names, a section that does not open. Each entry then draws one outcome
   * (`MEMORY_OUTCOMES`). An entry that passes rests a `memory-import` record signed under its version, then one
   * lockbox for this vessel's own seat alone. The holder then reads its lockboxes afresh and counts again.
   *
   * THE DOOR COUNTS BY THE LINEAGE'S OWN RULES: it counts the vessel's own keys beside the entries on a scratch
   * reading, against this vessel's own evidence, and lands only a version that reading counts. It asks for no
   * history declaration: one face on a new device reads as the same audience (sealed-store#/epochs).
   *
   * IT ADDS AND NEVER REPLACES: it writes no lockbox over another, removes no record and moves no head.
   */
  importMemory(args: { readonly section: Uint8Array; readonly secret: Uint8Array; readonly signer: RecordSigner | null }): Promise<{ readonly results: readonly MemoryImportResult[] } | HolderRefusal> {
    return this.#inTurn<{ readonly results: readonly MemoryImportResult[] }>(async () => {
      if (args.signer === null) return refuse("signer-unavailable");
      const seat = await this.#ports.ownSeat();
      if (seat === null) return refuse("seat-not-standing");
      const entries = openMemorySection(args.section, args.secret);
      if (entries === null) return refuse("memory-malformed");
      try {
        const { store, shore, random } = this.#ports;
        for (const bagId of [...new Set(entries.map((entry) => entry.bagId))].sort(ascending)) {
          if (await this.#ports.ownEdgeShadowed(bagId)) return refuse("own-edge-shadowed");
        }
        const bags = await this.#loaded();
        const results: (MemoryImportResult | null)[] = entries.map(() => null);
        const say = (at: number, outcome: MemoryOutcome, cause?: string): void => {
          const entry = entries[at]!;
          results[at] = { bagId: entry.bagId, keyVersion: entry.keyVersion, outcome, ...(cause === undefined ? {} : { cause }) };
        };
        // THE KEY FIRST, THEN WHAT THE VESSEL ALREADY HOLDS. Neither reading opens a record.
        const live = new Map<string, number[]>();   // `${bagId}\n${locator}` → the entries still to judge
        entries.forEach((entry, at) => {
          const key = readContentKey(entry.key);
          const version = readKeyVersionId(entry.keyVersion), locator = readBagLocator(entry.locator);
          if (key === null || version === null || locator === null || keyVersionIdOf(key, entry.bagId) !== version) { say(at, "key-forged"); return; }
          const line = bags.get(entry.bagId)?.lines.get(locator);
          if (line && line.keys.has(version) && line.lineage.has(version)) { say(at, "held"); return; }
          const name = `${entry.bagId}\n${locator}`;
          live.set(name, [...(live.get(name) ?? []), at]);
        });
        // A SCRATCH READING per founding: the keys this vessel holds beside the entries, counted as any reload
        // counts, against this vessel's own evidence. Nothing of it reaches the holder's own lines.
        const carried = live.size > 0 ? await store.records("key-version") : [];
        const landing: { at: number; bag: Bag; locator: BagLocator; version: KeyVersionId; key: ContentKey }[] = [];
        const lands = new Set<string>();
        for (const [name, indexes] of live) {
          const bagId = name.slice(0, name.indexOf("\n")), locator = name.slice(name.indexOf("\n") + 1) as BagLocator;
          const bag: Bag = bags.get(bagId) ?? { bagId, lines: new Map() };
          const standing = bag.lines.get(locator);
          const scratch: Line = { locator, lineage: KeyLineage.empty(), keys: new Map(standing?.keys ?? []), records: new Map(), carried: new Map(), why: new Map(), manifests: new Map(), heads: new Map(), refused: new Map(), indexLines: new Map() };
          for (const at of indexes) {
            const version = entries[at]!.keyVersion as KeyVersionId;
            if (!scratch.keys.has(version)) scratch.keys.set(version, entries[at]!.key as ContentKey);
          }
          this.#count(bag, scratch, carried, await this.#ports.evidenceOf(bagId));
          for (const at of indexes) {
            const version = entries[at]!.keyVersion as KeyVersionId;
            const why = scratch.why.get(version);
            // One version lands once, however many entries name it.
            if (scratch.lineage.has(version)) { if (lands.has(`${name}\n${version}`)) say(at, "held"); else { lands.add(`${name}\n${version}`); landing.push({ at, bag, locator, version, key: entries[at]!.key as ContentKey }); } }
            else if (scratch.lineage.conflicted(version) || why === "version-conflict") say(at, "version-conflicted");
            else if (why === undefined) say(at, "record-unverified");
            else if ((LINEAGE_REFUSALS as readonly string[]).includes(why)) say(at, "transition-uncounted", why);
            else say(at, "record-unverified", why);
          }
        }
        // WHAT PASSED LANDS: the record first, then the lockbox for this vessel's own seat alone.
        const reader = bare(seat);
        for (const { at, bag, locator, version, key } of landing) {
          if (this.#locked) return refuse("holder-locked");
          const signed = await this.#sign("memory-import", { bag: locator, keyVersion: version }, { seat: reader }, bag.bagId, locator, key, args.signer);
          if (isRefusal(signed)) return signed;
          const wrapped = await wrapLockbox({ payload: { bagId: bag.bagId, locator, keyVersion: version, key }, readers: [], shore, ...(random ? { random } : {}) });
          if (!("lockbox" in wrapped)) return refuse("wrap-failed", wrapped.cause ?? wrapped.refusal);
          await this.#rest(() => store.putRecord(signed.carried));
          await this.#rest(() => store.putLockbox(wrapped.lockbox));
          say(at, "imported");
        }
        if (landing.length > 0) {
          const before = new Set<KeyVersionId>();
          for (const bag of bags.values()) for (const line of bag.lines.values()) for (const version of this.#usable(line)) before.add(version);
          await this.#indexAfter(await this.#reload(), before, new Set());
        }
        return { results: results.map((one) => one!) };
      } finally {
        for (const entry of entries) entry.key.fill(0);
      }
    });
  }

  /** Index each resting manifest this vessel verifies under a version it counts: every manifest in `arrived`, and
   *  every manifest of a version outside `before` (a version this reading counted for the first time). */
  async #indexAfter(bags: Map<string, Bag>, before: ReadonlySet<KeyVersionId>, arrived: ReadonlySet<RecordId>): Promise<void> {
    const { store } = this.#ports;
    const resting = copiesById(await store.records("manifest"));
    let walked = 0;
    for (const bag of bags.values()) for (const line of bag.lines.values()) {
      for (const [id, copies] of resting) {
        const { body } = copies[0]!;
        const version = body.keyVersion;
        const key = body.bag === line.locator && line.lineage.has(version) ? line.keys.get(version) : undefined;
        if (key === undefined) continue;
        if (!arrived.has(id) && before.has(version)) continue;
        if (++walked % WALK_STRIDE === 0) await this.#yieldHost();
        const manifest = await this.#manifest(bag, line, key, id, copies);
        if (manifest !== null) await this.#rest(() => store.putIndexEntries(indexEntriesOf(manifest)));
      }
    }
  }

  /**
   * Serve the readers some counted version's mint could not reach, where this vessel now holds their card and
   * they still hold a seat and standing. Each gets that same key in a lockbox of its own. A reader served
   * once stays noted, so a repeat wraps nothing twice; a reader whose seat a roll named stands owed no version
   * minted before a successor for that roll's raises (`seatLeft`), so a seat that returns gets no earlier key.
   */
  serveUnserved(): Promise<{ readonly parcels: readonly KeyParcel[]; readonly owed: number } | HolderRefusal> {
    return this.#inTurn<{ readonly parcels: readonly KeyParcel[]; readonly owed: number }>(async () => {
      const { store, shore, random } = this.#ports;
      const parcels: KeyParcel[] = [];
      let owed = 0;
      for (const bag of (await this.#loaded()).values()) {
        // A vessel under its own shadow in this bag's scope wraps for nobody: the debt stays where it stood.
        if (await this.#ports.ownEdgeShadowed(bag.bagId)) continue;
        let standing: ReadonlySet<string> | null = null;
        for (const line of bag.lines.values()) for (const [version, record] of line.records) {
          for (const reader of record.private.unserved) {
            const note = ownNote("served", version, reader);
            if ((await store.own(note)) !== null) continue;
            standing ??= new Set((await this.#ports.readersOf(bag.bagId)).map(bare));
            if (!standing.has(reader)) continue;   // the reader left, or stands set aside: nothing owed to it now
            if (!(await this.#owedStill(bag, line, version, reader))) continue;   // its seat left after this version: a fresh seat takes no earlier key
            if (this.#locked) return refuse("holder-locked");
            const wrapped = await wrapLockbox({ payload: { bagId: bag.bagId, locator: line.locator, keyVersion: version, key: line.keys.get(version)! }, readers: [reader], shore, ...(random ? { random } : {}) });
            if (!("lockbox" in wrapped) || wrapped.unreached.length > 0) { owed += 1; continue; }
            await this.#rest(() => store.putLockbox(wrapped.lockbox));
            await this.#rest(() => store.noteOwn(note, new Uint8Array([1])));
            parcels.push({ lockbox: wrapped.lockbox, record: line.carried.get(version)!, ops: await shore.opsFor(reader) });
          }
        }
      }
      return { parcels, owed };
    });
  }

  /** Does this vessel still owe `reader` the key of `version`? Where a roll named the reader's seat, the debt
   *  stands only for a version that follows a removal successor for EVERY raise that roll answered: a version
   *  minted before the seat left, or beside it on a branch that never counted the raise, owes nothing. */
  async #owedStill(bag: Bag, line: Line, version: KeyVersionId, reader: string): Promise<boolean> {
    const left = digestsOf(await this.#ports.store.own(leftNote(bag.bagId, reader)));
    if (left.length === 0) return true;
    // The digest of every raise some removal in this version's causal past answered.
    const answered = new Set<string>();
    const seen = new Set<KeyVersionId>();
    for (const todo = [version]; todo.length > 0;) {
      const next = todo.pop()!;
      if (seen.has(next)) continue;
      seen.add(next);
      const fact = line.lineage.fact(next);
      if (fact === null) continue;
      if (fact.cause.kind === "removal") for (const act of fact.cause.acts) answered.add(hex(sha256(utf8Bytes(act))));
      todo.push(...fact.parents);
    }
    return left.every((raise) => answered.has(raise));
  }

  // ── Readings ──────────────────────────────────────────────────────────────────────────────────
  #reading(bag: Bag, written: BagLocator | null): BagReading {
    const foundings = [...bag.lines.values()].sort((a, b) => ascending(a.locator, b.locator)).map((line): FoundingReading => ({
      founding: line.locator, heads: line.lineage.heads(), held: [...this.#usable(line)].sort(ascending), forked: line.lineage.forked(),
      written: written === line.locator,
      history: ((): HistoryDeclaration | null => { const spans = new Set(line.lineage.heads().map((head) => line.lineage.fact(head)!.span)); return spans.size === 1 ? line.lineage.historyOfSpan([...spans][0]!) : null; })(),
      ...((): { openedBy?: string } => {
        const spans = new Set(line.lineage.heads().map((head) => line.lineage.fact(head)!.span));
        const cause = spans.size === 1 ? line.lineage.fact([...spans][0]!)?.cause : undefined;
        return cause?.kind === "admission" ? { openedBy: cause.act } : {};
      })(),
      unserved: [...new Set([...line.records.values()].flatMap((record) => [...record.private.unserved]))].sort(ascending),
      uncounted: [...line.why].filter(([version]) => !line.lineage.has(version)).map(([keyVersion, why]) => ({ keyVersion, why })).sort((a, b) => ascending(a.keyVersion, b.keyVersion)),
    }));
    return { bagId: bag.bagId, foundings, rival: foundings.filter((founding) => founding.heads.length > 0).length > 1 };
  }

  /**
   * Does any founding this seat holds keep a removal version in its rest, counted or not? A seat that rolled once
   * reads a removal's evidence from the vessel's fold; one that never rolled has none to read, as a joinee's seat.
   */
  holdsRemoval(): Promise<boolean | HolderRefusal> {
    return this.#inTurn<boolean>(async () => [...(await this.#loaded()).values()].some((bag) => [...bag.lines.values()].some((line) => line.rolled === true)));
  }

  /** What this vessel reads for one bag: each founding, its heads, what it holds, and what a door must show. */
  /**
   * ROLL NOW (Keyhive's `force_pcs_update`): run the roll the roster owes the bag's head at once, under `signer`, so an idle
   * working layer rotates at the revoke rather than at its next write. Answers the successor it minted, or null where none was owed.
   */
  rollRoster(args: { readonly bagId: string; readonly signer: RecordSigner | null }): Promise<{ readonly rolled: MintOutcome | null } | HolderRefusal> {
    return this.#inTurn<{ readonly rolled: MintOutcome | null }>(async () => {
      if (!isWellFormedText(args.bagId)) return refuse("bag-malformed");
      if (args.signer === null) return refuse("signer-unavailable");
      const bag = (await this.#loaded()).get(args.bagId);
      const line = await this.#writeLine(bag);
      if (isRefusal(line)) return line.refusal === "bag-unfounded" ? { rolled: null } : line;
      const choice = writeHead(line.lineage, this.#usable(line), (await this.#lastHead(line)) ?? undefined);
      if (!("head" in choice)) return refuse("refusal" in choice ? choice.refusal : "head-ambiguous");
      const rolled = await this.#rollForRoster(bag!, line, choice.head, args.signer);
      if (rolled !== null && isRefusal(rolled)) return rolled;
      if (rolled !== null) await this.#rest(() => this.#noteHead(line, rolled.keyVersion));
      return { rolled };
    });
  }

  reading(bagId: string): Promise<BagReading | HolderRefusal> {
    return this.#inTurn<BagReading>(async () => {
      const bag = (await this.#loaded()).get(bagId) ?? { bagId, lines: new Map<BagLocator, Line>() };
      const line = await this.#writeLine(bag);
      return this.#reading(bag, isRefusal(line) ? null : line.locator);
    });
  }

  /** Choose the founding and the head this vessel writes under, where rival foundings or several heads left the
   *  choice to a person. The head must stand counted here, with its key in hand. The choice moves this vessel's
   *  own notes alone, so it runs under the vessel's own shadow. */
  chooseHead(args: { readonly bagId: string; readonly head: KeyVersionId }): Promise<{ readonly founding: BagLocator } | HolderRefusal> {
    return this.#inTurn<{ readonly founding: BagLocator }>(async () => {
      const bag = (await this.#loaded()).get(args.bagId);
      const line = [...(bag?.lines.values() ?? [])].find((one) => one.lineage.heads().includes(args.head) && this.#usable(one).has(args.head));
      if (!line) return refuse("no-head-held");
      // One founding carries this vessel's writes: the choice withdraws its note from every rival.
      for (const other of bag!.lines.values()) if (other !== line) await this.#rest(() => this.#ports.store.noteOwn(`write-head.${other.locator}`, new Uint8Array(0)));
      await this.#rest(() => this.#noteHead(line, args.head));
      return { founding: line.locator };
    });
  }
}

/** The seat a roll names, as the one reader its successor leaves out. */
function seatOf(roll: SeatRoll): readonly ReaderId[] { return roll.seat ? [roll.seat.member] : []; }
