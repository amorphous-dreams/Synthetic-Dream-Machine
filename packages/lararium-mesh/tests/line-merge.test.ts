/** line-merge.test — two edits of one text meet by line, and git's own merge reads as the control over random texts. */
import { describe, expect, test } from "vitest";
import { mergeLines } from "../src/line-merge.js";
import { floorMerge } from "../src/floor-overlay.js";
import { mergeTexts } from "../src/meme-merge-git.js";

describe("two edits of one text meet by line", () => {
  const page = ["title", "", "a tpyo here", "", "middle", "", "the old closing", ""].join("\n");

  test("a typo mended here and a paragraph rewritten there both stand", () => {
    const merged = mergeLines(page, page.replace("tpyo", "typo"), page.replace("the old closing", "a new closing\nin two lines"));
    expect(merged).toBe(page.replace("tpyo", "typo").replace("the old closing", "a new closing\nin two lines"));
  });

  test("the same line changed to different words answers null; to one word, that word", () => {
    expect(mergeLines(page, page.replace("middle", "mine"), page.replace("middle", "theirs"))).toBeNull();
    expect(mergeLines(page, page.replace("middle", "both"), page.replace("middle", "both"))).toBe(page.replace("middle", "both"));
  });

  test("a page edited here and rewritten by a release keeps both, with no draft; one line worded twice stands a draft of the person's words", () => {
    const title = "lar:///ha.ka.ba/t/page", at = (text: string) => ({ tiddler: { title, text } });
    const release = page.replace("the old closing", "a new closing");
    const both = floorMerge(title, at(page), at(page.replace("tpyo", "typo")), at(release));
    expect(both).toMatchObject({ conflicts: [], settlesToTheirs: false, merged: { text: release.replace("tpyo", "typo") } });
    const clash = floorMerge(title, at(page), at(page.replace("the old closing", "my closing")), at(release));
    expect(clash).toMatchObject({ conflicts: ["text"], merged: { text: release }, ours: { text: page.replace("the old closing", "my closing") } });
  });

  test("RANDOM: over 150 texts it merges what git merges and writes git's own words", () => {
    let seed = 7;
    const roll = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
    let clean = 0, overlap = 0;
    for (let round = 0; round < 150; round++) {
      const base = Array.from({ length: 6 + roll(20) }, (_, i) => `line ${i}`);
      const edit = (who: string): string[] => base.flatMap((line, i) => { const r = roll(12); return r === 0 ? [] : r === 1 ? [`${who} ${i}`] : r === 2 ? [line, `${who} after ${i}`] : [line]; });
      const [b, o, t] = [base, edit("ours"), edit("theirs")].map((lines) => `${lines.join("\n")}\n`) as [string, string, string];
      const git = mergeTexts({ base: b, ours: o, theirs: t }), here = mergeLines(b, o, t);
      if (here === null) { overlap++; continue; }
      clean++;
      expect(git.conflicts, `git overlaps where this merged:\n${b}\n${o}\n${t}`).toBe(0);
      expect(here).toBe(git.text);
    }
    expect(clean).toBeGreaterThan(20);
    expect(overlap).toBeGreaterThan(20);
  });
});
