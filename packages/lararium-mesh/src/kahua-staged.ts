/**
 * kahua-staged — the tiddler a kahua lift names: one record of the face's LOCAL canon `bags/daemon-<F>`, read by title and
 * bound by its content digest, so a signed lift carries exactly what the local canon held and nothing a hand typed in.
 *
 * Memory climbs in two crossings (kahua-memory-stage#/the-recipe): working -> `daemon-<F>` (the AI or the hand stages
 * through the wiki's own put, local and unsigned), then `daemon-<F>` -> `kahua-<F>` (the human lifts, signed). The lift names the
 * staged tiddler by title and `kahuaMemeDigest`; the door reads the tiddler back, refuses `kahua-lift-unstaged` where none stands
 * and `kahua-lift-digest-moved` where the tiddler moved since the person read it, and lifts the tiddler's own body and fields.
 * The digest rides the signed act as one of its `sources` (`kahuaStagedSource`), so the grant covers it.
 *
 * Platform-blind: node and browser read and stage through these same functions.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";
import type { LarDoc } from "./base-doc.js";
import { ownEntry, plainRecord, storedDeleted, isPrototypeKey } from "./stored-value.js";
import type { KahuaSource } from "./kahua-stage.js";
import { BOOT_FIELD_FORMS, fieldString, readValue } from "./field-form.js";

/** One staged tiddler as a lift reads it: its body, the fields a lift may carry, and its content digest. */
export interface KahuaStagedMeme {
  readonly title: string;
  readonly text: string;
  readonly fields: Readonly<Record<string, string>>;
  /** `kahuaMemeDigest` over the body and fields: what a lift names, and what its grant covers. */
  readonly digest: string;
}

/** The `sources` revision prefix that names a staged tiddler's digest on a signed lift. */
export const KAHUA_STAGED_REVISION_PREFIX = "staged:";

/** A field a staged tiddler carries onto a lift: the stage law's own (`liftField`, kahua-stage.ts), string-valued alone. */
const carriedName = (k: string): boolean => k !== "title" && k !== "text" && !k.startsWith("kahua-");

/**
 * A carried field in TW5's one string form (`Tiddler.getFieldString`, via `readValue` then `fieldString`), or null where it
 * carries none. The store rests a members or instant field in its own form (a list, a timestamp), staging hands a string:
 * both read as the same string here, so one tiddler holds one digest on every side.
 */
export function kahuaFieldString(k: string, v: unknown): string | null {
  if (!carriedName(k)) return null;
  if (typeof v === "string") return BOOT_FIELD_FORMS[k] === undefined ? v : fieldString(k, readValue(k, v));
  if (BOOT_FIELD_FORMS[k] === undefined) return null;
  const s = fieldString(k, readValue(k, v));
  return s === "" && v !== "" ? null : s;
}

/** The content digest of a tiddler: sha-256 over its body and its carried fields, key-sorted. A field that moves moves it. */
export function kahuaMemeDigest(meme: { readonly text: string; readonly fields: Readonly<Record<string, string>> }): string {
  const fields = Object.fromEntries(Object.entries(meme.fields).map(([k, v]): [string, string | null] => [k, kahuaFieldString(k, v)]).filter((e): e is [string, string] => e[1] !== null).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return sha256HexBytesSync(canonicalJsonBytes({ text: meme.text, fields }));
}

/** One title's live fields in a local canon document, or undefined where none stands live (absent or a tombstone). */
export type KahuaFieldsReader = (title: string) => Record<string, unknown> | undefined;

/**
 * The wiki's own recompose law (`recomposeMeme`, the TW5 meme projection): a framed meme's whole carrier off its family of
 * records (root plus slots), or null where the root stands no carrier. Mesh holds no deserializer, so the door lends it.
 */
export type KahuaRecompose = (read: KahuaFieldsReader, root: string) => string | null;

/**
 * The tiddler `title` of a local canon document, or null where none stands live (absent, a tombstone, or no body).
 *
 * ONE SHAPE IN THE WIKI (ruling A, yin-collapse#17): a framed meme rests as a family, root plus slots, wherever it rests,
 * staged or not. Where `recompose` reads the root as a carrier, the tiddler's body is the family reassembled into the canonical
 * meme, so the digest, the preview and the signed lift all cover the whole, and a slot that moves moves the digest.
 */
export function readKahuaStagedMeme(doc: LarDoc | null | undefined, title: string, recompose?: KahuaRecompose): KahuaStagedMeme | null {
  if (title.length === 0 || isPrototypeKey(title)) return null;
  const live: KahuaFieldsReader = (t) => {
    if (t.length === 0 || isPrototypeKey(t)) return undefined;
    const record = ownEntry(doc?.tiddlers, t);
    return !record || storedDeleted(record) ? undefined : (plainRecord(record).tiddler as Record<string, unknown>);
  };
  const tiddler = live(title);
  if (!tiddler || typeof tiddler["text"] !== "string") return null;
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(tiddler)) { const s = kahuaFieldString(k, v); if (s !== null) fields[k] = s; }
  const text = recompose?.(live, title) ?? (tiddler["text"] as string);
  return { title, text, fields, digest: kahuaMemeDigest({ text, fields }) };
}

/** The source a lift of this tiddler names: the tiddler's title beside its digest, so the signed act covers the digest. */
export function kahuaStagedSource(meme: Pick<KahuaStagedMeme, "title" | "digest">): KahuaSource {
  return { title: meme.title, revision: `${KAHUA_STAGED_REVISION_PREFIX}${meme.digest}` };
}
