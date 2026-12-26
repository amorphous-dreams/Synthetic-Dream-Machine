/**
 * face-card (web) — THE CARD A PERSON'S FACES GROW FROM, shown or read through the ceremony (`@lararium/mesh/face-card`; the
 * terminal's twin rests in `lares-cli` face-card-prompt). This browser's first face draws a fresh cold seed, shows its card in the
 * ceremony document alone and reads it back; every later face, and a founding that stopped after its root landed, asks for
 * that same card. The seed rests on the vessel worker's thread for one founding and zero-fills there.
 */
import { coldKeyCardLines, mintColdKey } from "@lararium/mesh/cold-key-card";
import { faceFromCard, type FaceCardAsk } from "@lararium/mesh/face-card";
import { askCard, sameSeed, type CardDoor } from "./place-card.js";

const NEW_CARD = "This is your face card: every face of yours grows from it. Write its three code records on paper and keep the paper "
  + "away from this device. It brings a face back when a device goes missing, and a new face asks for it. "
  + "Then type the three code records back below (dashes and spaces optional), not the confirm words.";
const YOUR_CARD = "Type the three code records of your face card (dashes and spaces optional): this face grows from the card your first face grew from.";

/** The face card's ceremony over one session's ceremony door. */
export function ceremonyFaceCard(door: CardDoor): FaceCardAsk {
  return async ({ index, stands }) => {
    if (index > 0 || stands) {
      const typed = await askCard(door, { act: "read your face card", serves: YOUR_CARD, lines: [], name: "your face card", declined: "Found the face again with the card in hand.", unread: "Found the face again with the card in hand.", accepts: () => true });
      try { return await faceFromCard(typed, index); } finally { typed.fill(0); }
    }
    const cold = await mintColdKey();
    try {
      const lines = coldKeyCardLines(cold.seed, { purpose: "every face of yours grows from this card", chairLabel: "your faces", generation: 0 }, ["purpose", "chairLabel", "generation"]);
      const again = "Founding again prints a new card: discard this one";
      (await askCard(door, { act: "show your face card", serves: NEW_CARD, lines, name: "your face card", declined: again, unread: `${again} and write down the new one.`, accepts: sameSeed(cold.seed) })).fill(0);
      return await faceFromCard(cold.seed, index);
    } finally { cold.seed.fill(0); }
  };
}
