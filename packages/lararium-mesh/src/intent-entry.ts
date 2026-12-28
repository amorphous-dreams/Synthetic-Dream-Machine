/** Signed, content-addressed entries on one face's intent plane. */
import type { LarDoc } from "./base-doc.js";
import { tiddlerText } from "./base-doc.js";
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";
import { INTENT_DELEGATION_DOMAIN, INTENT_ENTRY_DOMAIN } from "./domains.js";
import { validDelegateBody, validDelegationRevokeBody } from "./intent-delegation.js";
import { verifyEd25519 } from "./ed25519-door.js";
import { storedLarRecord } from "./stored-record.js";
import { hasOwnEntry } from "./stored-value.js";
import { identitySlug } from "./lar-uris.js";
import { personaBagIdFor, personaSiblingBagIds } from "./persona-scope.js";
import { landOn, type Landing } from "./land-on.js";
import type { ActSigner } from "./named-act.js";

export type IntentEntryKind = "intent" | "outcome" | "asks" | "answer" | "claim" | "release" | "takeover" | "supersede" | "cancel" | "delegate" | "delegate-revoke";
export type IntentAudience = { readonly mode: "pinned"; readonly atom: string } | { readonly mode: "prefer"; readonly atoms: readonly string[] } | { readonly mode: "class"; readonly capability: string } | { readonly mode: "every" } | { readonly mode: "asks" };
export interface IntentBound { readonly void?: string; readonly through?: string }
export interface IntentEntryBody {
  readonly kind: typeof INTENT_ENTRY_DOMAIN | typeof INTENT_DELEGATION_DOMAIN;
  readonly group: string;
  readonly entry: IntentEntryKind;
  readonly refs: readonly string[];
  readonly epoch?: number;
  readonly [field: string]: unknown;
}
export interface SignedIntentEntry { readonly body: IntentEntryBody; readonly signer: string; readonly sig: string }
export type IntentEntryRefusal = "shape" | "domain" | "group" | "signature" | "unauthorized" | "unknown-entry";
type Signer = { readonly key: string; readonly sign: ActSigner };
const object = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const string = (x: unknown): x is string => typeof x === "string";
const atom = (x: unknown): x is string => string(x) && /^[0-9a-f]+$/.test(x) && x.length === 64;
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(string);
const audience = (x: unknown): x is IntentAudience => object(x) && (
  (x.mode === "pinned" && atom(x.atom)) || (x.mode === "prefer" && Array.isArray(x.atoms) && x.atoms.length > 0 && x.atoms.every(atom)) ||
  (x.mode === "class" && string(x.capability) && x.capability.length > 0) || x.mode === "every" || x.mode === "asks"
);
const bound = (x: unknown): x is IntentBound => object(x) && (x.void === undefined || string(x.void)) && (x.through === undefined || string(x.through));
const json = (x: unknown): boolean => { try { canonicalJsonBytes(x); return true; } catch { return false; } };

/** The invocation identity excludes audience, bounds, and entry references. */
export function intentId(parts: { readonly issuer: string; readonly verb: string; readonly args: unknown; readonly nonce: string }): string {
  return sha256HexBytesSync(canonicalJsonBytes({ domain: INTENT_ENTRY_DOMAIN, issuer: parts.issuer, verb: parts.verb, args: parts.args, nonce: parts.nonce }));
}
/** The CID names the signed entry: the body and its signer, so two devices that sign one body stay two entries. */
export function intentEntryCid(entry: { readonly body: IntentEntryBody; readonly signer: string }): string { return sha256HexBytesSync(canonicalJsonBytes({ body: entry.body, signer: entry.signer.toLowerCase() })); }

/** The domain an entry's body names: a delegation stands under its own. */
const domainOf = (entry: unknown): string => (entry === "delegate" ? INTENT_DELEGATION_DOMAIN : INTENT_ENTRY_DOMAIN);
/** The bytes an entry's signature covers, or null where the body holds no entry's shape. */
export function intentEntryImage(body: unknown): Uint8Array | null {
  return object(body) && body.kind === domainOf(body.entry) && validBody(body) ? canonicalJsonBytes(body) : null;
}
/** The caller supplies the face and all entry fields; refs receive canonical set ordering. */
export async function signIntentEntry(parts: Omit<IntentEntryBody, "kind">, signer: Signer): Promise<SignedIntentEntry> {
  const body = { ...parts, kind: domainOf(parts.entry), refs: [...new Set(parts.refs as readonly string[])].sort() } as unknown as IntentEntryBody;
  const image = intentEntryImage(body);
  if (image === null) throw new Error("intent-entry: shape");
  return { body, signer: signer.key.toLowerCase(), sig: await signer.sign(image, { act: "intent-entry", record: body }) };
}

function validBody(b: Record<string, unknown>): boolean {
  if (!string(b.group) || !strings(b.refs) || b.refs.some((r, i, a) => i > 0 && a[i - 1]! >= r) || "seq" in b || "prior" in b) return false;
  if (b.epoch !== undefined && (!Number.isSafeInteger(b.epoch) || (b.epoch as number) < 0)) return false;
  switch (b.entry) {
    case "intent": return atom(b.issuer) && string(b.verb) && b.verb.length > 0 && string(b.nonce) && audience(b.audience) && (b.bound === undefined || bound(b.bound)) && json(b.args) &&
      (b.delegation === undefined || (atom(b.delegation) && b.refs.includes(b.delegation)));
    case "delegate": return validDelegateBody(b);
    case "delegate-revoke": return validDelegationRevokeBody(b);
    case "outcome": return string(b.cause) && json(b.result) && (b.slot === undefined || string(b.slot));
    case "asks": return string(b.intent) && ["approval", "executor", "capability"].includes(String(b.needs)) && (b.detail === undefined || json(b.detail));
    case "answer": return string(b.ask) && (b.executor === undefined || atom(b.executor)) && (b.verdict === "approve" || b.verdict === "deny")
      && (b.frontier === undefined || string(b.frontier)) && (b.wardSig === undefined || string(b.wardSig));
    case "claim": case "cancel": return string(b.intent);
    case "takeover": return string(b.claim);
    case "release": return string(b.intent) && (b.claim === undefined || string(b.claim));
    case "supersede": return string(b.intent) && (b.by === undefined || string(b.by));
    default: return false;
  }
}

export function readIntentEntry(raw: unknown, opts: { readonly group: string; readonly authorize: (signer: string, body: IntentEntryBody) => boolean }):
  { readonly ok: true; readonly entry: SignedIntentEntry; readonly cid: string } | { readonly ok: false; readonly refusal: IntentEntryRefusal } {
  if (!object(raw) || !object(raw.body) || !string(raw.signer) || !string(raw.sig)) return { ok: false, refusal: "shape" };
  const body = raw.body;
  if (!string(body.kind) || !string(body.group)) return { ok: false, refusal: "shape" };
  if (body.kind !== INTENT_ENTRY_DOMAIN && body.kind !== INTENT_DELEGATION_DOMAIN) return { ok: false, refusal: "domain" };
  if (body.group !== opts.group) return { ok: false, refusal: "group" };
  if (!string(body.entry)) return { ok: false, refusal: "shape" };
  if (!["intent", "outcome", "asks", "answer", "claim", "release", "takeover", "supersede", "cancel", "delegate", "delegate-revoke"].includes(body.entry)) return { ok: false, refusal: "unknown-entry" };
  if (body.kind !== domainOf(body.entry)) return { ok: false, refusal: "domain" };
  if (!validBody(body)) return { ok: false, refusal: "shape" };
  const entry: SignedIntentEntry = { body: body as unknown as IntentEntryBody, signer: raw.signer.toLowerCase(), sig: raw.sig };
  try { if (!verifyEd25519(entry.sig, canonicalJsonBytes(body), entry.signer)) return { ok: false, refusal: "signature" }; }
  catch { return { ok: false, refusal: "signature" }; }
  if (!opts.authorize(entry.signer, entry.body)) return { ok: false, refusal: "unauthorized" };
  return { ok: true, entry, cid: intentEntryCid(entry) };
}

export const INTENT_ENTRY_PREFIX = "lar:///ha.ka.ba/dreamnet/intent-entry/";
export function intentEntryKey(group: string, cid: string): string { return `${INTENT_ENTRY_PREFIX}${encodeURIComponent(group)}/${cid}`; }
/** A write that lands on another face's intent plane: an entry of face A never files into the plane face B names itself for. */
export class IntentPlaneMisfiled extends Error {
  override readonly name = "IntentPlaneMisfiled";
}
const INTENTS_SLUG = /^intents-[0-9a-f]+$/;
/** The intents bag a plane names itself for (its seed's self-pointer), or null where it names none. */
export function intentPlaneSelf(doc: LarDoc | undefined | null): string | null {
  for (const key of Object.keys(doc?.tiddlers ?? {})) if (INTENTS_SLUG.test(identitySlug(key) ?? "")) return key;
  return null;
}
/**
 * EVERY INTENT WRITE NAMES ITS FACE: the entry's own group derives the intents bag it files under, and a plane that names
 * itself for another face refuses the write (`IntentPlaneMisfiled`), so a sibling's outcome never lands on the worn face's
 * plane, nor the reverse. A plane naming no self (a fixture) takes the write under the entry's own group.
 */
export function writeIntentEntry(draft: LarDoc, entry: SignedIntentEntry): void {
  const self = intentPlaneSelf(draft), own = personaSiblingBagIds(personaBagIdFor(entry.body.group))?.intents ?? null;
  if (self !== null && self !== own) throw new IntentPlaneMisfiled(`intent-plane-misfiled: an entry of ${entry.body.group.slice(0, 12)}… names ${own ?? "no plane"}, and this plane names itself ${self}`);
  const cid = intentEntryCid(entry), key = intentEntryKey(entry.body.group, cid);
  draft.tiddlers[key] = storedLarRecord(key, { text: JSON.stringify(entry) }, cid);
}
/** THE INTENT PLANE'S DOOR: land each entry, in order, as one change (all or none); a refusal inside it rejects the promise and lands nothing. */
export async function landIntent(plane: Landing<LarDoc>, ...entries: readonly SignedIntentEntry[]): Promise<void> {
  await landOn(plane, (draft) => { for (const entry of entries) writeIntentEntry(draft, entry); });
}
/** Whether the plane's own copy holds this entry. */
export function intentStands(plane: { doc(): LarDoc | undefined }, entry: SignedIntentEntry): boolean {
  return hasOwnEntry(plane.doc()?.tiddlers, intentEntryKey(entry.body.group, intentEntryCid(entry)));
}
/** Take back an entry this call landed and no store took: it leaves the plane's own copy, so nothing carries it on. */
export async function withdrawUnrested(plane: Landing<LarDoc>, entry: SignedIntentEntry): Promise<void> {
  const key = intentEntryKey(entry.body.group, intentEntryCid(entry));
  await landOn(plane, (draft) => { delete draft.tiddlers[key]; });
}
export function intentEntryRecordsOfGroup(doc: LarDoc | undefined | null, group: string): unknown[] {
  const prefix = `${INTENT_ENTRY_PREFIX}${encodeURIComponent(group)}/`, out: unknown[] = [];
  for (const [title, record] of Object.entries(doc?.tiddlers ?? {})) {
    if (!title.startsWith(prefix)) continue;
    const text = tiddlerText(record);
    if (text !== null) try { out.push(JSON.parse(text)); } catch { /* torn carriage */ }
  }
  return out;
}
