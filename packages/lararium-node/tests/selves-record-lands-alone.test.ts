/**
 * selves-record-lands-alone — W1 (persona-selves-sealed#/witnesses): a written pet-name lands in the face's selves record
 * alone; the plane document and every byte the vessel rests carry no copy of it.
 *
 *   L1  the selves plane writes the name into the record, reads it back, and the plane gains no `persona/selves` entry and
 *       no byte of the name.
 *   L2  every file the hive rests spells no name. CONTROL: a planted clear file reads in the same measure.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { PERSONA_SELVES_PREFIX } from "@lararium/mesh/lar-uris";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { ownedStore } from "../src/owned-store.js";
import { RECORD, selvesOver, standPlane } from "./selves-record-fixture.js";

const NAME = "SEARCH-ME-the-heron-face";
const PLACE = { key: "cd".repeat(32), seed: async () => new Uint8Array(32).fill(9), fault: (where: string, error: unknown) => { throw new Error(`${where}: ${String(error)}`); } };

const filesUnder = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? filesUnder(p) : statSync(p).isFile() ? [p] : [];
});

describe("W1 — a pet-name lands in the selves record alone", () => {
  test("L1/L2 — the record holds the name; the plane and every resting byte carry no copy", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lar-selves-alone-"));
    try {
      await ownedStore(dir, PLACE, async (repo) => {
        const plane = await standPlane(repo);
        const selves = selvesOver(repo, plane.url, "sealed");
        expect(await selves.write(0, "petname", NAME)).toEqual({ written: true, plane: true });
        expect(await selves.read()).toEqual([{ handleIndex: 0, petname: NAME }]);
        const record = await repo.find<LarDoc>(RECORD.url as never);
        expect(JSON.stringify(record.doc()).includes(NAME), "the selves record holds the name").toBe(true);
        expect(Object.keys(plane.doc()!.tiddlers).some((t) => t.startsWith(`${PERSONA_SELVES_PREFIX}/`)), "the plane gains no selves entry").toBe(false);
        expect(JSON.stringify(plane.doc()).includes(NAME)).toBe(false);
        await repo.flush();
      });
      const spelling = () => filesUnder(dir).filter((f) => readFileSync(f).includes(NAME));
      expect(filesUnder(dir).length, "the hive rested its files").toBeGreaterThan(0);
      expect(spelling(), "a byte the vessel rests spells the name").toEqual([]);
      const planted = join(dir, "planted-clear");
      writeFileSync(planted, NAME);
      expect(spelling()).toEqual([planted]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
