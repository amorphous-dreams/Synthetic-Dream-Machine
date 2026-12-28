/** A canon page's body answers by CID out of the file it came from, and only where that file still cuts to the same body. */
import { describe, expect, test } from "vitest";
import { cutFloorBag, readFloorIndex, type FloorIndex } from "@lararium/mesh/floor-manifest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { canonBodyReader } from "../src/canon-from-files.js";
import { deserializeCarrier } from "../src/deserializer.js";

const uri = "lar:///ha.ka.ba/t/lamp", path = "bags/lararium/ha.ka.ba/t/lamp.mem";
const meme = (word: string): string => `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\ntitle = "${uri}"\nuri-path = "ha.ka.ba/t/lamp"\n\`\`\`\n\nroot\n\n<<~ ahu slot=\`#/wick\`>>\n\n${word}\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
const cutOf = (text: string) => {
  const cut = cutFloorBag(Object.fromEntries(deserializeCarrier(text, { title: uri }).records.map((fields) => [String(fields["title"]), { tiddler: fields } as unknown as LarTiddlerRecord])));
  return { ...cut, records: (readFloorIndex(cut.index.bytes, cut.index.cid) as { index: FloorIndex }).index };
};
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("canon bodies cut again from their files", () => {
  test("a page and its section answer the bytes the floor cut, and one read of the file serves both", () => {
    const cut = cutOf(meme("lit")), reads: string[] = [];
    const read = canonBodyReader({ lararium: cut.records }, (at) => { reads.push(at); return at === path ? bytes(meme("lit")) : null; });
    expect(cut.envelopes.length).toBeGreaterThan(1);
    for (const { cid, bytes: body } of cut.envelopes) { expect(read(cid)).toEqual(body); expect(sha256HexBytesSync(read(cid)!)).toBe(cid); }
    expect(reads).toEqual([path]);
  });

  test("a file that moved on, a file gone and a CID the index never named each answer nothing", () => {
    const cut = cutOf(meme("lit")), wick = cut.records[`${uri}#/wick`]!.cid;
    expect(canonBodyReader({ lararium: cut.records }, () => bytes(meme("snuffed")))(wick)).toBeNull();
    expect(canonBodyReader({ lararium: cut.records }, () => null)(wick)).toBeNull();
    expect(canonBodyReader({ lararium: cut.records }, () => bytes(meme("lit")))("0".repeat(64))).toBeNull();
  });
});
