/**
 * lost-device-ask: the face card a person types to end one of its devices, at the ceremony door. The card decodes on the vessel worker's
 * thread, as every card does. The caller zero-fills both keys as the act settles.
 *
 * Canon: lar:///ha.ka.ba/lararium/keyhive/lost-device
 */
import type { CardKeys } from "@lararium/keyhive/lost-device";
import { findFaceOnCard, type FaceFromCard } from "@lararium/mesh/face-card";
import { askCard, PlaceCardRefused, type CardDoor } from "./place-card.js";

/** Ask for the card of the face `prefix` names, to end the device the person knows as `device`. */
export async function askToEndDevice(door: CardDoor, prefix: string, device: string): Promise<CardKeys> {
  let face: FaceFromCard | null = null;
  const seed = await askCard(door, {
    act: `end ${device} for good`, lines: [], name: "the face card", declined: "The device still sits in the face.", unread: "Press it again with the face's own card in hand.",
    serves: `Type the three code records of this face's card (dashes and spaces optional), not the confirm words. They end the seat ${device} holds in the face, for good.`,
    another: "as a card that grew another face", accepts: async (typed) => (face = await findFaceOnCard(typed, { prefix })) !== null,
  });
  seed.fill(0);
  const grown = face as FaceFromCard | null;
  if (grown === null) throw new PlaceCardRefused("card-unread", "the card woke no face, so nothing moved.");
  grown.recovery.seed.fill(0);
  return { rootSeed: grown.root.seed, circleSeed: grown.circle.seed };
}
