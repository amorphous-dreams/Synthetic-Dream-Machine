/**
 * browser-vessel-identity — WebCrypto Ed25519 keypair lifecycle for browser vessels.
 *
 * Browser analog of node-vessel-identity.ts (Node). Platform deltas:
 *   - crypto.subtle.generateKey({name:"Ed25519"}) instead of Node generateKeyPairSync
 *   - IndexedDB for persistence instead of NodeFS (mode 0o600)
 *   - No git-config lookup; displayName passed by caller
 *
 * The vessel key rests clear in the origin's IndexedDB under `<idbName>` / "bootstrap" beside its place KEL, as a node's
 * `.vessel-key.json` rests beside its KEL; every other secret rests in "keystore", sealed under the place tree once a slot
 * binds (`browser-custody.ts`); a face root rests under its face's ward from its first write (`browser-ward-tree.ts`). The page that opens the vessel hands
 * the selected face atom and its veil Archive to its daemon island's manifest, so a lock drops this page's unlock alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-vessel-identity
 */

import { generateOrLoadKeypair, signingSeedFromHex, type KeypairStore, type KeypairCrypto } from "@lararium/mesh/vessel-identity-core";
import { readIdentityAnchors, type AnchorStore, type IdentityAnchors } from "@lararium/mesh/anchor-store";
import {
  loadPersonaRootSeed,
  assertHandleIndex,
  wearPersona as coreWearPersona,
  loadActivePersona as coreLoadActivePersona,
  personaRootExists as corePersonaRootExists,
  listPersonaRoots as coreListPersonaRoots,
  type PersonaVault,
  type PersonaRoot,
  type ActivePersonaStore,
} from "@lararium/mesh/persona-vault";
import { type OwnPersonaPetnameStore } from "@lararium/mesh/persona-petname";
import { type PersonaDeclaration, type PersonaDeclarationStore } from "@lararium/mesh/persona-declare";
import { type OwnPublicHandleStore, type PersonaPublicHandleRecord } from "@lararium/mesh/persona-glamour";
import { armPlaceInception, PlaceFoundingCardUnread, type PlaceFoundingCard } from "@lararium/mesh/place-founding-card";
import { verifyPlaceKel, foldPlaceKel, acceptPlaceHead, type PlaceKelEvent, type PlaceKelReading } from "@lararium/mesh/vessel-kel";
import { hex, type RandomProvider } from "@lararium/mesh/crypto";
import type { FaceCardKey } from "@lararium/mesh/face-card";
import type { SeedWrapRecord } from "./seed-wrap-prf.js";

import { assertCanMint } from "./secure-context-gate.js";
import { BrowserCustodyRefused, BrowserWardRefused, browserKeystoreCustodyIo, readBrowserCustody, readKeystoreRecord } from "./browser-custody.js";
import { checkFaceName, faceCustodyHeld, faceTreeStands, FaceCustodyRefused, readFaceCustody } from "./browser-face-custody.js";
import {
  browserWardStands, mintBrowserWardedRoot, openBrowserWardedRoot, readBrowserPersonaRoster, wornFaceTreeOf, type PersonaRosterLine,
} from "./browser-ward-tree.js";
import { WARD_ROOT_PREFIX, type WardRoute } from "./ward-core.js";
const KEY_RECORD = "vessel-key";

/**
 * The identity continuity records rest in an IndexedDB database of their own, apart from every keystore: a keystore
 * database deleted or lost while this one stands lets the next open refuse a re-found key. Each record reads `founding`
 * from the first mint's start and `founded` once the key stands, keyed by the keystore's database name. IndexedDB
 * stands on every thread a vessel runs on, a dedicated worker's included.
 */
export const BROWSER_IDENTITY_CONTINUITY_DB = "lares:continuity";
const CONTINUITY_STORE = "identity";

export type BrowserIdentityContinuity = "founding" | "founded";

function openContinuityIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BROWSER_IDENTITY_CONTINUITY_DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(CONTINUITY_STORE)) req.result.createObjectStore(CONTINUITY_STORE); };
    req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); resolve(req.result); };
    req.onerror   = () => reject(req.error);
  });
}

/** The continuity record for the keystore `idbName`: what it holds, or null where no mint ever started there. */
export async function readBrowserIdentityContinuity(idbName: string): Promise<unknown> {
  const db = await openContinuityIdb();
  try { return (await idbGet<unknown>(db, CONTINUITY_STORE, idbName)) ?? null; } finally { db.close(); }
}

async function writeBrowserIdentityContinuity(idbName: string, value: BrowserIdentityContinuity): Promise<void> {
  const db = await openContinuityIdb();
  try { await idbPut(db, CONTINUITY_STORE, idbName, value); } finally { db.close(); }
}

// The keystore holds device and persona secrets; bootstrap holds the founding floor. The worn face rests in no store here: the
// keeper keeps the face last worn on this device in its own database (`browser-worn-home.ts`).
// PLATFORM BOUNDARY: IndexedDB's `open(name, version)` requires a whole-number schema argument and fires
// `upgradeneeded` when it rises; that browser rule names this constant. It orders nothing of ours: no record, store or
// reader compares it, and no house order rides it (a store that does not match re-founds by name).
const IDB_VERSION       = 11;
const ANCHORS_STORE        = "anchors";           // each face's mount entry by its PersonaGroup (public doc-ids)
const ANCHOR_ROSTER_STORE  = "anchor-roster";     // stands in the schema with no reader or writer: a face's own entry names it
// The two-layer pet-names (#64 stage 4): the PRIVATE own-persona label map (fleet-only; never PUBLICLY
// federates) + the PUBLIC own-published-face record. Per-index, keyed by `h${N}` like the persona-root slots.
const PERSONA_PETNAME_STORE      = "persona-petnames";        // handleIndex → the human's PRIVATE label
const PERSONA_PUBLIC_HANDLE_STORE = "persona-public-handles"; // handleIndex → the vessel's OWN published face
// The DECLARATION store — the Handle a persona answers to + whether it stands for a Kahu seat. It sits
// between the two above so a private compartment label never becomes a public commitment by accident.
const PERSONA_DECLARATION_STORE  = "persona-declarations";    // handleIndex → PersonaDeclaration
// v4 additive stores (all causal-island-LOCAL, never federated):
export const CIRCLE_STORE           = "circles-follow";      // circleId → nym[] (the IoC follow-graph, private)
export const HANDLE_BOOK_STORE      = "handle-book";         // "snapshot" → HandleBookSnapshot (others' nyms + labels)
// The optional PRF wrap uses the persona's `h${N}` key; custody still gates the root record.
export const SEED_WRAP_STORE        = "seed-wrap";           // face-root/<PersonaGroup> → SeedWrapRecord
// The fleet-join store carries signed public material for each joined face.
export const FLEET_JOIN_STORE       = "fleet-join";          // `record:${group}` · `dial:${group}` · `waits:${group}`

/** A seed wrap's key: the face's PersonaGroup, the root it rides beside. */
function seedWrapKey(face: string): string { return `face-root/${face}`; }

interface PersistedBrowserKey {
  /** Hex-encoded 32-byte Ed25519 verifying key. */
  verifyingKey: string;
  /** Hex-encoded 32-byte Ed25519 private seed. Never synced or transferred. */
  signingKey: string;
}

export interface BrowserVesselIdentity {
  verifyingKey: string;
  displayName?: string;
}

// ── IDB helpers ───────────────────────────────────────────────────────────────

export function openVesselIdb(idbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(idbName, IDB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains("keystore"))         db.createObjectStore("keystore");
      if (!db.objectStoreNames.contains("bootstrap"))        db.createObjectStore("bootstrap");
      if (!db.objectStoreNames.contains(ANCHORS_STORE))        db.createObjectStore(ANCHORS_STORE);
      if (!db.objectStoreNames.contains(ANCHOR_ROSTER_STORE))  db.createObjectStore(ANCHOR_ROSTER_STORE);
      // The two-layer pet-name stores: no persona names until the human labels one / publishes a glamour.
      if (!db.objectStoreNames.contains(PERSONA_PETNAME_STORE))       db.createObjectStore(PERSONA_PETNAME_STORE);
      if (!db.objectStoreNames.contains(PERSONA_PUBLIC_HANDLE_STORE)) db.createObjectStore(PERSONA_PUBLIC_HANDLE_STORE);
      if (!db.objectStoreNames.contains(PERSONA_DECLARATION_STORE))   db.createObjectStore(PERSONA_DECLARATION_STORE);
      // The IoC follow's private stores (circle-graph + handle-book). Causal-island-LOCAL — none federate;
      // nothing is followed until the vessel acts.
      if (!db.objectStoreNames.contains(CIRCLE_STORE))           db.createObjectStore(CIRCLE_STORE);
      if (!db.objectStoreNames.contains(HANDLE_BOOK_STORE))      db.createObjectStore(HANDLE_BOOK_STORE);
      // The optional seed-wrap store stays distinct from the custody record.
      if (!db.objectStoreNames.contains(SEED_WRAP_STORE))        db.createObjectStore(SEED_WRAP_STORE);
      // The public fleet records stand beside the custody tree.
      if (!db.objectStoreNames.contains(FLEET_JOIN_STORE))       db.createObjectStore(FLEET_JOIN_STORE);
    };
    req.onsuccess = () => {
      // A newer version opening in another tab closes this connection, so that open never waits on this one.
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror   = () => reject(req.error);
    // Blocked waits rather than fails: the older connection may close on its own versionchange.
    req.onblocked = () => console.warn(`[vessel] ${idbName}: another tab holds an older version of this store open; the open waits until it closes.`);
  });
}

export function idbGet<T>(db: IDBDatabase, store: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(store, "readonly");
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror   = () => reject(req.error);
  });
}

export function idbPut(db: IDBDatabase, store: string, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).put(value, key);
    req.onsuccess = () => resolve();
    req.onerror   = () => reject(req.error);
  });
}

export function idbDelete(db: IDBDatabase, store: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).delete(key);
    req.onsuccess = () => resolve();
    req.onerror   = () => reject(req.error);
  });
}

type IdbRecordName = readonly [store: string, key: string];
/** Put and delete records across several stores in ONE transaction: every one of them lands, or none does. */
export function idbCommit(db: IDBDatabase, writes: { readonly puts?: ReadonlyArray<readonly [store: string, key: string, value: unknown]>; readonly deletes?: readonly IdbRecordName[] }): Promise<void> {
  const puts = writes.puts ?? [], deletes = writes.deletes ?? [];
  if (puts.length + deletes.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...new Set([...puts, ...deletes].map(([store]) => store))], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    for (const [store, key, value] of puts) tx.objectStore(store).put(value, key);
    for (const [store, key] of deletes) tx.objectStore(store).delete(key);
  });
}

/** Enumerate one store's keys — the per-index roster read the pet-name + public-handle stores ride (each
 *  keys by `h${N}`, one record per persona, so the key list IS the roster). */
export function idbKeys(db: IDBDatabase, store: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAllKeys();
    req.onsuccess = () => resolve((req.result as IDBValidKey[]).map(String));
    req.onerror   = () => reject(req.error);
  });
}

// ── Platform shores for the shared keypair lifecycle (vessel-identity-core) ──────
// The browser mints via WebCrypto (Ed25519 subtle) and persists the keypair to
// IndexedDB. The core (mesh) owns the generate-or-load control flow over these.
// base64urlToHex stays browser-local — it decodes a WebCrypto JWK field via
// `atob`, with no mesh-floor equivalent.

function base64urlToHex(b64url: string): string {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/")
    + "=".repeat((4 - (b64url.length % 4)) % 4);
  const bin = atob(b64);
  let hex = "";
  for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, "0");
  return hex;
}

const browserKeypairCrypto: KeypairCrypto = {
  async generate() {
    // Read the context BEFORE any key work. Off a secure context this throws with the cause and the cure;
    // without it, `crypto.subtle` reads undefined and a household meets a TypeError naming neither.
    assertCanMint();
    const keyPair = await crypto.subtle.generateKey(
      { name: "Ed25519" } as EcKeyGenParams,
      true,
      ["sign", "verify"],
    ) as CryptoKeyPair;
    const privJwk = await crypto.subtle.exportKey("jwk", keyPair.privateKey) as JsonWebKey;
    const pubJwk  = await crypto.subtle.exportKey("jwk", keyPair.publicKey)  as JsonWebKey;
    if (!privJwk.d || !pubJwk.x) {
      throw new Error("[browser-vessel-identity] WebCrypto exportKey produced unexpected JWK shape");
    }
    return { verifyingKey: base64urlToHex(pubJwk.x), signingKey: base64urlToHex(privJwk.d) };
  },
};

/**
 * THE FACE THIS VESSEL WEARS, on this thread: the founding handle (`h0`) names it. A vessel wears one face per founding, so
 * its handle resolves through the face it wears: the bootstrap's PersonaGroup, or the founding's unnamed face before the
 * ceremony names it. Every other handle names no face.
 */
const vesselFaces = new Map<string, string>();
/** Name the face this vessel wears on this thread (the boot's, or the founding's unnamed face until the ceremony names it). */
export function wearFaceOfVessel(idbName: string, face: string): void { vesselFaces.set(idbName, face); }
/** The face this vessel wears on this thread, or null before the boot names one. */
export function faceOfVessel(idbName: string): string | null { return vesselFaces.get(idbName) ?? null; }

/**
 * THE VAULT PORT'S ORDINAL: the mesh `PersonaVault` names a root by handle index, and this browser's vault serves ONE face, the one
 * the session wears, at the founding ordinal. No record files under it (a root rests under its face's own custody tree), so any other
 * ordinal names no root here and refuses by name.
 */
function refuseOtherHandle(idbName: string, handleIndex: number): void {
  if (handleIndex !== 0) throw new BrowserCustodyRefused("face-names-a-handle", idbName, `h${handleIndex}`, "a root rests under its own face's tree, and this vault serves the worn face alone");
}

/**
 * THE WARD MINT'S FACE GATE: a root mints only for the face this vessel wears on this thread, whose own tree stands and whose key
 * this thread holds. No worn face refuses `face-absent`; a mint naming another face `face-not-worn`; a worn face with no tree
 * `no-custody-slot`; a worn face locked here `face-locked`. Reads only: nothing binds or writes before the gate passes. Answers the
 * worn face's custody tree, the name its root files under.
 */
async function refuseUnwornFace(idbName: string, handleIndex: number, face: string | undefined): Promise<string> {
  refuseOtherHandle(idbName, handleIndex);
  const worn = vesselFaces.get(idbName);
  if (!worn) throw new FaceCustodyRefused("face-absent", undefined, "this vessel wears no face yet on this thread");
  if (face !== undefined && face !== worn) throw new FaceCustodyRefused("face-not-worn", undefined, `the mint names ${face}`);
  if (!(await faceTreeStands(idbName, worn))) throw new FaceCustodyRefused("no-custody-slot", undefined, "the worn face's own tree does not stand");
  if (!faceCustodyHeld(idbName, worn)) throw new FaceCustodyRefused("face-locked");
  const tree = await wornFaceTreeOf(idbName);
  if (tree === null) throw new FaceCustodyRefused("no-custody-slot", undefined, "the worn face's own tree does not stand");
  return tree;
}

/**
 * A persona-root slot rides the worn face's WARD (`browser-ward-tree.ts`), never the keystore's record door: a load opens the root
 * fresh under `ward` for one act and a save lands it under a ward bound over `ward`. With no route, a held root refuses
 * `ward-needs-fresh-unlock`; a face the roster names no root for loads as absent.
 */
function idbPersonaRootSlot(idbName: string, handleIndex: number, ward: WardRoute | undefined): KeypairStore {
  return {
    async load() {
      refuseOtherHandle(idbName, handleIndex);
      const line = await wornRosterLine(idbName);
      if (!line) return undefined;
      if (ward === undefined) throw new BrowserWardRefused("ward-needs-fresh-unlock", "the worn face's root opens only fresh from its ward route, for one act");
      return openBrowserWardedRoot(idbName, line.tree, ward);
    },
    async save(kp) {
      const tree = await refuseUnwornFace(idbName, handleIndex, undefined);
      if (ward === undefined) throw new BrowserWardRefused("ward-needs-fresh-unlock", "a root mints only under a ward bound over the route given for it");
      const kept = await mintBrowserWardedRoot(idbName, tree, ward, kp);
      if (kept.verifyingKey !== kp.verifyingKey) throw new BrowserWardRefused("ward-root-names-another-key", "another root already stands under this face's ward");
    },
  };
}

/** The device keypair slot — the vessel's OWN signing capability (the Individual), distinct from every
 *  persona-root (the two-key atom: device-key ⊥ persona-root). It rests clear in the `bootstrap` store beside the place KEL
 *  it signs, as a node's `.vessel-key.json` rests beside `.vessel-kel.json`: outside custody, so no keeper holds it and it
 *  reads while the place stands locked; it mints only while the custody stands open. The continuity records guard a founded
 *  vessel whose key went missing. */
function idbKeypairStore(idbName: string): KeypairStore {
  return {
    async load() {
      const db = await openVesselIdb(idbName);
      try {
        const existing = await idbGet<PersistedBrowserKey>(db, "bootstrap", KEY_RECORD);
        return existing ? { verifyingKey: existing.verifyingKey, signingKey: existing.signingKey } : undefined;
      } finally { db.close(); }
    },
    async save(kp) {
      const record: PersistedBrowserKey = { verifyingKey: kp.verifyingKey, signingKey: kp.signingKey };
      const db = await openVesselIdb(idbName);
      try { await idbPut(db, "bootstrap", KEY_RECORD, record); } finally { db.close(); }
    },
  };
}

// ── Keypair lifecycle ─────────────────────────────────────────────────────────

/**
 * Generate or load the browser operator Ed25519 keypair.
 *
 * First call: generates a new keypair via WebCrypto, persists to IDB, returns identity.
 * Subsequent calls: loads from IDB.
 *
 * @param idbName  IDB database name (default "lares:vessel")
 * @param displayName  Optional operator display name for identity tiddler.
 */
export async function generateOrLoadBrowserVesselIdentity(
  idbName    = "lares:vessel",
  displayName?: string,
  opts: { readonly placeFoundingCard?: PlaceFoundingCard; readonly entropy?: RandomProvider } = {},
): Promise<BrowserVesselIdentity> {
  let continuity: unknown;
  try {
    continuity = await readBrowserIdentityContinuity(idbName);
  } catch (error) {
    throw new Error(`[browser-vessel-identity] continuity-unavailable — refusing to mint before continuity can be recorded: ${String(error)}`);
  }
  if (continuity !== null && continuity !== "founded" && continuity !== "founding") {
    throw new Error(`[browser-vessel-identity] continuity-state-invalid — the continuity record for "${idbName}" holds an unknown value.`);
  }

  const keyStore = idbKeypairStore(idbName);
  const existing = await keyStore.load();
  if (continuity === "founded" && !existing) {
    throw new Error(
      `[browser-vessel-identity] continuity-lost — the continuity record for "${idbName}" reads founded, but its IndexedDB identity is absent; ` +
      `refusing to found a blank vessel under the same name. Restore the origin data or recover the vessel before opening it.`,
    );
  }

  if (!existing) {
    // A MINT RUNS ONLY WHERE THE CUSTODY STANDS OPEN, as a node's vessel key mints only inside a held custody: a sealed
    // keystore this page holds no unlock for refuses before any byte lands, the continuity record included.
    const custody = await readBrowserCustody(idbName);
    if (custody.reading === "sealed" && !custody.unlocked) throw new BrowserCustodyRefused("sealed-locked", idbName, KEY_RECORD);
    try {
      await writeBrowserIdentityContinuity(idbName, "founding");
    } catch (error) {
      throw new Error(`[browser-vessel-identity] continuity-unavailable — refusing to mint before continuity can be recorded: ${String(error)}`);
    }
  }

  const { verifyingKey } = await generateOrLoadKeypair(keyStore, browserKeypairCrypto);
  try {
    await writeBrowserIdentityContinuity(idbName, "founded");
  } catch (error) {
    throw new Error(`[browser-vessel-identity] continuity-unavailable — the identity stands but its continuity record could not be written: ${String(error)}`);
  }
  // A seated founding card arms the place KEL in the same act; with none seated the leaf founds no KEL, and the explicit door
  // below refuses by name until a ceremony seats one.
  if (opts.placeFoundingCard) await foundBrowserPlaceKel(idbName, { placeFoundingCard: opts.placeFoundingCard, ...(opts.entropy ? { entropy: opts.entropy } : {}) });
  const base: BrowserVesselIdentity = { verifyingKey };
  return displayName ? { ...base, displayName } : base;
}

// ── The place KEL — the armed chain the device key signs under ───────────────────────────────────
//
// The chain is public bytes and rests in the plain `bootstrap` store; its cold next key rests on the card alone, so no byte of
// it reaches this store. The leaf reads heads through the one mesh fold (`foldPlaceKel`) that the node reads through.
const PLACE_KEL_RECORD = "place-kel";

/** The chain this leaf founded, verified to its head, or null where it founded none. A chain that fails its proof refuses by name. */
export async function loadBrowserPlaceKel(idbName = "lares:vessel"): Promise<PlaceKelReading | null> {
  const db = await openVesselIdb(idbName);
  try {
    const chain = await idbGet<readonly PlaceKelEvent[]>(db, "bootstrap", PLACE_KEL_RECORD);
    if (chain === undefined) return null;
    const reading = verifyPlaceKel(chain);
    if (!reading.ok) throw new Error(`[browser-vessel-identity] place-kel-refused — the stored place KEL reads ${reading.refusal}`);
    const key = await idbKeypairStore(idbName).load();
    if (!key || reading.signerKey !== key.verifyingKey) throw new Error("[browser-vessel-identity] place-kel-refused — the stored place KEL names another key than this device's");
    return reading;
  } finally { db.close(); }
}

/**
 * Found the leaf's place KEL: draw the cold card, read it back through `placeFoundingCard`, and land the armed inception only
 * after it reads back. With no card seated it refuses `PlaceFoundingCardUnread` before any byte lands. A KEL that stands is kept.
 */
export async function foundBrowserPlaceKel(
  idbName = "lares:vessel",
  opts: { readonly placeFoundingCard?: PlaceFoundingCard; readonly entropy?: RandomProvider } = {},
): Promise<{ readonly aid: string; readonly minted: boolean }> {
  const standing = await loadBrowserPlaceKel(idbName);
  if (standing !== null) { if (!standing.ok) throw new Error("unreachable"); return { aid: standing.aid, minted: false }; }
  if (!opts.placeFoundingCard) throw new PlaceFoundingCardUnread();
  const seed = await loadBrowserSigningSeed(idbName);
  let inception: PlaceKelEvent, aid: string;
  try { ({ event: inception, aid } = await armPlaceInception({ signerSeed: seed, card: opts.placeFoundingCard, ...(opts.entropy ? { entropy: opts.entropy } : {}) })); }
  finally { seed.fill(0); }
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, "bootstrap", PLACE_KEL_RECORD, [inception]); } finally { db.close(); }
  return { aid, minted: true };
}

/** The head this leaf accepts from board or bundle records: its own chain pins the inception, the one mesh fold reads the records. */
export async function readBrowserPlaceHead(
  idbName: string, records: readonly unknown[], lastAccepted: { readonly aid: string; readonly seq: number; readonly headDigest: string } | null,
): Promise<PlaceKelReading> {
  const own = await loadBrowserPlaceKel(idbName);
  if (own === null || !own.ok) return { ok: false, refusal: "gap" };
  return acceptPlaceHead(lastAccepted, foldPlaceKel([...own.chain, ...records], { aid: own.aid }));
}

/**
 * Load the operator's 32-byte Ed25519 signing seed from IDB.
 * Throws when no keypair exists — call generateOrLoadBrowserVesselIdentity first.
 */
async function loadBrowserSigningSeed(idbName = "lares:vessel"): Promise<Uint8Array> {
  const existing = await idbKeypairStore(idbName).load();
  if (!existing) {
    throw new Error("[browser-vessel-identity] no keypair in IDB — call generateOrLoadBrowserVesselIdentity first");
  }
  return signingSeedFromHex(existing.signingKey);
}

// ── PersonaGroup root custody — the IDB-backed PersonaVault (over @lararium/mesh) ────────────────
//
// The browser twin of the node fs vault (node-vessel-identity: makeNodeFsPersonaVault). Two DISTINCT
// capabilities, never two planes (#has-stack): the device key above arms the place KEL;
// the PersonaGroup root here is the operator-root that SIGNS the device-delegation edges granting
// membership. PLURALITY PONO at the identity layer — a human wears a SET of personas, so the vault holds
// a SET of roots keyed by handle-index, WEARS one at a time, and MAY switch.
//
// The isomorphic control flow (generate/load/wear/custody-refuse/roster) lives platform-blind in mesh's
// persona-vault; THIS adapter supplies the browser shores: the root slot of the face the vessel wears, a JSON
// active-persona selector, the anchor store, and (SURFACED) a NULL recovery store. The at-rest guard stays HERE
// (custody-by-type): each root rests under its own face's tree through the keystore's record door.
//
// ROOT-ON-FOUNDER: the founding ceremony mints founder-side only; a joinee's vault holds anchors at its
// admitted index with NO matching root (listRoots()=[]). ONE ROOT PER FACE: the vault port's founding ordinal
// names the face the vessel wears, and the roster reads that face's line by its custody tree; no record files under a handle index.

/** The roster line of the face this session wears (its root's public key), or undefined where it wears none or holds no root for it. */
async function wornRosterLine(idbName: string): Promise<PersonaRosterLine | undefined> {
  const tree = await wornFaceTreeOf(idbName);
  if (tree === null) return undefined;
  return (await readBrowserPersonaRoster((record) => readKeystoreRecord(idbName, record))).find((l) => l.tree === tree);
}

/**
 * The vault port's held ordinals: `[0]` where the worn face holds a root, and `[]` where it holds none. A thread that wears no face
 * yet answers `[0]` where any root rests in this browser (a possession read before the boot names its face).
 */
async function readPersonaRoster(idbName: string): Promise<number[]> {
  if (faceOfVessel(idbName) !== null) return (await wornRosterLine(idbName)) ? [0] : [];
  return (await readBrowserPersonaRoster((record) => readKeystoreRecord(idbName, record))).length > 0 ? [0] : [];
}

/**
 * The worn face is SESSION state of this tab: it rests in no store, so a reload asks the unlock again and a second tab wears its own
 * face. With no choice made and exactly one persona root held, that one root is the face worn. No inference past that one.
 */
const wornInTab = new Map<string, number>();
export function forgetWornFaceOfTab(idbName: string): void { wornInTab.delete(idbName); }

function tabActivePersonaStore(idbName: string): ActivePersonaStore {
  return {
    async load() {
      const chosen = wornInTab.get(idbName);
      if (chosen !== undefined) return chosen;
      const roots = await readPersonaRoster(idbName);
      return roots.length === 1 ? roots[0] : undefined;
    },
    async save(handleIndex) { wornInTab.set(idbName, handleIndex); },
  };
}

/** The key a face's mount entry rests under in the anchors store: its PersonaGroup, never a handle index. */
function faceMountKey(group: string): string { return `face/${group}`; }

/**
 * Keep a face's MOUNT ENTRY (its anchors: the PersonaGroup, the MeshCabal, the signer DID, the KEL prefix and the device edge),
 * keyed by that face's PersonaGroup, and land it before answering: the founding and the admit write it, and every boot after
 * lights that face from it (`readFaceMount`), as a node lights each face from its own anchors. Public ids alone.
 */
export async function keepBrowserFaceMount(idbName: string, anchors: IdentityAnchors): Promise<void> {
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, ANCHORS_STORE, faceMountKey(anchors.personaGroupId), anchors); } finally { db.close(); }
}

/**
 * The IDB AnchorStore — over a PRIMED in-memory snapshot of the WORN face's mount entry.
 *
 * The mesh `AnchorStore` shore reads synchronously, and IndexedDB reads async, so this adapter primes the snapshot from IDB once
 * at vault construction. The browser wears one face per session at the vault's ordinal 0 (one root per face), so ordinal 0
 * names the face this vessel wears, and its entry rests keyed by that face's PersonaGroup (`keepBrowserFaceMount`): a second
 * face founded in this browser keeps its own entry beside the first. A thread that wears no face, or a founding's unnamed
 * face, holds no entry. A `save` updates the snapshot and writes through fire-and-forget (public ids alone).
 */
async function primeIdbAnchorStore(idbName: string): Promise<AnchorStore> {
  const worn = faceOfVessel(idbName);
  let held: IdentityAnchors | null = null;
  if (worn !== null) {
    const db = await openVesselIdb(idbName);
    try { held = readIdentityAnchors(await idbGet<Partial<IdentityAnchors>>(db, ANCHORS_STORE, faceMountKey(worn))); } finally { db.close(); }
  }
  return {
    load: (handleIndex) => (handleIndex === 0 ? held : null),
    list: () => (held ? [0] : []),
    save: (handleIndex, anchors) => {
      if (handleIndex !== 0) throw new BrowserCustodyRefused("face-names-a-handle", idbName, `h${handleIndex}`, "a mount entry rests under its own face, and this vault serves the worn face alone");
      held = anchors;
      void keepBrowserFaceMount(idbName, anchors);
    },
  };
}

/**
 * Build the IDB-backed PersonaVault — the browser mirror of makeNodeFsPersonaVault. `rootSlot(i)` vends the per-index
 * warded slot under the ward route this vault carries for its ONE act (none: a held root refuses `ward-needs-fresh-unlock`);
 * its save lands the root under the ward and records its roster line (the founding mark). `hasRoot`/`listRoots` read that
 * roster — never an IDB keys()-scan, never a seed. `anchors` rides the primed snapshot above. `recovery` reads NULL —
 * SURFACED below.
 */
export async function makeBrowserIdbPersonaVault(idbName = "lares:vessel", ward?: WardRoute): Promise<PersonaVault> {
  const anchors = await primeIdbAnchorStore(idbName);
  return {
    rootSlot(handleIndex) { return idbPersonaRootSlot(idbName, handleIndex, ward); },
    listRoots: () => readPersonaRoster(idbName),
    async hasRoot(handleIndex) { return (await readPersonaRoster(idbName)).includes(handleIndex); },
    selector: tabActivePersonaStore(idbName),
    anchors,
    // SURFACED (identity/security fork, resolved toward null): a device
    // recovery-share is share material of the root; sealing it needs the WebCrypto seal leg (the browser
    // twin of node's archive-seal) FIRST, else it would land a self-only secret cleartext with LESS
    // protection than node's sealed store. Recovery provisioning is a separate operator ceremony (even on
    // node it never runs at boot), so a null store blocks nothing the boot needs. `provisionRecoveryAtFounding`
    // fails LOUD on a null recovery store — the honest failure, never a fake seal. Wire this once the
    // browser seal lands (a stage-4+ follow-on).
    recovery: null,
  };
}

/** A persona-root's public face + whether THIS call minted it (the mesh core's PersonaRoot). */
export type BrowserPersonaRoot = PersonaRoot;

/**
 * Generate or load the PersonaGroup-root at `handleIndex` (the operator-root delegation capability),
 * over WebCrypto + IDB. FOUNDER-ONLY — a joining vessel receives the founder's public DID + a signed
 * delegation edge at admit instead. The browser twin of node's generateOrLoadPersonaGroupRoot.
 *
 * A HELD root answers its public key off the roster and opens nothing. A mint needs the keystore sealed and unlocked (the
 * roster rests under its tree), the face this vessel wears (`face`, when given, names it: another refuses `face-not-worn`) with its
 * own tree standing and open on this thread, and the ward route this face is born under: the root lands under a fresh ward bound
 * over it.
 */
export async function generateOrLoadBrowserPersonaRoot(idbName = "lares:vessel", handleIndex = 0, ward?: WardRoute, face?: string): Promise<BrowserPersonaRoot> {
  assertHandleIndex(handleIndex);
  refuseOtherHandle(idbName, handleIndex);
  const custody = await readBrowserCustody(idbName);
  if (custody.reading !== "sealed") throw new BrowserCustodyRefused("no-custody-slot", idbName, `persona-root-h${handleIndex}`);
  const tree = await refuseUnwornFace(idbName, handleIndex, face);
  const line = await wornRosterLine(idbName);
  if (line) return { verifyingKey: line.verifyingKey, created: false };
  if (ward === undefined) throw new BrowserWardRefused("ward-needs-fresh-unlock", "a root mints only under a ward bound over the route given for it");
  const fresh = await browserKeypairCrypto.generate();
  const kept = await mintBrowserWardedRoot(idbName, tree, ward, fresh);
  return { verifyingKey: kept.verifyingKey, created: kept.verifyingKey === fresh.verifyingKey };
}

/**
 * LAND the root a face's card grew (`face-card`) at `handleIndex`, under the ward this face is born under: the founding's one road
 * to a root. The same root standing changes nothing; another root there refuses, and its bytes stay.
 */
export async function landBrowserPersonaRoot(idbName: string, handleIndex: number, root: FaceCardKey, ward: WardRoute, face?: string): Promise<void> {
  assertHandleIndex(handleIndex);
  refuseOtherHandle(idbName, handleIndex);
  const custody = await readBrowserCustody(idbName);
  if (custody.reading !== "sealed") throw new BrowserCustodyRefused("no-custody-slot", idbName, `persona-root-h${handleIndex}`);
  const tree = await refuseUnwornFace(idbName, handleIndex, face);
  const kept = await mintBrowserWardedRoot(idbName, tree, ward, { verifyingKey: root.verifyingKey, signingKey: hex(root.seed) });
  if (kept.verifyingKey !== root.verifyingKey) throw new BrowserWardRefused("ward-root-names-another-key", "an earlier founding landed another card's root for this face; type that card");
}

/**
 * READ the public key of the root this vessel holds at `handleIndex`, never minting one: the roster's line, under the same
 * custody, worn-face and ward checks the minting door reads. Null where the roster names none. A reader (the fleet root's door,
 * its face listing) asks here, so only the founding doors call the minting function (persona-root-writers).
 */
export async function readBrowserPersonaRootKey(idbName = "lares:vessel", handleIndex = 0, face?: string): Promise<string | null> {
  assertHandleIndex(handleIndex);
  refuseOtherHandle(idbName, handleIndex);
  const custody = await readBrowserCustody(idbName);
  if (custody.reading !== "sealed") throw new BrowserCustodyRefused("no-custody-slot", idbName, `persona-root-h${handleIndex}`);
  await refuseUnwornFace(idbName, handleIndex, face);
  return (await wornRosterLine(idbName))?.verifyingKey ?? null;
}

/**
 * Load the PersonaGroup-root 32-byte Ed25519 SIGNING seed at `handleIndex` (founder-only), for ONE act whose mesh code derives
 * from the seed: the face's ward opens fresh from `ward` and zeroes after. SECURITY: the returned bytes ARE the operator-root
 * private key; the caller zero-fills them when its act ends. No route refuses `ward-needs-fresh-unlock`.
 */
export async function loadBrowserPersonaRootSeed(idbName = "lares:vessel", handleIndex = 0, ward?: WardRoute): Promise<Uint8Array> {
  return loadPersonaRootSeed(await makeBrowserIdbPersonaVault(idbName, ward), handleIndex);
}

/**
 * Whether this vessel HOLDS face `handleIndex`'s root, read with no seed and no route: the roster names it and its warded record
 * stands in the ward's frame. A walk's possession check rides this, so an unattended walk prompts for nothing.
 */
export async function browserPersonaRootHeld(idbName = "lares:vessel", handleIndex = 0): Promise<boolean> {
  assertHandleIndex(handleIndex);
  if (handleIndex !== 0) return false;
  const line = await wornRosterLine(idbName);
  return line !== undefined && browserWardStands(idbName, line.tree);
}

/** Read the opt-in PRF wrap standing beside `face`'s root (its PersonaGroup), or undefined (no wrap). */
export async function readBrowserSeedWrap(idbName: string, face: string): Promise<SeedWrapRecord | undefined> {
  const db = await openVesselIdb(idbName);
  try { return await idbGet<SeedWrapRecord>(db, SEED_WRAP_STORE, seedWrapKey(checkFaceName(face))); } finally { db.close(); }
}

/** Land a PRF wrap beside `face`'s root (its PersonaGroup). The wrap rides beside the root, never replaces it; a status line
 *  names the class the record carries. */
export async function writeBrowserSeedWrap(idbName: string, face: string, wrap: SeedWrapRecord): Promise<void> {
  // A WARDED FACE TAKES NO PRF WRAP: a wrap opens the root by a passkey, a registry route the ward never reads
  // (seat-harness#/the-ward). The face's root rests warded under its OWN tree's human routes, so the gate reads that tree,
  // never the place tree: a face whose tree stands refuses the wrap by name.
  const named = checkFaceName(face);
  if ((await readFaceCustody(idbName, named)).reading !== "absent") {
    throw new Error("ward-passkey-refused: this face's root rests warded under its own tree's human routes; a PRF wrap would open it by a passkey");
  }
  // A clear-password leaves the keystore reading clear while a face's ward records stand: any root ward record refuses the wrap too.
  if ((await browserKeystoreCustodyIo(idbName).list()).some((record) => record.startsWith(WARD_ROOT_PREFIX))) {
    throw new BrowserWardRefused("seed-wrap-beside-ward", "a root ward stands in this browser; a PRF wrap would open its root by a passkey");
  }
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, SEED_WRAP_STORE, seedWrapKey(named), wrap); } finally { db.close(); }
}

/** WEAR a persona — set the active handle-index ("put on a mask"). The custody-by-TYPE wall (uniform, no
 *  founding special-case): wearing REQUIRES that this vessel HOLD that persona-root. */
export async function wearBrowserPersona(idbName = "lares:vessel", handleIndex = 0): Promise<void> {
  return coreWearPersona(await makeBrowserIdbPersonaVault(idbName), handleIndex);
}

/** Load the active-persona handle-index the vessel currently WEARS, or undefined when it wears none yet
 *  (no inference from an empty home — the caller decides any default). */
export async function loadBrowserActivePersona(idbName = "lares:vessel"): Promise<number | undefined> {
  return coreLoadActivePersona(await makeBrowserIdbPersonaVault(idbName));
}

/** True when this vessel HOLDS a persona-root at `handleIndex` (founder-side custody). A joinee holds none. */
export async function browserPersonaRootExists(idbName = "lares:vessel", handleIndex = 0): Promise<boolean> {
  return corePersonaRootExists(await makeBrowserIdbPersonaVault(idbName), handleIndex);
}

/** The persona ROSTER — every handle-index this vessel HOLDS a root for, ascending, from the explicit
 *  written record. A one-persona vessel returns `[0]`; a joinee returns `[]`. */
export async function listBrowserPersonaRoots(idbName = "lares:vessel"): Promise<number[]> {
  return coreListPersonaRoots(await makeBrowserIdbPersonaVault(idbName));
}

/**
 * A joinee's browser holds no root, so it cannot WEAR through the root selector (wearPersona gates on
 * hasRoot). It wears its ONE admitted persona through the ANCHOR/EDGE it received at admit. This read
 * answers "which persona am I, as a joinee" from the ANCHOR roster — the founder-signed binding, not a
 * held root.
 *
 * SURFACED (Coreward's joinee-wear path): resolved as a pure ADAPTER READ, no core change. A joinee's
 * admit lands exactly one anchor set (its admitted index), so the anchored-persona roster names the worn
 * persona directly. When a root IS held (a founder), listRoots is the authority and this falls through to
 * the worn selector; a joinee (listRoots()=[]) reads its single anchored index. Undefined only when the
 * vessel is neither founder nor admitted (a bare anon before any founding) — the caller defaults it.
 */
export async function browserJoineePersonaIndex(idbName = "lares:vessel"): Promise<number | undefined> {
  const vault = await makeBrowserIdbPersonaVault(idbName);
  const worn = await vault.selector.load();
  if (worn !== undefined) return worn;                 // an explicit worn pointer wins
  const roots = await vault.listRoots();
  if (roots.length > 0) return roots[0];               // a founder with no explicit pointer → its founding root
  const anchored = await vault.anchors.list();         // a joinee holds anchors, no root → its admitted index
  return anchored.length > 0 ? anchored[0] : undefined;
}

// ── The two-layer PET-NAME stores — the browser twins of the node fs stores ──────────────────────────
//
// Two DISTINCT IDB stores over the vessel's origin DB (v3 additive), keyed `h${N}` per persona:
//   · the PRIVATE pet-name map (PERSONA_PETNAME_STORE) — the human's own label, freely renamable, NEVER
//     federated (persona-petname). The never-federates wall is structural: no board write exists in this
//     shore. A future device-fleet adapter wraps the SAME shape over a private bag for cross-vessel sync.
//   · the PUBLIC published-face record (PERSONA_PUBLIC_HANDLE_STORE) — the vessel's memory of its OWN
//     glamour faces (nym/glamour/causal heads), so a re-publish extends the local frontier
//     (persona-glamour). Distinct from the pet-name map and from the handle-book (others' nyms).

/** The per-persona IDB key — uniform `h${N}`, mirroring the persona-root slots' spelling. */
function personaPetnameKey(handleIndex: number): string { return `h${handleIndex}`; }

/** Parse a `h${N}` store key back to its handle-index, or null when it does not fit the shape. */
function handleIndexFromKey(key: string): number | null {
  const m = /^h(\d+)$/.exec(key);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/**
 * Build the IDB PersonaDeclarationStore — what each persona declares outward: the Handle it answers to and
 * whether it stands for a Kahu seat. Keyed `h${N}`, the browser twin of the node fs declaration map. Nothing
 * here reaches a board — a declaration carries an intent, and only an announce binds a persona to a glamour.
 */
export async function makeBrowserPersonaDeclarationStore(idbName = "lares:vessel"): Promise<PersonaDeclarationStore> {
  return {
    async get(handleIndex) {
      const db = await openVesselIdb(idbName);
      const v  = await idbGet<PersonaDeclaration>(db, PERSONA_DECLARATION_STORE, personaPetnameKey(handleIndex));
      db.close();
      return v && typeof v === "object" ? v : undefined;
    },
    async set(handleIndex, declaration) {
      const db = await openVesselIdb(idbName);
      await idbPut(db, PERSONA_DECLARATION_STORE, personaPetnameKey(handleIndex), declaration);
      db.close();
    },
    async clear(handleIndex) {
      const db = await openVesselIdb(idbName);
      await idbDelete(db, PERSONA_DECLARATION_STORE, personaPetnameKey(handleIndex));
      db.close();
    },
    async entries() {
      const db = await openVesselIdb(idbName);
      const keys = await idbKeys(db, PERSONA_DECLARATION_STORE);
      const pairs: Array<readonly [number, PersonaDeclaration]> = [];
      for (const key of keys) {
        const i = handleIndexFromKey(key);
        if (i === null) continue;
        const v = await idbGet<PersonaDeclaration>(db, PERSONA_DECLARATION_STORE, key);
        if (v && typeof v === "object") pairs.push([i, v] as const);
      }
      db.close();
      return pairs.sort((a, b) => a[0] - b[0]);
    },
  };
}

/**
 * Build the IDB OwnPersonaPetnameStore — the PRIVATE own-persona pet-name map. Keyed `h${N}`, one label per
 * persona. Holds only the human's own labels; nothing here reaches a board (the never-federates wall).
 */
export async function makeBrowserPersonaPetnameStore(idbName = "lares:vessel"): Promise<OwnPersonaPetnameStore> {
  return {
    async get(handleIndex) {
      const db = await openVesselIdb(idbName);
      const v  = await idbGet<string>(db, PERSONA_PETNAME_STORE, personaPetnameKey(handleIndex));
      db.close();
      return typeof v === "string" ? v : undefined;
    },
    async set(handleIndex, petname) {
      const db = await openVesselIdb(idbName);
      await idbPut(db, PERSONA_PETNAME_STORE, personaPetnameKey(handleIndex), petname);
      db.close();
    },
    async clear(handleIndex) {
      const db = await openVesselIdb(idbName);
      await idbDelete(db, PERSONA_PETNAME_STORE, personaPetnameKey(handleIndex));
      db.close();
    },
    async entries() {
      const db = await openVesselIdb(idbName);
      const keys = await idbKeys(db, PERSONA_PETNAME_STORE);
      const pairs: Array<readonly [number, string]> = [];
      for (const key of keys) {
        const i = handleIndexFromKey(key);
        if (i === null) continue;
        const v = await idbGet<string>(db, PERSONA_PETNAME_STORE, key);
        if (typeof v === "string") pairs.push([i, v] as const);
      }
      db.close();
      return pairs.sort((a, b) => a[0] - b[0]);
    },
  };
}

/**
 * Build the IDB OwnPublicHandleStore — the vessel's memory of ITS OWN published glamour faces. Keyed
 * `h${N}`, one record per persona. Records carry ONLY public data (the veiled nym, the display glamour, the
 * causal frontier), so no seal touches them; they persist so a re-publish keeps extending the frontier a peer's
 * HandleBook holds to.
 */
export async function makeBrowserPublicHandleStore(idbName = "lares:vessel"): Promise<OwnPublicHandleStore> {
  return {
    async load(handleIndex) {
      const db = await openVesselIdb(idbName);
      const r  = await idbGet<PersonaPublicHandleRecord>(db, PERSONA_PUBLIC_HANDLE_STORE, personaPetnameKey(handleIndex));
      db.close();
      if (!r || typeof r.nym !== "string" || !Array.isArray(r.heads) || !r.heads.every((head) => typeof head === "string")) return null;
      return r;
    },
    async save(record) {
      const db = await openVesselIdb(idbName);
      await idbPut(db, PERSONA_PUBLIC_HANDLE_STORE, personaPetnameKey(record.handleIndex), record);
      db.close();
    },
    async list() {
      const db = await openVesselIdb(idbName);
      const keys = await idbKeys(db, PERSONA_PUBLIC_HANDLE_STORE);
      db.close();
      return keys.map(handleIndexFromKey).filter((n): n is number => n !== null).sort((a, b) => a - b);
    },
  };
}
