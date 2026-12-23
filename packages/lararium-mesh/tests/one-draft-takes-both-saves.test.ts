/** Two saves begun from one draft's birth merge inside that draft, under its one title: no second draft stands beside it. */
import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc } from "../src/base-doc.js";

const { Repo } = createRequire(import.meta.url)("@automerge/automerge-repo");
const TITLE = "Draft of 'Page' by disk", by = { kind: "lares-verb", requestId: "r" } as never;
const draft = (text: string, more = {}): never => ({ tiddler: { title: TITLE, "draft.of": "Page", "draft.title": "Page", text, ...more }, meta: {} }) as never;

test.each([
  ["two added lines", "Milk\nEggs\n", "Milk\nEggs\nBread\n", "Tea\nMilk\nEggs\n", "Tea\nMilk\nEggs\nBread\n"],
  ["one line, two words of it", "call Ann\n", "call Ann today\n", "call Dan\n", "call Dan today\n"],
])("%s", async (_name, birth, first, second, both) => {
  const store = new AutomergeDocStore(new Repo({ network: [] }).create(emptyLarDoc()), "bag");
  const raised: unknown[] = [];
  store.onParallelDrafts((change) => { raised.push(...change.drafts); });
  await store.put(draft(birth), by);
  const base = store.headsNow()!;
  await store.put(draft(first, { note: "gate 4417" }), by, { base } as never);
  await store.put(draft(second), by, { base } as never);
  expect((await store.get(TITLE))!.tiddler).toMatchObject({ text: both, note: "gate 4417" });
  expect(raised).toEqual([]);
});
