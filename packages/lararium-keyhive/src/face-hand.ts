/**
 * face-hand: how an island acts as a face whose key it never holds.
 *
 * It asks the face's door by named act (`named-act`) and hands back the answer. The door stands open while the face stands lit. An ask
 * at a dark face refuses, and one the door never answers waits; the hand presumes no signature either way.
 *
 * EVERY RECORD CROSSES AS PLAIN DATA, its key order kept, so the image the keeper builds reads byte for byte as the one built here.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-hand
 */
import type { OfferSigner } from "@lararium/mesh/canon-offer";
import { actSignerOf, enactWord, type ActSigner, type FaceActs } from "@lararium/mesh/named-act";
import type { OperationSeal } from "./face-operation-record.js";

export interface FaceHand {
  /** The face's public key. */
  readonly key: string;
  /** Signs by named act. The image stays here: the keeper builds its own. */
  readonly sign: ActSigner;
  /** The face's hand at one Nexus's offer table, under the key it shows there. */
  offers(nexus: string): Promise<OfferSigner>;
  readonly operationSeal: OperationSeal;
}

/** One face's hand over its door. `door` answers the door that stands now, or refuses where the face stands dark. */
export function faceHand(key: string, door: () => Promise<FaceActs>): FaceHand {
  const acts: FaceActs = { enacts: async ({ act, record }) => (await door()).enacts({ act, record: JSON.parse(JSON.stringify(record)) }) };
  const sign = actSignerOf(acts);
  return {
    key, sign,
    offers: async (nexus) => ({ key: await enactWord(acts, { act: "offer-key", record: { nexus } }), sign }),
    operationSeal: { seal: (operation) => enactWord(acts, { act: "operation-seal", record: operation }), open: (text) => acts.enacts({ act: "operation-open", record: text }) },
  };
}
