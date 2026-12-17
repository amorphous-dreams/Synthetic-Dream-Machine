/**
 * shrine-kinds — EACH AH LANDS AS ITS OWN ENTRY, AND THE SHRINE'S KINDS READ FROM FIELDS (ah.lands.as-its-own-entry; operator,
 * 2026-12-17). A stream's entries `<stream>/ah/<h8>` compose into its words in the order they breathed; a note never reads as a
 * stream; a msg holds no words a reader composes.
 */
import { describe, expect, test } from "vitest";
import { ahsOf, shrineKindOf, streamWordsOf, streamsViewText, workSlotActs, type ShrineChild } from "../src/spirit-stack.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/kahakaha";
const STREAM = `${SHRINE}/streams.write.own-tiddler`;
const child = (title: string, fields: Record<string, string>): ShrineChild => ({ title, fields: { title, ...fields } });

describe("the shrine's kinds read from fields", () => {
  test("a stream holds breath; an ah holds its bearing; a msg the msg shape; a note none of them", () => {
    expect(shrineKindOf(STREAM, { breath: "om", "msg-to": STREAM, "msg-from": "hand" })).toBe("stream");
    expect(shrineKindOf(`${STREAM}/ah/0123abcd`, { bearing: "streams.write.own-tiddler", breath: "ah" })).toBe("ah");
    expect(shrineKindOf(`${SHRINE}/msg/hear/0f68a1c4e484d5`, { "msg-to": SHRINE, "msg-from": "lar:///ha.ka.ba/shrine/spirit/luna", subscribable: "hear" })).toBe("msg");
    expect(shrineKindOf(`${SHRINE}/notes/2026-12-17`, { text: "a note" })).toBe("other");
    // The home twin of a crossed stream: no breath, its msg-to naming its own title on the forge island.
    expect(shrineKindOf(STREAM, { "msg-to": `lar://forge/${STREAM.slice("lar:///".length)}` })).toBe("stream");
  });
});

describe("a stream's words compose its head and its entries in the order they breathed", () => {
  const children: ShrineChild[] = [
    child(STREAM, { breath: "om", text: "summoned by hand · errand: carry it\n# ''First act.'' open" }),
    // Titles sort against birth order on purpose: the h8 names no order, `created` does.
    child(`${STREAM}/ah/ffffffff`, { bearing: "streams.write.own-tiddler", breath: "ah", writer: "kahakaha", created: "20261217050000000", text: "one" }),
    child(`${STREAM}/ah/00000000`, { bearing: "streams.write.own-tiddler", breath: "ah", writer: "kahakaha", created: "20261217050000001", text: "two\n# ''Second act.'' open" }),
    child(`${STREAM}/ah/77777777`, { bearing: "streams.write.own-tiddler", breath: "hum", writer: "kahakaha", created: "20261217050000002", text: "three" }),
    child(`${SHRINE}/msg/hear/0f68a1c4e484d5`, { "msg-to": SHRINE, text: "" }),
    child(`${SHRINE}/notes/2026-12-17`, { text: "a note" }),
  ];

  test("three ahs read as three entries, in birth order", () => {
    expect(ahsOf(STREAM, children).map((c) => c.fields["text"])).toEqual(["one", "two\n# ''Second act.'' open", "three"]);
  });

  test("RED without the composition: the stream reads its brief, then each entry's words; no entry reads as a stream of its own", () => {
    const words = streamWordsOf(children);
    expect(words.map((w) => w.title)).toEqual([STREAM, `${SHRINE}/notes/2026-12-17`]);
    expect(words[0]!.text).toBe("summoned by hand · errand: carry it\n# ''First act.'' open\none\ntwo\n# ''Second act.'' open\nthree");
    // An act landed in an entry reads open in the view the card and the hum read.
    expect(workSlotActs(streamsViewText(words)).map((a) => a.heading)).toEqual(["First act", "Second act"]);
  });
});
