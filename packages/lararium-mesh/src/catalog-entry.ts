/**
 * catalog-entry — the vessel's own `@catalog` entry resolving a document, in one place.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/base-doc
 */

import type { DocHandle } from "@automerge/automerge-repo";
import { tiddlerText, type LarDoc } from "./base-doc.js";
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

/**
 * resolveCatalogEntry — the catalog-entry resolution protocol, in one place.
 *
 * A catalog entry (a tiddler of the vessel's own `@catalog`) holds the `automerge:` URL of a satellite doc (wiki,
 * draft, …) in its `text` field. Every vessel runs the same three-step protocol
 * for each satellite:
 *   1. read the entry's URL — null when the satellite has never been minted,
 *   2. hand the URL (or null) to the vessel's `resolve` strategy, which opens
 *      the existing doc or mints a blank one,
 *   3. write the entry back into the catalog on first mint only.
 *
 * Divergence stays in the two arguments, never the protocol: `resolve` carries
 * the platform's repo strategy (node races whenReady; browser uses
 * `findWithProgress` — `allowableStates` carries an upstream deprecation tag and takes no effect), and
 * `provenance` carries the authority stamp. The
 * read → resolve → write-back-on-mint shape lives here once; both vessel
 * factories compose it for their wiki and draft satellites.
 */
export async function resolveCatalogEntry(
  catalogHandle: DocHandle<LarDoc>,
  entryKey:     string,
  resolve:       (entryUrl: string | null) => Promise<DocHandle<LarDoc>> | DocHandle<LarDoc>,
  provenance:    string,
): Promise<DocHandle<LarDoc>> {
  const entryUrl = tiddlerText(ownEntry(catalogHandle.doc()?.tiddlers, entryKey)) ?? null;
  const handle    = await resolve(entryUrl);
  if (!entryUrl) {
    await nameInCatalog(catalogHandle, entryKey, handle.url, {}, provenance);
  }
  return handle;
}
