import { describe, expect, test } from "vitest";
import * as bindingModule from "../src/resolve-binding.js";
import { DAEMON_BAG_ID, slotBindingKey } from "@lararium/mesh/lar-uris";
import { WordsWait } from "@lararium/mesh/document-backend";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { resolveOrMintBinding, unboundMints } from "../src/resolve-binding.js";

const prefix = "lar:///ha.ka.ba/bags/daemon/personal-bindings";
const fingerprint = "a".repeat(64);

function harness(options: { failFlush?: Error; initial?: Array<[string, string, string]> } = {}) {
  const calls: string[] = [];
  const records = new Map<string, LarTiddlerRecord>();
  for (const [title, url, kind] of options.initial ?? []) {
    records.set(title, mutableLarRecord(title, { text: url, kind, fingerprint: title.split("/").at(-1)! }, "binding-test"));
  }
  const store = {
    get: async (title: string) => records.get(title) ?? null,
    put: async (record: LarTiddlerRecord) => {
      const title = record.tiddler.title;
      calls.push(`put(${record.tiddler.kind === "binding-mint" ? "mint record" : "binding"})`);
      records.set(title, record);
    },
    entries: async () => [...records.entries()].map(([title, record]) => ({ title, record, bagId: DAEMON_BAG_ID, heads: null, changeId: null })),
  } as unknown as CompositeStore;
  const repo = {
    create: async () => {
      calls.push("create");
      return { url: "automerge:minted", documentId: "doc-1" };
    },
    flush: async (documents?: string[]) => {
      calls.push(`flush([${documents?.join(",")}])`);
      if (options.failFlush) throw options.failFlush;
    },
  };
  const args = { kind: "personal-binding" as const, prefix, fingerprint, repo, daemonStore: store,
    mintedByHex: "synthetic", recipeTrace: { wikiDocId: "wiki", libraryBagDocIds: [] } };
  return { args, calls, records, store };
}

describe("binding lands after its document", () => {
  test("V1 — records the mint and flushes its document before writing the binding", async () => {
    const h = harness();
    await resolveOrMintBinding(h.args);
    expect(h.calls).toEqual(["create", "put(mint record)", "flush([doc-1])", "put(binding)"]);
    expect(h.calls.indexOf("flush([doc-1])")).toBeLessThan(h.calls.indexOf("put(binding)"));
  });

  test("V2 — a failed flush leaves a listed mint and no binding; a successful flush binds", async () => {
    const failed = harness({ failFlush: new Error("document did not rest") });
    await expect(resolveOrMintBinding(failed.args)).rejects.toThrow("document did not rest");
    expect(failed.records.has(`${prefix}/${fingerprint}`)).toBe(false);
    expect(await unboundMints(failed.store)).toEqual([{ kind: "personal-binding", fingerprint, url: "automerge:minted" }]);

    const passed = harness();
    await resolveOrMintBinding(passed.args);
    expect(passed.records.has(slotBindingKey(prefix, fingerprint)), "the floor binds under its own title").toBe(true);
    expect(await unboundMints(passed.store)).toEqual([]);
  });

  test("V2b — a document whose words wait sealed for want of room binds, behind its own flush", async () => {
    const h = harness({ failFlush: new AggregateError([new WordsWait("ENOSPC")]) });
    await expect(resolveOrMintBinding(h.args)).resolves.toMatchObject({ url: "automerge:minted" });
    expect(h.calls).toEqual(["create", "put(mint record)", "flush([doc-1])", "put(binding)"]);
  });

  test("V3 — reuse on present creates and flushes nothing", async () => {
    const h = harness({ initial: [[`${prefix}/${fingerprint}`, "automerge:existing", "personal-binding"]] });
    await expect(resolveOrMintBinding(h.args)).resolves.toMatchObject({ url: "automerge:existing", minted: false });
    expect(h.calls).toEqual([]);
  });

  test("V4 — lists only the unbound mint and exposes no removal operation", async () => {
    const boundFingerprint = "b".repeat(64);
    const h = harness({ initial: [[`${prefix}/${boundFingerprint}`, "automerge:bound", "personal-binding"]] });
    const mintTitle = `${prefix}-minted/${boundFingerprint}/doc-bound`;
    const looseTitle = `${prefix}-minted/${fingerprint}/doc-loose`;
    h.records.set(mintTitle, mutableLarRecord(mintTitle, { text: "automerge:bound", kind: "binding-mint", "binding-kind": "personal-binding", fingerprint: boundFingerprint, "minted-by": "synthetic" }, "binding-mints"));
    h.records.set(looseTitle, mutableLarRecord(looseTitle, { text: "automerge:loose", kind: "binding-mint", "binding-kind": "personal-binding", fingerprint, "minted-by": "synthetic" }, "binding-mints"));
    expect(await unboundMints(h.store)).toEqual([{ kind: "personal-binding", fingerprint, url: "automerge:loose" }]);
    expect(Object.keys(bindingModule).some((name) => /delete|remove|prune|sweep/i.test(name))).toBe(false);
  });

  test("V-floor — the floor binds its document as the vessel's own, and an entry the Lift carried under a face names no floor document", async () => {
    const h = harness();
    await expect(resolveOrMintBinding(h.args)).resolves.toMatchObject({ url: "automerge:minted", minted: true });
    const record = h.records.get(`${prefix}/${fingerprint}`)!;
    expect(record.tiddler["face-reach"]).toBe("vessel-only");
    expect(record.tiddler["keyhive-doc-id"]).toBeUndefined();
    const carried = harness({ initial: [[`${prefix}/${fingerprint}`, "automerge:carried", "personal-binding"]] });
    carried.records.get(`${prefix}/${fingerprint}`)!.tiddler["face-reach"] = "face";
    await expect(resolveOrMintBinding(carried.args)).resolves.toMatchObject({ url: "automerge:minted", minted: true });
  });
});
