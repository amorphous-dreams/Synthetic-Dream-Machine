/** An unfinished edit's file lands in the layer its folder names, as the draft TiddlyWiki wrote, and the page beneath keeps its words. */
import { expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { carrierHash } from "@lararium/mesh/crypto";
import { registerActionReactors } from "../src/action-handler.js";
import { VerbTable, type VerbContext } from "../src/verb-dispatcher.js";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { tw5 } from "./test-tw5.js";
import { openRepo } from "@lararium/mesh/automerge-repo";

const slot = (kind: string): string => `lar:///ha.ka.ba/wikis/kitchen/${kind}`;
const DRAFT = "Draft of 'Soup' by heron";

test("RED: a poured draft opens as a draft of its page, and a second pour of the same file changes nothing", async () => {
  const composite = new CompositeStore();
  const stores = Object.fromEntries(await Promise.all(["working", "personal"].map(async (kind) =>
    [kind, new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), slot(kind))] as const)));
  for (const kind of ["personal", "working"]) composite.addLayer({ bagId: slot(kind), store: stores[kind]!, writable: true, defaultWritable: kind === "working" });
  const table = new VerbTable();
  registerActionReactors(table, { tw5, composite });
  const pour = (kind: string, title: string, text: string) => {
    const args = { "source-uri": `file:///scratch/${kind}`, "to-bag": slot(kind), "change-id": "c", carriers: [{ uri: title, file: `${title}.tid`, ext: ".tid", text, size: text.length, diskHash: carrierHash(text), syncedHash: null }] };
    return table.get("INGEST")!(args, { daemon: composite, cap: async () => ({ ok: true }), asker: "cli", invocation: { requestId: "r", title: "lar:///lararium.local.vm/verbs/r", action: "INGEST", args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "" } } as unknown as VerbContext);
  };
  await pour("working", "Soup", "title: Soup\n\nsalt, one spoon\n");
  const half = `title: ${DRAFT}\ndraft.of: Soup\ndraft.title: Soup\n\nsalt, half\n`;
  await pour("personal", DRAFT, half);
  expect((await stores["personal"]!.listVisible()).filter((t) => !t.includes("/ledger/"))).toEqual([DRAFT]);
  expect((await composite.get(DRAFT))?.tiddler).toMatchObject({ "draft.of": "Soup", "draft.title": "Soup", text: "salt, half\n" });
  expect((await composite.get("Soup"))?.tiddler["text"]).toBe("salt, one spoon\n");
  expect((await stores["working"]!.listVisible()).filter((t) => t.startsWith("Draft"))).toEqual([]);
  const heads = JSON.stringify(await stores["personal"]!.get(DRAFT));
  await pour("personal", DRAFT, half);
  expect(JSON.stringify(await stores["personal"]!.get(DRAFT))).toBe(heads);
});
