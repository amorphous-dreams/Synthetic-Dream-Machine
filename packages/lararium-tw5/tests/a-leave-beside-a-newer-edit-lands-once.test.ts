/**
 * A leave lands once, even beside a newer edit and a second concurrent leave: the mark a record carries (`left-votum`) may lose a
 * field conflict to the other side's value, so the repeat check reads every standing value of the mark, never only the live one.
 */
import { describe, test, expect } from "vitest";
import { Repo } from "./wiki-shore-rig.js";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeTiddlerPutReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";

const { getChangesMetaSince } = createRequire(import.meta.url.replace(/packages\/lararium-tw5\/.*/, "packages/lararium-mesh/package.json"))("@automerge/automerge") as typeof import("@automerge/automerge");
const BAG = bagUri("daemon");
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

describe("a leave beside a newer edit lands once", () => {
  test("two leaves at one base and a newer edit: each repeat lands nothing, on every page", async () => {
    const repo = new Repo({ network: [] });
    const handle = repo.create<LarDoc>(emptyLarDoc());
    const store = new AutomergeDocStore(handle, BAG);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: BAG, store, writable: true });
    const opts: TiddlerVerbOptions = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as TiddlerVerbOptions["tw5"], faceLane: { bag: BAG, store } } as TiddlerVerbOptions;
    const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
    const changes = () => getChangesMetaSince(handle.doc()!, []).length;
    for (let page = 0; page < 10; page++) {
      const title = `lar:///t/once/${page}`;
      const read = String((await put({ title, text: "read", create: true }))["hash"]);
      await put({ title, text: "moved" });
      expect(await put({ title, text: "first", base: read, leftBy: "a", leftId: `id1-${page}` })).toMatchObject({ decision: "put" });
      expect(await put({ title, text: "second", base: read, leftBy: "b", leftId: `id2-${page}` })).toMatchObject({ decision: "put" });
      await put({ title, text: "newest" });
      const settled = changes();
      expect(await put({ title, text: "first", base: read, leftBy: "a", leftId: `id1-${page}` }), `page ${page}: the first leave repeats`).toMatchObject({ decision: "noop" });
      expect(await put({ title, text: "second", base: read, leftBy: "b", leftId: `id2-${page}` }), `page ${page}: the second leave repeats`).toMatchObject({ decision: "noop" });
      expect(changes(), `page ${page}: a repeat writes no change`).toBe(settled);
    }
    await repo.shutdown();
  });
});
