/**
 * kilo-pour — IRIS'S EWER, THE POUR PASS (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture): om's wires, the hum's
 * unlaying, and each pour sized by aperture (pulse by default, beat for a line addressed to this stream or a shrine pin, measure
 * where a line names this arm and asks; arc and theme never), batched per source; a quiet call answers dry.
 */
import { describe, expect, it } from "vitest";
import { POUR, WIRES_FIELD, movedLines, pourPass, slotBodyOf, wiresField, wiresOf, wiresOn } from "../src/kilo-pour.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const STREAM = `${SHRINE}/ewer.pours.by-aperture`;
const SIB = `${SHRINE}/island.names.the-space`;
const wires = wiresOf(STREAM, SHRINE, [STREAM, SIB]);

describe("the wires a breath lays", () => {
  it("lays its own stream, the shrine's #/intent and #/kulana, and each sibling, every one to `pour`", () => {
    expect(wires.map((w) => w.from)).toEqual([STREAM, `${SHRINE}#/intent`, `${SHRINE}#/kulana`, SIB]);
    expect(wires.every((w) => w.to === STREAM && w.subscribable === POUR)).toBe(true);
  });
  it("rides the stream's `wires` field and reads back whole; a blank field (the hum's unlaying) lays none", () => {
    expect(wiresOn(STREAM, { [WIRES_FIELD]: wiresField(wires) })).toEqual(wires);
    expect(wiresOn(STREAM, { [WIRES_FIELD]: "" })).toEqual([]);
    expect(wiresOn(STREAM, undefined)).toEqual([]);
  });
  it("lays no wire for a title outside the shrine", () => {
    expect(wiresOf(STREAM, SHRINE, ["lar:///ha.ka.ba/shrine/spirit/other/x"]).length).toBe(3);
  });
});

describe("the pour, sized by aperture", () => {
  it("answers dry where nothing moved, and where no wire names the pin", () => {
    expect(pourPass(STREAM, wires, [{ title: SIB, before: "a", after: "a" }]).dry).toBe(true);
    expect(pourPass(STREAM, wires, [{ title: "lar:///elsewhere", before: "", after: "news" }])).toMatchObject({ dry: true, text: "" });
    expect(pourPass(STREAM, [], [{ title: SIB, before: "", after: "news" }]).dry).toBe(true);
  });
  it("pours a sibling's lines as one pulse drop: a count, no lines", () => {
    const pour = pourPass(STREAM, wires, [{ title: SIB, before: "old\n", after: "old\none\ntwo\nthree\n" }]);
    expect(pour.drops).toEqual([{ from: SIB, rank: "pulse", moved: 3, lines: [] }]);
    expect(pour.text).toContain("pour/2/pulse moved/3 from/island.names.the-space");
  });
  it("pours a sibling line naming this stream at beat, clipped to its head", () => {
    const long = `ewer.pours.by-aperture: ${"x".repeat(300)}`;
    const pour = pourPass(STREAM, wires, [{ title: SIB, before: "", after: `plain\n${long}` }]);
    expect(pour.drops[0]).toMatchObject({ rank: "beat", moved: 2 });
    expect(pour.drops[0]!.lines).toHaveLength(1);
    expect(pour.drops[0]!.lines[0]!.length).toBe(160);
  });
  it("pours a moved #/intent or #/kulana line at beat", () => {
    const pour = pourPass(STREAM, wires, [{ title: `${SHRINE}#/kulana`, before: "stands here", after: "stands there" }]);
    expect(pour.drops).toEqual([{ from: `${SHRINE}#/kulana`, rank: "beat", moved: 1, lines: ["stands there"] }]);
  });
  it("pours a line that names this arm and asks at measure, whole", () => {
    const ask = `ewer.pours.by-aperture, does the cursor hold across a compaction? ${"y".repeat(200)}?`;
    const pour = pourPass(STREAM, wires, [{ title: SIB, before: "", after: ask }]);
    expect(pour.drops[0]).toMatchObject({ rank: "measure", lines: [ask] });
  });
  it("reads its own stream's new lines as addressed (beat), and an asking one at measure", () => {
    const pour = pourPass(STREAM, wires, [{ title: STREAM, before: "orders", after: "orders\nhand: carry on\nhand: which seat first?" }]);
    expect(pour.drops[0]).toMatchObject({ rank: "measure", moved: 2, lines: ["hand: carry on", "hand: which seat first?"] });
  });
  it("never pours past measure, and batches one drop per source", () => {
    const pour = pourPass(STREAM, wires, [
      { title: SIB, before: "", after: "a\nb" },
      { title: SIB, before: "", after: "ignored twin" },
      { title: `${SHRINE}#/intent`, before: "x", after: "x\ny" },
    ]);
    expect(pour.drops.map((d) => [d.from, d.rank])).toEqual([[SIB, "pulse"], [`${SHRINE}#/intent`, "beat"]]);
    expect(pour.drops.every((d) => ["pulse", "beat", "measure"].includes(d.rank))).toBe(true);
  });
});

describe("the reads beneath", () => {
  it("names an appended tail, else each line the old text lacked", () => {
    expect(movedLines("a\nb", "a\nb\nc")).toEqual(["c"]);
    expect(movedLines("a\nb", "b\na\nd")).toEqual(["d"]);
    expect(movedLines(undefined, "a\n\nb")).toEqual(["a", "b"]);
  });
  it("reads a shrine slot's body, nested slots inside it", () => {
    const text = "<<~ ahu slot=`#/intent`>>\nwants\n<<~ ahu slot=`#/intent/x`>>\ninner\n<<~/ahu>>\n<<~/ahu>>\n<<~ ahu slot=`#/kulana`>>\nhere\n<<~/ahu>>";
    expect(slotBodyOf(text, "#/intent")).toBe("wants\n<<~ ahu slot=`#/intent/x`>>\ninner\n<<~/ahu>>");
    expect(slotBodyOf(text, "#/kulana")).toBe("here");
    expect(slotBodyOf(text, "#/streams")).toBeNull();
  });
});
