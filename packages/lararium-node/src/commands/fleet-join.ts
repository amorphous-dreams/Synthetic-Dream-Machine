/**
 * fleet-join — THE FLEET-JOIN DOOR on a node vessel: one face's fleet takes a new vessel of the same human.
 *
 * Four acts, two on each vessel, and three files between them by courier (`@lararium/mesh` `fleet-join`):
 *
 *   OFFER    the root holder names the face, its root key, a fresh nonce and every (face key, Nexus) scope the
 *            face stands at. A scope stands where the face holds its per-Nexus key; the offer mints one key alone,
 *            the face's at its HOUSEHOLD Nexus (`face-household-admit`), since the answer carries the face's admit there.
 *   REQUEST  the joining vessel, a PLACE already founded (`lares found`), mints one face-scoped key per
 *            offered scope into its own custody, requests a certificate over each, and keeps the join pending
 *            beside the X25519 secret the answer seals to.
 *   ANSWER   the root holder reads the request against the offer rebuilt over today's scopes and the request's
 *            own nonce, signs the device edge (`device-admit`), certifies each face-scoped key under its face
 *            key, grants each face key under the PersonaGroup root, seals the face's address secret to the
 *            request, and signs the whole: the gate pin and the canon list ride INSIDE the signed answer. So does
 *            what the joinee needs to DIAL: the hearth's charter, the face's own admit at the hearth's Nexus (made
 *            sure of here, minted once through the contract door: `ensureFaceHouseholdAdmit`), and the hearth's
 *            floor pins.
 *   LAND     the joining vessel reads the answer under the root key its kept offer named, re-reads the charter and the
 *            admit (its quorum at that charter, its commitment and its pin) and refuses by name before it writes
 *            anything, then keeps the charter and the admit as a joinee keeps a contracted admit (`takeAdmitBundle`),
 *            lands the address secret and the face's record, keeps the floor pins, and founds onto its place through
 *            the admit it carried.
 *
 * THE ROOT HOLDS NO NONCE LEDGER. Each answer reads its request against the scopes that stand when the operator runs
 * it, so an answer stands as an operator's act over a file the operator carried; nothing here answers a request by
 * itself. What the root DOES keep is the issued book (`noteIssuedFaceKeys`): each certificate an answer issued, beside
 * the device the signed answer names, noted before the answer leaves, so its gate can map a presenting face-scoped
 * key to the device the fleet edge reads (D4). A joined vessel holds no root bytes and no private face key: the address secret alone crosses, sealed
 * to a key the request named.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/face-proof#/the-chain · lar:///ha.ka.ba/lares/docs/stable-founding-road#/rulings
 */
import { wardCredentialOfRoute, type WardCredential } from "../ward-credential.js";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import type { Repo } from "@automerge/automerge-repo";
import * as ed25519 from "@noble/ed25519";
import {
  composeFleetJoinAnswer,
  composeFleetJoinOffer,
  composeFleetJoinRequest,
  fleetJoinHearthOf,
  fleetJoinSealPair,
  faceFoundedApart,
  faceFoundedApartWords,
  readFleetJoinAnswer,
  readFleetJoinOffer,
  readFleetJoinRequest,
  FleetJoinRootRefused,
  type FleetJoinAnswer,
  type FleetJoinOffer,
  type FleetJoinRequest,
  type FleetJoinRootDoors,
} from "@lararium/mesh/fleet-join";
import { foldWithdrawals, issueCertificate, mintVesselFaceKey } from "@lararium/mesh/face-authority-door";
import { hex } from "@lararium/mesh/crypto";
import { heldNexusRoot, verifySignedAdmitBundle } from "@lararium/mesh/held-nexus-root";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { gateBundleDigest } from "@lararium/mesh/gate-bundle-door";
import { admitGatePinDigest } from "@lararium/mesh/admit-gate-pin";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { takeAdmitBundle } from "../admit-bundle.js";
import { type AdmitBundle } from "@lararium/keyhive/nexus-papers";
import { importCarriedCharter, primaryNexusAid } from "../carried-set.js";
import { FaceHouseholdAdmitRefused, ensureFaceHouseholdAdmit, ensureFaceHouseholdLeaf } from "../face-household-admit.js";
import { keepHearthFloorPins } from "../hearth-floor-pin-store.js";
import { stoodFloorPins } from "../hearth-sovereign-pin.js";
import { nexusCharterDocPath, parseNexusDoc } from "../nexus-doc.js";
import { vesselFloorKeyDoor } from "../node-vessel-identity.js";
import { vesselFaceTagDoor } from "../vessel-face-tag-store.js";
import type { NexusLeaf } from "../nexus-leaf.js";
import { carriedAdmitOfFleetJoin, mintJoiningHive, openJoiningHive } from "@lararium/keyhive";
import { standingFaceScopes } from "../face-root-holdings.js";
import { FaceProvisional, refuseWhileProvisional } from "../face-provisional.js";
import { nodeFaceKeyCustody, nodeVesselFaceKeyCustody, readVesselFaceKeyPublic, storeVesselFaceKey } from "../face-key-custody.js";
import {
  clearPendingFleetJoin, keepFaceJoinRecord, keepPendingFleetJoin, listPendingFleetJoinGroups, landFaceAddressSecret, noteIssuedFaceKeys, readFaceAddressSecret,
  readFaceJoinRecord, readPendingFleetJoin,
} from "../fleet-join-custody.js";
import { loadPersonaGroupRootSeed, loadPersonaGroupRootVerifyingKey, loadVesselVerifyingKey } from "../node-vessel-identity.js";
import { listAnchoredPersonas, listFaceOrdinals, loadIdentityAnchors } from "../identity-anchors.js";
import { standFaceAtom } from "../face-atom-store.js";
import { keepNodeVeilLift } from "../node-veil-lift.js";
import { ensureFaceCustodyOfGroup } from "../face-route.js";
import { larBootstrapPath, larSealHome } from "../vessel-paths.js";
import { DeviceAdmitTagRefused, runDeviceAdmit } from "./device-admit.js";
import { runInit } from "./init.js";
import { resolveFace, FaceNotNamed } from "../face-selector.js";
import { readSocialBootstrap } from "../social-bootstrap.js";

/** The face index a caller named, read whole (a non-negative integer, or a refusal by name); an unnamed face resolves as every command's does: the acting face, else the sole face, else a refusal that lists them. Never a silent `h0`. */
async function faceIndex(face: number | undefined): Promise<number> {
  if (face === undefined) {
    try { return await resolveFace(); } catch (e) { if (e instanceof FaceNotNamed) throw new FleetJoinRefused("face-malformed", e.message); throw e; }
  }
  if (!Number.isSafeInteger(face) || face < 0) throw new FleetJoinRefused("face-malformed", `face= names a persona index: a whole number from 0, never ${String(face)}.`);
  return face;
}

/** A fleet join refused by name: the mesh readers' refusal, or this door's own. */
export class FleetJoinRefused extends Error {
  override readonly name = "FleetJoinRefused";
  constructor(readonly refusal: string, detail: string) {
    super(`[lares fleet join] ${refusal}: ${detail}`);
  }
}

/** Refuse a join whose face this vessel already founded by itself (`faceFoundedApart`), before anything of the join gets written. A face
 *  that rests locked keeps its anchors shut, so nothing here compares against it, and the person hears so. */
async function refuseFaceFoundedApart(coming: Parameters<typeof faceFoundedApart>[1]): Promise<void> {
  const read = await listAnchoredPersonas(), locked = listFaceOrdinals().filter((index) => !read.includes(index)).length;
  if (locked > 0) console.error(`[lares fleet join] ${locked} face(s) of this house rest locked, so this join compares against none of them. If one of them grew from the same card and name as the face you join, unlock it and join again: the join then refuses in time`);
  const standing = (await Promise.all(read.map((index) => loadIdentityAnchors(index)))).filter((face) => face !== null);
  if (faceFoundedApart(standing, coming)) throw new FleetJoinRefused("face-founded-here", faceFoundedApartWords("on this device"));
}

const isRefusal = (v: unknown): v is { refusal: string } =>
  typeof v === "object" && v !== null && typeof (v as { refusal?: unknown }).refusal === "string";

/**
 * The PersonaGroup the named face stands in, read off its own anchors (its mount entry): every face, the founding face among
 * them, carries its own, and no bootstrap record pins one. A face this vessel never founded refuses by name.
 */
async function facePersonaGroup(face: number): Promise<string> {
  const anchors = await loadIdentityAnchors(face);
  if (anchors === null || anchors.personaGroupId.length === 0) {
    throw new FleetJoinRefused("face-absent", face === 0
      ? "this vessel holds no face; land one with `lares persona new 0` on the hearth."
      : `this vessel holds no face at index ${face}; found one with \`lares persona new ${face}\` first.`);
  }
  return anchors.personaGroupId;
}

/** Refuse a bootstrap that does not read: a landing writes the face's plane entry beside what stands there. */
function requireBootstrapReads(): void {
  const path = larBootstrapPath();
  if (!existsSync(path)) return;
  try {
    readSocialBootstrap(path);
  } catch {
    // A torn bootstrap names no face this landing could keep apart from: refuse rather than write over it.
    throw new FleetJoinRefused("bootstrap-torn", `${path} does not read; this landing writes nothing over it.`);
  }
}

/** The PersonaGroup root's verifying key, where this vessel holds the root. */
async function heldRootKey(face: number): Promise<string> {
  const key = (await loadPersonaGroupRootVerifyingKey(face))?.toLowerCase().replace(/^0x/, "");
  if (!key) throw new FleetJoinRefused("root-absent", "this vessel holds no PersonaGroup root; the vessel that holds it answers a fleet join.");
  return key;
}

/** Every (face key, Nexus) scope the face stands at here (`face-root-holdings`): one reader for the offer, the
 *  answer and the gate's grant ring. */
const standingScopes = standingFaceScopes;

async function signHex(image: Uint8Array, seed: Uint8Array): Promise<string> {
  return hex(await ed25519.signAsync(image, seed));
}

// ── The root holder ──────────────────────────────────────────────────────────────────────────────

/** A provisional face refuses `act` as a named FleetJoinRefused. */
async function refuseProvisional(face: number, act: string): Promise<void> {
  try { await refuseWhileProvisional(face, act); }
  catch (error) {
    if (error instanceof FaceProvisional) throw new FleetJoinRefused(error.reason, error.message);
    throw error;
  }
}

/** The household leaf or admit, its refusal named as a FleetJoinRefused (`no-household-nexus`, `admit-unminted`). */
async function householdNamed<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); }
  catch (error) {
    if (error instanceof FaceHouseholdAdmitRefused) throw new FleetJoinRefused(error.refusal, error.message);
    throw error;
  }
}

/**
 * The root holder's offer: the face, its root key, a fresh nonce, and the scopes the face stands at. `face` names
 * the persona index the join serves (`face=`; unnamed, the one face standing open); the index stays local to this vessel and
 * never rides the offer, which names the face by its PersonaGroup and root key.
 */
export async function runFleetJoinOffer(opts: { readonly sealHome: string; readonly face?: number }): Promise<FleetJoinOffer> {
  const face = await faceIndex(opts.face);
  const personaGroup = await facePersonaGroup(face);
  const rootKey = await heldRootKey(face);
  // A restored root may read and serve this face, but cannot add a vessel to its authority: refuse before the offer mints
  // anything, the household leaf included.
  await refuseProvisional(face, "fleet join offer");
  // THE HOUSEHOLD SCOPE: the face's key at the Nexus its hearth's gate stands at, so the joinee asks a certificate there
  // and the answer's admit there names a key the joinee is certified under.
  (await householdNamed(() => ensureFaceHouseholdLeaf(opts.sealHome, face))).seed.fill(0);
  return composeFleetJoinOffer({ personaGroup, rootKey, scopes: await standingScopes(opts.sealHome, face) });
}

export interface FleetJoinAnswerOptions {
  /** The face's ward route for this act (seat-harness#/the-ward): the root signs only under a fresh ward unlock. */
  readonly ward?: WardCredential;
  readonly repo:     Repo;
  /** The catalog named by this store holder; absence names no canon. */
  readonly catalogUrl?: string | undefined;
  readonly sealHome: string;
  /** The request file as the joinee wrote it. */
  readonly request:  unknown;
  /** The url the joinee dials this hearth at (`sync-url=`). */
  readonly syncUrl?: string;
  /** The document the joinee's dial asks this hearth for, at open and on each return (`doc-url=`). It rides the signed
   *  answer's device edge beside the gate pin, and the joinee's landing keeps it with the pin. */
  readonly docUrl?: string;
  /** The persona index the join serves (`face=`); the founding face where absent. It must name the face its offer named. */
  readonly face?:    number;
}

/** What each of the composer's refusals reads as at this door. */
const ROOT_REFUSAL_DETAIL: Readonly<Record<string, string>> = {
  "request-malformed": "the request reads at no shape a joining vessel writes.",
  "request-scope-household-absent": "the request asks no certificate at this hearth's Nexus for the face's admitted key; offer again.",
  "no-address-secret": "this face holds no address secret, which its founding mints; found the face again.",
  "answer-unsigned": "the answer this vessel composed does not read back under the face's root key.",
};

/**
 * The root holder's answer to ONE request, read against the offer rebuilt over today's scopes. The answer composes
 * through the one composer every vessel's root holder calls (`composeFleetJoinAnswer`); this door hands it the node's
 * shores: the device edge and the hearth's dial (`seat`), the face keys' custody, the issued book, the root's seed
 * under its ward, and the face's address secret.
 */
export async function runFleetJoinAnswer(opts: FleetJoinAnswerOptions): Promise<FleetJoinAnswer> {
  const face = await faceIndex(opts.face);
  const personaGroup = await facePersonaGroup(face);
  const rootKey = await heldRootKey(face);
  const apart = [rootKey, (await loadVesselVerifyingKey()).toLowerCase()];
  const doors: FleetJoinRootDoors = {
    seat: async (request) => {
      // A restored root may read and serve this face, but cannot add a vessel to its authority.
      // Check before the device edge, certificates, grants, address secret or answer can be made.
      await refuseProvisional(face, "fleet join answer");
      // THE DEVICE EDGE (`runDeviceAdmit`): the root signs the joinee's vessel key into this hearth's fleet, its admission under
      // the joining vessel's blinded tag the request carries.
      const { payload, hearth } = await (async () => {
        try { return await runDeviceAdmit({ repo: opts.repo, catalogUrl: opts.catalogUrl, face, joineeVerifyingKey: request.atomKey, card: request.card, vesselTag: { vesselTag: request.vesselTag, vesselSig: request.vesselSig, wardKey: request.wardKey, wardPop: request.wardPop }, signedRequest: new TextEncoder().encode(JSON.stringify(request)), ...(opts.syncUrl ? { syncUrl: opts.syncUrl } : {}), ...(opts.docUrl ? { islandDocUrl: opts.docUrl } : {}), ...(opts.ward ? { ward: opts.ward } : {}) }); }
        catch (error) { if (error instanceof DeviceAdmitTagRefused) throw new FleetJoinRefused(error.refusal, error.message); throw error; }
      })();
      // THE DIAL THE JOINEE NEEDS: the face's admit at this hearth's Nexus (minted once, through the contract door), the
      // charter that seats its quorum, and this hearth's floor pins. The admit commits to the pin the edge's hearth stands
      // under, so the answer's carriage IS the admit's opened carriage.
      const household = await householdNamed(() => ensureFaceHouseholdAdmit({ repo: opts.repo, catalogUrl: opts.catalogUrl, sealHome: opts.sealHome, face, ...(payload.syncUrl ? { syncUrl: payload.syncUrl } : {}) }));
      if (gateBundleDigest(household.opening.carriage.gatePin) !== gateBundleDigest(hearth.gatePin)) {
        throw new FleetJoinRefused("admit-other-pin", "the face's household admit commits to another pin than the gate this hearth stands under.");
      }
      if (!request.requests.some((q) => q.scope.nexus === household.aid && q.scope.faceKey === household.admit.nym.toLowerCase())) {
        throw new FleetJoinRefused("request-scope-household-absent", ROOT_REFUSAL_DETAIL["request-scope-household-absent"]!);
      }
      return {
        edge: payload,
        reach: { syncUrl: payload.syncUrl, islandKind: hearth.islandKind ?? null, islandScope: hearth.islandScope ?? null },
        hearth: {
          carriage: { gatePin: household.opening.carriage.gatePin, canon: { ...household.opening.carriage.canon } },
          charter: readFileSync(nexusCharterDocPath(opts.sealHome), "utf8"),
          admit: { admit: household.admit, lineage: household.lineage, salt: household.opening.salt },
          floorPins: stoodFloorPins(opts.sealHome, await vesselFloorKeyDoor()),
        },
      };
    },
    // ONE CERTIFICATE PER REQUESTED SCOPE, under that scope's face key. The issuer's history stands at its genesis:
    // no removal of a face-scoped key lands a withdrawal on this vessel yet.
    certify: async (q, held) => {
      const fold = foldWithdrawals(q.scope);
      if (!("memory" in fold)) throw new FleetJoinRefused(fold.refusal, "the face's withdrawal history does not fold.");
      const issued = await issueCertificate({ request: q, history: fold.memory, apart: held, custody: nodeFaceKeyCustody });
      if (!("certificate" in issued)) throw new FleetJoinRefused(issued.refusal, `no certificate issued at ${q.scope.nexus}.`);
      return issued.certificate;
    },
    // THE ISSUED BOOK, before any answer can leave: the device is the request's vessel key, the key the device edge
    // names and the answer binds beside these certificates. A note that fails sends no answer.
    noteIssued: ({ device, certificates }) => noteIssuedFaceKeys({ personaGroup, rootKey, device, certificates }),
    withRoot: async (act) => {
      const seed = await loadPersonaGroupRootSeed(face, opts.ward);
      try { return await act((image) => signHex(image, seed)); } finally { seed.fill(0); }
    },
    // The secret minted at the face's founding; a face standing without one re-founds (no read mints).
    addressSecret: () => readFaceAddressSecret(personaGroup),
  };
  try {
    return await composeFleetJoinAnswer({ request: opts.request, personaGroup, rootKey, scopes: await standingScopes(opts.sealHome, face), apart, doors });
  } catch (error) {
    if (error instanceof FleetJoinRootRefused) {
      throw new FleetJoinRefused(error.refusal, ROOT_REFUSAL_DETAIL[error.refusal] ?? "the request does not read against this face's offer as it stands now.");
    }
    throw error;
  }
}

// ── The joining vessel ───────────────────────────────────────────────────────────────────────────

/**
 * The joining vessel's request over an offer it carried. Its face-scoped keys mint here and rest in its own
 * custody; the join stays pending until its answer lands. The same offer again answers the request already kept;
 * another offer while one join stands pending refuses `join-pending`.
 */
export async function runFleetJoinRequest(opts: {
  readonly offer: unknown;
  /** The face's ward route for the ward key's pop. Absent, the route the face's custody is born under here serves, else the person at the terminal. */
  readonly ward?: WardCredential;
}): Promise<FleetJoinRequest> {
  const offer = readFleetJoinOffer(opts.offer);
  if (isRefusal(offer)) throw new FleetJoinRefused(offer.refusal, "the offer does not read.");
  await refuseFaceFoundedApart({ personaGroupId: offer.personaGroup, rootKey: offer.rootKey });
  const pending = await readPendingFleetJoin(offer.personaGroup);
  if (pending !== null) {
    const kept = readFleetJoinRequest(pending.request, offer);
    if (!isRefusal(kept)) return kept;
    throw new FleetJoinRefused("join-pending", "another fleet join stands pending for this face; land its answer, or abandon it (`lares fleet join abandon`).");
  }
  // ONE PROMPT, ONE ACT: the route the face's custody is born under opens its ward for the ward key's pop.
  let born: WardCredential | null = null;
  const joinFace = await ensureFaceCustodyOfGroup(offer.personaGroup, (slots) => { born = wardCredentialOfRoute(slots); });
  const ward = opts.ward ?? born ?? undefined;
  const atomSeed = await standFaceAtom(offer.personaGroup);
  const atomKey = faceAtomKeyFromSeed(atomSeed, offer.personaGroup).key;
  const seal = fleetJoinSealPair();
  const seed = atomSeed;
  try {
    const hive = await mintJoiningHive(atomSeed);
    const request = await composeFleetJoinRequest({
      offer, atomKey, card: hive.card, sealKey: seal.key, custody: nodeVesselFaceKeyCustody,
      // A key a broken request left at rest answers again, so the same offer retries clean.
      mintFaceKey: async (scope) => {
        const standing = await readVesselFaceKeyPublic(scope);
        if (standing !== null) return standing;
        const minted = await mintVesselFaceKey();
        try { await storeVesselFaceKey(joinFace.ordinal, scope, minted.secret); } finally { minted.secret.fill(0); }
        return minted.publicKey;
      },
      sign: (image) => signHex(image, seed),
      vesselTag: vesselFaceTagDoor(ward),
    });
    if (isRefusal(request)) throw new FleetJoinRefused(request.refusal, "the request this vessel composed does not read back.");
    await keepPendingFleetJoin(offer.personaGroup, { request, offer, sealSecret: hex(seal.secret), archive: hive.archive });
    return request;
  } finally { seed.fill(0); seal.secret.fill(0); }
}

/**
 * Abandon the join pending for one face; answers whether one stood. Its face-scoped keys stay at rest. With no face
 * named the vessel's one pending join goes; with several pending it refuses `face-not-named`, never the first one.
 */
export async function runFleetJoinAbandon(opts: { readonly personaGroup?: string } = {}): Promise<boolean> {
  let group = opts.personaGroup;
  if (group === undefined) {
    const pendingGroups = await listPendingFleetJoinGroups();
    if (pendingGroups.length > 1) throw new FleetJoinRefused("face-not-named", "joins stand pending for several faces; name the face to abandon.");
    group = pendingGroups[0];
    if (group === undefined) return false;
  }
  const pending = await readPendingFleetJoin(group);
  const nonce = (pending?.request as { nonce?: unknown } | undefined)?.nonce;
  return typeof nonce === "string" ? clearPendingFleetJoin(group, nonce) : false;
}

/**
 * Land the answer onto the place this vessel founded: read it under the root key the kept offer named, land the
 * face's address secret and record, then found the face through the admit it carried. A landing over the same
 * answer again changes nothing it already landed.
 */
export async function runFleetJoinLand(opts: { readonly repo: Repo; readonly answer: unknown }): Promise<FleetJoinAnswer> {
  // The answer names its face; the kept offer for THAT face is read, and the answer verifies against it below.
  const answeredGroup = (opts.answer as { personaGroup?: unknown } | null)?.personaGroup;
  const pending = typeof answeredGroup === "string" ? await readPendingFleetJoin(answeredGroup) : null;
  if (pending === null) throw new FleetJoinRefused("join-absent", "no fleet join stands pending here; request one first (`lares fleet join request`).");
  const offer = readFleetJoinOffer(pending.offer);
  if (isRefusal(offer)) throw new FleetJoinRefused(offer.refusal, "the kept offer does not read.");
  const request = readFleetJoinRequest(pending.request, offer, [offer.rootKey]);
  if (isRefusal(request)) throw new FleetJoinRefused(request.refusal, "the kept request does not read.");
  const sealSecret = new Uint8Array(Buffer.from(pending.sealSecret, "hex"));
  let verified;
  try {
    verified = readFleetJoinAnswer(opts.answer, { request, personaGroup: offer.personaGroup, rootKey: offer.rootKey, sealSecret });
  } finally { sealSecret.fill(0); }
  if (isRefusal(verified)) throw new FleetJoinRefused(verified.refusal, "the answer does not read against the request this vessel sent.");
  const { answer, addressSecret } = verified;
  const admit = carriedAdmitOfFleetJoin(answer);
  if ("refusal" in admit) { addressSecret.fill(0); throw new FleetJoinRefused(admit.refusal, "the answer's device edge does not found this face."); }
  try { await refuseFaceFoundedApart({ personaGroupId: answer.personaGroup, rootKey: offer.rootKey, personaKelPrefix: admit.personaKelPrefix }); }
  catch (err) { addressSecret.fill(0); throw err; }
  // Read the bootstrap before landing; a torn one cannot carry either face safely.
  requireBootstrapReads();
  // THE DIAL IT CARRIED, re-read before anything lands: the charter names the hearth's Nexus, the face's admit holds at
  // that charter's quorum, opens over the answer's carriage and commits to its pin. Any miss refuses by name.
  // A root holder that stood no gate carried no dial (`FleetJoinHearthDial`): nothing reads, and no charter, admit or pin lands.
  const hearth = fleetJoinHearthOf(answer);
  const dial = hearth === null ? null : await readCarriedDial(answer);
  if (dial !== null && "refusal" in dial) { addressSecret.fill(0); throw new FleetJoinRefused(dial.refusal, dial.detail); }
  const standing = await readFaceJoinRecord(answer.personaGroup);
  if (standing !== null && standing.rootKey !== offer.rootKey) {
    addressSecret.fill(0);
    throw new FleetJoinRefused("record-other", "this vessel holds that face's record under another root key.");
  }
  const standingSecret = await readFaceAddressSecret(answer.personaGroup);
  if (standingSecret !== null) {
    const same = standingSecret.length === addressSecret.length && standingSecret.every((v, i) => v === addressSecret[i]);
    standingSecret.fill(0);
    if (!same) { addressSecret.fill(0); throw new FleetJoinRefused("secret-other", "this vessel holds another address secret for that face."); }
  }
  const sealHome = larSealHome();
  if (hearth !== null && dial !== null) {
    // THE CHARTER FIRST: its import refuses a lineage that does not extend a held one, and that refusal writes nothing.
    // The take reads its admit against the charter it holds, so the charter lands before it; a take that refuses then
    // takes back a charter this landing put down where none stood (`landed`), since a carried charter alone stands a
    // realm plane for a Nexus this vessel never joined. A charter that extended or matched a held one stands: it moved a
    // lineage this vessel already held forward (`fleet-join-land-undo.test.ts` witnesses it; the rule flips if a refused
    // landing must leave a held charter byte for byte as it stood).
    let imported: { readonly outcome?: string; readonly path?: string } | void = undefined;
    try {
      if (primaryNexusAid(sealHome) !== dial.aid) imported = importCarriedCharter(sealHome, hearth.charter);
    } catch (error) {
      addressSecret.fill(0);
      throw new FleetJoinRefused("charter-refused", error instanceof Error ? error.message : String(error));
    }
    // THE ADMIT, kept as a joinee keeps a contracted admit. Its leaf is the face key its certificate at that Nexus names:
    // a joinee holds no roster line, so the certificate the answer carried stands in for the leaf.
    const certifiedAt = async (aid: string): Promise<readonly NexusLeaf[]> => answer.certificates
      .filter((c) => c.scope.nexus === aid)
      .map((c) => ({ handleIndex: 0, verifyingKey: c.scope.faceKey, seed: new Uint8Array(0) }));
    try { await takeAdmitBundle({ sealHome, raw: JSON.stringify(dial.bundle), leaves: certifiedAt }); }
    catch (error) {
      addressSecret.fill(0);
      if (imported && imported.outcome === "landed" && typeof imported.path === "string") {
        try { unlinkSync(imported.path); } catch { /* already gone */ }
      }
      throw new FleetJoinRefused("admit-refused", error instanceof Error ? error.message : String(error));
    }
    keepHearthFloorPins(sealHome, dial.aid, hearth.floorPins);
  }
  try { await landFaceAddressSecret(answer.personaGroup, addressSecret); } finally { addressSecret.fill(0); }
  // THE LANDED HEARTH PIN, sealed under the face's own key (road `P26`): the one record a dial reads to know its hearth as
  // this face's own. The bootstrap carries the pin to dial with; only this sealed record says which act wrote it.
  await keepFaceJoinRecord({ personaGroup: answer.personaGroup, rootKey: offer.rootKey, certificates: answer.certificates, grants: answer.grants,
    ...(hearth === null ? {} : { hearthPin: admitGatePinDigest(hearth.carriage.gatePin) }) });
  // THE VEIL-LIFT LINK (ruling 1): the vessel's own key signs {veil, face, atom} once, over the atom this join minted, and the record
  // rests under this face's custody alone. It names no other face, and no board, plane or boot record carries it.
  {
    const atomSeed = await standFaceAtom(answer.personaGroup);
    try {
      await keepNodeVeilLift(answer.personaGroup, atomSeed);
      await runInit({ repo: opts.repo, force: true, admitPayload: admit, custody: { slots: [] }, archiveBytes: openJoiningHive(atomSeed, pending.archive) });
    } finally { atomSeed.fill(0); }
  }
  await clearPendingFleetJoin(offer.personaGroup, request.nonce);
  return answer;
}

// ── The dial a landing keeps ─────────────────────────────────────────────────────────────────────

/**
 * Re-read the dial an answer carried, writing nothing: the charter parses and names the hearth's Nexus (the edge's true
 * name), and the face's admit, as a bundle over the answer's carriage, holds at that charter's quorum, opens to the
 * commitment the quorum signed and commits to the pin the answer carries (`verifySignedAdmitBundle`).
 */
export async function readCarriedDial(answer: FleetJoinAnswer): Promise<{ readonly aid: string; readonly bundle: AdmitBundle } | { readonly refusal: string; readonly detail: string }> {
  const hearth = fleetJoinHearthOf(answer);
  if (hearth === null) return { refusal: "dial-absent", detail: "the answer carries no hearth's dial: its root holder stood no gate." };
  const doc = parseNexusDoc(hearth.charter);
  const aid = nexusAidOf(doc);
  if (doc === null || aid === null) return { refusal: "charter-unread", detail: "the answer's charter does not read as a seated charter." };
  const named = (answer.edge as { hearthTrueName?: unknown }).hearthTrueName;
  if (named !== aid) return { refusal: "charter-other-nexus", detail: "the answer's charter names another Nexus than the hearth its edge binds." };
  const bundle: AdmitBundle = {
    aid, gatePubKey: hearth.carriage.gatePin.signingKey, admit: hearth.admit.admit, lineage: hearth.admit.lineage,
    opening: { carriage: hearth.carriage, salt: hearth.admit.salt }, ...(answer.reach.syncUrl ? { syncUrl: answer.reach.syncUrl } : {}),
  };
  const root = heldNexusRoot({ nexus: aid, charter: doc, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) return { refusal: "charter-unread", detail: `the answer's charter seats no root (${root.absent}).` };
  const signed = await verifySignedAdmitBundle(bundle, root);
  if ("refusal" in signed) return { refusal: `admit-${signed.refusal}`, detail: `the face's admit does not hold at the hearth's charter (${signed.refusal}${signed.state ? `: ${signed.state}` : ""}).` };
  return { aid, bundle };
}

/** The joinee's kept floor pins, re-exported where the land keeps them. */
export { hearthFloorPinsPathFor, readKeptHearthFloorPins } from "../hearth-floor-pin-store.js";
