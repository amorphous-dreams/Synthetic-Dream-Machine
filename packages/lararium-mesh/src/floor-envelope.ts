/**
 * floor-envelope — ONE HASH, ONE BYTES (floor-design §16): a canon record's envelope spells its plain form canonically (every
 * map's keys sorted at every depth, no whitespace), and its CID names those bytes. The bag cut, the record index the floor
 * manifest names and the resolver's verify all read through this one module, so a carrier's "body CID" reads as its envelope CID
 * whatever road brought the bytes.
 */

import { sha256HexBytesSync } from "./crypto.js";
import { storedRecord } from "./stored-record.js";
import { plainRecord, isPrototypeKey, type StoredLarRecord } from "./stored-value.js";
import { BOOT_FIELD_FORMS, fieldString, readFields } from "./field-form.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const HEX64 = /^[0-9a-f]{64}$/;

/** A refusal naming where a record or its bytes fall outside the envelope's plain encoding, or an envelope no shore holds yet (pending). */
export class FloorEnvelopeRefusal extends Error {
  readonly code: "floor-envelope-malformed" | "floor-envelope-cid-mismatch" | "floor-envelope-pending";
  constructor(code: FloorEnvelopeRefusal["code"], reason: string) {
    super(reason);
    this.name = "FloorEnvelopeRefusal";
    this.code = code;
  }
}

/**
 * THE ONE SERIALIZER: JSON with every map's keys sorted (UTF-16 order) at every depth, arrays in their order, no whitespace.
 * It reads plain values alone (strings, finite numbers, booleans, null, arrays, maps); `floorPlainForm` hands it nothing else.
 */
export function canonText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonText).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const map = value as Record<string, unknown>;
    return `{${Object.keys(map).sort().map((key) => `${JSON.stringify(key)}:${canonText(map[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** A value from a record's VM form as plain data, or a refusal naming where it holds something no plain encoding spells. */
function plainData(where: string, value: unknown): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map((item, i) => plainData(`${where}[${i}]`, item));
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      if (isPrototypeKey(key)) throw new FloorEnvelopeRefusal("floor-envelope-malformed", `${where} carries a ${key} key`);
      if (inner !== undefined) out[key] = plainData(`${where}.${key}`, inner);
    }
    return out;
  }
  throw new FloorEnvelopeRefusal("floor-envelope-malformed", `${where} holds a value no plain encoding spells`);
}

/**
 * A record's plain form: its VM form (the record as the read door hands it, the write door's field forms applied, no engine
 * document built) with each instant spelled as TW5 spells it on disk (`fieldString`), every other value as it stands.
 */
export function floorPlainForm(record: LarTiddlerRecord): Record<string, unknown> {
  const vm = plainRecord(storedRecord(record) as unknown as StoredLarRecord);
  const tiddler: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(vm.tiddler as Record<string, unknown>)) {
    if (value === undefined) continue;
    tiddler[key] = value instanceof Date && BOOT_FIELD_FORMS[key] === "instant"
      ? fieldString(key, value)
      : plainData(`${record.tiddler.title}.${key}`, value);
  }
  return vm.meta !== undefined ? { tiddler, meta: plainData(`${record.tiddler.title}.meta`, vm.meta) } : { tiddler };
}

/** The envelope's text: the canonical spelling of the record's plain form, the bytes the CAS holds under its CID. */
export function floorEnvelopeText(record: LarTiddlerRecord): string {
  return canonText(floorPlainForm(record));
}

/** The envelope's bytes: what the CAS holds for one canon record and what its CID names. */
export function floorEnvelopeBytes(record: LarTiddlerRecord): Uint8Array {
  return encoder.encode(floorEnvelopeText(record));
}

/**
 * THE CID OF ONE RECORD: sha256 hex over its envelope bytes. One record names one CID whatever order its fields arrive in and
 * whichever engine wrote it; the record index carries one per title, ready for a want/held set difference.
 */
export function floorEnvelopeCid(record: LarTiddlerRecord): string {
  return sha256HexBytesSync(floorEnvelopeBytes(record));
}

/**
 * OPEN AN ENVELOPE FROM THE CAS: the bytes verify against the CID they arrived under, spell their own canonical form, and hold
 * `tiddler` (and `meta`) alone; the record answers in the VM form (an instant's TW5 string reads as a Date). Throws a
 * `FloorEnvelopeRefusal` naming the first fault.
 */
export function openFloorEnvelope(bytes: Uint8Array, cid: string): LarTiddlerRecord {
  if (!HEX64.test(cid) || sha256HexBytesSync(bytes) !== cid) {
    throw new FloorEnvelopeRefusal("floor-envelope-cid-mismatch", `Envelope bytes differ from their CID ${cid}`);
  }
  let text: string;
  let value: unknown;
  try {
    text = decoder.decode(bytes);
    value = JSON.parse(text);
  } catch (error) {
    throw new FloorEnvelopeRefusal("floor-envelope-malformed", `Envelope bytes spell no JSON: ${String(error)}`);
  }
  if (!isPlainObject(value) || !isPlainObject(value.tiddler) || Object.keys(value).some((k) => k !== "tiddler" && k !== "meta")) {
    throw new FloorEnvelopeRefusal("floor-envelope-malformed", "An envelope holds its tiddler (and meta) alone");
  }
  if (typeof value.tiddler.title !== "string" || value.tiddler.title.length === 0) {
    throw new FloorEnvelopeRefusal("floor-envelope-malformed", "An envelope's tiddler names no title");
  }
  if (value.meta !== undefined && !isPlainObject(value.meta)) {
    throw new FloorEnvelopeRefusal("floor-envelope-malformed", "An envelope's meta holds no map");
  }
  // plainData refuses a prototype key anywhere before the canonical check reads it.
  plainData("envelope", value);
  if (canonText(value) !== text) throw new FloorEnvelopeRefusal("floor-envelope-malformed", "Envelope bytes differ from canonical encoding");
  const tiddler = Object.freeze(readFields({ ...value.tiddler }) as LarTiddlerRecord["tiddler"]);
  return Object.freeze(value.meta !== undefined
    ? { tiddler, meta: Object.freeze(value.meta as NonNullable<LarTiddlerRecord["meta"]>) }
    : { tiddler });
}
