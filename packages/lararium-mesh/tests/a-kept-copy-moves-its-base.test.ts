/** A copy's base moves by itself: a write that names the same words and another base writes the base, and one that names none keeps it. */
import { expect, test } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc } from "../src/base-doc.js";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";

test("the base moves alone, and a write that changes nothing leaves the document as it stood", async () => {
  const store = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), "lar:///ha.ka.ba/wikis/t/working");
  const put = (text: string, meta?: { overrideBase: string }) => store.writeFamily([{ tiddler: { title: "Law", text }, ...(meta ? { meta } : {}) }], [], { kind: "tw-local", instanceId: "t" });
  const base = async () => (await store.get("Law"))?.meta?.overrideBase;
  await put("mine", { overrideBase: "sha256:a" });
  await put("mine", { overrideBase: "sha256:b" });
  expect([await base(), (await store.get("Law"))?.tiddler["text"]]).toEqual(["sha256:b", "mine"]);
  const heads = store.headsNow();
  await put("mine", { overrideBase: "sha256:b" }); await put("mine");
  expect([store.headsNow(), await base()]).toEqual([heads, "sha256:b"]);
});
