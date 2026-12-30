/**
 * WORDS A DELETE NEVER SAW, STILL UNSAID (red): the deleting hand edited the same line itself, or both hands dropped the page and one wrote it again.
 */
import { expect, test } from "vitest";
import { save } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { openRepo, type DocHandle, type Repo } from "../src/automerge-repo.js";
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
