/**
 * THE FLOOR MANIFEST HOLDS ONE INVENTORY (collapse-survey K5). Per house-canon bag the manifest names its record index by CID
 * and nothing else: no snapshot blob repeats the envelopes, no census blob repeats the index's CID column, and no resolver checks
 * one copy of a fact against another. Floor §16 ("one hash, one bytes") reads literal: one inventory, one hash per record.
 *
 *   I1  RED: a cut's manifest bytes name format, engine, plugins and records alone; its mount members read the manifest and each index
 *   I2  RED: a manifest that names a snapshot or census field refuses malformed by the fixed fields
 *   I3  the floor's CIDs read the manifest, each index, the offering record and, handed the indexes, every envelope
 *   I4  the indexed mount resolves with no second inventory, and an envelope opens by the CID its index names
 */
import { describe, expect, test } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import { cutFloor, floorBlobCids, floorCutMembers, floorIndexEnvelopeCids, readFloorManifest, resolveFloorIndexed } from "../src/floor-manifest.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b";
const entryA = { tiddler: { title: A, text: "alpha" } } as unknown as LarTiddlerRecord;
const entryB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const enc = (s: string) => new TextEncoder().encode(s);
const PLUGINS = "f".repeat(64);
const cut = cutFloor({ bags: { ledger: { [A]: entryA }, lararium: { [B]: entryB } }, engine: "engine", plugins: PLUGINS });

describe("the floor manifest holds one inventory", () => {
  test("I1 RED: the manifest names format, engine, plugins and records alone; the mount reads the manifest and each index", () => {
    const fields = Object.keys(JSON.parse(new TextDecoder().decode(cut.manifestBytes)) as object);
    expect(fields).toEqual(["engine", "format", "plugins", "records"]);
    expect(Object.keys(cut.manifest.records).sort()).toEqual(["lararium", "ledger"]);
    const { mount, envelopes } = floorCutMembers(cut);
    expect(mount.map((m) => m.cid)).toEqual([cut.manifestCid, cut.manifest.records["lararium"], cut.manifest.records["ledger"]]);
    expect(envelopes.map((e) => e.cid).sort()).toEqual([floorEnvelopeCid(entryA), floorEnvelopeCid(entryB)].sort());
    expect(floorIndexEnvelopeCids(cut.bags["ledger"]!.index.bytes, cut.bags["ledger"]!.index.cid)).toEqual([floorEnvelopeCid(entryA)]);
  });

  test("I2 RED: a manifest naming a snapshot or census field refuses malformed", () => {
    const base = JSON.parse(new TextDecoder().decode(cut.manifestBytes)) as Record<string, unknown>;
    for (const extra of [{ snapshots: { ledger: "a".repeat(64), lararium: "b".repeat(64) } }, { census: { ledger: { bodies: "c".repeat(64), entries: 1 } } }]) {
      const read = readFloorManifest(enc(JSON.stringify({ ...base, ...extra })));
      expect("refusal" in read && read.refusal).toBe("floor-manifest-malformed");
    }
    const { records: _records, ...noRecords } = base;
    const read = readFloorManifest(enc(JSON.stringify({ ...noRecords, snapshots: { ledger: "a".repeat(64), lararium: "b".repeat(64) } })));
    expect("refusal" in read && read.refusal).toBe("floor-manifest-malformed");
  });

  test("I3 the floor's CIDs: the manifest, each index, the offering record, and every envelope where the indexes ride", () => {
    expect(floorBlobCids(cut.manifestCid, cut.manifest)).toEqual([cut.manifestCid, cut.manifest.records["lararium"], cut.manifest.records["ledger"], PLUGINS]);
    const cas = new Map<string, Uint8Array>();
    for (const m of [...floorCutMembers(cut).mount, ...floorCutMembers(cut).envelopes]) cas.set(m.cid, m.bytes);
    expect([...cas.keys()].every((cid) => sha256HexBytesSync(cas.get(cid)!) === cid)).toBe(true);
  });

  test("I4 the indexed mount resolves with no second inventory; an envelope opens by its index's CID", async () => {
    const cas = new Map<string, Uint8Array>();
    for (const m of [...floorCutMembers(cut).mount, ...floorCutMembers(cut).envelopes]) cas.set(m.cid, m.bytes);
    const floor = await resolveFloorIndexed(cut.manifestCid, async (cid) => cas.get(cid) ?? null);
    if ("refusal" in floor) throw new Error(`${floor.refusal}: ${floor.reason}`);
    expect(floor.indexes["ledger"]![A]!.cid).toBe(floorEnvelopeCid(entryA));
    expect((await floor.bags["ledger"]!.open(A))?.tiddler.text).toBe("alpha");
    expect(floorBlobCids(cut.manifestCid, floor.manifest, undefined, floor.indexes)).toContain(floorEnvelopeCid(entryB));
  });
});
