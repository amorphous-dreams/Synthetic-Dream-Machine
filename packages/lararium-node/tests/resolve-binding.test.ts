/**
 * resolve-binding.test.ts — the unkeyed floor's personal and draft bindings.
 *
 * A vessel that wears no seated face binds its own draft and personal documents by the recipe's fingerprint, in its daemon
 * document. A seated face asks nothing here: its layers stand at computed addresses (keyhive `slot-doc-resolver.test.ts`).
 *
 *   - mint-on-absent: create → record the mint → rest → record the binding, under the floor's title
 *   - the binding carries its audit fields and names no moment
 *   - reuse-on-present answers the stored url and mints nothing
 *   - personal and draft bind apart for one fingerprint
 *
 * Canon: lar:///ha.ka.ba/lararium/api/personal-slot
 */

import { describe, test, expect } from "vitest";
import type { Repo, DocHandle } from "@automerge/automerge-repo";
import { type LarDoc, emptyLarDoc, mutableLarRecord, tiddlerText } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { DAEMON_BAG_ID, PERSONAL_BINDINGS_PREFIX, DRAFT_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { resolveOrMintBinding } from "@lararium/keyhive";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const MINTED_BY  = "0xdeadbeef";
const FINGERPRINT = "abc123fingerprint";

/** A daemon-bag composite, plus the handle beneath it for direct reads and seeding. */
async function makeDaemonStore(repo: Repo): Promise<{ daemonStore: CompositeStore; daemonHandle: DocHandle<LarDoc> }> {
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const daemonStore = new CompositeStore();
  const layer = new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID);
  daemonStore.addLayer({ bagId: DAEMON_BAG_ID, store: layer, writable: true });
  layer.markSyncComplete();
  return { daemonStore, daemonHandle };
}

const commonArgs = (repo: Repo, daemonStore: CompositeStore) => ({
  fingerprint: FINGERPRINT, repo, daemonStore, mintedByHex: MINTED_BY,
  recipeTrace: { wikiDocId: "automerge:wiki", libraryBagDocIds: [] as readonly string[] },
} as const);

describe("resolveOrMintBinding — the floor's own documents", () => {
  test("mint-on-absent: the vessel creates its document and records the binding under the floor's title", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const result = await resolveOrMintBinding({ ...commonArgs(repo, daemonStore), kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX });
    expect(result.minted).toBe(true);
    expect(result.url).toMatch(/^automerge:/);
    const rec = plainRecordOrNull(daemonHandle.doc()?.tiddlers?.[slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT)]);
    expect(tiddlerText(rec)).toBe(result.url);
    expect(rec?.tiddler.kind).toBe("personal-binding");
    expect(rec?.tiddler.fingerprint).toBe(FINGERPRINT);
    expect(rec?.tiddler["minted-by"]).toBe(MINTED_BY);
    expect(rec?.tiddler["face-reach"]).toBe("vessel-only");
    expect(typeof rec?.tiddler["recipe-trace"]).toBe("string");
  });

  test("★ a binding and its mint tiddler name no moment: every field reads the same from any clock ★", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const result = await resolveOrMintBinding({ ...commonArgs(repo, daemonStore), kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX });
    const tiddlers = Object.entries(daemonHandle.doc()?.tiddlers ?? {}).map(([title, stored]) => ({ title, record: plainRecordOrNull(stored)! }));
    const binding = tiddlers.find((r) => r.title === slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT))!;
    const mint = tiddlers.find((r) => r.title.includes("-minted/"))!;
    // The fields a binding carries, whole: what it names, who minted it, whom it reaches. No field holds a time.
    expect(Object.keys(binding.record.tiddler).filter((k) => k !== "title").sort()).toEqual(
      ["face-reach", "fingerprint", "kind", "minted-by", "recipe-trace", "text"]);
    expect(Object.keys(mint.record.tiddler).filter((k) => k !== "title").sort()).toEqual(
      ["binding-kind", "fingerprint", "kind", "minted-by", "text"]);
    const moment = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
    for (const { record } of [binding, mint]) {
      for (const value of Object.values(record.tiddler)) expect(moment.test(String(value))).toBe(false);
    }
    // CONTROL: the audit a binding keeps stands whole, and the pattern reads a moment where one stands.
    expect(binding.record.tiddler["minted-by"]).toBe(MINTED_BY);
    expect(tiddlerText(binding.record)).toBe(result.url);
    expect(moment.test(new Date(0).toISOString())).toBe(true);
  });

  test("reuse-on-present: answers the stored url and mints nothing; a reboot finds the same document", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const key = slotBindingKey(DRAFT_BINDINGS_PREFIX, FINGERPRINT);
    await daemonHandle.change((doc) => { doc.tiddlers[key] = mutableLarRecord(key, { text: "automerge:already-bound" }, "test-seed"); });
    const before = Object.keys(daemonHandle.doc()?.tiddlers ?? {}).length;
    const args = { ...commonArgs(repo, daemonStore), kind: "draft-binding" as const, prefix: DRAFT_BINDINGS_PREFIX };
    expect(await resolveOrMintBinding(args)).toMatchObject({ url: "automerge:already-bound", minted: false });
    expect(Object.keys(daemonHandle.doc()?.tiddlers ?? {}).length, "no mint tiddler lands").toBe(before);
    const personal = { ...commonArgs(repo, daemonStore), kind: "personal-binding" as const, prefix: PERSONAL_BINDINGS_PREFIX };
    const first = await resolveOrMintBinding(personal), second = await resolveOrMintBinding(personal);
    expect(second).toMatchObject({ url: first.url, minted: false });
  });

  test("personal and draft bind under parallel prefixes for the same fingerprint", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const personal = await resolveOrMintBinding({ ...commonArgs(repo, daemonStore), kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX });
    const draft = await resolveOrMintBinding({ ...commonArgs(repo, daemonStore), kind: "draft-binding", prefix: DRAFT_BINDINGS_PREFIX });
    expect(personal.url).not.toBe(draft.url);
    const doc = daemonHandle.doc();
    expect(tiddlerText(doc?.tiddlers?.[slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT)])).toBe(personal.url);
    expect(tiddlerText(doc?.tiddlers?.[slotBindingKey(DRAFT_BINDINGS_PREFIX, FINGERPRINT)])).toBe(draft.url);
  });
});
