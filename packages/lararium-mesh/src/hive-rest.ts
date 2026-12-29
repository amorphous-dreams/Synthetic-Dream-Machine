/**
 * hive-rest — the seal a hive's one archive rests under, and the format byte every hive image opens on.
 *
 * The archive holds every secret its hive knows. It rests under a key grown from the hive's own seed, so a copied file opens for
 * no one who lacks the seed. An image opens on one format byte: a reader that meets another byte refuses by name and touches
 * nothing, and a later build reads this one's images by that same byte.
 *
 * The seal shows an altered image and another hive's image. It shows no OLDER image of the same hive: whoever may write the rest
 * may put an earlier archive back.
 *
 * Pure: no I/O, no clock, no log. The caller zero-fills the key.
 */
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { defaultCryptoProvider, utf8Bytes, type RandomProvider } from "./crypto.js";
import { HIVE_REST_INFO, NEXUS_CIRCLE_INFO, NEXUS_HOME_INFO } from "./domains.js";

/** The one format this build writes. */
export const HIVE_FORMAT = 1;
const NONCE = 24;

/** An image in a format this build does not read, or one that fails its seal. */
export class HiveRefused extends Error { override readonly name = "HiveRefused"; }

export function hiveFramed(body: Uint8Array): Uint8Array {
  const out = new Uint8Array(1 + body.length);
  out[0] = HIVE_FORMAT; out.set(body, 1);
  return out;
}

export function hiveUnframed(image: Uint8Array, what: string): Uint8Array {
  if (image[0] !== HIVE_FORMAT) throw new HiveRefused(`hive-format-unknown: ${what} opens on format ${image[0] ?? "none"}, and this build reads ${HIVE_FORMAT}`);
  return image.subarray(1);
}

export function hiveRestKey(seed: Uint8Array): Uint8Array {
  return hkdf(sha256, seed, new Uint8Array(0), utf8Bytes(HIVE_REST_INFO), 32);
}

/** The seed of the home a device keeps at one Nexus, grown one way from the device's own. The caller zero-fills it. */
export function nexusHomeSeed(atomSeed: Uint8Array, nexus: string): Uint8Array { return hkdf(sha256, atomSeed, utf8Bytes(nexus), utf8Bytes(NEXUS_HOME_INFO), 32); }
/** The cold key that founds that home's circle. The caller zero-fills it. */
export function nexusCircleSeed(homeSeed: Uint8Array): Uint8Array { return hkdf(sha256, homeSeed, new Uint8Array(0), utf8Bytes(NEXUS_CIRCLE_INFO), 32); }

export function sealHiveArchive(key: Uint8Array, archive: Uint8Array, rng: RandomProvider = defaultCryptoProvider): Uint8Array {
  const nonce = new Uint8Array(NONCE);
  rng.getRandomValues(nonce);
  const closed = xchacha20poly1305(key, nonce, Uint8Array.of(HIVE_FORMAT)).encrypt(archive), body = new Uint8Array(NONCE + closed.length);
  body.set(nonce); body.set(closed, NONCE);
  return hiveFramed(body);
}

export function openHiveArchive(key: Uint8Array, rest: Uint8Array): Uint8Array {
  const body = hiveUnframed(rest, "the archive");
  try { return xchacha20poly1305(key, body.subarray(0, NONCE), Uint8Array.of(HIVE_FORMAT)).decrypt(body.subarray(NONCE)); }
  catch { throw new HiveRefused("hive-rest-unopened: the archive refuses this seed: another hive's rest, or altered bytes"); }
}
