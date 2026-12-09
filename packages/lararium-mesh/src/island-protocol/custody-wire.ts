/**
 * island-protocol/custody-wire — the dyad asks and the session sign door. No custody write door stands: custody follows the
 * keys, so an island rests what its keys seal in its own custody and hands the vessel no bytes to seal.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-custody-wire
 */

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
