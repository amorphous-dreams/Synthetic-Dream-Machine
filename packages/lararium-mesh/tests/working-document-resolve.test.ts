/**
 * working-document-resolve — a wiki's working slot mounts the NAMED document or refuses by name.
 *
 * Driven over real Repos. A document the library answers unavailable refuses with WorkingDocumentUnavailableRefusal,
 * and no other document stands in its place. No clock decides: unknown means wait.
 */
import { describe, expect, test } from "vitest";
import { Repo, parseAutomergeUrl } from "@automerge/automerge-repo";
import { CompositeStore } from "../src/composite-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { mountWikiSlot } from "../src/open-vessel-core.js";
import { DocumentUnavailableRefusal, findOrThrow, WorkingDocumentUnavailableRefusal } from "../src/find-or-throw.js";
import { wikiBagUri, wikiSlotUri } from "../src/wiki-recipe.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const catalogIds = new WeakMap<Repo, string>();

async function keelOver(repo: Repo) {
  const catalogHandle = await repo.create<LarDoc>(emptyLarDoc());
  catalogIds.set(repo, parseAutomergeUrl(catalogHandle.url).documentId as string);
  return {
    repo,
    catalogHandle,
    waitHandle: async <T>(url: string) => repo.find(url as never) as unknown as Promise<T>,
    tempStore: () => new MemoryTiddlerStore(),
  } as never;
}

describe("a working slot resolves its named document", () => {
  test("a document no peer holds refuses by name and creates no document", async () => {
    const origin = openRepo({ backend: new MemoryBackend() });
    const missing = (await origin.create<LarDoc>(emptyLarDoc())).url;
    const lone = openRepo({ backend: new MemoryBackend() });
    const wiki = await lone.create<LarDoc>(emptyLarDoc());
    const draft = await lone.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    const handlesBefore = new Set(Object.keys(lone.handles));
    await expect(mountWikiSlot(
      await keelOver(lone), composite,
      { wikiSlug: "gone", wikiKey: wiki.url, wikiBagId: wikiBagUri("gone"), draftBagId: wikiSlotUri("gone", "draft") },
      async () => draft.url, async () => missing, wiki,
    )).rejects.toBeInstanceOf(WorkingDocumentUnavailableRefusal);
    expect(composite.hasBag(wikiSlotUri("gone", "working"))).toBe(false);
    const created = Object.keys(lone.handles).filter((id) => !handlesBefore.has(id));
    // The only handle beyond the booted ones is the one the resolve asked for; no blank document stands.
    expect(created.filter((id) => id !== parseAutomergeUrl(missing).documentId && id !== catalogIds.get(lone))).toEqual([]);
    await lone.shutdown(); await origin.shutdown();
  });

  test("the library's unavailable answer refuses the working slot by name", async () => {
    const answered = {
      findWithProgress: () => ({ peek: () => ({ state: "unavailable", sources: { storage: "unavailable", sync: "unavailable" } }), subscribe: () => () => {} }),
      find: () => Promise.reject(new Error("Document gone is unavailable")),
    } as unknown as Repo;
    const refusal = await findOrThrow(answered, "automerge:gone", "a working slot", { refusal: WorkingDocumentUnavailableRefusal }).catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(WorkingDocumentUnavailableRefusal);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    expect((refusal as Error).message).toContain("[document-unavailable] a working slot unavailable: doc automerge:gone was reported unavailable by every source this repo asked (storage: unavailable, sync: unavailable)");
  });
});
