/**
 * settle-waits-on-the-island — THE COMPOSER'S OWN ASKS WAIT ON THE DAEMON ISLAND ANSWERING VERBS.
 *
 * A sovereign vessel whose fleet board counts a raise it has not seen through settles on the first fold. The composer
 * places that `seat-duties` ask once the daemon island answers verbs (its `ea`), and the vessel's main thread mounts no
 * layer over the daemon wiki's working document: the island alone holds it.
 *
 *   R3a  the vessel that returns holds no host working layer, the island answers, and the owed settle reports by name
 *        (`[edge-seats] settled on a fold …` or `… stay owed: the key shore did not run (<reason>)`) with its outcome in
 *        the vessel's answer store and in no wiki layer.
 *   R3c  CONTROL: a board that owes no raise asks nothing once the island answers.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { holdLarRoot, withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
import { TEST_CUSTODY, TEST_SLOT } from "../found-route.js";
import { runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, runEdgeKapae, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const WORKING = wikiSlotUri("daemon", "working");
const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); vi.restoreAllMocks(); });

/** A founded, sovereign vessel, composed by `openNodeVessel` alone: no caller mount follows it. */
async function compose(owesRaise: boolean): Promise<{ root: string; vessel: NodeVesselResult }> {
  const root = mkdtempSync(join(tmpdir(), "settle-waits-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  let vessel: NodeVesselResult | null = null;
  let release = (): void => {};
  leaving.push(async () => { try { if (vessel) await vessel.teardown(); } finally { release(); } rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "mounts founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  if (owesRaise) await withLarRoot(root, () => direct(runEdgeKapae)({ device: "ab".repeat(32), raised: true }));
  // The root holds for the vessel's whole life: islands spawn after `openNodeVessel` returns and copy the env at their spawn.
  const held = await holdLarRoot(root, () => openNodeVessel({ hostId: "mounts", wikiId: "mounts", storageDir, genesisDir, wss: new EventEmitter() as never }));
  vessel = held.value;
  release = held.release;
  return { root, vessel };
}

/** Read terminal seat-duties tiddlers from the vessel's answer store. */
async function seatDutiesOutcomes(vessel: NodeVesselResult): Promise<string[]> {
  const answers = vessel.daemon.answers;
  const titles = (await answers.listVisible()).filter((title) => title.startsWith(OUTCOME_URI_PREFIX));
  const tiddlers = await Promise.all(titles.map(async (title) => ({ title, tiddler: await answers.get(title) })));
  return tiddlers.filter(({ tiddler }) => tiddler?.tiddler.verb === "seat-duties" && (tiddler.tiddler.status === "done" || tiddler.tiddler.status === "error")).map(({ title }) => title);
}

function edgeSeatsLines(): { lines: string[]; first: Promise<string> } {
  const lines: string[] = [];
  let said: (line: string) => void = () => {};
  const first = new Promise<string>((resolve) => { said = resolve; });
  const log = console.log.bind(console);
  vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
    const line = args.map(String).join(" ");
    if (line.startsWith("[edge-seats]")) { lines.push(line); said(line); }
    log(...args);
  });
  return { lines, first };
}

describe("the composer's own asks wait on the daemon island answering verbs", () => {
  test("R3a: the vessel returns with no host working layer, and the owed settle reports once the island answers", async () => {
    const report = edgeSeatsLines();
    const { root, vessel } = await compose(true);
    await withLarRoot(root, () => vessel.daemon.workerEa);
    expect(vessel.daemon.composite.hasBag(WORKING), "the main thread mounted the daemon wiki's working document").toBe(false);
    expect(await report.first).toMatch(/^\[edge-seats\] (settled on a fold: 1 raise\(s\) owed|1 raise\(s\) stay owed: the key shore did not run \(.+\))/);
    const [title] = await seatDutiesOutcomes(vessel);
    expect(title, "the settle reported with no seat-duties outcome").toBeDefined();
    // PLACEMENT: the outcome ledger waits in the vessel's answer store (`daemon.answers`), never in a wiki layer.
    expect(await vessel.daemon.answers.get(title!)).not.toBeNull();
    expect(await vessel.daemon.composite.get(title!), "an outcome reached a wiki layer").toBeNull();
  });

  test("R3c CONTROL: a board that owes no raise asks nothing once the island answers", async () => {
    const report = edgeSeatsLines();
    const { root, vessel } = await compose(false);
    await withLarRoot(root, () => vessel.daemon.workerEa);
    expect(vessel.daemon.composite.hasBag(WORKING)).toBe(false);
    expect(await seatDutiesOutcomes(vessel)).toEqual([]);
    expect(report.lines).toEqual([]);
  });
});
