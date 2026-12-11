/**
 * ONE HASH, ONE BYTES (floor-design §16): the record index, the cut and the resolver's verify read one envelope CID per record.
 * The tests spell the canonical bytes by hand, so the shared serializer never grades itself.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import { cutFloorBag, readFloorIndex } from "../src/floor-manifest.js";
import {
  floorEnvelopeBytes, floorEnvelopeCid, floorEnvelopeText, openFloorEnvelope, FloorEnvelopeRefusal,
} from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a";
const entryA = { tiddler: { title: A, text: "alpha", tags: ["one", "two words"], created: "20261208010203004" } } as unknown as LarTiddlerRecord;
const entryAShuffled = { tiddler: { created: "20261208010203004", tags: ["one", "two words"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
const SPELLED = `{"tiddler":{"created":"20261208010203004","tags":["one","two words"],"text":"alpha","title":"${A}"}}`;
const enc = new TextEncoder();

describe("the floor envelope", () => {
  it("spells one canonical text whatever order the fields arrive in, and its CID hashes those bytes", () => {
    expect(floorEnvelopeText(entryA)).toBe(SPELLED);
    expect(floorEnvelopeText(entryAShuffled)).toBe(SPELLED);
    expect(floorEnvelopeCid(entryA)).toBe(sha256HexBytesSync(enc.encode(SPELLED)));
  });

  it("the record index names each record by the same CID the envelope names", () => {
    const { index } = cutFloorBag({ [A]: entryA });
    const read = readFloorIndex(index.bytes, index.cid);
    expect("index" in read && read.index[A]!.cid).toBe(floorEnvelopeCid(entryA));
  });

  it("opens its own bytes back to the record in the VM form, verified by its CID", () => {
    const bytes = floorEnvelopeBytes(entryA);
    const opened = openFloorEnvelope(bytes, floorEnvelopeCid(entryA));
    expect(opened.tiddler.title).toBe(A);
    expect(opened.tiddler.text).toBe("alpha");
    expect(opened.tiddler.created).toBeInstanceOf(Date);
    expect(floorEnvelopeCid(opened)).toBe(floorEnvelopeCid(entryA));
  });

  it("refuses bytes that fail their CID, spell no canonical form, or carry a prototype key", () => {
    const bytes = floorEnvelopeBytes(entryA);
    expect(() => openFloorEnvelope(bytes, "0".repeat(64))).toThrow(FloorEnvelopeRefusal);
    const loose = enc.encode(`{ "tiddler":{"title":"${A}"}}`);
    expect(() => openFloorEnvelope(loose, sha256HexBytesSync(loose))).toThrow(/canonical/);
    const extra = enc.encode(`{"other":1,"tiddler":{"title":"${A}"}}`);
    expect(() => openFloorEnvelope(extra, sha256HexBytesSync(extra))).toThrow(/alone/);
    const proto = enc.encode(`{"tiddler":{"__proto__":{"x":1},"title":"${A}"}}`);
    expect(() => openFloorEnvelope(proto, sha256HexBytesSync(proto))).toThrow(FloorEnvelopeRefusal);
  });
});
