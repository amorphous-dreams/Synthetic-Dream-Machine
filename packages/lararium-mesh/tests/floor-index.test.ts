/**
 * THE FLOOR INDEXES ITS RECORDS (floor-design §18 G1, G3). One assembly (`cutFloor`) names, per bag, its record index, the
 * floor's one inventory (collapse-survey K5): title -> {envelope CID, fields less text}. The index carries no body, and the
 * manifest names it under `records`; identical records cut identical envelope CIDs whatever the code fields.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutFloor, floorBlobCids, floorCutMembers, readFloorIndex, readFloorManifest,
  FLOOR_INDEX_FORMAT,
} from "../src/floor-manifest.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import { floorBag, withoutFloorMarkers } from "../src/floor-bag.js";
import { FLOOR_WIRES_FIELD } from "../src/lar-uris.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b", P = "$:/plugins/t/p";
const tiddlerA = { tiddler: { title: A, text: "alpha", tags: ["x", "y"], type: "text/vnd.tiddlywiki" } } as unknown as LarTiddlerRecord;
const tiddlerB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const tiddlerP = { tiddler: { title: P, text: '{ "tiddlers":  {} }', "plugin-type": "plugin", type: "application/json" } } as unknown as LarTiddlerRecord;
const bags = { lares: { [A]: tiddlerA, [P]: tiddlerP }, lararium: { [B]: tiddlerB } };
const enc = (s: string) => new TextEncoder().encode(s);

describe("the floor indexes its records", () => {
  it("each bag's index maps title to envelope CID and fields less text, in canonical bytes the manifest names", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.bags["lares"]!.index;
    const read = readFloorIndex(index.bytes, index.cid);
    if ("refusal" in read) throw new Error(read.reason);
    expect(read.index[A]).toEqual({ cid: floorEnvelopeCid(tiddlerA), fields: { title: A, tags: ["x", "y"], type: "text/vnd.tiddlywiki" } });
    expect(read.index[P]!.fields).toEqual({ title: P, "plugin-type": "plugin", type: "application/json" });
    expect(new TextDecoder().decode(index.bytes).startsWith(`{"format":"${FLOOR_INDEX_FORMAT}"`)).toBe(true);
    expect(cut.manifest.records).toEqual({ lararium: cut.bags["lararium"]!.index.cid, lares: index.cid });
    // The index and the envelopes the cut rests name one CID per title.
    expect(Object.values(read.index).map((e) => e.cid).sort()).toEqual(cut.bags["lares"]!.envelopes.map((e) => e.cid).sort());
  });

  it("the manifest reads back with its records; the members name every index and envelope once", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const read = readFloorManifest(cut.manifestBytes);
    expect("manifest" in read && read.manifest.records).toEqual(cut.manifest.records);
    const { mount, envelopes } = floorCutMembers(cut);
    expect(mount[0]!.cid).toBe(cut.manifestCid);
    for (const member of [...mount, ...envelopes]) expect(sha256HexBytesSync(member.bytes)).toBe(member.cid);
    expect(envelopes.map((e) => e.cid).sort()).toEqual([tiddlerA, tiddlerB, tiddlerP].map(floorEnvelopeCid).sort());
    const named = floorBlobCids(cut.manifestCid, cut.manifest);
    for (const slug of Object.keys(cut.bags)) expect(named).toContain(cut.bags[slug]!.index.cid);
  });

  it("an engine move changes the manifest and no record; one authored field moves its envelope; field order moves nothing", () => {
    const one = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const two = cutFloor({ bags, engine: "engine-two", plugins: "f".repeat(64) });
    expect(two.manifestCid).not.toBe(one.manifestCid);
    expect(two.manifest.records).toEqual(one.manifest.records);
    const reordered = { tiddler: { type: "text/vnd.tiddlywiki", tags: ["x", "y"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
    expect(floorEnvelopeCid(reordered)).toBe(floorEnvelopeCid(tiddlerA));
    const edited = cutFloor({ bags: { ...bags, lares: { [A]: { tiddler: { ...tiddlerA.tiddler, text: "alpha!" } } as LarTiddlerRecord, [P]: tiddlerP } }, engine: "engine", plugins: "f".repeat(64) });
    expect(edited.manifest.records!["lares"]).not.toBe(one.manifest.records!["lares"]);
    expect(edited.manifest.records!["lararium"]).toBe(one.manifest.records!["lararium"]);
  });

  it("refuses an index whose bytes fail their CID, carry a body, or misname a title", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.bags["lares"]!.index;
    expect(readFloorIndex(index.bytes, "0".repeat(64))).toMatchObject({ refusal: "floor-index-cid-mismatch" });
    const body = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"text":"x","title":"${A}"}}}}`);
    expect(readFloorIndex(body, sha256HexBytesSync(body))).toMatchObject({ refusal: "floor-index-malformed" });
    const misnamed = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"title":"${B}"}}}}`);
    expect(readFloorIndex(misnamed, sha256HexBytesSync(misnamed))).toMatchObject({ refusal: "floor-index-malformed" });
  });

  it("a body naming a papalohe wire marks its entry (`wires`), and its skinny header carries `$floor-wires`; an unwired body marks nothing; a mark other than true refuses", () => {
    const W = "lar:///t/wired";
    const rowW = { tiddler: { title: W, text: "<<~ papalohe from=`lar:///t/a` to=`lar:///t/b` listenable=`Fired` subscribable=`Handle`>>" } } as unknown as LarTiddlerRecord;
    const rowHalf = { tiddler: { title: B, text: "<<~ papalohe from=`lar:///t/a` listenable=`Fired`>>" } } as unknown as LarTiddlerRecord;
    const cut = cutFloor({ bags: { lares: { [W]: rowW, [A]: rowA }, lararium: { [B]: rowHalf } }, engine: "engine", plugins: "f".repeat(64) });
    const lares = readFloorIndex(cut.bags["lares"]!.index.bytes, cut.bags["lares"]!.index.cid);
    if ("refusal" in lares) throw new Error(lares.reason);
    expect(lares.index[W]!.wires).toBe(true);
    expect(lares.index[A]!.wires).toBeUndefined();
    const lararium = readFloorIndex(cut.bags["lararium"]!.index.bytes, cut.bags["lararium"]!.index.cid);
    if ("refusal" in lararium) throw new Error(lararium.reason);
    expect(lararium.index[B]!.wires, "a type-level pin names no wire").toBeUndefined();
    const header = floorBag("lares", lares.index, async () => null).peek(W)!.tiddler as Record<string, unknown>;
    expect(header[FLOOR_WIRES_FIELD]).toBe("yes");
    expect(withoutFloorMarkers(header)[FLOOR_WIRES_FIELD], "an authored write keeps no wire mark").toBeUndefined();
    const falseMark = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"title":"${A}"},"wires":false}}}`);
    expect(readFloorIndex(falseMark, sha256HexBytesSync(falseMark))).toMatchObject({ refusal: "floor-index-malformed" });
  });
});
