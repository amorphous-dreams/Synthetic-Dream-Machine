/**
 * THE CENSUS RIDES ITS OWN BLOB (island-hunt, ruling on #25's fork). The per-body digests leave the manifest for their own
 * content-addressed blob, spelled in the snapshot's canonical plain encoding; the manifest names that blob by CID beside each
 * snapshot's CID and record count, so it returns to its small size and a peer fetches a census only when its CID moves.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutFloor, cutFloorSnapshot, floorBlobCids, floorManifestBytes, readFloorCensus, readFloorManifest,
  FLOOR_CENSUS_FORMAT, type FloorManifest,
} from "../src/floor-manifest.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b";
const rowA = { tiddler: { title: A, text: "alpha" } } as unknown as LarTiddlerRecord;
const rowB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const enc = (s: string) => new TextEncoder().encode(s);
const prior: FloorManifest = { format: "lararium-floor", engine: "engine", plugins: "f".repeat(64), snapshots: { lararium: "b".repeat(64), lares: "a".repeat(64) } };

describe("the census rides its own blob", () => {
  it("a cut spells its census as its own canonical blob, and the CID names those bytes", () => {
    const cut = cutFloorSnapshot({ [B]: rowB, [A]: rowA });
    const spelled = `{"bodies":{"${A}":"${floorEnvelopeCid(rowA)}","${B}":"${floorEnvelopeCid(rowB)}"},"format":"${FLOOR_CENSUS_FORMAT}"}`;
    expect(FLOOR_CENSUS_FORMAT).toBe("lararium-floor-census");
    expect(new TextDecoder().decode(cut.census!.bytes)).toBe(spelled);
    expect(cut.census).toMatchObject({ cid: sha256HexBytesSync(enc(spelled)), rows: 2 });
    expect(readFloorCensus(cut.census!.bytes, cut.census!.cid)).toEqual({ bodies: { [A]: floorEnvelopeCid(rowA), [B]: floorEnvelopeCid(rowB) } });
  });

  it("the manifest names each census by CID and count, and carries no body digest", () => {
    const first = cutFloor({ bags: { lares: { [A]: rowA, [B]: rowB }, lararium: {} }, engine: "engine", plugins: "f".repeat(64) });
    const lares = first.snapshots["lares"]!.census!, lararium = first.snapshots["lararium"]!.census!;
    expect(first.manifest.census).toEqual({ lararium: { bodies: lararium.cid, rows: 0 }, lares: { bodies: lares.cid, rows: 2 } });
    const text = new TextDecoder().decode(first.manifestBytes);
    expect(text).not.toContain(floorEnvelopeCid(rowA));
    expect(text).not.toContain(A);
    expect(readFloorManifest(first.manifestBytes)).toEqual({ manifest: first.manifest });
    // An unmoved slug cuts the same census CID, so a peer holding it fetches nothing.
    const second = cutFloor({ bags: { lares: { [A]: rowA, [B]: rowB }, lararium: { [B]: rowB } }, engine: "engine", plugins: "f".repeat(64) });
    expect(second.manifest.census!["lares"]).toEqual(first.manifest.census!["lares"]);
    expect(second.manifest.census!["lararium"]).not.toEqual(first.manifest.census!["lararium"]);
  });

  it("floorBlobCids names each census blob beside its snapshot, so a pin stages it", () => {
    const cut = cutFloor({ bags: { lares: { [A]: rowA }, lararium: {} }, engine: "engine", plugins: "f".repeat(64) });
    const cids = floorBlobCids(cut.manifestCid, cut.manifest);
    expect(cids).toContain(cut.snapshots["lares"]!.census!.cid);
    expect(cids).toContain(cut.snapshots["lararium"]!.census!.cid);
  });

  it("refuses a census whose bytes fail their CID, spell non-canonically or carry a prototype key; a manifest naming no census CID refuses", () => {
    const { census } = cutFloorSnapshot({ [A]: rowA });
    expect(readFloorCensus(census!.bytes, "0".repeat(64))).toMatchObject({ refusal: "floor-census-cid-mismatch" });
    const loose = enc(new TextDecoder().decode(census!.bytes).replace('{"bodies"', '{ "bodies"'));
    expect(readFloorCensus(loose, sha256HexBytesSync(loose))).toMatchObject({ refusal: "floor-census-malformed" });
    const proto = enc(`{"bodies":{"__proto__":"${"a".repeat(64)}"},"format":"lararium-floor-census"}`);
    expect(readFloorCensus(proto, sha256HexBytesSync(proto))).toMatchObject({ refusal: "floor-census-malformed" });
    const inline = { ...prior, census: { lares: { rows: 1, bodies: { [A]: "a".repeat(64) } } } } as unknown as FloorManifest;
    expect(() => floorManifestBytes(inline)).toThrow(/census/);
  });
});
