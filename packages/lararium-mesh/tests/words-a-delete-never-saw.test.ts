/**
 * WORDS A DELETE NEVER SAW, where the document shows another side: the deleting hand edited the same line itself, or both hands dropped the page and one wrote it again.
 */
import { expect, test } from "vitest";
import { save } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

const X = "lar:///t/walk/x", origin: ChangeOrigin = { kind: "tw-local", instanceId: "walk" };

for (const asleep of [false, true]) for (const hand of ["one edit", "three edits"]) test(`a hand that edits a page (${hand}) and then deletes it leaves the other device's edit of that line in a draft${asleep ? ", though both restart before they meet" : ""}`, async () => {
  // One edit each ties, and the devices' random names settle whose words win: twelve meetings see both.
  const raised: string[] = [], tries = hand === "one edit" ? 12 : 1;
  for (let meeting = 0; meeting < tries; meeting++) {
  const open = async (bytes: Uint8Array | null) => { const repo = openRepo({ backend: new MemoryBackend() }); return bytes ? await repo.import<LarDoc>(bytes) : await repo.create<LarDoc>(emptyLarDoc()); };
  const seed = await open(null); await new AutomergeDocStore(seed, "bag").put({ tiddler: { title: X, text: "the tide turns at six" } }, origin);
  const laptop = await open(save(seed.doc()!)), phone = await open(save(seed.doc()!)), mine = new AutomergeDocStore(laptop, "bag"), theirs = new AutomergeDocStore(phone, "bag");
  for (const word of hand === "one edit" ? ["seven"] : ["seven", "eight", "nine"]) await mine.put({ tiddler: { title: X, text: `the tide turns at ${word}` } }, origin);
  await mine.remove(X, origin);
  await theirs.put({ tiddler: { title: X, text: "the tide turns at dawn" } }, origin);
  const hear = (store: AutomergeDocStore): void => { store.onParallelDrafts(({ drafts }) => { raised.push(...drafts.map(({ tiddler }) => String(tiddler["text"]))); }); };
  if (asleep) { mine.dispose(); laptop.merge(phone); const store = new AutomergeDocStore(await open(save(laptop.doc()!)), "bag"); hear(store); store.surfaceLost(); expect(await store.get(X)).toBeNull(); }
  else { hear(mine); laptop.merge(phone); expect(await mine.get(X)).toBeNull(); }
  }
  expect(raised.filter((words) => words === "the tide turns at dawn")).toHaveLength(tries);
});

for (const [kase, bothDrop] of [["drops it too and then writes it again", true]] as const) for (const asleep of [true]) test(`one hand drops a page while the other ${kase}: somebody hears of the words beneath the mark${asleep ? ", where the devices restart before they meet" : ""}`, async () => {
  const open = async (bytes: Uint8Array | null) => { const repo = openRepo({ backend: new MemoryBackend() }); return bytes ? await repo.import<LarDoc>(bytes) : await repo.create<LarDoc>(emptyLarDoc()); };
  const seed = await open(null); await new AutomergeDocStore(seed, "bag").put({ tiddler: { title: X, text: "the tide turns at six" } }, origin);
  const laptop = await open(save(seed.doc()!)), phone = await open(save(seed.doc()!)), mine = new AutomergeDocStore(laptop, "bag"), theirs = new AutomergeDocStore(phone, "bag");
  await mine.tombstone(X, origin);
  if (bothDrop) await theirs.tombstone(X, origin);
  await theirs.put({ tiddler: { title: X, text: "the tide turns at dawn" } }, origin);
  expect((await theirs.get(X))?.meta?.deleted).not.toBe(true);
  const told: string[] = [], hear = (store: AutomergeDocStore): void => {
    store.onParallelDrafts(({ drafts }) => { told.push(...drafts.map(({ tiddler }) => String(tiddler["text"]))); });
    store.onRestsBeneath(({ title }) => { told.push(String(store.readNow(title).record?.tiddler["text"])); });
  };
  let met = laptop, store = mine;
  if (asleep) { mine.dispose(); laptop.merge(phone); met = await open(save(laptop.doc()!)); store = new AutomergeDocStore(met, "bag"); hear(store); store.surfaceLost(); }
  else { hear(mine); await new Promise((resolve) => setTimeout(resolve, 200)); laptop.merge(phone); }
  await new Promise((resolve) => setTimeout(resolve, 20));
  const live = await store.get(X);
  expect(live?.meta?.deleted === true ? told : [String(live?.tiddler["text"])]).toContain("the tide turns at dawn");
});

/** Each hand writes the seed's page in its own copy; the first then deletes it and hears the others. Every draft it raises, by its words. */
async function meets(page: string, edits: readonly (readonly string[])[]): Promise<string[]> {
  const open = async (bytes: Uint8Array | null) => { const repo = openRepo({ backend: new MemoryBackend() }); return bytes ? await repo.import<LarDoc>(bytes) : await repo.create<LarDoc>(emptyLarDoc()); };
  const seed = await open(null), raised: string[] = []; await new AutomergeDocStore(seed, "bag").put({ tiddler: { title: X, text: page } }, origin);
  const hands = await Promise.all(edits.map(async (texts, n) => {
    const handle = await open(save(seed.doc()!)), store = new AutomergeDocStore(handle, "bag");
    for (const text of texts) await store.put({ tiddler: { title: X, text, modified: `2026123006000000${n}` } }, origin);
    return { handle, store };
  }));
  await hands[0]!.store.remove(X, origin);
  hands[0]!.store.onParallelDrafts(({ drafts }) => { raised.push(...drafts.map(({ tiddler }) => String(tiddler["text"]))); });
  for (const { handle } of hands.slice(1)) hands[0]!.handle.merge(handle);
  expect(await hands[0]!.store.get(X)).toBeNull();
  return raised;
}

test("two devices edit the line a third one edited and deleted: each of the two comes back in a draft", async () => {
  expect(new Set(await meets("six", [["seven", "eight", "nine"], ["dawn"], ["dusk"]]))).toEqual(new Set(["dawn", "dusk"]));
});

test("a hand that wrote on after its clashing words leaves its last reading, and nobody's own deleted words come back", async () => {
  expect(await meets("six", [["seven", "eight", "nine"], ["dawn", "dawn, or near it"]])).toEqual(["dawn, or near it"]);
});

test("two hands on two lines clash in their stamps alone, and one draft holds the page", async () => {
  expect(await meets("a\n\nmid\n\nz", [["A\n\nmid\n\nz"], ["a\n\nmid\n\nZ"]])).toEqual(["A\n\nmid\n\nZ"]);
});
