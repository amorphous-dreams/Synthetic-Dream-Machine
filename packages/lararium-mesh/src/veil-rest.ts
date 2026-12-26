/**
 * veil-rest — a face's veil archive in its island's custody, sealed under a key the island derives from what it holds.
 *
 * CUSTODY FOLLOWS THE KEYS. A face's veil archive (its Keyhive Archive: prekey secrets, key agreement state, the card it
 * presents) rests beside the holder's shelves, beneath the island's rest grant (`IslandRestGrant`: the node's `sealed/`,
 * the browser's `<prefix>:sealed-store:<atom>`), as an `own` note the latest write replaces. No manifest carries it and
 * no vessel opens it: the island reads its own rest at each light and writes it back after each card.
 *
 * THE KEY. The island derives the seal's AEAD key from the face's atom seed (HKDF-SHA256, `VEIL_REST_KEY_INFO`), the one
 * secret it already holds for that face. That seed reaches the island from the vessel's keystore in the daemon manifest
 * (`daemonAuth.atom`), so a vessel holding the seed could derive the same key; the vessel's own code never does, and the
 * archive's bytes cross no port. The seal binds the face's PersonaGroup as its AAD, so one face's archive never opens
 * as another's, even under one seed.
 *
 * THE CARD RESTS BESIDE IT, IN THE CLEAR. A ContactCard carries public keys alone, and a vessel that presents the face
 * at a gate (a leaf identity, a face-join summons) reads the card the island last minted and never the archive.
 *
 * THE EVENTS REST BESIDE IT, ONE NOTE A LANDING. The Keyhive events a face takes between two archives rest as sealed notes, each
 * named by the digest of its own sealed bytes and never written again, so two writers never cross. The archive's note names
 * every landing its hive had taken when it was exported, inside the one seal: a start opens the archive and the landings it does
 * not name, and no stop leaves an archive beside a list that belongs to another. Every landing stays at rest, so a face whose
 * archive is lost stands again from its seed and all of them.
 *
 * Platform-blind: both islands hand it their `SealedStoreRest`.
 * Canon: lar:///ha.ka.ba/lararium/mesh/island-protocol#/contract
 */
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { defaultCryptoProvider, hex, utf8Bytes, type RandomProvider } from "./crypto.js";
import { VEIL_EVENTS_SEAL_DOMAIN, VEIL_REST_KEY_INFO, VEIL_REST_SEAL_DOMAIN } from "./domains.js";
import { readSealedImage, sealedImage } from "./sealed-chunk.js";
import { restDigest, type SealedStoreRest } from "./sealed-store-rest.js";

/** The magic that names a veil rest seal. */
export const VEIL_REST_MAGIC: Uint8Array = utf8Bytes("lares-veil-rest");
const NONCE_LENGTH = 24;
const TAG_LENGTH = 16;

const groupDigest = (personaGroup: string): string => {
  if (typeof personaGroup !== "string" || personaGroup.length === 0) throw new TypeError("veil-rest: a veil archive names its PersonaGroup");
  return hex(sha256(utf8Bytes(personaGroup))).slice(0, 32);
};
/** The `own` note one face's sealed archive rests under. */
export function veilRestName(personaGroup: string): string { return `veil.${groupDigest(personaGroup)}`; }
/** The `own` note one face's public card rests under. */
export function veilCardName(personaGroup: string): string { return `veil-card.${groupDigest(personaGroup)}`; }

const restKey = (atomSeed: Uint8Array): Uint8Array => {
  if (!(atomSeed instanceof Uint8Array) || atomSeed.length === 0) throw new TypeError("veil-rest: the seal derives from the face's atom seed");
  return hkdf(sha256, atomSeed, new Uint8Array(0), utf8Bytes(VEIL_REST_KEY_INFO), 32);
};
const aad = (domain: string, personaGroup: string): Uint8Array => sealedImage(domain, utf8Bytes(personaGroup));

/** Seal `fields` under the key the atom seed derives, bound to the domain and the PersonaGroup. */
function seal(domain: string, atomSeed: Uint8Array, personaGroup: string, fields: readonly Uint8Array[], rng: RandomProvider): Uint8Array {
  const key = restKey(atomSeed);
  const nonce = rng.getRandomValues(new Uint8Array(NONCE_LENGTH));
  try {
    const ciphertext = xchacha20poly1305(key, nonce, aad(domain, personaGroup)).encrypt(sealedImage(domain, ...fields));
    const out = new Uint8Array(VEIL_REST_MAGIC.length + NONCE_LENGTH + ciphertext.length);
    out.set(VEIL_REST_MAGIC, 0);
    out.set(nonce, VEIL_REST_MAGIC.length);
    out.set(ciphertext, VEIL_REST_MAGIC.length + NONCE_LENGTH);
    return out;
  } finally { key.fill(0); }
}

/** The image a seal holds; null where the bytes frame no seal, or the seed, the domain or the PersonaGroup differ. */
function open(domain: string, atomSeed: Uint8Array, personaGroup: string, sealed: unknown): Uint8Array | null {
  if (!(sealed instanceof Uint8Array) || sealed.length < VEIL_REST_MAGIC.length + NONCE_LENGTH + TAG_LENGTH) return null;
  if (!VEIL_REST_MAGIC.every((byte, i) => sealed[i] === byte)) return null;
  const key = restKey(atomSeed);
  try {
    const nonce = sealed.subarray(VEIL_REST_MAGIC.length, VEIL_REST_MAGIC.length + NONCE_LENGTH);
    return xchacha20poly1305(key, nonce, aad(domain, personaGroup)).decrypt(sealed.subarray(VEIL_REST_MAGIC.length + NONCE_LENGTH));
  } catch { return null; } finally { key.fill(0); }
}

/** Seal one face's archive under the key its atom seed derives, bound to its PersonaGroup, with the landings its hive had taken. */
export function sealVeilArchive(atomSeed: Uint8Array, personaGroup: string, archive: Uint8Array, rng: RandomProvider = defaultCryptoProvider, taken: Iterable<string> = []): Uint8Array {
  if (!(archive instanceof Uint8Array) || archive.length === 0) throw new TypeError("veil-rest: an empty archive seals nothing");
  return seal(VEIL_REST_SEAL_DOMAIN, atomSeed, personaGroup, [archive, utf8Bytes([...taken].sort().join("\n"))], rng);
}

interface VeilNote { readonly archive: Uint8Array; readonly taken: ReadonlySet<string> }

function openVeilNote(atomSeed: Uint8Array, personaGroup: string, sealed: unknown): VeilNote | null {
  const plain = open(VEIL_REST_SEAL_DOMAIN, atomSeed, personaGroup, sealed);
  if (plain === null) return null;
  // An archive sealed with no list names no landing, so each one replays over it.
  const fields = readSealedImage(VEIL_REST_SEAL_DOMAIN, plain, 2) ?? readSealedImage(VEIL_REST_SEAL_DOMAIN, plain, 1);
  if (fields === null || fields[0]!.length === 0) return null;
  const names = fields[1] ? new TextDecoder().decode(fields[1]) : "";
  return { archive: fields[0]!, taken: new Set(names === "" ? [] : names.split("\n")) };
}

/** Open one face's sealed archive; null where the bytes frame no seal, or the seed or the PersonaGroup differ. */
export function openVeilArchive(atomSeed: Uint8Array, personaGroup: string, sealed: unknown): Uint8Array | null {
  return openVeilNote(atomSeed, personaGroup, sealed)?.archive ?? null;
}

/** What a face's island rest holds of its veil: no note, a note its seed opens, or a note it does not open. */
export type VeilRestReading =
  | { readonly state: "absent" }
  | { readonly state: "opens"; readonly archive: Uint8Array; readonly taken: ReadonlySet<string> }
  | { readonly state: "shut" };

/** Read one face's veil archive from its island's rest. */
export async function readVeilRest(rest: SealedStoreRest, atomSeed: Uint8Array, personaGroup: string): Promise<VeilRestReading> {
  const sealed = await rest.get("own", veilRestName(personaGroup));
  if (sealed === null) return { state: "absent" };
  const note = openVeilNote(atomSeed, personaGroup, sealed);
  return note === null ? { state: "shut" } : { state: "opens", ...note };
}

/**
 * Rest one face's veil archive, and the card it presents, at its island's rest. The archive lands first: a card that
 * rested without the archive behind it would name a prekey no kept archive holds. `taken` names the event landings the hive had
 * taken BEFORE this archive was exported; a landing left off it replays, and one named wrongly would be lost to the start.
 */
export async function restVeilArchive(rest: SealedStoreRest, atomSeed: Uint8Array, personaGroup: string, archive: Uint8Array, card: Uint8Array | null, rng?: RandomProvider, taken: Iterable<string> = []): Promise<void> {
  await rest.put("own", veilRestName(personaGroup), sealVeilArchive(atomSeed, personaGroup, archive, rng, taken));
  if (card !== null && card.length > 0) await rest.put("own", veilCardName(personaGroup), card);
}

/** The card one face's island last rested, public bytes; null where none rests. */
export function readVeilCard(rest: SealedStoreRest, personaGroup: string): Promise<Uint8Array | null> {
  return rest.get("own", veilCardName(personaGroup));
}

/** One Keyhive event at rest: its bytes, the variant its hive read, and the document it scopes to. */
export interface VeilEvent { readonly bytes: Uint8Array; readonly variant: string; readonly island?: string }

const eventsPrefix = (personaGroup: string): string => `veil-events.${groupDigest(personaGroup)}.`;

/** The names of every landing one face rests, sorted. */
export function veilEventLandings(rest: SealedStoreRest, personaGroup: string): Promise<readonly string[]> {
  return rest.list("own", eventsPrefix(personaGroup));
}

/** Rest one landing of a face's events, whole, under a name of its own; answers that name. */
export async function restVeilEvents(rest: SealedStoreRest, atomSeed: Uint8Array, personaGroup: string, events: readonly VeilEvent[], rng: RandomProvider = defaultCryptoProvider): Promise<string> {
  if (events.length === 0) throw new TypeError("veil-rest: a landing holds one event at least");
  const lines = events.map((e) => [e.bytes.length, e.variant, ...(e.island !== undefined ? [e.island] : [])]);
  const body = new Uint8Array(events.reduce((n, e) => n + e.bytes.length, 0));
  let at = 0;
  for (const e of events) { body.set(e.bytes, at); at += e.bytes.length; }
  const sealed = seal(VEIL_EVENTS_SEAL_DOMAIN, atomSeed, personaGroup, [utf8Bytes(JSON.stringify(lines)), body], rng);
  const name = `${eventsPrefix(personaGroup)}${restDigest(sealed)}`;
  await rest.put("own", name, sealed);
  return name;
}

/** The events one landing holds; null where it does not open whole under this seed and PersonaGroup. */
export async function readVeilEvents(rest: SealedStoreRest, atomSeed: Uint8Array, personaGroup: string, name: string): Promise<readonly VeilEvent[] | null> {
  const plain = open(VEIL_EVENTS_SEAL_DOMAIN, atomSeed, personaGroup, await rest.get("own", name));
  const fields = plain === null ? null : readSealedImage(VEIL_EVENTS_SEAL_DOMAIN, plain, 2);
  if (fields === null) return null;
  const lines = JSON.parse(new TextDecoder().decode(fields[0]!)) as [number, string, string?][];
  let at = 0;
  return lines.map(([length, variant, island]) => ({ bytes: fields[1]!.slice(at, at += length), variant, ...(island !== undefined ? { island } : {}) }));
}
