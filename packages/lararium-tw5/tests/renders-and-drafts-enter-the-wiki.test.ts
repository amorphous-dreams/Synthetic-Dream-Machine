/** A RENDER AND A DRAFT ENTER THE WIKI, and the house's own shore lands each in its layer. */
import { describe, expect, test } from "vitest";
import type { IslandContext } from "../src/island-context.js";
import { hasRenderedTiddlers } from "../src/rendered-tiddler.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeDraftReactor } from "../src/wiki-draft-handlers.js";
import { CANON, DAEMON, rig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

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
});
