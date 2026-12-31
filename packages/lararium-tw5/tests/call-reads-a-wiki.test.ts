/** AN ACT WHOSE OBJECT STANDS AS A WIKI (`takes/wiki`): the bind carries the word as typed, and no second rule of names stands there. */
import { expect, test } from "vitest";
import { bindCall } from "../src/modules/call.js";

const ADDRESS = "lar:///test.wiki.rests";
const TAKES = "<<has entity=`arg` name=`slug` params=`takes/wiki needs/required seat/1 as/lar://<wiki>/ ~ the wiki`>>";
const reader = { textOf: (t: string): string | undefined => (t === `${ADDRESS}#/takes` ? TAKES : undefined) } as unknown as Parameters<typeof bindCall>[0];

test.each(["cli", "mcp", "tw5", "console"] as const)("on %s the bind leaves the name to the fold", (surface) => {
  for (const slug of ["notes", "lar://ben@notes/"]) expect(bindCall(reader, ADDRESS, ADDRESS, "rest", { slug }, surface)).toMatchObject({ slug });
});
