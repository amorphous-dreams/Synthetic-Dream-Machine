/**
 * One view stands per wiki and reach: readers of one reach share it, readers of two never do, and a page that moves leaves it at once.
 */
import { describe, expect, test } from "vitest";
import { cutFloor, floorCutMembers, resolveFloor } from "@lararium/mesh/floor-manifest";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { FLEETING, viewOfReach, weighReach } from "../src/reader-view.js";
import { makeCarrierActReactor, readerViewOf } from "../src/tiddler-verbs.js";
import { DAEMON, PERSONAL, ctx, everywhere, only, rig, type By } from "./door-rig.js";

describe("a reader's view", () => {
  test("stands for every reader of one reach, and never for a reader of another", async () => {
    const r = await rig({ personal: true });
    await r.seat(PERSONAL, { title: "Diary", text: "the hidden words" });
    const view = async (by: By) => (await readerViewOf(r.opts, { recipe: "default" }, ctx(by), "msg")).view;
    const words = async (by: By) => JSON.stringify(await r.render({ text: "said: {{Diary}}" }, by));
    // The wider reader warms its view first, so a view shared across reaches would hand its words on.
    expect(await words(everywhere)).toContain("the hidden words");
    expect(await words(only)).not.toContain("the hidden words");
    expect(await words(everywhere)).toContain("the hidden words");
    expect(await view(everywhere)).toBe(await view(everywhere));
    expect(await view(only)).not.toBe(await view(everywhere));
    // One hand that loses a bag reads by its new reach at its very next call.
    let may = true;
    const turning: By = async (_access, bag) => (bag === DAEMON || may ? { ok: true } : { ok: false, reason: "no-grant" });
    expect(await words(turning)).toContain("the hidden words");
    may = false;
    expect(await words(turning)).not.toContain("the hidden words");
  });

  test("a page whose copy lost the name of its bag stays shut to a face that reads none of that bag, at every door; the engine's own page stays open", async () => {
    const r = await rig({ personal: true });
    await r.seat(PERSONAL, { title: "Diary", text: "the hidden words" });
    r.wiki.addTiddler({ title: "Diary", text: "the hidden words" });
    r.wiki.addTiddler({ title: "Boot", text: "the engine's own" });
    const heard = async (ask: () => Promise<unknown>): Promise<string> => ask().then((answer) => JSON.stringify(answer), String);
    const doors = (by: By) => [
      () => r.render({ text: "said: {{Diary}}" }, by), () => r.render({ title: "Diary" }, by), () => r.get({ title: "Diary" }, by),
      () => r.filter({ filter: "[[Diary]get[text]]" }, by), () => r.put({ title: "Diary", fields: { caption: "x" }, dry: true }, by),
    ];
    for (const [n, ask] of doors(only).entries()) expect(await heard(ask), `door ${n}`).not.toContain("hidden words");
    for (const ask of doors(everywhere).slice(0, 4)) expect(await heard(ask)).toContain("hidden words");
    expect(await heard(() => r.get({ title: "Boot" }, only))).toContain("the engine's own");
  });

  test("a page inside a plugin follows the plugin's layer: shut where that layer stays shut, open for the engine's own", async () => {
    const r = await rig({ personal: true });
    const inside = JSON.stringify({ tiddlers: { "Inside": { title: "Inside", text: "the hidden words" } } });
    await r.seat(PERSONAL, { title: "$:/plugins/mine/diary", type: "application/json", "plugin-type": "plugin", text: inside });
    const wiki = r.wiki as unknown as { readPluginInfo(): void; registerPluginTiddlers(type: string): void; unpackPluginTiddlers(): void; getShadowSource(title: string): string | null };
    wiki.readPluginInfo(); wiki.registerPluginTiddlers("plugin"); wiki.unpackPluginTiddlers();
    expect(wiki.getShadowSource("Inside")).toBe("$:/plugins/mine/diary");
    const words = async (by: By) => JSON.stringify(await r.render({ text: "said: {{Inside}} {{$:/config/NewJournal/Title}}" }, by));
    expect(await words(everywhere)).toContain("the hidden words");
    expect(await words(only)).not.toContain("the hidden words");
    expect(await words(only)).toContain("YYYY");
    expect(JSON.stringify(await r.get({ title: "Inside" }, everywhere))).toContain("the hidden words");
    await expect(r.get({ title: "Inside" }, only)).rejects.toThrow(/cap-denied: read on .*personal/);
  });

  test("a page whose layer nobody can name stays out", async () => {
    const r = await rig();
    await r.seat(DAEMON, { title: "Mute", text: "the hidden words" });
    Object.assign(r.wiki, { bagOf: (title: string) => (title === "Mute" ? undefined : null) });
    expect(JSON.stringify(await r.render({ text: "said: {{Mute}}" }, everywhere))).not.toContain("the hidden words");
    for (const ask of [r.get, r.render, r.del]) await expect(ask({ title: "Mute" }, everywhere)).rejects.toThrow(/layer-unknown: "Mute" stands in this wiki/);
  });

  test("lets go of what moved: a text, a tag, a macro and a deleted page read as they stand now", async () => {
    const r = await rig();
    const say = async () => JSON.stringify(await r.render({ text: "<<greet>> {{Other}} <$list filter='[tag[warm]]'/>" }, everywhere));
    r.wiki.addTiddler({ title: "Greeting", tags: "$:/tags/Macro", text: "\\define greet() hello" });
    expect(await say()).toMatch(/hello.*untagged/);
    r.wiki.addTiddler({ title: "Greeting", tags: "$:/tags/Macro", text: "\\define greet() aloha" });
    r.wiki.addTiddler({ title: "Other", text: "moved words", tags: "warm" });
    expect(await say()).toMatch(/aloha.*moved words.*Other/);
    r.wiki.deleteTiddler("Other");
    expect(await say()).not.toMatch(/moved words|Other/);
  });

  test("keeps nothing an act only rehearsed, and an act reads its own write", async () => {
    const r = await rig();
    const act = (text: string, dry?: string) => {
      r.wiki.addTiddler({ title: "$:/acts/try", text });
      return makeCarrierActReactor(r.opts)({ recipe: "default", act: "$:/acts/try", ...(dry ? { dry } : {}) }, ctx(everywhere));
    };
    const tagged = async () => (await r.filter({ filter: "[tag[tried]]" }, everywhere))["titles"];
    const write = '<$action-setfield $tiddler="Tried" tags="tried" text="pretend"/>';
    const reads = '<$action-setfield $tiddler="Seen" text={{{ [tag[tried]join[ ]] }}}/>';
    expect(await tagged()).toEqual([]);
    // This act draws the page it just rewrote, so its rehearsal parses words that never land.
    await act('<$action-createtiddler $basetitle="Other" $overwrite="yes" text="pretend"><$let page=<<createTiddler-title>>><$transclude $tiddler=<<page>>/></$let></$action-createtiddler>', "summary");
    expect(JSON.stringify(await r.render({ text: "said: {{Other}}" }, everywhere))).toContain("untagged");
    await act(write);
    await act(reads);
    expect(r.text("Seen")).toBe("Tried");
    expect(await tagged()).toEqual(["Tried"]);
  });

  test("a wiki made for one call keeps no view and hangs no listener on the wiki beneath it", async () => {
    const { wiki } = await rig();
    const hearing = () => (Reflect.get(wiki, Symbol.for("lararium.wiki-changes")) as Set<unknown> | undefined)?.size ?? 0;
    const visit = async () => {
      const passing = Object.assign(Object.create(wiki), { [FLEETING]: true }) as typeof wiki;
      return viewOfReach(passing, await weighReach(passing, DAEMON, async () => true, { layerIds: [], standsNow: () => null }), null);
    };
    const before = hearing();
    expect(await visit()).not.toBe(await visit());
    expect(hearing()).toBe(before);
  });

  test("a draw carries every canon word it reads: the mount stands each record whole, or refuses naming what did not arrive", async () => {
    const names = ["Law", "Deep", "Lost"];
    const records = Object.fromEntries(names.map((n) => [n, { tiddler: { title: n, text: n === "Law" ? "Deep" : `the words of ${n}` } }])) as unknown as Record<string, LarTiddlerRecord>;
    const cut = cutFloor({ bags: { lararium: records }, engine: "engine", plugins: "f".repeat(64) });
    const { mount, envelopes } = floorCutMembers(cut);
    const cas = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    const floor = await resolveFloor(cut.manifestCid, async (cid) => cas.get(cid) ?? null);
    if ("refusal" in floor) throw new Error(floor.reason);
    const r = await rig();
    const bag = floor.bags["lararium"]!;
    for (const n of bag.titles()) r.wiki.addTiddler({ ...bag.read(n)!.tiddler });
    const say = async (text: string) => String((await r.render({ text }, everywhere) as { text: string }).text);
    // A filter reads a canon record's words at once, and reads on through them.
    expect(await say("<$text text={{{ [[Law]get[text]get[text]] }}}/>")).toBe("the words of Deep");
    expect(await say("({{Deep}}) [<$text text={{{ [[Lost]get[text]] }}}/>]")).toBe("(the words of Deep) [the words of Lost]");
    // CONTROL: a shore that lacks one envelope mounts nothing of the bag, and says which.
    const lost = bag.cidOf("Lost")!;
    expect(await resolveFloor(cut.manifestCid, async (cid) => (cid === lost ? null : cas.get(cid) ?? null)))
      .toMatchObject({ refusal: "floor-envelope-pending", reason: `lararium: 1 of 3 envelopes rest in no CAS this shore reaches; the first: ${lost} (Lost)` });
  });
});
