/**
 * sibling-fleet — one PersonaGroup's devices as the sibling tests stand them: a founded KEL, each device
 * enrolled (its edge and its sealed PersonaGroup secret), a rotation that re-enrols the devices it keeps in the
 * same attested act, an in-memory herm's successor drop (a test can turn it hostile), and the CARRY instrument
 * that reads every carried string DECODED — Automerge payloads included.
 */
import * as ed from "@noble/ed25519";
import * as A from "@automerge/automerge";
import { cbor } from "@automerge/automerge-repo";
import { base64UrlDecode, hex, hexToBytes } from "../../src/crypto.js";
import { mintVeto, type PersonaKelEvent } from "../../src/persona-kel.js";
import { provisionThresholdRecoveryAtFounding, attestAndRotate } from "../../src/recovery-keel-core.js";
import { recoveryContactRegistrationCard } from "../../src/recovery-registration.js";
import {
  enrolDevice, rollEnrolments, type PersonaGroupEnrolment,
} from "../../src/persona-group-secret.js";
import { countersignDeviceDelegation } from "../../src/device-delegation.js";
import {
  localPersonaKelDropHerm, type PersonaKelDropHerm, type PersonaKelDropStore,
} from "../../src/persona-kel-drop.js";

import type { DeviceDelegationTiddler } from "../../src/device-delegation.js";

export const SEEDS = {
  opA: new Uint8Array(32).fill(11), opB: new Uint8Array(32).fill(22), opC: new Uint8Array(32).fill(77), stranger: new Uint8Array(32).fill(9),
  deviceX: new Uint8Array(32).fill(33), deviceY: new Uint8Array(32).fill(44), deviceZ: new Uint8Array(32).fill(55),
  deviceW: new Uint8Array(32).fill(66),
  g1: new Uint8Array(32).fill(1), g2: new Uint8Array(32).fill(2), g3: new Uint8Array(32).fill(3),
};
export const pubOf    = (s: Uint8Array): Promise<string> => ed.getPublicKeyAsync(s).then(hex);
export const didOf    = async (s: Uint8Array): Promise<string> => `0x${await pubOf(s)}`;
export const signerOf = (s: Uint8Array) => async (bytes: Uint8Array): Promise<string> => hex(await ed.signAsync(bytes, s));

/** The founded PersonaGroup: an inception under opA with a 2-of-3 recovery contact set armed. */
export async function founded(): Promise<{ inception: PersonaKelEvent; recoveryContactKeys: string[]; recoveryThreshold: number }> {
  const recoveryContactKeys = await Promise.all([pubOf(SEEDS.g1), pubOf(SEEDS.g2), pubOf(SEEDS.g3)]);
  const slots = ["mine", "contact-a", "contact-b"] as const;
  const recoveryContacts = recoveryContactKeys.map((k, i) => recoveryContactRegistrationCard(slots[i]!, k, null));
  const prov = provisionThresholdRecoveryAtFounding({ foundingOpKeyDid: await didOf(SEEDS.opA), recoveryContacts, recoveryThreshold: 2 });
  return { inception: prov.inception, recoveryContactKeys, recoveryThreshold: prov.recoveryThreshold };
}

/** A root enrols a device: the edge and the sealed secret, under the KEL prefix. */
export async function enrol(root: Uint8Array, device: Uint8Array, prefix: string, boundEpoch = 0): Promise<PersonaGroupEnrolment & { readonly edge: DeviceDelegationTiddler }> {
  const issued = await enrolDevice({ opSeed: root, prefix, deviceVerifyingKey: await pubOf(device), hearthTrueName: "", boundEpoch });
  return { ...issued, edge: await countersignDeviceDelegation(issued.edge, signerOf(device)) };
}

/** The KEL rotated to opB, re-enrolling exactly `keep` — a device left out is revoked by this rotation. */
export async function rotatedKeeping(keep: readonly Uint8Array[]): Promise<PersonaKelEvent[]> {
  const { inception, recoveryContactKeys, recoveryThreshold } = await founded();
  const recoveryContactSigners = await Promise.all([SEEDS.g1, SEEDS.g2].map(async (s) => ({ signer: await pubOf(s), sign: signerOf(s) })));
  const devices = await Promise.all(keep.map(async (d) => ({ deviceVerifyingKey: await pubOf(d), hearthTrueName: "", boundEpoch: 0 })));
  const enrolments = await rollEnrolments({ prefix: inception.prefix, opSeed: SEEDS.opB, devices });
  const rot = await attestAndRotate({ head: inception, freshOpKeyDid: await didOf(SEEDS.opB), recoveryContactKeys, recoveryThreshold, recoveryContactSigners, enrolments });
  if (!rot.ok) throw new Error(rot.reason);
  return [inception, rot.event];
}

/** The KEL rotated twice — opB re-enrolling `first`, then opC re-enrolling `second`. */
export async function rotatedTwice(first: readonly Uint8Array[], second: readonly Uint8Array[]): Promise<PersonaKelEvent[]> {
  const { recoveryContactKeys, recoveryThreshold } = await founded();
  const once = await rotatedKeeping(first);
  const recoveryContactSigners = await Promise.all([SEEDS.g1, SEEDS.g2].map(async (s) => ({ signer: await pubOf(s), sign: signerOf(s) })));
  const devices = await Promise.all(second.map(async (d) => ({ deviceVerifyingKey: await pubOf(d), hearthTrueName: "", boundEpoch: 0 })));
  const enrolments = await rollEnrolments({ prefix: once[0]!.prefix, opSeed: SEEDS.opC, devices });
  const rot = await attestAndRotate({ head: once[1]!, freshOpKeyDid: await didOf(SEEDS.opC), recoveryContactKeys, recoveryThreshold, recoveryContactSigners, enrolments });
  if (!rot.ok) throw new Error(rot.reason);
  return [...once, rot.event];
}

/** A PROVISIONAL rotation to opB re-enrolling `keep`, and the standing op-key's veto of it. The provisional
 *  confers nothing until accepted; the veto, folded, kills it. */
export async function provisionalKeeping(keep: readonly Uint8Array[]): Promise<{ inception: PersonaKelEvent; provisional: PersonaKelEvent; veto: PersonaKelEvent }> {
  const { inception, recoveryContactKeys, recoveryThreshold } = await founded();
  const recoveryContactSigners = await Promise.all([SEEDS.g1, SEEDS.g2].map(async (s) => ({ signer: await pubOf(s), sign: signerOf(s) })));
  const devices = await Promise.all(keep.map(async (d) => ({ deviceVerifyingKey: await pubOf(d), hearthTrueName: "", boundEpoch: 0 })));
  const enrolments = await rollEnrolments({ prefix: inception.prefix, opSeed: SEEDS.opB, devices });
  const rot = await attestAndRotate({ head: inception, freshOpKeyDid: await didOf(SEEDS.opB), recoveryContactKeys, recoveryThreshold, recoveryContactSigners, enrolments, provisional: true });
  if (!rot.ok) throw new Error(rot.reason);
  const veto = await mintVeto({ contested: rot.event, standing: inception, sign: signerOf(SEEDS.opA) });
  return { inception, provisional: rot.event, veto };
}

/** The gate keys the two in-memory herms' drops derive their names under. */
export const DROP_GATES = ["a1".repeat(32), "b2".repeat(32)] as const;

/** A drop herm a test can turn hostile: `serve` rewrites what a pull reads, `accept` decides what a deposit keeps. */
export function memoryDropHerm(store: PersonaKelDropStore, timeline: string[], opts: {
  serve?: (values: readonly unknown[]) => readonly unknown[];
  accept?: boolean;
} = {}): PersonaKelDropHerm {
  const local = localPersonaKelDropHerm(store);
  return {
    gatePubKey: store.gatePubKey,
    pull: async (name) => (opts.serve ?? ((v) => v))(await local.pull(name)),
    deposit: async (name, deposit) => {
      if (opts.accept === false) return;
      timeline.push(`deposit ${deposit.event.eventCid}`);
      await local.deposit(name, deposit);
    },
  };
}

export async function until(cond: () => boolean, label: string, ms = 3000): Promise<void> {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > ms) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
// ── THE CARRY INSTRUMENT: every frame read DECODED ─────────────────────────────────────────────────────────────
//
// A carried string is read in every view it can hold: its UTF-8, its base64url and hex decodings, JSON or CBOR
// inside any of those, and — for any byte run — the Automerge payload it might be: a sync message's changes, a
// change, or a whole document, each DECODED, because Automerge deflates any column of 256 bytes or more and a
// leaked document line past that size reads as nothing in its raw bytes.

const B64URL_RE = /^[A-Za-z0-9_-]+$/;
const HEX_RE = /^(?:[0-9a-fA-F]{2})+$/;

/** Does the run read as one CBOR item whose every declared length fits in the bytes that remain? Reads the heads
 *  alone and builds nothing, so a random nonce that opens with a head claiming a hundred million elements reads
 *  `false` at once, where a decoder that believes the head walks the claim for seconds and starves the event loop.
 *  Past 64 levels the reading stops and hands the run on: depth costs a decoder bytes, never a claim. */
const CBOR_DEEP = Symbol("cbor-deep");
function cborFits(bytes: Uint8Array): boolean {
  let at = 0;
  const item = (depth: number): boolean => {
    if (depth > 64) throw CBOR_DEEP;
    if (at >= bytes.length) return false;
    const head = bytes[at++]!;
    const major = head >> 5;
    const info = head & 31;
    if (info === 31) {
      if (major < 2 || major > 5) return false;
      while (at < bytes.length && bytes[at] !== 0xff) {
        if (!item(depth + 1)) return false;
        if (major === 5 && !item(depth + 1)) return false;
      }
      if (at >= bytes.length) return false;
      at++;
      return true;
    }
    let n = info;
    if (info >= 28) return false;
    if (info >= 24) {
      const width = 1 << (info - 24);
      if (at + width > bytes.length) return false;
      n = 0;
      for (let i = 0; i < width; i++) n = n * 256 + bytes[at++]!;
    }
    const left = bytes.length - at;
    switch (major) {
      case 2: case 3: if (n > left) return false; at += n; return true;
      case 4: if (n > left) return false; for (let i = 0; i < n; i++) if (!item(depth + 1)) return false; return true;
      case 5: if (2 * n > left) return false; for (let i = 0; i < 2 * n; i++) if (!item(depth + 1)) return false; return true;
      case 6: return item(depth + 1);
      default: return true;
    }
  };
  try { return item(0) && at === bytes.length; } catch (deep) { if (deep === CBOR_DEEP) return true; throw deep; }
}

/** Every structured reading of a byte run: JSON, CBOR, and the Automerge sync message, change or document it holds. */
function structuresOf(bytes: Uint8Array): unknown[] {
  const out: unknown[] = [];
  try { out.push(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))); } catch { /* not JSON */ }
  if (cborFits(bytes)) try { out.push(cbor.decode(bytes)); } catch { /* not CBOR */ }
  try { out.push(A.decodeSyncMessage(bytes).changes); } catch { /* not a sync message — each change it carries reads below */ }
  try { out.push(A.decodeChange(bytes)); } catch { /* not a change */ }
  try { out.push(A.toJS(A.load(bytes))); } catch { /* not a document */ }
  return out;
}

/** Every byte view a carried string can hold: its own UTF-8, its base64url decoding, its hex decoding — and,
 *  where a view reads as a structure, every view of every value inside it. */
function viewsOf(text: string, depth: number, out: Uint8Array[]): void {
  out.push(new TextEncoder().encode(text));
  const decoded: Uint8Array[] = [];
  if (HEX_RE.test(text)) decoded.push(hexToBytes(text.toLowerCase()));
  if (B64URL_RE.test(text) && text.length >= 4) { try { decoded.push(base64UrlDecode(text)); } catch { /* not base64url */ } }
  for (const bytes of decoded) bytesViews(bytes, depth, out);
}

function bytesViews(bytes: Uint8Array, depth: number, out: Uint8Array[]): void {
  out.push(bytes);
  if (depth <= 0) return;
  for (const inner of structuresOf(bytes)) walk(inner, depth - 1, out);
}

function walk(value: unknown, depth: number, out: Uint8Array[]): void {
  if (typeof value === "string") { viewsOf(value, depth, out); return; }
  if (value instanceof Uint8Array) { bytesViews(value, depth, out); return; }
  if (Array.isArray(value)) { for (const v of value) walk(v, depth, out); return; }
  if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) { viewsOf(k, 0, out); walk(v, depth, out); }
}

function contains(hay: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

/** Does any carried frame, DECODED — base64url, hex, nested JSON — hold `needle`'s bytes anywhere? */
export function carriedReads(carried: readonly string[], needle: string): boolean {
  const bytes = new TextEncoder().encode(needle);
  for (const text of carried) {
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { parsed = text; }
    const views: Uint8Array[] = [];
    walk(parsed, 5, views);
    if (views.some((v) => contains(v, bytes))) return true;
  }
  return false;
}
