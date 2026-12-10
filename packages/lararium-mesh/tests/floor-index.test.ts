/**
 * THE FLOOR INDEXES ITS RECORDS (floor-design §18 G1, G3). One assembly (`cutFloor`) names, per bag, a record index beside the
 * snapshot and census: title -> {envelope CID, fields less text}. The index agrees with the census, carries no body, and the
 * manifest names it under `records`; identical records cut identical envelope CIDs whatever the code fields.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutCanonFloor, cutFloor, floorBlobCids, floorCutMembers, readFloorCensus, readFloorIndex, readFloorManifest,
  FLOOR_INDEX_FORMAT,
} from "../src/floor-manifest.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b", P = "$:/plugins/t/p";
const rowA = { tiddler: { title: A, text: "alpha", tags: ["x", "y"], type: "text/vnd.tiddlywiki" } } as unknown as LarTiddlerRecord;
const rowB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const rowP = { tiddler: { title: P, text: '{ "tiddlers":  {} }', "plugin-type": "plugin", type: "application/json" } } as unknown as LarTiddlerRecord;
const bags = { lares: { [A]: rowA, [P]: rowP }, lararium: { [B]: rowB } };
const enc = (s: string) => new TextEncoder().encode(s);

describe("the floor indexes its records", () => {
  it("each bag's index maps title to envelope CID and fields less text, in canonical bytes the manifest names", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.snapshots["lares"]!.index;
    const read = readFloorIndex(index.bytes, index.cid);
    if ("refusal" in read) throw new Error(read.reason);
    expect(read.index[A]).toEqual({ cid: floorEnvelopeCid(rowA), fields: { title: A, tags: ["x", "y"], type: "text/vnd.tiddlywiki" } });
    expect(read.index[P]!.fields).toEqual({ title: P, "plugin-type": "plugin", type: "application/json" });
    expect(new TextDecoder().decode(index.bytes).startsWith(`{"format":"${FLOOR_INDEX_FORMAT}"`)).toBe(true);
    expect(cut.manifest.records).toEqual({ lararium: cut.snapshots["lararium"]!.index.cid, lares: index.cid });
    // The census and the index name one CID per title.
    const census = readFloorCensus(cut.snapshots["lares"]!.census.bytes, cut.snapshots["lares"]!.census.cid);
    if ("refusal" in census) throw new Error(census.reason);
    expect(Object.fromEntries(Object.entries(read.index).map(([t, e]) => [t, e.cid]))).toEqual(census.bodies);
  });

  it("the manifest reads back with its records; the members name every index and envelope once", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const read = readFloorManifest(cut.manifestBytes);
    expect("manifest" in read && read.manifest.records).toEqual(cut.manifest.records);
    const { mount, envelopes } = floorCutMembers(cut);
    expect(mount[0]!.cid).toBe(cut.manifestCid);
    for (const member of [...mount, ...envelopes]) expect(sha256HexBytesSync(member.bytes)).toBe(member.cid);
    expect(envelopes.map((e) => e.cid).sort()).toEqual([rowA, rowB, rowP].map(floorEnvelopeCid).sort());
    const named = floorBlobCids(cut.manifestCid, cut.manifest);
    for (const slug of Object.keys(cut.snapshots)) expect(named).toContain(cut.snapshots[slug]!.index.cid);
  });

  it("an engine move changes the manifest and no record; one authored field moves its envelope; field order moves nothing", () => {
    const one = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const two = cutFloor({ bags, engine: "engine-two", plugins: "f".repeat(64) });
    expect(two.manifestCid).not.toBe(one.manifestCid);
    expect(two.manifest.records).toEqual(one.manifest.records);
    const reordered = { tiddler: { type: "text/vnd.tiddlywiki", tags: ["x", "y"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
    expect(floorEnvelopeCid(reordered)).toBe(floorEnvelopeCid(rowA));
    const edited = cutFloor({ bags: { ...bags, lares: { [A]: { tiddler: { ...rowA.tiddler, text: "alpha!" } } as LarTiddlerRecord, [P]: rowP } }, engine: "engine", plugins: "f".repeat(64) });
    expect(edited.manifest.records!["lares"]).not.toBe(one.manifest.records!["lares"]);
    expect(edited.manifest.records!["lararium"]).toBe(one.manifest.records!["lararium"]);
  });

  it("refuses an index whose bytes fail their CID, carry a body, or misname a title", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.snapshots["lares"]!.index;
    expect(readFloorIndex(index.bytes, "0".repeat(64))).toMatchObject({ refusal: "floor-index-cid-mismatch" });
    const body = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"text":"x","title":"${A}"}}}}`);
    expect(readFloorIndex(body, sha256HexBytesSync(body))).toMatchObject({ refusal: "floor-index-malformed" });
    const misnamed = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"title":"${B}"}}}}`);
    expect(readFloorIndex(misnamed, sha256HexBytesSync(misnamed))).toMatchObject({ refusal: "floor-index-malformed" });
  });

  it("a canon cut names a moved bag's fresh index and keeps the prior's for every other", () => {
    const prior = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const next = cutCanonFloor({ prior: prior.manifest, canon: { lararium: { [B]: { tiddler: { title: B, text: "beta two" } } as LarTiddlerRecord } } });
    expect(next.manifest.records!["lares"]).toBe(prior.manifest.records!["lares"]);
    expect(next.manifest.records!["lararium"]).toBe(next.snapshots["lararium"]!.index.cid);
    expect(next.manifest.records!["lararium"]).not.toBe(prior.manifest.records!["lararium"]);
  });
});
