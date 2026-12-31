/**
 * hive-rest — the seal a hive's one archive rests under, and the mark each hive image opens on.
 *
 * The archive holds every secret its hive knows. It rests under a key grown from the hive's own seed, so a copied file opens for
 * no one who lacks the seed. An image opens on the mark of its own form: a reader that meets another mark refuses by name and touches
 * nothing. A changed form takes a new name, and the mark tells a later build which form it met.
 *
 * The seal shows an altered image and another hive's image. It shows no OLDER image of the same hive: whoever may write the rest
 * may put an earlier archive back.
 *
 * Pure: no I/O, no clock, no log. The caller zero-fills the key.
 */
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { defaultCryptoProvider, hex, utf8Bytes, type RandomProvider } from "./crypto.js";
import { HIVE_ARCHIVE_DOMAIN, HIVE_REST_INFO, NEXUS_HOME_INFO, PIECE_TALK_DOMAIN, PUBLIC_WORD_DOMAIN, SEALED_WORD_DOMAIN } from "./domains.js";
import { FORMAT_MARK_LENGTH, formatMark } from "./format-mark.js";

const NONCE = 24;

/** An image in a format this build does not read, or one that fails its seal. */
export class HiveRefused extends Error { override readonly name = "HiveRefused"; }

/** The four things that open on a mark of their own (`format-mark`): the word a reader sees in a refusal, and the form's name. */
export const HIVE_FORMS = {
  archive: ["the archive", formatMark(HIVE_ARCHIVE_DOMAIN)],
  sealed: ["a sealed word", formatMark(SEALED_WORD_DOMAIN)],
  open: ["a public word", formatMark(PUBLIC_WORD_DOMAIN)],
  talk: ["a peer's message", formatMark(PIECE_TALK_DOMAIN)],
} as const satisfies Record<string, readonly [string, Uint8Array]>;
export type HiveForm = keyof typeof HIVE_FORMS;

const opensOn = (image: Uint8Array, mark: Uint8Array): boolean => image.length >= mark.length && mark.every((byte, i) => image[i] === byte);

export function hiveFramed(form: HiveForm, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(FORMAT_MARK_LENGTH + body.length);
  out.set(HIVE_FORMS[form][1]); out.set(body, FORMAT_MARK_LENGTH);
  return out;
}

export function hiveUnframed(form: HiveForm, image: Uint8Array): Uint8Array {
  const [what, mark] = HIVE_FORMS[form], met = image.subarray(0, FORMAT_MARK_LENGTH);
  if (!opensOn(image, mark)) {
    const other = Object.values(HIVE_FORMS).find(([, known]) => opensOn(image, known));
    throw new HiveRefused(`hive-format-unknown: ${what} opens on ${met.length === 0 ? "nothing" : hex(met)}${other ? `, the mark of ${other[0]}` : ""}, and this build reads ${hex(mark)} there`);
  }
  return image.subarray(FORMAT_MARK_LENGTH);
}

export function hiveRestKey(seed: Uint8Array): Uint8Array {
  return hkdf(sha256, seed, new Uint8Array(0), utf8Bytes(HIVE_REST_INFO), 32);
}

/** The seed of the home a device keeps at one Nexus, grown one way from the device's own. The caller zero-fills it. */
export function nexusHomeSeed(atomSeed: Uint8Array, nexus: string): Uint8Array { return hkdf(sha256, atomSeed, utf8Bytes(nexus), utf8Bytes(NEXUS_HOME_INFO), 32); }

export function sealHiveArchive(key: Uint8Array, archive: Uint8Array, rng: RandomProvider = defaultCryptoProvider): Uint8Array {
  const nonce = new Uint8Array(NONCE);
  rng.getRandomValues(nonce);
  const closed = xchacha20poly1305(key, nonce, HIVE_FORMS.archive[1]).encrypt(archive), body = new Uint8Array(NONCE + closed.length);
  body.set(nonce); body.set(closed, NONCE);
  return hiveFramed("archive", body);
}

export function openHiveArchive(key: Uint8Array, rest: Uint8Array): Uint8Array {
  const body = hiveUnframed("archive", rest);
  try { return xchacha20poly1305(key, body.subarray(0, NONCE), HIVE_FORMS.archive[1]).decrypt(body.subarray(NONCE)); }
  catch { throw new HiveRefused("hive-rest-unopened: the archive refuses this seed: another hive's rest, or altered bytes"); }
}
