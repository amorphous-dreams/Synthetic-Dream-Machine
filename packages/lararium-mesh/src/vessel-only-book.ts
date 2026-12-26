/**
 * vessel-only-book — the vessel-only deny set as every vessel composes it (`makeVesselOnlyDocs`): the documents no port and no
 * peer reaches. The node and the browser vessel each stand it here (isomorphic by intent).
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { DAEMON_CANON_TITLE_ROOT, DAEMON_SLOT_TITLE_ROOT, FLOOR_LIFTED_ROOT, FLOOR_REGISTRY_ROOT } from "./device-daemon-docs.js";
import { documentIdOfUrl } from "./document-id.js";
import { plainField } from "./stored-value.js";

/** The documents the place's daemon document names as the FLOOR's own (`FLOOR_REGISTRY_ROOT`): each stays on this vessel.
 *  A lifted entry with no `floor-slot` names a document the registry never held, which keeps the reach it had: this set would cut
 *  it from the wiki island still writing to it. */
export function floorOnlyDocIds(daemonDoc: LarDoc | null | undefined): Set<string> {
  const ids = new Set<string>();
  for (const [title, record] of Object.entries(daemonDoc?.tiddlers ?? {})) {
    if (!title.startsWith(FLOOR_REGISTRY_ROOT) || (title.startsWith(FLOOR_LIFTED_ROOT) && !plainField(record, "floor-slot"))) continue;
    const id = documentIdOfUrl(tiddlerText(record));
    if (id) ids.add(id);
  }
  return ids;
}

/** The vessel state's own document and every device document its entries name (`daemon-slot/…`, `daemon-canon/…`): each stays on this vessel. */
export function vesselOnlyDocIds(stateDoc: LarDoc | null | undefined, stateUrl: string | null): Set<string> {
  const ids = new Set<string>();
  const addUrl = (url: string | null) => { const id = documentIdOfUrl(url); if (id) ids.add(id); };
  addUrl(stateUrl);
  for (const [title, record] of Object.entries(stateDoc?.tiddlers ?? {})) {
    if (title.startsWith(DAEMON_SLOT_TITLE_ROOT) || title.startsWith(DAEMON_CANON_TITLE_ROOT)) addUrl(tiddlerText(record));
  }
  return ids;
}

/** THE VESSEL-ONLY DENY SET: the vessel state's document and every device document it names (`refresh`), the floor's own
 *  (`refreshFloor`), and each document a caller adds by hand. */
export function makeVesselOnlyDocs() {
  let named = new Set<string>();
  let floor = new Set<string>();
  const added = new Set<string>();
  const has = (documentId: string) => named.has(documentId) || floor.has(documentId) || added.has(documentId);
  return {
    has,
    /** Read the vessel state's names afresh; answers whether the set grew. */
    refresh: (stateDoc: LarDoc | null | undefined, stateUrl: string | null): boolean => {
      const next = vesselOnlyDocIds(stateDoc, stateUrl);
      const grew = [...next].some((id) => !has(id));
      named = next;
      return grew;
    },
    /** Read the floor registry's names afresh off the place's daemon document; answers whether the set grew. */
    refreshFloor: (daemonDoc: LarDoc | null | undefined): boolean => {
      const next = floorOnlyDocIds(daemonDoc);
      const grew = [...next].some((id) => !has(id));
      floor = next;
      return grew;
    },
    /** A document that stays on this vessel whatever the vessel state names; answers whether the set grew. */
    add: (documentId: string): boolean => {
      const grew = !has(documentId);
      added.add(documentId);
      return grew;
    },
  };
}
