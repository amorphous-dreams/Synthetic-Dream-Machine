/**
 * hold-list — a face's hold list reads and writes as a filter of wiki slugs in its own daemon wiki.
 *
 * RED FIRST, written unrun. The record names what a lit face holds; the vessel's one hold budget grants or refuses each.
 */
import { describe, test, expect } from "vitest";
import { HOLD_LIST_TITLE, holdListFilter, holdListWith, holdListWithout, readHoldList } from "../src/hold-list.js";

const rec = (text?: string) => ({ tiddler: { title: HOLD_LIST_TITLE, ...(text === undefined ? {} : { text }) } });

describe("a face's hold list", () => {
  test("a record reads back its slugs in the order named, each once", () => {
    expect(readHoldList(rec("[[notes]] [[ember-hall]] [[notes]]"))).toEqual(["notes", "ember-hall"]);
  });

  test("bare slugs read the same as bracketed ones", () => {
    expect(readHoldList(rec("notes ember-hall"))).toEqual(["notes", "ember-hall"]);
  });

  test("CONTROL: no record, no text and blank text read as an empty list", () => {
    expect(readHoldList(null)).toEqual([]);
    expect(readHoldList(rec())).toEqual([]);
    expect(readHoldList(rec("  "))).toEqual([]);
  });

  test("the filter a list writes reads back as the same list", () => {
    const slugs = ["notes", "ember-hall", "works"];
    expect(readHoldList(rec(holdListFilter(slugs)))).toEqual(slugs);
    expect(holdListFilter([])).toBe("");
  });

  test("adding a held slug twice and removing an absent one move nothing", () => {
    expect(holdListWith(["a"], "a")).toEqual(["a"]);
    expect(holdListWith(["a"], "b")).toEqual(["a", "b"]);
    expect(holdListWithout(["a", "b"], "a")).toEqual(["b"]);
    expect(holdListWithout(["a"], "z")).toEqual(["a"]);
  });
});
