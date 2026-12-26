/**
 * THE DOCUMENT CENSUS READS EVERY NAME (`lares vessel census docs=true`).
 *
 * A document the vessel's hive rests reads back in its class: a pointer names it `current`, and one no live name reaches
 * reads `orphan`. The census removes nothing.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DocCensusEntry } from "@lararium/mesh/doc-census";
import { readDocCensus } from "../src/doc-census-door.js";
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
    const ids = await ownedStore(storageDir, PLACE, async (repo) => {
      const named = await repo.create({ tiddlers: {} }), loose = await repo.create({ tiddlers: {} });
      await repo.flush();
      return { named: named.documentId as string, loose: loose.documentId as string };
    });
    const before = files(storageDir);
    expect(before.length, "CONTROL: the hive rested its files").toBeGreaterThan(0);
    const reading = await readDocCensus({
      storageDir,
      repo: { handles: {} },
      roles: () => new Map(),
      pointers: () => [{ id: ids.named, kind: "pointer", by: "a pointer" }],
    });
    const of = (id: string): DocCensusEntry | undefined => reading.entries.find((r) => r.id === id);
    expect(of(ids.named)?.class).toBe("current");
    expect(of(ids.loose)?.class).toBe("orphan");
    expect(files(storageDir)).toEqual(before);
  });
});
