/** TIDDLYWIKI'S OWN SAFE MODE OVER THE HOUSE'S DOCUMENTS: the core alone, each page that covers a shipped one set aside under `SAFE: `, and no document hears of it. */
import { afterEach, describe, expect, test } from "vitest";
import { TW5Engine } from "../src/tw5-vm.js";
import { houseSkins, skipNote, vendoredCore, wikiSkip } from "./test-wiki.js";
import { layIslandComposition, mountIslandShore, seedDrained } from "../src/island-recipe.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { readIslandSeed } from "../src/island-seed.js";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { openRepo, type DocHandle } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { plainEntries } from "@lararium/mesh/stored-value";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";

const WORKING = wikiSlotUri("safe", "working"), PAGE = "$:/core/ui/PageTemplate", HOME = "$:/DefaultTiddlers", HOUSE = String((houseSkins()[0] as { title: string }).title);
const HELD = [{ title: PAGE, text: "a page that draws nothing" }, { title: HOME, text: "Soup" }, { title: "Soup", text: "stew" }];
interface Wiki { getTiddler(t: string): { fields: Record<string, unknown> } | undefined; getTiddlerText(t: string): string | undefined; addTiddler(t: unknown): void; deleteTiddler(t: string): void }
const stops: Array<() => unknown> = [];
afterEach(async () => { for (const stop of stops.splice(0)) await stop(); });

async function safely(held: ReadonlyArray<Record<string, string>> = HELD) {
  const composite = new CompositeStore(), repo = openRepo({ backend: new MemoryBackend() });
  const [canon, handle, personal] = await Promise.all([0, 1, 2].map(() => repo.create<LarDoc>(emptyLarDoc()))) as [DocHandle<LarDoc>, DocHandle<LarDoc>, DocHandle<LarDoc>];
  const pen = new AutomergeDocStore(handle, WORKING);
  for (const tiddler of held) await pen.put({ tiddler: tiddler as never }, { kind: "crdt-remote", edgeIsland: "other" } as never);
  const texts = () => Object.fromEntries([handle, personal].flatMap((at) => plainEntries(at.doc()!.tiddlers)).map(([title, r]) => [title, r.meta?.deleted ? "GONE" : r.tiddler["text"]]));
  const laid = layIslandComposition({ composite, recipe: { wikiSlug: "safe" }, ready: [{ slot: wikiBagUri("safe"), handle: canon }, { slot: WORKING, handle }, { slot: wikiSlotUri("safe", "personal"), handle: personal }] } as never);
  const seed = await readIslandSeed(composite, [], { warded: false }), engine = new TW5Engine();
  await engine.boot(vendoredCore(), houseSkins(), { seedTiddlers: seed.preloads, onInstance: (tw) => { (tw as unknown as { safeMode: boolean }).safeMode = true; } });
  const { adaptor } = mountIslandShore(engine, laid, seed);
  stops.push(bridgeWikiToAdaptor(engine, adaptor), () => adaptor.stop());
  await seedDrained(engine);
  const rest = async (): Promise<void> => { for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 0)); await adaptor.boundary(); await adaptor.landingIdle(); };
  return { engine, wiki: engine.$tw.wiki as unknown as Wiki, texts, rest, adaptor };
}

describe.skipIf(wikiSkip)(`a safe boot${skipNote}`, () => {
  test("sets the covering pages aside in the tab alone; an ordinary page still saves", async () => {
    const { wiki, texts, rest } = await safely(), before = await texts();
    await rest();
    expect(wiki.getTiddler(`SAFE: ${PAGE}`)?.fields["text"]).toBe("a page that draws nothing");
    expect(wiki.getTiddlerText(PAGE)).not.toBe("a page that draws nothing");
    expect(await texts()).toEqual(before);
    wiki.addTiddler({ title: "Soup", text: "stew and salt" } as never); await rest();
    expect(await texts()).toEqual({ ...before, Soup: "stew and salt" });
  });

  test("a covering page written anew in the tab reaches the document as that person's own act", async () => {
    const { wiki, texts, rest } = await safely(), before = await texts();
    wiki.addTiddler({ title: PAGE, text: "mended" }); await rest();
    expect(await texts()).toEqual({ ...before, [PAGE]: "mended" });
  });

  test("a broken copy of the house's own plugin and a word that switches it off step aside too, and the wiki's own plugin stays off", async () => {
    const own = "$:/plugins/ana/loud", covers = { title: HOUSE, text: "not json", type: "application/json", "plugin-type": "plugin" }, off = { title: `$:/config/Plugins/Disabled/${HOUSE}`, text: "yes" };
    const { wiki, texts, rest } = await safely([covers, off, { title: own, type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { "$:/ana/shout": { title: "$:/ana/shout", text: "loud" } } }) }]), before = await texts();
    await rest();
    expect([wiki.getTiddlerText(HOUSE) === "not json", wiki.getTiddlerText(`SAFE: ${HOUSE}`), wiki.getTiddler(off.title), wiki.getTiddlerText("$:/ana/shout"), wiki.getTiddlerText(own) !== undefined]).toEqual([false, "not json", undefined, undefined, true]);
    expect(await texts()).toEqual(before);
  });
});
