/** THE PENCIL ON A NAME PAGE, IN A WIKI OTHERS SHARE: the word rests in the reader's own layer, before the tick and after it. */
import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { house } from "./write-road-rig.js";
import { wikiSkip } from "./test-wiki.js";

const { load } = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge") as { load(bytes: Uint8Array): unknown };
const PAGE = `$:/lares/names/id-${"a".repeat(26)}`;

test.skipIf(wikiSkip)("a word written with the pencil reaches no layer another person reads, as a draft or saved", async () => {
  const h = await house({}, undefined, { person: "ana" });
  const reads = (layer: "working" | "personal" | "canon"): string => JSON.stringify(load(h.docsNow()[layer] as Uint8Array));
  try {
    h.p.type(PAGE, { caption: "garden", names: "wiki" }); h.p.type("Rose", { text: "red rose" }); await h.idle();
    const draft = h.p.open(PAGE); h.p.draftType(draft, { caption: "plum patch" }); await h.idle();
    expect(reads("working"), "CONTROL: a plain page rests in the shared layer").toContain("red rose");
    expect.soft(reads("working"), "the draft").not.toContain("plum patch");
    h.p.save(draft); await h.idle();
    expect(h.p.field(PAGE, "caption")).toBe("plum patch");
    for (const word of ["garden", "plum patch", PAGE]) expect.soft(reads("working") + reads("canon"), word).not.toContain(word);
    expect(reads("personal")).toContain("plum patch");
  } finally { await h.close(); }
});
