/**
 * island-protocol/custody-wire — the custody write door, the dyad asks and the session sign door.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-custody-wire
 */

/** The carriers the custody write door lands: the vessel's own keyhive archive, and the mounted face's veil archive. */
export type CustodyWriteCarrier = "veil";
/**
 * Island → vessel: THE CUSTODY WRITE DOOR's ask. The vessel key rests in the vessel's main thread alone, so an
 * island that holds bytes to seal at rest hands them to the vessel, which seals them under the key it holds and
 * answers `custody:written` on the same `requestId`. The island names the CARRIER, never a path: the vessel decides
 * where the bytes rest.
 */
export interface IslandMsg_CustodyWrite {
  type: "custody:write"; requestId: string; carrier: CustodyWriteCarrier; bytes: Uint8Array;
  /** The face whose row the bytes rest in, by its PersonaGroup: the mounted face's or a lit sibling's. An ask naming none
   *  seals nowhere (`face-not-named`). */
  face: string;
}

/** Vessel → island: the custody write door's answer: the bytes rest sealed, or `why` they do not. */
export interface IslandMsg_CustodyWritten { type: "custody:written"; requestId: string; written: boolean; why?: string; }

/** Vessel → island: the fleet-edge standing the vessel read for an island's dyad ask. */
export interface IslandMsg_DyadRead {
  type: "dyad:read";
  requestId: string;
  standing: "clear" | "aside" | "owing" | "returned" | "unknown";
}

/**
 * Island → vessel: THE SESSION SIGN DOOR (lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store). The daemon island
 * holds no session key: it names the invocation a session placed (`ask`, its request id, and the `verb` it placed), and
 * the vessel answers from the session that placed it. `op: "read"` asks the session's certificate, its proof subject and
 * this vessel's own verified face chain; `op: "sign"` asks the session's signer to sign `payload` under the `act`
 * purpose. The signer's secret never crosses: it signs on the vessel's main thread, behind its owner's table. A read
 * also carries the raises the vessel counts on the face's fleet board and those no subscriber has taken yet (its own
 * fold), so the holder counts removal versions and owed rolls across a restart.
 */
export interface IslandMsg_SessionSign {
  type: "session:sign";
  requestId: string;
  /** `own` asks no session: it reads the vessel's own chain and its fold (the island counts records by them). */
  op: "read" | "sign" | "own";
  ask: string;
  verb: string;
  payload?: Uint8Array;
  /** `own` only: the lit face whose chain and fold it reads, by its bare atom key; absent, the worn face's. */
  face?: string;
}

/**
 * This vessel's own verified face chain, public, at each anchor its sessions meet the worn face (session-contract#/the-hands):
 * at a Nexus, the scope its face stands at and its face-scoped key there; at its own place, the face's atom and the
 * vessel's W29 place. A vessel standing at a Nexus names its place beside it, so what it sealed at its place still reads.
 */
export type SessionOwnChain = NexusOwnChain | PlaceOwnChain;
/** The worn face at the Nexus a dial composed at, with the vessel's own place beside it where the face stands there too. */
export interface NexusOwnChain {
  readonly scope: { readonly faceKey: string; readonly nexus: string };
  readonly vesselFaceKey: string;
  readonly place?: OwnPlace;
}
/** The worn face at the vessel's own place alone: no Nexus admits it. */
export interface PlaceOwnChain {
  readonly place: OwnPlace;
}
/** The face's atom at one place, the vessel's W29 place KEL prefix. */
export interface OwnPlace { readonly atomKey: string; readonly place: string }
/** The chain's Nexus half, or null where the vessel stands at its place alone. */
export function nexusOfChain(chain: SessionOwnChain | null): NexusOwnChain | null {
  return chain !== null && "scope" in chain ? chain : null;
}

/** Vessel → island: the session sign door's answer, or one refusal by name. */
export type IslandMsg_SessionSigned =
  | { type: "session:signed"; requestId: string; certificate: unknown; subject: string; chain: SessionOwnChain; foldRead: boolean; counted: readonly string[]; unanswered: readonly string[]; face?: string }
  | { type: "session:signed"; requestId: string; own: true; chain: SessionOwnChain; foldRead: boolean; counted: readonly string[]; unanswered: readonly string[] }
  | { type: "session:signed"; requestId: string; signature: string }
  | { type: "session:signed"; requestId: string; refusal: string };

/** Island → vessel: ask the vessel's live fleet board for this device's standing. */
export interface IslandMsg_DyadAsk {
  type: "dyad:ask";
  requestId: string;
  fleetRoot: string;
  deviceKey: string;
}
