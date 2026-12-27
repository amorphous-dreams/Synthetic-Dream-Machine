/**
 * BOTH HOUSE PALETTES NAME EVERY COLOUR. `<<colour …>>` falls back to the stock `$:/palettes/Vanilla`, a light palette,
 * wherever the chosen palette leaves a name out, so one missing name paints a white tab or a white shadow on a dark page.
 * The vendored core's own palette supplies the names.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const read = (path: string): Map<string, string> => {
  const file = readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const body = file.slice(file.indexOf("\n\n") + 2);
  return new Map(body.split("\n").filter((line) => line.includes(":")).map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]));
};
const VANILLA = read("../../../TiddlyWiki5/core/palettes/Vanilla.tid");
const house = (shade: string): Map<string, string> => read(`../tiddlers-lararium/glass/gruvbox-${shade}-palette.tid`);

/** Follows a `<<colour other>>` chain to the literal at its end; a name the palette leaves out, or a loop, throws. */
const literal = (palette: Map<string, string>, name: string, seen = new Set<string>()): string => {
  const value = palette.get(name);
  if (value === undefined || seen.has(name)) throw new Error(`colour chain breaks at ${name}`);
  const next = /^<<colou?r ([a-z0-9-]+)>>$/.exec(value)?.[1];
  return next ? literal(palette, next, seen.add(name)) : value;
};

/** HSL lightness above 90%, for hex and rgb() literals and the word `white`. */
const nearWhite = (value: string): boolean => {
  if (value.toLowerCase() === "white") return true;
  const hex = /^#([0-9a-f]{3,8})$/i.exec(value)?.[1];
  const wide = hex && hex.length < 6 ? [...hex].map((digit) => digit + digit).join("") : hex;
  const channels = wide ? [0, 2, 4].map((at) => parseInt(wide.slice(at, at + 2), 16)) : /^rgba?\(([^)]+)\)$/i.exec(value)?.[1]!.split(",").slice(0, 3).map(Number);
  return channels !== undefined && (Math.max(...channels) + Math.min(...channels)) / 2 / 255 > 0.9;
};

describe("house palettes", () => {
  test.each(["dark", "light"])("gruvbox-%s sets every name Vanilla sets", (shade) => {
    const palette = house(shade);
    expect(VANILLA.size, "Vanilla's names read").toBeGreaterThan(100);
    expect([...VANILLA.keys()].filter((name) => !palette.has(name))).toEqual([]);
  });

  test.each(["dark", "light"])("gruvbox-%s names the rubric's three colours", (shade) => {
    const palette = house(shade);
    for (const name of ["rubric-foreground", "rubric-background", "rubric-rule"]) expect(() => literal(palette, name), name).not.toThrow();
    // The ground stands one step off the tiddler's own.
    expect(literal(palette, "rubric-background")).not.toBe(literal(palette, "tiddler-background"));
  });

  test.each(["dark", "light"])("gruvbox-%s: every colour chain ends at a literal", (shade) => {
    const palette = house(shade);
    for (const name of palette.keys()) expect(() => literal(palette, name), name).not.toThrow();
  });

  test("the dark palette lays no white or near-white ground", () => {
    const palette = house("dark");
    const grounds = [...palette.keys()].filter((name) => /(^|-)background(-|$)|backdrop$/.test(name));
    expect(grounds.filter((name) => nearWhite(literal(palette, name)))).toEqual([]);
  });

  test("the near-white reading catches Vanilla's own grounds", () => {
    expect(["#fff", "#ffffff", "white", "#f7f7f9", "rgb(250,250,250)"].every(nearWhite)).toBe(true);
    expect(["#ebdbb2", "#282828", "transparent", "inherit"].some(nearWhite)).toBe(false);
  });
});
