/** `lar:///oracle.calendar.dates` draws today or the day asked, through the one calendar core, on every surface but the terminal's. */
import { beforeAll, describe, expect, test } from "vitest";
import { readDdate, dayEntropy } from "@lararium/mesh/ddate";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///oracle.calendar.dates";

describe.skipIf(wikiSkip)(`the calendar's page${skipNote}`, () => {
  let r: CallRig;
  const said = async (params: Record<string, unknown> = {}, surface = "mcp"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  /** The core's own answer, as the terminal reads it. */
  const core = (...argv: string[]): string => {
    const here = new Date();
    const today = { year: here.getFullYear(), month: here.getMonth() + 1, day: here.getDate() };
    const reading = readDdate(argv, today, dayEntropy(today));
    return reading.kind === "ok" ? reading.text : reading.kind;
  };
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
  });

  test("today's line, the same words the terminal reads", async () => {
    for (const surface of ["mcp", "console", "tw5"]) expect(await said({}, surface)).toBe(core());
  });

  test("a named day reads the dated line, equal numbers kept, and a format rides as the terminal's `+FORMAT`", async () => {
    expect(await said({ day: 2, month: 2, year: 2025 })).toBe(core("2", "2", "2025"));
    expect(await said({ format: "%A, %e of %B, %Y %.", day: 19, month: 2, year: 2025 })).toBe(core("+%A, %e of %B, %Y %.", "19", "2", "2025"));
  });

  test("a day that stands nowhere draws the terminal's words", async () => {
    expect(await said({ day: 30, month: 2, year: 2025 })).toBe("Invalid date -- out of range");
  });
});
