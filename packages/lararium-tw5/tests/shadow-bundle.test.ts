/**
 * SHADOW BUNDLES BY RANK. Each wiki beside the face hands its `$:/` settings, palettes and wikitext plugins up to the page's
 * engine as ONE plugin-typed bundle, ranked face > pinned > loaded > beneath (the herm) by the core's own `plugin-priority`.
 * These tests read what wins at each depth, what never falls through, what an unpin leaves, and what a JavaScript plugin asks.
 */
import { describe, expect, test } from "vitest";
import { BUNDLE_PRIORITY, bundleOf, bundleTitle, fallsThrough } from "../src/shadow-bundle.js";
import { skinTitle, standWikisBeside } from "../src/wikis-beside.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const turn = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0)); };
const VALUE = "$:/config/Witness/Value";
const RELOAD = "$:/status/RequireReloadDueToPluginChange";
const plugin = (title: string, tiddlers: Record<string, Record<string, string>>, extra: Record<string, string> = {}) => ({ title,
  fields: { type: "application/json", "plugin-type": "plugin", ...extra, text: JSON.stringify({ tiddlers: Object.fromEntries(Object.entries(tiddlers).map(([inner, fields]) => [inner, { title: inner, ...fields }])) }) } });

async function page(here = "daemon") {
  const engine = await bootTestWiki();
  const tw = engine.$tw as any;
  (tw.lares ??= {}).here = here;
  const roads = new Map<string, { sent: any[]; snapshot(records: Array<{ title: string; fields: Record<string, string> }>): void; change(record: { title: string; fields: Record<string, string>; deleted?: true }): void }>();
  const hidden = new Set<string>();
  let n = 0;
  const wikis = standWikisBeside(tw, {
    here,
    hidden: (_word, title) => hidden.has(title),
    port(word) {
      const portId = `port-${word}`, sent: any[] = [], listeners = new Set<(message: any) => void>();
      const hear = (message: Record<string, unknown>): void => { for (const listener of [...listeners]) listener({ portId, ...message }); };
      roads.set(word, { sent,
        snapshot: (records) => hear({ type: "port:snapshot", snapshotId: `s-${++n}`, i: 1, n: 1, records: records.map((record, seq) => ({ ...record, seq: seq + 1 })) }),
        change: (record) => hear({ type: "port:changes", cursor: ++n, entries: [{ ...record, seq: 1000 + n, causedBy: [] }] }) });
      return { portId, wikiUri: word, actor: "me", width: "full", mintTx: () => `tx-${++n}`,
        transport: { send(message: any) { sent.push(message); if (message.type === "port:write") queueMicrotask(() => hear({ type: "port:written", txId: message.txId, status: "applied", applied: [], failed: [] })); },
          onMessage(listener: (message: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } } as never };
    },
  });
  const stand = async (word: string, rank: "pinned" | "loaded" | "beneath", records: Array<{ title: string; fields: Record<string, string> }>) => {
    const wiki = wikis.open(word, rank)!;
    await turn();
    roads.get(word)!.snapshot(records);
    await turn();
    return wiki;
  };
  const at = (title: string) => ({ text: tw.wiki.getTiddlerText(title) ?? null, real: tw.wiki.tiddlerExists(title), from: tw.wiki.getShadowSource(title) ?? null });
  return { tw, wikis, roads, hidden, stand, at };
}

describe("what falls through", () => {
  test("settings, palettes, stylesheets and macros fall through; the never list holds", () => {
    for (const title of ["$:/config/Witness/Value", "$:/palette", "$:/palettes/Witness", "$:/view", "$:/theme", "$:/witness/styles", "$:/tags/Witness"]) expect(fallsThrough(title, {}), title).toBe(true);
    const never: Array<[string, Record<string, string>]> = [
      ["Room 4", {}], ["lar:///ha.ka.ba/lararium/islands/worn/kai", {}],
      ["$:/StoryList", {}], ["$:/HistoryList", {}], ["$:/state/tab/sidebar", {}], ["$:/temp/search", {}], ["$:/status/UserName", {}], ["$:/info/browser", {}],
      ["$:/config/Draft", { "draft.of": "$:/config/x" }], ["$:/Import", {}],
      ["$:/DefaultTiddlers", {}], ["$:/SiteTitle", {}], ["$:/SiteSubtitle", {}],
      ["$:/config/Plugins/Disabled/$:/plugins/x", {}], ["$:/config/RegisterPluginType/plugin", {}],
      ["$:/witness/widget.js", { type: "application/javascript", "module-type": "widget" }], ["$:/witness/lib.js", { type: "application/javascript" }],
      ["$:/plugins/witness/packed", { "plugin-type": "plugin", type: "application/json" }],
      ["$:/temp/lares/bundle/camp", {}],
      ["$:/lares/faces/kai", {}], ["$:/config/lares/ProjectionFilter", {}],
    ];
    for (const [title, fields] of never) expect(fallsThrough(title, fields), title).toBe(false);
  });
});

describe.skipIf(wikiSkip)(`each wiki beside the face hands up one ranked bundle${skipNote}`, () => {
  test("face > pinned > loaded > beneath, and each leaving reveals the next", async () => {
    const { tw, wikis, roads, stand, at } = await page();
    tw.wiki.addTiddler(new tw.Tiddler({ title: VALUE, text: "FACE" }));
    await stand("herm", "beneath", [{ title: VALUE, fields: { text: "HERM" } }, { title: "$:/config/Witness/OnlyHerm", fields: { text: "HERM" } }]);
    await stand("yard", "loaded", [{ title: VALUE, fields: { text: "YARD" } }, { title: "$:/config/Witness/OnlyYard", fields: { text: "YARD" } }]);
    await stand("camp", "pinned", [{ title: VALUE, fields: { text: "CAMP" } }, { title: "Room 4", fields: { text: "a page, never a setting" } }]);
    expect(tw.wiki.filterTiddlers("[prefix[$:/temp/lares/bundle/]sort[]]").map((title: string) => `${title} p${tw.wiki.getTiddler(title).fields["plugin-priority"]}`))
      .toEqual([`${bundleTitle("camp")} p${BUNDLE_PRIORITY.pinned}`, `${bundleTitle("herm")} p${BUNDLE_PRIORITY.beneath}`, `${bundleTitle("yard")} p${BUNDLE_PRIORITY.loaded}`]);
    expect(at(VALUE)).toEqual({ text: "FACE", real: true, from: bundleTitle("camp") });
    tw.wiki.deleteTiddler(VALUE);
    expect(at(VALUE)).toEqual({ text: "CAMP", real: false, from: bundleTitle("camp") });
    // The pinned wiki lets the title go (another device deleted it): the loaded wiki's copy surfaces, live, with a change event.
    const heard: string[] = [];
    tw.wiki.addEventListener("change", (changes: Record<string, unknown>) => heard.push(...Object.keys(changes)));
    roads.get("camp")!.change({ title: VALUE, fields: {}, deleted: true });
    await turn();
    expect(at(VALUE)).toEqual({ text: "YARD", real: false, from: bundleTitle("yard") });
    expect(heard).toContain(VALUE);
    wikis.unpin("yard");
    await turn();
    expect(at(VALUE)).toEqual({ text: "HERM", real: false, from: bundleTitle("herm") });
    expect(at("$:/config/Witness/OnlyYard").text).toBeNull();
    expect(at("$:/config/Witness/OnlyHerm").text).toBe("HERM");
    // A page of the wiki never falls through, and nothing of a bundle counts as the face's own record.
    expect(tw.wiki.getTiddler("Room 4")).toBeUndefined();
    expect(tw.wiki.filterTiddlers("[all[tiddlers]prefix[$:/config/Witness/]]")).toEqual([]);
  }, 60_000);

  test("a palette, a stylesheet and a macro of a pinned wiki work in the face, and an edit there re-lays the bundle", async () => {
    const { tw, stand, at } = await page();
    const camp = await stand("camp", "pinned", [
      { title: "$:/palette", fields: { text: "$:/palettes/Witness" } },
      { title: "$:/palettes/Witness", fields: { type: "application/x-tiddler-dictionary", tags: "$:/tags/Palette", name: "Witness", text: "page-background: #123456" } },
      { title: "$:/witness/styles", fields: { tags: "$:/tags/Stylesheet", text: ".witness-mark { outline: 3px solid rgb(1, 2, 3); }" } },
      { title: "$:/witness/macro", fields: { tags: "$:/tags/Global", text: "\\procedure witness-say() the pinned wiki speaks" } },
    ]);
    expect(at("$:/palette")).toMatchObject({ text: "$:/palettes/Witness", real: false });
    const colour = (): string => tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", "<$transclude $tiddler={{$:/palette}} $index='page-background'/>");
    expect(colour()).toBe("#123456");
    expect(tw.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/Stylesheet]]")).toContain("$:/witness/styles");
    expect(tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", "\\import [all[shadows+tiddlers]tag[$:/tags/Global]]\n<<witness-say>>")).toBe("the pinned wiki speaks");
    camp.wiki.addTiddler(new tw.Tiddler({ title: "$:/palettes/Witness", type: "application/x-tiddler-dictionary", tags: "$:/tags/Palette", text: "page-background: #abcdef" }));
    await turn();
    expect(colour()).toBe("#abcdef");
  }, 60_000);

  test("a wikitext plugin of a lower wiki unpacks into its bundle; a JavaScript plugin raises the core's reload alert and loads nothing", async () => {
    const { tw, stand, at } = await page();
    expect(tw.wiki.getTiddlerText(RELOAD) ?? "no").toBe("no");
    const wikitext = plugin("$:/plugins/witness/words", { "$:/plugins/witness/words/macro": { tags: "$:/tags/Global", text: "\\procedure witness-plugin() a plugin of the pinned wiki" }, "$:/config/Witness/FromPlugin": { text: "PLUGIN" } });
    await stand("camp", "pinned", [wikitext, { title: "$:/config/Witness/FromPlugin", fields: { text: "CAMP OVER ITS PLUGIN" } }]);
    expect(at("$:/plugins/witness/words/macro")).toMatchObject({ real: false, from: bundleTitle("camp") });
    // The wiki's own record stands over its plugin's shadow, inside the one bundle.
    expect(at("$:/config/Witness/FromPlugin").text).toBe("CAMP OVER ITS PLUGIN");
    // The packed plugin itself never rides the bundle.
    expect(tw.wiki.getTiddler("$:/plugins/witness/words")).toBeUndefined();
    expect(tw.wiki.getTiddlerText(RELOAD) ?? "no").toBe("no");
    const js = plugin("$:/plugins/witness/code", { "$:/plugins/witness/code/hello.js": { type: "application/javascript", "module-type": "widget", text: "exports.hello = function() {};" }, "$:/config/Witness/BesideJs": { text: "beside" } });
    const yard = await stand("yard", "loaded", [js, { title: "$:/config/Witness/Yard", fields: { text: "YARD" } }]);
    expect(tw.wiki.getTiddlerText(RELOAD)).toBe("yes");
    expect(at("$:/plugins/witness/code/hello.js").text).toBeNull();
    expect(at("$:/config/Witness/BesideJs").text).toBeNull();
    expect(at("$:/config/Witness/Yard").text).toBe("YARD");
    expect(tw.wiki.getTiddler("$:/temp/lares/wikis/yard").fields["wants-reload"]).toBe("$:/plugins/witness/code");
    // The alert reads as the core's own, with no word of saving: no saver stands on the page.
    expect(tw.wiki.getTiddlerText("$:/language/PluginReloadWarning")).toMatch(/reload/i);
    expect(tw.wiki.getTiddlerText("$:/language/PluginReloadWarning")).not.toMatch(/save/i);
    // A plugin the face already holds by title stays the face's: nothing of the lower wiki's copy rides the bundle.
    const info = bundleOf(yard.wiki, { faceHolds: () => true });
    expect(Object.keys(info.tiddlers)).toEqual(["$:/config/Witness/Yard"]);
    expect(info.wantsReload).toEqual([]);
  }, 60_000);

  test("an unpin empties the bundle, and a title under a raised kāpae stays out", async () => {
    const { tw, wikis, hidden, stand, at } = await page();
    hidden.add("$:/config/Witness/Hidden");
    await stand("camp", "pinned", [{ title: "$:/config/Witness/Hidden", fields: { text: "hidden by the face" } }, { title: "$:/config/Witness/Shown", fields: { text: "shown" } }]);
    expect(at("$:/config/Witness/Hidden").text).toBeNull();
    expect(at("$:/config/Witness/Shown").text).toBe("shown");
    const heard: string[] = [];
    tw.wiki.addEventListener("change", (changes: Record<string, unknown>) => heard.push(...Object.keys(changes)));
    wikis.unpin("camp");
    await turn();
    expect(at("$:/config/Witness/Shown")).toEqual({ text: null, real: false, from: null });
    expect(heard).toContain("$:/config/Witness/Shown");
    expect(tw.wiki.getPluginInfo(bundleTitle("camp"))?.tiddlers ?? {}).toEqual({});
  }, 60_000);

  test("a pinned wiki's skin: on, its override of a core template reskins the face; off, the core's returns; the switch outlives a re-pin", async () => {
    const { tw, wikis, roads, stand, at } = await page();
    const TITLE = "$:/core/ui/ViewTemplate/title", ONLY = "$:/config/Witness/OnlyCamp";
    const core = tw.wiki.getTiddlerText(TITLE);
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Home", text: "the face's home" }));
    const shown = (): string => tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `<$tiddler tiddler="Home"><$transclude $tiddler="${TITLE}" $mode="block"/></$tiddler>`);
    const records = [{ title: TITLE, fields: { tags: "$:/tags/ViewTemplate", text: "CAMP SKIN over <<currentTiddler>>" } }, { title: ONLY, fields: { text: "CAMP" } }];
    await stand("camp", "pinned", records);
    // ON (the default): the pinned wiki's template stands over the core's own shadow, and a face tiddler wears it.
    expect(tw.wiki.tiddlerExists(skinTitle("camp"))).toBe(false);
    expect(at(TITLE)).toEqual({ text: "CAMP SKIN over <<currentTiddler>>", real: false, from: bundleTitle("camp") });
    expect(shown()).toContain("CAMP SKIN over Home");
    // OFF, by a tiddler of the face's own wiki: the core's template returns, live, and what the core lacks still falls through.
    const heard: string[] = [];
    tw.wiki.addEventListener("change", (changes: Record<string, unknown>) => heard.push(...Object.keys(changes)));
    tw.wiki.addTiddler(new tw.Tiddler({ title: skinTitle("camp"), text: "no" }));
    await turn();
    expect(at(TITLE)).toEqual({ text: core, real: false, from: "$:/core" });
    expect(shown()).not.toContain("CAMP SKIN");
    expect(heard).toContain(TITLE);
    expect(at(ONLY)).toEqual({ text: "CAMP", real: false, from: bundleTitle("camp") });
    expect(tw.wiki.getTiddlerText(RELOAD) ?? "no").toBe("no");
    // The switch rests in the face's wiki, so it outlives a let-go and a new pin.
    wikis.unpin("camp");
    await turn();
    expect(at(ONLY).text).toBeNull();
    await stand("camp", "pinned", records);
    expect(at(TITLE).from).toBe("$:/core");
    expect(at(ONLY).text).toBe("CAMP");
    // ON again: the skin returns, live.
    tw.wiki.addTiddler(new tw.Tiddler({ title: skinTitle("camp"), text: "yes" }));
    await turn();
    expect(shown()).toContain("CAMP SKIN over Home");
    void roads;
  }, 60_000);

  test("the herm's bundle carries nothing that names a face", async () => {
    const { tw, stand } = await page();
    await stand("herm", "beneath", [
      { title: "$:/config/Herm/Setting", fields: { text: "a setting" } },
      { title: "$:/lares/faces/kai", fields: { text: "worn here" } }, { title: "$:/config/lares/worn", fields: { text: "kai mara" } },
      { title: "lar:///ha.ka.ba/lararium/islands/worn/kai", fields: { owner: "worn", slug: "kai" } },
      { title: "$:/temp/lares/personas", fields: { list: "kai mara" } }, { title: "$:/state/lares/face", fields: { text: "kai" } },
      { title: "Faces I wore", fields: { text: "kai mara" } },
    ]);
    expect(Object.keys(tw.wiki.getPluginInfo(bundleTitle("herm")).tiddlers)).toEqual(["$:/config/Herm/Setting"]);
    // What the page lists of its wikis names wikis alone.
    expect(tw.wiki.filterTiddlers("[prefix[$:/temp/lares/wikis]]").sort()).toEqual(["$:/temp/lares/wikis", "$:/temp/lares/wikis/herm"]);
    expect(Object.keys(tw.wiki.getTiddler("$:/temp/lares/wikis/herm").fields).sort()).toEqual(["address", "rank", "status", "text", "title", "wiki"]);
  }, 60_000);
});
