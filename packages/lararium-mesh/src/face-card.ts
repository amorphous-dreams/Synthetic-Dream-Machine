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
import { confirmationPhrase } from "./custodian-card.js";
import * as ed25519 from "@noble/ed25519";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, hexToBytes, utf8Bytes } from "./crypto.js";
import { verifyingKeyFromDid } from "./lar-did.js";
import { FACE_CARD_INFO } from "./domains.js";
import { deriveHardenedChild, derivePersonaKeypair, masterKeyFromSeed, type HdNode } from "./persona-hd.js";
import { mintPersonaInception, personaPrefixOf, type PersonaKelEvent } from "./persona-kel.js";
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
  /** What a house keeps to know this face again by its card alone (`faceCardMark`). */
  readonly mark:     string;
}

/**
 * A MARK ONLY THE CARD READS: a keyed digest of the face's root, under the card's own seed. A house keeps it in clear beside a face, so
 * it reads there while the face rests locked. Whoever types the card already holds the seed of every face on it, so the house may
 * answer them plainly. To anybody else it reads as noise, even beside the face's public key, so no copy of a disk proves a face by it.
 */
const faceCardMark = (cardSeed: Uint8Array, rootKey: string): string => hex(hmac(sha256, cardSeed, utf8Bytes(`${FACE_CARD_INFO}/mark/${rootKey}`)));

/**
 * What a face's founding takes: the root it holds, the public half of the recovery key its log commits, the seed of the key that
 * founds its circle, and the private name. The founding zero-fills both seeds once they have served.
 */
export interface FaceFoundingKeys { readonly root: FaceCardKey; readonly recovery: { readonly verifyingKey: string }; readonly circle: { readonly seed: Uint8Array }; readonly mark?: string; readonly name: FaceFromCard["name"] }

/**
 * The ceremony that answers a founding with one face's keys: it mints a card and shows it, or reads the card a person types.
 * `index` numbers the face on this device, never its place on the card (`faceForFounding`), and `name` carries the pet name its person
 * gives it. `stands` says an earlier run already landed this face's root, so only the card that grew it answers, and `root` names that
 * root's public key.
 */
export type FaceCardAsk = (face: { readonly index: number; readonly stands: boolean; readonly name?: string; readonly root?: string }) => Promise<FaceFoundingKeys>;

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
  return { root, recovery, circle, name: `0x${name.verifyingKey}`, mark: faceCardMark(cardSeed, root.verifyingKey) };
}

/** The inception a founding mints from these keys: the root operates, and the recovery key stands committed by digest. */
export function faceInception(keys: Pick<FaceFoundingKeys, "root" | "recovery">): PersonaKelEvent {
  return mintPersonaInception(...inceptionOf(keys.root.verifyingKey, keys.recovery.verifyingKey));
}
/** What an inception, and so its prefix, commits: the root as a DID, and the recovery key by digest. */
const inceptionOf = (root: string, recovery: string): [opKeyDid: string, recoverySetHash: string] => [`0x${root}`, sealKeySetHash([recovery], 1)];

/**
 * THE NAME A PERSON FIRST GIVES A FACE CHOOSES ITS PLACE ON THE CARD. So a person with nothing but the paper brings each face back by
 * naming it again, and two devices grow two faces wherever their person gave two names. One name given on two devices means one face,
 * founded apart; once they join, the joined home takes the other over (`older-home`). The first face takes place 0 under any name, where the card
 * alone finds it. The name picks a branch and opens nothing: the keys grow from the card's seed.
 */
export const FACE_PLACES = 4096;

/** The first place on the card whose face carries one of these root keys and one of these log prefixes. Only the public keys that ask needs grow. */
async function placeOnCard(cardSeed: Uint8Array, roots: readonly string[] | undefined, prefixes: readonly string[] | undefined): Promise<number | null> {
  const child = (node: HdNode, at: number): HdNode => deriveHardenedChild(node.key, node.chainCode, at), tree = child(masterKeyFromSeed(cardSeed), branch());
  for (let place = 0; place < FACE_PLACES; place++) {
    const face = child(tree, place), key = async (use: number): Promise<string> => hex(await ed25519.getPublicKeyAsync(child(child(face, use), 0).key));
    const root = await key(USE.root);
    if (roots !== undefined && !roots.includes(root)) continue;
    if (prefixes === undefined || prefixes.includes(personaPrefixOf(...inceptionOf(root, await key(USE.recovery))))) return place;
  }
  return null;
}

/**
 * Find the face a person names on the card, by its first root's public key, its log's prefix, or both. Null where no place on the
 * card grew it.
 */
export async function findFaceOnCard(cardSeed: Uint8Array, named: { readonly verifyingKey?: string; readonly prefix?: string }): Promise<FaceFromCard | null> {
  if (named.verifyingKey === undefined && named.prefix === undefined) return null;
  const place = await placeOnCard(cardSeed, named.verifyingKey === undefined ? undefined : [named.verifyingKey], named.prefix === undefined ? undefined : [named.prefix]);
  return place === null ? null : faceFromCard(cardSeed, place);
}

/** A face standing on a device, by the two public names its anchors pin: the root it signs as, and its log's prefix. */
export interface FaceStandingHere { readonly signerDid?: string; readonly personaKelPrefix?: string }
/**
 * Whether a typed card grew one of the faces standing here. ONE CARD BRINGS EVERY FACE BACK, so a later face takes no other card: the
 * paper of a try that never finished reads as true a card as the kept one, and a face grown from it would leave with that paper. Where
 * no face stands, nothing speaks against a card. The roots get walked first, at a fraction of the prefixes' cost; a face whose key
 * turned answers by its prefix alone.
 */
export async function cardServesHere(cardSeed: Uint8Array, standing: readonly FaceStandingHere[]): Promise<boolean> {
  if (standing.length === 0) return true;
  const roots = standing.flatMap((face) => face.signerDid === undefined ? [] : [verifyingKeyFromDid(face.signerDid as never)]), prefixes = standing.flatMap((face) => face.personaKelPrefix ?? []);
  return (roots.length > 0 && await placeOnCard(cardSeed, roots, undefined) !== null) || (prefixes.length > 0 && await placeOnCard(cardSeed, undefined, prefixes) !== null);
}

/** A later face carries no name to find its place by. */
export class FaceNameMissing extends Error {
  override readonly name = "FaceNameMissing";
  constructor() { super("face-needs-its-name: a later face takes its place on the card from the name its person gives it, and none came; nothing landed"); }
}

/** The face this name grows already stands here, renamed or not: one name grows one face, so the paper never holds a name twice. */
export class FaceNameGrewOne extends Error {
  override readonly name = "FaceNameGrewOne";
  constructor(name: string) { super(`face-name-grew-one: a face here already grew from the name "${name}", even if it wears another name now or rests locked; nothing landed. To bring that face back, open it. Give the new face another first name and write that one on your paper; you can rename it later`); }
}

/** The one place a name takes, from 1 up. */
export function placeOfName(name: string): number {
  const mac = hmac(sha256, utf8Bytes(FACE_CARD_INFO), utf8Bytes(`place/${name.trim().normalize("NFC")}`));
  return 1 + new DataView(mac.buffer, mac.byteOffset, 4).getUint32(0, false) % (FACE_PLACES - 1);
}

/**
 * THREE WORDS OF A FACE'S OWN, grown from its first root, so one card and one name always read the same words. A device holding only the
 * paper keeps no record of the faces that stood elsewhere: it cannot tell a returning face from a new one, nor a mistyped name from a
 * chosen one. The person can, with the words beside the name on their paper. They name a face in public and open nothing.
 */
export const faceWords = (face: { readonly root: { readonly verifyingKey: string } }): string => confirmationPhrase(face.root.verifyingKey, FACE_WORDS_DOMAIN);
const FACE_WORDS_DOMAIN = "lararium/face-words";

/**
 * The face a founding grows off the card. A founding that stopped after its root landed grows that same face again, by the root it
 * left (`root`). The first face takes place 0; each later one takes its name's place, and refuses where a face `standing` here
 * already took it, or where one of the `marks` this house keeps names it, a locked face among them: with the card alone that name
 * must find one face.
 */
export async function faceForFounding(cardSeed: Uint8Array, { index, name, root }: { readonly index: number; readonly name?: string; readonly root?: string }, standing: readonly FaceStandingHere[], marks: readonly string[] = []): Promise<FaceFromCard> {
  const left = root === undefined ? null : await findFaceOnCard(cardSeed, { verifyingKey: root });
  if (left !== null) return left;
  if (index === 0) return faceFromCard(cardSeed, 0);
  if (name === undefined || name.trim() === "") throw new FaceNameMissing();
  const face = await faceFromCard(cardSeed, placeOfName(name)), { prefix } = faceInception(face);
  if (!marks.includes(face.mark) && !standing.some((here) => here.personaKelPrefix === prefix)) return face;
  for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0);
  throw new FaceNameGrewOne(name);
}
