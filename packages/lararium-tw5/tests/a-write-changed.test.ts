/** A PUT AT OLDER HEADS NAMES ONLY WHAT THE HAND WROTE (lar:///ha.ka.ba/memory/forge/owed/no-write-refuses-a-moved-page): `changed` lists the field the hand sent, never the text another hand moved since. */
import { describe, test, expect } from "vitest";
import { Repo } from "./wiki-shore-rig.js";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeTiddlerPutReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";

const BAG = bagUri("daemon");
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

describe("a put at older heads names what the hand wrote", () => {
  test("a field alone, then the old text sent back beside it: each answer names only what differs from the version the hand read", async () => {
    const repo = new Repo({ network: [] });
    const store = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), BAG);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: BAG, store, writable: true });
    const opts = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as never } as TiddlerVerbOptions;
    const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
    const title = "lar:///t/changed/a";
    const read = String((await put({ title, text: "one", create: true }))["base"]);
    await put({ title, text: "two" });
    const alone = await put({ title, fields: { b: "x" }, base: read });
    expect(alone).toMatchObject({ decision: "put", changed: ["b"] });
    const beside = await put({ title, text: "one", fields: { c: "y" }, base: read });
    expect(beside["changed"]).toEqual(["c"]);
    expect((await store.get(title))?.tiddler["text"], "the newer text stands beside both fields").toBe("two");
    await repo.shutdown();
  });
});
