/**
 * A PLAIN DELETE READS WHAT MOVED (lar:///ha.ka.ba/memory/rulings/a-write-never-refuses-a-moved-page, step 3). A delete that lands
 * where no lower layer holds the title takes the plain road: the key leaves (absent). Where its base trails an edit the deleter never
 * read, the key leaving would take those words in silence, so the kāpae rises instead, the answer says whose edit it covered and the
 * heads where those words stay in history, and a new write to the same bag and title lifts it. A kāpae makes no draft.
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

/** One bag over a composite that knows its layers: nothing beneath it, so a plain delete retracts. */
const rig = () => {
  const repo = new Repo({ network: [] });
  const handle = repo.create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, BAG);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: BAG, store, writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as TiddlerVerbOptions["tw5"] } as TiddlerVerbOptions;
  const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  const del = (args: Record<string, unknown>) => makeTiddlerDeleteReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  return { repo, store, put, del };
};

describe("a plain delete reads what moved", () => {
  test("RED: a delete at heads the meme/tiddler has moved past raises the kāpae over the newer words, answers whose edit it covered, and refuses nothing", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/moved-retract";
    const read = String((await put({ title, text: "read", create: true }))["base"]);
    await put({ title, text: "newer words" });
    const stood = `heads:${store.headsNow()!.join(",")}`;
    const answer = await del({ title, base: read });
    expect(answer).toMatchObject({ decision: "removed", tombstoned: [title], retracted: [] });
    expect(answer["covered"], "the answer names whose edit the mark covered and where its words stood").toMatchObject({ named: [{ title, by: "another hand" }], at: stood,
      words: `set aside over another hand's newer edit; those words stay in history: lares get title="${title}" bag=daemon at=${stood}` });
    const held = await store.get(title);
    expect(held?.meta?.deleted, "the meme/tiddler reads deleted").toBe(true);
    expect(String((held?.tiddler as Record<string, unknown>)["text"]), "the newer words rest beneath the mark").toBe("newer words");
    await repo.shutdown();
  });

  test("CONTROL: a delete at the heads the meme/tiddler stands at retracts plainly and covers nothing", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/still";
    const read = String((await put({ title, text: "read", create: true }))["base"]);
    const answer = await del({ title, base: read });
    expect(answer).toMatchObject({ decision: "removed", tombstoned: [], retracted: [title] });
    expect(answer["covered"]).toBeUndefined();
    expect(await store.get(title)).toBeNull();
    await repo.shutdown();
  });

  test("a new write to the same bag and title lifts the kāpae, and the meme/tiddler reads live again", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/lifted";
    const read = String((await put({ title, text: "read", create: true }))["base"]);
    await put({ title, text: "newer" });
    await del({ title, base: read });
    expect((await store.get(title))?.meta?.deleted).toBe(true);
    await put({ title, text: "back again" });
    const back = await store.get(title);
    expect(back?.meta?.deleted).not.toBe(true);
    expect(String((back?.tiddler as Record<string, unknown>)["text"])).toBe("back again");
    await repo.shutdown();
  });

  test("a dry delete at moved heads answers the same covered and writes nothing", async () => {
    const { repo, store, put, del } = rig();
    const title = "lar:///t/del/dry";
    const read = String((await put({ title, text: "read", create: true }))["base"]);
    await put({ title, text: "newer" });
    const dry = await del({ title, base: read, dry: "summary" });
    expect(dry).toMatchObject({ decision: "removed", tombstoned: [title], covered: { named: [{ title, by: "another hand" }] } });
    expect((await store.get(title))?.meta?.deleted, "a dry delete raises no mark").not.toBe(true);
    await repo.shutdown();
  });
});
