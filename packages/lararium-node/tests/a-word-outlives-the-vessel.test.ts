/**
 * a-word-outlives-the-vessel — A FOUNDED VESSEL BOOTS ON HIVES, KEEPS WHAT ITS FACE WROTE, AND SHOWS NONE OF IT ON DISK.
 *
 * One word lands in the worn face's daemon working layer. The vessel stops and stands again, and the word reads back from the same
 * computed address. No file of the house spells it.
 *
 *   CONTROL  the disk scan can see plain words: a file this test writes beside the store spells the same word, and the scan finds it.
 */
import { afterEach, expect, test } from "vitest";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { holdLarRoot } from "../../../tests/harness/with-lar-root.js";
import { direct } from "./direct-built.js";
import { TEST_CUSTODY, TEST_SLOT } from "./found-route.js";
import { runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../dist/src/index.js";
import type { NodeVesselResult } from "../dist/src/open-node-vessel.js";
import { computeRecipeFingerprint } from "@lararium/mesh/wiki-recipe";
import { houseFaceCard } from "./support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const PROBE = "the-heron-nests-by-the-third-pond";
const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

/** Every file under `dir` that spells the word, by its path there. */
const spelling = (dir: string): string[] => readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).filter((path) => readFileSync(path).includes(PROBE)).map((path) => path.slice(dir.length + 1));

/** The worn face's daemon working document, as the island resolves it. */
async function workingOf(vessel: NodeVesselResult) {
  await vessel.daemon.workerEa;
  const trace = { wikiDocId: vessel.daemon.daemonHandle.url, libraryBagDocIds: [] as readonly string[] };
  const { workingUrl } = await vessel.daemon.resolveBinding(await computeRecipeFingerprint(trace), trace, "daemon");
  return vessel.repo.find<{ probe?: string }>(workingUrl as never);
}

test("a word written in the worn face's wiki stands after a restart, and no file spells it", async () => {
  const root = mkdtempSync(join(tmpdir(), "word-outlives-"));
  const genesisDir = join(root, "genesis"), storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  let vessel: NodeVesselResult | null = null;
  const stop = async (): Promise<void> => { const v = vessel; vessel = null; await v?.teardown(); };
  const held = await holdLarRoot(root, async () => {
    await direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
    await foundSeedCharter({ name: "a word outlives", readBack: async () => {} });
    await direct(runFoundTheFace)({ storageDir, genesisDir });
  });
  leaving.push(async () => { await stop(); held.release(); rmSync(root, { recursive: true, force: true }); });
  const stand = async (): Promise<NodeVesselResult> => vessel = await openNodeVessel({ hostId: "word-outlives", wikiId: "word-outlives", storageDir, genesisDir });

  const written = await workingOf(await stand());
  await written.change((d) => { d.probe = PROBE; });
  await stop();

  expect(spelling(root)).toEqual([]);
  writeFileSync(join(storageDir, "control.txt"), PROBE);
  expect(spelling(root)).toEqual(["hearth/vessel/control.txt"]);

  const again = await workingOf(await stand());
  expect(again.url).toBe(written.url);
  expect(again.doc()?.probe).toBe(PROBE);
}, 100_000);
