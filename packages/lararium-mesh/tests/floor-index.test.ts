/**
 * THE FLOOR INDEXES ITS RECORDS (floor-design §18 G1). One assembly (`cutFloor`) names, per bag, its record index, the
 * floor's one inventory (collapse-survey K5): title -> {envelope CID, fields less text}. The index carries no body, and the
 * manifest names it under `records`; identical records cut identical envelope CIDs whatever the code fields.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutFloor, floorBlobCids, floorCutMembers, readFloorIndex, readFloorManifest, resolveFloor,
  FLOOR_INDEX_FORMAT,
} from "../src/floor-manifest.js";
import { READS_IN_FLIGHT } from "../src/side-by-side.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b", P = "$:/plugins/t/p";
const tiddlerA = { tiddler: { title: A, text: "alpha", tags: ["x", "y"], type: "text/vnd.tiddlywiki" } } as unknown as LarTiddlerRecord;
const tiddlerB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const tiddlerP = { tiddler: { title: P, text: '{ "tiddlers":  {} }', "plugin-type": "plugin", type: "application/json" } } as unknown as LarTiddlerRecord;
const bags = { ledger: { [A]: tiddlerA, [P]: tiddlerP }, lararium: { [B]: tiddlerB } };
const enc = (s: string) => new TextEncoder().encode(s);

describe("the floor indexes its records", () => {
  it("each bag's index maps title to envelope CID and fields less text, in canonical bytes the manifest names", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.bags["ledger"]!.index;
    const read = readFloorIndex(index.bytes, index.cid);
    if ("refusal" in read) throw new Error(read.reason);
    expect(read.index[A]).toEqual({ cid: floorEnvelopeCid(tiddlerA), fields: { title: A, tags: ["x", "y"], type: "text/vnd.tiddlywiki" } });
    expect(read.index[P]!.fields).toEqual({ title: P, "plugin-type": "plugin", type: "application/json" });
    expect(new TextDecoder().decode(index.bytes).startsWith(`{"format":"${FLOOR_INDEX_FORMAT}"`)).toBe(true);
    expect(cut.manifest.records).toEqual({ lararium: cut.bags["lararium"]!.index.cid, ledger: index.cid });
    // The index and the envelopes the cut rests name one CID per title.
    expect(Object.values(read.index).map((e) => e.cid).sort()).toEqual(cut.bags["ledger"]!.envelopes.map((e) => e.cid).sort());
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
    const edited = cutFloor({ bags: { ...bags, ledger: { [A]: { tiddler: { ...tiddlerA.tiddler, text: "alpha!" } } as LarTiddlerRecord, [P]: tiddlerP } }, engine: "engine", plugins: "f".repeat(64) });
    expect(edited.manifest.records!["ledger"]).not.toBe(one.manifest.records!["ledger"]);
    expect(edited.manifest.records!["lararium"]).toBe(one.manifest.records!["lararium"]);
  });

  it("refuses an index whose bytes fail their CID, carry a body, or misname a title", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.bags["ledger"]!.index;
    expect(readFloorIndex(index.bytes, "0".repeat(64))).toMatchObject({ refusal: "floor-index-cid-mismatch" });
    const body = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"text":"x","title":"${A}"}}}}`);
    expect(readFloorIndex(body, sha256HexBytesSync(body))).toMatchObject({ refusal: "floor-index-malformed" });
    const misnamed = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"title":"${B}"}}}}`);
    expect(readFloorIndex(misnamed, sha256HexBytesSync(misnamed))).toMatchObject({ refusal: "floor-index-malformed" });
  });

  it("an index entry needs its envelope CID and its fields; a mark the reader knows nothing of opens and reaches nothing, and a lacking key refuses", () => {
    const marked = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"boot":true,"cid":"${"a".repeat(64)}","fields":{"title":"${A}"}}}}`);
    const read = readFloorIndex(marked, sha256HexBytesSync(marked));
    if ("refusal" in read) throw new Error(read.reason);
    expect(read.index[A]).toEqual({ cid: "a".repeat(64), fields: { title: A } });
    const bare = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"boot":true,"cid":"${"a".repeat(64)}"}}}`);
    expect(readFloorIndex(bare, sha256HexBytesSync(bare))).toMatchObject({ refusal: "floor-index-malformed" });
  });

  it("RED a bag's envelopes open side by side, a bounded count at once; the absent ones refuse by count, the first in the index's own order named", async () => {
    const titles = Array.from({ length: 100 }, (_, n) => `lar:///t/record-${String(n).padStart(3, "0")}`);
    const cut = cutFloor({ bags: { ledger: Object.fromEntries(titles.map((title) => [title, { tiddler: { title, text: `text of ${title}` } } as unknown as LarTiddlerRecord])),
      lararium: { [B]: tiddlerB } }, engine: "engine", plugins: "f".repeat(64) });
    const { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    let flying = 0, most = 0, read = 0;
    const slow = async (cid: string) => { most = Math.max(most, ++flying); await new Promise((r) => setTimeout(r, (read++ * 7) % 5)); flying--; return held.get(cid) ?? null; };
    const floor = await resolveFloor(cut.manifestCid, slow);
    if ("refusal" in floor) throw new Error(floor.reason);
    expect(most).toBe(READS_IN_FLIGHT);
    for (const title of titles) expect(floor.bags["ledger"]!.read(title)!.tiddler.text).toBe(`text of ${title}`);
    const index = floor.indexes["ledger"]!;
    for (const title of [titles[7]!, titles[5]!]) held.delete(index[title]!.cid);
    expect(await resolveFloor(cut.manifestCid, slow)).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining(`2 of 100 envelopes rest in no CAS this shore reaches; the first: ${index[titles[5]!]!.cid} (${titles[5]!})`) });
  });
});
