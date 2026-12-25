/** ONE LINE WAKES A MIND (lar:///engine.msg.wakes): the card turns the stream's own page to breathe owed, in the forge wiki alone. */
import { beforeEach, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { CANON, DAEMON, callRig, refusalOf, rig, type Answer, type CallRig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///engine.msg.wakes", TO = "ferry/crossing.reads.tide", PAGE = `lar:///ha.ka.ba/shrine/spirit/${TO}`, FROM = "lar:///ha.ka.ba/shrine/spirit/tern/river.names.bank";
const WAKES = { to: TO, cap: "claude-cli", model: "claude-opus-5-6", summoned: `tern@${FROM}` };
let c: CallRig, forge: Rig;
const msg = (params: Record<string, unknown>): Promise<Answer> => c.on("cli", "msg", params);
const page = (): Answer | undefined => forge.fields(PAGE);

describe.skipIf(wikiSkip)(`the wake card${skipNote}`, () => {
  beforeEach(async () => {
    forge = await rig({ as: "forge" });
    c = await callRig({ cards: [CARD, "lar:///engine.msg.lands"], wikis: { forge } });
    c.seatCanon(forge, CANON, CARD);
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
  });

  test("a page holding orders wakes: four fields land, and the last breath's marks lift", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide.", breath: "hum", returned: "2026", exit: "0", place: "forge-node", bench: "/old", "held-by": "s-old", branch: "bench/kept" });
    const woke = await msg(WAKES);
    expect(woke["wrote"]).toContain(PAGE);
    expect(woke["human"]).toBe(`owed: lar://forge/${PAGE.slice(7)} · claude-cli · claude-opus-5-6`);
    const { bag: _bag, "$origin-bag": _origin, ...fields } = page()!;
    expect(fields).toEqual({ title: PAGE, text: "Read the tide.", breath: "owed", cap: "claude-cli", model: "claude-opus-5-6", "msg-from": FROM, branch: "bench/kept" });
    expect(c.stands(PAGE)).toBe(false);
  });

  test("note brings the orders, beneath whatever the page holds", async () => {
    await msg({ ...WAKES, note: "First.\n\nThen $(title)$ [[more]]." });
    expect(page()).toMatchObject({ text: "First.\n\nThen $(title)$ [[more]].", breath: "owed" });
    await forge.seat(DAEMON, { title: PAGE, text: "First.", breath: "hum" });
    await msg({ ...WAKES, note: "Second." });
    expect(page()!["text"]).toBe("First.\n\nSecond.");
  });

  test("each harm refuses by its own code, and nothing lands", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide." });
    const { model: _model, ...nameless } = WAKES;
    for (const [params, code, says] of [
      [nameless, "model-needed", "claude-cli starts a mind"], [{ ...WAKES, cap: "gemini-cli" }, "cap-unknown", "gemini-cli drives nothing here"],
      [{ ...WAKES, to: "ferry" }, "to-malformed", "ferry names no stream"], [{ ...WAKES, to: "ferry/no.words.yet" }, "orders-needed", "ferry/no.words.yet holds no orders"],
    ] as const) {
      const refused = await refusalOf(msg(params));
      expect([refused.reason, refused.message.includes(says)], refused.message).toEqual([code, true]);
    }
    expect(page()!["breath"]).toBeUndefined();
    await msg(WAKES);
    expect(await refusalOf(msg({ ...WAKES, model: "other" }))).toMatchObject({ reason: "stream-breathes" });
    expect(page()!["model"]).toBe("claude-opus-5-6");
  });

  test("a seat needs no model, and the page keeps whose seat asked, or the answer says none read", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide." });
    const held = await msg({ to: TO, cap: "seat", "held-by": "s-0a1b2c3d" });
    expect(page()).toMatchObject({ cap: "seat", "held-by": "s-0a1b2c3d", "msg-from": "hand", breath: "owed" });
    expect(held["human"]).toContain("held by s-0a1b2c3d");
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide.", breath: "hum" });
    expect((await msg({ to: TO, cap: "seat" }))["human"]).toContain("read no seat of yours");
    expect(page()!["held-by"]).toBeUndefined();
  });

  test("mu=_0 shows the page and lands nothing; a msg with no cap only speaks, to that stream alone", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide." });
    const dry = await msg({ ...WAKES, mu: "_0" });
    expect((dry["writes"] as Answer[]).at(-1)).toMatchObject({ title: PAGE, fields: { breath: "owed", model: "claude-opus-5-6" } });
    expect(page()!["breath"]).toBeUndefined();
    const spoke = await msg({ stream: "tern", to: TO, note: "the tide turns" });
    expect(c.fields(String(spoke["title"]))).toMatchObject({ to: PAGE });
    expect(page()!["breath"]).toBeUndefined();
  });
});
