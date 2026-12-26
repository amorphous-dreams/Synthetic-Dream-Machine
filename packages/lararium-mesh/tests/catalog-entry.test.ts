/** One hand names a document in a catalog: what a writer leaves unsaid stands, while the entry names the same document. */
import { describe, expect, test } from "vitest";
import { nameInCatalog } from "../src/catalog-entry.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { plainRecord } from "../src/stored-value.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const BAG = "lar:///ha.ka.ba/bags/garden";
const stand = async () => await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
const read = (h: Awaited<ReturnType<typeof stand>>) => plainRecord(h.doc()!.tiddlers[BAG]!).tiddler;

describe("nameInCatalog", () => {
  test("an entry first named carries its document and its fields", async () => {
    const h = await stand();
    expect(await nameInCatalog(h, BAG, "automerge:a", { kind: "registry", "cap-tier": null }, "test")).toBe(true);
    expect(read(h)).toEqual({ title: BAG, text: "automerge:a", kind: "registry" });
  });

  test("a second writer sets its own field and leaves the first writer's standing", async () => {
    const h = await stand();
    await nameInCatalog(h, BAG, "automerge:a", { kind: "registry", "face-reach": "vessel-only" }, "test");
    expect(await nameInCatalog(h, BAG, "automerge:a", { "cap-tier": "public" }, "test")).toBe(true);
    expect(read(h)).toMatchObject({ "face-reach": "vessel-only", "cap-tier": "public" });
    await nameInCatalog(h, BAG, "automerge:a", { "cap-tier": null }, "test");
    expect(read(h)).toEqual({ title: BAG, text: "automerge:a", kind: "registry", "face-reach": "vessel-only" });
  });

  test("an entry already true takes no write", async () => {
    const h = await stand();
    await nameInCatalog(h, BAG, "automerge:a", { kind: "registry" }, "test");
    const heads = h.heads();
    expect(await nameInCatalog(h, BAG, "automerge:a", { kind: "registry", "cap-tier": null }, "test")).toBe(false);
    expect(h.heads()).toEqual(heads);
  });

  test("an entry that turns to another document drops what spoke of the old one", async () => {
    const h = await stand();
    await nameInCatalog(h, BAG, "automerge:a", { kind: "registry", "face-reach": "vessel-only", "minted-by": "hex" }, "test");
    await nameInCatalog(h, BAG, "automerge:b", { kind: "registry" }, "test");
    expect(read(h)).toEqual({ title: BAG, text: "automerge:b", kind: "registry" });
  });
});
