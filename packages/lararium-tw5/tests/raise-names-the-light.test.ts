/**
 * raise-names-the-light — a raise that stops at the pūlama's gate on a light only the operator's route strikes carries that light as
 * its OWN state (vulcan.the-raise.names-the-light-it-needs): the record breathes `owed`, names `owes: operator-light` and the hand
 * that strikes it, and holds every later trunk head unasked until the house moves off the revision it names. The waking card reads
 * the owed light for every face as one line, once per owed light, never once per head.
 *
 * Meme: lar:///ha.ka.ba/shrine/sprite/vulcan#/raise
 */
import { beforeAll, describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { UNFOLD_RANKS, WAKING_CARD_URI, lightCardOf, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { HOUSE_REPO, NODE_FORGE, OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH, VULCAN_RAISE, forgeRepoTitle, trunkFactTitle } from "@lararium/mesh/config-defaults";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { HOUSE_FACT, RAISE, memoryWiki, raiseOwesLight, raisePass } from "../src/vulcan-pass.js";
import { bootTestWiki, GLOBAL_IMPORT, REPO, skipNote, wikiSkip } from "./test-wiki.js";

const SEAT = { forge: NODE_FORGE, repo: HOUSE_REPO };
const HEAD = "b7bc67f2f44df1f23997d7212f170f7455fcbfea", NEXT = "c8cd78a3a55e02a34aa8e8323a281a8566adcafb", OLD = "9f8e7d6c5b4a39281706f5e4d3c2b1a098765432";
const owed = (over: Record<string, string> = {}): Record<string, string> => ({
  title: RAISE, breath: RAISE_OWED_BREATH, owes: OWES_OPERATOR_LIGHT, hand: "lares rite kukulu on a terminal", "caused-by": HEAD, asked: HEAD, revision: OLD,
  subscribable: "raise", place: "host-seat", answer: "owes operator-light: lares rite kukulu on a terminal",
  why: "the pūlama's code closure moved and the keeper's handed run owes the struck fire; lares rite kukulu for b7bc67f2f4 stopped at the pūlama's gate", ...over,
});

describe("RED an owed light holds the raise until the light lands", () => {
  test("the raise record the hand answers rests at the one title the card reads", () => {
    expect(RAISE).toBe(VULCAN_RAISE);
  });

  test("an owed light reads owed only while the house stands on the revision it names", () => {
    expect(raiseOwesLight(owed(), OLD)).toBe(true);
    expect(raiseOwesLight(owed(), OLD.slice(0, 10)), "a prefix names the same revision").toBe(true);
    expect(raiseOwesLight(owed(), HEAD), "the house moved: the light landed").toBe(false);
    expect(raiseOwesLight(owed({ breath: "answered" }), OLD)).toBe(false);
    expect(raiseOwesLight(owed({ owes: "" }), OLD)).toBe(false);
    expect(raiseOwesLight(undefined, OLD)).toBe(false);
  });

  test("a newer trunk head asks no raise over an owed light; once the house moves, the pass asks again", () => {
    const w = memoryWiki([owed(), { title: trunkFactTitle(SEAT), head: NEXT, branch: "develop", ...SEAT }, { title: HOUSE_FACT, revision: OLD, ...SEAT }, { title: forgeRepoTitle(SEAT), trunk: "develop" }]);
    expect(raisePass(w), "every later head waits on the light, never piles up a rite").toBeNull();
    expect(w.get(RAISE)!["breath"]).toBe(RAISE_OWED_BREATH);
    w.put({ title: HOUSE_FACT, revision: HEAD, ...SEAT });
    const asked = raisePass(w);
    expect(asked?.["caused-by"]).toBe(NEXT);
    expect(w.get(RAISE)!["breath"]).toBe("ask");
    expect(w.get(RAISE)!["owes"], "the proposal replaces the owed record whole").toBeUndefined();
  });
});

describe("RED the waking card names an owed light for every face, one line", () => {
  test("the light line names the head, the rite's why and the hand; none where nothing stands owed", () => {
    const line = lightCardOf(owed())!;
    expect(line).toMatch(/^The house owes your light: Vulcan's raise for b7bc67f2f4 waits/);
    expect(line).toContain("the keeper's handed run owes the struck fire");
    expect(line).toContain("your hand: lares rite kukulu on a terminal");
    expect(line).not.toContain("\n");
    expect(lightCardOf(owed({ breath: "answered" }))).toBeNull();
    expect(lightCardOf(owed({ owes: "" }))).toBeNull();
    expect(lightCardOf(null)).toBeNull();
  });

  test("the card call carries the line only where one stands", () => {
    expect(wakingCardCall("vulcan", "pulse", null, { light: lightCardOf(owed()) })).toContain(' light="""The house owes your light:');
    expect(wakingCardCall("vulcan", "pulse", null, {})).not.toContain("light=");
  });
});

const canon = (path: string, title: string): Record<string, string>[] => memeticWikitextDeserializer(readFileSync(`${REPO}bags/lares/${path}`, "utf8"), { title }) as Record<string, string>[];

describe.skipIf(wikiSkip)(`RED the card renders the owed light at every band, for an arm and the familiar${skipNote}`, () => {
  const PET = "light-fixture";
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [...canon("ha.ka.ba/lares/templates/waking-card.mem", WAKING_CARD_URI), { title: `lar:///ha.ka.ba/shrine/spirit/${PET}`, text: "" }] });
  }, 60_000);
  const render = (rank: (typeof UNFOLD_RANKS)[number], light: string | null, seat: "arm" | "familiar" = "arm"): string =>
    e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, rank, null, { light, seat })!);

  test("each band, either seat, carries the one line; a card with no owed light names none", () => {
    const line = lightCardOf(owed())!;
    for (const rank of UNFOLD_RANKS) {
      for (const seat of ["arm", "familiar"] as const) {
        const card = render(rank, line, seat);
        expect(card, `${rank} ${seat}`).toContain(line);
        expect(card.split(line).length - 1, `${rank} ${seat}: once`).toBe(1);
      }
    }
    expect(render("measure", null)).not.toContain("owes your light");
  });
});
