/**
 * checkpoint-seal: a value sealed under a key grown from one face's atom seed, for one named purpose.
 *
 * The purpose (`domain`) enters both the key and the sealed bytes, so a value sealed for one purpose opens for no other. A founding or
 * admit keeps its checkpoint this way, and a face's issued operations rest this way on its own plane (`face-operation-record`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/checkpoint-seal
 */
import { base64ToBytes, bytesToBase64 } from "./bytes-base64.js";
import { FACE_CHECKPOINT_INFO } from "@lararium/mesh/domains";

async function checkpointKey(seed: Uint8Array, domain: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", Uint8Array.from(seed), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(domain) },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

export async function sealCheckpoint(value: unknown, seed: Uint8Array, domain: string = FACE_CHECKPOINT_INFO): Promise<string> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: new TextEncoder().encode(domain) }, await checkpointKey(seed, domain), plaintext));
  return JSON.stringify({ nonce: bytesToBase64(nonce), data: bytesToBase64(data) });
}

export async function openCheckpoint<T>(text: string, seed: Uint8Array, domain: string = FACE_CHECKPOINT_INFO): Promise<T> {
  try {
    const sealed = JSON.parse(text) as { nonce: string; data: string };
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Uint8Array.from(base64ToBytes(sealed.nonce)), additionalData: new TextEncoder().encode(domain) }, await checkpointKey(seed, domain), Uint8Array.from(base64ToBytes(sealed.data)));
    return JSON.parse(new TextDecoder().decode(plaintext)) as T;
  } catch { throw new Error("[ceremony] checkpoint does not open for this atom"); }
}
