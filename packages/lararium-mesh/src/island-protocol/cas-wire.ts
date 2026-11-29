/**
 * island-protocol/cas-wire — the fetch door (cas want and block) and the receipt and rest asks.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-cas-wire
 */

/**
 * Island → vessel: THE FETCH DOOR's ask. A worker's `resolveByCid` missed every local dir; it asks the vessel
 * (which alone holds a transport) for the bytes a cid names. The vessel answers `cas:block` on the same
 * `requestId` — verified bytes, or `null` when no fleet holder carried them (PENDING stays PENDING, no fault).
 */
export interface IslandMsg_CasWant {
  type: "cas:want";
  requestId: string;
  cid: string;
}

/** Vessel → island: the fetch door's answer — the bytes (already verified against the cid) or null. */
export interface IslandMsg_CasBlock {
  type: "cas:block";
  requestId: string;
  bytes: Uint8Array | null;
}

/**
 * Island → vessel: THE RECEIPT CAPABILITY's ask. An island mints a document its own Repo holds no store for; the
 * vessel's Repo alone saves it. Before the island records any pointer to that document it asks the vessel for a
 * durability receipt over the named documents, and waits for `receipt:issued` on the same `requestId`.
 */
export interface IslandMsg_ReceiptRequest {
  type: "receipt:request";
  requestId: string;
  documentIds: string[];
  /**
   * The heads the island holds of each named document, keyed by document id. A wiki island that lays its own bag
   * documents asks with them: the vessel answers only once its own Repo holds every head, then flushes.
   */
  heads?: Record<string, string[]>;
}

/**
 * Island → vessel: THE REST ASK (sealed-store#/owed, V2). Before the daemon island's own store rests a byte of a document it asks
 * whether the vessel's rest holds that document sealed; a sealed one rests in the island's memory alone and reaches rest
 * by sync, sealed in the vessel's store (`islandRestGuard`).
 */
export interface IslandMsg_RestAsk {
  type: "rest:ask";
  requestId: string;
  documentId: string;
}

/** The refusals a rest answer names in place of a reading: the vessel's rest faulted (`rest-fault`), the ask named no
 *  document (`ask-malformed`), or the vessel stands no rest door to read (`rest-unread`). A refusal never reads unsealed:
 *  the island rests no byte of the document. */
export const REST_ASK_REFUSALS = ["rest-fault", "ask-malformed", "rest-unread"] as const;
export type RestAskRefusalName = (typeof REST_ASK_REFUSALS)[number];

/** Vessel → island: the rest answer: the vessel's rest holds the document sealed (`sealed`), or not, or the vessel
 *  `refused` to read it, by name. */
export type IslandMsg_RestAnswer =
  | { type: "rest:answer"; requestId: string; sealed: boolean }
  | { type: "rest:answer"; requestId: string; refused: RestAskRefusalName };

/** Vessel → island: the receipt — every named document rests in the vessel's store (`issued`), or `why` it does not. */
export interface IslandMsg_ReceiptIssued {
  type: "receipt:issued";
  requestId: string;
  issued: boolean;
  /** The vessel names the documents it finished flushing before this receipt. */
  proof?: { documentIds: string[] };
  /** True when the vessel's copy changed `RECEIPT_STALL_ROUNDS` times and still lacked the island's heads: a named stall, never a silent hang. */
  stalled?: boolean;
  why?: string;
}
