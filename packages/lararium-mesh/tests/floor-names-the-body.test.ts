/**
 * THE FLOOR NAMES WHAT A BODY IS, NOT WHAT AN ENGINE SAVED (island-hunt, research leaf
 * lar:///ha.ka.ba/memory/forge/island-hunt/research-floor-lazy-read/web, lean 2). A snapshot's bytes spell its records in one
 * canonical plain encoding (titles sorted, fields sorted, one serializer), its CID names those bytes, and opening reads them
 * with no engine load. The manifest carries each snapshot's record count and its census blob's CID (one digest per body), so a
 * count needs no open.
 */
import { describe, expect, it, vi } from "vitest";

const counts = vi.hoisted(() => ({ loads: 0 }));
vi.mock("@automerge/automerge", async (importOriginal) => {
  const A = await importOriginal<typeof import("@automerge/automerge")>();
  return { ...A, load: (...args: Parameters<typeof A.load>) => { counts.loads++; return A.load(...args); } };
});

import { save } from "@automerge/automerge";
import { sha256HexBytesSync } from "../src/crypto.js";
import { pinnedDoc } from "../src/pinned-doc.js";
import { storedRecord } from "../src/stored-record.js";
import {
  cutCanonFloor, cutFloorSnapshot, floorManifestBytes, openFloorSnapshot, readFloorCensus, readFloorManifest,
  FLOOR_SNAPSHOT_FORMAT, type FloorManifest,
} from "../src/floor-manifest.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b";
const rowA = { tiddler: { title: A, text: "alpha", tags: ["one", "two words"], created: "20261208010203004", cacheable: true } } as unknown as LarTiddlerRecord;
// The same body, every field written in another order.
const rowAShuffled = { tiddler: { cacheable: true, created: "20261208010203004", tags: ["one", "two words"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
const rowB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;

/** The canonical bytes, spelled by hand with no engine and no shared serializer: what the CID must name. */
const SPELLED = `{"format":"${"lararium-floor-snapshot"}","rows":{`
  + `"${A}":{"tiddler":{"cacheable":true,"created":"20261208010203004","tags":["one","two words"],"text":"alpha","title":"${A}"}},`
  + `"${B}":{"tiddler":{"text":"beta","title":"${B}"}}}}`;

describe("the floor names what a body is", () => {
  it("the same records cut in two field orders and two row orders name one CID, and the CID names a plain encoding", () => {
    const one = cutFloorSnapshot({ [A]: rowA, [B]: rowB });
    const two = cutFloorSnapshot({ [B]: rowB, [A]: rowAShuffled });
    expect(two.cid).toBe(one.cid);
    expect(FLOOR_SNAPSHOT_FORMAT).toBe("lararium-floor-snapshot");
    expect(new TextDecoder().decode(one.bytes)).toBe(SPELLED);
    expect(one.cid).toBe(sha256HexBytesSync(new TextEncoder().encode(SPELLED)));
  });

  it("opening reads the plain bytes with no engine load and hands rows in the VM form", () => {
    const cut = cutFloorSnapshot({ [A]: rowA, [B]: rowB });
    counts.loads = 0;
    const opened = openFloorSnapshot(cut.bytes, cut.cid);
    expect(counts.loads).toBe(0);
    if (!("rows" in opened)) throw new Error(opened.reason);
    const a = opened.rows[A]!.tiddler as Record<string, unknown>;
    expect(a["created"]).toBeInstanceOf(Date);
    expect((a["created"] as Date).toISOString()).toBe("2026-12-08T01:02:03.004Z");
    expect(a["tags"]).toEqual(["one", "two words"]);
    expect(a["cacheable"]).toBe(true);
    expect(opened.rows[B]).toEqual({ tiddler: { title: B, text: "beta" } });
  });

  it("refuses non-canonical plain bytes and a prototype key, and never throws", () => {
    const cut = cutFloorSnapshot({ [B]: rowB });
    const loose = new TextEncoder().encode(new TextDecoder().decode(cut.bytes).replace('{"text"', '{ "text"'));
    expect(openFloorSnapshot(loose, sha256HexBytesSync(loose))).toMatchObject({ refusal: "floor-snapshot-malformed" });
    const proto = new TextEncoder().encode(`{"format":"lararium-floor-snapshot","rows":{"__proto__":{"tiddler":{"title":"__proto__"}}}}`);
    expect(openFloorSnapshot(proto, sha256HexBytesSync(proto))).toMatchObject({ refusal: "floor-snapshot-malformed" });
  });

  it("a snapshot an engine saved before this cut still opens, by its own CID", () => {
    const legacy = save(pinnedDoc({ tiddlers: { [B]: storedRecord(rowB) } }));
    expect(openFloorSnapshot(legacy, sha256HexBytesSync(legacy))).toEqual({ rows: { [B]: rowB } });
  });

  it("one body digest per record names the body whatever order its fields arrive in", () => {
    expect(floorEnvelopeCid(rowAShuffled)).toBe(floorEnvelopeCid(rowA));
    expect(floorEnvelopeCid(rowA)).not.toBe(floorEnvelopeCid(rowB));
    const { census } = cutFloorSnapshot({ [A]: rowA, [B]: rowB });
    expect(census!.rows).toBe(2);
    expect(readFloorCensus(census!.bytes, census!.cid)).toEqual({ bodies: { [A]: floorEnvelopeCid(rowA), [B]: floorEnvelopeCid(rowB) } });
  });

  it("the manifest carries each moved snapshot's count and body digests, keeps a prior's, and reads back whole", () => {
    const prior: FloorManifest = { format: "lararium-floor", engine: "engine", plugins: "f".repeat(64), snapshots: { lararium: "b".repeat(64), lares: "a".repeat(64), sdm: "c".repeat(64) } };
    const first = cutCanonFloor({ prior, canon: { lares: { [A]: rowA, [B]: rowB }, lararium: {} } });
    expect(first.manifest.census).toEqual({
      lararium: { rows: 0, bodies: cutFloorSnapshot({}).census!.cid },
      lares: { rows: 2, bodies: cutFloorSnapshot({ [A]: rowA, [B]: rowB }).census!.cid },
    });
    const second = cutCanonFloor({ prior: first.manifest, canon: { lararium: { [B]: rowB } } });
    expect(second.manifest.census!["lares"]).toEqual(first.manifest.census!["lares"]);
    expect(second.manifest.census!["lararium"]).toEqual({ rows: 1, bodies: cutFloorSnapshot({ [B]: rowB }).census!.cid });
    expect(readFloorManifest(second.manifestBytes)).toEqual({ manifest: second.manifest });
    // A cut over unmoved canon answers the prior's own manifest bytes, census and all.
    expect(cutCanonFloor({ prior: second.manifest, canon: { lares: { [A]: rowA, [B]: rowB } } }).manifestCid).toBe(second.manifestCid);
    // A prior that names no census keeps naming none for a slug whose snapshot never moved.
    const bare: FloorManifest = { ...prior, snapshots: { ...prior.snapshots, lares: first.manifest.snapshots["lares"]! } };
    expect(cutCanonFloor({ prior: bare, canon: { lares: { [A]: rowA, [B]: rowB } } }).manifest.census).toBeUndefined();
    // A manifest that carries no census still reads: every floor cut before this one.
    expect(readFloorManifest(floorManifestBytes(prior))).toEqual({ manifest: prior });
    // A count no record set could hold refuses.
    const lying = new TextDecoder().decode(second.manifestBytes).replace('"rows":1', '"rows":-1');
    expect(readFloorManifest(new TextEncoder().encode(lying))).toMatchObject({ refusal: "floor-manifest-malformed" });
  });
});
