import { describe, expect, test } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutFloorBag, readFloorIndex, floorManifestBytes, floorManifestCid,
  readFloorManifest, resolveFloor, type FloorManifest,
} from "../src/floor-manifest.js";
import { restFloor } from "./floor-cut-fixture.js";
import { canonText } from "../src/floor-envelope.js";
import { FLOOR_MANIFEST_BLOB_ID, FLOOR_MANIFEST_FORMAT, FLOOR_MANIFEST_MIME } from "../src/floor-manifest.js";

const entries = {
  "lar:///ha.ka.ba/lares/api/probe": { tiddler: { title: "lar:///ha.ka.ba/lares/api/probe", text: "probe" } },
  "lar:///ha.ka.ba/lares/api/second": { tiddler: { title: "lar:///ha.ka.ba/lares/api/second", text: "second" } },
};
const manifest: FloorManifest = { format: "lararium-floor-manifest", engine: "engine", plugins: "f".repeat(64), records: { lararium: "b".repeat(64), ledger: "a".repeat(64), sdm: "c".repeat(64) } };

describe("floor manifest and record indexes", () => {
  test("cuts one canonical index per bag whatever the entry order, and refuses a key/title split", () => {
    const a = cutFloorBag(entries), b = cutFloorBag(Object.fromEntries(Object.entries(entries).reverse()));
    expect(a.index.bytes).toEqual(b.index.bytes); expect(a.index.cid).toBe(b.index.cid);
    expect(JSON.parse(new TextDecoder().decode(a.index.bytes))).toMatchObject({ format: "lararium-floor-index" });
    expect(a.envelopes.map((e) => e.cid)).toEqual(b.envelopes.map((e) => e.cid));
    expect(() => cutFloorBag({ wrong: entries["lar:///ha.ka.ba/lares/api/probe"]! })).toThrow();
  });
  test("an index reads back by its CID and never throws on malformed bytes", () => {
    const { index } = cutFloorBag(entries);
    expect(Object.keys((readFloorIndex(index.bytes, index.cid) as { index: object }).index).sort()).toEqual(Object.keys(entries).sort());
    const flipped = index.bytes.slice(); flipped[0]! ^= 1;
    expect(readFloorIndex(flipped, index.cid)).toMatchObject({ refusal: "floor-index-cid-mismatch" });
    // Garbage under its OWN cid passes the rehash and fails the read: malformed, never a mismatch.
    const garbage = new Uint8Array([1, 2, 3]);
    expect(readFloorIndex(garbage, sha256HexBytesSync(garbage))).toMatchObject({ refusal: "floor-index-malformed" });
    expect(readFloorIndex(garbage, "0".repeat(64))).toMatchObject({ refusal: "floor-index-cid-mismatch" });
  });
  test("★ the manifest encodes as its index and envelopes encode — one canonical encoding, keys sorted at every depth ★", () => {
    const text = new TextDecoder().decode(floorManifestBytes(manifest));
    expect(text).toBe(canonText(manifest));
    expect(text.startsWith('{"engine":')).toBe(true);
    // The fixed-order spelling (format first) reads as other bytes, so it refuses.
    const fixedOrder = JSON.stringify({ format: manifest.format, engine: manifest.engine, plugins: manifest.plugins, records: manifest.records });
    expect(readFloorManifest(new TextEncoder().encode(fixedOrder))).toMatchObject({ refusal: "floor-manifest-malformed" });
  });
  test("one word names the manifest's shape: its format, its mime and its seed blob id all read floor-manifest", () => {
    expect(FLOOR_MANIFEST_FORMAT).toBe("lararium-floor-manifest");
    expect(FLOOR_MANIFEST_BLOB_ID).toBe("floor-manifest");
    expect(FLOOR_MANIFEST_MIME).toBe("application/vnd.lararium.floor-manifest+json");
  });
  test("round-trips canonical manifest bytes and names each refusal", () => {
    const bytes = floorManifestBytes(manifest);
    expect(readFloorManifest(bytes)).toEqual({ manifest }); expect(floorManifestCid(manifest)).toMatch(/^[0-9a-f]{64}$/);
    const cases = [
      ['{"format":"unknown"}', "floor-manifest-format"],
      ['{"format":"lararium-floor-manifest"}', "floor-manifest-malformed"],
      // A house canon without the system canon reads malformed: ledger and lararium stand in every floor.
      [JSON.stringify({ ...manifest, records: { sdm: "c".repeat(64) } }), "floor-manifest-malformed"],
      // Unsorted slugs differ from the canonical bytes.
      [JSON.stringify({ ...manifest, records: { sdm: "c".repeat(64), ledger: "a".repeat(64), lararium: "b".repeat(64) } }), "floor-manifest-malformed"],
      // A slug that spells no bag.
      [JSON.stringify({ ...manifest, records: { ...manifest.records, "../x": "d".repeat(64) } }), "floor-manifest-malformed"],
      // An index CID that names no blob.
      [JSON.stringify({ ...manifest, records: { ...manifest.records, sdm: "not-a-cid" } }), "floor-manifest-malformed"],
      [JSON.stringify({ ...manifest, extra: "x" }), "floor-manifest-malformed"],
      [new TextDecoder().decode(bytes).replaceAll(",", ", "), "floor-manifest-malformed"],
      [JSON.stringify(Object.fromEntries(Object.entries(manifest).reverse())), "floor-manifest-malformed"],
      // A control character the encoder would refuse, spelled by hand in the canonical order.
      [new TextDecoder().decode(bytes).replace('"engine":"engine"', '"engine":"bad\\u0001value"'), "floor-manifest-malformed"],
    ] as const;
    expect(() => floorManifestBytes({ ...manifest, engine: "bad\u0001value" })).toThrow();
    for (const [text, refusal] of cases) expect(readFloorManifest(new TextEncoder().encode(text))).toMatchObject({ refusal });
  });
  test("a format with a counter suffix refuses by the shape it lacks, and the refusal names no version", () => {
    for (const format of ["lararium-floor/v1", "lararium-floor/v2"]) {
      const text = JSON.stringify({ format, engine: "engine", plugins: "f".repeat(64), records: manifest.records });
      const read = readFloorManifest(new TextEncoder().encode(text));
      expect(read).toMatchObject({ refusal: "floor-manifest-format" });
      const reason = "reason" in read ? read.reason : "";
      expect(reason).toMatch(/lacks the floor shape/);
      expect(reason.replace(JSON.stringify(format), "")).not.toMatch(/\/v\d/);
      expect(() => floorManifestBytes({ ...manifest, format } as unknown as FloorManifest)).toThrow(/lacks the floor shape/);
    }
  });
  test("resolves a floor by its indexes and envelopes, naming a pending envelope and corrupt content", async () => {
    const sdmEntries = { "lar:///ha.ka.ba/sdm/probe": { tiddler: { title: "lar:///ha.ka.ba/sdm/probe", text: "sdm" } } };
    const map = new Map<string, Uint8Array>();
    const cut = restFloor(map, { engine: "engine", plugins: "f".repeat(64), bags: { ledger: entries, lararium: {}, sdm: sdmEntries } });
    const read = (key: string) => Promise.resolve(map.get(key) ?? null);
    // One bag per house-canon slug: sdm reads beside the system canon, every record opened from its own envelope.
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ entries: { ledger: entries, lararium: {}, sdm: sdmEntries } });
    const envelope = cut.bags["sdm"]!.envelopes[0]!;
    map.delete(envelope.cid);
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining("lar:///ha.ka.ba/sdm/probe") });
    map.set(envelope.cid, Uint8Array.of(9));
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ refusal: "floor-envelope-cid-mismatch" });
    map.set(envelope.cid, envelope.bytes);
    expect(await resolveFloor(cut.manifestCid, async () => null)).toMatchObject({ refusal: "floor-absent" });
    map.set(cut.bags["ledger"]!.index.cid, Uint8Array.of(9));
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ refusal: "floor-index-cid-mismatch" });
  });
});

describe("a reader that gathers", () => {
  test("one ask names every page of every bag, ahead of the first read, and what nobody held gets asked by no read", async () => {
    const other = { "lar:///ha.ka.ba/lares/api/third": { tiddler: { title: "lar:///ha.ka.ba/lares/api/third", text: "third" } } };
    const cas = new Map<string, Uint8Array>(), cut = restFloor(cas, { bags: { lararium: entries, ledger: other }, engine: "engine", plugins: "f".repeat(64) });
    const pages = [...cut.bags["lararium"]!.envelopes, ...cut.bags["ledger"]!.envelopes].map(({ cid }) => cid), lacks = cut.bags["ledger"]!.envelopes[0]!.cid;
    const asks: (readonly string[])[] = [], reads: string[] = [];
    const reader = Object.assign(async (cid: string) => { if (pages.includes(cid)) reads.push(cid); return cas.get(cid) ?? null; },
      { gather: async (cids: readonly string[]) => { expect(reads).toEqual([]); asks.push(cids); return new Set([lacks]); } });
    const floor = await resolveFloor(cut.manifestCid, reader, { partial: true });
    expect(asks.map((cids) => [...cids].sort())).toEqual([[...pages].sort()]);
    expect(reads.sort()).toEqual(pages.filter((cid) => cid !== lacks).sort());
    expect("bags" in floor && floor.bags["ledger"]!.arriving?.titles).toEqual(Object.keys(other));
    expect("bags" in floor && floor.bags["ledger"]!.arriving, "nobody answered to the end, so it still travels").not.toHaveProperty("lacked");
    const told = await resolveFloor(cut.manifestCid, Object.assign(async (cid: string) => cas.get(cid) ?? null, { gather: async () => new Set([lacks]), lacked: (cid: string) => cid === lacks }), { partial: true });
    expect("bags" in told && told.bags["ledger"]!.arriving?.lacked).toEqual(Object.keys(other));
  });
});
