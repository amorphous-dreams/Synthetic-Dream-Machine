/** A RENDER, A DRAFT AND A WRITE INTO A NAMED LAYER ENTER THE WIKI, and the house's own shore lands each in its layer. */
import { describe, expect, test } from "vitest";
import type { IslandContext } from "../src/island-context.js";
import { hasRenderedTiddlers } from "../src/rendered-tiddler.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeDraftReactor } from "../src/wiki-draft-handlers.js";
import { seatShore, wikiLandsWhole } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import { CANON, DAEMON, rig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { ManualBoundary, remote, shore, shoreRig, turns, workingBag } from "./wiki-shore-rig.js";

/** Each title some hand enters into the wiki, before any landing: what the wiki heard first. */
const entering = (r: Rig): string[] => {
  const heard: string[] = [], write = r.composite.writeFamily.bind(r.composite);
  r.composite.writeFamily = async (puts, ...rest) => {
    for (const put of puts) if (r.wiki.getTiddler(put.tiddler.title)?.fields["text"] === put.tiddler["text"]) heard.push(put.tiddler.title);
    return write(puts, ...rest);
  };
  return heard;
};
const settled = async (r: Rig): Promise<void> => { for (let i = 0; i < 6; i++) { await new Promise((done) => setTimeout(done, 5)); await r.landed(); } };

describe.skipIf(wikiSkip)(`renders and drafts enter the wiki${skipNote}`, () => {
  test("a render lands in the working layer through the wiki, follows its source, and leaves with it", async () => {
    const r = await rig({ shore: true });
    const heard = entering(r);
    const stop = await hasRenderedTiddlers().onEa!({ tw5: r.engine, composite: r.composite } as unknown as IslandContext);
    r.wiki.addTiddler({ title: "Road", type: "text/vnd.tiddlywiki", projection: "rendered", text: "one" });
    await settled(r);
    expect(await r.layer(DAEMON, "Road.rendered")).toContain("one");
    r.wiki.addTiddler({ ...r.wiki.getTiddler("Road")!.fields, text: "two" });
    await settled(r);
    expect(await r.layer(DAEMON, "Road.rendered")).toContain("two");
    expect(heard.filter((title) => title === "Road.rendered"), "the wiki held each render before the layer did, and no render fed another").toHaveLength(2);
    r.wiki.deleteTiddler("Road");
    await settled(r);
    expect([r.wiki.tiddlerExists("Road.rendered"), await r.layer(DAEMON, "Road.rendered")]).toEqual([false, null]);
    (stop as () => void)();
  });

  test("a render that leaves uncovers the page canon holds beneath it", async () => {
    const s = await shore();
    seatShore(s.engine, s.adaptor);
    const stop = await hasRenderedTiddlers().onEa!({ tw5: s.engine, composite: s.composite } as unknown as IslandContext);
    const rested = async () => { for (let i = 0; i < 4; i++) { await turns(4); await s.rest(); } };
    s.lay({ title: "Src", type: "text/vnd.tiddlywiki", projection: "rendered", "render-title": "Soup", text: "hello" });
    await rested();
    await s.peer("canon", async (store) => { await store.put({ tiddler: { title: "Soup", text: "the brother's page" } }, remote); });
    await rested();
    expect([s.says("Soup"), s.held("working", "Soup")]).toEqual(["hello", "hello"]);
    s.lay({ title: "Src", type: "text/vnd.tiddlywiki", text: "hello" });
    await rested();
    expect([s.says("Soup"), s.held("working", "Soup"), s.held("canon", "Soup")]).toEqual(["the brother's page", null, "the brother's page"]);
    (stop as () => void)();
    await s.stop();
  });

  test("a draft over canon enters the wiki", async () => {
    const r = await rig({ shore: true });
    await r.seat(CANON, { title: "Law", text: "canon words" });
    const heard = entering(r);
    const draft = makeDraftReactor({ composite: r.composite, tw5: r.engine });
    const ctx = { daemon: r.composite, invocation: { requestId: "d1" }, cap: async () => ({ ok: true }) } as unknown as VerbContext;
    expect(await draft({ tiddler: "Law" }, ctx)).toMatchObject({ status: "drafted", fromBag: CANON, toBag: DAEMON });
    await settled(r);
    expect(heard).toEqual(["Law"]);
    expect([await r.layer(DAEMON, "Law"), r.wiki.getTiddler("Law")!.fields["drafted-from"]]).toEqual(["canon words", CANON]);
  });

  /** A wiki over real Automerge documents, its put door, and what each layer holds. */
  const named = async () => {
    const boundary = new ManualBoundary(), r = await shoreRig({ boundary });
    seatShore(r.engine, r.adaptor);
    const rest = async () => { await r.adaptor.awaitWikiDispatch(); await boundary.settle(); await r.adaptor.landingIdle(); };
    const place = makeTiddlerPutReactor({ composite: r.composite, tw5: r.engine } as never);
    const put = async (args: Record<string, unknown>) => {
      const answer = place({ because: "custody", ...args }, { daemon: r.composite, invocation: { requestId: "p1" }, cap: async () => ({ ok: true }) } as unknown as VerbContext);
      answer.catch(() => {});
      await rest();
      return answer;
    };
    const held = async (bag: string) => (await r.composite.storeForBag(bag)!.get("Page"))?.tiddler;
    return { ...r, rest, put, held };
  };

  test("a page copied into a layer beneath the one shown meets what stands there: both words stay, and the answer names the draft and its layer", async () => {
    const s = await shore({ working: [{ title: "Soup", text: "a brother's words" }], personal: [{ title: "Soup", text: "my words" }] });
    const ctx = { asker: null, invocation: { requestId: "d1", action: "draft" }, cap: async () => ({ ok: true }) } as unknown as VerbContext;
    const answer = await makeDraftReactor({ composite: s.composite, tw5: s.engine } as never)({ tiddler: "Soup", toBag: workingBag }, ctx) as { drafts?: { draft: string; bag: string }[] };
    const draft = answer.drafts?.[0], beside = draft && (await s.composite.storeForBag(draft.bag)?.get(draft.draft))?.tiddler;
    expect([s.held("working", "Soup"), beside?.["text"], beside?.["draft.of"], draft?.bag]).toEqual(["my words", "a brother's words", "Soup", workingBag]);
    await s.stop();
  });

  test("a put into a named layer the wiki shows enters the wiki, and merges with a hand still waiting on its save", async () => {
    const r = await named();
    r.wiki.addTiddler(new r.Tiddler({ title: "Page", text: "first", caption: "old" }));
    await r.rest();
    const entered: string[] = [], whole = r.adaptor.landWhole.bind(r.adaptor);
    r.adaptor.landWhole = async (act) => { entered.push(`${act.bag} ${act.puts.map((one) => one["title"]).join()}`); return whole(act); };
    r.wiki.addTiddler(new r.Tiddler({ title: "Page", text: "first", caption: "typed" }));
    expect(await r.put({ title: "Page", bag: workingBag, text: "second" })).toMatchObject({ decision: "put" });
    await r.rest();
    expect(entered).toEqual([`${workingBag} Page`]);
    expect(await r.held(workingBag)).toMatchObject({ text: "second", caption: "typed" });
    expect(r.wiki.getTiddler("Page")!.fields).toMatchObject({ text: "second", caption: "typed" });
    await r.stop();
  });

  test("a put into a layer beneath the one shown lands there, and the wiki stands as it stood", async () => {
    const r = await named(), above = "lar:///ha.ka.ba/wikis/shore-road/personal";
    if (!r.composite.storeForBag(above)) r.composite.addLayer({ bagId: above, store: new MemoryTiddlerStore(above), writable: true, defaultWritable: false });
    await r.composite.storeForBag(above)!.put({ tiddler: { title: "Page", text: "mine" }, meta: {} }, { kind: "lares-verb", requestId: "seed" });
    await r.rest();
    expect(await r.put({ title: "Page", bag: workingBag, text: "shared", create: true })).toMatchObject({ decision: "put" });
    await r.rest();
    expect([(await r.held(workingBag))?.["text"], (await r.held(above))?.["text"], r.wiki.getTiddler("Page")!.fields["text"]]).toEqual(["shared", "mine", "mine"]);
    await r.stop();
  });

  test("an act that puts a draft lands it in the layer the act names, though the wiki routes no draft of its own", async () => {
    const r = await named();
    r.wiki.addTiddler(new r.Tiddler({ title: "lar:///ha.ka.ba/lararium/config/current-wiki-draft", text: "" }));
    await r.rest();
    const landed = wikiLandsWhole(r.engine, { act: "page#1", bag: workingBag, puts: [{ title: "Draft of 'Page'", "draft.of": "Page", "draft.title": "Page", text: "words" }], leaves: [] });
    landed.catch(() => {});
    await r.rest();
    await landed;
    expect((await r.composite.storeForBag(workingBag)!.get("Draft of 'Page'"))?.tiddler["text"], "an act that answers landed rests in its layer").toBe("words");
    await r.stop();
  });
});
