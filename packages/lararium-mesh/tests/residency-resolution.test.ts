/** residency-resolution — one title over several bags: the highest live one answers, a kāpae hides every one beneath it, and the full reading still names each. */
import { expect, test } from "vitest";
import { CompositeStore } from "../src/composite-store.js";
import { headsEqual } from "../src/wiki-recipe.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";

type Holds = "live" | "kapae" | null;
test.each<[Holds, Holds, Holds, string | null, string[], string[]]>([
  // high, mid, low            answers  every live bag           every hiding bag
  [null, null, null,           null,    [],                      []],
  ["live", "live", "live",     "high",  ["high", "mid", "low"],  []],
  [null, "live", "live",       "mid",   ["mid", "low"],          []],
  ["live", "kapae", "live",    "high",  ["high", "low"],         ["mid"]],
  ["kapae", "live", "live",    null,    ["mid", "low"],          ["high"]],
  [null, "kapae", "live",      null,    ["low"],                 ["mid"]],
  ["kapae", "kapae", "live",   null,    ["low"],                 ["high", "mid"]],
])("high %s, mid %s, low %s: %s answers", async (high, mid, low, answers, live, hiding) => {
  const store = new CompositeStore();
  for (const [bag, holds] of [["low", low], ["mid", mid], ["high", high]] as const) {
    store.addLayer({ bagId: bag, store: new MemoryTiddlerStore(), writable: true });
    if (holds) await store.put({ tiddler: { title: "T", text: bag } }, { kind: "crdt-remote", edgeIsland: bag }, { bag });
    if (holds === "kapae") await store.tombstoneInBag(bag, "T", { kind: "crdt-remote", edgeIsland: bag });
  }
  expect((await store.resolveTopmost("T"))?.bagId ?? null).toBe(answers);
  expect((await store.getLive("T"))?.tiddler["text"] ?? null).toBe(answers);
  expect((await store.resolveAll("T")).map((held) => held.bagId)).toEqual(live);
  expect(await store.listBagsHolding("T")).toEqual(live);
  expect(await store.listKapaeBags("T")).toEqual(hiding);
  // lar:///engine.residency.resolves reads the ordered stack, including kāpae, inside the wiki.
  expect(store.residencyNow("T")?.filter((entry) => !entry.record.meta?.deleted).map((entry) => entry.bagId)).toEqual(live);
  expect(store.residencyNow("T")?.filter((entry) => entry.record.meta?.deleted).map((entry) => entry.bagId)).toEqual(hiding);
});

test("heads compare as a set", () => {
  expect(headsEqual(["a", "b"], ["b", "a"])).toBe(true);
  for (const other of [["a"], ["a", "c"], ["a", "b", "c"]]) expect(headsEqual(["a", "b"], other)).toBe(false);
});
