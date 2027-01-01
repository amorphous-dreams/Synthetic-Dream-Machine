/**
 * backup-ask: WHAT A RETURNING FACE ASKS OF THE PERSON, at the ceremony door: the passphrase its backup file got sealed with, then the card
 * that grew it. Both decode on the vessel worker's thread, as every card does, since the file and the card bring the face's keys to this
 * thread for the one act. A file that holds no backup refuses before either gets asked.
 *
 * Canon: lar:///ha.ka.ba/lararium/browser/browser-face-return
 */
import { readBackupFile } from "@lararium/browser";
import { ATTEMPT_BUDGET } from "@lararium/mesh/attempt-budget";
import type { FaceBundleBody } from "@lararium/mesh/face-bundle";
import { findFaceOnCard, type FaceFromCard } from "@lararium/mesh/face-card";
import { askCard, PlaceCardRefused, type CardDoor } from "./place-card.js";

const ACT = "bring a face back from its backup";
const FILE_WORDS = "Type the passphrase this backup file got saved with: the one its face had in the browser or house that saved it.";
const CARD_WORDS = "Type the three code records of the face card this face grew from (dashes and spaces optional), not the confirm words.";

/** Open `file` by the passphrase the person types, and wake the face's keys from the card they hold. The caller zero-fills `card.circle`. */
export async function askForBackup(door: CardDoor, file: Uint8Array): Promise<{ readonly body: FaceBundleBody; readonly card: { readonly recovery: string; readonly circle: Uint8Array } }> {
  const backup = readBackupFile(file);
  let body: FaceBundleBody | null = null;
  for (let tries = 0; body === null; tries++) {
    if (tries === ATTEMPT_BUDGET) throw new PlaceCardRefused("no-slot-opens", "no passphrase you typed opens this file, so nothing moved.");
    const answer = await door.ask({ kind: "card", act: ACT, face: null, card: [], words: `${FILE_WORDS}${tries > 0 ? ` Attempt ${tries + 1} of ${ATTEMPT_BUDGET}: the last one opened nothing.` : ""}` });
    if (answer === null || answer.kind !== "passphrase" || !("passphrase" in answer)) throw new PlaceCardRefused("backup-declined", "you turned back at the file's passphrase, so nothing moved.");
    body = await backup.open(answer.passphrase);
  }
  const prefix = body.anchors.personaKelPrefix;
  let face: FaceFromCard | null = null;
  const seed = await askCard(door, { act: ACT, serves: CARD_WORDS, lines: [], name: "the face card", declined: "Bring the face back with its card in hand.", unread: "Bring the face back with its card in hand.",
    another: "as a card that grew another face", accepts: async (typed) => (face = await findFaceOnCard(typed, { prefix })) !== null });
  seed.fill(0);
  const grown = face as FaceFromCard | null;
  if (grown === null) throw new PlaceCardRefused("card-unread", "the card woke no face, so nothing moved.");
  grown.root.seed.fill(0); grown.recovery.seed.fill(0);
  return { body, card: { recovery: grown.recovery.verifyingKey, circle: grown.circle.seed } };
}
