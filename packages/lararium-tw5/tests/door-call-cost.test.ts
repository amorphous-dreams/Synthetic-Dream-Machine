/**
 * door-call-cost — A DOOR CALL OVER AN UNCHANGED WIKI RE-WALKS NOTHING (lar:///door.stops.rewalking).
 *
 * A profile of the live daemon island found every door call (get, act, put through the thin client) rebuilding the call routes
 * over the whole wiki: the title list, each carrier's skins, the compass widget the API listing runs under, and the reader's
 * bag survey. The bound: twenty calls with no write between them build the compass widget at most once and walk the wiki whole
 * (`eachShadowPlusTiddlers`, the source an `[all[shadows+tiddlers]…]` filter reads) a fixed few times, never once per call;
 * a write that moves a carrier drops the held routes, and the next call answers the new carrier.
 */
import { describe, expect, test } from "vitest";
import { callPackOf, callReaderOf, callReaderOfPack, floorReaderOf, planCall } from "../src/modules/call.js";
import { changeCountOf } from "../src/wiki-change-count.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const API = "lar:///ha.ka.ba/lares/api";
const carrier = (bearing: string, word: string) => [
  { title: `lar:///${bearing}`, tags: API, text: `! ${bearing} ~ a test act`, role: "a test act" },
  { title: `lar:///${bearing}#/skins`, text: `<<has entity=\`skin\` name=\`cli\` params=\`spells/[[lares ${word}]] grammar/call ~ the terminal\`>>` },
  { title: `lar:///${bearing}#/takes`, text: "" },
];

type Counted = { makeWidget(...a: unknown[]): unknown; eachShadowPlusTiddlers(cb: unknown): void };

describe.skipIf(wikiSkip)(`a door call over an unchanged wiki re-walks nothing${skipNote}`, () => {
  test("twenty calls with no write between build the compass once and walk the wiki a fixed few times", async () => {
    const engine = await bootTestWiki({ tiddlers: [...carrier("test.echo.answers", "echo"), ...carrier("test.more.answers", "more")] });
    const wiki = engine.wiki as unknown as Counted;
    let widgets = 0, walks = 0;
    const make = wiki.makeWidget.bind(wiki);
    wiki.makeWidget = (...a) => { widgets++; return make(...a); };
    const walk = wiki.eachShadowPlusTiddlers.bind(wiki);
    wiki.eachShadowPlusTiddlers = (cb) => { walks++; walk(cb); };

    const call = () => planCall(floorReaderOf(callReaderOf(wiki as never), null), "echo", {});
    call();
    const firstWidgets = widgets, firstWalks = walks;
    for (let i = 0; i < 20; i++) expect(call().address).toBe("lar:///test.echo.answers");

    expect(widgets).toBe(firstWidgets);
    expect(walks).toBe(firstWalks);
    expect(firstWidgets).toBeLessThanOrEqual(1);
  }, 120_000);

  test("a call plans by a wiki's pack as it plans by the wiki, and the pack names new words by a new hash", async () => {
    const engine = await bootTestWiki({ tiddlers: [...carrier("test.echo.answers", "echo"), { title: "lar:///test.plain.page", text: "words" }] });
    const wiki = engine.wiki as never, pack = structuredClone(callPackOf(wiki));
    const live = callReaderOf(wiki), packed = callReaderOfPack(pack), address = "lar:///test.echo.answers";
    expect(planCall(packed, "echo", {})).toEqual(planCall(live, "echo", {}));
    expect([packed.routes!().routes, packed.receiptOf(address), packed.listed!(address)]).toEqual([live.routes!().routes, live.receiptOf(address), live.listed!(address)]);
    expect(Object.keys(pack.records)).not.toContain("lar:///test.plain.page");
    engine.setTiddler({ title: "lar:///test.plain.page", text: "other words" });
    expect(callPackOf(wiki).as).toBe(pack.as);
    for (const t of carrier("test.later.answers", "later")) engine.setTiddler(t);
    expect(callPackOf(wiki).as).not.toBe(pack.as);
  }, 120_000);

  test("a page no call reads leaves the pack standing, for each reach apart; a page a carrier calls in moves it", async () => {
    const shared = "lar:///ha.ka.ba/test/shared-lines";
    const [root, skins, takes] = carrier("test.echo.answers", "echo");
    const engine = await bootTestWiki({ tiddlers: [root!, skins!, { ...takes!, text: `<<~ kahea uri=\`${shared}\`>>` }] });
    const wiki = engine.wiki as never;
    const reach = (key: string): never => Object.assign(Object.create(wiki), { laresViewBase: wiki, laresViewKey: key }) as never;
    const [one, two] = [callPackOf(reach("one")), callPackOf(reach("two"))];
    for (const title of ["lar:///ha.ka.ba/memory/a-page", "Plain", "$:/state/lares/a-mark"]) engine.setTiddler({ title, text: "words" });
    expect([callPackOf(reach("one")) === one, callPackOf(reach("two")) === two]).toEqual([true, true]);
    engine.setTiddler({ title: shared, text: "now it stands" });
    expect(callPackOf(reach("one")).records[shared]).toBe("now it stands");
  }, 120_000);

  test("a write that moves a carrier drops the held routes, and the next call answers the new carrier", async () => {
    const engine = await bootTestWiki({ tiddlers: carrier("test.echo.answers", "echo") });
    const wiki = engine.wiki as never;
    const call = (word: string) => planCall(floorReaderOf(callReaderOf(wiki), null), word, {});
    expect(call("echo").address).toBe("lar:///test.echo.answers");
    expect(() => call("later")).toThrow();
    for (const t of carrier("test.later.answers", "later")) engine.setTiddler(t);
    expect(call("later").address).toBe("lar:///test.later.answers");
    engine.setTiddler({ title: "lar:///test.later.answers#/skins", text: "<<has entity=`skin` name=`cli` params=`spells/[[lares sooner]] grammar/call ~ the terminal`>>" });
    expect(call("sooner").address).toBe("lar:///test.later.answers");
  }, 120_000);

  test("a carrier seated as a plugin shadow, and a deleted carrier, move the held routes too", async () => {
    const engine = await bootTestWiki({ tiddlers: carrier("test.echo.answers", "echo") });
    const wiki = engine.wiki as unknown as { addTiddler(t: unknown): void; deleteTiddler(title: string): void; readPluginInfo(titles?: string[]): unknown; registerPluginTiddlers(type: unknown, titles?: string[]): void; unpackPluginTiddlers(): void };
    const call = (word: string) => planCall(floorReaderOf(callReaderOf(wiki as never), null), word, {});
    expect(call("echo").address).toBe("lar:///test.echo.answers");
    expect(() => call("shady")).toThrow();
    // A plugin seats its carrier as shadows: no per-title event fires, only the plugin registration paths.
    const members = Object.fromEntries(carrier("test.shady.answers", "shady").map((t) => [t.title, t]));
    wiki.addTiddler({ title: "$:/plugins/test/shady", type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: members }) });
    expect(() => call("shady")).toThrow();   // held now, the plugin still unpacked nowhere
    wiki.readPluginInfo(["$:/plugins/test/shady"]);
    wiki.registerPluginTiddlers("plugin", ["$:/plugins/test/shady"]);
    wiki.unpackPluginTiddlers();
    expect(call("shady").address).toBe("lar:///test.shady.answers");
    // A delete of a carrier's record leaves the route no more.
    for (const t of carrier("test.echo.answers", "echo")) wiki.deleteTiddler(t.title);
    expect(() => call("echo")).toThrow();
  }, 120_000);

  test("each plugin path alone moves the change count, so a held route rebuilds after it", async () => {
    const engine = await bootTestWiki({ tiddlers: carrier("test.echo.answers", "echo") });
    const wiki = engine.wiki as unknown as Record<string, (...a: unknown[]) => unknown>;
    const calls: Record<string, unknown[]> = {
      readPluginInfo: [["$:/plugins/test/none"]],
      registerPluginTiddlers: ["plugin", ["$:/plugins/test/none"]],
      unregisterPluginTiddlers: ["plugin", ["$:/plugins/test/none"]],
      unpackPluginTiddlers: [],
    };
    for (const [name, args] of Object.entries(calls)) {
      const planned = () => planCall(floorReaderOf(callReaderOf(wiki as never), null), "echo", {});
      planned();
      const before = changeCountOf(wiki);
      wiki[name]!(...args);
      expect(changeCountOf(wiki), name).toBeGreaterThan(before);
      let walks = 0;
      const original = wiki["eachShadowPlusTiddlers"] as (cb: unknown) => void;
      wiki["eachShadowPlusTiddlers"] = ((cb: unknown) => { walks++; original.call(wiki, cb); }) as never;
      planned();
      expect(walks, name).toBeGreaterThan(0);
      wiki["eachShadowPlusTiddlers"] = original as never;
    }
  }, 120_000);
});
