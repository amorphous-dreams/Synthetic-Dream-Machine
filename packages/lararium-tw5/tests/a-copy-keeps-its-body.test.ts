/**
 * A copy made before the body came keeps the body: a draft, a clone and a rename carry their source's `$floor-cid`, and the CID
 * names the bytes whatever title holds it (TiddlyWiki5 #4767 names the lazy-loading loss this family of cases belongs to).
 */
import { expect, test } from "vitest";
import { FLOOR_CID_FIELD, SKINNY_FIELD, floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { floorEnvelopeBytes } from "@lararium/mesh/floor-envelope";
import { installLazyResolver } from "../src/lazy-resolver.js";
import { ManualBoundary, draftBag, shoreRig, turns, workingBag } from "./wiki-shore-rig.js";

const T = "Canon note", type = "text/vnd.tiddlywiki", words = "canon's own words";
const entry = { tiddler: { title: T, type, text: words }, meta: {} } as never;
const cid = floorBagOfTiddlers("lares", { [T]: entry }).cidOf(T)!, bytes = floorEnvelopeBytes(entry);

test.each([
  ["a draft", "Draft of 'Canon note'", { "draft.of": T, "draft.title": T }, draftBag],
  ["a clone or a rename", "New name", {}, workingBag],
])("%s made before the body came holds it, open and saved", async (_name, to, more, bag) => {
  const boundary = new ManualBoundary(), rig = await shoreRig({ boundary });
  installLazyResolver(rig.engine, async (asked) => asked === cid ? bytes : null);
  rig.wiki.addTiddler(new rig.Tiddler({ title: T, type, [FLOOR_CID_FIELD]: cid, [SKINNY_FIELD]: "" }));
  const source = rig.wiki.getTiddler(T)!.fields;
  expect(source["text"]).toBeUndefined();
  rig.wiki.addTiddler(new rig.Tiddler(source, { title: to, ...more }));
  await turns(); await boundary.settle(); await turns();

  expect(rig.wiki.getTiddler(to)!.fields["text"]).toBe(words);
  const saved = rig.doc(bag).tiddlers[to]!.tiddler as unknown as Record<string, unknown>;
  expect(String(saved["text"])).toBe(words);
  expect(saved[FLOOR_CID_FIELD]).toBeUndefined();
  await rig.stop();
});
