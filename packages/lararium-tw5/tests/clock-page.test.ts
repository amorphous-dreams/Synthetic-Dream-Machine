/**
 * clock-page — `lar:///realm.cabal.clocks` DRAWS THE CAPTURE-CLOCK: the seat awaits `realm-clock`, whose answer carries the standing.
 *
 *   K1  cli · mcp · tw5 · console print the same numbers and standing line
 *   K2  a realm nobody feeds says so
 *   K3  a malformed realm refuses by code
 */
import { beforeAll, describe, expect, test } from "vitest";
import { realmFeedSlotValue, realmFeedWrite } from "@lararium/mesh/cabal-realm-clock";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeRealmClockReactor } from "../src/cabal-realm-verbs.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, refusalOf, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///realm.cabal.clocks";
const FED = "a".repeat(64), DARK = "d".repeat(64), WRITER = "b".repeat(64);

describe.skipIf(wikiSkip)(`the clock page${skipNote}`, () => {
  let r: CallRig;
  const page = async (params: Record<string, unknown>, surface = "cli"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  beforeAll(async () => {
    const store = new MemoryTiddlerStore();
    const feed = realmFeedWrite(FED, WRITER, new Map());
    await store.put({ tiddler: { title: feed.slotUri, text: realmFeedSlotValue({ epoch: feed.epoch }) }, meta: {} } as never, { kind: "lares-verb", requestId: "r" } as never);
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("realm-clock", makeRealmClockReactor({ resolveStore: async () => store }));
    r.table.answer(CARD, "realm-clock");
  });

  test("K1 — every surface prints the numbers and the standing", async () => {
    const said = await page({ realm: FED });
    expect(said).toContain(`realm ${FED}`);
    expect(said).toContain("maintainers: 1   effective epoch: 1");
    expect(said).toContain(`         1  ${WRITER}`);
    expect(said).toContain("standing:    VISIT — ONE face feeds");
    for (const surface of ["mcp", "tw5", "console"]) expect(await page({ realm: FED }, surface), surface).toBe(said);
  });

  test("K2 — an unfed realm says so", async () => {
    const said = await page({ realm: DARK });
    expect(said).toContain("nobody feeds it here");
    expect(said).not.toContain("standing:");
  });

  test("K3 — a malformed realm refuses", async () => {
    expect((await refusalOf(page({ realm: "nope" }))).reason).toBe("usage");
  });
});
