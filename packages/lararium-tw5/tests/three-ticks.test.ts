// vm-grammar-boundary: exempt (this suite reads the scanner's own quoted run, the module under test)
import { expect, test } from "vitest";
import { parseMemeText } from "../src/meme-ast/parse.js";
import { ATTR_RUN } from "../src/meme-ast/scanner.js";

// `pranala` and `kahea` look ahead through the same run once per mark they meet, so their count stays small; doubling would hang at eighty.
test.each([["note", 2000], ["pranala", 200], ["kahea", 200], ["pono", 200], ["hoike", 200]])("three ticks read one way, so half-quoted %s marks cost no doubling", (name, count) => {
  const { failures, nodes } = parseMemeText("lar:///t/page", `<<~ ${name} from=\`\`\`q\n`.repeat(count));
  expect(nodes.length + failures.length).toBeGreaterThan(0);
});

test("a quoted run keeps its three spellings: single, empty and triple", () => {
  const run = new RegExp(`^${ATTR_RUN}$`);
  for (const text of ["a=`b`", "a=`` b=`c`", "a=```b `c` >> d```"]) expect(run.test(text), text).toBe(true);
  expect(run.test("a=```b")).toBe(false);
});
