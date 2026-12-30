/**
 * TWO DEVICES WRITE, DELETE, MEET AND RESTART IN ANY ORDER, over one page, each on its own line. Every word a hand wrote reads live at the end, or somebody let it go
 * with the words before them, or it stands raised as a draft. A device that restarts reads its bytes afresh and asks what its history lost.
 */
import { expect, test } from "vitest";
import { save } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { openRepo, type DocHandle, type Repo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

const X = "lar:///t/walk/x", origin: ChangeOrigin = { kind: "tw-local", instanceId: "walk" };
/** A walk repeats from its seed. */
const dice = (seed: number) => (sides: number): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 2 ** 32 * sides); };

async function walk(seed: number, letsGo: "remove" | "tombstone"): Promise<{ lost: string[]; path: string[] }> {
  const roll = dice(seed), repos: Repo[] = [], path: string[] = [], raised = new Set<string>(), covered = new Set<string>(), wrote: string[] = [];
  const stand = async (bytes: Uint8Array | null) => {
    const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo);
    const handle: DocHandle<LarDoc> = bytes ? await repo.import<LarDoc>(bytes) : await repo.create<LarDoc>(emptyLarDoc()), store = new AutomergeDocStore(handle, "bag");
    store.onParallelDrafts(({ drafts }) => { for (const { tiddler } of drafts) raised.add(String(tiddler["text"])); });
    store.onRestsBeneath(({ title }) => { const { record } = store.readNow(title); if (record) raised.add(String(record.tiddler["text"])); });
    if (bytes) store.surfaceLost();
    return { handle, store };
  };
  const first = await stand(null); await first.store.put({ tiddler: { title: X, text: "w0\n\nmid\n\n-" } }, origin);
  const at = [first, await stand(save(first.handle.doc()!))];
  const live = async (n: number): Promise<string | null> => { const held = await at[n]!.store.get(X); return held && !held.meta?.deleted ? String(held.tiddler["text"]) : null; };
  const restart = async (n: number): Promise<void> => { const bytes = save(at[n]!.handle.doc()!); at[n]!.store.dispose(); at[n] = await stand(bytes); };
  /** `n` takes what the other holds: while it stands, or while no store stands over its document. */
  const hears = async (n: number, asleep: boolean): Promise<void> => {
    if (asleep) at[n]!.store.dispose();
    at[n]!.handle.merge(await openRepo({ backend: new MemoryBackend() }).import<LarDoc>(save(at[1 - n]!.handle.doc()!)));
    if (asleep) await restart(n);
  };
  for (let step = 1; step <= 10; step++) {
    const n = roll(2), act = roll(7), held = await live(n);
    if (act <= 2) { const word = `w${step}`, lines = (held ?? "-\n\nmid\n\n-").split("\n"); lines[n * 4] = word;
      if (held !== null) covered.add(held.split("\n")[n * 4]!); wrote.push(word); path.push(`${n}: writes ${word}`); await at[n]!.store.put({ tiddler: { title: X, text: lines.join("\n") } }, origin); }
    else if (act === 3) { if (held === null) continue; for (const line of held.split("\n")) covered.add(line); path.push(`${n}: lets ${held.replaceAll("\n", " ")} go`); await at[n]!.store[letsGo](X, origin); }
    else if (act === 4) { path.push(`${n}: restarts`); await restart(n); }
    else { const asleep = roll(2) === 1; path.push(`${n}: hears${asleep ? " asleep" : ""}`); await hears(n, asleep); }
  }
  for (const n of [0, 1, 0]) await hears(n, roll(2) === 1);
  for (const n of [0, 1]) await restart(n);
  await Promise.resolve();
  const shown = [await live(0), await live(1)];
  for (const repo of repos) await repo.shutdown();
  const kept = [...raised, ...shown].flatMap((text) => text?.split("\n") ?? []);
  return { lost: wrote.filter((word) => !covered.has(word) && !kept.includes(word)), path };
}

test("no word leaves unsaid over 100 walks", async () => {
  const failed: unknown[] = [];
  for (let seed = 1; seed <= 100 && failed.length < 3; seed++) { const { lost, path } = await walk(seed * 7919, "remove"); if (lost.length > 0) failed.push({ seed, lost, path }); }
  expect(failed).toEqual([]);
}, 300_000);

for (const [kase, bothDrop] of [["edits it", false], ["drops it too and then writes it again", true]] as const) for (const asleep of bothDrop ? [false] : [false, true]) test(`one hand drops a page while the other ${kase}: somebody hears of the words beneath the mark${asleep ? ", where the devices restart before they meet" : ""}`, async () => {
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
