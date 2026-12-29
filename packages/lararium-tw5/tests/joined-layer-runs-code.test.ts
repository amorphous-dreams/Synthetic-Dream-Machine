/**
 * joined-layer-runs-code — a layer that joins after boot runs its code as it joins (promote#/promote: every wiki but
 * the herm runs code natively). A daemon-face wiki adds its face canon and working layer after its engine boots; their modules
 * define, their StartupActions run, and their startup modules run through TW5's own task walk, the actions first, as boot orders
 * them. On the herm, the one warded wiki, a joined layer's code stands as data. CONTROL: a later write of a StartupAction into a
 * layer that already stands runs nothing (a write never re-runs startup work).
 */
import { overDocument } from "./document-root.js";
import { afterEach, describe, expect, test, vi } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { seedDrained } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { TW5Engine } from "../src/tw5-vm.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { standIslandOverSeed } from "./island-over-seed.js";

function emptyHandle(): DocHandle<LarDoc> {
  const doc = overDocument(emptyLarDoc());
  return {
    url: "automerge:joined-layer-seed", doc: () => doc, heads: () => [], view: () => ({ doc: () => doc }), on: () => {},
    change: async (fn: (d: LarDoc) => void) => fn(doc),
  } as unknown as DocHandle<LarDoc>;
}

const ACTION_RAN = "$:/temp/joined/action-ran", MODULE_SAW = "$:/temp/joined/module-saw", LIB = "lar:///t/joined/lib";
const MOD = "lar:///t/joined/startup", ACTION = "lar:///t/joined/action", LATE_ACTION = "lar:///t/joined/late-action", LATE_RAN = "$:/temp/joined/late-ran";
const CODE: readonly LarTiddlerRecord[] = [
  { tiddler: { title: LIB, type: "application/javascript", "module-type": "library", text: "exports.probe = function(){ return 'lib'; };" } },
  { tiddler: { title: MOD, type: "application/javascript", "module-type": "startup",
    text: `exports.name='joined-probe';exports.synchronous=true;exports.startup=function(){$tw.wiki.addTiddler({title:'${MODULE_SAW}',text:$tw.wiki.getTiddlerText('${ACTION_RAN}')||'none'});};` } },
  { tiddler: { title: ACTION, tags: ["$:/tags/StartupAction"], text: `<$action-setfield $tiddler="${ACTION_RAN}" text="yes"/>` } },
];

describe.skipIf(wikiSkip)(`a layer that joins after boot runs its code as it joins${skipNote}`, () => {
  let engine: TW5Engine | undefined;
  afterEach(() => { engine?.dispose(); engine = undefined; });

  for (const [slug, warded] of [["daemon", false], ["herm", true]] as const) {
    test(`${slug}: a joined layer's module ${warded ? "stands as data" : "defines, its StartupAction runs, then its startup module runs"}`, async () => {
      const composite = new CompositeStore();
      const stood = await standIslandOverSeed({ composite, recipe: { wikiSlug: slug }, ready: [{ slot: wikiSlotUri(slug, "working"), handle: emptyHandle() }] });
      engine = stood.tw5;
      await seedDrained(engine);
      const $tw = engine.$tw as unknown as { wiki: TW5Engine["wiki"]; modules: { titles: Record<string, unknown>; execute(t: string): Record<string, unknown> } };
      expect($tw.modules.titles[LIB], "nothing defines before the join").toBeUndefined();

      const canon = new MemoryTiddlerStore("lar:///ha.ka.ba/bags/daemon-face");
      for (const record of CODE) await canon.put(record, { kind: "canon-hydrate", receipt: "test" });
      await composite.addLayer({ bagId: "lar:///ha.ka.ba/bags/daemon-face", store: canon, writable: true, defaultWritable: false });
      await vi.waitFor(() => expect($tw.wiki.getTiddler(ACTION), "the joined layer's records land").toBeDefined(), { timeout: 10_000 });
      await stood.adaptor.landingIdle();

      if (warded) {
        await new Promise((r) => setTimeout(r, 200));
        expect($tw.modules.titles[LIB], "the herm defines no joined module").toBeUndefined();
        expect($tw.wiki.getTiddler(ACTION_RAN), "the herm runs no joined StartupAction").toBeUndefined();
        expect($tw.wiki.getTiddler(MODULE_SAW), "the herm runs no joined startup module").toBeUndefined();
        return;
      }
      await vi.waitFor(() => expect($tw.wiki.getTiddlerText(MODULE_SAW), "the joined startup module ran").toBeDefined(), { timeout: 10_000 });
      expect($tw.modules.titles[LIB], "the joined module defines").toBeDefined();
      expect($tw.modules.execute(LIB)["probe"]).toBeTypeOf("function");
      expect($tw.wiki.getTiddlerText(ACTION_RAN), "the joined StartupAction ran").toBe("yes");
      expect($tw.wiki.getTiddlerText(MODULE_SAW), "the StartupAction ran before the startup module, as boot orders them").toBe("yes");

      // CONTROL: a write into the standing layer is no join; its StartupAction runs nothing.
      await canon.put({ tiddler: { title: LATE_ACTION, tags: ["$:/tags/StartupAction"], text: `<$action-setfield $tiddler="${LATE_RAN}" text="yes"/>` } }, { kind: "canon-hydrate", receipt: "test" });
      await vi.waitFor(() => expect($tw.wiki.getTiddler(LATE_ACTION), "the later write lands").toBeDefined(), { timeout: 10_000 });
      await stood.adaptor.landingIdle();
      await new Promise((r) => setTimeout(r, 200));
      expect($tw.wiki.getTiddler(LATE_RAN), "a write into a standing layer runs no startup work").toBeUndefined();
    });
  }
});
