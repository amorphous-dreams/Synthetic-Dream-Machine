/**
 * wiki-parse-page — `lar:///engine.wiki.parses` DRAWS THE PARSE ON EVERY SURFACE: the call awaits `wiki-parse`, the page
 * prints its answer as JSON, and every surface reads one text.
 *
 *   P1  cli · mcp · tw5 · console print the same page; it reads the cut the verb answers
 *   P2  a list past 32 entries stands whole on the page, and a cut past 32 KB prints on one line, whole
 *   P3  a refusal stops the call before the page draws
 */
import { beforeAll, describe, expect, test } from "vitest";
import { makeWikiParseReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, refusalOf, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///engine.wiki.parses";

describe.skipIf(wikiSkip)(`the parse page${skipNote}`, () => {
  let r: CallRig;
  const page = async (params: Record<string, unknown>, surface = "cli"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("wiki-parse", makeWikiParseReactor(r.opts));
    r.table.answer(CARD, "wiki-parse");
  });

  test("P1 — every surface prints the same JSON of the cut", async () => {
    const said = await page({ text: "''bold''", aperture: "beat" });
    expect(said).toContain("\n  ");
    expect(JSON.parse(said)).toMatchObject({ recipe: "default", aperture: "beat", tree: [{ type: "element", tag: "p" }] });
    for (const surface of ["mcp", "tw5", "console"]) expect(await page({ text: "''bold''", aperture: "beat" }, surface), surface).toBe(said);
  });

  test("P2 — forty paragraphs stand whole, and a large cut prints on one line", async () => {
    const forty = JSON.parse(await page({ text: Array.from({ length: 40 }, (_, i) => `para ${i}`).join("\n\n") })) as { tree: unknown[] };
    expect(forty.tree).toHaveLength(40);
    const long = await page({ text: Array.from({ length: 700 }, (_, i) => `''para'' ${i}`).join("\n\n"), "max-bytes": "262144" });
    const read = JSON.parse(long) as { bytes: number; tree: unknown[] };
    expect(read.bytes).toBeGreaterThan(65_536);
    expect(read.tree).toHaveLength(700);
    expect(long).not.toContain("\n");
  });

  test("P3 — a title no wiki holds refuses by code", async () => {
    expect((await refusalOf(page({ title: "No Such Page" }))).reason).toBe("tiddler-absent");
  });
});
