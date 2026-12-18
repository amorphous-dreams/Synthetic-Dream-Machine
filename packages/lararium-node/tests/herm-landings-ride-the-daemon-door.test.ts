/**
 * herm-landings-ride-the-daemon-door — THE VESSEL'S HERM LANDINGS TAKE THE DAEMON'S PUT (stage.loads.under-its-peak).
 *
 * The live meter logged `load bill for Y4SUMbNjCwfU… waits: no handler for "tiddler-put"`: the load bill, the lei board and
 * the restand proposal each placed a `tiddler-put` onto the herm's wiki-island road (`placeWikiVerb`). Every wiki island serves the same table (the
 * residency verbs and `system-alert`); record verbs ride the daemon island for every wiki. The cure routes each through
 * `hermPut(hermAsk, HERM_WIKI_SLUG)`: the daemon island's `tiddler-put`, `recipe: "herm"
 * (the tw5 tiddler-verbs suite lands all three in a herm wiki through it).
 *
 *   W1  no landing in the node vessel places a verb into the herm wiki island
 *   W2  the load bill, the lei board and the restand proposal each name the herm's write door
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";

const VESSEL = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");

describe("the vessel's herm landings ride the daemon's put", () => {
  test("W1 — no landing places a verb into the herm wiki island", () => {
    expect(VESSEL).not.toMatch(/placeWikiVerb\(\s*HERM_WIKI_SLUG/);
  });

  test("W2 — the load bill, the lei board and the restand proposal each name the herm's write door", () => {
    expect(VESSEL).toMatch(/loadBill\.bind\(hermPut\(hermAsk, HERM_WIKI_SLUG\)\)/);
    expect(VESSEL).toMatch(/leiBoard: hermPut\(hermAsk, HERM_WIKI_SLUG\)/);
    expect(VESSEL).toMatch(/proposeRestand\(hermPut\(hermAsk, HERM_WIKI_SLUG\)/);
  });
});
