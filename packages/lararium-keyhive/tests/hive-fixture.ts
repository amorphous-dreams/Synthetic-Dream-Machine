/** hive-fixture — real devices for a suite: each stands on a hive resting in memory, grown from a one-byte seed. */
import { buildDeviceDelegation } from "@lararium/mesh/device-delegation";
import { Hive, memoryRest } from "../src/hive.js";
import { foundCircle, type FoundedCircle } from "../src/circle-founding.js";

export const seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);
export const deviceHive = (n: number, archive: Uint8Array | null = null): Promise<Hive> => Hive.open({ seed: async () => seedOf(n), rest: memoryRest(archive) });

/** A device seated in a circle that the card grown from `card` founded. */
export async function deviceInCircle(n: number, card: number = n + 100): Promise<{ hive: Hive; card: Uint8Array; circle: FoundedCircle }> {
  const hive = await deviceHive(n), seed = seedOf(card);
  return { hive, card: seed, circle: await foundCircle(seed, hive) };
}

/** The summons device `n` writes, licensed by the persona root grown from `root`. */
export async function summonsOf(device: Hive, n: number, root: number, hearthTrueName = "") {
  const deviceEdge = await buildDeviceDelegation({ personaRootSeed: seedOf(root), atomSeed: seedOf(n), hearthTrueName, boundEpoch: 0 });
  return { kind: "face-join" as const, contactCard: Buffer.from(await device.card()).toString("base64"), deviceEdge };
}

/** What a seated device does with the grant it reads back: meet the hearth, then hear its seat. */
export async function takeGrant(device: Hive, grant: { readonly founderCard: string; readonly capEvents: readonly string[] }): Promise<void> {
  const bytes = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, "base64"));
  await device.meet(bytes(grant.founderCard));
  await device.hear(grant.capEvents.map(bytes));
}

export const said = (word: string): Uint8Array => new TextEncoder().encode(word);
/** A sealed word as this device reads it; null where it holds no key. */
export async function wordRead(device: Hive, store: string, sealed: Uint8Array): Promise<string | null> {
  const opened = await device.open(store, sealed).catch(() => null);
  return opened && new TextDecoder().decode(opened.plain);
}
