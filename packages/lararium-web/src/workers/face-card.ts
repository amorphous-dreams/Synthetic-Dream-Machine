/**
 * face-card (web) — THE CARD A PERSON'S FACES GROW FROM, shown or read through the ceremony (`@lararium/mesh/face-card`; the
 * terminal's twin rests in `lares-cli` face-card-prompt). This browser's first face draws a fresh cold seed, shows its card in the
 * ceremony document alone and reads it back; every later face, and a founding that stopped after its root landed, asks for
 * that same card. The seed rests on the vessel worker's thread for one founding and zero-fills there.
 *
 * ONE CARD BRINGS EVERY FACE BACK, so a later face takes only a card that grew a face standing here: a paper from a try that never
 * finished reads as true a card as the kept one, and a face grown from it would leave with that paper.
 */
import { coldKeyCardLines, mintColdKey } from "@lararium/mesh/cold-key-card";
import { cardServesHere, faceForFounding, faceFromCard, faceWords, type FaceCardAsk, type FaceStandingHere } from "@lararium/mesh/face-card";
import { askCard, askWords, PlaceCardRefused, sameSeed, type CardDoor } from "./place-card.js";

const NEW_CARD = "This is your face card: every face of yours grows from it. Write its three code records on paper and keep the paper "
  + "away from this device. It brings a face back when a device goes missing, and a new face asks for it. "
  + "If an earlier try left you a face card and no face ever stood from it, throw that one away. "
  + "Then type the three code records back below (dashes and spaces optional), not the confirm words. "
  + "If a face of yours already grew from a card you keep, discard this new one and type yours instead: your own face comes back.";
const KEPT_CARD = "You typed a card other than the one shown. Does a phone, a laptop or another browser of yours still hold this face? Then decline this "
  + "and the new card, and join from that device: a face brought back beside it writes apart from it, and neither hears the other. If no device "
  + "holds it any more, type your kept card once more: your first face stands here again, whatever name you just typed, so give it the name your paper shows first. Then bring each other face back by making a face here with the name you first gave it. The card opens no page written "
  + "before. Did you save a backup file of it? Decline both, and choose Bring it back in the Join tab. Never type a place card here.";
const YOUR_CARD = "Type the three code records of your face card (dashes and spaces optional): this face grows from the card your first face grew from. "
  + "A name you gave a face before, on any device, brings that same face back; a new name grows a new one, so write each name on the paper. "
  + "If another device of yours still holds a face by this name, decline and join from there.";
const FACE_WORDS = "This face has three words of its own, grown from your card and its name. Making it new? Write the name and the words on your card's paper: "
  + "they find this face again, even after you rename it. Bringing it back? Your paper shows these same words. If it shows others, you typed the name "
  + "another way, and a new, empty face would stand here: decline, and nothing lands. This browser cannot tell the two apart; your paper can. "
  + "Then type the three words below.";

/** The face card's ceremony over one session's ceremony door. `standing` answers each face this browser holds. */
export function ceremonyFaceCard(door: CardDoor, standing: () => Promise<readonly FaceStandingHere[]>): FaceCardAsk {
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
  return async ({ index, stands, name, root }) => {
    if (index > 0 || stands) {
      const typed = await askCard(door, { act: "read your face card", serves: YOUR_CARD, lines: [], name: "your face card", declined: "Found the face again with the card in hand.", unread: "Found the face again with the card in hand.",
        another: "as a card that grew none of your faces here", accepts: async (seed) => cardServesHere(seed, await standing()) });
      try {
        const face = await faceForFounding(typed, { index, ...(name === undefined ? {} : { name }), ...(root === undefined ? {} : { root }) }, await standing());
        if (index > 0 && root === undefined) {
          try { await askWords(door, { act: `make the face ${name}`, serves: FACE_WORDS, lines: [`face: ${name}`, `words: ${faceWords(face)}`], words: faceWords(face), declined: "Make the face again with the name on your paper." }); }
          catch (err) { for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0); throw err; }
        }
        return face;
      } finally { typed.fill(0); }
    }
    for (;;) {
      const kept = await newOrKept();
      if (kept !== null) try { return await faceFromCard(kept, index); } finally { kept.fill(0); }
    }
  };
}
