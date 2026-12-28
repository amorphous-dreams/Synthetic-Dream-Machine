/** AN ACT WHOSE OBJECT STANDS AS A WIKI (`takes/wiki`) reads the wiki's address and its bare word as one, on every surface. */
import { describe, test, expect } from "vitest";
import { bindCall } from "../src/modules/call.js";

const ADDRESS = "lar:///test.wiki.rests";
const TAKES = "<<has entity=`arg` name=`slug` params=`takes/wiki needs/required seat/1 as/lar://<wiki>/ ~ the wiki`>>";
const reader = { textOf: (t: string): string | undefined => (t === `${ADDRESS}#/takes` ? TAKES : undefined) } as unknown as Parameters<typeof bindCall>[0];

describe("a bound wiki", () => {
  test.each(["cli", "mcp", "tw5", "console"] as const)("on %s the address and the word bind alike", (surface) => {
    for (const slug of ["notes", "lar://notes/"]) expect(bindCall(reader, ADDRESS, ADDRESS, "rest", { slug }, surface)).toMatchObject({ slug: "notes" });
    expect(() => bindCall(reader, ADDRESS, ADDRESS, "rest", { slug: "lar://notes/ha.ka.ba/x" }, surface)).toThrow(/names a page/);
  });
});
