/** ONE RETURN, ONE ASK: the card lands a stream's last words and rests the stream, unless a partner's finding waits. */
import { beforeEach, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { CANON, callRig, type Answer, type CallRig } from "./door-rig.js";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { ahBirthLine, ahTitleOf } from "@lararium/mesh/spirit-stack";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///face.spirit.returns", SHRINE = "lar:///ha.ka.ba/shrine/spirit/pueo", OWN = `${SHRINE}/owl.reads.night`, FAR = `${SHRINE}/owl.crosses.water`;
const WORDS = "last $(title)$ <<x>>\n\nline", PAGE = ahTitleOf(OWN, sha256HexSync(ahBirthLine({ stream: OWN, breath: "hum", words: WORDS })).slice(0, 8));
let c: CallRig;
const back = (title: string, more: Record<string, string> = {}): Promise<Answer> => c.on("cli", CARD, { title, words: WORDS, ...more });
const seat = (title: string, fields: Record<string, string>): void => { c.wiki.addTiddler({ title, "$origin-bag": CANON, ...fields }); };

describe.skipIf(wikiSkip)(`the return card${skipNote}`, () => {
  beforeEach(async () => {
    c = await callRig({ cards: [CARD] });
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
    seat(OWN, { breath: "om", text: "the brief", bench: "/b", wires: "a b", refused: "old", why: "old" });
    seat(FAR, { "msg-to": `lar://forge/${FAR.slice(7)}` });
  });

  test("the last words land whole and the stream rests, its brief and bench untouched", async () => {
    const landed = await back(OWN, { landed: "abc1234" });
    expect(new Set(landed["wrote"] as string[])).toEqual(new Set([PAGE, OWN]));
    expect(c.wiki.getTiddler(PAGE)!.fields).toMatchObject({ text: "last $(title)$ <<x>>\n\nline", breath: "hum", bearing: "owl.reads.night" });
    const stream = c.wiki.getTiddler(OWN)!.fields;
    expect(stream).toMatchObject({ breath: "hum", returned: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/), landed: "abc1234", text: "the brief", bench: "/b", wires: "" });
    expect([stream["refused"], stream["why"]]).toEqual([undefined, undefined]);
  });

  test("a return that names no head lays none, and one repeated lands no second page", async () => {
    await back(OWN);
    expect(c.wiki.getTiddler(OWN)!.fields["landed"]).toBeUndefined();
    expect((await back(OWN))["wrote"]).toEqual([OWN]);
    expect(c.text(PAGE)).toContain("last $(title)$");
  });

  test("a partner's finding no entry answered holds the whole return, and the answer names it", async () => {
    seat(`${SHRINE}/msg/hear/f1`, { "msg-to": SHRINE, "msg-from": FAR, note: "finding: the $(title)$\n leaks", tags: "" });
    const held = await back(OWN);
    expect(held["wrote"]).toEqual([]);
    expect(String(held["human"]).trimEnd()).toBe(`${SHRINE}/msg/hear/f1 (${FAR}: finding: the $(title)$ leaks)`);
    expect([c.stands(PAGE), c.wiki.getTiddler(OWN)!.fields["breath"]]).toEqual([false, "om"]);
  });

  test("a stream that rests elsewhere, or nowhere, takes nothing and draws nothing", async () => {
    for (const stream of [FAR, `${SHRINE}/owl.never.woke`]) expect(await back(stream)).toMatchObject({ wrote: [], human: "" });
  });
});
