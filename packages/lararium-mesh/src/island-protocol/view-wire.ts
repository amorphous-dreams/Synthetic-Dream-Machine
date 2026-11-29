/**
 * island-protocol/view-wire — the scoped document view's catalog, content and settle asks and answers.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-view-wire
 */

/**
 * Island → vessel: a session island asks its scoped document view to resolve a catalog name. The view answers
 * from the session's own facets on the same `requestId`: the document, or null with the refusal's name.
 */
export interface IslandMsg_ViewCatalog {
  type: "view:catalog";
  requestId: string;
  name: string;
}

/** Vessel → island: the view's answer to `view:catalog`. */
export interface IslandMsg_ViewCatalogResult {
  type: "view:catalog-result";
  requestId: string;
  documentUrl: string | null;
  refusal?: string;
}

/**
 * Island → vessel: a session island asks its scoped document view for the content at `cid`. A session island
 * holds no content store of its own; the view decides, and the vessel's owner reads its own store and answers
 * with the bytes on the same `requestId`. The island re-checks the bytes against the address it asked for.
 */
export interface IslandMsg_ViewContent {
  type: "view:content";
  requestId: string;
  cid: string;
}

/** Vessel → island: the view's answer to `view:content`: the bytes, or null with the refusal's name. */
export interface IslandMsg_ViewContentResult {
  type: "view:content-result";
  requestId: string;
  bytes: Uint8Array | null;
  refusal?: string;
}

/**
 * Island → vessel: a session island, about to tear down, names the heads of the documents it holds. A session
 * island keeps no store, so a write that has not yet crossed its port would end with it. The vessel's owner
 * answers `view:settled` once its own replica holds every named head of every document the session may write
 * and that replica rests in the owner's store; the island acks its teardown only then.
 */
export interface IslandMsg_ViewSettle {
  type: "view:settle";
  requestId: string;
  /** Document URL → the heads the island holds, as hex change hashes. */
  heads: Record<string, string[]>;
}

/** Vessel → island: the answer to `view:settle`. `settled: false` names a view that closed first. */
export interface IslandMsg_ViewSettled {
  type: "view:settled";
  requestId: string;
  settled: boolean;
}
