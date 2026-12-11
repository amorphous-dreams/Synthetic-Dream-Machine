/**
 * catalog-entry — the vessel's own `@catalog` entry resolving a document, in one place.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/base-doc
 */

import type { DocHandle } from "@automerge/automerge-repo";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { storedLarRecord } from "./stored-record.js";
import { ownEntry } from "./stored-value.js";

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
    catalogHandle.change((doc) => {
      doc.tiddlers[entryKey] = storedLarRecord(entryKey, { text: handle.url }, provenance);
    });
  }
  return handle;
}
