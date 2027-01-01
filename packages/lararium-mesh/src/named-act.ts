/**
 * named-act: a signature gets asked for by the act it serves, never over loose bytes.
 *
 * Each module that signs a record hands its signer two things: the image it wants signed, and the act beside it, by name, with the
 * record the image came from. A hand that holds the key signs the image. A hand that holds none passes the act alone to whoever keeps
 * the key, and that keeper reads the record, builds the image itself and answers. So both write the same signature, and a string of
 * bytes with no act behind it finds no signer there.
 *
 * THE NAMES STAND CLOSED. A new kind of record takes a name here and its own reader in the keeper's table (`face-acts`).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/named-act
 */

/** Every act a face's key answers by name. */
export type FaceActName =
  | "intent-entry" | "shore-vow" | "seat-roll" | "face-grant" | "canon-offer"
  | "offer-key" | "operation-seal" | "operation-open" | "atom-key" | "place-session"
  | "promote-act" | "seat-duties-ask" | "hand-store" | "guest-word";

/** One act and the record it serves, as plain data. */
export interface NamedAct { readonly act: FaceActName; readonly record: unknown }

/** Signs one image for one named act; answers lowercase hex. A key at hand signs the image; a door passes the act on. */
export type ActSigner = (image: Uint8Array, by: NamedAct) => Promise<string>;

/** Whoever keeps a face's key, as an asker reaches it: a vessel, or the keeper behind one. Its answer may wait, and it may refuse. */
export interface FaceActs { enacts(by: NamedAct): Promise<unknown> }

/** One act whose answer reads as a word: a signature, a sealed text, a key. */
export async function enactWord(acts: FaceActs, by: NamedAct): Promise<string> {
  const answer = await acts.enacts(by);
  if (typeof answer !== "string") throw new Error(`face-act-unanswered: ${by.act} came back with no word`);
  return answer;
}
/** The public key a face shows, asked of whoever keeps its seed. */
export const faceKeyFrom = (acts: FaceActs): Promise<string> => enactWord(acts, { act: "atom-key", record: null });
/** Signs by named act through whoever keeps the key. The image stays with the asker, and the keeper builds its own. */
export const actSignerOf = (acts: FaceActs): ActSigner => (_image, by) => enactWord(acts, by);
