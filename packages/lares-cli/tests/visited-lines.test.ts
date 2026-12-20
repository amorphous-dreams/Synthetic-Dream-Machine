/**
 * visited-lines — what an ask of many wikis says beside its page (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): how
 * many wikis it asked, each that failed, the faces that stand locked, and the layers it left unsearched.
 */
import { expect, test } from "vitest";
import { foundLine, visitedLines } from "../src/commands/call.js";

test("an ask of many wikis says whom it asked, what failed, who stands locked and what went unsearched", () => {
  expect(visitedLines({ asked: 3, failed: [{ wiki: "lar://yard/", reason: "wiki-unreached: none of its layers stands for mara" }], locked: ["quiet"], unsearched: ["personal", "draft", "temp"] })).toEqual([
    "asked 3 wikis · unsearched: the personal, draft, temp layers",
    "failed lar://yard/ · wiki-unreached: none of its layers stands for mara",
    "locked, so unread: quiet",
  ]);
  expect(visitedLines({ asked: 1, failed: [], locked: [], unsearched: ["personal"] })).toEqual(["asked 1 wiki · unsearched: the personal layers"]);
  expect(foundLine({ found: [{ wiki: "lar://notes/", total: 300 }, { wiki: "engineer:lar://yard/", total: 2 }] })).toBe("found 300 in lar://notes/ · 2 in engineer:lar://yard/");
  expect([foundLine({ found: [] }), foundLine(undefined)]).toEqual([null, null]);
  expect(visitedLines(undefined), "a page of one wiki says none of it").toEqual([]);
});
