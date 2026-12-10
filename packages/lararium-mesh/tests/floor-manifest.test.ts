import { describe, expect, test } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutFloorSnapshot, openFloorSnapshot, floorManifestBytes, floorManifestCid,
  readFloorManifest, resolveFloor, type FloorManifest,
} from "../src/floor-manifest.js";
import { restFloor } from "./floor-cut-fixture.js";

const rows = {
  "lar:///ha.ka.ba/lares/api/probe": { tiddler: { title: "lar:///ha.ka.ba/lares/api/probe", text: "probe" } },
  "lar:///ha.ka.ba/lares/api/second": { tiddler: { title: "lar:///ha.ka.ba/lares/api/second", text: "second" } },
};
const manifest: FloorManifest = { format: "lararium-floor", engine: "engine", plugins: "f".repeat(64), snapshots: { lararium: "b".repeat(64), lares: "a".repeat(64), sdm: "c".repeat(64) } };

describe("floor manifest and snapshots", () => {
  test("cuts canonical history-free snapshots and refuses a key/title split", () => {
    const a = cutFloorSnapshot(rows), b = cutFloorSnapshot(Object.fromEntries(Object.entries(rows).reverse()));
    // The plain form (`floor-names-the-body.test.ts`): no engine save stands in a snapshot cut now.
    expect(a.bytes).toEqual(b.bytes); expect(a.cid).toBe(b.cid); expect(JSON.parse(new TextDecoder().decode(a.bytes))).toMatchObject({ format: "lararium-floor-snapshot" });
    expect(() => cutFloorSnapshot({ wrong: rows["lar:///ha.ka.ba/lares/api/probe"]! })).toThrow();
  });
  test("opens, checks the CID before parsing, and never throws on malformed bytes", () => {
    const cut = cutFloorSnapshot(rows);
    expect(openFloorSnapshot(cut.bytes, cut.cid)).toEqual({ rows });
    const flipped = cut.bytes.slice(); flipped[0]! ^= 1;
    expect(openFloorSnapshot(flipped, cut.cid)).toMatchObject({ refusal: "floor-snapshot-cid-mismatch" });
    // Garbage under its OWN cid passes the rehash and fails the load: malformed, never a mismatch.
    const garbage = new Uint8Array([1, 2, 3]);
    expect(openFloorSnapshot(garbage, sha256HexBytesSync(garbage))).toMatchObject({ refusal: "floor-snapshot-malformed" });
    expect(openFloorSnapshot(garbage, "0".repeat(64))).toMatchObject({ refusal: "floor-snapshot-cid-mismatch" });
  });
  test("round-trips canonical manifest bytes and names each refusal", () => {
    const bytes = floorManifestBytes(manifest);
    expect(readFloorManifest(bytes)).toEqual({ manifest }); expect(floorManifestCid(manifest)).toMatch(/^[0-9a-f]{64}$/);
    const cases = [
      ['{"format":"unknown"}', "floor-manifest-format"],
      ['{"format":"lararium-floor"}', "floor-manifest-malformed"],
      // A house canon without the system canon reads malformed: lares and lararium stand in every floor.
      [JSON.stringify({ ...manifest, snapshots: { sdm: "c".repeat(64) } }), "floor-manifest-malformed"],
      // Unsorted slugs differ from the canonical bytes.
      [JSON.stringify({ ...manifest, snapshots: { sdm: "c".repeat(64), lares: "a".repeat(64), lararium: "b".repeat(64) } }), "floor-manifest-malformed"],
      // A slug that spells no bag.
      [JSON.stringify({ ...manifest, snapshots: { ...manifest.snapshots, "../x": "d".repeat(64) } }), "floor-manifest-malformed"],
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
      const text = JSON.stringify({ format, engine: "engine", plugins: "f".repeat(64), snapshots: manifest.snapshots });
      const read = readFloorManifest(new TextEncoder().encode(text));
      expect(read).toMatchObject({ refusal: "floor-manifest-format" });
      const reason = "reason" in read ? read.reason : "";
      expect(reason).toMatch(/lacks the floor shape/);
      expect(reason.replace(JSON.stringify(format), "")).not.toMatch(/\/v\d/);
      expect(() => floorManifestBytes({ ...manifest, format } as unknown as FloorManifest)).toThrow(/lacks the floor shape/);
    }
  });
  test("resolves a floor by its indexes and envelopes, naming an unnamed index, a pending envelope and corrupt content", async () => {
    const sdmRows = { "lar:///ha.ka.ba/sdm/probe": { tiddler: { title: "lar:///ha.ka.ba/sdm/probe", text: "sdm" } } };
    const map = new Map<string, Uint8Array>();
    const cut = restFloor(map, { engine: "engine", plugins: "f".repeat(64), bags: { lares: rows, lararium: {}, sdm: sdmRows } });
    const read = (key: string) => Promise.resolve(map.get(key) ?? null);
    // One bag per house-canon slug: sdm reads beside the system canon, every record opened from its own envelope.
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ rows: { lares: rows, lararium: {}, sdm: sdmRows } });
    const envelope = cut.snapshots["sdm"]!.envelopes[0]!;
    map.delete(envelope.cid);
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining("lar:///ha.ka.ba/sdm/probe") });
    map.set(envelope.cid, Uint8Array.of(9));
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ refusal: "floor-envelope-cid-mismatch" });
    map.set(envelope.cid, envelope.bytes);
    expect(await resolveFloor(cut.manifestCid, async () => null)).toMatchObject({ refusal: "floor-absent" });
    map.set(cut.snapshots["lares"]!.index.cid, Uint8Array.of(9));
    expect(await resolveFloor(cut.manifestCid, read)).toMatchObject({ refusal: "floor-index-cid-mismatch" });
    // A manifest that names no index refuses: no snapshot stands in on the mount road.
    const { records: _records, ...bare } = cut.manifest;
    map.set(floorManifestCid(bare), floorManifestBytes(bare));
    expect(await resolveFloor(floorManifestCid(bare), read)).toMatchObject({ refusal: "floor-index-unnamed" });
  });
});
