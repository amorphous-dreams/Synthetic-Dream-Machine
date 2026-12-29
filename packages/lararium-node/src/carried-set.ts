/**
 * carried-set — the SET of Nexuses this vessel carries for, one contract-in each.
 *
 * A vessel founds at most one Nexus, and its charter stands at the PRIMARY path
 * (`<sealHome>/founding-roster.mem`) where the realm plane and the board climb read it. A vessel may
 * also carry for any number of partner Nexuses. Each partner charter lands BESIDE the primary, at
 * `<sealHome>/carried/<aid>/founding-roster.mem`, and this module never writes the primary path.
 *
 * THE AID NAMES THE NEXUS. `nexusAidOf(doc)` reads it: the genesis epoch, which a seal rotation leaves
 * fixed. The same AID keys the carried charter's directory, the kept consent, and the per-Nexus leaf.
 *
 * ── WHAT PUTS A NEXUS IN THE SET ────────────────────────────────────────────────────────────────
 *   · A VERIFIED CONSENT AT N's HELD HEAD. The kept contract-in at
 *     `<sealHome>/nexus/carriage-consent/<aid>.json` must verify under its nym, the nym must be a leaf one
 *     of this vessel's held personas presents to N, and its `sealEpochCid` must equal the head of the
 *     charter this vessel holds for N. Consent covers N's admits within that seal epoch; a rotation moves
 *     the head and the consent stops counting until the operator consents again.
 *   · A SEATED CHAIR. A seat key this vessel holds, seated in N's verified roster, carries for N with no consent
 *     record: the chair itself is the act of joining.
 *
 * ── A CARRIED CHARTER MOVES FORWARD ONLY ────────────────────────────────────────────────────────
 * This vessel learns of N's rotation when its operator re-imports N's charter. The re-import lands only
 * when the incoming lineage EXTENDS the held head: walking the incoming chain's predecessor links back
 * from its head reaches the held head. A charter for a different Nexus has a different AID and lands in
 * its own directory; a charter that forks, rewinds, or tears is refused and the held bytes stay.
 *
 * The incoming bytes are read by `parseNexusDoc`, the same parser every other reader uses, so this
 * decision and every later read agree on what the file says.
 *
 * Nothing here grants capability. The set reads this vessel's own consents and seats, and nothing else.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-operator-contract
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { dirname, join } from "node:path";
import { admittedKeyOf, readNexusKeyHandOver, type NexusKeyHandOver } from "@lararium/mesh/nexus-key-line";
import { foundingRoster, nexusAidOf, type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { NEXUS_AID_PATTERN } from "@lararium/mesh/wax-stamp";
import { verifyCarriageConsent } from "@lararium/mesh/carriage-registry";
import { readNexusDoc, parseNexusDoc, nexusCharterDocRelPath } from "./nexus-doc.js";
import { heldNexusLeaves } from "./nexus-leaf.js";
import { listPersonaRoots } from "./node-vessel-identity.js";
import { heldSeatKey } from "./seat-key-store.js";
import { admitBundleHolds, readKeptAdmitsAt, type AdmitBundle } from "./admit-bundle.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { readFaceJoinRecord } from "./fleet-join-custody.js";
import { nodeFaceTarget } from "./node-face-presentation.js";
import { readFaceScope } from "@lararium/mesh/face-proof-subjects";
import { heldNexusRoot } from "@lararium/mesh/held-nexus-root";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { presentedAdmitReader } from "@lararium/mesh/face-gate-door";

/** A refusal the CLI renders as a clean message. Nothing was written when one is thrown. */
export class CarriedCharterError extends Error {}

/** An AID addresses a directory, so only a Nexus AID passes (`NEXUS_AID_PATTERN`): no separator, no dot-segment, no other name. */
const AID_RE = NEXUS_AID_PATTERN;

function aidOrRefuse(aid: string): string {
  if (!AID_RE.test(aid) || aid.includes("..")) {
    throw new CarriedCharterError(`"${aid}" cannot name a Nexus here — an AID is a single path-safe token.`);
  }
  return aid;
}

/** The directory a partner charter lands in: `<sealHome>/carried/<aid>`. */
export function carriedCharterHome(sealHome: string, aid: string): string {
  return join(sealHome, "carried", aidOrRefuse(aid));
}

/** The kept consent for one Nexus: `<sealHome>/nexus/carriage-consent/<aid>.json`. */
export function carriageConsentPathFor(sealHome: string, aid: string): string {
  return join(sealHome, "nexus", "carriage-consent", `${aidOrRefuse(aid)}.json`);
}

/** Where this vessel keeps its own faces' key hand-overs at N: `<seal>/nexus/key-line/<aid>.json`. */
export function nexusKeyLinePathFor(sealHome: string, aid: string): string {
  return join(sealHome, "nexus", "key-line", `${aidOrRefuse(aid)}.json`);
}

/** This vessel's kept key hand-overs at N: every record that reads whole and names N (a torn file keeps none). */
export function readKeyLine(sealHome: string, aid: string): NexusKeyHandOver[] {
  try {
    const raw = JSON.parse(readFileSync(nexusKeyLinePathFor(sealHome, aid), "utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.map((r) => readNexusKeyHandOver(r)).filter((r): r is NexusKeyHandOver => r !== null && r.nexus === aid.trim().toLowerCase());
  } catch { return []; }
}

/** Keep one hand-over in this vessel's own line at N, beside every record kept there. The record stands public on N's
 *  carriage board; this copy lets the vessel present its line before that board syncs. */
export function keepKeyLine(sealHome: string, aid: string, record: NexusKeyHandOver): void {
  if (readNexusKeyHandOver(record) === null) throw new Error("carried-set: refusing to keep a hand-over that reads as none");
  const kept = readKeyLine(sealHome, aid);
  if (kept.some((r) => r.from === record.from && r.to === record.to)) return;
  const path = nexusKeyLinePathFor(sealHome, aid);
  mkdirSync(dirname(path), { recursive: true });
  atomicWriteFileSync(path, JSON.stringify([...kept, record], null, 2));
}

/** The AID of the charter at the PRIMARY path, or null when none stands there. */
export function primaryNexusAid(sealHome: string): string | null {
  return nexusAidOf(readNexusDoc(sealHome));
}

/**
 * The seal home holding N's charter: the primary home when N is the primary charter's Nexus, the carried
 * directory when a partner charter for N stands there, and null when this vessel holds no charter for N.
 * Every reader that addresses N by AID resolves its home here, so a `readNexusDoc` on the answer reads
 * N's charter and nothing else.
 */
export function charterHomeFor(sealHome: string, aid: string): string | null {
  if (primaryNexusAid(sealHome) === aid) return sealHome;
  const home = carriedCharterHome(sealHome, aid);
  return nexusAidOf(readNexusDoc(home)) === aid ? home : null;
}

// ── import ────────────────────────────────────────────────────────────────────────────────────────

export interface CarriedImportResult {
  readonly aid:          string;
  /** The verified head the carried charter stands at. */
  readonly sealEpochCid: string;
  /** `landed` — first charter for this AID · `same` — the held head already · `extended` — moved forward. */
  readonly outcome:      "landed" | "same" | "extended";
  readonly path:         string;
}

/**
 * Whether `incoming`'s verified lineage reaches `heldHead` by walking back from its own head. Equal heads
 * extend trivially. A chain that does not name the held head, or names it only off the walk, does not.
 */
function lineageExtends(incoming: NexusDoc, incomingHead: string, heldHead: string): boolean {
  if (incomingHead === heldHead) return true;
  const byCid = new Map((incoming.sealLineage ?? []).map((e) => [e.epochCid, e] as const));
  const seen  = new Set<string>();
  let cursor: string | null = incomingHead;
  while (cursor !== null && !seen.has(cursor)) {
    if (cursor === heldHead) return true;
    seen.add(cursor);
    cursor = byCid.get(cursor)?.predecessors[0] ?? null;   // a verified lineage runs one predecessor per roll
  }
  return false;
}

/**
 * Land a partner charter beside the primary, at `<sealHome>/carried/<aid>/founding-roster.mem`.
 *
 * REFUSES, writing nothing, when the bytes parse to no verified roster head, name no AID, name the
 * primary charter's own Nexus, or — for an AID already held — carry a lineage that does not extend the
 * held head. The write goes through a sibling temp file and a rename, so a reader sees the held charter
 * or the incoming one and never a torn file.
 */
export function importCarriedCharter(sealHome: string, raw: string): CarriedImportResult {
  const doc  = parseNexusDoc(raw);
  const head = foundingRoster(doc).sealEpochCid;
  if (!doc || head.length === 0) {
    throw new CarriedCharterError(
      "the incoming charter carries no verified epoch head — a torn, unseated, or broken-lineage charter names no terms to consent to.",
    );
  }
  const aid = nexusAidOf(doc);
  if (!aid) throw new CarriedCharterError("the incoming charter names no genesis epoch, so it names no Nexus to carry for.");
  aidOrRefuse(aid);
  if (primaryNexusAid(sealHome) === aid) {
    throw new CarriedCharterError(
      `the incoming charter is this vessel's own Nexus (${aid.slice(0, 18)}…) — it already stands at the primary path, and a carried copy would split one Nexus across two files.`,
    );
  }

  const home = carriedCharterHome(sealHome, aid);
  const path = join(home, nexusCharterDocRelPath());
  let outcome: CarriedImportResult["outcome"] = "landed";
  if (existsSync(path)) {
    // A held charter that reads torn is a charter to recover, never an absent one: landing over it would
    // erase the lineage this vessel checks the incoming against.
    const heldDoc = readNexusDoc(home);
    if (heldDoc === null) {
      throw new CarriedCharterError(
        `the held carried charter for ${aid.slice(0, 18)}… reads torn — recover it before importing. Nothing was written.`,
      );
    }
    const heldHead = foundingRoster(heldDoc).sealEpochCid;
    if (heldHead.length > 0) {
      if (!lineageExtends(doc, head, heldHead)) {
        throw new CarriedCharterError(
          `the incoming charter for ${aid.slice(0, 18)}… does not extend the held head (${heldHead.slice(0, 18)}…) — ` +
          "a carried charter moves forward along its own lineage only. The held charter stands unchanged.",
        );
      }
      outcome = head === heldHead ? "same" : "extended";
    }
  }

  // A sibling temp, fsync, and a rename: a reader sees the held charter or the new one, never a torn file.
  // A write that faults removes its temp and refuses; the held bytes stand.
  try {
    mkdirSync(home, { recursive: true });
    atomicWriteFileSync(path, raw, `${path}.incoming`);
  } catch (err) {
    const why = (err as NodeJS.ErrnoException).code ?? (err instanceof Error ? err.message : String(err));
    throw new CarriedCharterError(
      `the carried charter for ${aid.slice(0, 18)}… could not be written (${why}) — nothing landed, and any held charter stands unchanged.`,
    );
  }
  return { aid, sealEpochCid: head, outcome, path };
}

/** Every carried charter that parses and sits under its own AID, keyed by that AID. */
export function readCarriedCharters(sealHome: string): Map<string, NexusDoc> {
  const out  = new Map<string, NexusDoc>();
  const root = join(sealHome, "carried");
  let names: string[];
  try { names = readdirSync(root); } catch { return out; }
  for (const name of names.sort()) {
    if (!AID_RE.test(name) || name.includes("..")) continue;
    const doc = readNexusDoc(join(root, name));
    if (doc && nexusAidOf(doc) === name) out.set(name, doc);
  }
  return out;
}

// ── consent ───────────────────────────────────────────────────────────────────────────────────────

export interface CarriageConsent {
  /** The per-Nexus leaf nym this vessel signed as. */
  readonly nym:          string;
  /** The charter epoch the consent binds to — a consent rooted elsewhere does not carry here. */
  readonly sealEpochCid: string;
  /** The signature handed to the founding kahu, kept so the act is reconstructible from this side. */
  readonly contractSig:  string;
}

/** Keep this vessel's consent to N, replacing any earlier consent to N. */
export function writeConsent(sealHome: string, aid: string, consent: CarriageConsent): void {
  const path = carriageConsentPathFor(sealHome, aid);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(consent, null, 2), "utf8");
}

/** A consent off its text, or null where it reads torn. */
export function readConsentText(text: string): CarriageConsent | null {
  try {
    const raw = JSON.parse(text) as Partial<CarriageConsent>;
    if (typeof raw.nym !== "string" || typeof raw.sealEpochCid !== "string" || typeof raw.contractSig !== "string") return null;
    if (raw.nym.length === 0 || raw.sealEpochCid.length === 0) return null;
    return { nym: raw.nym.toLowerCase(), sealEpochCid: raw.sealEpochCid, contractSig: raw.contractSig };
  } catch { return null; }
}

/** This vessel's kept consent to N, or null when it holds none that reads whole. */
export function readConsent(sealHome: string, aid: string): CarriageConsent | null {
  try { return readConsentText(readFileSync(carriageConsentPathFor(sealHome, aid), "utf8")); } catch { return null; }
}

/**
 * Whether this vessel has CONTRACTED INTO the Nexus named by `aid`.
 *
 * THREE THINGS MUST HOLD, and the file satisfies none of them by sitting there. Disk is not a trust
 * boundary — `LAR_ROOT` names the whole seal home — so a reading that trusted the record's LOCATION
 * would report a Nexus this vessel never joined.
 *
 *   · THE HEAD MATCHES. The consent's epoch equals the verified head of the charter this vessel holds for
 *     N. No charter, an unseated one, or a head that has moved past the consent reads false.
 *   · THE SEAL IS REAL. The signature binds nym and epoch together and only the holder of that nym's
 *     seed can produce it, so a planted record fails.
 *   · THE NYM IS OURS. Another operator's genuine consent proves that SHE joined; copied here it would let
 *     this vessel claim her relation. The nym must be the key one of this vessel's held personas holds at N,
 *     or the key its own kept hand-overs lead from to that key — a root nym, or another vessel's key, reads
 *     false.
 *
 * Grants nothing either way: it answers a reading for this vessel's own operator.
 */
export async function hasContractedInto(sealHome: string, aid: string): Promise<boolean> {
  const home = charterHomeFor(sealHome, aid);
  if (!home) return false;
  const consent = readConsent(sealHome, aid);
  if (!consent) return false;

  const head = foundingRoster(readNexusDoc(home)).sealEpochCid;
  if (head.length === 0 || head !== consent.sealEpochCid) return false;
  if (!(await verifyCarriageConsent(consent))) return false;
  const line = readKeyLine(sealHome, aid);
  return (await heldNexusLeaves(aid)).some((leaf) => admittedKeyOf({ nexus: aid, key: leaf.verifyingKey, carried: line }) === consent.nym);
}

// ── the set ───────────────────────────────────────────────────────────────────────────────────────

/** One Nexus this vessel holds a charter for, and why it does or does not stand in the carried set. */
export interface CarriedReading {
  readonly aid:          string;
  /** True for the charter at the primary path. */
  readonly primary:      boolean;
  /** The verified head of the held charter ("" when the roster reads inert). */
  readonly sealEpochCid: string;
  /** A kept consent verifies at that head under a held leaf. */
  readonly consented:    boolean;
  /** A seat key this vessel holds, under a face it holds a root for, sits in the verified roster. */
  readonly seated:       boolean;
  readonly carried:      boolean;
}

/**
 * Whether this vessel holds a chair in `keys`: a seat entry under one of those keys, filed under a face whose root
 * this vessel holds. The roster of faces rests sealed, so a locked vessel refuses here as it does for a consent;
 * the seat entry itself answers by name and opens for nothing.
 */
async function holdsSeatAmong(keys: readonly string[], faces: ReadonlySet<number>): Promise<boolean> {
  return keys.some((key) => { const held = heldSeatKey(key.toLowerCase()); return held !== null && faces.has(held.handleIndex); });
}

/** A reading per held charter, primary first, then carried charters in AID order. */
export async function carriedReadings(sealHome: string): Promise<readonly CarriedReading[]> {
  const charters: Array<{ aid: string; doc: NexusDoc; primary: boolean }> = [];
  const primaryDoc = readNexusDoc(sealHome);
  const primaryAid = nexusAidOf(primaryDoc);
  if (primaryDoc && primaryAid) charters.push({ aid: primaryAid, doc: primaryDoc, primary: true });
  for (const [aid, doc] of readCarriedCharters(sealHome)) {
    if (aid !== primaryAid) charters.push({ aid, doc, primary: false });
  }

  const faces = new Set(await listPersonaRoots());
  const out: CarriedReading[] = [];
  for (const { aid, doc, primary } of charters) {
    const roster    = foundingRoster(doc);
    const seated    = roster.sealEpochCid.length > 0 && await holdsSeatAmong(roster.keys, faces);
    const consented = await hasContractedInto(sealHome, aid);
    out.push({ aid, primary, sealEpochCid: roster.sealEpochCid, consented, seated, carried: consented || seated });
  }
  return out;
}

/** The AIDs this vessel carries for: a verified consent at N's held head, or a seated chair in N. */
export async function carriedSet(sealHome: string): Promise<ReadonlySet<string>> {
  return new Set((await carriedReadings(sealHome)).filter((r) => r.carried).map((r) => r.aid));
}

/** A seat, or both sides of a contract held at the charter's current head. */
export async function contractedInto(sealHome: string, aid: string): Promise<boolean> {
  const reading = (await carriedReadings(sealHome)).find((entry) => entry.aid === aid);
  if (reading?.seated) return true;
  const consent = readConsent(sealHome, aid);
  for (const bundle of readKeptAdmitsAt(sealHome, aid)) if (await admitContracts(sealHome, bundle, reading?.consented ? consent : null)) return true;
  return false;
}

/** One kept admit, with a consent of its own face or the join that landed it. */
async function admitContracts(sealHome: string, bundle: AdmitBundle, consent: CarriageConsent | null): Promise<boolean> {
  const { aid } = bundle, home = charterHomeFor(sealHome, aid);
  if (!home || !(await admitBundleHolds(bundle, readNexusDoc(home)))) return false;
  if (consent && bundle.admit.nym.toLowerCase() === consent.nym) return true;
  if (!bundle.opening) return false;
  // Read the landed join and its held key directly. A realm refresh must never compose a dial.
  const root = heldNexusRoot({ nexus: aid, charter: readNexusDoc(home), denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) return false;
  const admit = await presentedAdmitReader(() => root).read({ admit: bundle.admit, lineage: bundle.lineage });
  if ("refusal" in admit) return false;
  const line = readKeyLine(sealHome, aid);
  for (const face of await listAnchoredPersonas()) {
    const personaGroup = (await loadIdentityAnchors(face))?.personaGroupId;
    if (!personaGroup) continue;
    const record = await readFaceJoinRecord(personaGroup);
    if (!record) continue;
    const scopes = new Map();
    for (const certificate of record.certificates) {
      const scope = readFaceScope((certificate as { scope?: unknown }).scope);
      if ("read" in scope && scope.read.nexus === aid && admittedKeyOf({ nexus: aid, key: scope.read.faceKey, carried: line }) === bundle.admit.nym.toLowerCase()) scopes.set(scope.read.faceKey, scope.read);
    }
    if (scopes.size !== 1) continue;
    if ("target" in await nodeFaceTarget({ personaGroup, scope: [...scopes.values()][0], admit })) return true;
  }
  return false;
}
