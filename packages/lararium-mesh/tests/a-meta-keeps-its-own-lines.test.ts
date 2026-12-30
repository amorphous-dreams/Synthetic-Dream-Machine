/** A person's `.meta` keeps its own lines: the order, the spacing and the line ends they gave it. */
import { expect, test } from "vitest";
import { metaInItsOwnOrder } from "../src/carrier-form.js";

const DRAWN = "author: Someone\nbook: one\ncaption: The Shore\ntitle: a\ntype: text/x-markdown";
const THEIRS = "title: a\ncaption:   The Shore\nauthor: Someone\ntype: text/x-markdown\nbook: one\n";

test("a file that says the same fields stays byte for byte, whatever its order, spacing or line ends", () => {
  for (const file of [THEIRS, THEIRS.trimEnd(), THEIRS.replaceAll("\n", "\r\n"), `# my own note\n${THEIRS}`]) expect(metaInItsOwnOrder(file, DRAWN)).toBe(file);
});

test("a changed value takes its line's place, a new field comes last and a dropped one leaves", () => {
  const now = "author: Someone\ncaption: The Reef\nmodified: 2026\ntitle: a\ntype: text/x-markdown";
  expect(metaInItsOwnOrder(THEIRS, now)).toBe("title: a\ncaption: The Reef\nauthor: Someone\ntype: text/x-markdown\nmodified: 2026\n");
});

test("a file no reader can match line by line answers the drawn block", () => {
  for (const file of ["title: a\ntitle: b\n", "words of no field\n"]) expect(metaInItsOwnOrder(file, DRAWN)).toBe(DRAWN);
});
