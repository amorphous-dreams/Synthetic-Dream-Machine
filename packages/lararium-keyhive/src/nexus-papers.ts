/**
 * nexus-papers: the texts two people hand each other between a face and another person's Nexus, read alike on every vessel.
 *
 * THREE PAPERS CROSS BY HAND. The keeper hands over the Nexus's charter. The guest answers with a contract-in: the face's key there,
 * its signature over the charter's head, and the card of the home that waits (`nexus-home`), signed by that same key. The keeper hands back an admit bundle:
 * the admit the quorum signed, its lineage, the gate pin behind the commitment it signed, the address the hearth listens at, and the
 * seat on the register. No private key travels in any of them.
 *
 * AN ADMIT GETS READ AGAINST A CHARTER THE READER ALREADY HOLDS, offline: under that charter's roster and lineage, with an opening that
 * answers the commitment the quorum signed. A paper that reads torn, or names a face of somebody else, refuses and lands nowhere.
 *
 * A CHARTER MOVES FORWARD ONLY. The next one for a Nexus reaches the held head by its own predecessor links.
 *
 * Where a paper rests belongs to each vessel: a node keeps files, and every vessel reads the face's own record (`face-abroad`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/nexus-papers
 */
import { readAdmitOpening, signCarriageContract, type AdmitOpening, type CarriageEntry, type PresentedLineageAct } from "@lararium/mesh/carriage-registry";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { heldNexusRoot, readAdmitAtHeldRoot, verifySignedAdmitBundle } from "@lararium/mesh/held-nexus-root";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { isPresentedAdmit } from "@lararium/mesh/leaf-presentation";
import { foundingRoster, type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { realmMemberHolds, signRealmMember } from "@lararium/mesh/realm-members";
import { NEXUS_AID_PATTERN } from "@lararium/mesh/wax-stamp";
import { readNexusAdmission, readNexusCard, type SignedCard } from "./nexus-home.js";

/** An AID also names a directory and a record, so only a path-safe Nexus AID passes. */
export const namesANexus = (aid: string): boolean => NEXUS_AID_PATTERN.test(aid) && !aid.includes("..");

// ── the charter ─────────────────────────────────────────────────────────────
/** Whether `incoming` reaches `heldHead` by walking back from its own head. Equal heads extend trivially. */
export function lineageExtends(incoming: NexusDoc, incomingHead: string, heldHead: string): boolean {
  if (incomingHead === heldHead) return true;
  const byCid = new Map((incoming.sealLineage ?? []).map((e) => [e.epochCid, e] as const)), seen = new Set<string>();
  let cursor: string | null = incomingHead;
  while (cursor !== null && !seen.has(cursor)) {
    if (cursor === heldHead) return true;
    seen.add(cursor);
    cursor = byCid.get(cursor)?.predecessors[0] ?? null;   // a verified lineage runs one predecessor per roll
  }
  return false;
}

// ── the contract-in ─────────────────────────────────────────────────────────
export interface CarriageConsent {
  /** The key the face shows this Nexus. */
  readonly nym:          string;
  /** The charter's head the consent binds to: a consent rooted elsewhere does not carry here. */
  readonly sealEpochCid: string;
  readonly contractSig:  string;
  /** The circle that waits at the Nexus, and the key's signature for it (`realm-members`). A consent no home stood behind carries none. */
  readonly seat?:        { readonly personaGroup: string; readonly sig: string };
}

/** Sign a face's consent to a charter's verified head, with the key the face keeps for that Nexus; null where the charter seats no head. */
export async function consentTo(charter: NexusDoc, leaf: { readonly verifyingKey: string; readonly seed: Uint8Array }): Promise<CarriageConsent | null> {
  const { sealEpochCid } = foundingRoster(charter), nym = leaf.verifyingKey;
  if (sealEpochCid.length === 0) return null;
  const { sig } = await signCarriageContract(nym, sealEpochCid, ed25519SignerFromSeed(leaf.seed));
  return { nym, sealEpochCid, contractSig: sig };
}

/** Sign for the circle that waits at a Nexus, with the key the face shows there. */
export const signsForCircle = (nexus: string, leaf: { readonly verifyingKey: string; readonly seed: Uint8Array }) => (circle: string): Promise<string> => signRealmMember({ nexus, nym: leaf.verifyingKey, circle }, ed25519SignerFromSeed(leaf.seed));

/** A consent off its text, or null where it reads torn. */
export function readConsentText(text: string): CarriageConsent | null {
  try {
    const raw = JSON.parse(text) as Partial<CarriageConsent>;
    if (typeof raw.nym !== "string" || typeof raw.sealEpochCid !== "string" || typeof raw.contractSig !== "string") return null;
    if (raw.nym.length === 0 || raw.sealEpochCid.length === 0) return null;
    const { personaGroup, sig } = raw.seat ?? {};
    return { nym: raw.nym.toLowerCase(), sealEpochCid: raw.sealEpochCid, contractSig: raw.contractSig, ...(typeof personaGroup === "string" && typeof sig === "string" ? { seat: { personaGroup, sig } } : {}) };
  } catch { return null; }
}

/** The contract-in a person carries: the signature, then the card of the home that waits at the Nexus. */
export const contractInText = (sig: string, card: string | null): string => card === null ? sig : `${sig}.${card}`;
export function readContractIn(text: string): { readonly sig: string; readonly card: string | null } {
  const [sig = "", card = null] = text.trim().split(".", 2);
  return { sig: sig.toLowerCase(), card };
}
/** The card behind a contract-in, where the key it comes with signed for the circle it names; else null, and nobody gets seated by it. */
export function cardOfKey(text: string, nexus: string, nym: string): SignedCard | null {
  const card = readNexusCard(text);
  return card && realmMemberHolds({ nexus, nym, circle: card.circle }, card.sig) ? card : null;
}
/** What a keeper hears where the joiner's key never signed for the circle on the card, or the card reads torn. */
export const UNSIGNED_CARD = "nexus-card-unsigned: this member's key signed for no circle in the text they handed over, so nobody gets seated by it. Ask them to accept again (`lares nexus accept-carriage nexus=<nexus>`) and to hand over the whole line";

// ── the admit bundle ────────────────────────────────────────────────────────
/** A refusal a person reads as a plain sentence. Nothing got kept where one throws. */
export class AdmitBundleError extends Error {}

/** One Nexus's admit, carried by hand from the hearth that wrote it. Public bytes only. */
export interface AdmitBundle {
  readonly aid:        string;
  readonly gatePubKey: string;
  readonly admit:      CarriageEntry;
  readonly lineage:    readonly PresentedLineageAct[];
  /** The opening of the admit's carriage commitment; a bundle without one takes nowhere. */
  readonly opening?:   AdmitOpening;
  /**
   * Where the issuing hearth LISTENS (`ws://` or `wss://`): the address the taker dials. It rides beside the admit and
   * is signed by nothing, and it needs no signature: the dial pins the hearth's keys (the pin the opening carries), so a
   * wrong address reaches a gate that cannot answer, never a gate that passes for the hearth.
   */
  readonly syncUrl?:   string;
  /**
   * The keeper's answer to the joiner's card (`nexus-home`): whose circle keeps the register, its locks, and the records that open
   * it. Unsigned, as the address stands: a hive counts the records by their own signatures, and a false lock opens nothing.
   */
  readonly seat?:      string;
}

const KEY_RE = /^[0-9a-f]{64}$/;

/** Shape only: a path-safe AID, a 64-hex gate key, and an admit with a lineage `isPresentedAdmit` accepts. */
export function isAdmitBundle(v: unknown): v is AdmitBundle {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const x = v as Record<string, unknown>;
  return typeof x["aid"] === "string" && namesANexus(x["aid"]) &&
    typeof x["gatePubKey"] === "string" && KEY_RE.test(x["gatePubKey"].toLowerCase()) &&
    isPresentedAdmit({ admit: x["admit"], lineage: x["lineage"] }) &&
    (x["opening"] === undefined || readAdmitOpening(x["opening"]) !== null) &&
    (x["syncUrl"] === undefined || (typeof x["syncUrl"] === "string" && /^wss?:\/\/[^\s]+$/.test(x["syncUrl"]))) &&
    (x["seat"] === undefined || (typeof x["seat"] === "string" && readNexusAdmission(x["seat"]) !== null));
}

function normalized(b: AdmitBundle): AdmitBundle {
  return { aid: b.aid, gatePubKey: b.gatePubKey.toLowerCase(), admit: b.admit, lineage: b.lineage, ...(b.opening ? { opening: b.opening } : {}), ...(b.syncUrl ? { syncUrl: b.syncUrl } : {}), ...(b.seat ? { seat: b.seat } : {}) };
}

/** A bundle off its text, or null where it reads torn. Shape only. */
export function readAdmitBundleText(text: string): AdmitBundle | null {
  try { const raw = JSON.parse(text) as unknown; return isAdmitBundle(raw) ? normalized(raw) : null; } catch { return null; }
}

const rootOver = (aid: string, charter: NexusDoc | null | undefined) =>
  heldNexusRoot({ nexus: aid, charter, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });

/**
 * Does the bundle's admit hold under an offline root built from `charter` alone? The charter must name the
 * bundle's own Nexus. This checks the act itself, never any standing. Never throws.
 */
export async function admitBundleHolds(bundle: AdmitBundle, charter: NexusDoc | null | undefined): Promise<boolean> {
  try {
    const root = rootOver(bundle.aid, charter);
    if ("absent" in root) return false;
    const read = await readAdmitAtHeldRoot({ admit: bundle.admit, lineage: bundle.lineage }, root);
    return "verdict" in read && read.verdict.state === "held";
  } catch { return false; }
}

/** A bundle that holds, the key it admits, and the canon list its quorum signed. */
export interface AdmitHeld { readonly bundle: AdmitBundle; readonly nym: string; readonly canon: Readonly<Record<string, string>> }

/**
 * Judge a bundle against the charter this vessel holds for its Nexus, before anything keeps it. `answers` says whether the admitted key
 * belongs to a face here. It throws `AdmitBundleError` on a malformed text, a Nexus no charter stands for, an admit that does not hold
 * at the charter's head, an opening that answers another commitment or another gate, and a key of somebody else.
 */
export async function judgeAdmitBundle(at: {
  readonly raw: string;
  readonly charterOf: (aid: string) => NexusDoc | null | undefined;
  readonly answers: (aid: string, nym: string) => Promise<boolean>;
}): Promise<AdmitHeld> {
  let parsed: unknown;
  try { parsed = JSON.parse(at.raw); } catch {
    throw new AdmitBundleError("the bundle does not parse as JSON — take the file `lares nexus contract json=true` wrote, whole.");
  }
  if (!isAdmitBundle(parsed)) {
    throw new AdmitBundleError("the bundle reads malformed: it needs an `aid`, the issuing hearth's 64-hex `gatePubKey`, an admit entry and its lineage.");
  }
  const bundle = normalized(parsed), root = rootOver(bundle.aid, at.charterOf(bundle.aid));
  if ("absent" in root) {
    throw new AdmitBundleError(`no-held-root (${root.absent}): this vessel holds no charter for ${bundle.aid.slice(0, 18)}… — import it (\`lares nexus seal import\`) before taking its admit.`);
  }
  const signed = await verifySignedAdmitBundle(bundle, root);
  if ("refusal" in signed) {
    if (signed.refusal === "admit-carries-no-pin") {
      throw new AdmitBundleError("the admit's quorum signed no gate pin and no canon list, or the bundle opens none — a bundle carries only an admit that names its hearth. This vessel kept nothing.");
    }
    if (signed.refusal === "pin-other-nexus") {
      throw new AdmitBundleError("the admit's gate pin stands at another Nexus than the bundle names — a pin carries the hearth's key for one Nexus. This vessel kept nothing.");
    }
    if (signed.refusal === "pin-differs") {
      throw new AdmitBundleError("the bundle's gate key differs from the pin its opening carries — the file names another hearth than its admit. This vessel kept nothing.");
    }
    if (signed.refusal === "opening-differs") {
      throw new AdmitBundleError("the bundle's opening does not answer the commitment the admit's quorum signed — its pin, canon list or salt moved. This vessel kept nothing.");
    }
    throw new AdmitBundleError(
      `the admit does not hold at the charter this vessel holds (${signed.refusal}${signed.state ? `: ${signed.state}` : ""}) — it does not count ` +
      "under the seated quorum, its carriage commitment moved, its lineage does not chain, or it roots on an epoch no roll anchor it carries " +
      "reaches the head from. This vessel kept nothing.",
    );
  }
  const nym = bundle.admit.nym.toLowerCase();
  if (!(await at.answers(bundle.aid, nym))) {
    throw new AdmitBundleError(
      `the admit names ${nym.slice(0, 16)}…, a leaf no persona this vessel holds presents to ${bundle.aid.slice(0, 18)}… — ` +
      "another vessel's admit grants this one nothing. This vessel kept nothing.",
    );
  }
  return { bundle, nym, canon: signed.carriage.canon };
}
