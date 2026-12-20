/**
 * A kāpae lifts by a new write to the same bag and title, whatever road the write came by (`create=true` too). A write made before its hand
 * met the kāpae counts as made at the same moment: the mark holds and the words rest beneath (the store's test, `the-mark`-beside
 * `a-kapae-shadows-an-edit`; the door's answer to that late writer rides the heads base, step 2).
 */
import { describe, test, expect } from "vitest";
import { Repo } from "./wiki-shore-rig.js";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";

const BAG = bagUri("daemon");
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

const rig = () => {
  const repo = new Repo({ network: [] });
  const store = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), BAG);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: BAG, store, writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as TiddlerVerbOptions["tw5"], faceLane: { bag: BAG, store } } as TiddlerVerbOptions;
  const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  const del = (args: Record<string, unknown>) => makeTiddlerDeleteReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  return { repo, store, put, del };
};

describe("a kāpae lifts by a new write", () => {
  test("a put with no base over a set-aside page lifts it, and its answer says so in one line", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/lift/plain";
    await put({ title, text: "first", create: true });
    await del({ title, leftBy: "steward", leftId: "d1" });
    expect((await store.get(title))?.meta?.deleted).toBe(true);
    const answer = await put({ title, text: "after", create: true });
    expect(answer["decision"]).toBe("put");
    expect(String(answer["note"] ?? "")).toMatch(/set aside/);
    expect(String(answer["note"] ?? "").split("\n")).toHaveLength(1);
    const held = await store.get(title);
    expect(held?.meta?.deleted === true).toBe(false);
    expect(String((held?.tiddler as Record<string, unknown>)["text"])).toBe("after");
    await repo.shutdown();
  });

  test("create=true over a set-aside page lifts it: the page reads absent to that hand", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/lift/create";
    await put({ title, text: "first", create: true });
    await del({ title });
    expect((await put({ title, text: "again", create: true }))["decision"]).toBe("put");
    expect((await store.get(title))?.meta?.deleted === true).toBe(false);
    await repo.shutdown();
  });
});
