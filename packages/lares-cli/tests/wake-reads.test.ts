/**
 * wake-reads — what om reads beside the card: the open acts in the shrine's streams (the intent drives, weave#/the-intent-drives), compact at the
 * wake's own aperture.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/the-intent-drives
 */
import { describe, expect, test } from "vitest";
import { actsOf, authorOf, openActLines } from "../src/wake-reads.js";

const INLINE = "! Weave lives\n\nFound 2026-12-03. Acts: (1) find why the meme never entered the live wiki and cure it; (2) om shows the stream's work record's OPEN ACTS; (3) om shows the stream's unread entries by crest (`lares.since`, S6). Red tests first.";
const LISTED = "! Develop reads green\n\n!! Lane one\n# The RecordingStore test double overrides writeFamily.\n# ✓ Every bag= put lands.\n!! Lane two\n# ~~The ward reads green~~\n# The witness reads the head.";

describe("the work slot's acts", () => {
  test("RED: a work slot names its acts inline as (1) (2) (3), the last cut at its sentence", () => {
    expect(actsOf(INLINE)).toEqual([
      { n: 1, text: "find why the meme never entered the live wiki and cure it", open: true },
      { n: 2, text: "om shows the stream's work record's OPEN ACTS", open: true },
      { n: 3, text: "om shows the stream's unread entries by crest (`lares.since`, S6)", open: true },
    ]);
  });

  test("RED: an inline act ends at its line and its sentence, so a later paragraph's acts never ride inside it", () => {
    const widened = `${INLINE}\n\n!!! Widened\nBeyond acts 1-3: (4) the stream's identity; (5) the streams holding this card.`;
    const acts = actsOf(widened);
    expect(acts.map((a) => a.n)).toEqual([1, 2, 3, 4, 5]);
    expect(acts[2]!.text).toBe("om shows the stream's unread entries by crest (`lares.since`, S6)");
    expect(acts[4]!.text).toBe("the streams holding this card");
  });

  test("RED: a work slot names its acts as TW5 numbered lines; a ✓ or a struck act reads closed", () => {
    expect(actsOf(LISTED).map((a) => [a.n, a.open])).toEqual([[1, true], [2, false], [3, false], [4, true]]);
    expect(actsOf("! No acts here\n\nJust prose.")).toEqual([]);
  });
});

describe("the card inlines the acts and names each author (goalpost 3)", () => {
  const acts = actsOf("Acts: (1) find the cause of `lar:///engine.record.reads`; (2) ✓ show the acts; (3) land it. Red tests first.");

  test("RED: the open acts ride as one line each at the rank, capped with a count of the rest; pulse and an all-closed record give none", () => {
    const measure = openActLines(acts, "measure")!;
    expect(measure.lines).toBe("(1) find the cause of `lar:///engine.record.reads`\n(3) land it");
    expect(measure.scan).toContain("lar:///engine.record.reads");
    const many = actsOf(Array.from({ length: 6 }, (_, i) => `(${i + 1}) act number ${i + 1}`).join("; "));
    expect(openActLines(many, "beat")!.lines).toBe("(1) act number 1\n(2) act number 2\n(3) act number 3\n… 3 more open: read the streams whole");
    expect(openActLines(acts, "pulse")).toBeNull();
    expect(openActLines([{ n: 1, text: "done", open: false }], "measure")).toBeNull();
    expect(openActLines(null, "measure")).toBeNull();
  });

  test("RED: a msg names its author by its msg-from, an entry by its from, else its stream", () => {
    expect(authorOf({ "msg-from": "lar:///a/b", from: "lar:///c", stream: "b" })).toBe("lar:///a/b");
    expect(authorOf({ from: "lar:///c", stream: "b" })).toBe("lar:///c");
    expect(authorOf({ writer: "a:writer", stream: "b" })).toBe("b");
    expect(authorOf({})).toBe("?");
  });
});
