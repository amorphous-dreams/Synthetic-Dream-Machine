/**
 * herm-routes — THE HERM'S RECORDS FIND THEIR BAG (lar:///ha.ka.ba/memory/work/herm-routes).
 *
 * The herm's records (`lar:///ha.ka.ba/herm/…`) belong in the herm's working layer, which the place holds under every face
 * (herm-working: `floor/slot/herm/working`, lar:///ha.ka.ba/memory/work/herm-working). The cascade names that layer through
 * the pointer `current-wiki-herm`, which the composition seeds from the mounted bindings; no title alone grants it. Where no
 * working layer mounts, the pointer holds nothing and a herm record refuses by name with its cure: no face's `personal` layer
 * stands in for the herm's working layer. Every other `lar:` title keeps its own road.
 */
import { describe, test, expect } from "vitest";
import { seedDrained, layerPointersOf, layIslandComposition } from "../src/island-recipe.js";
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
  test("a herm with no working layer refuses its gauge by name with the cure; its personal slot never stands in", async () => {
    const personal = wikiSlotUri("herm", "personal");
    const { tw5, adaptor } = await standIslandOverSeed({
      composite: new CompositeStore(), recipe: { wikiSlug: "herm" },
      ready: [{ slot: personal, handle: fakeHandle() }],
    });
    await seedDrained(tw5);
    const wiki = tw5.$tw.wiki as never as CascadeWiki;
    expect(wiki.getTiddlerText!("lar:///ha.ka.ba/lararium/config/current-wiki-herm", ""), "the herm pointer names no personal slot").toBe("");
    expect(routeBag(wiki, GAUGE)).toMatchObject({ kind: "withheld" });
    const settle = (adaptor as never as { _saveBag(title: string, probe: boolean): unknown })._saveBag.bind(adaptor);
    expect(() => settle(GAUGE, true), "the refusal names the herm's working layer and its cure")
      .toThrow(/lar:\/\/\/ha\.ka\.ba\/wikis\/herm\/working.*lares wear/);
    expect(wiki.getTiddlerText!("lar:///ha.ka.ba/lararium/config/current-wiki-bag", ""), "the working pointer stays empty").toBe("");
    expect(routeBag(wiki, ORDINARY), "an ordinary title still routes through the empty working pointer").toMatchObject({ kind: "withheld" });
  }, 120_000);

  test("a herm holding a working layer routes its gauge there, and a plain title into the face's own layer", async () => {
    const working = wikiSlotUri("herm", "working");
    const { tw5 } = await standIslandOverSeed({
      composite: new CompositeStore(), recipe: { wikiSlug: "herm" },
      ready: [{ slot: working, handle: fakeHandle() }, { slot: wikiSlotUri("herm", "personal"), handle: fakeHandle() }],
    });
    await seedDrained(tw5);
    const wiki = tw5.$tw.wiki as never as CascadeWiki;
    expect(routeBag(wiki, GAUGE)).toMatchObject({ kind: "slot", uri: working });
    expect(routeBag(wiki, ORDINARY), "a face's own words never land where every face reads").toMatchObject({ kind: "slot", uri: wikiSlotUri("herm", "personal") });
  }, 120_000);

  test("a face's own wiki (the daemon's) holds no herm layer even where it writes a working layer: the herm's records never land there by fallback", () => {
    const working = wikiSlotUri("daemon", "working");
    const laid = layIslandComposition({ composite: new CompositeStore(), recipe: { wikiSlug: "daemon" }, ready: [{ slot: working, handle: fakeHandle() }] });
    expect(laid.writeLayer).toBe(working);
    expect(layerPointersOf("daemon", laid.composite)["lar:///ha.ka.ba/lararium/config/current-wiki-herm"]).toBe("");
  });
});
