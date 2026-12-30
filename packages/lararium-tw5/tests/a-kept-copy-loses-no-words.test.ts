/** A KEPT COPY HOLDS WORDS TOO: one device types on in it while another closes it, and either restarts before they meet. The typed words wait in a draft. */
import { afterEach, expect, test } from "vitest";
import { createRequire } from "node:module";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { remote, shore, stopShores, type Shore } from "./wiki-shore-rig.js";

const X = "lar:///t/kept/x";
const drafts = (s: Shore): string[] => s.wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${X}]]`);
const met = (one: Uint8Array, other: Uint8Array): Uint8Array => A.save(A.merge(A.load<LarDoc>(one), A.load<LarDoc>(other)));
const A = createRequire(new URL("../../lararium-mesh/package.json", import.meta.url))("@automerge/automerge") as { load<T>(bytes: Uint8Array): T; merge<T>(one: T, other: T): T; save(doc: unknown): Uint8Array };
afterEach(stopShores);

/** One device deletes the page while another edits it: the edit waits in a kept copy, and both devices hold it. */
async function keptOnBoth(laptopTypes = false) {
  const s = await shore({ working: [{ title: X, text: "old" }] });
  await s.peer("working", async (store) => { await store.put({ tiddler: { title: X, text: "newer" } }, remote); }, async () => { s.wiki.deleteTiddler(X); await s.rest(); });
  await s.rest();
  expect(s.kept(X), "CONTROL: the edit came back").toEqual(["newer"]);
  const [copy] = drafts(s), both = s.export("working");
  await s.stop();
  const laptop = await shore({}, { docs: { working: both } });
  if (laptopTypes) laptop.type(copy!, "newer, and the oil"); else laptop.wiki.deleteTiddler(copy!);
  await laptop.rest();
  expect(laptop.kept(X)).toEqual(laptopTypes ? ["newer, and the oil"] : []);
  const closed = laptop.export("working");
  await laptop.stop();
  const phone = await shore({}, { docs: { working: both } });
  phone.type(copy!, "newer, and the salt"); await phone.rest();
  expect(phone.held("working", copy!), "the phone rests what its person typed").toBe("newer, and the salt");
  const typed = phone.export("working");
  await phone.stop();
  return { closed, typed };
}

test("CONTROL: a device that stands as the other's words arrive keeps them in a draft", async () => {
  const { closed, typed } = await keptOnBoth();
  const s = await shore({}, { docs: { working: closed } });
  const repo = await shoreMerges(s, typed);
  await s.rest();
  expect(s.kept(X)).toContain("newer, and the salt");
  await repo();
});

test("a device that restarts before it reads the other's words keeps them in a draft", async () => {
  const { closed, typed } = await keptOnBoth();
  const s = await shore({}, { docs: { working: met(closed, typed) } });
  s.working.surfaceLost();   // what a wiki that opens asks of each layer it writes (`island-recipe`)
  await s.rest();
  expect(s.kept(X)).toContain("newer, and the salt");
});

test("both devices type on in one kept copy, and a device that restarts before they meet keeps both", async () => {
  const { closed, typed } = await keptOnBoth(true);
  const s = await shore({}, { docs: { working: met(closed, typed) } });
  s.working.surfaceLost(); await s.rest();
  expect(s.kept(X)).toEqual(["newer, and the oil", "newer, and the salt"]);
});

test("CONTROL: a kept copy nobody typed in stays closed, however often a wiki opens over it", async () => {
  const { closed } = await keptOnBoth();
  for (let bytes = closed, opening = 0; opening < 2; opening++) {
    const s = await shore({}, { docs: { working: bytes } });
    s.working.surfaceLost(); await s.rest();
    expect(s.kept(X)).toEqual([]);
    bytes = s.export("working"); await s.stop();
  }
});

/** The other device's document arrives at a standing wiki, as its link brings it. */
async function shoreMerges(s: Shore, theirs: Uint8Array): Promise<() => Promise<void>> {
  const { openRepo } = await import("@lararium/mesh/automerge-repo"), { MemoryBackend } = await import("@lararium/mesh/document-backend");
  const repo = openRepo({ backend: new MemoryBackend() });
  s.workingHandle.merge(await repo.import<LarDoc>(theirs));
  return () => repo.shutdown();
}
