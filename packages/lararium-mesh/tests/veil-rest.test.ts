/**
 * veil-rest — a face's veil archive rests in its island's custody, sealed under the key its atom seed derives there.
 *
 *   V1  the seal opens under the face's own seed and PersonaGroup, and under no other seed or group.
 *   V2  the rest carries no archive byte in the clear, and a reading names absent, opens or shut.
 *   V3  the latest write replaces; the card rests beside the archive in the clear (public bytes).
 *   V4  no island manifest field carries a veil archive: the daemon's auth names none, nor does a joined face's.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol
 */
import { describe, expect, test } from "vitest";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "../src/island-protocol/manifest.js";
import { memorySealedStoreRest } from "../src/sealed-store-rest.js";
import { VEIL_REST_MAGIC, openVeilArchive, readVeilCard, readVeilRest, restVeilArchive, sealVeilArchive, veilCardName, veilRestName } from "../src/veil-rest.js";

type DaemonAuth = NonNullable<IslandMsg_Manifest["daemonAuth"]>;
/** The keys naming a veil archive, in either case of its first letter. */
type VeilKeys<T> = Extract<keyof T, `${string}${"v" | "V"}eilArchive${string}`>;
/** The keys whose value carries bytes. */
type BytesKeys<T> = { [K in keyof T]-?: NonNullable<T[K]> extends Uint8Array ? K : never }[keyof T];

const seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);
const holds = (hay: Uint8Array, needle: Uint8Array): boolean => Buffer.from(hay).includes(Buffer.from(needle));
const ARCHIVE = bytesOf("PREKEY-SECRET-archive-bytes-SEARCH-ME");

describe("veil-rest", () => {
  test("V1 — the seal opens under the face's own seed and PersonaGroup alone", () => {
    const sealed = sealVeilArchive(seedOf(1), "group-a", ARCHIVE);
    expect(openVeilArchive(seedOf(1), "group-a", sealed)).toEqual(ARCHIVE);
    expect(openVeilArchive(seedOf(2), "group-a", sealed)).toBeNull();
    expect(openVeilArchive(seedOf(1), "group-b", sealed)).toBeNull();
    const torn = Uint8Array.from(sealed); torn[torn.length - 1]! ^= 1;
    expect(openVeilArchive(seedOf(1), "group-a", torn)).toBeNull();
    expect(openVeilArchive(seedOf(1), "group-a", ARCHIVE)).toBeNull();
    // Two seals of one archive differ (a fresh nonce each), and both open.
    const again = sealVeilArchive(seedOf(1), "group-a", ARCHIVE);
    expect(Buffer.from(again).equals(Buffer.from(sealed))).toBe(false);
    expect(openVeilArchive(seedOf(1), "group-a", again)).toEqual(ARCHIVE);
  });

  test("V2 — the rest holds no archive byte in the clear; a reading names absent, opens or shut", async () => {
    const rest = memorySealedStoreRest();
    expect(await readVeilRest(rest, seedOf(1), "group-a")).toEqual({ state: "absent" });
    await restVeilArchive(rest, seedOf(1), "group-a", ARCHIVE, null);
    const resting = (await rest.get("own", veilRestName("group-a")))!;
    expect(veilRestName("group-a")).toMatch(/^veil\.[0-9a-f]{32}$/);
    expect(resting.subarray(0, VEIL_REST_MAGIC.length)).toEqual(VEIL_REST_MAGIC);
    expect(holds(resting, bytesOf("SEARCH-ME"))).toBe(false);
    // CONTROL: the same hunt finds the text in the plain archive.
    expect(holds(ARCHIVE, bytesOf("SEARCH-ME"))).toBe(true);
    expect(await readVeilRest(rest, seedOf(1), "group-a")).toEqual({ state: "opens", archive: ARCHIVE, taken: new Set() });
    expect(await readVeilRest(rest, seedOf(2), "group-a")).toEqual({ state: "shut" });
    // A rest that names no card leaves none.
    expect(await readVeilCard(rest, "group-a")).toBeNull();
  });

  test("V3 — the latest write replaces, and the card rests beside it in the clear", async () => {
    const rest = memorySealedStoreRest();
    await restVeilArchive(rest, seedOf(1), "group-a", ARCHIVE, bytesOf("card-1"));
    const later = bytesOf("the archive after the next card");
    await restVeilArchive(rest, seedOf(1), "group-a", later, bytesOf("card-2"));
    expect(await readVeilRest(rest, seedOf(1), "group-a")).toEqual({ state: "opens", archive: later, taken: new Set() });
    expect(await readVeilCard(rest, "group-a")).toEqual(bytesOf("card-2"));
    // Each face rests under its own names: another face's notes stand apart.
    await restVeilArchive(rest, seedOf(3), "group-c", ARCHIVE, bytesOf("card-c"));
    expect(veilRestName("group-a")).not.toBe(veilRestName("group-c"));
    expect(veilCardName("group-a")).not.toBe(veilRestName("group-a"));
    expect(await readVeilRest(rest, seedOf(1), "group-a")).toEqual({ state: "opens", archive: later, taken: new Set() });
    expect([...await rest.list("own")].sort()).toEqual([veilCardName("group-a"), veilCardName("group-c"), veilRestName("group-a"), veilRestName("group-c")].sort());
  });

  // V4 reads the manifest's own types, so `typecheck:tests` (tools/typecheck-tests-witness.sh) turns red on a breach.
  test("V4 — no island manifest field carries a veil archive", () => {
    const noVeilKey: VeilKeys<IslandMsg_Manifest> | VeilKeys<DaemonAuth> | VeilKeys<JoinedFaceAuth> extends never ? true : false = true;
    // The daemon's auth carries one byte field, the outbox key, and no other.
    const outboxAlone: [BytesKeys<DaemonAuth>] extends ["outboxKey"] ? (["outboxKey"] extends [BytesKeys<DaemonAuth>] ? true : false) : false = true;
    expect([noVeilKey, outboxAlone]).toEqual([true, true]);
  });
});
