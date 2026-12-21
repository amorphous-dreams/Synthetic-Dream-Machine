/**
 * A delete left at another face's working layer takes the road a home delete takes: the plain delete raises a kapae tombstone that
 * keeps the record's fields (the recovery a home delete leaves), a delete naming the version it read refuses by name where the
 * page moved since (nothing removed), and a repeat lands once.
 */
import { describe, test, expect } from "vitest";
import { Repo } from "./wiki-shore-rig.js";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";

const { getChangesMetaSince } = createRequire(import.meta.url.replace(/packages\/lararium-tw5\/.*/, "packages/lararium-mesh/package.json"))("@automerge/automerge") as typeof import("@automerge/automerge");
const BAG = bagUri("daemon");
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

const rig = () => {
  const repo = new Repo({ network: [] });
  const handle = repo.create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, BAG);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: BAG, store, writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as TiddlerVerbOptions["tw5"], faceLane: { bag: BAG, store } } as TiddlerVerbOptions;
  const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  const del = (args: Record<string, unknown>) => makeTiddlerDeleteReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  const changes = () => getChangesMetaSince(handle.doc()!, []).length;
  return { repo, store, put, del, changes };
};

describe("a delete left at another face's working layer", () => {
  test("a plain delete lands, and the record's words stay recoverable under the tombstone as at home", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/plain";
    const read = String((await put({ title, text: "the page", create: true }))["base"]);
    expect(await del({ title, base: read, leftBy: "steward" })).toMatchObject({ decision: "removed", tombstoned: [title] });
    const held = await store.get(title);
    expect(held?.meta?.deleted, "the page reads deleted").toBe(true);
    expect(String((held?.tiddler as Record<string, unknown>)["text"]), "its words stand under the tombstone").toBe("the page");
    await repo.shutdown();
  });

  test("a delete naming no base lands as the home door lands it", async () => {
    const { repo, put, del } = rig();
    const title = "lar:///t/del/nobase";
    await put({ title, text: "x", create: true });
    expect(await del({ title })).toMatchObject({ decision: "removed" });
    await repo.shutdown();
  });

  test("a repeat after a crash lands once: the page reads absent and no change is written", async () => {
    const { repo, put, del, changes } = rig();
    const title = "lar:///t/del/once";
    const read = String((await put({ title, text: "x", create: true }))["base"]);
    await del({ title, base: read, leftBy: "steward" });
    const settled = changes();
    expect(await del({ title, base: read, leftBy: "steward" })).toMatchObject({ decision: "absent" });
    expect(changes(), "the repeat writes nothing").toBe(settled);
    await repo.shutdown();
  });

  test("a delete carries the votum's mark in its change: the repeat after the page came back removes nothing, with no base to name", async () => {
    const { repo, store, put, del, changes } = rig();
    const title = "lar:///t/del/marked";
    await put({ title, text: "first", create: true });
    expect(await del({ title, leftBy: "steward", leftId: "d1" })).toMatchObject({ decision: "removed" });
    await put({ title, text: "the page came back" });
    const settled = changes();
    expect(await del({ title, leftBy: "steward", leftId: "d1" }), "the same votum finds its mark").toMatchObject({ decision: "absent", already: "votum:d1" });
    expect(changes(), "nothing wrote").toBe(settled);
    expect((await store.get(title))?.meta?.deleted === true, "the returned page stands").toBe(false);
    expect(await del({ title, leftBy: "steward", leftId: "d2" }), "another votum removes it").toMatchObject({ decision: "removed" });
    await repo.shutdown();
  });

  test("a left delete naming a version the page has moved past lands at the heads it read: the kāpae rises, the newer words rest beneath, no conflict and no draft", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/moved";
    const read = String((await put({ title, text: "read", create: true }))["base"]);
    await put({ title, text: "the newer words" });
    const gone = await del({ title, base: read, leftBy: "steward", leftId: "d1" });
    expect(gone).toMatchObject({ decision: "removed", tombstoned: [title], covered: { named: [{ title }], at: expect.stringMatching(/^heads:/) } });
    const held = await store.get(title);
    expect(held?.meta?.deleted, "the page reads set aside").toBe(true);
    expect(String((held?.tiddler as Record<string, unknown>)["text"]), "the newer words rest beneath").toBe("the newer words");
    expect(store.parallelDrafts(title), "no draft").toHaveLength(0);
    await repo.shutdown();
  });

  test("RED: a put on an older base names the fields this write moved, never what another hand moved since; a put that moves nothing there answers noop", async () => {
    const { repo, store, put, changes } = rig();
    const title = "lar:///t/put/older-base";
    const read = String((await put({ title, text: "read", fields: { a: "1", b: "1" }, create: true }))["base"]);
    await put({ title, text: "the newer words" });
    expect(await put({ title, fields: { b: "2" }, base: read })).toMatchObject({ decision: "put", changed: ["b"] });
    expect((await store.get(title))?.tiddler).toMatchObject({ text: "the newer words", a: "1", b: "2" });
    const settled = changes();
    expect(await put({ title, fields: { a: "1" }, base: read })).toMatchObject({ decision: "noop", changed: [] });
    expect(changes(), "nothing wrote").toBe(settled);
    await repo.shutdown();
  });

  test("a plain delete naming heads the page has moved past raises the kāpae as well: the newer words rest beneath, nothing refuses", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/moved-plain";
    const read = String((await put({ title, text: "read", create: true }))["base"]);
    await put({ title, text: "newer" });
    expect(await del({ title, base: read })).toMatchObject({ decision: "removed", tombstoned: [title] });
    const held = await store.get(title);
    expect(held?.meta?.deleted).toBe(true);
    expect(String((held?.tiddler as Record<string, unknown>)["text"])).toBe("newer");
    await repo.shutdown();
  });

  test("a base that names no heads this layer holds reads as no base: the delete lands and its answer does not refuse", async () => {
    const { repo, put, del } = rig();
    const title = "lar:///t/del/old-hash";
    await put({ title, text: "x", create: true });
    expect(await del({ title, base: "sha256-0000" })).toMatchObject({ decision: "removed" });
    await repo.shutdown();
  });

  test("a delete naming no reason for the bag refuses as before", async () => {
    const { repo, put, del } = rig();
    const title = "lar:///t/del/unreasoned";
    await put({ title, text: "x", create: true });
    await expect(del({ title, because: "" })).rejects.toThrow(/bag-delete-unreasoned/);
    await repo.shutdown();
  });
});
