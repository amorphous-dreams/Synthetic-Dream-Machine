/**
 * merge-grain — the table declares the grain by title and field, never by value; `spliceMembers` edits a list in place to
 * its next value keeping the longest common run; `uniqueMembers` collapses a doubled member to its first place.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/merge-grain
 */
import { describe, test, expect } from "vitest";
import { mergeGrainOf, spliceMembers, uniqueMembers, type MemberList } from "../src/merge-grain.js";
import { FACE_HISTORY_TITLE, FACE_STORY_TITLE } from "../src/face-story.js";

/** A plain array that records the ops a change proxy would take. */
function recorded(start: string[]): { list: MemberList & string[]; ops: string[] } {
  const ops: string[] = [];
  const list = [...start] as unknown as MemberList & string[];
  Object.assign(list, {
    insertAt(i: number, ...v: unknown[]) { ops.push(`+${i}:${v.join(",")}`); (list as string[]).splice(i, 0, ...(v as string[])); },
    deleteAt(i: number, c = 1) { ops.push(`-${i}`); (list as string[]).splice(i, c); },
  });
  return { list, ops };
}

describe("merge-grain", () => {
  test("RED: the face story's list takes members grain; CONTROL: every other title or field stays whole", () => {
    expect(mergeGrainOf(FACE_STORY_TITLE, "list")).toBe("members");
    expect(mergeGrainOf(FACE_STORY_TITLE, "text")).toBe("field");
    expect(mergeGrainOf(FACE_HISTORY_TITLE, "text")).toBe("field");
    expect(mergeGrainOf("Shelf", "list")).toBe("field");
    expect(mergeGrainOf("$:/StoryList", "list")).toBe("field");
  });

  test("RED: spliceMembers reaches the next value and keeps the common run untouched", () => {
    const { list, ops } = recorded(["A", "B", "C"]);
    spliceMembers(list, ["X", "A", "C", "Y"], (v) => v, (m) => m);
    expect([...list]).toEqual(["X", "A", "C", "Y"]);
    expect(ops).toEqual(["+0:X", "-2", "+3:Y"]);   // A and C never move
    const moved = recorded(["A", "B"]);
    spliceMembers(moved.list, ["B", "A"], (v) => v, (m) => m);
    expect([...moved.list]).toEqual(["B", "A"]);
  });

  test("RED: uniqueMembers keeps each member at its first place", () => {
    expect(uniqueMembers(["X", "A", "X", "B", "A"])).toEqual(["X", "A", "B"]);
  });
});
