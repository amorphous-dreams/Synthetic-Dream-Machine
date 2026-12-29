/**
 * THE TOOLBAR RESTS UNTIL ASKED.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * A page that stands whole carried eight buttons at full ink beside its name, the loudest thing left on the frame
 * (lar:///ha.ka.ba/course/the-view-frame-fits-the-dreamdom). A reader asks for them with a pointer or a key; until then the
 * name leads. The dial keeps its ink, since it tells where the window stands, and a screen with no pointer hides nothing.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * At measure, arc and theme the stylesheet draws every toolbar child but the dial faint, whole again under hover and focus,
 * and whole at rest where the device reports no hover.
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";

/** The stylesheet with its comments set aside, so a selector list reads as selectors alone. */
const sheet = readFileSync(new URL("../tiddlers/frame-grain-style.tid", import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** Every rule as [selectors, declarations, inside a no-hover block]. */
const rules = (css: string, touch: boolean): [string[], string, boolean][] =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.split(",").map((x) => x.trim()), m[2]!, touch]);
const touchBlocks = [...sheet.matchAll(/@media \(hover: none\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!);
const all = [...rules(sheet.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, ""), false), ...touchBlocks.flatMap((b) => rules(b, true))];
const ruleOf = (touch: boolean, ...selectors: string[]): string | undefined =>
  all.find(([list, , t]) => t === touch && selectors.every((s) => list.includes(s)))?.[1];

const WHOLE = ["measure", "arc", "theme"].map((g) => `.tc-tiddler-frame.lar-at-${g}`);
const BUTTONS = ".tc-titlebar > .tc-tiddler-controls > :not(.lar-dial)";

describe("the toolbar rests until asked", () => {
  test("on a page that stands whole the buttons draw faint, and the dial stays out of the rule", () => {
    const rule = ruleOf(false, ...WHOLE.map((f) => `${f} ${BUTTONS}`));
    expect(rule).toBeDefined();
    expect(Number(/opacity:\s*([\d.]+)/.exec(rule!)?.[1])).toBeLessThan(0.5);
  });
  test("a pointer or a key's focus brings them back whole", () => {
    const asked = WHOLE.flatMap((f) => [":hover", ":focus-within"].map((s) => `${f}${s} ${BUTTONS}`));
    expect(ruleOf(false, ...asked)).toMatch(/opacity:\s*1\b/);
  });
  test("a screen with no pointer keeps every button in sight", () => {
    expect(ruleOf(true, ...WHOLE.map((f) => `${f} ${BUTTONS}`))).toMatch(/opacity:\s*1\b/);
  });
});

// A card's dial turns that card alone, so a card turned down shows its own way back with no pointer over it.
describe("a card turned down keeps its way back", () => {
  const CARDS = ["pulse", "beat"].map((g) => `.tc-tiddler-frame.lar-at-${g}`);

  test("at pulse and beat every other button rests out of sight, and the dial stays out of the rule", () => {
    expect(ruleOf(false, ...CARDS.map((f) => `${f} ${BUTTONS}`))).toMatch(/opacity:\s*0\s*;/);
  });
  test("no rule fades the whole toolbar of a card's view, so nothing fades the dial with it", () => {
    const whole = all.filter(([list, body]) => list.some((s) => /lar-at-(pulse|beat)[^ ]* \.tc-tiddler-controls$/.test(s) && !s.includes("edit-frame")) && /opacity/.test(body));
    expect(whole).toEqual([]);
  });
  test("a pointer or a key's focus brings the buttons back, and a screen with no pointer keeps them half in sight", () => {
    expect(ruleOf(false, ...CARDS.flatMap((f) => [":hover", ":focus-within"].map((s) => `${f}${s} ${BUTTONS}`)))).toMatch(/opacity:\s*1\b/);
    expect(ruleOf(true, ...CARDS.map((f) => `${f} ${BUTTONS}`))).toMatch(/opacity:\s*0\.55/);
  });
});
