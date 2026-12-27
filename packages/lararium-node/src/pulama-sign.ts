/**
 * pulama-sign — THE CLOSED SET OF RECORDS THE PŪLAMA'S HAND DOOR SIGNS UNDER A FACE ROOT (`sign`).
 *
 * Under a pūlama the vessel holds no face root, so every ward act that signs as the face refused `needs-the-human` with no door
 * to ask at. The hand door's `sign` act carries them in ONE pattern (terms -> sign -> land), so a new ward act registers a record
 * kind here rather than a new act. CUSTODY:
 *   - the root never signs bytes a frame names: each kind reads its record against its own CLOSED shape (the same checks the
 *     record's reader runs, short of the signature) and signs that kind's own preimage, whose bytes carry its domain tag;
 *   - each kind names the face root's key it expects (and, where the record names it, the face's group), checked BEFORE the route;
 *   - the root opens fresh under the operator's route for that one signature and zeroes (`wardRootSigner`).
 * A kind outside this table refuses `sign-kind-unknown`.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { PLUGIN_OFFERING_DOMAIN } from "@lararium/mesh/domains";
import { pluginOfferingCid, signPluginOffering, verifyPluginOffering, type PluginOffering } from "@lararium/mesh/plugin-offering";
import { offeringTermsOf, type PulamaOfferingTerms } from "./pulama-offering.js";

/** What a kind's check reads beside the record: the face root's public key and the face's group (null where none reads). */
export interface PulamaSignContext { readonly key: string; readonly group: string | null }
export type PulamaRootSigner = { readonly key: string; sign(bytes: Uint8Array): Promise<string> };

/** One record kind the hand signs: its domain tag, its closed shape check, its signing and its reader's verdict. */
export interface PulamaSignKind<T> {
  readonly domain: string;
  /** The record's closed shape against the face, or the refusal's detail. Runs BEFORE the route reads. */
  termsOf(raw: unknown, face: PulamaSignContext): Promise<{ readonly terms: T } | { readonly detail: string; readonly mismatch?: true }>;
  /** The words the route's prompt names, so the person reads what the root will sign. */
  describe(terms: T): string;
  /** Sign the record's own preimage under the root (one signature). */
  sign(terms: T, root: PulamaRootSigner): Promise<{ readonly record: unknown; readonly cid: string }>;
  /** The record's reader, over the signed record: a record the reader would refuse never leaves the door. */
  verify(record: unknown, face: PulamaSignContext): Promise<string | null>;
}

/** A string as a terminal may print it: C0/C1 controls, the soft hyphen, and bidi or zero-width marks (the Arabic letter mark among them) each show as `?`, and a long one clips. */
export function printable(s: string, max = 120): string {
  const clean = s.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2069\ufeff]/gu, "?");
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

const pluginOffering: PulamaSignKind<PulamaOfferingTerms> = {
  domain: PLUGIN_OFFERING_DOMAIN,
  async termsOf(raw, face) {
    const read = await offeringTermsOf(raw);
    if ("reading" in read) return { detail: read.detail };
    if (read.terms.offeror !== face.key) return { detail: `the offering names offeror ${read.terms.offeror}, and the face root reads ${face.key}`, mismatch: true };
    return { terms: read.terms };
  },
  describe: (t) => `the plugin offering ${t.pluginsCid} (${t.blobs.length} blob(s))`,
  async sign(terms, root) {
    const record = await signPluginOffering(terms, (bytes) => root.sign(bytes));
    return { record, cid: pluginOfferingCid(record) };
  },
  async verify(record) {
    const verdict = await verifyPluginOffering(record as PluginOffering);
    return verdict.ok ? null : `${verdict.code}: ${verdict.reason}`;
  },
};

/** THE CLOSED SET. A ward act that signs as the face under a pūlama registers its record kind here, never a new hand act. */
export const PULAMA_SIGN_KINDS: Readonly<Record<string, PulamaSignKind<unknown>>> = Object.freeze({
  "plugin-offering": pluginOffering as PulamaSignKind<unknown>,
});

export function pulamaSignKind(kind: unknown): PulamaSignKind<unknown> | null {
  return typeof kind === "string" && Object.hasOwn(PULAMA_SIGN_KINDS, kind) ? PULAMA_SIGN_KINDS[kind]! : null;
}
