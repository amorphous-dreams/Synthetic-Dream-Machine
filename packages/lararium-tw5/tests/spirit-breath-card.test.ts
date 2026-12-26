/** ONE BREATH, ONE ASK: the card lands a breath once where its stream rests, and its page draws the weave. */
import { beforeAll, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, refusalOf, rig, type Answer, type CallRig, type Rig } from "./door-rig.js";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { trailKeyOf } from "@lararium/mesh/face-who";
import { ahBirthLine, ahTitleOf } from "@lararium/mesh/spirit-stack";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///face.spirit.breathes", SHRINE = "lar:///ha.ka.ba/shrine/spirit/pueo", OWN = `${SHRINE}/owl.reads.night`, FAR = `${SHRINE}/owl.crosses.water`;
let c: CallRig, forge: Rig, herm: Rig;
const breathe = (title: string, words = "landed"): Promise<Answer> => c.on("cli", CARD, { title, words });
const pageOf = (stream: string, words: string): string => ahTitleOf(stream, sha256HexSync(ahBirthLine({ stream, breath: "ah", words })).slice(0, 8));

describe.skipIf(wikiSkip)(`the breath card${skipNote}`, () => {
  beforeAll(async () => {
    forge = await rig({ as: "forge" });
    herm = await rig({ as: "herm" });
    c = await callRig({ cards: [CARD], wikis: { forge, herm } });
    await c.seatCanon(herm, CARD);
    for (const [title, fields] of [[SHRINE, { text: "the shrine" }], [FAR, { breath: "om", text: "the brief" }]] as const) forge.wiki.addTiddler({ title, ...fields });
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
    const seat = (title: string, fields: Record<string, string>): void => { c.wiki.addTiddler({ title, ...fields }); };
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
      `  the shrine/ah/0000000r · ${"z".repeat(210)}`, "No msg pending.",
    ]);
    const stands = c.wiki.getTiddler(page)!.fields;
    expect(stands).toMatchObject({ text: words, breath: "ah", bearing: "owl.reads.night" });
    expect([stands["modified"], (stands["created"] as Date).getUTCFullYear() >= 2026]).toEqual([undefined, true]);
    expect(await breathe(OWN, words)).toMatchObject({ wrote: [], human: landed["human"] });
    expect(c.text(page)).toBe(words);
  });

  test("a msg no entry answered waits in the same answer", async () => {
    c.wiki.addTiddler({ title: `${SHRINE}/msg/hear/kolea-1`, stream: "kolea", "msg-to": SHRINE, "msg-from": "lar:///ha.ka.ba/shrine/spirit/kolea", note: "the $(title)$ turns", tags: "" });
    // A bearing opened on the pet inherits none of the pet's letters; it hears their count beside the filter that lists them.
    const bearing = String((await breathe(OWN, "a second look"))["human"]);
    expect(bearing).toContain("No msg pending.");
    expect(bearing).toContain("1 letter rests on the bare pet pueo, no stream's debt: lares get filter='[lares.inbox[pueo]]' fields=msg-from,note all=true");
    expect(String((await breathe(SHRINE))["human"])).toContain("1 msg pending (answer one with `lares msg stream=pueo caused-by=<title> note=<words>`):\n  kolea-1 · from kolea · the $(title)$ turns");
  });

  test("a stream that rests elsewhere, or nowhere, takes no breath and draws nothing", async () => {
    for (const stream of [FAR, `${SHRINE}/owl.never.woke`, "lar:///ha.ka.ba/shrine/spirit/nobody"]) expect(await breathe(stream)).toMatchObject({ wrote: [], human: "" });
  });

  test("a stream another wiki holds takes its ah and its hum there, by its address alone; a typed recipe refuses", async () => {
    const at = `lar://forge/${FAR.slice(7)}`, page = pageOf(FAR, "halfway over");
    expect((await breathe(at, "halfway over"))["wrote"]).toHaveLength(1);
    expect([forge.text(page), c.stands(page)]).toEqual(["halfway over", false]);
    await c.on("cli", CARD, { title: at, words: "across", breath: "hum" });
    expect(forge.fields(FAR)).toMatchObject({ breath: "hum" });
    expect(c.fields(FAR)?.["breath"]).toBeUndefined();
    expect(await refusalOf(c.on("cli", CARD, { title: FAR, words: "typed", recipe: "forge" }))).toMatchObject({ reason: "param-unknown" });
  });

  test("a person's note stands on the trail of the face that speaks, whole, and no caller names the key", async () => {
    const TRAIL = "lar:///ha.ka.ba/shrine/daemon", lineage = "EAbcLineage_of-one-face", worn = (device: string) => ({ worn: { ordinal: 1, presenter: `0x${device.repeat(32)}` }, lineage }), by = worn("cd");
    const passage = { "note-of": "Room 4", "annotate-text": " the  tide ", "annotate-prefix": "before ", "annotate-suffix": " after" };
    const ask = { title: TRAIL, words: "why here?", ...passage };
    const first = await c.on("cli", CARD, ask, { lineage }), at = first["wrote"][0] as string;
    expect(first["wrote"]).toHaveLength(1);
    expect(at.replace(/[0-9a-f]{8}$/, "")).toBe(`${TRAIL}/${trailKeyOf(lineage)}/ah/`);
    const fields = c.wiki.getTiddler(at)!.fields;
    expect(fields).toMatchObject({ text: "why here?", breath: "ah", ...passage });
    expect("bearing" in fields).toBe(false);
    expect((await c.on("cli", CARD, ask, worn("ef")))["wrote"], "another device of the same face writes on the same trail").toEqual([]);
    const beside = await c.on("cli", CARD, { ...ask, "annotate-suffix": " later" }, by);
    expect(beside["wrote"]).toHaveLength(1);
    expect(beside["wrote"][0]).not.toBe(at);
    const plain = await c.on("cli", CARD, { title: TRAIL, words: "no passage" }, by);
    expect(Object.keys(c.wiki.getTiddler(plain["wrote"][0])!.fields).filter((f) => /^(note-of|annotate-|bearing)/.test(f))).toEqual([]);
    const far = await c.on("cli", CARD, { ...ask, title: `lar://herm/${TRAIL.slice(7)}` }, by);
    expect(far["wrote"]).toHaveLength(1);
    expect(herm.fields(at)).toMatchObject({ text: "why here?" });
    const trail = (): string[] => c.wiki.filterTiddlers(`[all[tiddlers]prefix[${TRAIL}/]]`), before = trail();
    for (const nobody of [undefined, { worn: { ordinal: 1, presenter: `0x${"cd".repeat(32)}`, group: `0x${"ab".repeat(32)}` } }]) expect(await refusalOf(c.on("cli", CARD, ask, nobody))).toMatchObject({ reason: "speaker-unknown" });
    expect(await refusalOf(c.on("cli", CARD, { ...ask, "speaker-key": "cdcdcdcdcdcd" }, by))).toMatchObject({ reason: "param-unknown" });
    expect(trail()).toEqual(before);
  });

  test("a stream that rests elsewhere hears its siblings at home, and lands nothing there", async () => {
    for (const stream of [FAR, OWN]) {
      const heard = await c.on("cli", CARD, { title: stream, words: "-", hear: "home" });
      expect(heard["wrote"]).toEqual([]);
      expect(heard["human"]).toContain("owl.hunts.mice/ah/00000006 · word");
      expect(c.stands(pageOf(stream, "-"))).toBe(false);
    }
  });

  test("a secret shape never reaches the page, whatever surface spoke it", async () => {
    const key = "ab".repeat(32), said = await breathe(OWN, `key ${key}`);
    const page = (said["wrote"] as string[])[0]!;
    expect(c.text(page)).toMatch(/^key /);
    expect(`${c.text(page)}${String(said["human"])}`).not.toContain(key);
  });
});
