/**
 * joining-hive — a joining device's hive stands before its request leaves, and the answer seats it in the face's circle.
 *
 * EVERY DOCUMENT OF A FACE RESTS SEALED TO ITS CIRCLE, the one that would carry a later ask for a seat included. So the device that
 * answers a join seats the new one in that same act: the request carries the new hive's card, and the answer carries the seat.
 *
 * THE CARD AND THE LANDING SHARE ONE ARCHIVE. A card's prekeys open nothing without the archive that made them, so the archive
 * waits with the pending join, sealed under the new atom's own seed, and the landing starts the hive on it.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/joining-hive
 */
import { base64ToBytes, bytesToBase64 } from "./bytes-base64.js";
import { hiveRestKey, openHiveArchive, sealHiveArchive } from "@lararium/mesh/hive-rest";
import { InMemoryEventStore } from "./event-store.js";
import type { Hive } from "./hive.js";
import { KeyhiveProvider } from "./keyhive-provider.js";
import { homesOf } from "./repo-homes.js";
import type { Repo } from "@lararium/mesh/automerge-repo";

/** What a request carries (`card`), and what waits beside it (`archive`, sealed). Both base64. */
export interface JoiningHive { readonly card: string; readonly archive: string }

/** Mint the hive a new device joins with. The caller zero-fills `atomSeed`. */
export async function mintJoiningHive(atomSeed: Uint8Array): Promise<JoiningHive> {
  const hive = new KeyhiveProvider(), rest = hiveRestKey(atomSeed);
  try {
    await hive.init({ seed: atomSeed, eventStore: new InMemoryEventStore() });
    const card = bytesToBase64(await hive.contactCard());
    return { card, archive: bytesToBase64(sealHiveArchive(rest, await hive.exportArchive())) };
  } finally { rest.fill(0); await hive.dispose(); }
}

/** The archive that waited with the join, opened for its landing. */
export function openJoiningHive(atomSeed: Uint8Array, archive: string): Uint8Array {
  const rest = hiveRestKey(atomSeed);
  try { return openHiveArchive(rest, base64ToBytes(archive)); } finally { rest.fill(0); }
}

/** A request's card names another key than the device it asks for. */
export class JoiningCardRefused extends Error {
  override readonly name = "JoiningCardRefused";
  constructor() { super("joining-card-other-key: the request's card belongs to another key than the device it names, so no seat moves"); }
}

/** Seat a joining device in the circle at `edit`, and answer what it must hear. A device already seated keeps its one seat. */
export async function seatJoiningHive(hive: Pick<Hive, "meet" | "seats" | "seat" | "eventsFor">, ask: { readonly circle: string; readonly card: string; readonly deviceKey: string }): Promise<readonly string[]> {
  const device = ask.deviceKey.toLowerCase();
  if ((await hive.meet(base64ToBytes(ask.card))).toLowerCase().replace(/^0x/, "") !== device) throw new JoiningCardRefused();
  if (!(await hive.seats(ask.circle)).has(device)) await hive.seat(ask.circle, device, "edit");
  return (await hive.eventsFor(device)).map(bytesToBase64);
}

/** The same act by the face's home on this Repo, whose linked peers hear of the seat. */
export async function seatJoiningOn(repo: Repo, face: { readonly key: string; readonly atomSeed: Uint8Array; readonly group: string }, ask: { readonly card: string; readonly deviceKey: string }): Promise<readonly string[]> {
  const { hive, backend } = await homesOf(repo).light(face.key, face.atomSeed, face.group);
  const events = await seatJoiningHive(hive, { circle: face.group, ...ask });
  await backend.news();
  return events;
}
