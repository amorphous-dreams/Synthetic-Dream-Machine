/**
 * herm-routes — THE HERM'S RECORDS FIND THEIR BAG (lar:///ha.ka.ba/kahua/memory/work/herm-routes).
 *
 * The herm wiki stands with no working layer where its floor key derives none, so `current-wiki-bag` holds nothing and
 * herm-eyes' gauge saves under `lar:///ha.ka.ba/herm/…` refused (`unrouted-save`). The herm's records belong in the layer the
 * vessel mounts for the herm to write: its working layer where one stands, else its own `personal` slot. The cascade names that
 * layer through the pointer `current-wiki-herm`, which the composition seeds from the mounted bindings; no title alone grants it.
 * Every other `lar:` title keeps the old road: it refuses by name while no working layer mounts.
 */
import { describe, test, expect } from "vitest";
import { seedDrained } from "../src/island-recipe.js";
import { routeBag, type CascadeWiki } from "../src/bag-cascade.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { standIslandOverSeed } from "./island-over-seed.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@lararium/mesh/automerge";

const GAUGE = "lar:///ha.ka.ba/herm/floor/gauge/spirit-one";
const ORDINARY = "lar:///t/herm-routes/ordinary";

function fakeHandle(): DocHandle<LarDoc> {
  const doc = { tiddlers: {} } as unknown as LarDoc;
  return {
    url: "automerge:fake", doc: () => doc, heads: () => [], view: () => ({ doc: () => doc }), on: () => {},
    change: (fn: (d: LarDoc) => void) => fn(doc),
  } as unknown as DocHandle<LarDoc>;
}

describe.skipIf(wikiSkip)(`the herm's records find their bag${skipNote}`, () => {
  test("a herm with no working layer routes its gauge into its personal slot; an ordinary title still has no bag", async () => {
    const personal = wikiSlotUri("herm", "personal");
    const { tw5 } = await standIslandOverSeed({
      composite: new CompositeStore(), recipe: { wikiSlug: "herm" },
      ready: [{ slot: personal, handle: fakeHandle() }],
    });
    await seedDrained(tw5);
    const wiki = tw5.$tw.wiki as never as CascadeWiki;
    expect(wiki.getTiddlerText!("lar:///ha.ka.ba/lararium/config/current-wiki-herm", "")).toBe(personal);
    expect(routeBag(wiki, GAUGE)).toMatchObject({ kind: "slot", uri: personal });
    expect(wiki.getTiddlerText!("lar:///ha.ka.ba/lararium/config/current-wiki-bag", ""), "the working pointer stays empty").toBe("");
    expect(routeBag(wiki, ORDINARY), "an ordinary title still routes through the empty working pointer").toMatchObject({ kind: "slot", uri: "" });
  }, 120_000);

  test("a herm holding a working layer routes its gauge there, as the working pointer does", async () => {
    const working = wikiSlotUri("herm", "working");
    const { tw5 } = await standIslandOverSeed({
      composite: new CompositeStore(), recipe: { wikiSlug: "herm" },
      ready: [{ slot: working, handle: fakeHandle() }, { slot: wikiSlotUri("herm", "personal"), handle: fakeHandle() }],
    });
    await seedDrained(tw5);
    const wiki = tw5.$tw.wiki as never as CascadeWiki;
    expect(routeBag(wiki, GAUGE)).toMatchObject({ kind: "slot", uri: working });
  }, 120_000);
});
