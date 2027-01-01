import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWardAlertReactor } from "../src/worker-data-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

describe("ward alert placement", () => {
  test("a refusal writes no record into the mirrored working layer", async () => {
    const working = wikiSlotUri("daemon", "working");
    const workingStore = new MemoryTiddlerStore(working);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: working, store: workingStore, writable: true, defaultWritable: true });
    await makeWardAlertReactor(composite, () => {}, async (said) => said)({ bagId: "mirror", uri: "lar:///ward/x", reason: "refused" }, {} as VerbContext);
    expect(await workingStore.listVisible(), "an audit entry reached the mirrored working layer").toEqual([]);
  });
});
