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
