/** TWO SIDES THAT HOLD NO SHARED HISTORY MEET BY AUTOMERGE, and a clash stands only where Automerge keeps one. */
import { describe, expect, test } from "vitest";
import { oneMerge } from "../src/one-merge.js";

const L = "one\ntwo\nthree\nfour\n", base = { title: "Soup", type: "text/vnd.tiddlywiki", text: L, tags: ["a"], caption: "hot" };
const { caption: _caption, ...bare } = base;
type Side = Record<string, unknown>;

describe("one merge", () => {
  test.each<[string, Side, Side, Side]>([
    ["two fields", { ...base, text: "ONE\ntwo\nthree\nfour\n" }, { ...base, caption: "cold" }, { ...base, text: "ONE\ntwo\nthree\nfour\n", caption: "cold" }],
    ["two lines", { ...base, text: "ONE\ntwo\nthree\nfour\n" }, { ...base, text: "one\ntwo\nthree\nFOUR\n" }, { ...base, text: "ONE\ntwo\nthree\nFOUR\n" }],
    ["the same words on both sides", { ...base, text: "same" }, { ...base, text: "same" }, { ...base, text: "same" }],
    ["a page put again in another shape, and a line", { title: "Soup", type: "text/plain", text: L, colour: "red" }, { ...base, text: "ONE\ntwo\nthree\nfour\n" }, { title: "Soup", type: "text/plain", text: "ONE\ntwo\nthree\nfour\n", colour: "red" }],
    ["a field one side drops and the other edits", bare, { ...base, caption: "cold" }, { ...base, caption: "cold" }],
  ])("%s weave with no clash, whichever side brings which", (_name, x, y, page) => {
    for (const [ours, theirs] of [[x, y], [y, x]] as const) {
      const met = oneMerge("Soup", base, ours, theirs);
      expect(met).toEqual({ merged: page, conflicts: [], ours: page });
    }
  });

  test("two tags weave, over a page that held tags and over one that held none", () => {
    for (const began of [["a"], undefined]) {
      const of = (tag: string): Side => ({ title: "Soup", tags: [...(began ?? []), tag] });
      const met = oneMerge("Soup", { title: "Soup", ...(began ? { tags: began } : {}) }, of("x"), of("y"));
      expect([[...(met.merged["tags"] as string[])].sort(), met.conflicts]).toEqual([[...(began ?? []), "x", "y"], []]);
    }
  });

  test("at one line theirs stands, ours keeps its words, and the lines beside it weave, however much each side writes", () => {
    const long = Array.from({ length: 60 }, (_, i) => `line ${i}\n`).join(""), at = (words: string, more = ""): Side => ({ ...base, text: long.replace("line 30\n", `${words}\n`) + more, caption: words });
    for (const [mine, yours] of [["mine", "yours"], ["yours", "mine"]] as const) {
      const met = oneMerge("Soup", { ...base, text: long }, at(mine, "my end\n"), { ...at(yours), tags: ["a", "b"] });
      expect(met.conflicts).toEqual(["caption", "text"]);
      expect(met.merged).toEqual({ ...base, tags: ["a", "b"], caption: yours, text: long.replace("line 30\n", `${yours}\n`) + "my end\n" });
      expect(met.ours).toEqual({ ...base, tags: ["a", "b"], caption: mine, text: long.replace("line 30\n", `${mine}\n`) + "my end\n" });
    }
  });
});
