/** signature-read: one reader, two grains. A signed act's list refuses whole; a board's record drops alone. */
import { expect, test } from "vitest";
import { coerceSignature, readSignatures } from "../src/signature-read.js";

const good = { signer: "a".repeat(64), sig: "b".repeat(128) };
const any = { least: 0, most: 2 };

test("SR1 a signed act's list reads whole, or refuses for one torn member", () => {
  expect(readSignatures([good, good], any)).toEqual([good, good]);
  for (const torn of [null, [], { ...good, note: "x" }, { signer: good.signer }, { ...good, sig: "B".repeat(128) }, { ...good, signer: `0x${good.signer}` }]) {
    expect(readSignatures([good, torn], any)).toBeNull();
  }
});
test("SR2 each act names how many it carries", () => {
  expect(readSignatures([], any)).toEqual([]);
  expect(readSignatures([], { least: 1, most: 2 })).toBeNull();
  expect(readSignatures([good, good, good], any)).toBeNull();
  expect(readSignatures("signatures", any)).toBeNull();
});
test("SR3 a board's record drops an extra field, and drops whole where one lacks", () => {
  expect(coerceSignature({ ...good, note: "x" })).toEqual(good);
  expect(coerceSignature({ signer: good.signer })).toBeNull();
  expect(coerceSignature(null)).toBeNull();
});
