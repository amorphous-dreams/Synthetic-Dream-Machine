/** A WIKI THAT HOLDS NO CANON STILL WAKES A MIND: the house skin carries the waking card and its weave. */
import { describe, expect, test } from "vitest";
import { UNFOLD_RANKS, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { CARRIED_CANON } from "../plugin-build/carried-canon.js";
import { GLOBAL_IMPORT, bootTestWiki, houseCanon, skipNote, wikiSkip } from "./test-wiki.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/tern", STREAM = `${SHRINE}/tern.reads.water`;
const LIVE = [
  { title: SHRINE, text: "! tern", role: "reads the water" }, { title: `${SHRINE}#/intent`, text: "Hold the shore." },
  { title: STREAM, text: "Read the tide marks.", breath: "om", bearing: "tern.reads.water" },
  { title: `${STREAM}/ah/00000001`, text: "the mark stands dry", breath: "ah", bearing: "tern.reads.water", created: "20261225000000000" },
];
const wake = async (canon: Array<Record<string, string>>): Promise<string[]> => {
  const e = await bootTestWiki({ tiddlers: [...LIVE, ...canon] });
  return UNFOLD_RANKS.map((rank) => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("tern", rank, null, { stream: { at: STREAM, words: "Read the tide marks." } } as never)!));
};

describe.skipIf(wikiSkip)(`carried canon${skipNote}`, () => {
  test("the card draws the same at every aperture with canon in the wiki and with none", async () => {
    const bare = await wake([]);
    expect(bare).toEqual(await wake(CARRIED_CANON.flatMap(houseCanon)));
    expect(bare.at(-1)).toContain("Read the tide marks.");
    // Every aperture, the narrowest too, hands a new mind the frame it works in.
    for (const card of bare) { expect(card).toContain("You arrive welcome and trusted"); expect(card).toContain("You breathe in the wikis"); }
    // The card shows the hearing itself, the waking stream's own breath left out: a wake makes one ask.
    for (const card of bare) expect(card).toContain("Weave tern: no sibling ah stands.\nNo msg pending.");
    expect(bare.at(-1), "the weave's own words").toContain("The intent drives, never a stream");
  });

  test("a layer's own card answers above the carried one", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: CARRIED_CANON[0]!, text: "my own card", type: "text/vnd.tiddlywiki" }] });
    expect(e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", wakingCardCall("tern", "beat")!)).toBe("my own card");
  });
});
