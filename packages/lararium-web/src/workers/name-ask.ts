/**
 * name-ask: the face card a person types to act on their public name from a device that joined the face, since the face's root rests
 * on the first device alone. The card decodes on the vessel worker's thread, as every card does, and the act zero-fills the root.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/handle-card
 */
import { findFaceOnCard, type FaceFromCard } from "@lararium/mesh/face-card";
import { askCard, PlaceCardRefused, type CardDoor } from "./place-card.js";

/** Ask for the card of the face `prefix` names, to do `act` on its public name. */
export async function askForName(door: CardDoor, act: string, prefix: string): Promise<Uint8Array> {
  let face: FaceFromCard | null = null;
  const seed = await askCard(door, {
    act: `${act} your public name`, lines: [], name: "the face card", declined: "Your name stands as it stood.", unread: "Press it again with the face's own card in hand.",
    serves: "This device joined your face, so the key that signs for your public name rests elsewhere. Type the three code records of this face's card (dashes and spaces optional), not the confirm words. They sign this one act.",
    another: "as a card that grew another face", accepts: async (typed) => (face = await findFaceOnCard(typed, { prefix })) !== null,
  });
  seed.fill(0);
  const grown = face as FaceFromCard | null;
  if (grown === null) throw new PlaceCardRefused("card-unread", "the card woke no face, so nothing moved.");
  grown.recovery.seed.fill(0); grown.circle.seed.fill(0);
  return grown.root.seed;
}
