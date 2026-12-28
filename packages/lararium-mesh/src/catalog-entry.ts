/**
 * catalog-entry — how a catalog entry names its document, in one place.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/base-doc
 */

import type { DocHandle } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { storedRecord } from "./stored-record.js";
import { type LarTiddlerRecord } from "./tiddler-store.js";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "./stored-value.js";

/** What a writer says of an entry: a string sets the field, `null` clears it, an unnamed field stands as it stood. */
export type CatalogEntryFields = Readonly<Record<string, string | null>>;

/**
 * The entry that names `title`'s document, or null where the standing entry already says it.
 *
 * ONE HAND NAMES A DOCUMENT IN A CATALOG. While the entry names the same document, a field its writer does not mention
 * stands: a tier declared over a bag the vessel minted at its floor keeps `face-reach` and `minted-by`, the mark that
 * seats the entry on the half where its document rests (`catalog-view` `isVeilBagEntry`). An entry that turns to another
 * document starts bare, since those fields spoke of the document it left.
 */
export function catalogEntryFor(
  standing:  StoredLarRecord | null | undefined,
  title:     string,
  url:       string,
  fields:    CatalogEntryFields,
  authority: string,
): LarTiddlerRecord | null {
  const held = storedDeleted(standing) ? null : plainRecordOrNull(standing);
  const same = held !== null && held.tiddler["text"] === url;
  const next: Record<string, unknown> = { ...(same ? held.tiddler : {}), title, text: url };
  let moved = !same;
  for (const [field, value] of Object.entries(fields)) {
    if (value === null) { if (field in next) { delete next[field]; moved = true; } }
    else if (next[field] !== value) { next[field] = value; moved = true; }
  }
  return moved ? { tiddler: next as LarTiddlerRecord["tiddler"], meta: { authority } } : null;
}

/** Name `title`'s document in a catalog. Answers whether the entry moved; an entry already true takes no write. */
export async function nameInCatalog(
  catalog:   Pick<DocHandle<LarDoc>, "change" | "doc">,
  title:     string,
  url:       string,
  fields:    CatalogEntryFields,
  authority: string,
): Promise<boolean> {
  const entry = catalogEntryFor(ownEntry(catalog.doc()?.tiddlers, title), title, url, fields, authority);
  if (entry === null) return false;
  await catalog.change((doc) => { doc.tiddlers[title] = storedRecord(entry); });
  return true;
}

const MAKING = new WeakMap<object, Map<string, Promise<unknown>>>();
/** The make standing for this owner and key, or undefined: a reader of a name its maker already wrote waits on it. */
export function makingOf(owner: object, key: string): Promise<unknown> | undefined { return MAKING.get(owner)?.get(key); }
/**
 * ONE CALL MAKES IT. A make that awaits its document leaves the name unwritten meanwhile, so a second caller for the same
 * owner and key joins the standing make and never stands a rival document.
 */
export function oneMaking<T>(owner: object, key: string, make: () => Promise<T>): Promise<T> {
  const held = MAKING.get(owner) ?? new Map<string, Promise<unknown>>();
  MAKING.set(owner, held);
  const standing = held.get(key) as Promise<T> | undefined;
  if (standing) return standing;
  const made = make().finally(() => held.delete(key));
  held.set(key, made);
  return made;
}
