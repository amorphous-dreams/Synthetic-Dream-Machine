import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
/**
 * working-attach-real-wiki — the daemon's real working-layer attach routes a real wiki's saves.
 *
 * The real `operatorDaemonOptions` boot runs over a founded face and a real TW5 wiki built by the real
 * island recipe. Before the attach the write-layer pointer reads empty; after it the wiki reads the working
 * slot, and a hand save lands in the working document and not in the daemon bag. Nothing replaces the
 * wiki's reader.
 */
import { standIslandOverSeed } from "../../lararium-tw5/tests/island-over-seed.js";
import { afterEach, describe, expect, test } from "vitest";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";
import { bridgeWikiToAdaptor } from "../../lararium-tw5/src/outbound-bridge.js";
import { seedDrained, standLayersOf } from "../../lararium-tw5/src/island-recipe.js";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const teardown: Array<() => void> = [];
let engine: TW5Engine;

afterEach(() => { while (teardown.length) { try { teardown.pop()!(); } catch { /* best-effort */ } } });

describe("the real attach points a real wiki's saves at the working document", () => {
  test("before the attach the pointer reads empty; after it saves land in the working document", async () => {
    const composite = new CompositeStore();
    const st = await standFoundedIsland(teardown, { composite });
    const { tw5, adaptor, laid } = await standIslandOverSeed({ composite, recipe: { wikiSlug: "daemon" }, ready: [{ slot: wikiBagUri("daemon"), handle: st.daemonHandle }] });
    engine = tw5;
    Object.assign(st.ctx as object, { tw5: engine, standLayers: standLayersOf(laid, (st.ctx as unknown as { handles: Map<string, never> }).handles) });
    teardown.push(() => engine.dispose());
    teardown.push(bridgeWikiToAdaptor(engine, adaptor));
    await seedDrained(engine);
    const wiki = engine.$tw.wiki as unknown as {
      getTiddlerText(t: string, d?: string): string; addEventListener(t: string, l: (c: Record<string, unknown>) => void): void;
      removeEventListener(t: string, l: (c: Record<string, unknown>) => void): void; addTiddler(t: unknown): void;
    };
    expect(wiki.getTiddlerText(POINTER, ""), "the pointer named a layer before the attach").toBe("");
    expect(composite.defaultWritableBagId()).toBeNull();

    const working = wikiSlotUri("daemon", "working");
    const pointerLands = new Promise<void>((resolve) => {
      const onChange = (changes: Record<string, unknown>): void => {
        if (POINTER in changes && wiki.getTiddlerText(POINTER, "") === working) { wiki.removeEventListener("change", onChange); resolve(); }
      };
      wiki.addEventListener("change", onChange);
    });
    const say = (w: string) => require("node:fs").writeSync(2, "PROBE " + w + "\n");
    const realStand = (st.ctx as any).standLayers;
    (st.ctx as any).standLayers = async (a: any, o: any) => { say("stand " + a.map((x: any) => x.slot)); await realStand(a, o); say("stood " + a.map((x: any) => x.slot)); };
    const tempStore = (laid as any).tempStore;
    setTimeout(async () => { say("8s default " + composite.defaultWritableBagId() + " tempbag " + composite.hasWritableBag(wikiSlotUri("daemon","temp")) + " layers " + JSON.stringify(composite.layerIds) + " wiki pointer [" + wiki.getTiddlerText(POINTER, "") + "] temp pointer " + JSON.stringify(await tempStore?.get(POINTER) ?? null)); }, 8000);
    const kh = await operatorDaemonOptions({ daemonAuth: st.daemonAuth } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() }).verifierFactory!(st.ctx);
    teardown.push(() => { void (kh as { dispose?: () => Promise<void> }).dispose?.(); });
    await pointerLands;
    expect(composite.defaultWritableBagId()).toBe(working);

    const title = "lar:///ha.ka.ba/t/daemon/hand-save";
    const Tiddler = (engine.$tw as unknown as { Tiddler: new (f: unknown) => unknown }).Tiddler;
    wiki.addTiddler(new Tiddler({ title, text: "typed after the attach" }));
    // A barrier tiddler's change reaches the bridge after the hand save's; stopping the adaptor then drains every owed hand.
    await new Promise<void>((resolve) => {
      const onChange = (changes: Record<string, unknown>): void => {
        if ("$:/test/barrier" in changes) { wiki.removeEventListener("change", onChange); resolve(); }
      };
      wiki.addEventListener("change", onChange);
      wiki.addTiddler(new Tiddler({ title: "$:/test/barrier", text: "barrier" }));
    });
    await adaptor.stop();
    const workingHandle = (st.ctx as unknown as { handles: Map<string, { doc(): LarDoc }> }).handles.get(working)!;
    expect(workingHandle.doc().tiddlers[title], "the save missed the working document").toBeDefined();
    expect(st.daemonHandle.doc()?.tiddlers[title], "the save fell into the daemon bag").toBeUndefined();
  });
});
