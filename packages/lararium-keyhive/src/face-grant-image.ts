/**
 * face-grant-image: a join grant's own shape, and the exact bytes its founder's signature covers.
 *
 * Whoever writes the record, whoever signs it and whoever verifies it build these bytes here, so one image answers all three.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-grant-image
 */
import { canonicalJsonBytes, utf8Bytes } from "@lararium/mesh/crypto";
import type { DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { FACE_GRANT_DOMAIN } from "@lararium/mesh/domains";

/**
 * The record as it lands on the plane — the grant plus the seal's two halves (edge + signature). It carries no
 * wall-clock stamp: the plane's causal history orders it, and a re-join overwrites it at its own title.
 */
export interface FaceGrantRecord {
  readonly kind: "face-join-grant";
  /** The PersonaGroup (a Keyhive group's id) this seat lands in. */
  readonly groupId: string;
  /** The joinee's agent id (its card-derived identifier — ends in its vessel verifying key). */
  readonly joineeAgentIdHex: string;
  /** base64 of the founder's ContactCard. */
  readonly founderCard: string;
  readonly capEvents: readonly string[];
  readonly reKeyed: boolean;
  /** The grant's order at its title: one more than the serial standing there when the issue was made. A fresh issue
   *  supersedes the standing grant; a replay of an older issue never rolls a later one back. */
  readonly serial: number;
  /** The founder's OWN device-delegation edge — root-signed; the joinee verifies it under the root it pinned. */
  readonly founderEdge: DeviceDelegationTiddler;
  /** Hex Ed25519 signature under `founderEdge.deviceVerifyingKey` over `faceGrantImage(record)`. */
  readonly sig: string;
}

export type UnsignedFaceGrantRecord = Omit<FaceGrantRecord, "sig">;

/** The bytes the signature covers: the domain, then the canonical JSON of the record without its `sig`. */
export function faceGrantImage(rec: UnsignedFaceGrantRecord): Uint8Array {
  const { sig: _drop, ...body } = rec as FaceGrantRecord;
  void _drop;
  const domain = utf8Bytes(FACE_GRANT_DOMAIN);
  const json = canonicalJsonBytes(body);
  const out = new Uint8Array(domain.length + 1 + json.length);
  out.set(domain, 0); out[domain.length] = 0; out.set(json, domain.length + 1);
  return out;
}

const FIELDS: ReadonlySet<string> = new Set<keyof UnsignedFaceGrantRecord>(["kind", "groupId", "joineeAgentIdHex", "founderCard", "capEvents", "reKeyed", "serial", "founderEdge"]);
/** A grant not yet signed, read at its own closed shape; null where a field misses, differs in kind or stands beside the shape. */
export function readUnsignedFaceGrant(raw: unknown): UnsignedFaceGrantRecord | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Partial<Record<keyof UnsignedFaceGrantRecord, unknown>>;
  const edge = r.founderEdge as { readonly deviceVerifyingKey?: unknown } | null | undefined;
  const reads = r.kind === "face-join-grant" && typeof r.groupId === "string" && typeof r.joineeAgentIdHex === "string" && typeof r.founderCard === "string"
    && Array.isArray(r.capEvents) && r.capEvents.every((event) => typeof event === "string") && typeof r.reKeyed === "boolean"
    && Number.isSafeInteger(r.serial) && (r.serial as number) >= 1 && typeof edge?.deviceVerifyingKey === "string"
    && Object.keys(r).every((field) => FIELDS.has(field));
  return reads ? (raw as UnsignedFaceGrantRecord) : null;
}
