/** ONE LINE WAKES A MIND (lar:///engine.msg.wakes): the card turns the stream's own page to breathe owed, in the forge wiki alone. */
import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { CANON, DAEMON, callRig, refusalOf, rig, type Answer, type CallRig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///engine.msg.wakes", TO = "ferry/crossing.reads.tide", PAGE = `lar:///ha.ka.ba/shrine/spirit/${TO}`, FROM = "lar:///ha.ka.ba/shrine/spirit/tern/river.names.bank";
const SHIPPED = new URL("../tiddlers-lararium/", import.meta.url);
/** The names a line may call a mind by, as they ship. */
const MINDS = readdirSync(SHIPPED).filter((f) => f.startsWith("mind-")).map((f) => Object.fromEntries(readFileSync(new URL(f, SHIPPED), "utf8").split("\n\n")[0]!.split("\n").map((l) => l.split(": ") as [string, string])) as { title: string; model: string; cap: string });
const WAKES = { to: TO, work: "read", model: "claude-opus-5-6", summoned: `tern@${FROM}` };
let c: CallRig, forge: Rig;
const msg = (params: Record<string, unknown>): Promise<Answer> => c.on("cli", "msg", params);
const page = (): Answer | undefined => forge.fields(PAGE);

describe.skipIf(wikiSkip)(`the wake card${skipNote}`, () => {
  beforeEach(async () => {
    forge = await rig({ as: "forge" });
    c = await callRig({ cards: [CARD, "lar:///engine.msg.lands"], wikis: { forge } });
    for (const mind of MINDS) await forge.seat(CANON, { text: "", ...mind });
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
  });

  test("a page holding orders wakes: its fields land, and the last breath's marks lift", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide.", breath: "hum", returned: "2026", exit: "0", place: "forge-node", bench: "/old", repo: "near-bank", branch: "bench/kept" });
    const woke = await msg(WAKES);
    expect(woke["wrote"]).toContain(PAGE);
    expect(woke["human"]).toBe(`${TO} gets called to read, on the lanai, as claude-opus-5-6: 'Read the tide.'\n  owed: lar://forge/${PAGE.slice(7)}\n  not awake yet: that page's breath turns om once it wakes, or refused, with the why beside it`);
    const { bag: _bag, ...fields } = page()!;
    expect(fields).toEqual({ title: PAGE, text: "Read the tide.", breath: "owed", work: "read", cap: "claude-cli", model: "claude-opus-5-6", "msg-from": FROM, branch: "bench/kept", stood: "none" });
    expect(c.stands(PAGE)).toBe(false);
  });

  test("the page names the steps already standing, so its end can tell which this wake landed", async () => {
    for (const leaf of ["bb22", "aa11"]) await forge.seat(DAEMON, { title: `${PAGE}/ah/${leaf}`, text: "The rope holds.", breath: "ah" });
    await forge.seat(DAEMON, { title: `${PAGE}-two/ah/cc33`, text: "Another crossing.", breath: "ah" });
    await msg({ ...WAKES, note: "Read the tide." });
    expect(page()).toMatchObject({ breath: "owed", stood: "aa11 bb22" });
  });

  test("work picks the wake even beside the caller's own stream, which signs where no summons does", async () => {
    const { summoned: _summoned, ...line } = WAKES;
    await msg({ ...line, note: "Read the tide.", stream: "tern" });
    expect(page()).toMatchObject({ breath: "owed", "msg-from": "lar:///ha.ka.ba/shrine/spirit/tern" });
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide.", breath: "hum" });
    await msg({ ...WAKES, stream: "tern" });
    expect(page()).toMatchObject({ "msg-from": FROM });
  });

  test("note brings the orders, beneath whatever the page holds", async () => {
    await msg({ ...WAKES, note: "First.\n\nThen $(title)$ [[more]]." });
    expect(page()).toMatchObject({ text: "First.\n\nThen $(title)$ [[more]].", breath: "owed" });
    await forge.seat(DAEMON, { title: PAGE, text: "First.", breath: "hum" });
    await msg({ ...WAKES, note: "Second." });
    expect(page()!["text"]).toBe("First.\n\nSecond.");
  });

  test("a short name wakes the mind its tiddler names, a full name its family's driver, and a repo rides where named", async () => {
    for (const { title, model, cap } of MINDS) {
      await forge.seat(DAEMON, { title: PAGE, text: "Tar the hull.", breath: "hum" });
      expect((await msg({ ...WAKES, work: "change", model: title.split("/").at(-1), repo: "far-bank" }))["human"]).toContain(`${TO} gets called to change files, in the forge, on bench/${TO}, as ${model}; its commits land when it ends: 'Tar the hull.'`);
      expect(page()).toMatchObject({ work: "change", model, cap, repo: "far-bank" });
    }
    await forge.seat(DAEMON, { title: PAGE, text: "Tar the hull.", breath: "hum" });
    await msg({ ...WAKES, model: "gpt-9-heron" });
    expect(page()).toMatchObject({ model: "gpt-9-heron", cap: "codex-cli" });
  });

  test("each harm refuses by its own code, and nothing lands", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide." });
    const { model: _model, ...nameless } = WAKES, { work: _work, ...workless } = WAKES;
    for (const [params, code, says] of [
      [nameless, "model-needed", "copilot, fable, luna, opus, sonnet, terra, mine"], [{ ...WAKES, model: "gemini" }, "model-unknown", "model names copilot, fable, luna, opus, sonnet, terra, mine, or a full"],
      [{ ...WAKES, model: "mine" }, "mine-reads-already", "nothing to lay: your own session reads without a bench"],
      [{ ...WAKES, work: "ponder" }, "work-unknown", "ponder names no work"], [{ ...workless, note: "Read the tide." }, "work-needed", "say work=read or work=change"],
      [{ ...WAKES, to: "ferry" }, "to-malformed", "ferry names a pet alone; its bearings: crossing.reads.tide"], [{ ...WAKES, to: "heron" }, "to-malformed", "heron names no stream"], [{ ...WAKES, to: `lar://forge/${PAGE.slice(7)}` }, "to-malformed", "a wake names <pet>/<ha.ka.ba>"],
      [{ ...WAKES, to: "ferry/no.words.yet" }, "orders-needed", "ferry/no.words.yet holds no orders"],
    ] as const) {
      const refused = await refusalOf(msg(params));
      expect([refused.reason, refused.message.includes(says)], refused.message).toEqual([code, true]);
    }
    expect(page()!["breath"]).toBeUndefined();
    await msg(WAKES);
    expect(await refusalOf(msg({ ...WAKES, model: "sonnet" }))).toMatchObject({ reason: "stream-breathes" });
    expect(page()!["model"]).toBe("claude-opus-5-6");
  });

  test("model=mine lays a bench and names no model: an earlier mind's name leaves", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide.", breath: "hum", model: "other", branch: "bench/ferry/kept" });
    const kept = (await msg({ to: TO, work: "change", model: "mine" }))["human"];
    expect(kept).toContain(`${TO} gets a bench for your own session, in the forge, on bench/ferry/kept: 'Read the tide.'`);
    expect(kept, "nobody got called, so no waking gets watched for").not.toMatch(/undefined|not awake yet/);
    expect(page()).toMatchObject({ cap: "seat", work: "change", "msg-from": "hand", breath: "owed" });
    expect(page()!["model"]).toBeUndefined();
  });

  test("mu=_0 says the same sentence and lands nothing", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide." });
    const line = { ...WAKES, work: "change", note: "\nThen tar the hull.\nTwice." };
    const dry = await msg({ ...line, mu: "_0" }), said = `${TO} gets called to change files, in the forge, on bench/${TO}, as claude-opus-5-6; its commits land when it ends: 'Then tar the hull.'\n  `;
    expect(dry["human"]).toBe(`${said}a preview; nothing landed`);
    expect((dry["writes"] as Answer[]).at(-1)).toMatchObject({ title: PAGE, fields: { breath: "owed", work: "change", model: "claude-opus-5-6" } });
    expect(page()!["breath"]).toBeUndefined();
    expect((await msg(line))["human"]).toContain(said);
  });

  test("plain speech still speaks, to one stream and to the floor, and wakes nobody", async () => {
    await forge.seat(DAEMON, { title: PAGE, text: "Read the tide." });
    const spoke = await msg({ stream: "tern", to: TO, note: "the tide turns" });
    expect(c.fields(String(spoke["title"]))).toMatchObject({ to: PAGE });
    const floor = await msg({ stream: "tern", to: "floor", note: "the bench waits" });
    expect(c.fields(String(floor["title"]))).toMatchObject({ stream: "tern", "msg-to": "lar:///ha.ka.ba/shrine/spirit/floor" });
    expect(page()!["breath"]).toBeUndefined();
  });
});
