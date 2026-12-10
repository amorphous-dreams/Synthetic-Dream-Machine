/**
 * ONE HASH, ONE BYTES (floor-design §16): the census, the snapshot cut and the resolver's verify read one envelope CID per record.
 * The tests spell the canonical bytes by hand, so the shared serializer never grades itself.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import { cutFloorSnapshot, readFloorCensus } from "../src/floor-manifest.js";
import {
  floorEnvelopeBytes, floorEnvelopeCid, floorEnvelopeText, openFloorEnvelope, FloorEnvelopeRefusal,
} from "../src/floor-envelope.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a";
const rowA = { tiddler: { title: A, text: "alpha", tags: ["one", "two words"], created: "20261208010203004" } } as unknown as LarTiddlerRecord;
const rowAShuffled = { tiddler: { created: "20261208010203004", tags: ["one", "two words"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
const SPELLED = `{"tiddler":{"created":"20261208010203004","tags":["one","two words"],"text":"alpha","title":"${A}"}}`;
const enc = new TextEncoder();

describe("the floor envelope", () => {
  it("spells one canonical text whatever order the fields arrive in, and its CID hashes those bytes", () => {
    expect(floorEnvelopeText(rowA)).toBe(SPELLED);
    expect(floorEnvelopeText(rowAShuffled)).toBe(SPELLED);
    expect(floorEnvelopeCid(rowA)).toBe(sha256HexBytesSync(enc.encode(SPELLED)));
  });

  it("the census names each record by the same CID the envelope names", () => {
    const cut = cutFloorSnapshot({ [A]: rowA });
    const census = readFloorCensus(cut.census!.bytes, cut.census!.cid);
    expect(census).toEqual({ bodies: { [A]: floorEnvelopeCid(rowA) } });
  });

  it("opens its own bytes back to the record in the VM form, verified by its CID", () => {
    const bytes = floorEnvelopeBytes(rowA);
    const opened = openFloorEnvelope(bytes, floorEnvelopeCid(rowA));
    expect(opened.tiddler.title).toBe(A);
    expect(opened.tiddler.text).toBe("alpha");
    expect(opened.tiddler.created).toBeInstanceOf(Date);
    expect(floorEnvelopeCid(opened)).toBe(floorEnvelopeCid(rowA));
  });

  it("refuses bytes that fail their CID, spell no canonical form, or carry a prototype key", () => {
    const bytes = floorEnvelopeBytes(rowA);
    expect(() => openFloorEnvelope(bytes, "0".repeat(64))).toThrow(FloorEnvelopeRefusal);
    const loose = enc.encode(`{ "tiddler":{"title":"${A}"}}`);
    expect(() => openFloorEnvelope(loose, sha256HexBytesSync(loose))).toThrow(/canonical/);
    const extra = enc.encode(`{"other":1,"tiddler":{"title":"${A}"}}`);
    expect(() => openFloorEnvelope(extra, sha256HexBytesSync(extra))).toThrow(/alone/);
    const proto = enc.encode(`{"tiddler":{"__proto__":{"x":1},"title":"${A}"}}`);
    expect(() => openFloorEnvelope(proto, sha256HexBytesSync(proto))).toThrow(FloorEnvelopeRefusal);
  });
});
