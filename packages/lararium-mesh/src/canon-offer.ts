/**
 * canon-offer — THE OFFERING DOOR into house canon: a face offers records from its own working layer toward a house-canon bag,
 * the Kahu steward reviews and promotes them, and a release after the promotion carries them to every face's floor.
 *
 * The loop (offering#/the-canon-offer): OFFER → PROMOTE → RELEASE → ACCEPT → READ. This module holds the first two whole and
 * the decisions they turn on; the release (`floor-release`) and the accept (`floor-pin`) stand as they stood, and
 * `cutCanonFloor` (`floor-manifest`) cuts the floor a release names from the canon documents the promotion wrote.
 *
 * "A gift announces itself; the receiver ratchets." An OFFER is a signed, immutable record keyed by its CID (sha-256 hex of the
 * body's canonical bytes): the offering face's key at that Nexus signs `{kind, nexus, bag, offerer, records}`, each record naming its
 * fields, its carrier digest (`carrierHashOf`, the identity every carrier already carries) and its FORK BASE: the carrier digest
 * of the canon record the working copy forked from (`overrideBase`), or null for a title canon did not hold. No clock, counter
 * or arrival order rides it; the same offer twice keys the same row, so a replay lands nothing.
 *
 * THE OFFER TABLE (`canonOfferDocUrl`): one board per Nexus, beside the Kahu realm and never in it. Appending a self-certifying
 * row grants nothing, so a face outside the Kahu cabal offers WITHOUT any write to canon: canon moves only under the steward's
 * promotion, which clears `requireKahuReach` BEFORE it reads a single row.
 *
 * FRESHNESS WARNS, NEVER REFUSES A READ. A record whose base names a carrier other than canon's current one reads "canon is fresher"
 * in every listing; a promotion over it takes the steward's explicit choice (`overFresher`), never an auto-merge. Once canon carries
 * the bytes, a RETIRE sealed by a seat of the Nexus's charter (its lineage riding the record, as a release's does) retires the
 * offer, keyed to the offer's CID (`$:/lar/canon-offer-retired/<offer cid>/<retire cid>`), never by deletion: the offer row stays,
 * and a replayed promotion meets the retire and lands nothing. A retire no seat sealed reads `retire-unauthorised` and retires nothing.
 *
 * ONE DECISION, BOTH HOSTS. `openCanonOffer`, `verifyCanonOffer`, `foldCanonOffers`, `offerFreshness`, `offerDiff` and
 * `decideCanonPromote` hold the whole logic; `offerCanonRecords`, `readCanonOffers`, `showCanonOffer` and `promoteCanonOffer`
 * compose them over capability-named ports (the board, the source layer, canon's read, canon's write, the reach), which the
 * daemon island binds on node and browser alike.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer
 */
import { ed25519 } from "@noble/curves/ed25519.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { CANON_OFFER_DOMAIN, CANON_OFFER_KEY_DOMAIN, CANON_OFFER_RETIRE_DOMAIN } from "./domains.js";
import { canonicalJson, canonicalJsonBytes, hex, sha256HexBytesSync, utf8Bytes } from "./crypto.js";
import { rootAddressOf } from "./family.js";
import { verifyEd25519 } from "./ed25519-door.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { storedLarRecord } from "./stored-record.js";
import { carrierHashOf } from "./carrier-form.js";
import { digestsEqual } from "./agile-digest.js";
import { overrideBaseOf } from "./override-base.js";
import { isHouseCanonBag } from "./kahu-canon-reach.js";
import { projectionWithheld, resolvedTitlePath } from "./projection-filter.js";
import { bagUri, ANSWER_HOME_ID, SECRET_HOME_ID, SWARM_URI_PREFIX } from "./lar-uris.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { FloorManifestRefusal, cutCanonFloor, floorCarriesTier, floorSlugs, openFloorSnapshot, readFloorManifest, FLOOR_REQUIRED_SLUGS } from "./floor-manifest.js";
import type { CapTier } from "./cap-tier.js";
import { rosterOfLineage } from "./floor-release.js";
import type { SealEpoch } from "./wax-stamp.js";

export { CANON_OFFER_DOMAIN, CANON_OFFER_RETIRE_DOMAIN };

/** The board row prefix an offer lands under, keyed by its CID. */
export const CANON_OFFER_PREFIX = "$:/lar/canon-offer/" as const;
/** The board row prefix a retire lands under, keyed by the CID of the offer it retires. */
export const CANON_OFFER_RETIRED_PREFIX = "$:/lar/canon-offer-retired/" as const;
/**
 * THE OFFER'S BOUNDS, ONE LAW IN TWO MEASURES. An offer stays a gift a person reviews, never a bulk import:
 *   · it carries at most `CANON_OFFER_MAX_MEMES` MEMES. A meme rests as a root record and the slot records it calls
 *     (`<root>#/<slot>`), and the whole meme counts ONCE (`offeredMemeRoot`), so any single meme rides whole whatever its slot count;
 *   · its board row holds at most `CANON_OFFER_RECORD_MAX` characters, the bound every reader folds by (a write to a shared board
 *     never buys unbounded parsing). The row bound caps the bytes the meme count leaves open.
 * `openCanonOffer` refuses either by name (`offer-too-many`, `offer-too-large`) before a row lands, so no offer lands that its
 * readers then set aside.
 */
export const CANON_OFFER_MAX_MEMES = 64;
export const CANON_OFFER_RECORD_MAX = 1024 * 1024;
/** The row's envelope beside its body (`{"body":…,"cid":"<64 hex>","sig":"<128 hex>"}`), with room: the open weighs the body plus this. */
const CANON_OFFER_ENVELOPE_MAX = 512;

/** The meme a record belongs to: its title up to the fragment mark (`<root>#/<slot>` rides with `<root>`). */
export function offeredMemeRoot(title: string): string {
  // The one family law's own address reading (`family.ts`): a slot's title composes onto its root's.
  return rootAddressOf(title);
}

const HEX64 = /^[0-9a-f]{64}$/;

/** What the daemon island's `canon-layer` verb answers: one page of a canon layer's records, null where it mounts none. */
export interface CanonLayerAnswer {
  readonly tiddlers: readonly LarTiddlerRecord[] | null;
  readonly next: string | null;
  /** Present where the ask named heads: whether the layer contains them. */
  readonly holds?: boolean;
}

/** Why an offer, a promotion or a read refuses, by name. */
export type CanonOfferRefusal =
  | "offer-not-canon"          // the bag names no house-canon bag
  | "offer-empty"              // no record named
  | "offer-too-many"           // past CANON_OFFER_MAX_MEMES (a root and its slot records count once)
  | "offer-too-large"          // the board row would pass CANON_OFFER_RECORD_MAX
  | "offer-withheld-title"     // a withheld or `cap/**` title never leaves its home
  | "offer-title-doubled"      // one title named twice
  | "offer-not-in-source"      // the source layer holds no live record of the title
  | "offer-no-nexus"           // no Nexus stands to offer toward
  | "offer-foreign-nexus"      // the caller named a Nexus other than the one this vessel's charter stands in
  | "offer-unknown"            // no offer under that CID counts on the board
  | "offer-base-moved"         // canon moved under a record and the steward made no explicit choice
  | "offer-retire-unseated"    // the retiring key stands no seat of the Nexus's charter, or the promoting vessel holds none
  | "offer-canon-unread"       // a promotion could not read the canon document it would decide over
  | "offer-not-landed";        // a retire asked before canon carries every offered digest

export class CanonOfferRefused extends Error {
  override readonly name = "CanonOfferRefused";
  constructor(readonly refusal: CanonOfferRefusal, detail: string) { super(`${refusal}: ${detail}`); }
}

// ── THE SHAPES ────────────────────────────────────────────────────────────────────────────────────────

/** A field value an offer carries: JSON-plain, the shapes a TW5 field holds once read. */
export type OfferedValue = string | readonly string[];

/** One offered record: the fields, the carrier digest over them, and the fork base (null for a title canon did not hold). */
export interface CanonOfferedRecord {
  readonly title:  string;
  readonly fields: Readonly<Record<string, OfferedValue>>;
  readonly digest: string;
  readonly base:   string | null;
}

/**
 * The body an offer seals. `offerer` names the offering face BY ITS OFFER KEY AT THIS NEXUS (`nexusOfferSigner`), the key that
 * signs; the body names no PersonaGroup and no atom key. The board stands open to every face of the Nexus, and a PersonaGroup
 * addresses the face's private realms while an atom key shows wherever the face signs: either would join this face to itself at
 * another Nexus. One face reads as one offerer at one Nexus, and as an unrelated key at every other.
 */
export interface CanonOfferBody {
  readonly kind:    typeof CANON_OFFER_DOMAIN;
  readonly nexus:   string;
  readonly bag:     string;
  readonly offerer: string;
  readonly records: readonly CanonOfferedRecord[];
}
/** The fields a body holds, and no other: a row that carries one more reads malformed, so no identity rides beside the seal. */
const OFFER_BODY_FIELDS: readonly string[] = ["kind", "nexus", "bag", "offerer", "records"];

export interface CanonOffer { readonly body: CanonOfferBody; readonly cid: string; readonly sig: string }

/**
 * The steward's retire: which offer, the canon digests the promotion landed, the fresher canon digests it chose to override,
 * and the charter seat that seals it at `epoch`. A retire carries the charter's public epoch lineage (genesis through `epoch`),
 * the way a floor release does, so every reader proves the seat itself: the genesis epoch's address IS the Nexus AID.
 */
export interface CanonOfferRetireBody {
  readonly kind:    typeof CANON_OFFER_RETIRE_DOMAIN;
  readonly nexus:   string;
  readonly offer:   string;
  readonly steward: string;
  readonly epoch:   string;
  readonly landed:  ReadonlyArray<{ readonly title: string; readonly digest: string }>;
  readonly over:    ReadonlyArray<{ readonly title: string; readonly canon: string | null }>;
}

export interface CanonOfferRetire { readonly body: CanonOfferRetireBody; readonly cid: string; readonly sig: string; readonly lineage: readonly SealEpoch[] }

/** The steward's hand a retire seals under: a seat of the Nexus's charter, its epoch, and the lineage that proves it. */
export interface OfferSteward extends OfferSigner { readonly epoch: string; readonly lineage: readonly SealEpoch[] }
/** A charter seat as a vessel holds it, read by name and never opened: the seat's key, its epoch and the lineage that proves it. */
export type OfferSeat = Omit<OfferSteward, "sign">;

/** A signer the door hands in: an ed25519 verifying key (hex) and its signature over bytes (hex). */
export interface OfferSigner { readonly key: string; readonly sign: (bytes: Uint8Array) => Promise<string> }

// ── THE TITLE LAW ─────────────────────────────────────────────────────────────────────────────────────

const HOME_PREFIXES = [ANSWER_HOME_ID, SECRET_HOME_ID];
const CAP_PATH = /^lar:\/\/\/ha\.ka\.ba\/bags\/[^/]+\/cap(?:\/|$)/;

/**
 * Whether a title stays home: the projection filter's base (TW5's volatile namespaces: temp, state, status, story, history), the
 * answer and secret homes, the swarm's records (`$:/lares/swarm/`, which rest in the vessel's sealed custody row alone), and every `cap/**`
 * row under a bag home (`bags/<home>/cap/…`), read on the title's resolved path so no spelling slips past. The swarm prefix holds
 * by name, never by a header comment: the kāpae read of an unstring row trusts that no door writes one, so no wiki layer may carry
 * a row a swarm reader could mistake for the custody row's.
 */
export function offerWithheldTitle(title: string): boolean {
  if (projectionWithheld(title)) return true;
  if (title.startsWith(SWARM_URI_PREFIX)) return true;
  const path = resolvedTitlePath(title);
  for (const home of HOME_PREFIXES) if (path.startsWith(home) && (path.length === home.length || path[home.length] === "/")) return true;
  return CAP_PATH.test(path);
}

// ── FIELDS AND DIGESTS ────────────────────────────────────────────────────────────────────────────────

const pad = (n: number, l = 2): string => String(n).padStart(l, "0");
const dateString = (d: Date): string =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}${pad(d.getUTCMilliseconds(), 3)}`;

/** A record's fields as an offer carries them: residency stamps out, null and undefined skipped, a date as TW5 writes it. */
export function offeredFieldsOf(record: LarTiddlerRecord): Record<string, OfferedValue> {
  const out: Record<string, OfferedValue> = {};
  for (const [k, v] of Object.entries(record.tiddler as Record<string, unknown>)) {
    if (v === undefined || v === null || k === "bag" || k === "$origin-bag") continue;
    if (Array.isArray(v)) out[k] = v.map((x) => String(x));
    else if (Object.prototype.toString.call(v) === "[object Date]") out[k] = dateString(v as Date);
    else out[k] = String(v);
  }
  return out;
}

/** The record canon takes from an offered record: its fields, no meta. */
export function canonRecordOf(r: CanonOfferedRecord): LarTiddlerRecord {
  return { tiddler: { ...(r.fields as Record<string, unknown>), title: r.title } as LarTiddlerRecord["tiddler"] };
}

/** The carrier digest of a record a store holds, or null where it holds none (absent, or a tombstone). */
export function canonDigestOf(record: LarTiddlerRecord | null | undefined): string | null {
  if (!record || record.meta?.deleted === true) return null;
  return carrierHashOf(record.tiddler as Record<string, unknown>);
}

const sameDigest = (a: string | null, b: string | null): boolean => (a === null || b === null ? a === b : digestsEqual(a, b));

// ── OPEN · SIGN · VERIFY ──────────────────────────────────────────────────────────────────────────────

/** The canonical bytes of an offer body. */
export function canonOfferBodyBytes(body: CanonOfferBody): Uint8Array {
  return canonicalJsonBytes({
    kind: body.kind, nexus: body.nexus, bag: body.bag, offerer: body.offerer,
    records: body.records.map((r) => ({ title: r.title, fields: r.fields, digest: r.digest, base: r.base })),
  });
}

/**
 * THE OFFER KEY A FACE HOLDS AT ONE NEXUS: an ed25519 key derived from the face's atom seed and the Nexus, under its own
 * name (`CANON_OFFER_KEY_DOMAIN`). The same face at the same Nexus derives the same key on every vessel that holds its atom,
 * so the steward reads its offers there as one offerer; at another Nexus it derives an unrelated key, and no reader without
 * the seed relates the two or reaches the atom key from either. The island that makes the offer already holds the seed (it
 * signs as the face); it derives, signs and keeps nothing.
 */
export function nexusOfferSigner(atomSeed: Uint8Array, nexus: string): OfferSigner {
  if (atomSeed.length !== 32) throw new Error("canon-offer: an atom seed is 32 bytes");
  if (nexus.trim() === "") throw new CanonOfferRefused("offer-no-nexus", "no Nexus stands to offer toward");
  const derive = (): Uint8Array => hkdf(sha256, atomSeed, undefined, utf8Bytes(`${CANON_OFFER_KEY_DOMAIN}\n${nexus.trim()}`), 32);
  const own = derive();
  const key = hex(ed25519.getPublicKey(own));
  own.fill(0);
  return {
    key,
    sign: async (bytes) => { const seed = derive(); try { return hex(ed25519.sign(bytes, seed)); } finally { seed.fill(0); } },
  };
}

export function canonOfferCid(body: CanonOfferBody): string { return sha256HexBytesSync(canonOfferBodyBytes(body)); }

const bagOf = (bag: string): string => (bag.startsWith("lar:") ? bag : bagUri(bag));

/**
 * Open an offer body over records a source layer holds. THROWS `CanonOfferRefused` on a bag outside house canon, no record, too
 * many memes, a row too large, a doubled title or a withheld one. Records sort by title, so one set of records opens one body whatever the order named.
 */
export function openCanonOffer(parts: {
  readonly nexus:   string;
  readonly bag:     string;
  readonly offerer: string;
  readonly records: ReadonlyArray<{ readonly record: LarTiddlerRecord; readonly base: string | null }>;
}): CanonOfferBody {
  const bag = bagOf(parts.bag);
  if (!isHouseCanonBag(bag)) throw new CanonOfferRefused("offer-not-canon", `${bag} names no house-canon bag; an offer goes toward house canon alone`);
  if (parts.nexus.trim() === "") throw new CanonOfferRefused("offer-no-nexus", "no Nexus stands to offer toward");
  if (parts.records.length === 0) throw new CanonOfferRefused("offer-empty", "name at least one record to offer");
  const memes = new Set(parts.records.map(({ record }) => offeredMemeRoot(String(record.tiddler.title))));
  if (memes.size > CANON_OFFER_MAX_MEMES) throw new CanonOfferRefused("offer-too-many", `one offer carries at most ${CANON_OFFER_MAX_MEMES} memes (a root and its slot records count once); this one names ${memes.size}`);
  const seen = new Set<string>();
  const records: CanonOfferedRecord[] = [];
  for (const { record, base } of parts.records) {
    const title = String(record.tiddler.title);
    if (offerWithheldTitle(title)) throw new CanonOfferRefused("offer-withheld-title", `"${title}" stays home (a withheld or cap/** title never leaves it)`);
    if (seen.has(title)) throw new CanonOfferRefused("offer-title-doubled", `"${title}" named twice`);
    seen.add(title);
    const fields = offeredFieldsOf(record);
    fields["title"] = title;
    records.push({ title, fields, digest: carrierHashOf(fields), base });
  }
  records.sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
  const body: CanonOfferBody = { kind: CANON_OFFER_DOMAIN, nexus: parts.nexus.trim(), bag, offerer: parts.offerer, records };
  const weight = JSON.stringify(body).length + CANON_OFFER_ENVELOPE_MAX;
  if (weight > CANON_OFFER_RECORD_MAX) throw new CanonOfferRefused("offer-too-large", `this offer's board row would hold about ${weight} characters, past the ${CANON_OFFER_RECORD_MAX} every reader folds; offer fewer memes at once`);
  return body;
}

export async function signCanonOffer(body: CanonOfferBody, signer: OfferSigner): Promise<CanonOffer> {
  if (signer.key !== body.offerer) throw new Error("canon-offer: the signer's key differs from the body's offerer");
  return { body, cid: canonOfferCid(body), sig: await signer.sign(canonOfferBodyBytes(body)) };
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

function readOfferedRecord(v: unknown): CanonOfferedRecord | null {
  if (!isRecord(v) || typeof v["title"] !== "string" || typeof v["digest"] !== "string" || !isRecord(v["fields"])) return null;
  if (v["base"] !== null && typeof v["base"] !== "string") return null;
  const fields: Record<string, OfferedValue> = {};
  for (const [k, f] of Object.entries(v["fields"])) {
    if (typeof f === "string") fields[k] = f;
    else if (Array.isArray(f) && f.every((x) => typeof x === "string")) fields[k] = f as string[];
    else return null;
  }
  return { title: v["title"], fields, digest: v["digest"], base: v["base"] as string | null };
}

/** Coerce a value into an offer at its exact shape, or null. Verifies nothing. */
export function readCanonOffer(value: unknown): CanonOffer | null {
  if (!isRecord(value) || !isRecord(value["body"]) || typeof value["cid"] !== "string" || typeof value["sig"] !== "string") return null;
  const b = value["body"];
  if (b["kind"] !== CANON_OFFER_DOMAIN) return null;
  if (Object.keys(b).some((k) => !OFFER_BODY_FIELDS.includes(k))) return null;
  for (const k of ["nexus", "bag", "offerer"] as const) if (typeof b[k] !== "string") return null;
  if (!Array.isArray(b["records"])) return null;
  const records: CanonOfferedRecord[] = [];
  for (const r of b["records"]) { const read = readOfferedRecord(r); if (read === null) return null; records.push(read); }
  return {
    body: { kind: CANON_OFFER_DOMAIN, nexus: b["nexus"] as string, bag: b["bag"] as string, offerer: b["offerer"] as string, records },
    cid: value["cid"], sig: value["sig"],
  };
}

export type CanonOfferVerdict =
  | { readonly ok: true; readonly offer: CanonOffer }
  | { readonly ok: false; readonly reason: "malformed-offer" | "cid-differs" | "foreign-nexus" | "digest-differs" | "withheld-title" | "title-differs" | "not-canon" | "sig-fails" };

/**
 * Verify an offer. Never throws. Cheapest trust first: the shape, the CID re-derived (and the board key, when given), the Nexus,
 * the bag, every title outside the withheld set, every digest re-derived from its fields, then the offerer's signature.
 */
export function verifyCanonOffer(args: { readonly record: unknown; readonly keyedBy?: string; readonly nexus?: string }): CanonOfferVerdict {
  try {
    const offer = readCanonOffer(args.record);
    if (offer === null) return { ok: false, reason: "malformed-offer" };
    const cid = canonOfferCid(offer.body);
    if (cid !== offer.cid || (args.keyedBy !== undefined && args.keyedBy !== cid)) return { ok: false, reason: "cid-differs" };
    if (args.nexus !== undefined && offer.body.nexus !== args.nexus) return { ok: false, reason: "foreign-nexus" };
    if (!isHouseCanonBag(offer.body.bag)) return { ok: false, reason: "not-canon" };
    for (const r of offer.body.records) {
      if (offerWithheldTitle(r.title)) return { ok: false, reason: "withheld-title" };
      if (r.fields["title"] !== r.title) return { ok: false, reason: "title-differs" };
      if (carrierHashOf(r.fields) !== r.digest) return { ok: false, reason: "digest-differs" };
    }
    if (!verifyEd25519(offer.sig, canonOfferBodyBytes(offer.body), offer.body.offerer)) return { ok: false, reason: "sig-fails" };
    return { ok: true, offer };
  } catch {
    return { ok: false, reason: "malformed-offer" };
  }
}

// ── RETIRE ────────────────────────────────────────────────────────────────────────────────────────────

export function canonOfferRetireBodyBytes(body: CanonOfferRetireBody): Uint8Array {
  return canonicalJsonBytes({ kind: body.kind, nexus: body.nexus, offer: body.offer, steward: body.steward, epoch: body.epoch, landed: body.landed, over: body.over });
}

export async function signCanonOfferRetire(body: CanonOfferRetireBody, steward: OfferSteward): Promise<CanonOfferRetire> {
  if (steward.key !== body.steward || steward.epoch !== body.epoch) throw new Error("canon-offer: the steward's seat differs from the retire's");
  const bytes = canonOfferRetireBodyBytes(body);
  return { body, cid: sha256HexBytesSync(bytes), sig: await steward.sign(bytes), lineage: [...steward.lineage] };
}

/** Why a retire row counts nothing. `retire-unauthorised`: no seat of the Nexus's charter sealed it. */
export type CanonOfferRetireRefusal = "retire-malformed" | "retire-foreign" | "retire-unauthorised";

/**
 * Verify a retire row. Never throws. The shape, the CID, the offer it keys, the Nexus; then THE STEWARD'S HAND: the lineage it
 * carries must prove the roster of its epoch under this Nexus (`rosterOfLineage`: genesis = the AID, every step under the prior
 * threshold), the signer must stand a seat of that roster, and its signature must verify. A retire any other key sealed reads
 * `retire-unauthorised` and retires nothing.
 */
export function verifyCanonOfferRetire(value: unknown, args: { readonly nexus: string; readonly offer?: string; readonly keyedBy?: string }):
  | { readonly ok: true; readonly retire: CanonOfferRetire }
  | { readonly ok: false; readonly reason: CanonOfferRetireRefusal; readonly steward?: string } {
  try {
    if (!isRecord(value) || !isRecord(value["body"]) || typeof value["cid"] !== "string" || typeof value["sig"] !== "string" || !Array.isArray(value["lineage"])) return { ok: false, reason: "retire-malformed" };
    const b = value["body"];
    if (b["kind"] !== CANON_OFFER_RETIRE_DOMAIN) return { ok: false, reason: "retire-malformed" };
    for (const k of ["nexus", "offer", "steward", "epoch"] as const) if (typeof b[k] !== "string") return { ok: false, reason: "retire-malformed" };
    if (!Array.isArray(b["landed"]) || !Array.isArray(b["over"])) return { ok: false, reason: "retire-malformed" };
    const body = b as unknown as CanonOfferRetireBody;
    const bytes = canonOfferRetireBodyBytes(body);
    if (sha256HexBytesSync(bytes) !== value["cid"]) return { ok: false, reason: "retire-malformed" };
    if ((args.keyedBy !== undefined && args.keyedBy !== `${body.offer}/${value["cid"]}`) || (args.offer !== undefined && args.offer !== body.offer)) return { ok: false, reason: "retire-malformed" };
    if (body.nexus !== args.nexus) return { ok: false, reason: "retire-foreign" };
    const proven = rosterOfLineage(args.nexus, value["lineage"], body.epoch);
    if (!proven.ok || !proven.roster.keys.includes(body.steward) || !verifyEd25519(value["sig"], bytes, body.steward)) {
      return { ok: false, reason: "retire-unauthorised", steward: body.steward };
    }
    return { ok: true, retire: { body, cid: value["cid"], sig: value["sig"], lineage: value["lineage"] as SealEpoch[] } };
  } catch {
    return { ok: false, reason: "retire-malformed" };
  }
}

// ── THE BOARD ─────────────────────────────────────────────────────────────────────────────────────────

/** The offer table as a door holds it: a document and its change. */
export interface CanonOfferBoard { doc(): LarDoc | undefined; change(fn: (draft: LarDoc) => void): void }

/** Land an offer row. Call INSIDE `change()`. Answers false where the row already stands (a replay lands nothing); THROWS
 *  `offer-too-large` for a row past `CANON_OFFER_RECORD_MAX`, which no reader would fold. */
export function writeCanonOffer(draft: LarDoc, offer: CanonOffer): boolean {
  const key = `${CANON_OFFER_PREFIX}${offer.cid}`;
  if (Object.hasOwn(draft.tiddlers, key)) return false;
  const text = JSON.stringify(offer);
  // The last guard of the row bound (`openCanonOffer` weighs it first): a row no reader folds never lands.
  if (text.length > CANON_OFFER_RECORD_MAX) throw new CanonOfferRefused("offer-too-large", `this offer's board row holds ${text.length} characters, past the ${CANON_OFFER_RECORD_MAX} every reader folds`);
  draft.tiddlers[key] = storedLarRecord(key, { text }, "canon-offer");
  return true;
}

/**
 * Land a retire row, keyed to its offer and then to its own CID (`<prefix><offer cid>/<retire cid>`), so no forged row written
 * first can take the key a steward's retire needs. Call INSIDE `change()`. Answers false where that very retire already stands.
 */
export function writeCanonOfferRetire(draft: LarDoc, retire: CanonOfferRetire): boolean {
  const key = `${CANON_OFFER_RETIRED_PREFIX}${retire.body.offer}/${retire.cid}`;
  if (Object.hasOwn(draft.tiddlers, key)) return false;
  draft.tiddlers[key] = storedLarRecord(key, { text: JSON.stringify(retire) }, "canon-offer");
  return true;
}

/** One offer the board counts, beside the steward's retire where one stands, and every retire it refused (each by its signer). */
export interface CanonOfferStanding {
  readonly offer:   CanonOffer;
  readonly retired: CanonOfferRetire | null;
  readonly refusedRetires: ReadonlyArray<{ readonly retire: string; readonly reason: CanonOfferRetireRefusal; readonly steward?: string }>;
}

/** A row the fold set aside, and why. */
export interface CanonOfferSetAside { readonly key: string; readonly reason: string }

function rowsUnder(doc: LarDoc | undefined, prefix: string): Array<{ key: string; value: unknown }> {
  const out: Array<{ key: string; value: unknown }> = [];
  for (const [title, row] of Object.entries(doc?.tiddlers ?? {})) {
    if (!title.startsWith(prefix)) continue;
    const text = tiddlerText(row);
    if (text === null || text.length > CANON_OFFER_RECORD_MAX) { out.push({ key: title.slice(prefix.length), value: undefined }); continue; }
    try { out.push({ key: title.slice(prefix.length), value: JSON.parse(text) as unknown }); } catch { out.push({ key: title.slice(prefix.length), value: undefined }); }
  }
  return out;
}

/** Fold the board: every offer that verifies for `nexus`, CID-sorted, each beside the retire that verifies for it. */
export function foldCanonOffers(doc: LarDoc | undefined, nexus: string): { readonly offers: readonly CanonOfferStanding[]; readonly setAside: readonly CanonOfferSetAside[] } {
  const setAside: CanonOfferSetAside[] = [];
  const retires = new Map<string, CanonOfferRetire>();
  const refusedRetires = new Map<string, Array<{ retire: string; reason: CanonOfferRetireRefusal; steward?: string }>>();
  for (const { key, value } of rowsUnder(doc, CANON_OFFER_RETIRED_PREFIX)) {
    const [offerCid, retireCid] = key.split("/");
    const v = verifyCanonOfferRetire(value, { nexus, keyedBy: key });
    if (!v.ok) {
      setAside.push({ key, reason: v.reason });
      if (offerCid && HEX64.test(offerCid)) refusedRetires.set(offerCid, [...(refusedRetires.get(offerCid) ?? []), { retire: retireCid ?? "", reason: v.reason, ...(v.steward ? { steward: v.steward } : {}) }]);
      continue;
    }
    // Two seats may each retire one offer: either one retires it; the lower CID names it, so every reader names the same one.
    const held = retires.get(v.retire.body.offer);
    if (!held || v.retire.cid < held.cid) retires.set(v.retire.body.offer, v.retire);
  }
  const offers: CanonOfferStanding[] = [];
  for (const { key, value } of rowsUnder(doc, CANON_OFFER_PREFIX)) {
    if (!HEX64.test(key)) { setAside.push({ key, reason: "malformed-offer" }); continue; }
    const v = verifyCanonOffer({ record: value, keyedBy: key, nexus });
    if (!v.ok) { setAside.push({ key, reason: v.reason }); continue; }
    offers.push({ offer: v.offer, retired: retires.get(key) ?? null, refusedRetires: refusedRetires.get(key) ?? [] });
  }
  offers.sort((a, b) => (a.offer.cid < b.offer.cid ? -1 : 1));
  return { offers, setAside };
}

// ── FRESHNESS · DIFF · THE PROMOTE DECISION ───────────────────────────────────────────────────────────

/**
 * Where one offered record stands against canon NOW:
 *   · `landed`           — canon already carries the offered digest;
 *   · `new`              — canon holds no such title, and the offer named no base;
 *   · `base-holds`       — canon's carrier still names the record's base;
 *   · `canon-is-fresher` — canon moved since the fork (a new carrier, a title canon took meanwhile, or one canon dropped).
 */
export type OfferFreshness = "landed" | "new" | "base-holds" | "canon-is-fresher";

export function offerFreshness(record: CanonOfferedRecord, canonDigest: string | null): OfferFreshness {
  if (canonDigest !== null && sameDigest(canonDigest, record.digest)) return "landed";
  if (record.base === null) return canonDigest === null ? "new" : "canon-is-fresher";
  return canonDigest !== null && sameDigest(canonDigest, record.base) ? "base-holds" : "canon-is-fresher";
}

/** The warning a listing names for a record canon moved under. */
export const CANON_IS_FRESHER = "canon is fresher" as const;

const fieldString = (v: OfferedValue | unknown): string | null =>
  v === undefined || v === null ? null : Array.isArray(v) ? v.join(" ") : String(v);

/** One field that differs between canon and the offer. */
export interface OfferFieldDiff { readonly field: string; readonly canon: string | null; readonly offered: string | null }

/** The fields an offered record moves against canon's record (absent canon: every field reads added), field-name sorted. */
export function offerDiff(record: CanonOfferedRecord, canon: LarTiddlerRecord | null): OfferFieldDiff[] {
  const canonFields: Record<string, unknown> = canon && canon.meta?.deleted !== true ? offeredFieldsOf(canon) : {};
  const names = new Set([...Object.keys(canonFields), ...Object.keys(record.fields)]);
  const out: OfferFieldDiff[] = [];
  for (const field of [...names].sort()) {
    const c = fieldString(canonFields[field]), o = fieldString(record.fields[field]);
    if (c !== o) out.push({ field, canon: c, offered: o });
  }
  return out;
}

export type CanonPromoteDecision =
  | { readonly act: "held"; readonly retire: CanonOfferRetire }
  | { readonly act: "refuse"; readonly refusal: "offer-base-moved"; readonly fresher: readonly string[] }
  | { readonly act: "land"; readonly writes: readonly CanonOfferedRecord[]; readonly landed: readonly CanonOfferedRecord[]; readonly over: ReadonlyArray<{ readonly title: string; readonly canon: string | null }> };

/**
 * THE PROMOTE DECISION. A retired offer holds (a replay lands nothing). A record canon moved under refuses `offer-base-moved`
 * unless the steward chose `overFresher`; with the choice, the fresher canon digests it overrides ride the retire. A record canon
 * already carries writes nothing. Everything else writes the offered bytes.
 */
export function decideCanonPromote(args: {
  readonly standing:    CanonOfferStanding;
  readonly canonDigest: (title: string) => string | null;
  readonly overFresher: boolean;
}): CanonPromoteDecision {
  if (args.standing.retired !== null) return { act: "held", retire: args.standing.retired };
  const writes: CanonOfferedRecord[] = [], landed: CanonOfferedRecord[] = [];
  const over: Array<{ title: string; canon: string | null }> = [];
  for (const r of args.standing.offer.body.records) {
    const canon = args.canonDigest(r.title);
    const fresh = offerFreshness(r, canon);
    if (fresh === "landed") { landed.push(r); continue; }
    if (fresh === "canon-is-fresher") over.push({ title: r.title, canon });
    writes.push(r);
  }
  if (over.length > 0 && !args.overFresher) return { act: "refuse", refusal: "offer-base-moved", fresher: over.map((o) => o.title) };
  return { act: "land", writes, landed, over };
}

// ── THE COMPOSITIONS OVER PORTS ───────────────────────────────────────────────────────────────────────

/** A store a door reads records from (a working layer, canon). */
export interface OfferRecordReader { get(title: string): Promise<LarTiddlerRecord | null> }
/** A store a door writes canon records into; `heads` names the document's heads now, where the store rests on one. */
export interface OfferRecordWriter { put(record: LarTiddlerRecord): Promise<void>; heads?(): readonly string[] | null }

/** The ports every offer door reads: the Nexus, the board, and canon's read by bag. */
export interface CanonOfferPorts {
  readonly nexus: string;
  readonly board: CanonOfferBoard;
  readonly canon: (bag: string) => Promise<OfferRecordReader | null>;
}

/** The outcome of an offer: the offer and whether this act landed its row. */
export interface CanonOfferOutcome { readonly offer: CanonOffer; readonly landed: boolean }

/**
 * OFFER: read each named title off the face's own source layer (its working layer), take each record's fork base off its
 * `overrideBase` (null where it names none), seal the offer under the face's offer key at this Nexus and append it to the board. It writes nothing
 * else: no canon read gates it and no canon document moves.
 */
export async function offerCanonRecords(ports: CanonOfferPorts & {
  /** The face's working layer: its records by title, and the live titles it holds (the fragment expansion reads them). */
  readonly source: OfferRecordReader & { listVisible(): Promise<string[]> };
  /** The offering face's key AT THIS NEXUS (`nexusOfferSigner`), never its atom. */
  readonly signer: OfferSigner;
}, args: { readonly bag: string; readonly titles: readonly string[] }): Promise<CanonOfferOutcome> {
  const bag = bagOf(args.bag);
  if (!isHouseCanonBag(bag)) throw new CanonOfferRefused("offer-not-canon", `${bag} names no house-canon bag; an offer goes toward house canon alone`);
  for (const title of args.titles) if (offerWithheldTitle(title)) throw new CanonOfferRefused("offer-withheld-title", `"${title}" stays home (a withheld or cap/** title never leaves it)`);
  // A NAMED TITLE CARRIES ITS FRAGMENTS. A meme rests as a root record that calls its slot records (`<root>#/<slot>`), so a
  // root offered alone lands in canon as calls with nothing behind them. Every live record the source holds under `<title>#`
  // rides with the title that names it; a fragment a person also named rides once.
  const visible = await ports.source.listVisible();
  const titles = [...new Set(args.titles.flatMap((title) => [title, ...visible.filter((t) => t.startsWith(`${title}#`)).sort()]))];
  const doubled = args.titles.find((t, i) => args.titles.indexOf(t) !== i);
  if (doubled !== undefined) throw new CanonOfferRefused("offer-title-doubled", `"${doubled}" named twice`);
  const records: Array<{ record: LarTiddlerRecord; base: string | null }> = [];
  for (const title of titles) {
    const record = await ports.source.get(title);
    if (!record || record.meta?.deleted === true) {
      if (!args.titles.includes(title)) continue;   // a fragment tombstoned since the listing
      throw new CanonOfferRefused("offer-not-in-source", `the working layer holds no live record of "${title}"`);
    }
    records.push({ record, base: overrideBaseOf(record) });
  }
  const body = openCanonOffer({ nexus: ports.nexus, bag, offerer: ports.signer.key, records });
  const offer = await signCanonOffer(body, ports.signer);
  let landed = false;
  ports.board.change((draft) => { landed = writeCanonOffer(draft, offer); });
  return { offer, landed };
}

/** One row of a listing: the offer, its retire, and each record's freshness against canon now. */
export interface CanonOfferListing {
  readonly cid:      string;
  readonly bag:      string;
  /** The offering face's offer key at this Nexus: one offerer reads the same on every offer it makes here. */
  readonly offerer:  string;
  readonly retired:  { readonly steward: string; readonly retire: string } | null;
  /** Retires the table carries for this offer that count nothing (`retire-unauthorised`: no charter seat sealed them). */
  readonly refusedRetires: CanonOfferStanding["refusedRetires"];
  readonly records:  ReadonlyArray<{ readonly title: string; readonly digest: string; readonly base: string | null; readonly freshness: OfferFreshness }>;
  /** True where any record reads `canon-is-fresher`: a warning, never a refusal. */
  readonly fresher:  boolean;
}

async function freshnessRows(ports: CanonOfferPorts, offer: CanonOffer) {
  const canon = await ports.canon(offer.body.bag);
  const rows = [];
  for (const r of offer.body.records) {
    const record = canon ? await canon.get(r.title) : null;
    rows.push({ r, record, freshness: offerFreshness(r, canonDigestOf(record)) });
  }
  return rows;
}

/** LIST: every offer the board counts (open ones alone unless `all`), optionally for one bag, each record's freshness read now. */
export async function readCanonOffers(ports: CanonOfferPorts, args: { readonly bag?: string; readonly all?: boolean } = {}):
  Promise<{ readonly offers: readonly CanonOfferListing[]; readonly setAside: readonly CanonOfferSetAside[] }> {
  const want = args.bag === undefined ? null : bagOf(args.bag);
  const folded = foldCanonOffers(ports.board.doc(), ports.nexus);
  const offers: CanonOfferListing[] = [];
  for (const s of folded.offers) {
    if (want !== null && s.offer.body.bag !== want) continue;
    if (s.retired !== null && args.all !== true) continue;
    const rows = await freshnessRows(ports, s.offer);
    offers.push({
      cid: s.offer.cid, bag: s.offer.body.bag, offerer: s.offer.body.offerer,
      retired: s.retired ? { steward: s.retired.body.steward, retire: s.retired.cid } : null,
      refusedRetires: s.refusedRetires,
      records: rows.map(({ r, freshness }) => ({ title: r.title, digest: r.digest, base: r.base, freshness })),
      fresher: rows.some((x) => x.freshness === "canon-is-fresher"),
    });
  }
  return { offers, setAside: folded.setAside };
}

function standingOf(ports: CanonOfferPorts, cid: string): CanonOfferStanding {
  const s = foldCanonOffers(ports.board.doc(), ports.nexus).offers.find((o) => o.offer.cid === cid.trim().toLowerCase());
  if (!s) throw new CanonOfferRefused("offer-unknown", `no offer under ${cid.slice(0, 16)}… counts on this Nexus's offer table as this door reads it now (a replica of the table that trails its writer reads the same; \`lares meme offer show\` names what counts)`);
  return s;
}

/** SHOW: one offer, each record's freshness and its field diff against canon now. */
export async function showCanonOffer(ports: CanonOfferPorts, cid: string): Promise<CanonOfferListing & {
  readonly diffs: ReadonlyArray<{ readonly title: string; readonly fields: readonly OfferFieldDiff[] }>;
}> {
  const s = standingOf(ports, cid);
  const rows = await freshnessRows(ports, s.offer);
  return {
    cid: s.offer.cid, bag: s.offer.body.bag, offerer: s.offer.body.offerer,
    retired: s.retired ? { steward: s.retired.body.steward, retire: s.retired.cid } : null,
    refusedRetires: s.refusedRetires,
    records: rows.map(({ r, freshness }) => ({ title: r.title, digest: r.digest, base: r.base, freshness })),
    fresher: rows.some((x) => x.freshness === "canon-is-fresher"),
    diffs: rows.map(({ r, record }) => ({ title: r.title, fields: offerDiff(r, record) })),
  };
}

export type CanonPromoteOutcome =
  | { readonly moved: false; readonly cid: string; readonly retire: string; readonly why: "retired" }
  | {
    readonly moved: true; readonly cid: string; readonly bag: string; readonly wrote: readonly string[]; readonly already: readonly string[];
    readonly over: ReadonlyArray<{ readonly title: string; readonly canon: string | null }>;
    /** The canon document's heads once the write landed (null where the store rests on no document): the retire's door waits on them. */
    readonly canonHeads: readonly string[] | null;
  };

/**
 * PROMOTE (the steward's Kahu hand): clear the Kahu reach on the offer's bag FIRST (a non-steward face refuses `kahu-reach` before
 * a single canon read decides anything), then THE SEAT: the vessel must hold a seat of the Nexus's charter, proven off the lineage
 * (`offer-retire-unseated` otherwise), because the retire that closes the offer seals under that seat alone. The check stands at
 * this door, so no caller writes canon from a vessel that could never retire. Then decide, and write the offered bytes into canon.
 * It writes no retire: the RETIRE seals under the seat's key (`retireCanonOffer`), which rests where the canon write's island does
 * not. The outcome names the canon document's heads after the write, so the retire's door waits on those heads and on no clock.
 * Until the retire lands the offer reads open, and a replayed promotion writes nothing (every record reads `landed`).
 */
export async function promoteCanonOffer(ports: CanonOfferPorts & {
  /** The Kahu reach for one bag (`requireKahuReach` over the vessel's source): throws for a hand outside the cabal. */
  readonly requireReach: (bag: string) => Promise<void>;
  /** The charter seat this vessel holds (a read of names, never an open), or null where it holds none. */
  readonly seat:         () => Promise<OfferSeat | null>;
  readonly canonWrite:   (bag: string) => Promise<OfferRecordWriter | null>;
}, args: { readonly cid: string; readonly overFresher?: boolean }): Promise<CanonPromoteOutcome> {
  // The bag the reach clears comes off the board's row; a row that fails verification names no bag, and so reaches no canon.
  const s = standingOf(ports, args.cid);
  await ports.requireReach(s.offer.body.bag);
  const held = await ports.seat();
  if (held === null) throw new CanonOfferRefused("offer-retire-unseated", "this vessel holds no seat of the Nexus's charter, so it could seal no retire for the offer; nothing was written (promote from a vessel that holds a charter seat)");
  requireCharterSeat({ nexus: ports.nexus, steward: held });
  const canon = await ports.canon(s.offer.body.bag);
  const digests = new Map<string, string | null>();
  for (const r of s.offer.body.records) digests.set(r.title, canonDigestOf(canon ? await canon.get(r.title) : null));
  const decision = decideCanonPromote({ standing: s, canonDigest: (t) => digests.get(t) ?? null, overFresher: args.overFresher === true });
  if (decision.act === "held") return { moved: false, cid: s.offer.cid, retire: decision.retire.cid, why: "retired" };
  if (decision.act === "refuse") {
    throw new CanonOfferRefused("offer-base-moved", `${CANON_IS_FRESHER} under ${decision.fresher.join(", ")}: read the diff (\`lares meme offer show\`), then promote with an explicit choice (--over-fresher) or leave the offer open`);
  }
  const writer = await ports.canonWrite(s.offer.body.bag);
  if (!writer) throw new Error(`canon-offer: ${s.offer.body.bag} reaches no writable canon store here`);
  for (const r of decision.writes) await writer.put(canonRecordOf(r));
  const heads = writer.heads?.() ?? null;
  return { moved: true, cid: s.offer.cid, bag: s.offer.body.bag, wrote: decision.writes.map((r) => r.title), already: decision.landed.map((r) => r.title), over: decision.over, canonHeads: heads ? [...heads] : null };
}

/** The steward's key stands a seat of the Nexus's charter at its epoch, proven off the lineage it carries; else `offer-retire-unseated`. */
function requireCharterSeat(ports: { readonly nexus: string; readonly steward: OfferSeat }): void {
  const proven = rosterOfLineage(ports.nexus, ports.steward.lineage, ports.steward.epoch);
  if (!proven.ok || !proven.roster.keys.includes(ports.steward.key)) {
    throw new CanonOfferRefused("offer-retire-unseated", `the key ${ports.steward.key.slice(0, 16)}… stands no seat of this Nexus's charter at that epoch, so it retires nothing`);
  }
}

export type CanonRetireOutcome =
  | { readonly retired: false; readonly cid: string; readonly retire: string; readonly why: "retired" }
  /** This door's replica of canon has not yet taken the promotion's write: the retire still pends, and nothing landed here. */
  | { readonly retired: false; readonly cid: string; readonly why: "canon-trails" }
  | { readonly retired: true; readonly cid: string; readonly retire: string };

/**
 * RETIRE (the steward's seat): only once canon carries every offered digest (`offer-not-landed` otherwise: a retire never runs
 * ahead of the canon write it records), seal a retire under a seat of the Nexus's charter, proven by the lineage it carries, and
 * land it keyed to the offer's CID and its own. A seat the lineage does not prove refuses `offer-retire-unseated` before it signs.
 * A replay meets the standing retire and lands nothing.
 */
export async function retireCanonOffer(ports: CanonOfferPorts & {
  readonly steward: OfferSteward;
  /**
   * THE CAUSAL CHECK AFTER A PROMOTION. A retire that follows a promotion hands this in: it resolves false where the host's read
   * of the bag's canon lacks the heads the promotion answered. False answers `canon-trails`: the canon write stands, so the
   * retire PENDS and refuses nothing. Absent: one read decides.
   */
  readonly carried?: (bag: string) => Promise<boolean>;
},
  args: { readonly cid: string; readonly over?: ReadonlyArray<{ readonly title: string; readonly canon: string | null }> }): Promise<CanonRetireOutcome> {
  const s = standingOf(ports, args.cid);
  if (s.retired !== null) return { retired: false, cid: s.offer.cid, retire: s.retired.cid, why: "retired" };
  requireCharterSeat(ports);
  if (ports.carried !== undefined && !(await ports.carried(s.offer.body.bag))) return { retired: false, cid: s.offer.cid, why: "canon-trails" };
  const canon = await ports.canon(s.offer.body.bag);
  const unlanded: string[] = [];
  for (const r of s.offer.body.records) if (!sameDigest(canonDigestOf(canon ? await canon.get(r.title) : null), r.digest)) unlanded.push(r.title);
  if (unlanded.length > 0) throw new CanonOfferRefused("offer-not-landed", `canon does not yet carry ${unlanded.join(", ")}; promote first, then retire`);
  const retire = await signCanonOfferRetire({
    kind: CANON_OFFER_RETIRE_DOMAIN, nexus: ports.nexus, offer: s.offer.cid, steward: ports.steward.key, epoch: ports.steward.epoch,
    landed: s.offer.body.records.map((r) => ({ title: r.title, digest: r.digest })), over: [...(args.over ?? [])],
  }, ports.steward);
  ports.board.change((draft) => { writeCanonOfferRetire(draft, retire); });
  return { retired: true, cid: s.offer.cid, retire: retire.cid };
}

// ── THE RELEASE WIRING ────────────────────────────────────────────────────────────────────────────────

/** The ports a floor cut reads: the floor the chain stands on, each house-canon slug's live rows, and the CAS the release reads. */
export interface ReleaseFloorPorts {
  /** The floor the next release builds over: the chain head's manifest where one counts, else the vessel's pinned floor. */
  readonly prior:     () => Promise<{ readonly manifestCid: string; readonly bytes: Uint8Array } | null>;
  /** One house-canon slug's live rows off its canon document, or null where this vessel reaches no such document. */
  readonly canonTiddlers: (slug: string) => Promise<Readonly<Record<string, LarTiddlerRecord>> | null>;
  /** The tier a bag's OWN declaration names on this vessel (its `meta.mem` `cap-tier`), or null where no declaration stands here. */
  readonly tier:      (slug: string) => Promise<CapTier | null> | CapTier | null;
  /** One blob of the prior floor by CID (a snapshot the prior manifest names), or null where this CAS holds none. */
  readonly blob:      (cid: string) => Promise<Uint8Array | null>;
  /** Stage the cut's blobs (the manifest and each fresh snapshot) where the release door and the porch read them. */
  readonly stage:     (blobs: ReadonlyArray<{ readonly cid: string; readonly bytes: Uint8Array }>) => Promise<void>;
  /** The engine digest this vessel's genesis names; a prior floor whose engine differs refuses `floor-engine-unoffered`. Required: no cut
   *  passes the guard, and a genesis that names no engine refuses the cut. */
  readonly genesisEngine: () => Promise<string | null> | string | null;
}

/** The fewest rows a prior snapshot holds before the thin read weighs it: a holding of a handful of rows halves by one retire. */
export const FLOOR_THIN_MIN_PRIOR = 16;
/**
 * WHETHER A LIVE ROW COUNT READS THIN against the prior snapshot's: under HALF of it. Canon grows from release to release, and a
 * retire burns a few memes of a bag that holds hundreds of rows, so no lawful release sheds half a bag in one cut; a canon
 * document seeded while another document answered its doors holds none or a handful. Half parts the two with room on both sides.
 */
export function floorCutReadsThin(live: number, prior: number): boolean {
  return prior >= FLOOR_THIN_MIN_PRIOR && live * 2 < prior;
}

/** A release cut refused BY NAME: each slug whose live canon reads thin against the prior floor, with both counts. */
export class FloorCutThin extends Error {
  readonly refusal = "floor-cut-thin" as const;
  constructor(readonly thin: ReadonlyArray<{ readonly slug: string; readonly live: number; readonly prior: number | null }>) {
    const named = thin.map((t) => t.prior === null
      ? `${t.slug} (${t.live} live row${t.live === 1 ? "" : "s"}; this CAS holds no prior snapshot to weigh them against)`
      : `${t.slug} (${t.live} live row${t.live === 1 ? "" : "s"} under ${t.prior})`).join(", ");
    super(`floor-cut-thin: live canon reads thin against the prior floor for ${named}; a release would publish that to every reader. Seed the canon document first, or name each slug thin on purpose: ${thin.map((t) => `--thin ${t.slug}`).join(" ")}`);
    this.name = "FloorCutThin";
  }
}

/**
 * CUT THE FLOOR A RELEASE NAMES, from live canon (a promotion's writes among it): every slug the prior floor names re-cuts off its
 * canon document, a slug this vessel reaches no document for keeps the prior snapshot (named in `kept`), and the blobs stage
 * BEFORE the manifest answers, so `nexus release` finds the floor whole. Cutting an unmoved canon answers the prior's own CID.
 * A slug whose bag declares a tier the floor never carries (`floorCarriesTier`) LEAVES the cut manifest (named in `dropped`), so
 * a floor that once carried it stops at the next release; a bag with no declaration on this vessel keeps its standing, and the
 * system canon never drops.
 * A THIN SNAPSHOT REFUSES. A slug whose live rows count under half the prior snapshot's (`floorCutReadsThin`), or whose prior
 * snapshot this CAS cannot answer for the weighing, refuses the whole cut by name (`FloorCutThin`) before anything stages,
 * unless `args.thin` names that slug: the steward's explicit word that the bag shrank on purpose.
 */
/** One title a cut moved, with the hand its live record names (`modifier`, else its authority), or null where it names none. */
export interface FloorCutEdit { readonly title: string; readonly by: string | null }

/** What one moved slug publishes since the prior floor: each title added, changed and removed. */
export interface FloorCutDiff {
  readonly slug:    string;
  readonly added:   readonly FloorCutEdit[];
  readonly changed: readonly FloorCutEdit[];
  readonly removed: readonly FloorCutEdit[];
}

/** The hand a live record names: its TW5 `modifier`, else the authority its meta carries; null where it names neither. */
function editHandOf(record: LarTiddlerRecord | undefined): string | null {
  const modifier = (record?.tiddler as Record<string, unknown> | undefined)?.["modifier"];
  if (typeof modifier === "string" && modifier.trim() !== "") return modifier;
  const authority = record?.meta?.authority;
  return typeof authority === "string" && authority.trim() !== "" ? authority : null;
}

/**
 * THE CUT'S DIFF (operator ruling 2026-12-03, work/edit-not-publish): the household realm edits canon and the Kahu publishes it, so
 * the cut names what it publishes. Both sides read as snapshot rows (the prior's and the cut's own), so a field the floor never
 * carries moves nothing here; the hand reads off the live record.
 */
export function floorCutDiff(slug: string, before: Readonly<Record<string, LarTiddlerRecord>>, after: Readonly<Record<string, LarTiddlerRecord>>,
  live: Readonly<Record<string, LarTiddlerRecord>>): FloorCutDiff {
  const edit = (title: string): FloorCutEdit => ({ title, by: editHandOf(live[title]) });
  const added: FloorCutEdit[] = [], changed: FloorCutEdit[] = [], removed: FloorCutEdit[] = [];
  for (const title of Object.keys(after).sort()) {
    const prior = before[title];
    if (prior === undefined) added.push(edit(title));
    else if (canonicalJson(prior) !== canonicalJson(after[title])) changed.push(edit(title));
  }
  for (const title of Object.keys(before).sort()) if (after[title] === undefined) removed.push(edit(title));
  return { slug, added, changed, removed };
}

export async function cutReleaseFloor(ports: ReleaseFloorPorts, args: { readonly thin?: readonly string[] } = {}): Promise<{
  readonly manifestCid: string; readonly manifestBytes: Uint8Array; readonly prior: string;
  readonly cut: readonly string[]; readonly kept: readonly string[]; readonly moved: readonly string[]; readonly dropped: readonly string[];
  /** Per moved slug, what this cut publishes since the prior floor; a slug whose prior snapshot this CAS cannot open names every row added. */
  readonly diff: readonly FloorCutDiff[];
}> {
  const prior = await ports.prior();
  if (prior === null) throw new Error("floor-cut refused: no prior floor stands here (no genesis floor and no release), so a cut has no engine to carry");
  const opened = readFloorManifest(prior.bytes);
  if ("refusal" in opened) throw new Error(`floor-cut refused: the prior floor reads unread (${opened.refusal}: ${opened.reason})`);
  const canon: Record<string, Readonly<Record<string, LarTiddlerRecord>>> = {};
  const kept: string[] = [];
  const dropped: string[] = [];
  for (const slug of floorSlugs(opened.manifest)) {
    const tier = FLOOR_REQUIRED_SLUGS.includes(slug) ? null : await ports.tier(slug);
    if (tier !== null && !floorCarriesTier(tier)) { dropped.push(slug); continue; }
    const rows = await ports.canonTiddlers(slug);
    if (rows === null) kept.push(slug); else canon[slug] = rows;
  }
  const thin: Array<{ slug: string; live: number; prior: number | null }> = [];
  for (const slug of Object.keys(canon).sort()) {
    if (args.thin?.includes(slug)) continue;
    const live = Object.values(canon[slug]!).filter((r) => r && r.meta?.deleted !== true).length;
    const cid = opened.manifest.snapshots[slug]!;
    const bytes = await ports.blob(cid);
    const snap = bytes ? openFloorSnapshot(bytes, cid) : null;
    if (snap === null || "refusal" in snap) { thin.push({ slug, live, prior: null }); continue; }
    const priorCount = Object.keys(snap.rows).length;
    if (floorCutReadsThin(live, priorCount)) thin.push({ slug, live, prior: priorCount });
  }
  if (thin.length > 0) throw new FloorCutThin(thin);
  const genesisEngine = await ports.genesisEngine();
  if (genesisEngine === null) throw new FloorManifestRefusal("floor-engine-unoffered", "floor-cut refused: this vessel's genesis names no engine, so no cut can show it carries the one genesis names");
  const cut = cutCanonFloor({ prior: opened.manifest, canon, drop: dropped, genesisEngine });
  await ports.stage([
    // Each cut bag stages whole: its snapshot, census, record index and every record's envelope (floor-design §18 G3).
    ...Object.values(cut.snapshots).flatMap((s) => [{ cid: s.cid, bytes: s.bytes }, { cid: s.census.cid, bytes: s.census.bytes }, s.index, ...s.envelopes]),
    { cid: cut.manifestCid, bytes: cut.manifestBytes },
  ]);
  const moved = Object.keys(canon).filter((slug) => cut.manifest.snapshots[slug] !== opened.manifest.snapshots[slug]).sort();
  const diff: FloorCutDiff[] = [];
  for (const slug of moved) {
    const priorCid = opened.manifest.snapshots[slug];
    const priorBytes = priorCid ? await ports.blob(priorCid) : null;
    const before = priorCid && priorBytes ? openFloorSnapshot(priorBytes, priorCid) : null;
    const after = openFloorSnapshot(cut.snapshots[slug]!.bytes, cut.snapshots[slug]!.cid);
    if ("refusal" in after) throw new Error(`floor-cut refused: the cut's own ${slug} snapshot reads unread (${after.refusal}: ${after.reason})`);
    diff.push(floorCutDiff(slug, before !== null && !("refusal" in before) ? before.rows : {}, after.rows, canon[slug]!));
  }
  return { manifestCid: cut.manifestCid, manifestBytes: cut.manifestBytes, prior: prior.manifestCid, cut: Object.keys(canon).sort(), kept, moved, dropped, diff };
}
