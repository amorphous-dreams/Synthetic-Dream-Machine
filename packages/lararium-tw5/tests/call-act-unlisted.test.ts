/**
 * call-act-unlisted — THE SURFACE AS THE DOOR (shape 5, the leap): a call resolves its bearing through the API surface's own
 * filter, `[tag[lar:///ha.ka.ba/lares/api]] :filter[lar.bearing[]match<bearing>]`, so what the surface shows equals what the
 * door does. A carrier the stack seats without the API tag routes nowhere: the call refuses `act-unlisted` and names the
 * listing as its cure (operator, 2026-12-04, RULED on lar:///ha.ka.ba/kahua/memory/work/affords-surface).
 *
 * Meme: lar:///ha.ka.ba/lares/api
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { callReaderOf, floorReaderOf, resolveCall } from "../src/modules/call.js";
import { HOUSE_FILTERS_TITLE } from "../src/house-filters.js";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";

const API = "lar:///ha.ka.ba/lares/api";
const canon = (rel: string): string => readFileSync(new URL(`../../../bags/lares/${rel}`, import.meta.url), "utf8");

/** A small carrier: its root (tagged as given), its skins (the cli spells `word`). */
const carrier = (bearing: string, word: string, tags: string) => [
  { title: `lar:///${bearing}`, tags, text: `! ${bearing} ~ a test act`, role: "a test act" },
  { title: `lar:///${bearing}#/skins`, text: `<<has entity=\`skin\` name=\`cli\` params=\`spells/[[lares ${word}]] grammar/call ~ the terminal\`>>` },
  { title: `lar:///${bearing}#/takes`, text: "" },
];

async function wiki() {
  const engine = await bootTestWiki({ tiddlers: [
    ...carrier("test.echo.answers", "echo", API),
    ...carrier("test.ghost.answers", "ghost", ""),
  ] });
  return engine;
}

describe.skipIf(wikiSkip)("the door resolves a bearing through the API surface", () => {
  test("the reader lists a tagged carrier by its bearing, through the compass", async () => {
    const engine = await wiki();
    const reader = callReaderOf(engine.wiki as never);
    expect(reader.listed?.("lar:///test.echo.answers")).toEqual(["lar:///test.echo.answers"]);
    expect(reader.listed?.("lar:///test.ghost.answers")).toEqual([]);
  });

  test("a listed act resolves; a carrier seated without the API tag refuses act-unlisted, naming the listing", async () => {
    const engine = await wiki();
    const reader = callReaderOf(engine.wiki as never);
    expect(resolveCall(reader, "echo", {})).toEqual({ address: "lar:///test.echo.answers", carrier: "lar:///test.echo.answers" });
    let refusal: unknown;
    try { resolveCall(reader, "ghost", {}); } catch (e) { refusal = e; }
    expect(refusal).toMatchObject({ reason: "act-unlisted" });
    expect(String((refusal as { cure?: string }).cure)).toContain(`[tag[${API}]]`);
  });

  test("a seated filters carrier re-seats the compass, and the listing follows it", async () => {
    const engine = await wiki();
    const text = canon("ha.ka.ba/lares/api/filters.mem").replace("[removeprefix[lar:///]split[/]first[]split[#]first[]] :filter[split[.]count[]match[3]]", "[removeprefix[lar:///]match[nothing.answers.here]]");
    engine.ingestCarrier(HOUSE_FILTERS_TITLE, text);
    expect(callReaderOf(engine.wiki as never).listed?.("lar:///test.echo.answers")).toEqual([]);
  });

  test("the floor lists what the pack baked beneath the stack", async () => {
    const engine = await bootTestWiki({ tiddlers: [] });
    const floor = { hash: "h", records: { "lar:///test.echo.answers": "! test.echo.answers ~ baked", "lar:///test.echo.answers#/skins": "<<has entity=`skin` name=`cli` params=`spells/[[lares echo]] grammar/call ~ the terminal`>>" } };
    const reader = floorReaderOf(callReaderOf(engine.wiki as never), floor);
    expect(reader.listed?.("lar:///test.echo.answers")).toEqual(["lar:///test.echo.answers"]);
  });
});
