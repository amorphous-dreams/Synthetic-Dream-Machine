/**
 * ward-core — THE PURE CORE OF ONE BROWSER WARD ACT (seat-harness#/the-ward), run inside a per-act worker the page terminates.
 *
 * A browser face's root rests under that face's WARD key, the browser twin of the node's `ward-slots.bin`: the ward tree rests at
 * `ward/root/<custodyId>/slots` (a keyslot tree over the face's human routes), and the root at `ward/root/<custodyId>/persona-root`, sealed in
 * the ward's own frame; `<custodyId>` names the face's own custody tree, which stands at the mint and which the face index joins to its
 * PersonaGroup at the naming, so no handle index files a root (persona-circle#/the-atom). The frame reads `lares-ward-seal`, domain `custody-carrier-ward`. The keystore's tree key wraps neither, so no unlocked custody
 * opens the root.
 *
 * The act receives the ward tree and the warded root record as raw bytes (no key rides them), the route the person typed for this act,
 * and the bytes to sign. It opens the ward key FRESH from that route through noble's scrypt (the minted KDF port), opens the root
 * under it, signs once, and zero-fills the ward key and the seed. What leaves is the root's public key and the one signature, and
 * nothing else; a refusal leaves by name and carries no byte of a credential.
 *
 * A face's WARD KEY (the co-sign signer, whose public half each admission of this browser into the face carries) rests under a ward
 * of its own in the same frame: its tree at `ward/sign/<group>/slots`, its seed at `ward/sign/<group>/seed`, its public half in plain
 * bytes at `ward/sign/<group>/public-key`. Its mint runs here too (`runWardKeyMint`): the ward key and the seed draw inside the act,
 * the tree binds over the route typed for it, the seed seals under it, and the pop signs once, so neither ever stands on the page.
 *
 * A passkey never opens a ward: a passkey route, or a tree that carries a passkey pin, refuses `ward-passkey-refused` before any
 * derivation.
 */
import type { KeeperRoute } from "./keeper-seat.js";
import {
  bindWardSlot,
  mintWardKey,
  openUnderWard,
  openWardKey,
  sealUnderWard,
  WARD_STORE,
  WardRefused,
  type WardKey,
} from "@lararium/mesh/ward-slots";
import {
  confirmHeldPaper,
  decodeSlotTree,
  encodeSlotTree,
  nobleKdf,
  type Credential,
  type KdfPort,
  type PinSpec,
} from "@lararium/mesh/keyslot-door";
import { constantTimeBytesEqual } from "@lararium/mesh/crypto";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { signingSeedFromHex } from "@lararium/mesh/vessel-identity-core";
import { treeKeyEquals } from "@lararium/mesh/tree-key-door";
import { wardKeyPopImage } from "@lararium/mesh/ward-answer";
import { type FaceCarrier } from "@lararium/mesh/fck";

/** The keystore records a face's ward holds: its tree, and its root under it. Every name starts `ward/`. */
export const WARD_RECORD_PREFIX = "ward/";
/** Every root ward's records start here; the next segment names the face's custody tree. */
export const WARD_ROOT_PREFIX = `${WARD_RECORD_PREFIX}root/`;
const FACE_TREE_ID = /^[0-9a-f]{32}$/;
/**
 * A face root's records, FILED BY THE FACE'S OWN CUSTODY TREE (its custodyId): the ward tree, the root under it, and the root's PUBLIC key
 * beside them (so a ward act's signer names its key with the page's custody locked). The path names the owner, so a second face
 * neither inherits nor collides, and a face's clear removes the records under its tree. A name that reads as no tree id refuses.
 */
export function wardRootRecordsOf(faceTree: string): { readonly prefix: string; readonly tree: string; readonly root: string; readonly key: string } {
  if (!FACE_TREE_ID.test(faceTree)) throw new WardRefused("ward-absent", "a root ward names its face's custody tree");
  const prefix = `${WARD_ROOT_PREFIX}${faceTree}/`;
  return { prefix, tree: `${prefix}slots`, root: `${prefix}persona-root`, key: `${prefix}public-key` };
}
/** The face tree a root ward record names, or null for any other record. */
export function wardRootTreeOf(record: string): string | null {
  const m = /^ward\/root\/([0-9a-f]{32})\//.exec(record);
  return m ? m[1]! : null;
}

/** A face's ward key records: its own ward tree, its seed under that ward, and its PUBLIC half beside it (plain bytes, opening nothing). */
export function wardSignRecordsOf(group: string): { readonly tree: string; readonly seed: string; readonly key: string } {
  if (group.length === 0 || group.includes("/")) throw new WardRefused("ward-key-unnamed", "a ward key names its PersonaGroup");
  return { tree: `${WARD_RECORD_PREFIX}sign/${group}/slots`, seed: `${WARD_RECORD_PREFIX}sign/${group}/seed`, key: `${WARD_RECORD_PREFIX}sign/${group}/public-key` };
}

/** The carrier the ward key seed's AEAD binds: bytes moved to another face's record, or to a root's record, open nowhere. */
export function wardSignCarrier(group: string): FaceCarrier {
  const path = wardSignRecordsOf(group).seed;
  return { name: `browser-ward/sign/${group}/seed`, path, kind: "ward-sign", ref: group, owner: group, store: WARD_STORE };
}

/** The carrier the warded root's AEAD binds: bytes moved to another face's record open nowhere. */
export function wardRootCarrier(faceTree: string): FaceCarrier {
  return { name: `browser-ward/root/${faceTree}/persona-root`, path: wardRootRecordsOf(faceTree).root, kind: "persona-root", ref: faceTree, owner: faceTree, store: WARD_STORE };
}

/** A ward route as the page hands it: the typed passphrase, a credential, or the ticket a keeper holds it under (`keeper-seat`).
 *  A passkey credential refuses at every door. */
export type WardRoute = string | Credential | KeeperRoute;

export function wardCredentialOf(route: WardRoute): Credential {
  if (typeof route === "object" && route !== null && "ticket" in route) {
    if (route.kind === "passkey") throw new WardRefused("ward-passkey-refused", "the ward opens human routes alone (a passphrase, a paper sheet)");
    throw new WardRefused("ward-needs-fresh-unlock", "a route ticket opens at its keeper alone");
  }
  if (typeof route === "string") {
    if (route.length === 0) throw new WardRefused("ward-needs-fresh-unlock", "an empty route");
    return { kind: "passphrase", passphrase: route };
  }
  const kind = (route as { kind?: unknown } | null | undefined)?.kind;
  if (kind === "passkey") throw new WardRefused("ward-passkey-refused", "the ward opens human routes alone (a passphrase, a paper sheet)");
  if (kind !== "passphrase" && kind !== "paper") throw new WardRefused("ward-needs-fresh-unlock", "no route rides this act");
  return route;
}

/** The pin a human route binds: a passphrase, or a paper sheet the person holds. A passkey refuses by name. */
export function wardPinOf(credential: Credential): PinSpec {
  if (credential.kind === "passphrase") return { kind: "passphrase", passphrase: credential.passphrase };
  if (credential.kind === "paper") return { kind: "paper", confirmed: confirmHeldPaper(credential.sheets) };
  throw new WardRefused("ward-passkey-refused", "the ward binds human routes alone");
}

/** The keypair a warded record opens to under `wardKey`; any other reading refuses by name. The plaintext zero-fills before this returns. */
export function openWardedRoot(wardKey: WardKey, faceTree: string, bytes: Uint8Array | null): { readonly verifyingKey: string; readonly signingKey: string } {
  const opened = openUnderWard(wardKey, wardRootCarrier(faceTree), bytes);
  if (opened.reading === "absent") throw new WardRefused("ward-absent", "no warded root stands for this face");
  if (opened.reading !== "opens") throw new WardRefused("ward-root-unopenable", `the warded root reads ${opened.reading}`);
  try {
    const record = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(opened.plaintext)) as { verifyingKey?: unknown; signingKey?: unknown };
    if (typeof record.signingKey !== "string" || typeof record.verifyingKey !== "string") throw new WardRefused("ward-root-unopenable", "the warded root holds no keypair");
    return { verifyingKey: record.verifyingKey, signingKey: record.signingKey };
  } catch (e) {
    if (e instanceof WardRefused) throw e;
    throw new WardRefused("ward-root-unopenable", "the warded root does not parse");
  } finally { opened.plaintext.fill(0); }
}

/** What a ward act takes: raw bytes and one typed route, never a key. */
export interface WardActRequest {
  readonly tree: Uint8Array;
  readonly sealedRoot: Uint8Array;
  /** The custody tree of the face whose root signs: the warded record's seal binds it. */
  readonly faceTree: string;
  readonly route: WardRoute;
  readonly bytes: Uint8Array;
}

/** What a WARD KEY act takes: the face's ward key tree and its sealed seed as raw bytes, the route typed for this one act, the bytes. */
export interface WardKeyActRequest {
  readonly act: "ward-key-sign";
  readonly group: string;
  readonly tree: Uint8Array;
  readonly sealedSeed: Uint8Array;
  readonly route: WardRoute;
  readonly bytes: Uint8Array;
}

/** What a ward key MINT takes: the face, the device atom its pop vouches for, and the route the fresh ward binds over. */
export interface WardKeyMintRequest {
  readonly act: "ward-key-mint";
  readonly group: string;
  readonly deviceKey: string;
  readonly route: WardRoute;
}

/** What a mint answers: the ward key, its pop over (group, atom, ward key), and the two records to land (they open under no page key). */
export type WardKeyMintAnswer = { readonly key: string; readonly signature: string; readonly tree: Uint8Array; readonly sealedSeed: Uint8Array } | { readonly refused: string };

/** What a ward act answers: the root's public key and one signature, or the refusal's name. */
export type WardActAnswer = { readonly key: string; readonly signature: string } | { readonly refused: string };

/** Run one ward act: a face root's sign, a ward key's sign, or a ward key's mint. `watch` sees each secret buffer the act opens, to
 *  witness that each zeroes (the worker passes none). */
export function runWardAct(req: WardKeyMintRequest, kdf?: KdfPort, watch?: (secret: Uint8Array) => void): Promise<WardKeyMintAnswer>;
export function runWardAct(req: WardActRequest | WardKeyActRequest, kdf?: KdfPort, watch?: (secret: Uint8Array) => void): Promise<WardActAnswer>;
export function runWardAct(req: WardActRequest | WardKeyActRequest | WardKeyMintRequest, kdf?: KdfPort, watch?: (secret: Uint8Array) => void): Promise<WardActAnswer | WardKeyMintAnswer>;
export function runWardAct(req: WardActRequest | WardKeyActRequest | WardKeyMintRequest, kdf: KdfPort = nobleKdf, watch?: (secret: Uint8Array) => void): Promise<WardActAnswer | WardKeyMintAnswer> {
  if ("act" in req) return req.act === "ward-key-mint" ? runWardKeyMint(req, kdf, watch) : runWardKeyAct(req, kdf, watch);
  return runWardRootAct(req, kdf, watch);
}

async function runWardRootAct(req: WardActRequest, kdf: KdfPort, watch?: (secret: Uint8Array) => void): Promise<WardActAnswer> {
  try {
    const credential = wardCredentialOf(req.route);
    const reading = decodeSlotTree(req.tree);
    if (reading.reading !== "readable") return { refused: "ward-tree-unreadable" };
    const opened = await openWardKey(reading.tree, [credential], kdf);
    if (opened.reading !== "opens") return { refused: "ward-no-slot-opens" };
    watch?.(opened.treeKey);
    let seed: Uint8Array | null = null;
    try {
      const root = openWardedRoot(opened.treeKey, req.faceTree, req.sealedRoot);
      seed = signingSeedFromHex(root.signingKey);
      watch?.(seed);
      const key = await ed25519VerifyingKeyFromSeed(seed);
      if (key !== root.verifyingKey) return { refused: "ward-root-unopenable" };
      const signature = await ed25519SignerFromSeed(seed)(req.bytes);
      return { key, signature };
    } finally { opened.treeKey.fill(0); seed?.fill(0); }
  } catch (e) {
    return { refused: e instanceof WardRefused ? e.reading : "ward-act-failed" };
  }
}

/** One WARD KEY act: the face's ward key opens FRESH from the typed route, the seed opens under it, signs once, and both zero-fill. */
async function runWardKeyAct(req: WardKeyActRequest, kdf: KdfPort, watch?: (secret: Uint8Array) => void): Promise<WardActAnswer> {
  try {
    const credential = wardCredentialOf(req.route);
    const reading = decodeSlotTree(req.tree);
    if (reading.reading !== "readable") return { refused: "ward-tree-unreadable" };
    const opened = await openWardKey(reading.tree, [credential], kdf);
    if (opened.reading !== "opens") return { refused: "ward-no-slot-opens" };
    watch?.(opened.treeKey);
    let seed: Uint8Array | null = null;
    try {
      seed = openWardKeySeed(opened.treeKey, req.group, req.sealedSeed);
      watch?.(seed);
      const key = await ed25519VerifyingKeyFromSeed(seed);
      const signature = await ed25519SignerFromSeed(seed)(req.bytes);
      return { key, signature };
    } finally { opened.treeKey.fill(0); seed?.fill(0); }
  } catch (e) {
    return { refused: e instanceof WardRefused ? e.reading : "ward-act-failed" };
  }
}

/** The seed a face's ward key record opens to under its ward; any other reading refuses by name. The plaintext zero-fills here. */
function openWardKeySeed(wardKey: WardKey, group: string, bytes: Uint8Array | null): Uint8Array {
  const opened = openUnderWard(wardKey, wardSignCarrier(group), bytes);
  if (opened.reading === "absent") throw new WardRefused("ward-absent", "no ward key seed stands for this face");
  if (opened.reading !== "opens") throw new WardRefused("ward-key-unopenable", `the ward key seed reads ${opened.reading}`);
  try {
    const record = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(opened.plaintext)) as { signingKey?: unknown };
    if (typeof record.signingKey !== "string" || !/^[0-9a-f]{64}$/.test(record.signingKey)) throw new WardRefused("ward-key-unopenable", "the ward key record holds no seed");
    return signingSeedFromHex(record.signingKey);
  } catch (e) {
    if (e instanceof WardRefused) throw e;
    throw new WardRefused("ward-key-unopenable", "the ward key record does not parse");
  } finally { opened.plaintext.fill(0); }
}

/**
 * MINT one face's ward key inside the act: a fresh ward key binds one slot over the typed route (proved to reopen under it), a fresh
 * seed seals under that ward key (proved to reopen), and the seed signs the admission's pop once. The ward key, the seed and every
 * plaintext zero-fill before this returns; what leaves is the public key, the pop and the two sealed records.
 */
export async function runWardKeyMint(req: WardKeyMintRequest, kdf: KdfPort = nobleKdf, watch?: (secret: Uint8Array) => void): Promise<WardKeyMintAnswer> {
  let ward: WardKey | null = null, seed: Uint8Array | null = null, plaintext: Uint8Array | null = null;
  try {
    const credential = wardCredentialOf(req.route);
    const pin = wardPinOf(credential);
    ward = mintWardKey();
    watch?.(ward);
    const tree = encodeSlotTree(await bindWardSlot(null, ward, { t: 1, pins: [pin] }, kdf));
    const reread = decodeSlotTree(tree);
    if (reread.reading !== "readable") return { refused: "ward-tree-unreadable" };
    const back = await openWardKey(reread.tree, [credential], kdf);
    if (back.reading !== "opens") return { refused: "ward-no-slot-opens" };
    const same = treeKeyEquals(back.treeKey, ward);
    back.treeKey.fill(0);
    if (!same) return { refused: "ward-no-slot-opens" };
    seed = globalThis.crypto.getRandomValues(new Uint8Array(32));
    watch?.(seed);
    plaintext = new TextEncoder().encode(JSON.stringify({ signingKey: [...seed].map((b) => b.toString(16).padStart(2, "0")).join("") }));
    watch?.(plaintext);
    const sealedSeed = sealUnderWard(ward, wardSignCarrier(req.group), plaintext);
    const proof = openWardKeySeed(ward, req.group, sealedSeed);
    const holds = constantTimeBytesEqual(proof, seed);
    proof.fill(0);
    if (!holds) return { refused: "ward-key-unopenable" };
    const key = await ed25519VerifyingKeyFromSeed(seed);
    const signature = await ed25519SignerFromSeed(seed)(wardKeyPopImage(req.group, req.deviceKey, key));
    return { key, signature, tree, sealedSeed };
  } catch (e) {
    return { refused: e instanceof WardRefused ? e.reading : "ward-act-failed" };
  } finally { ward?.fill(0); seed?.fill(0); plaintext?.fill(0); }
}
