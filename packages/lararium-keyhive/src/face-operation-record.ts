/**
 * face-operation-record: a face's issued operation bytes rest sealed on that face's PersonaGroup plane.
 *
 * THE SEAL STANDS APART FROM THE RECORD. Whoever keeps the atom's seed seals and opens (`operationSealOf`); a caller that holds none
 * brings a seal that asks the keeper (`face-hand`). The sealed bytes read the same either way.
 */
import { FACE_OPERATION_RECORD_INFO } from "@lararium/mesh/domains";
import { hex } from "@lararium/mesh/crypto";
import { mutableLarRecord, tiddlerText } from "@lararium/mesh/base-doc";
import { type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { openCheckpoint, sealCheckpoint } from "./checkpoint-seal.js";
import type { FaceGrantRecord } from "./face-grant-image.js";
import type { FaceJoinOutcome } from "./face-join.js";

/** Seals an issued operation under the acting face's atom, and opens one it sealed. */
export interface OperationSeal { seal(operation: unknown): Promise<string>; open(text: string): Promise<unknown> }

/** The seal of whoever holds the seed. */
export const operationSealOf = (seed: Uint8Array): OperationSeal => ({
  seal: (operation) => sealCheckpoint(operation, seed, FACE_OPERATION_RECORD_INFO),
  open: (text) => openCheckpoint(text, seed, FACE_OPERATION_RECORD_INFO),
});

/** One face-join as it rests: issued and not yet published, or complete with the outcome it published. */
export type JoinOperation =
  | { readonly state: "issued"; readonly outcome: Extract<FaceJoinOutcome, { ok: true }>; readonly grantRecord: FaceGrantRecord; readonly grantTitle: string }
  | { readonly state: "complete"; readonly output: Record<string, unknown> };
/** A join operation read at its own shape, or null. The value answers as it came, its key order kept: the published text compares byte for byte. */
export function readJoinOperation(raw: unknown): JoinOperation | null {
  const object = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
  if (!object(raw)) return null;
  const reads = raw["state"] === "complete" ? object(raw["output"])
    : raw["state"] === "issued" && object(raw["outcome"]) && raw["outcome"]["ok"] === true && object(raw["grantRecord"]) && typeof raw["grantTitle"] === "string";
  return reads ? (raw as unknown as JoinOperation) : null;
}

export async function faceOperationTitle(signedInput: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(signedInput)));
  return `lar:///ha.ka.ba/keyhive/face-operation/${hex(digest)}`;
}

export async function readFaceOperation<T>(store: LarTiddlerStore, seal: OperationSeal, signedInput: Uint8Array): Promise<T | null> {
  const record = await store.get(await faceOperationTitle(signedInput));
  const body = record && !record.meta?.deleted ? tiddlerText(record) : null;
  return body ? await seal.open(body) as T : null;
}

export async function writeFaceOperation(store: LarTiddlerStore, seal: OperationSeal, signedInput: Uint8Array, issued: unknown): Promise<void> {
  const title = await faceOperationTitle(signedInput);
  const text = await seal.seal(issued);
  await store.put(mutableLarRecord(title, { text, kind: "face-operation-record" }, "lares-keyhive"),
    { kind: "lares-verb", requestId: `face-operation-${title.slice(-16)}` });
}
