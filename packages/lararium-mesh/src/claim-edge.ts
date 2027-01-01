/**
 * claim-edge: one handle's claim on one Nexus's board, and the marker its holder raises over it.
 *
 * TAKING A CLAIM DOWN SHADOWS IT; BURNING A HANDLE ENDS IT. The marker rides the edge between the two, so the handle lives on, here and at
 * every other Nexus, and the same hand may lower the marker and show the claim again. A raise beside a lower it never cited stays up.
 *
 * THE HANDLE'S SEATED KEY HOLDS THE EDGE. That key alone signs the card a claim stands on, and alone may end the handle, so the milder act
 * asks no more hands. A key that turned away marks nothing afterwards.
 *
 * A TURN CARRIES THE MARKER. The act that seats a fresh key raises the marker again under it, in the same write as the renewed card
 * (`carriedOver`). The fresh key begins its own line: an act citing one of the old key's would cite a parent no reader counts any more.
 *
 * The acts rest on the board of names beside the cards they speak of. Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/edge-hands
 */
import { sha256HexSync, canonicalJson } from "./crypto.js";
import { CLAIM_EDGE_DOMAIN } from "./domains.js";
import type { LarDoc } from "./base-doc.js";
import { countEdgeActs, edgeKapaeActsFromBoard, edgeLineHeads, foldEdgeReadings, signEdgeKapae, type EdgeKapae } from "./edge-kapae.js";

/** The id of one handle's claim on one Nexus's board. */
export const claimEdgeId = (nexus: string, nym: string): string =>
  sha256HexSync(canonicalJson({ kind: CLAIM_EDGE_DOMAIN, nexus: nexus.toLowerCase().replace(/^0x/, ""), nym: nym.toLowerCase() }));

/** How the holder's marker over one claim reads under the handle's seated key, and the acts a next one cites. */
export interface ClaimMark { readonly down: boolean; readonly heads: readonly string[] }

export async function readClaimMark(doc: LarDoc | null | undefined, nexus: string, nym: string, seatedKey: string): Promise<ClaimMark> {
  const edge = claimEdgeId(nexus, nym);
  const { acts } = await countEdgeActs(edgeKapaeActsFromBoard(doc).filter((act) => act.edgeId === edge), [], () => ({ holder: seatedKey }));
  return { down: foldEdgeReadings(acts).get(edge)?.stands === true, heads: edgeLineHeads(acts, edge, "holder") };
}

/** One act of the holder's hand: raise the marker (take the claim down) or lower it (put it back), after everything this reader counts. */
export const markClaim = (parts: {
  readonly nexus: string; readonly nym: string; readonly down: boolean; readonly after: readonly string[];
  readonly seatedKey: string; readonly sign: (bytes: Uint8Array) => Promise<string>;
}): Promise<EdgeKapae> =>
  signEdgeKapae({ edgeId: claimEdgeId(parts.nexus, parts.nym), raised: parts.down, hand: "holder", parents: [...parts.after] }, [{ signer: parts.seatedKey, sign: parts.sign }]);
