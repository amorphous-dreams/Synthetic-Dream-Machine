/**
 * face-abroad: what a face's devices tell each other about the homes they keep at another person's Nexus, in the face's own sealed
 * record (`selvesRecordOf`).
 *
 * ONE DEVICE ACCEPTS, AND EVERY DEVICE GOES. The device that accepted says where the face went: the Nexus's charter, the consent and
 * the admit the keeper handed back. Each other device then opens a home of its own there and says that home's card here. A device
 * that already sits in the circle seats it and leaves the news for it here. No list of devices travels anywhere else: the gate of
 * the other Nexus meets the homes that dial it, and reads none of this.
 *
 * A DEVICE THAT HOLDS NO ROOT ASKS HERE FOR ITS OWN PASS. The gate there admits the face by its key at that Nexus, and only the root's
 * vessel holds that key. So the device asks for a certificate over a key of its own, and the root's vessel answers beside it while its
 * person unlocks the face. The device then calls that gate by itself.
 *
 * THE COLD KEY OF THAT CIRCLE RESTS HERE, CLOSED TO THE FACE'S CARD. The circle's founding draws the key at random and seals it to
 * the public half of the card's circle key, so any device may keep it and none may wake it. The card typed on any device that
 * stays ends a lost device's seat.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/face-abroad
 */
import { ed25519 } from "@noble/curves/ed25519.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { hexToBytes, utf8Bytes } from "./crypto.js";
import { documentIdOfUrl } from "./document-id.js";
import { CIRCLE_ABROAD_INFO } from "./domains.js";
import { base64ToBytes, bytesToBase64 } from "./keeper-wire.js";
import { PERSONA_NAMESPACE } from "./lar-uris.js";
import { openFromSender, sealToRecipient } from "./sealed-box.js";
import { storedLarRecord } from "./stored-record.js";
import { ownEntry } from "./stored-value.js";

const ABROAD = `${PERSONA_NAMESPACE}/abroad/`;

/** A circle the face founded at a Nexus: its cold key's public name, the archive that key closed on, and its seed sealed to the card. */
export interface CircleAbroad { readonly key: string; readonly archive: string; readonly seed: string }
/** The home one device keeps there: the home's own key, and its card. */
export interface DeviceAbroad { readonly home: string; readonly card: string }
/** The root's answer to one device's ask: the certificate over that device's own key there, and the root's grant of the face's key. */
export interface PassAbroad { readonly certificate: unknown; readonly grant: unknown }
/** What a home needs to hear before it sits in a circle, or after somebody there lost a seat. */
export interface NewsAbroad { readonly home: string; readonly circle: string; readonly events: readonly string[] }

export interface FaceAbroad {
  /** The Nexus's charter, as the text a person carried. */
  readonly charter: string | null;
  /** The consent the face signed, and the admit it got back: each the text its own reader judges. */
  readonly consent: string | null;
  readonly admit:   string | null;
  /** By circle, the smallest name first: two devices that each founded one apart both read the first from then on. */
  readonly circles: ReadonlyMap<string, CircleAbroad>;
  /** By the device's own key in the face. */
  readonly devices: ReadonlyMap<string, DeviceAbroad>;
  readonly news:    readonly NewsAbroad[];
  /** By the device's own key in the face: the certificate request it signed, and the root's answer. */
  readonly asks:    ReadonlyMap<string, unknown>;
  readonly passes:  ReadonlyMap<string, PassAbroad>;
  /** The books this face began at home and shared there, by address: the home there keeps the one copy, so a device that comes later opens that one. */
  readonly books:   ReadonlySet<string>;
}
export const NOWHERE_ABROAD: FaceAbroad = { charter: null, consent: null, admit: null, circles: new Map(), devices: new Map(), news: [], asks: new Map(), passes: new Map(), books: new Set() };

type Said = { readonly [K in "charter" | "consent" | "admit"]?: string };
const strings = (raw: unknown, ...keys: string[]): boolean => typeof raw === "object" && raw !== null && keys.every((key) => typeof (raw as Record<string, unknown>)[key] === "string");
const parsed = (text: string): unknown => { try { return JSON.parse(text); } catch { return null; } };

/** Every Nexus the face went to, by its name. An entry that reads as nothing gets passed by. */
export function facesAbroad(doc: LarDoc | undefined): ReadonlyMap<string, FaceAbroad> {
  type Open = { charter: string | null; consent: string | null; admit: string | null; circles: Map<string, CircleAbroad>; devices: Map<string, DeviceAbroad>; news: NewsAbroad[]; asks: Map<string, unknown>; passes: Map<string, PassAbroad>; books: Set<string> };
  const out = new Map<string, Open>();
  for (const title of Object.keys(doc?.tiddlers ?? {}).filter((one) => one.startsWith(ABROAD)).sort()) {
    const [nexus = "", part = "", id = "", within = ""] = title.slice(ABROAD.length).split("/"), text = tiddlerText(ownEntry(doc!.tiddlers, title));
    if (text === null) continue;
    let at = out.get(nexus);
    if (!at) out.set(nexus, at = { charter: null, consent: null, admit: null, circles: new Map(), devices: new Map(), news: [], asks: new Map(), passes: new Map(), books: new Set() });
    if (part === "charter" || part === "consent" || part === "admit") { at[part] = text; continue; }
    if (part === "book") { at.books.add(text); continue; }
    const raw = parsed(text);
    if (part === "persona-group" && strings(raw, "key", "archive", "seed")) at.circles.set(id, raw as CircleAbroad);
    else if (part === "device" && strings(raw, "home", "card")) at.devices.set(id, raw as DeviceAbroad);
    else if (part === "ask" && raw !== null) at.asks.set(id, raw);
    else if (part === "pass" && typeof raw === "object" && raw !== null && "certificate" in raw && "grant" in raw) at.passes.set(id, raw as PassAbroad);
    else if (part === "news" && Array.isArray(raw)) at.news.push({ home: id, circle: within, events: raw.filter((one): one is string => typeof one === "string") });
  }
  return out;
}

const put = (draft: LarDoc, nexus: string, part: string, text: string): void => {
  const title = `${ABROAD}${nexus}/${part}`;
  if (tiddlerText(ownEntry(draft.tiddlers, title)) !== text) draft.tiddlers[title] = storedLarRecord(title, { text }, nexus);
};
export const sayWayAbroad = (draft: LarDoc, nexus: string, way: Said): void => { for (const [part, text] of Object.entries(way)) if (text !== undefined) put(draft, nexus, part, text); };
export const sayBookAbroad = (draft: LarDoc, nexus: string, url: string): void => { put(draft, nexus, `book/${documentIdOfUrl(url)}`, url); };
export const sayCircleAbroad = (draft: LarDoc, nexus: string, circle: string, { key, archive, seed }: CircleAbroad): void => { put(draft, nexus, `persona-group/${circle}`, JSON.stringify({ key, archive, seed })); };
export const sayDeviceAbroad = (draft: LarDoc, nexus: string, device: string, { home, card }: DeviceAbroad): void => { put(draft, nexus, `device/${device}`, JSON.stringify({ home, card })); };
export const sayNewsAbroad = (draft: LarDoc, nexus: string, { home, circle, events }: NewsAbroad): void => { put(draft, nexus, `news/${home}/${circle}`, JSON.stringify(events)); };
export const sayAskAbroad = (draft: LarDoc, nexus: string, device: string, request: unknown): void => { put(draft, nexus, `ask/${device}`, JSON.stringify(request)); };
export const sayPassAbroad = (draft: LarDoc, nexus: string, device: string, { certificate, grant }: PassAbroad): void => { put(draft, nexus, `pass/${device}`, JSON.stringify({ certificate, grant })); };
/** A device whose seat ended leaves this record too, so no sibling seats it again. */
export function dropDeviceAbroad(draft: LarDoc, nexus: string, device: string): void {
  const home = facesAbroad(draft).get(nexus)?.devices.get(device)?.home;
  for (const part of ["device", "ask", "pass"]) delete draft.tiddlers[`${ABROAD}${nexus}/${part}/${device}`];
  if (home) for (const one of Object.keys(draft.tiddlers)) if (one.startsWith(`${ABROAD}${nexus}/news/${home}/`)) delete draft.tiddlers[one];
}

const PUB = 32, NONCE = 24;
const box = (nexus: string, circle: string) => ({ info: utf8Bytes(CIRCLE_ABROAD_INFO), extraSalt: [utf8Bytes(nexus), hexToBytes(circle)] });
/** Seal a circle's cold seed to the card's circle key, by that key's public name. */
export function closeCircleSeed(seed: Uint8Array, cardCircleKey: string, nexus: string, circle: string): string {
  const { senderEphemeralPub, aeadNonce, ciphertext } = sealToRecipient({ recipientPub: ed25519.utils.toMontgomery(hexToBytes(cardCircleKey.replace(/^0x/i, ""))), plaintext: seed, ...box(nexus, circle) });
  const out = new Uint8Array(PUB + NONCE + ciphertext.length);
  out.set(senderEphemeralPub); out.set(aeadNonce, PUB); out.set(ciphertext, PUB + NONCE);
  return bytesToBase64(out);
}
/** Open it with the card's circle seed; null where another card closed it. The caller zero-fills what comes back. */
export function openCircleSeed(closed: string, cardCircleSeed: Uint8Array, nexus: string, circle: string): Uint8Array | null {
  const raw = base64ToBytes(closed), recipientSecret = ed25519.utils.toMontgomerySecret(cardCircleSeed);
  try { return openFromSender({ recipientSecret, senderEphemeralPub: raw.slice(0, PUB), aeadNonce: raw.slice(PUB, PUB + NONCE), ciphertext: raw.slice(PUB + NONCE), ...box(nexus, circle) }); }
  finally { recipientSecret.fill(0); }
}
