/**
 * face-card (web) — THE CARD A PERSON'S FACES GROW FROM, shown or read through the ceremony (`@lararium/mesh/face-card`; the
 * terminal's twin rests in `lares-cli` face-card-prompt). This browser's first face draws a fresh cold seed, shows its card in the
 * ceremony document alone and reads it back. A person who already keeps a face card types that one instead: it reads as another
 * card, the ceremony asks for it once more by what it does, and the face it grows stands here again. Every later face, and a
 * founding that stopped after its root landed, asks for that same card. The seed rests on the vessel worker's thread for one founding and zero-fills there.
 */
import { coldKeyCardLines, mintColdKey } from "@lararium/mesh/cold-key-card";
import { faceFromCard, type FaceCardAsk } from "@lararium/mesh/face-card";
import { askCard, PlaceCardRefused, sameSeed, type CardDoor } from "./place-card.js";

const NEW_CARD = "This is your face card: every face of yours grows from it. Write its three code records on paper and keep the paper "
  + "away from this device. It brings a face back when a device goes missing, and a new face asks for it. "
  + "Then type the three code records back below (dashes and spaces optional), not the confirm words. "
  + "Already keep a face card? Discard this one and type yours instead: your own face comes back.";
const KEPT_CARD = "You typed a card other than the one shown. If it is the face card you already keep, type it once more: your own face stands "
  + "here again under its own name. The card opens no page written before: where another device of yours still stands, join from it "
  + "instead, and a backup file opens at a terminal (lares vault restore). Never type a place card here. "
  + "To take the new card instead, decline.";
const YOUR_CARD = "Type the three code records of your face card (dashes and spaces optional): this face grows from the card your first face grew from.";

/** The face card's ceremony over one session's ceremony door. */
export function ceremonyFaceCard(door: CardDoor): FaceCardAsk {
  /** The seed of the card the person holds: the new one shown, or one they typed twice. Null where they turned back from the second typing. */
  const newOrKept = async (): Promise<Uint8Array | null> => {
    const cold = await mintColdKey();
    try {
      const lines = coldKeyCardLines(cold.seed, { purpose: "every face of yours grows from this card", chairLabel: "your faces", generation: 0 }, ["purpose", "chairLabel", "generation"]);
      const again = "Founding again prints a new card: discard this one";
      const typed = await askCard(door, { act: "show your face card", serves: NEW_CARD, lines, name: "your face card", declined: again, unread: `${again} and write down the new one.`, accepts: () => true });
      if (sameSeed(cold.seed)(typed)) return typed;
      try {
        return await askCard(door, { act: "bring your face back from its card", serves: KEPT_CARD, lines: [], name: "the card you typed", declined: "The new card shows again.", unread: "The new card shows again.", accepts: sameSeed(typed) });
      } catch (err) {
        if (err instanceof PlaceCardRefused) return null;
        throw err;
      } finally { typed.fill(0); }
    } finally { cold.seed.fill(0); }
  };
  return async ({ index, stands }) => {
    if (index > 0 || stands) {
      const typed = await askCard(door, { act: "read your face card", serves: YOUR_CARD, lines: [], name: "your face card", declined: "Found the face again with the card in hand.", unread: "Found the face again with the card in hand.", accepts: () => true });
      try { return await faceFromCard(typed, index); } finally { typed.fill(0); }
    }
    for (;;) {
      const kept = await newOrKept();
      if (kept !== null) try { return await faceFromCard(kept, index); } finally { kept.fill(0); }
    }
  };
}
