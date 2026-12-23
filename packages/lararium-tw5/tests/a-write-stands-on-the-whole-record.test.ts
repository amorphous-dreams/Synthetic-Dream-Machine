/** A canon page the wiki holds as its floor's header (no text) keeps its words through every write: the door's and the page's own. */
import { describe, expect, test } from "vitest";
import { FLOOR_CID_FIELD, SKINNY_FIELD, floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { floorEnvelopeBytes } from "@lararium/mesh/floor-envelope";
import { installLazyResolver } from "../src/lazy-resolver.js";
import { doorOver, rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { ManualBoundary, shoreRig, turns, workingBag } from "./wiki-shore-rig.js";

const T = "Canon note", type = "text/vnd.tiddlywiki";
const entry = { tiddler: { title: T, type, text: "canon's own words" }, meta: {} } as never;
const cid = floorBagOfTiddlers("lararium", { [T]: entry }).cidOf(T)!, bytes = floorEnvelopeBytes(entry);
const header = { title: T, type, [FLOOR_CID_FIELD]: cid, [SKINNY_FIELD]: "" };
const held = async (asked: string): Promise<Uint8Array | null> => asked === cid ? bytes : null;

describe.skipIf(wikiSkip)(`a canon page whose text no read opened${skipNote}`, () => {
  test.each([
    ["a tag", { tagsAdd: "x" }, "canon's own words"], ["a field", { fields: { caption: "c" } }, "canon's own words"],
    ["an append", { append: "more" }, "canon's own words\nmore"], ["a replace", { replace: "own", with: "new" }, "canon's new words"],
    ["a new text", { text: "fresh" }, "fresh"],
  ] as const)("keeps its words through %s at the door", async (_name, how, text) => {
    const r = await rig();
    r.wiki.addTiddler(header);
    expect((await doorOver({ ...r.opts, resolveByCid: held }).put({ title: T, ...how }))["decision"]).toBe("put");
    expect(r.fields(T)).toMatchObject({ text });
    expect(r.fields(T)).not.toHaveProperty(FLOOR_CID_FIELD);
  });

  test.each([["held", held, "canon's own words"], ["absent", async () => null, undefined]] as const)("with its bytes %s, a field set in the page never lands without them", async (_name, resolve, text) => {
    const boundary = new ManualBoundary(), r = await shoreRig({ boundary });
    const leave = installLazyResolver(r.engine, resolve);
    r.wiki.addTiddler(new r.Tiddler({ ...header, caption: "c" }));
    await turns();
    await boundary.settle();
    await turns();
    const landed = r.doc(workingBag).tiddlers[T]?.tiddler as Record<string, unknown> | undefined;
    expect(landed?.["text"]).toBe(text);
    expect(landed?.["caption"]).toBe(text === undefined ? undefined : "c");
    expect(landed ?? {}).not.toHaveProperty(FLOOR_CID_FIELD);
    leave();
    if (text === undefined) r.wiki.deleteTiddler(T);
    await r.stop().catch(() => {});
  });
});
