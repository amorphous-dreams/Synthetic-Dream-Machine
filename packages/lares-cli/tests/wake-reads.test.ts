/**
 * wake-reads — what om reads beside the card: the work record's open acts (the work drives, weave#/work-drives), compact at the
 * wake's own aperture.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/work-drives
 */
import { describe, expect, test } from "vitest";
import { actsOf, openActsLine, WORK_PREFIX, workOf } from "../src/wake-reads.js";

const INLINE = "! Weave lives\n\nFound 2026-12-03. Acts: (1) find why the meme never entered the live wiki and cure it; (2) om shows the stream's work record's OPEN ACTS; (3) om shows the stream's unread entries by crest (`lares.since`, S6). Red tests first.";
const LISTED = "! Develop reads green\n\n!! Lane one\n# The RecordingStore test double overrides writeFamily.\n# ✓ Every bag= put lands.\n!! Lane two\n# ~~The ward reads green~~\n# The witness reads the head.";

describe("the work record's acts", () => {
  test("RED: a work record names its acts inline as (1) (2) (3), the last cut at its sentence", () => {
    expect(actsOf(INLINE)).toEqual([
      { n: 1, text: "find why the meme never entered the live wiki and cure it", open: true },
      { n: 2, text: "om shows the stream's work record's OPEN ACTS", open: true },
      { n: 3, text: "om shows the stream's unread entries by crest (`lares.since`, S6)", open: true },
    ]);
  });

  test("RED: a work record names its acts as TW5 numbered lines; a ✓ or a struck act reads closed", () => {
    expect(actsOf(LISTED).map((a) => [a.n, a.open])).toEqual([[1, true], [2, false], [3, false], [4, true]]);
    expect(actsOf("! No acts here\n\nJust prose.")).toEqual([]);
  });

  test("RED: the line names the open acts compact at the rank: pulse counts, beat cuts short, theme reads whole", () => {
    const uri = workOf("weave-lives");
    expect(uri).toBe(`${WORK_PREFIX}weave-lives`);
    const acts = actsOf(INLINE);
    const pulse = openActsLine(uri, acts, "pulse")!;
    expect(pulse).toContain("3 open acts");
    expect(pulse).not.toContain("find why");
    expect(pulse).toContain(`lares get title=${uri} recipe=default aperture=arc`);
    const beat = openActsLine(uri, acts, "beat")!;
    expect(beat).toContain("(1) find why the meme never entered");
    expect(beat).toContain("…");
    expect(openActsLine(uri, acts, "theme")).toContain("(3) om shows the stream's unread entries by crest (`lares.since`, S6)");
    expect(openActsLine(uri, actsOf(LISTED), "measure")).toMatch(/2 open acts.*\(1\) The RecordingStore.*\(4\) The witness reads the head/);
  });

  test("RED: a record that names no act, or holds every act closed, says so in one line; no record answers null", () => {
    expect(openActsLine(workOf("x"), [], "measure")).toMatch(/names no numbered act/);
    expect(openActsLine(workOf("x"), [{ n: 1, text: "done", open: false }], "measure")).toMatch(/every act .* reads closed/);
    expect(openActsLine(workOf("x"), null, "measure")).toBeNull();
  });
});
