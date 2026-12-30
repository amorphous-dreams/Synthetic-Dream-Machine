/**
 * face-card — one card brings every face of one person back.
 *
 * The card spells one cold seed (`cold-key-card`). Each key a face needs grows from that seed at a hardened path of its own:
 * `m / face-card' / face' / use' / generation'`.
 *
 *   root      the key a device holds and signs with every day
 *   recovery  the next key the face's log commits by digest; it signs one rotation, then the next generation takes its place
 *   circle    the key that founds the face's circle of devices and ends a lost device's seat
 *   name      the face's private name: 32 bytes that key nothing and stay for the face's whole life
 *
 * The invariants:
 *   · THE CARD REACHES EVERY KEY, AND NO KEY REACHES THE CARD. A hardened step runs one way, so a stolen device yields its own
 *     root and neither the recovery key, nor the circle key, nor another face.
 *   · TWO FACES SHARE NOTHING A READER COULD MATCH. Their public keys grow from two hardened branches.
 *   · THE CIRCLE KEY STANDS APART FROM THE RECOVERY KEY. A circle shows its founder's public key in every event; the recovery
 *     key stays behind its digest until the day it signs.
 *   · THE PRIVATE NAME NEVER ROTATES AND NEVER SEATS ON A BOARD. The log's prefix names the face in public; the private name
 *     names its stores, so a reader of the public board computes no store address from it.
 *
 * Pure: no I/O, no clock, no log. The caller zero-fills the seed it handed in and every seed it took.
 */
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hexToBytes, utf8Bytes } from "./crypto.js";
import { FACE_CARD_INFO } from "./domains.js";
import { derivePersonaKeypair } from "./persona-hd.js";
import { mintPersonaInception, type PersonaKelEvent } from "./persona-kel.js";
import { sealKeySetHash } from "./wax-stamp.js";

/** A key grown from the card: its 32-byte seed and its public key (bare lowercase hex). */
export interface FaceCardKey { readonly seed: Uint8Array; readonly verifyingKey: string }

/** What one face takes from the card. */
export interface FaceFromCard {
  readonly root:     FaceCardKey;
  readonly recovery: FaceCardKey;
  readonly circle:   FaceCardKey;
  /** The private name, `0x` + 64 hex. */
  readonly name:     string;
}

/**
 * What a face's founding takes: the root it holds, the public half of the recovery key its log commits, the seed of the key that
 * founds its circle, and the private name. The founding zero-fills both seeds once they have served.
 */
export interface FaceFoundingKeys { readonly root: FaceCardKey; readonly recovery: { readonly verifyingKey: string }; readonly circle: { readonly seed: Uint8Array }; readonly name: FaceFromCard["name"] }

/**
 * The ceremony that answers a founding with one face's keys: it mints a card and shows it, or reads the card a person types.
 * `stands` says an earlier run already landed this face's root, so only the card that grew it answers.
 */
export type FaceCardAsk = (face: { readonly index: number; readonly stands: boolean }) => Promise<FaceFoundingKeys>;

/** No ceremony stands to show or read the face's card, so the founding mints nothing. */
export class FaceCardMissing extends Error {
  override readonly name = "FaceCardMissing";
  constructor() { super("face-card-missing: a face grows from its card, and no ceremony stands here to show one or read one; nothing landed"); }
}

const SEED_BYTES = 32;
const TOP = 0x7fffffff;
const USE = { root: 0, recovery: 1, circle: 2, name: 3 } as const;

/** The branch every face grows under: a named index, apart from each other tree a seed could root. */
function branch(): number {
  const mac = hmac(sha256, utf8Bytes(FACE_CARD_INFO), utf8Bytes("branch"));
  return new DataView(mac.buffer, mac.byteOffset, 4).getUint32(0, false) & TOP;
}

const step = (n: number, what: string): number => {
  if (!Number.isSafeInteger(n) || n < 0 || n > TOP) throw new Error(`face-card: ${what} reads as no index`);
  return n;
};

/**
 * Grow one face from the card's seed. `generation` counts the rotations the face has taken: each one retires the root, the
 * recovery key and the circle key together, and the private name stands.
 */
export async function faceFromCard(cardSeed: Uint8Array, face: number, generation = 0): Promise<FaceFromCard> {
  if (!(cardSeed instanceof Uint8Array) || cardSeed.length !== SEED_BYTES) throw new Error("face-card: the seed holds no 32 bytes");
  const at = [branch(), step(face, "the face")], turn = step(generation, "the generation");
  const grow = async (use: number, n: number): Promise<FaceCardKey> => {
    const pair = await derivePersonaKeypair(cardSeed, [...at, use, n]);
    return { seed: hexToBytes(pair.signingKey), verifyingKey: pair.verifyingKey };
  };
  const [root, recovery, circle, name] = [await grow(USE.root, turn), await grow(USE.recovery, turn), await grow(USE.circle, turn), await grow(USE.name, 0)];
  name.seed.fill(0);
  return { root, recovery, circle, name: `0x${name.verifyingKey}` };
}

/** The inception a founding mints from these keys: the root operates, and the recovery key stands committed by digest. */
export function faceInception(keys: Pick<FaceFoundingKeys, "root" | "recovery">): PersonaKelEvent {
  return mintPersonaInception(`0x${keys.root.verifyingKey}`, sealKeySetHash([keys.recovery.verifyingKey], 1));
}

/** How many of a card's faces a search grows before it answers that the card holds no such face. */
const FACES_SEARCHED = 32;

/**
 * Find the face a person names on the card, by its first root's public key, its log's prefix, or both, and prove it by the
 * inception it grows. Null where none of the card's first faces answers. Every seed grown for another face zero-fills here.
 */
export async function findFaceOnCard(cardSeed: Uint8Array, named: { readonly verifyingKey?: string; readonly prefix?: string }): Promise<FaceFromCard | null> {
  if (named.verifyingKey === undefined && named.prefix === undefined) return null;
  for (let index = 0; index < FACES_SEARCHED; index++) {
    const face = await faceFromCard(cardSeed, index);
    if ((named.verifyingKey === undefined || named.verifyingKey === face.root.verifyingKey)
      && (named.prefix === undefined || named.prefix === faceInception(face).prefix)) return face;
    for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0);
  }
  return null;
}

/**
 * Whether a typed card grew one of the faces standing here, each named by its log's prefix. ONE CARD BRINGS EVERY FACE BACK, so a later
 * face takes no other card: the paper of a try that never finished reads as true a card as the kept one, and a face grown from it would
 * leave with that paper. Where no face stands, nothing speaks against a card.
 */
export async function cardServesHere(cardSeed: Uint8Array, prefixes: readonly string[]): Promise<boolean> {
  for (const prefix of prefixes) {
    const face = await findFaceOnCard(cardSeed, { prefix });
    if (face === null) continue;
    for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0);
    return true;
  }
  return prefixes.length === 0;
}
