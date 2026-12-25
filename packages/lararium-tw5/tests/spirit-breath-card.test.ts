/** ONE BREATH, ONE ASK: the card lands a breath once where its stream rests, and its page draws the weave. */
import { beforeAll, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { CANON, callRig, type Answer, type CallRig } from "./door-rig.js";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { ahBirthLine, ahTitleOf } from "@lararium/mesh/spirit-stack";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///face.spirit.breathes", SHRINE = "lar:///ha.ka.ba/shrine/spirit/pueo", OWN = `${SHRINE}/owl.reads.night`, FAR = `${SHRINE}/owl.crosses.water`;
let c: CallRig;
const breathe = (title: string, words = "landed"): Promise<Answer> => c.on("cli", CARD, { title, words });
const pageOf = (stream: string, words: string): string => ahTitleOf(stream, sha256HexSync(ahBirthLine({ stream, breath: "ah", words })).slice(0, 8));

describe.skipIf(wikiSkip)(`the breath card${skipNote}`, () => {
  beforeAll(async () => {
    c = await callRig({ cards: [CARD] });
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
    const seat = (title: string, fields: Record<string, string>): void => { c.wiki.addTiddler({ title, "$origin-bag": CANON, ...fields }); };
    seat(SHRINE, { text: "the shrine" });
    seat(OWN, { breath: "om", text: "the brief" });
    seat(FAR, { "msg-to": `lar://forge/${FAR.slice(7)}` });
    for (let n = 1; n <= 6; n++) seat(`${SHRINE}/owl.hunts.mice/ah/0000000${n}`, { breath: "ah", bearing: "owl.hunts.mice", created: `2026122401000000${n}`, text: `\n  word   $(title)$ ${n}\nmore` });
    seat(`${SHRINE}/ah/0000000r`, { breath: "ah", created: "20261224020000000", text: "z".repeat(210) });
  });

  test("a breath lands whole and once, and the answer draws the five newest siblings, never its own", async () => {
    const words = "first $(title)$ <<x>> [[y]]\n\n`last`", page = pageOf(OWN, words);
    const landed = await breathe(OWN, `${words}\n`);
    expect(landed["wrote"]).toEqual([page]);
    expect(String(landed["human"]).split("\n")).toEqual([
      `stands: ${page}`, '  words landed: 35 chars, 3 lines · "first $(title)$ <<x>> [[y]]"',
      "Weave pueo: 7 sibling ahs (the newest 5 below; 2 older stand under the shrine):",
      ...[3, 4, 5, 6].map((n) => `  owl.hunts.mice/ah/0000000${n} · word $(title)$ ${n}`),
      `  the shrine/ah/0000000r · ${"z".repeat(200)} …`, "No msg pending.",
    ]);
    const stands = c.wiki.getTiddler(page)!.fields;
    expect(stands).toMatchObject({ text: words, breath: "ah", bearing: "owl.reads.night" });
    expect([stands["modified"], (stands["created"] as Date).getUTCFullYear() >= 2026]).toEqual([undefined, true]);
    expect(await breathe(OWN, words)).toMatchObject({ wrote: [], human: landed["human"] });
    expect(c.text(page)).toBe(words);
  });

  test("a msg no entry answered waits in the same answer", async () => {
    c.wiki.addTiddler({ title: "lar:///ha.ka.ba/stream/kolea-1", stream: "kolea", to: "pueo", note: "the $(title)$ turns", tags: "", "$origin-bag": CANON });
    expect(String((await breathe(SHRINE))["human"])).toContain("1 msg pending (answer one with `lares msg stream=pueo caused-by=<title> note=<words>`):\n  kolea-1 · from kolea · the $(title)$ turns");
  });

  test("a stream that rests elsewhere, or nowhere, takes no breath and draws nothing", async () => {
    for (const stream of [FAR, `${SHRINE}/owl.never.woke`, "lar:///ha.ka.ba/shrine/spirit/nobody"]) expect(await breathe(stream)).toMatchObject({ wrote: [], human: "" });
  });

  test("a stream that rests elsewhere hears its siblings at home, and lands nothing there", async () => {
    for (const stream of [FAR, OWN]) {
      const heard = await c.on("cli", CARD, { title: stream, words: "-", hear: "home" });
      expect(heard["wrote"]).toEqual([]);
      expect(heard["human"]).toContain("owl.hunts.mice/ah/00000006 · word");
      expect(c.stands(pageOf(stream, "-"))).toBe(false);
    }
  });

  test("a wake's hearing names the pet's open clues, three by title and the rest counted; a breath's own answer leaves them out", async () => {
    for (let n = 1; n <= 4; n++) c.wiki.addTiddler({ title: `lar:///ha.ka.ba/stream/pueo-clue-${n}`, stream: "pueo", note: `step ${n}`, about: SHRINE, "drift-ward": `the joint ${n} ${"w".repeat(130)}`, tags: "", "$origin-bag": CANON });
    c.wiki.addTiddler({ title: "lar:///ha.ka.ba/stream/kolea-clue", stream: "kolea", note: "another pet's", about: SHRINE, "drift-ward": "never pueo's", tags: "", "$origin-bag": CANON });
    const heard = String((await c.on("cli", CARD, { title: SHRINE, words: "-", hear: "home" }))["human"]).split("\n");
    const at = heard.findIndex((line) => line.startsWith("Open clues on pueo (4; "));
    expect(at).toBeGreaterThan(0);
    expect(heard.slice(at + 1)).toEqual([
      ...[1, 2, 3].map((n) => `  [[lar:///ha.ka.ba/stream/pueo-clue-${n}]] · ${`the joint ${n} ${"w".repeat(130)}`.slice(0, 120)}`),
      "  1 more: lares msg stream=pueo mu='?0'",
    ]);
    expect(String((await breathe(SHRINE, "after the clues"))["human"])).not.toContain("Open clues");
  });

  test("a secret shape never reaches the page, whatever surface spoke it", async () => {
    const key = "ab".repeat(32), said = await breathe(OWN, `key ${key}`);
    const page = (said["wrote"] as string[])[0]!;
    expect(c.text(page)).toMatch(/^key /);
    expect(`${c.text(page)}${String(said["human"])}`).not.toContain(key);
  });

  // A second rig: it stands last, since the newest rig holds the engine the earlier one acted through.
  test("a title naming the caller's own face hears at home; another face's refuses, since a card that carries an act reads as a write there", async () => {
    const faced = await callRig({ cards: [CARD], source: { faceRealms: () => ({ mara: "default" }), visits: () => ({ self: 0, lit: { "ahi-nalu": 1 }, dark: [] }) } });
    faced.table.register("carrier-act", makeCarrierActReactor(faced.opts));
    faced.table.register("wiki-render", makeWikiRenderReactor(faced.opts));
    faced.wiki.addTiddler({ title: SHRINE, "$origin-bag": CANON, text: "the shrine" });
    faced.wiki.addTiddler({ title: `${SHRINE}/owl.hunts.mice/ah/00000001`, "$origin-bag": CANON, breath: "ah", created: "20261224010000001", text: "a sibling" });
    const hear = (title: string): Promise<Answer> => faced.on("cli", CARD, { title, words: "-", hear: "home" });
    expect(String((await hear(`mara:${SHRINE}`))["human"])).toContain("Weave pueo: 1 sibling ah:\n  owl.hunts.mice/ah/00000001 · a sibling");
    await expect(hear(`ahi-nalu:${SHRINE}`)).rejects.toMatchObject({ reason: "cross-face-write-refused" });
  });
});
