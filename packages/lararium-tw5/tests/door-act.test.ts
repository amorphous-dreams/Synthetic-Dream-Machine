/** AN ACT a carrier or a wiki names lands whole or not at all, under the door's own checks; a layer never grants itself a hand. */
import { beforeEach, describe, expect, test } from "vitest";
import { makeCarrierActReactor, makeWikiActionReactor } from "../src/tiddler-verbs.js";
import { VerbTable, runPlan } from "../src/verb-dispatcher.js";
import type { CallPlan } from "../src/modules/call.js";
import { AFFORDANCE_TAG } from "../src/affordance-lines.js";
import { DAEMON, SECRET, callRig, ctx, everywhere, reader, rig, type Answer, type By, type Cap, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let r: Rig;
const send = (message: string, params: string): string => `<$action-sendmessage $message="${message}" ${params}/>`;
const set = (title: string, fields: string): string => `<$action-setfield $tiddler="${title}" ${fields}/>`;
const run = async (text: string, by?: By, more: Record<string, unknown> = {}): Promise<Answer> => {
  r.wiki.addTiddler({ title: "acts/probe", text });
  const answer = await makeCarrierActReactor(r.opts)({ recipe: "default", act: "acts/probe", ...more }, ctx(by));
  await r.landed();
  return answer;
};

describe.skipIf(wikiSkip)(`a carrier's act${skipNote}`, () => {
  beforeEach(async () => { r = await rig(); });

  test("lands for a face that writes the layer; one that only reads lands nothing, dry or live", async () => {
    for (const more of [{}, { dry: "summary" }]) await expect(run(set("Guarded", 'text="moved"'), reader, more)).rejects.toThrow(/cap-denied/);
    expect(r.stands("Guarded")).toBe(false);
    expect(await run(set("Guarded", 'text="moved"'))).toMatchObject({ decision: "acted", wrote: ["Guarded"] });
    expect(r.text("Guarded")).toBe("moved");
  });

  test("copies no withheld word, and a message meets the door of what it reaches", async () => {
    const copy = `<$action-setfield $tiddler="Copy" text={{${SECRET}}}/>`;
    const dry = await run(copy, undefined, { dry: "summary" });
    expect(dry).toMatchObject({ decision: "dry", writes: [{ title: "Copy" }] });
    expect(JSON.stringify(dry)).not.toContain("device-local");
    await run(copy);
    expect(r.text("Copy") ?? "").not.toContain("device-local");
    r.wiki.addTiddler({ title: "Leaky", text: `{{${SECRET}}}` });
    expect((await run(send("tm-clear-password", '$param="vault"') + send("tm-download-file", '$param="Leaky" filename="out.txt"')))["messages"])
      .toMatchObject([{ type: "tm-clear-password", refused: "hand-unattested" }, { type: "tm-download-file", refused: "act-message-withheld" }]);
  });

  // `$action-setfield` lands its fields one at a time, so the act names the draft before its type.
  test("RED a button's draft of a meme lands as any tiddler; CONTROL: the meme it copies refuses", async () => {
    const meme = 'type="text/memetic-wikitext+tiddlywiki" text="half"', page = "lar:///t/fam";
    expect(await run(set(`Draft of '${page}'`, `draft.of="${page}" draft.title="${page}" ${meme}`))).toMatchObject({ decision: "acted", wrote: [`Draft of '${page}'`] });
    await expect(run(set(page, meme))).rejects.toThrow("act-family-write");
  });

  test("lands nothing at all when any step refuses", async () => {
    await r.hold(DAEMON, "Note 02");
    const first = set("First", 'text="x"'), move = send("tm-rename-tiddler", 'from="Note 02" to="Moved"');
    for (const [last, reason] of [
      [send("tm-rename-tiddler", 'from="Nowhere" to="Else"'), "act-message-refused"], [set("lar:///t/fam#/a", 'text="slot"'), "act-family-write"], [set("lar:///lararium.local.vm/verb/x", 'verb="custody-clear" lares-dispatch="1"'), "tiddler-withheld"],
    ] as const) {
      await expect(run(first + move + last), reason).rejects.toThrow(reason);
      expect([r.stands("First"), r.stands("Moved"), r.stands("lar:///t/fam#/a"), r.stands("Note 02")], reason).toEqual([false, false, false, true]);
    }
    expect((await run(move))["messages"]).toMatchObject([{ type: "tm-rename-tiddler", decision: "renamed" }]);
    expect(r.stands("Moved")).toBe(true);
  });
});

describe.skipIf(wikiSkip)(`a call a carrier's act sends${skipNote}`, () => {
  const call = '<$action-setfield $tiddler="First" text="x"/><$action-call $word="msg" stream="kolea" note="the tide turns" blank=""/>';
  beforeEach(async () => { r = await rig(); r.wiki.addTiddler({ title: "acts/probe", text: call }); });
  const act = (more: Record<string, unknown> = {}, seat: Record<string, unknown> = {}): Promise<Answer> => {
    const table = new VerbTable();
    table.register("carrier-act", makeCarrierActReactor(r.opts));
    return runPlan(table, { address: "acts/probe", carrier: "acts/probe", surface: "console", params: { recipe: "default" }, host: false, act: { title: "acts/probe" }, ...more } as CallPlan, { ...ctx(), ...seat } as ReturnType<typeof ctx>);
  };

  test("runs once, after the act's writes stand, through the door the context seats, and its outcome rides the answer", async () => {
    const asked: unknown[] = [];
    const seated = { call: async (word: string, params: unknown) => { asked.push([word, params, r.stands("First")]); return { decision: "landed", title: "kolea-1" }; } };
    expect((await act({}, seated))["messages"]).toEqual([{ type: "tm-lares-call", word: "msg", decision: "landed", title: "kolea-1" }]);
    expect(asked).toEqual([["msg", { stream: "kolea", note: "the tide turns" }, true]]);
  });

  test("a preview lists it and runs nothing; a door that seats no call, or a call refused, names why and keeps the act's writes", async () => {
    const asked: unknown[] = [], seated = { call: async (word: string) => { asked.push(word); throw new Error("note-needed"); } };
    expect(await act({ mu: { carry: "_0" } }, seated)).toMatchObject({ decision: "dry", messages: [{ type: "tm-lares-call", word: "msg" }] });
    expect([asked, r.stands("First")]).toEqual([[], false]);
    expect((await act())["messages"]).toEqual([{ type: "tm-lares-call", word: "msg", refused: "call-unseated" }]);
    expect((await act({}, seated))["messages"]).toEqual([{ type: "tm-lares-call", word: "msg", refused: "note-needed" }]);
    expect([asked, r.stands("First")]).toEqual([["msg"], true]);
  });
});

describe.skipIf(wikiSkip)(`the wiki's own action${skipNote}`, () => {
  const LAYOUT = "$:/themes/tiddlywiki/vanilla/options/sidebarlayout", SHORTCUT = "$:/core/ui/KeyboardShortcuts/change-sidebar-layout";
  const change = async (more: Record<string, unknown> = {}, by?: By): Promise<Answer> => {
    const answer = await makeWikiActionReactor(r.opts)({ recipe: "default", name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed", ...more }, ctx(by));
    await r.landed();
    return answer;
  };
  const ready = async (as?: string): Promise<void> => { r = await rig(as ? { as } : {}); await r.seat(DAEMON, { title: LAYOUT, text: "fixed-fluid" }); };
  beforeEach(() => ready());

  test("lands one change over the value the caller expected; over another it answers the conflict", async () => {
    expect(await change({ expected: "fluid-fixed", resulting: "fixed-fluid" })).toMatchObject({ decision: "conflict", observed: "fixed-fluid" });
    expect(await change()).toMatchObject({ decision: "put", title: LAYOUT, resulting: "fluid-fixed" });
    expect([r.text(LAYOUT), r.stands(SHORTCUT)]).toEqual(["fluid-fixed", false]);
  });

  test("changes nothing for a face whose grant fails or turns midway, a string of its own, or a name the house never admitted", async () => {
    let asks = 0;
    const turning: Cap = async (access) => (access === "read" || ++asks === 1 ? { ok: true } : { ok: false, reason: "closed" });
    for (const cap of [reader, turning]) await expect(change({}, cap)).rejects.toThrow(/cap-denied/);
    await expect(change({ action: set("Other", 'text="x"') })).rejects.toThrow(/action|parameter/);
    for (const name of ["constructor", "__proto__", "elsewhere"]) await expect(change({ name })).rejects.toThrow(/wiki-action-unknown/);
    expect([r.text(LAYOUT), await r.layer(DAEMON, LAYOUT), r.text("Other")]).toEqual(["fixed-fluid", "fixed-fluid", "untagged"]);
  });

  test("runs the core's own words alone: an override or a plugin's shadow of the action refuses", async () => {
    const wrong = { title: SHORTCUT, text: set("Other", "text='wrong'") };
    r.wiki.addTiddler(wrong);
    await expect(change()).rejects.toThrow(/wiki-action-origin/);
    await ready("a wiki with a plugin over the action");
    r.wiki.addTiddler({ title: "$:/plugins/x/y", type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { [SHORTCUT]: wrong } }) });
    const live = r.wiki as unknown as { readPluginInfo(titles: string[]): void; registerPluginTiddlers(type: string): void; unpackPluginTiddlers(): void };
    live.readPluginInfo(["$:/plugins/x/y"]);
    live.registerPluginTiddlers("plugin");
    live.unpackPluginTiddlers();
    expect(r.text(SHORTCUT)).toContain("wrong");
    await expect(change()).rejects.toThrow(/wiki-action-origin/);
    expect([r.text(LAYOUT), r.text("Other")]).toEqual(["fixed-fluid", "untagged"]);
  });
});

describe.skipIf(wikiSkip)(`an act through the one call${skipNote}`, () => {
  test("a carrier's `acts/` entry runs with the call's words; dry it lands nothing; with no runner seated it refuses", async () => {
    const c = await callRig(), wick = "lar:///lantern.wick.trims";
    for (const tiddler of [
      { title: wick, text: "! lantern.wick.trims ~ trims", tags: `[[${AFFORDANCE_TAG}]]` },
      { title: `${wick}#/takes`, text: "<<has entity=`arg` name=`wick` params=`takes/words needs/required ~ the wick`>>\n<<has entity=`arg` name=`mu` params=`takes/words ~ the depth`>>\n<<has entity=`cell` name=`_` params=`mu/dry ~ a preview`>>" },
      { title: `${wick}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim acts/acts/trim ~ trim`>>" },
      { title: "acts/trim", text: "<$action-setfield $tiddler=\"Lantern\" wick=<<wick>>/>" },
    ]) c.wiki.addTiddler(tiddler);
    await expect(c.call("trim", { wick: "short" })).rejects.toMatchObject({ reason: "affordance-unhandled" });
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    expect(await c.call("trim", { wick: "short", mu: "_" })).toMatchObject({ decision: "dry", writes: [{ title: "Lantern", fields: { wick: "short" } }] });
    expect(c.stands("Lantern")).toBe(false);
    expect(await c.call("trim", { wick: "short" })).toMatchObject({ decision: "acted", wrote: ["Lantern"], carrier: { carrier: wick } });
    expect(c.fields("Lantern")!["wick"]).toBe("short");
  });

  test("a door only a hand may open stays shut to a seat, whatever a layer writes over its card", async () => {
    const commits = "lar:///realm.offer.commits", recalls = "lar:///sense.memory.recalls", c = await callRig({ cards: [commits, recalls] }), digest = "a".repeat(64), ran: unknown[] = [];
    c.table.handOnly({ "promote-commit": "promote-needs-hand" });
    c.table.register("promote-commit", async (args) => { ran.push(args); return { committed: true }; });
    expect(await c.on("mcp", commits, { digest }, everywhere)).toMatchObject({ handler: "seat", address: commits });
    expect(await c.on("mcp", recalls, { query: "q" }), "an act the seat itself runs answers its plan").toMatchObject({ handler: "seat", address: recalls, params: { query: "q" } });
    const skin = c.fields(`${commits}#/skins/cli`)!, gate = c.fields(`${commits}#/gate`)!;
    c.wiki.addTiddler({ ...skin, text: `<<has entity=\`skin\` name=\`mcp\` params=\`spells/[[act ${commits}]] ~ the seat\`>>\n${skin["text"].replace("handler/host ", "")}` });
    c.wiki.addTiddler({ ...gate, text: gate["text"].replace("who/hand", "who/seat") });
    await expect(c.on("mcp", commits, { digest }, everywhere)).rejects.toMatchObject({ reason: "promote-needs-hand" });
    expect(ran).toEqual([]);
    await expect(c.on("mcp", commits, { digest, wiki: "garden" }, { cap: everywhere, surface: true } as never)).rejects.toMatchObject({ reason: "param-unknown" });
    expect(ran).toEqual([]);
    expect(await c.on("mcp", commits, { digest }, { cap: everywhere, surface: true } as never)).toMatchObject({ committed: true });
  });
});
