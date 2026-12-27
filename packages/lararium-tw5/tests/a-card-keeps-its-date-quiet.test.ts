/**
 * A CARD KEEPS ITS DATE QUIET.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * A river at rest draws its pages as cards (lar:///ha.ka.ba/course/the-river-and-the-way-back). Seven full dates in a
 * column outweigh seven names, and a card answers "which page" before "when". The date stays one pointer or one key's
 * focus away, and a page that stands whole draws it as before.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * The card's stylesheet hides the trail line's date and the core's own subtitle line at pulse and beat, and shows both
 * again under hover and focus. No rule touches a frame that wears neither grain.
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";

/** The stylesheet with its comments set aside, so a selector list reads as selectors alone. */
const sheet = readFileSync(new URL("../tiddlers/frame-grain-style.tid", import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** The declarations of the first rule whose selector list holds every given selector. */
const ruleOf = (...selectors: string[]): string | undefined =>
  [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => selectors.every((s) => m[1]!.split(",").map((x) => x.trim()).includes(s)))?.[2];

const CARDS = [".tc-tiddler-frame.lar-at-pulse", ".tc-tiddler-frame.lar-at-beat"];
const DATES = [".lar-trail-when", ".tc-subtitle"];

describe("a card keeps its date quiet", () => {
  test("at pulse and beat the date draws nothing", () => {
    const at = CARDS.flatMap((c) => DATES.map((d) => `${c} ${d}`));
    expect(ruleOf(...at)).toMatch(/display:\s*none/);
  });
  test("a pointer or a key's focus brings it back", () => {
    const at = CARDS.flatMap((c) => [":hover", ":focus-within"].flatMap((s) => DATES.map((d) => `${c}${s} ${d}`)));
    expect(ruleOf(...at)).toMatch(/display:\s*revert/);
  });
  test("no date rule names a frame without a grain", () => {
    const loose = [...sheet.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1]!.split(",").map((x) => x.trim()))
      .filter((s) => DATES.some((d) => s.endsWith(d)) && !CARDS.some((c) => s.startsWith(c)));
    expect(loose).toEqual([]);
  });
});
