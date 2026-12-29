/** A document's records join native TW5 boot through wave zero. Modules and plugins define at boot,
 * and document and floor StartupActions each run once; on the herm, the one warded wiki, the document's code stands as data. */
import { overDocument } from "./document-root.js";
import { afterEach, describe, expect, test, vi } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { seedDrained } from "../src/island-recipe.js";
import { TW5Engine } from "../src/tw5-vm.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { standIslandOverSeed } from "./island-over-seed.js";
import { promoteDigest } from "@lararium/mesh/promote";
import { promotableOf } from "@lararium/mesh/promote-wiki-items";

function handleOver(records: readonly LarTiddlerRecord[]): DocHandle<LarDoc> {
  const doc = overDocument(emptyLarDoc());
  for (const r of records) (doc.tiddlers as Record<string, LarTiddlerRecord>)[r.tiddler.title] = r;
  return {
    url: "automerge:island-document-seed",
    doc: () => doc,
    heads: () => [],
    view: () => ({ doc: () => doc }),
    on: () => {},
    change: async (fn: (d: LarDoc) => void) => fn(doc),
  } as unknown as DocHandle<LarDoc>;
}

const count = (probe: string): string => `<$action-setfield $tiddler="${probe}" text={{{ [{${probe}}else[0]add[1]] }}}/>`;

describe.skipIf(wikiSkip)(`the island boots a document's code from the seed${skipNote}`, () => {
  let engine: TW5Engine | undefined;
  afterEach(() => { engine?.dispose(); engine = undefined; });

  test("W1: a document module, filter operator and plugin boot from the seed", async () => {
    const MOD = "lar:///t/doc/mod", OP = "lar:///t/doc/op", PLUGIN = "lar:///t/doc/plugin", RAN = "$:/temp/doc-mod-ran";
    const modText = `exports.probe = function(){ $tw.wiki.addTiddler({title:'${RAN}', text:'ran'}); };`;
    const records: LarTiddlerRecord[] = [
      { tiddler: { title: MOD, type: "application/javascript", "module-type": "library", text: modText } },
      { tiddler: { title: OP, type: "application/javascript", "module-type": "filteroperator", text: `exports.docprobe = function(){ $tw.wiki.addTiddler({title:'${RAN}', text:'ran'}); return ["probe"]; };` } },
      { tiddler: { title: PLUGIN, "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: { "lar:///t/doc/plugin/shadow": { title: "lar:///t/doc/plugin/shadow", text: "shadow" } } }) } },
    ];
    const stood = await standIslandOverSeed({ composite: new CompositeStore(), recipe: { wikiSlug: "doc-code" }, ready: [{ slot: wikiSlotUri("doc-code", "working"), handle: handleOver(records) }] });
    engine = stood.tw5;
    await seedDrained(engine);
    const $tw = engine.$tw as unknown as { wiki: TW5Engine["wiki"]; modules: { titles: Record<string, unknown>; execute(t: string): Record<string, unknown> } };


    expect($tw.wiki.getTiddler(MOD)?.fields["text"], "the module's source stands as data").toBe(modText);
    expect($tw.modules.titles[MOD], "the seeded module defines at boot").toBeDefined();
    expect($tw.modules.titles[OP]).toBeDefined();
    expect($tw.modules.execute(MOD)["probe"]).toBeTypeOf("function");
    let answered: string[] = [];
    try { answered = $tw.wiki.filterTiddlers("[docprobe[]]"); } catch { answered = []; }
    expect(answered.includes("probe"), "the seeded filter operator registers").toBe(true);
    expect($tw.wiki.getTiddler(PLUGIN), "the plugin record landed").toBeDefined();
    expect($tw.wiki.isShadowTiddler("lar:///t/doc/plugin/shadow"), "the seeded plugin unpacked its shadows").toBe(true);
    expect($tw.wiki.getTiddler(RAN), "the invoked filter ran").toBeDefined();
  });

  // THE WARD READS THE HERM ALONE (operator, 2026-12-11): the herm holds a module, a plugin and a StartupAction back as data; the
  // daemon wiki keeps raw native caps, so the same records define and run there.
  for (const [slug, warded] of [["herm", true], ["daemon", false]] as const) {
    test(`W3: on the ${slug} island a document module, plugin and StartupAction ${warded ? "stand as data and run nothing (the ward holds code until a hand trusts it)" : "define and run natively (CONTROL: no ward there)"}`, async () => {
      const MOD = "lar:///t/ward/mod", PLUGIN = "lar:///t/ward/plugin", SHADOW = "lar:///t/ward/plugin/mod", ACT = "lar:///t/ward/act";
      const RAN = "$:/temp/ward-mod-ran", ACTED = "$:/temp/ward-act-ran";
      const modText = `exports.name="ward-probe";exports.synchronous=true;exports.startup=function(){ $tw.wiki.addTiddler({title:'${RAN}', text:'ran'}); };`;
      const records: LarTiddlerRecord[] = [
        { tiddler: { title: MOD, type: "application/javascript", "module-type": "startup", text: modText } },
        { tiddler: { title: PLUGIN, "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: { [SHADOW]: { title: SHADOW, type: "application/javascript", "module-type": "library", text: "exports.x = 1;" } } }) } },
        { tiddler: { title: ACT, tags: ["$:/tags/StartupAction"], text: count(ACTED) } },
      ];
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let stood: Awaited<ReturnType<typeof standIslandOverSeed>>;
      try {
        stood = await standIslandOverSeed({ composite: new CompositeStore(), recipe: { wikiSlug: slug }, ready: [{ slot: wikiSlotUri(slug, "working"), handle: handleOver(records) }] });
        engine = stood.tw5;
        await seedDrained(engine);
      } finally { warn.mockRestore(); }
      const $tw = engine.$tw as unknown as { wiki: TW5Engine["wiki"]; modules: { titles: Record<string, unknown> } };
      expect($tw.wiki.getTiddler(MOD)?.fields["text"], "the module's source stands as data").toBe(modText);
      expect($tw.wiki.getTiddler(ACT), "the StartupAction record landed").toBeDefined();
      if (warded) {
        expect(stood.seed.titles.has(MOD), "the module never preloads").toBe(false);
        expect(stood.seed.titles.has(ACT), "the StartupAction never preloads").toBe(false);
        expect($tw.modules.titles[MOD], "the module never defines").toBeUndefined();
        expect($tw.modules.titles[SHADOW], "the plugin's module never defines").toBeUndefined();
        expect($tw.wiki.getTiddler(RAN), "the startup module never ran").toBeUndefined();
        expect($tw.wiki.getTiddler(ACTED), "the StartupAction never ran").toBeUndefined();
      } else {
        expect(stood.seed.titles.has(MOD), "the module preloads").toBe(true);
        expect($tw.modules.titles[MOD], "the module defines at boot").toBeDefined();
        expect($tw.modules.titles[SHADOW], "the plugin's module defines").toBeDefined();
        expect($tw.wiki.getTiddler(RAN), "the startup module ran").toBeDefined();
        expect($tw.wiki.getTiddler(ACTED)?.fields["text"], "the StartupAction ran once").toBe("1");
      }
    });
  }

  // A SET-ASIDE HOLDS WHERE THE CODE RESTS (memory-stage#/promote): a person sets one module aside in their own wiki, and the next load leaves it still.
  test("W4: in a daemon wiki a module and a StartupAction set aside stay still and readable; CONTROL: their neighbours run, and changed words run again", async () => {
    const STILL = "lar:///t/aside/still", RUNS = "lar:///t/aside/runs", ACT = "lar:///t/aside/act";
    const mod = (title: string, words = "ran"): LarTiddlerRecord => ({ tiddler: { title, type: "application/javascript", "module-type": "startup", tags: ["$:/tags/one two", "three"],
      text: `exports.name="${title}";exports.synchronous=true;exports.startup=function(){ $tw.wiki.addTiddler({title:"$:/temp/ran/${title}", text:"${words}"}); };` } });
    const act: LarTiddlerRecord = { tiddler: { title: ACT, tags: ["$:/tags/StartupAction"], text: count("$:/temp/ran/act") } };
    const aside = [mod(STILL), act].map((record) => promoteDigest(promotableOf(String(record.tiddler.title), record)));
    const stand = async (records: readonly LarTiddlerRecord[]) => {
      engine?.dispose();
      ({ tw5: engine } = await standIslandOverSeed({ composite: new CompositeStore(), recipe: { wikiSlug: "daemon" }, aside, ready: [{ slot: wikiSlotUri("daemon", "working"), handle: handleOver(records) }] }));
      await seedDrained(engine);
      const wiki = engine.$tw.wiki;
      return { said: (title: string) => wiki.getTiddlerText(`$:/temp/ran/${title}`) ?? "", words: (title: string) => wiki.getTiddlerText(title) ?? "" };
    };
    const first = await stand([mod(STILL), mod(RUNS), act]);
    expect([first.said(STILL), first.said("act"), first.said(RUNS)], "the two set aside stay still, their neighbour runs").toEqual(["", "", "ran"]);
    expect(first.words(STILL), "a person still reads the words they set aside").toContain("exports.startup");
    const mended = await stand([mod(STILL, "mended"), mod(RUNS), act]);
    expect(mended.said(STILL), "a mended module carries another digest").toBe("mended");
  });

  for (const slug of ["startup-user", "daemon"]) {
    test(`W2: a document StartupAction runs once on the ${slug} island; CONTROL a floor-admitted plugin's StartupAction runs once`, async () => {
      const DOC = "$:/temp/doc-startup", FLOOR = "$:/temp/floor-startup";
      const plugin = { title: "$:/plugins/lararium/test-floor-startup", "plugin-type": "plugin", type: "application/json",
        text: JSON.stringify({ tiddlers: { "$:/plugins/lararium/test-floor-startup/act": { title: "$:/plugins/lararium/test-floor-startup/act", tags: "$:/tags/StartupAction", text: count(FLOOR) } } }) };
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        ({ tw5: engine } = await standIslandOverSeed({ composite: new CompositeStore(), recipe: { wikiSlug: slug }, ready: [{ slot: wikiSlotUri(slug, "working"), handle: handleOver([{ tiddler: { title: "lar:///t/doc/startup", tags: ["$:/tags/StartupAction"], text: count(DOC) } }]) }], boot: { extraPlugins: [plugin] } }));
        await seedDrained(engine);
      } finally { warn.mockRestore(); }
      const wiki = engine.$tw.wiki;
      expect(wiki.getTiddler(FLOOR)?.fields["text"], "CONTROL: the floor plugin's StartupAction ran once, at boot").toBe("1");
      expect(wiki.getTiddler("lar:///t/doc/startup"), "the document's StartupAction landed").toBeDefined();
      expect(wiki.getTiddler(DOC)?.fields["text"], "and ran on the island, once").toBe("1");
    });
  }
});
