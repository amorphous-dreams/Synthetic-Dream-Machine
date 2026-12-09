/**
 * wake-reads — what om reads beside the card: the work record's open acts (the work drives, weave#/work-drives), compact at the
 * wake's own aperture.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/work-drives
 */
import { describe, expect, test } from "vitest";
import { actsOf, authorOf, heardLine, identityLine, openActLines, openActsLine, SEAT_PREFIX, seatOf, WORK_PREFIX, workOf } from "../src/wake-reads.js";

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

  test("RED: an inline act ends at its line and its sentence, so a later paragraph's acts never ride inside it", () => {
    const widened = `${INLINE}\n\n!!! Widened\nBeyond acts 1-3: (4) the stream's identity; (5) the streams holding this card.`;
    const acts = actsOf(widened);
    expect(acts.map((a) => a.n)).toEqual([1, 2, 3, 4, 5]);
    expect(acts[2]!.text).toBe("om shows the stream's unread entries by crest (`lares.since`, S6)");
    expect(acts[4]!.text).toBe("the streams holding this card");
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

describe("the stream's unread entries, its comms via TiddlyWiki (weave#/hearing)", () => {
  const rows = [
    { title: "e1", fields: { note: "finding: the floor reads stale since 11-20, so canon never reaches h1", writer: "weave-lives:reader" } },
    { title: "e2", fields: { note: "claims: act 3", writer: "weave-lives:surveyor" } },
    { title: "e3", fields: { note: "beat three", writer: "weave-lives:surveyor" } },
    { title: "e4", fields: { note: "beat four", writer: "weave-lives:surveyor" } },
  ];

  test("RED: the line names the unread count and each entry's writer and note, compact at the rank", () => {
    const pulse = heardLine("weave-lives#1", rows, "pulse")!;
    expect(pulse).toContain("4 unread on weave-lives#1");
    expect(pulse).not.toContain("by crest");
    expect(pulse).not.toContain("finding:");
    expect(pulse).toContain("lares get filter='[lares.heard[weave-lives#1]]' recipe=default");
    const beat = heardLine("weave-lives#1", rows, "beat")!;
    expect(beat).toContain("weave-lives:reader: finding: the floor reads stale");
    expect(beat).toContain("…");
    expect(beat).toContain("1 more");
    expect(heardLine("weave-lives#1", rows, "theme")).toContain("weave-lives:reader: finding: the floor reads stale since 11-20, so canon never reaches h1");
  });

  test("RED: nothing unread reads one short line; an unread read (null) gives none", () => {
    expect(heardLine("weave-lives#1", [], "measure")).toBe("Nothing unread on weave-lives#1: your seat's heard cursor holds every partner beat.");
    expect(heardLine("weave-lives#1", null, "measure")).toBeNull();
  });
});

describe("the stream's identity from its seat card (widened act 4)", () => {
  const SEAT = `${SEAT_PREFIX}weave-lives/weave-lives`;
  const fields = { holder: "weave-lives:writer", current: "auto", body: "agent", session: "lar://weave-lives@bench18/weave.reaches.every-wake", bench: "/home/x/bench18", branch: "spirit/weave-lives" };

  test("RED: the seat keys on pet + bearing: a bare pet names its own seat, a bearing its Ha term, a #<n> none", () => {
    // A seat keys on pet + bearing: a #<n> reads no seat; a bearing reads its Ha term.
    expect(seatOf("weave-lives#2")).toBeNull();
    expect(seatOf("weave-lives", "river.crossing.holds")).toBe(`${SEAT_PREFIX}weave-lives/river`);
    expect(seatOf("weave-lives", "two.terms")).toBeNull();
    expect(seatOf("weave-lives")).toBe(SEAT);
  });

  test("RED: the line names holder, current, body, place, bench and branch; pulse keeps the holder and the seat alone", () => {
    const measure = identityLine(SEAT, fields, "measure")!;
    expect(measure).toContain("You stream as weave-lives:writer");
    expect(measure).toContain("current auto");
    expect(measure).toContain("body agent");
    expect(measure).toContain("at bench18");
    expect(measure).toContain("bench /home/x/bench18");
    expect(measure).toContain("branch spirit/weave-lives");
    expect(measure).toContain(SEAT);
    const pulse = identityLine(SEAT, fields, "pulse")!;
    expect(pulse).toContain("weave-lives:writer");
    expect(pulse).not.toContain("bench /home");
    expect(identityLine(SEAT, null, "measure")).toBeNull();
    expect(identityLine(SEAT, {}, "measure")).toBeNull();
  });
});

describe("the card inlines the acts and names each author (goalpost 3)", () => {
  const acts = actsOf("Acts: (1) find the cause of `lar:///engine.record.reads`; (2) ✓ show the acts; (3) land it. Red tests first.");

  test("RED: the open acts ride as one line each at the rank, capped with a count of the rest; pulse and an all-closed record give none", () => {
    const measure = openActLines(acts, "measure")!;
    expect(measure.lines).toBe("(1) find the cause of `lar:///engine.record.reads`\n(3) land it");
    expect(measure.scan).toContain("lar:///engine.record.reads");
    const many = actsOf(Array.from({ length: 6 }, (_, i) => `(${i + 1}) act number ${i + 1}`).join("; "));
    expect(openActLines(many, "beat")!.lines).toBe("(1) act number 1\n(2) act number 2\n(3) act number 3\n… 3 more open: read the record whole");
    expect(openActLines(acts, "pulse")).toBeNull();
    expect(openActLines([{ n: 1, text: "done", open: false }], "measure")).toBeNull();
    expect(openActLines(null, "measure")).toBeNull();
  });

  test("RED: an entry with no writer names its author from its stream, then its seat, and the line never prints a bare question mark", () => {
    expect(authorOf({ writer: "a:writer", stream: "b#1" })).toBe("a:writer");
    expect(authorOf({ stream: "b#1", seat: "codex" })).toBe("b#1");
    expect(authorOf({ seat: "codex" })).toBe("codex");
    const line = heardLine("p#1", [{ title: "e", fields: { note: "a beat", stream: "partner#2" } }, { title: "f", fields: { note: "another", seat: "codex" } }], "measure")!;
    expect(line).toContain("partner#2: a beat; codex: another");
  });
});
