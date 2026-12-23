/** The parser reads the shared table (`address-doors.ts`); every other door's test measures itself against the same one. */
import { expect, test } from "vitest";
import { qualifiedLarText, readQualifiedLar, titleOfLar } from "../src/realm-prefix.js";
import { ADDRESSES, PLAIN, REFUSED } from "./address-doors.js";

test("each address names its place and its title, and writes back as it was spoken", () => {
  for (const { word, place, title } of ADDRESSES) {
    const read = readQualifiedLar(word);
    if (!read.ok) throw new Error(`${word} refused ${read.refusal}`);
    expect({ realm: read.lar.owner, who: read.lar.who, wiki: read.lar.slug }, word).toEqual(place);
    expect(titleOfLar(read.lar), word).toBe(title);
    expect(qualifiedLarText(read.lar)).toBe(word);
  }
});

test("a malformed address refuses by name, and a plain title reads as none", () => {
  for (const [word, refusal] of REFUSED) expect(readQualifiedLar(word), word).toEqual({ ok: false, refusal });
  for (const word of PLAIN) expect(readQualifiedLar(word), word).toEqual({ ok: false, refusal: "not-lar" });
});
