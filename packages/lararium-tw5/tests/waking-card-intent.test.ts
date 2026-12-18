/**
 * waking-card-intent — THE SHRINE HOLDS ONE CLEAR INTENT, AND EACH STREAM CLARIFIES AN ASPECT OF IT (mantle.holds.intent): the
 * waking card shows the shrine's intent heading and the stream's aspect line at every aperture band, for the arm and the familiar.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, test, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { UNFOLD_RANKS, WAKING_CARD_URI, wakingCardCall, type WakingRead } from "@lararium/mesh/spirit-unfold";
import { aspectLineOf } from "@lararium/mesh/spirit-shrine";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, GLOBAL_IMPORT, REPO, wikiSkip, skipNote } from "./test-wiki.js";

type Rec = Record<string, string | string[]>;
const PET = "mantle-fixture";
const BARE = "mantle-bare";
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const BEARING = "om.seeds.the-intent";
const STREAM = `${SHRINE}/${BEARING}`;
const HEADING = "mantle-fixture ~ every shrine holds one clear intent";
const ASPECT = aspectLineOf(PET, BEARING, HEADING);
const canon = (path: string, title: string): Rec[] => memeticWikitextDeserializer(readFileSync(`${REPO}bags/lares/${path}`, "utf8"), { title }) as Rec[];

describe.skipIf(wikiSkip)(`the waking card carries the intent and the aspect${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...canon("ha.ka.ba/lares/templates/waking-card.mem", WAKING_CARD_URI),
      ...canon("ha.ka.ba/lares/api/pono/weave.mem", "lar:///ha.ka.ba/lares/api/pono/weave"),
      { title: SHRINE, text: "" },
      { title: `${SHRINE}#/intent`, text: `\n! ${HEADING}\n\nThe grounds to read first.` },
      { title: STREAM, breath: "om", text: `${ASPECT}\nlanded the first act` },
    ] });
  }, 60_000);
  const render = (pet: string, aperture: (typeof UNFOLD_RANKS)[number], read?: WakingRead): string =>
    e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(pet, aperture, null, read)!);
  const ARM: WakingRead = { stream: { at: STREAM, words: `${ASPECT}\nlanded the first act` } };

  test("RED: the intent heading rides every band, for the arm and the familiar", () => {
    for (const rank of UNFOLD_RANKS) {
      expect(render(PET, rank, ARM), rank).toContain(`Your intent: ${HEADING}`);
      expect(render(PET, rank, { seat: "familiar" }), rank).toContain(`Your intent: ${HEADING}`);
    }
  });

  test("RED: the stream's aspect line rides every band", () => {
    const said = ASPECT.replace("''Aspect.'' ", "");
    for (const rank of UNFOLD_RANKS) expect(render(PET, rank, ARM), rank).toContain(`your aspect (the part of the intent your bearing clarifies): ${said}`);
  });

  test("RED: a shrine holding no intent names the om that seeds it, and a shrine with no stream names the om that opens one", () => {
    const card = render(BARE, "measure");
    expect(card).toContain(`Your intent: none stands in your shrine's #/intent; seed it: lares spirit om ${BARE} intent='<what this spirit wants>'`);
    expect(card).toContain(`Or open one on the aspect its bearing clarifies: lares spirit om ${BARE} bearing=<heading.angle.dynamic>`);
  });
});
