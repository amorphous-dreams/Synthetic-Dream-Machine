/** A HUM, ONE ASK: the card lands a stream's last words, rests the stream and writes its summoner, unless a partner's finding waits. */
import { beforeEach, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { MSG_ADDRESS } from "../src/msg-verbs.js";
import { callRig, type Answer, type CallRig } from "./door-rig.js";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { ahBirthLine, ahTitleOf } from "@lararium/mesh/spirit-stack";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///face.spirit.breathes", SHRINE = "lar:///ha.ka.ba/shrine/spirit/pueo", OWN = `${SHRINE}/owl.reads.night`, FAR = `${SHRINE}/owl.crosses.water`;
const WORDS = "last $(title)$ <<x>>\n\nline", PAGE = ahTitleOf(OWN, sha256HexSync(ahBirthLine({ stream: OWN, breath: "hum", words: WORDS })).slice(0, 8));
let c: CallRig;
const back = (title: string, more: Record<string, string> = {}): Promise<Answer> => c.on("cli", CARD, { title, words: WORDS, breath: "hum", ...more });
const seat = (title: string, fields: Record<string, string>): void => { c.wiki.addTiddler({ title, ...fields }); };

describe.skipIf(wikiSkip)(`the breath card, on a hum${skipNote}`, () => {
  beforeEach(async () => {
    c = await callRig({ cards: [CARD, MSG_ADDRESS] });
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
    expect(String(landed["human"]).split("\n")).toEqual([`returned: ${OWN}`, '  words landed: 26 chars, 3 lines · "last $(title)$ <<x>>"', `  landed: ${OWN} reads landed abc1234`]);
    expect(landed["messages"]).toEqual([]);
  });

  test("the summoner's stream takes one msg naming the return, sent from the act through the msg door; a msg refused stops no return", async () => {
    const at = `lar://forge/${OWN.slice(7)}`;
    seat(OWN, { breath: "om", text: "the brief", "msg-from": "kolea", "msg-to": at });
    const landed = await back(OWN);
    expect(landed["messages"]).toMatchObject([{ type: "tm-lares-call", word: "msg", title: expect.stringMatching(/^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/kolea\/msg\/hear\/[0-9a-f]{14}$/) }]);
    const entry = (landed["messages"] as Array<{ title: string }>)[0]!.title;
    expect(c.wiki.getTiddler(entry)!.fields).toMatchObject({ stream: "kolea", about: at, note: `return from pueo: its words landed in ${at}` });
    expect(String(landed["human"]).split("\n")).toEqual([`returned: ${at}`, expect.stringContaining("words landed: 26 chars"), `  msg: ${entry} on kolea`]);
    seat(FAR, { breath: "om", text: "another", "msg-from": "No Pet" });
    const lone = await back(FAR);
    expect(lone["wrote"]).toHaveLength(2);
    expect(String(lone["human"])).toContain("no line joined the summoner's stream: stream-malformed");
  });

  test("a secret shape never reaches the stream, and the answer says how many the card struck", async () => {
    const key = "ab".repeat(32), said = await c.on("cli", CARD, { title: OWN, breath: "hum", words: `key ${key}\nand ghp_${"A".repeat(36)}` });
    const page = (said["wrote"] as string[]).find((title) => title !== OWN)!;
    expect(`${c.text(page)}${String(said["human"])}`).not.toMatch(new RegExp(`${key}|ghp_A`));
    expect(String(said["human"])).toContain("  2 secret-shaped strings struck before the words landed");
  });

  test("a return that names no head lays none, and one repeated lands no second page", async () => {
    await back(OWN);
    expect(c.wiki.getTiddler(OWN)!.fields["landed"]).toBeUndefined();
    expect((await back(OWN))["wrote"]).toEqual([OWN]);
    expect(c.text(PAGE)).toContain("last $(title)$");
  });

  test("a partner's finding sent to this bearing and unanswered holds the whole return, and the answer names it; one on the bare pet holds none", async () => {
    seat(`${SHRINE}/msg/hear/f0`, { "msg-to": SHRINE, "msg-from": FAR, note: "finding: the pet's to answer", tags: "" });
    seat(`${SHRINE}/msg/hear/f1`, { "msg-to": OWN, "msg-from": FAR, note: "finding: the $(title)$\n leaks", tags: "" });
    const held = await back(OWN);
    expect(held["wrote"]).toEqual([]);
    expect(String(held["human"]).trimEnd()).toBe(`${SHRINE}/msg/hear/f1 (${FAR}: finding: the $(title)$ leaks)`);
    expect([c.stands(PAGE), c.wiki.getTiddler(OWN)!.fields["breath"]]).toEqual([false, "om"]);
  });

  test("a stream that rests elsewhere, or nowhere, takes nothing and draws nothing", async () => {
    for (const stream of [FAR, `${SHRINE}/owl.never.woke`]) expect(await back(stream)).toMatchObject({ wrote: [], human: "" });
  });
});
