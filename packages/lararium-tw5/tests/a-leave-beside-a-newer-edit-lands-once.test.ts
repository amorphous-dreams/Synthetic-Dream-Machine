/**
 * A leave lands once, even beside a newer edit and a second concurrent leave: the votum's id rides the change as its own message
 * (lar:///ha.ka.ba/memory/forge/design/the-mark-rides-the-change), so no field of the page can lose it to a concurrent value.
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
    // CREATE and APPEND each answer noop on their own id (never `exists`, never the words twice); another leave's id still lands or answers by the law.
    expect(await put({ title: "lar:///t/once/made", create: true, text: "first", leftBy: "a", leftId: "c1" })).toMatchObject({ decision: "put", created: true });
    expect(await put({ title: "lar:///t/once/made", create: true, text: "first", leftBy: "a", leftId: "c1" })).toMatchObject({ decision: "noop", already: "votum:c1" });
    expect(await put({ title: "lar:///t/once/made", create: true, text: "other", leftBy: "b", leftId: "c2" })).toMatchObject({ decision: "exists" });
    await put({ title: "lar:///t/once/ledger", create: true, text: "head" });
    await put({ title: "lar:///t/once/ledger", append: "tail", leftBy: "a", leftId: "p1" });
    expect(await put({ title: "lar:///t/once/ledger", append: "tail", leftBy: "a", leftId: "p1" })).toMatchObject({ decision: "noop", already: "votum:p1" });
    for (const id of ["p2", "p3", "p4", "p5", "p6"]) await put({ title: "lar:///t/once/ledger", append: "tail", leftBy: "a", leftId: id });
    expect(String((await store.get("lar:///t/once/ledger"))?.tiddler["text"]), "six leaves, six tails: no id is forgotten past four").toBe("head\n" + Array(6).fill("tail").join("\n"));
    expect(await put({ title: "lar:///t/once/ledger", append: "tail", leftBy: "a", leftId: "p1" }), "the oldest id still answers noop").toMatchObject({ decision: "noop" });
    const standing = (await store.get("lar:///t/once/0"))?.tiddler as Record<string, unknown>;
    expect(standing["left-votum"], "the page carries no postmark: the mark rides the change").toBeUndefined();
    await repo.shutdown();
  });
});
