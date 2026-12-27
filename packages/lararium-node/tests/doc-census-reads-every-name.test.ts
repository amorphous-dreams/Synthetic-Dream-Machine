/**
 * THE DOCUMENT CENSUS READS EVERY NAME (`lares vessel census docs=true`).
 *
 * A document the vessel's hive rests reads back in its class: a pointer names it `current`, a document that one names reads
 * `current` too, one no live name reaches reads `orphan`, and one no standing home opens reads `sealed-unread`. A public board
 * rests in the clear. The census removes nothing.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DocCensusEntry } from "@lararium/mesh/doc-census";
import type { DocumentId } from "@automerge/automerge-repo";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { PLACE_HOME, readDocCensus } from "../src/doc-census-door.js";
import { ownedStore } from "../src/owned-store.js";

const PLACE = { key: "ab".repeat(32), seed: async () => new Uint8Array(32).fill(7), fault: (where: string, error: unknown) => { throw new Error(`${where}: ${String(error)}`); } };

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** Walk every file under `dir`, for the removes-nothing control. */
function files(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p)); else out.push(p);
  }
  return out.sort();
}

describe("the document census reads every name", () => {
  test("each document a hive rests reads back in its class", async () => {
    const storageDir = mkdtempSync(join(tmpdir(), "doc-census-"));
    dirs.push(storageDir);
    await ownedStore(storageDir, PLACE, async (repo) => {
      const reached = await repo.create({ tiddlers: {} }), loose = await repo.create({ tiddlers: {} });
      const named = await repo.create({ tiddlers: { "a/pointer": { tiddler: { title: "a/pointer", text: reached.url } } } });
      const board = await materializeSharedLarDoc(repo, deterministicDocUrl("a public board"), "a public board");
      await repo.flush();
      const before = files(storageDir), pointers = () => [{ id: named.documentId as string, kind: "pointer" as const, by: "a pointer" }];
      const census = (open?: (id: string) => Promise<unknown>) => readDocCensus({ storageDir, placeKey: PLACE.key, repo: { handles: {} }, roles: () => new Map(), pointers, ...(open ? { open } : {}) });
      const open = async (id: string): Promise<unknown> => (await repo.find(id as DocumentId)).doc();
      const reading = await census(open), of = (id: string, from = reading): DocCensusEntry | undefined => from.entries.find((r) => r.id === id);
      expect(reading.stores).toEqual([{ name: PLACE_HOME, documents: 4, bytes: expect.any(Number) }]);
      expect(of(named.documentId)).toMatchObject({ class: "current", read: "opened", clearPieces: 0 });
      expect(of(reached.documentId), "a private id fills about 50 letters, and its name still reads").toMatchObject({ class: "current", names: [{ kind: "doc", by: "a/pointer", from: named.documentId }] });
      expect(of(loose.documentId)?.class).toBe("orphan");
      expect(of(board.documentId)).toMatchObject({ read: "clear", sealedPieces: 0 });
      const shut = await census();
      expect(of(loose.documentId, shut)?.class, "a document nobody opened never reads as an orphan").toBe("sealed-unread");
      expect(files(storageDir)).toEqual(before);
    });
  });
});
