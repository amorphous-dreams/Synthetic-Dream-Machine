/**
 * canon-offer — THE OFFERING DOOR into house canon: a face offers records from its own working layer toward a house-canon bag,
 * the Kahu steward reviews them and carries what they keep into canon by the checkout (canon moves by the checkout alone; road
 * step-5b §A burned the live-canon promotion no release read), and a release after the steward's cut carries them to every face.
 *
 * The loop (offering#/the-canon-offer): OFFER → CARRY (the steward's checkout edit) → RELEASE → ACCEPT → READ. This module
 * holds the offer whole and the decisions it turns on; the release (`floor-release`) and the accept (`floor-pin`) stand as they stood, and the steward's
 * checkout cut (`lares nexus release cut=true`) cuts the floor a release names; `floorCutDiff` names what that cut publishes.
 *
 * "A gift announces itself; the receiver ratchets." An OFFER is a signed, immutable record keyed by its CID (sha-256 hex of the
 * body's canonical bytes): the offering face's key at that Nexus signs `{kind, nexus, bag, offerer, records}`, each record naming its
 * fields, its carrier digest (`carrierHashOf`, the identity every carrier already carries) and its FORK BASE: the carrier digest
 * of the canon record the working copy forked from (`overrideBase`), or null for a title canon did not hold. No clock, counter
 * or arrival order rides it; the same offer twice keys the same entry, so a replay lands nothing.
 *
 * THE OFFER TABLE (`canonOfferDocUrl`): one board per Nexus, beside the Kahu realm and never in it. Appending a self-certifying
 * entry grants nothing, so a face outside the Kahu cabal offers WITHOUT any write to canon: canon moves only by the steward's checkout.
 *
 * FRESHNESS WARNS, NEVER REFUSES A READ. A record whose base names a carrier other than canon's current one reads "canon is fresher"
 * in every listing, never an auto-merge. CARRIED READS OFF CANON ITSELF: an offer whose every record reads `landed` (canon holds
 * the offered bytes) reads `carried`, and the listing hides it unless asked for all. No retire record, no seat, no second act: the
 * offer entry stays, and canon's own bytes answer whether the steward carried it.
 *
 * ONE DECISION, BOTH HOSTS. `openCanonOffer`, `verifyCanonOffer`, `foldCanonOffers`, `offerFreshness` and `offerDiff` hold the
 * whole logic; `offerCanonRecords`, `readCanonOffers` and `showCanonOffer` compose them over capability-named
 * ports (the board, the source layer, canon's read), which the daemon island binds on node and browser alike.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer
 */
import type { ActSigner } from "./named-act.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { CANON_OFFER_DOMAIN, CANON_OFFER_KEY_DOMAIN } from "./domains.js";
import { canonicalJsonBytes, hex, sha256HexBytesSync, utf8Bytes } from "./crypto.js";
import { rootAddressOf } from "./family.js";
import { verifyEd25519 } from "./ed25519-door.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { storedLarRecord } from "./stored-record.js";
import { carrierHashOf } from "./carrier-form.js";
import { digestsEqual } from "./agile-digest.js";
import { overrideBaseOf } from "./override-base.js";
import { isHouseCanonBag } from "./kahu-canon-reach.js";
import { projectionWithheld, resolvedTitlePath } from "./projection-filter.js";
import { bagUri, ANSWER_HOME_ID, SECRET_HOME_ID, isHandStoreUri } from "./lar-uris.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import type { FloorIndex, FloorIndexEntry } from "./floor-manifest.js";
import { ownEntry } from "./stored-value.js";

export { CANON_OFFER_DOMAIN };

/** The board entry prefix an offer lands under, keyed by its CID. */
export const CANON_OFFER_PREFIX = "$:/lar/canon-offer/" as const;
/**
 * THE OFFER'S BOUNDS, ONE LAW IN TWO MEASURES. An offer stays a gift a person reviews, never a bulk import:
 *   · it carries at most `CANON_OFFER_MAX_MEMES` MEMES. A meme rests as a root record and the slot records it calls
 *     (`<root>#/<slot>`), and the whole meme counts ONCE (`offeredMemeRoot`), so any single meme rides whole whatever its slot count;
 *   · its board entry holds at most `CANON_OFFER_RECORD_MAX` characters, the bound every reader folds by (a write to a shared board
 *     never buys unbounded parsing). The entry bound caps the bytes the meme count leaves open.
 * `openCanonOffer` refuses either by name (`offer-too-many`, `offer-too-large`) before an entry lands, so no offer lands that its
 * readers then set aside.
 */
export const CANON_OFFER_MAX_MEMES = 64;
export const CANON_OFFER_RECORD_MAX = 1024 * 1024;
/** The entry's envelope beside its body (`{"body":…,"cid":"<64 hex>","sig":"<128 hex>"}`), with room: the open weighs the body plus this. */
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

/** Why an offer or a read refuses, by name. */
export type CanonOfferRefusal =
  | "offer-not-canon"          // the bag names no house-canon bag
  | "offer-empty"              // no record named
  | "offer-too-many"           // past CANON_OFFER_MAX_MEMES (a root and its slot records count once)
  | "offer-too-large"          // the board entry would pass CANON_OFFER_RECORD_MAX
  | "offer-withheld-title"     // a withheld or `cap/**` title never leaves its home
  | "offer-title-doubled"      // one title named twice
  | "offer-not-in-source"      // the source layer holds no live record of the title
  | "offer-no-nexus"           // no Nexus stands to offer toward
  | "offer-foreign-nexus"      // the caller named a Nexus other than the one this vessel's charter stands in
  | "offer-unknown";           // no offer under that CID counts on the board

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
/** The fields a body holds, and no other: an entry that carries one more reads malformed, so no identity rides beside the seal. */
const OFFER_BODY_FIELDS: readonly string[] = ["kind", "nexus", "bag", "offerer", "records"];

export interface CanonOffer { readonly body: CanonOfferBody; readonly cid: string; readonly sig: string }

/** The face's offer hand at one Nexus: its offer key (hex) and the signature it answers (hex), asked by the act (`named-act`). */
export interface OfferSigner { readonly key: string; readonly sign: ActSigner }

// ── THE TITLE LAW ─────────────────────────────────────────────────────────────────────────────────────

const HOME_PREFIXES = [ANSWER_HOME_ID, SECRET_HOME_ID];
const CAP_PATH = /^lar:\/\/\/ha\.ka\.ba\/bags\/[^/]+\/cap(?:\/|$)/;

/**
 * Whether a title stays home: the projection filter's base (TW5's volatile namespaces: temp, state, status, story, history), the
 * answer and secret homes, the hand's store records (`$:/lares/hand/`, which rest in the vessel's sealed custody entry alone), and every `cap/**`
 * entry under a bag home (`bags/<home>/cap/…`), read on the title's resolved path so no spelling slips past. The hand store prefix holds
 * by name, never by a header comment: the kāpae read of an unstring entry trusts that no door writes one, so no wiki layer may carry
 * an entry a hand store reader could mistake for the custody entry's.
 */
export function offerWithheldTitle(title: string): boolean {
  if (projectionWithheld(title)) return true;
  if (isHandStoreUri(title)) return true;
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
    if (v === undefined || v === null || k === "bag" || k === "creator" || k === "modifier") continue;
    if (Array.isArray(v)) out[k] = v.map((x) => String(x));
    else if (Object.prototype.toString.call(v) === "[object Date]") out[k] = dateString(v as Date);
    else out[k] = String(v);
  }
  return out;
}

/** The record canon takes from an offered record: its fields, no meta. */
export function canonRecordOf(r: CanonOfferedRecord): LarTiddlerRecord {
  const { creator: _creator, modifier: _modifier, ...fields } = r.fields;
  return { tiddler: { ...fields, title: r.title } as LarTiddlerRecord["tiddler"] };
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
 * the seed relates the two or reaches the atom key from either. Whoever keeps the seed derives here, signs and keeps nothing; an
 * island asks that keeper by named act (`offer-key`, then `canon-offer`).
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
 * many memes, an entry too large, a doubled title or a withheld one. Records sort by title, so one set of records opens one body whatever the order named.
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
  if (weight > CANON_OFFER_RECORD_MAX) throw new CanonOfferRefused("offer-too-large", `this offer's board entry would hold about ${weight} characters, past the ${CANON_OFFER_RECORD_MAX} every reader folds; offer fewer memes at once`);
  return body;
}

export async function signCanonOffer(body: CanonOfferBody, signer: OfferSigner): Promise<CanonOffer> {
  if (signer.key !== body.offerer) throw new Error("canon-offer: the signer's key differs from the body's offerer");
  return { body, cid: canonOfferCid(body), sig: await signer.sign(canonOfferBodyBytes(body), { act: "canon-offer", record: body }) };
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

/** Coerce a value into an offer's body at its exact shape, or null. */
export function readCanonOfferBody(b: unknown): CanonOfferBody | null {
  if (!isRecord(b)) return null;
  if (b["kind"] !== CANON_OFFER_DOMAIN) return null;
  if (Object.keys(b).some((k) => !OFFER_BODY_FIELDS.includes(k))) return null;
  for (const k of ["nexus", "bag", "offerer"] as const) if (typeof b[k] !== "string") return null;
  if (!Array.isArray(b["records"])) return null;
  const records: CanonOfferedRecord[] = [];
  for (const r of b["records"]) { const read = readOfferedRecord(r); if (read === null) return null; records.push(read); }
  return { kind: CANON_OFFER_DOMAIN, nexus: b["nexus"] as string, bag: b["bag"] as string, offerer: b["offerer"] as string, records };
}

/** Coerce a value into an offer at its exact shape, or null. Verifies nothing. */
export function readCanonOffer(value: unknown): CanonOffer | null {
  if (!isRecord(value) || typeof value["cid"] !== "string" || typeof value["sig"] !== "string") return null;
  const body = readCanonOfferBody(value["body"]);
  return body && { body, cid: value["cid"], sig: value["sig"] };
}

/** What a reader finds wrong in a body before it reads any signature: a bag outside canon, a title that stays home, a record its digest does not name; null where nothing. */
export function canonOfferBodyFault(body: CanonOfferBody): "not-canon" | "withheld-title" | "title-differs" | "digest-differs" | null {
  if (!isHouseCanonBag(body.bag)) return "not-canon";
  for (const r of body.records) {
    if (offerWithheldTitle(r.title)) return "withheld-title";
    if (r.fields["title"] !== r.title) return "title-differs";
    if (carrierHashOf(r.fields) !== r.digest) return "digest-differs";
  }
  return null;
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
    const fault = canonOfferBodyFault(offer.body);
    if (fault !== null) return { ok: false, reason: fault };
    if (!verifyEd25519(offer.sig, canonOfferBodyBytes(offer.body), offer.body.offerer)) return { ok: false, reason: "sig-fails" };
    return { ok: true, offer };
  } catch {
    return { ok: false, reason: "malformed-offer" };
  }
}

// ── THE BOARD ─────────────────────────────────────────────────────────────────────────────────────────

/** The offer table as a door holds it: a document and its change. */
export interface CanonOfferBoard { doc(): LarDoc | undefined; change(fn: (draft: LarDoc) => void): unknown }

/** Land an offer entry. Call INSIDE `change()`. Answers false where the entry already stands (a replay lands nothing); THROWS
 *  `offer-too-large` for an entry past `CANON_OFFER_RECORD_MAX`, which no reader would fold. */
export function writeCanonOffer(draft: LarDoc, offer: CanonOffer): boolean {
  const key = `${CANON_OFFER_PREFIX}${offer.cid}`;
  if (Object.hasOwn(draft.tiddlers, key)) return false;
  const text = JSON.stringify(offer);
  // The last guard of the entry bound (`openCanonOffer` weighs it first): an entry no reader folds never lands.
  if (text.length > CANON_OFFER_RECORD_MAX) throw new CanonOfferRefused("offer-too-large", `this offer's board entry holds ${text.length} characters, past the ${CANON_OFFER_RECORD_MAX} every reader folds`);
  draft.tiddlers[key] = storedLarRecord(key, { text }, "canon-offer");
  return true;
}

/** An entry the fold set aside, and why. */
export interface CanonOfferSetAside { readonly key: string; readonly reason: string }

function entriesUnder(doc: LarDoc | undefined, prefix: string): Array<{ key: string; value: unknown }> {
  const out: Array<{ key: string; value: unknown }> = [];
  for (const [title, entry] of Object.entries(doc?.tiddlers ?? {})) {
    if (!title.startsWith(prefix)) continue;
    const text = tiddlerText(entry);
    if (text === null || text.length > CANON_OFFER_RECORD_MAX) { out.push({ key: title.slice(prefix.length), value: undefined }); continue; }
    try { out.push({ key: title.slice(prefix.length), value: JSON.parse(text) as unknown }); } catch { out.push({ key: title.slice(prefix.length), value: undefined }); }
  }
  return out;
}

/** Fold the board: every offer that verifies for `nexus`, CID-sorted. */
export function foldCanonOffers(doc: LarDoc | undefined, nexus: string): { readonly offers: readonly CanonOffer[]; readonly setAside: readonly CanonOfferSetAside[] } {
  const setAside: CanonOfferSetAside[] = [];
  const offers: CanonOffer[] = [];
  for (const { key, value } of entriesUnder(doc, CANON_OFFER_PREFIX)) {
    if (!HEX64.test(key)) { setAside.push({ key, reason: "malformed-offer" }); continue; }
    const v = verifyCanonOffer({ record: value, keyedBy: key, nexus });
    if (!v.ok) { setAside.push({ key, reason: v.reason }); continue; }
    offers.push(v.offer);
  }
  offers.sort((a, b) => (a.cid < b.cid ? -1 : 1));
  return { offers, setAside };
}

// ── FRESHNESS · DIFF ───────────────────────────────────────────────────────────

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

// ── THE COMPOSITIONS OVER PORTS ───────────────────────────────────────────────────────────────────────

/** A store a door reads records from (a working layer, canon). */
export interface OfferRecordReader { get(title: string): Promise<LarTiddlerRecord | null> }

/** The ports every offer door reads: the Nexus, the board, and canon's read by bag. */
export interface CanonOfferPorts {
  readonly nexus: string;
  readonly board: CanonOfferBoard;
  readonly canon: (bag: string) => Promise<OfferRecordReader | null>;
}

/** The outcome of an offer: the offer and whether this act landed its entry. */
export interface CanonOfferOutcome { readonly offer: CanonOffer; readonly landed: boolean }

/**
 * OFFER: read each named title off the face's own source layer (its working layer), take each record's fork base off its
 * `overrideBase` (null where it names none), seal the offer under the face's offer key at this Nexus and append it to the board. It writes nothing
 * else: no canon read gates it and no canon document moves.
 */
export async function offerCanonRecords(ports: CanonOfferPorts & {
  /** The face's working layer: its records by title, and the live titles it holds (the fragment expansion reads them). */
  readonly source: OfferRecordReader & { listVisible(): Promise<string[]>; /** The layers it reads, for a refusal to name. */ readonly reads?: readonly string[] };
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
      throw new CanonOfferRefused("offer-not-in-source", `${ports.source.reads?.join(" and ") ?? "the working layer"} ${(ports.source.reads?.length ?? 1) > 1 ? "hold" : "holds"} no live record of "${title}"`);
    }
    records.push({ record, base: overrideBaseOf(record) });
  }
  const body = openCanonOffer({ nexus: ports.nexus, bag, offerer: ports.signer.key, records });
  const offer = await signCanonOffer(body, ports.signer);
  let landed = false;
  await ports.board.change((draft) => { landed = writeCanonOffer(draft, offer); });
  return { offer, landed };
}

/** One entry of a listing: the offer, whether canon carries it whole, and each record's freshness against canon now. */
export interface CanonOfferListing {
  readonly cid:      string;
  readonly bag:      string;
  /** The offering face's offer key at this Nexus: one offerer reads the same on every offer it makes here. */
  readonly offerer:  string;
  /** True where canon holds every offered record's bytes (each reads `landed`): the steward carried it, and it leaves the open list. */
  readonly carried:  boolean;
  readonly records:  ReadonlyArray<{ readonly title: string; readonly digest: string; readonly base: string | null; readonly freshness: OfferFreshness }>;
  /** True where any record reads `canon-is-fresher`: a warning, never a refusal. */
  readonly fresher:  boolean;
}

async function freshnessEntries(ports: CanonOfferPorts, offer: CanonOffer) {
  const canon = await ports.canon(offer.body.bag);
  const entries = [];
  for (const r of offer.body.records) {
    const record = canon ? await canon.get(r.title) : null;
    entries.push({ r, record, freshness: offerFreshness(r, canonDigestOf(record)) });
  }
  return entries;
}

function listingOf(offer: CanonOffer, entries: Awaited<ReturnType<typeof freshnessEntries>>): CanonOfferListing {
  return {
    cid: offer.cid, bag: offer.body.bag, offerer: offer.body.offerer,
    carried: entries.every((x) => x.freshness === "landed"),
    records: entries.map(({ r, freshness }) => ({ title: r.title, digest: r.digest, base: r.base, freshness })),
    fresher: entries.some((x) => x.freshness === "canon-is-fresher"),
  };
}

/** LIST: every offer the board counts (open ones alone unless `all`; carried ones leave), optionally for one bag, each record's freshness read now. */
export async function readCanonOffers(ports: CanonOfferPorts, args: { readonly bag?: string; readonly all?: boolean } = {}):
  Promise<{ readonly offers: readonly CanonOfferListing[]; readonly setAside: readonly CanonOfferSetAside[] }> {
  const want = args.bag === undefined ? null : bagOf(args.bag);
  const folded = foldCanonOffers(ports.board.doc(), ports.nexus);
  const offers: CanonOfferListing[] = [];
  for (const offer of folded.offers) {
    if (want !== null && offer.body.bag !== want) continue;
    const listing = listingOf(offer, await freshnessEntries(ports, offer));
    if (listing.carried && args.all !== true) continue;
    offers.push(listing);
  }
  return { offers, setAside: folded.setAside };
}

function standingOf(ports: CanonOfferPorts, cid: string): CanonOffer {
  const s = foldCanonOffers(ports.board.doc(), ports.nexus).offers.find((o) => o.cid === cid.trim().toLowerCase());
  if (!s) throw new CanonOfferRefused("offer-unknown", `no offer under ${cid.slice(0, 16)}… counts on this Nexus's offer table as this door reads it now (a replica of the table that trails its writer reads the same; \`lares meme offer show\` names what counts)`);
  return s;
}

/** SHOW: one offer, each record's freshness and its field diff against canon now. */
export async function showCanonOffer(ports: CanonOfferPorts, cid: string): Promise<CanonOfferListing & {
  readonly diffs: ReadonlyArray<{ readonly title: string; readonly fields: readonly OfferFieldDiff[] }>;
}> {
  const offer = standingOf(ports, cid);
  const entries = await freshnessEntries(ports, offer);
  return {
    ...listingOf(offer, entries),
    diffs: entries.map(({ r, record }) => ({ title: r.title, fields: offerDiff(r, record) })),
  };
}

// ── THE RELEASE CUT'S DIFF ────────────────────────────────────────────────────────────────────────────

/** One title a cut moved, with the hand its floor entry names (`modifier`), or null where it names none. */
export interface FloorCutEdit { readonly title: string; readonly by: string | null }

/** What one moved slug publishes since the prior floor: each title added, changed and removed. */
export interface FloorCutDiff {
  readonly slug:    string;
  readonly added:   readonly FloorCutEdit[];
  readonly changed: readonly FloorCutEdit[];
  readonly removed: readonly FloorCutEdit[];
}

/** The hand a floor index entry names: its TW5 `modifier`; null where it names none. An offer's signature names its offerer. */
function editHandOf(entry: FloorIndexEntry | undefined): string | null {
  const modifier = entry?.fields["modifier"];
  return typeof modifier === "string" && modifier.trim() !== "" ? modifier : null;
}

/**
 * THE CUT'S DIFF (operator ruling 2026-12-03, work/edit-not-publish): the household realm edits canon and the Kahu publishes it, so
 * the checkout cut names what it publishes. Both sides read as record indexes (the prior's and the cut's own, the floor's one
 * inventory), so a title whose envelope CID moved reads changed and no body opens; the hand reads off the cut's entry, and a
 * removed title names none.
 */
export function floorCutDiff(slug: string, before: FloorIndex, after: FloorIndex): FloorCutDiff {
  const edit = (title: string): FloorCutEdit => ({ title, by: editHandOf(ownEntry(after, title)) });
  const added: FloorCutEdit[] = [], changed: FloorCutEdit[] = [], removed: FloorCutEdit[] = [];
  for (const title of Object.keys(after).sort()) {
    const prior = ownEntry(before, title);
    if (prior === undefined) added.push(edit(title));
    else if (prior.cid !== after[title]!.cid) changed.push(edit(title));
  }
  for (const title of Object.keys(before).sort()) if (!Object.hasOwn(after, title)) removed.push(edit(title));
  return { slug, added, changed, removed };
}
