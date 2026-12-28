/** Each file lands as its page: an empty one refuses no neighbour, and a JSON file with a `.meta` beside it stands as one page, as TiddlyWiki reads it. */
import { expect, test } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { carrierHash } from "@lararium/mesh/crypto";
import { registerActionReactors } from "../src/action-handler.js";
import { VerbTable, type VerbContext } from "../src/verb-dispatcher.js";
import { tw5 } from "./test-tw5.js";

const WORKING = "lar:///ha.ka.ba/wikis/probe/working";
const file = (title: string, ext: string, text: string, meta?: string) => ({ uri: title, file: `${title}${ext}`, ext, text, size: text.length, diskHash: carrierHash(text), syncedHash: null, ...(meta ? { meta } : {}) });

test.each(["INGEST", "LOAD"])("RED: %s lands an empty page, a full page and a JSON page beside each other", async (verb) => {
  const composite = new CompositeStore();
  composite.addLayer({ bagId: WORKING, store: new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), WORKING), writable: true, defaultWritable: true });
  const table = new VerbTable();
  registerActionReactors(table, { tw5, composite });
  const pages = [file("Quiet Room", ".json", "", "title: Quiet Room\ntype: application/json\nsays: a refused shell\n"), file("Listed Room", ".json", `{"n":1,"title":"Not A Page"}`, "title: Listed Room\ntype: application/json\n"), file("Loud Room", ".tid", "title: Loud Room\n\nwords\n")];
  const args = { "source-uri": "file:///scratch/probe", "to-bag": WORKING, "change-id": "c", carriers: verb === "LOAD" ? pages.map(({ uri, ext, text, meta }) => ({ title: uri, ext, text, ...(meta ? { meta } : {}) })) : pages };
  const ctx = { daemon: composite, cap: async () => ({ ok: true }), asker: "cli", invocation: { requestId: "r", title: "lar:///lararium.local.vm/verbs/r", action: verb, args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-12-27T00:00:00Z" } } as unknown as VerbContext;
  await table.get(verb as "INGEST")!(args, ctx);
  expect((await composite.get("Loud Room"))?.tiddler["text"]).toBe("words\n");
  expect((await composite.get("Quiet Room"))?.tiddler).toMatchObject({ text: "", says: "a refused shell", type: "application/json" });
  expect((await composite.get("Listed Room"))?.tiddler).toMatchObject({ text: `{"n":1,"title":"Not A Page"}`, type: "application/json" });
  expect(await composite.get("Not A Page")).toBeNull();
});
