/**
 * floor-cut-names-its-diff.test — THE PUBLISH CUT NAMES WHAT IT PUBLISHES (operator ruling 2026-12-03, work/edit-not-publish).
 *
 * The household realm edits canon and the Kahu publishes it; the cut stands as the Kahu's one read before the DreamNet takes the
 * floor. Today it names which slugs moved and nothing of what moved inside them. The cut now names, per moved slug, each title
 * added, changed and removed since the prior floor, each with the hand its live record names (`modifier`, else the record's
 * authority), and an unattributed edit names none rather than guessing.
 *
 * CONTROL: a cut over unmoved canon names no diff.
 */
import { describe, expect, test } from "vitest";
import { cutReleaseFloor, type ReleaseFloorPorts } from "../src/canon-offer.js";
import { cutFloorSnapshot, floorManifestBytes, floorManifestCid, type FloorManifest } from "../src/floor-manifest.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///ha.ka.ba/lares/docs/a";
const B = "lar:///ha.ka.ba/lares/docs/b";
const C = "lar:///ha.ka.ba/lares/docs/c";
const D = "lar:///ha.ka.ba/lares/docs/d";
const row = (title: string, text: string, extra: Record<string, string> = {}, authority?: string): LarTiddlerRecord =>
  ({ tiddler: { title, text, ...extra }, ...(authority ? { meta: { authority } } : {}) }) as LarTiddlerRecord;
const ENGINE = "e".repeat(64);

function ports(live: Record<string, LarTiddlerRecord>): ReleaseFloorPorts {
  const lares = cutFloorSnapshot({ [A]: row(A, "a"), [B]: row(B, "b"), [C]: row(C, "c") });
  const lararium = cutFloorSnapshot({});
  const prior: FloorManifest = { format: "lararium-floor", engine: ENGINE, plugins: "b".repeat(64), snapshots: { lares: lares.cid, lararium: lararium.cid } };
  const cas = new Map([[lares.cid, lares.bytes], [lararium.cid, lararium.bytes]]);
  return {
    prior: async () => ({ manifestCid: floorManifestCid(prior), bytes: floorManifestBytes(prior) }),
    canonTiddlers: async (slug) => (slug === "lares" ? live : null),
    tier: () => null,
    blob: async (cid) => cas.get(cid) ?? null,
    stage: async () => {},
    genesisEngine: () => ENGINE,
  };
}

describe("the publish cut names its diff since the last cut (work/edit-not-publish)", () => {
  test("RED: each title added, changed and removed, with the hand its live record names", async () => {
    const cut = await cutReleaseFloor(ports({
      [A]: row(A, "a"),
      [B]: row(B, "b, edited", { modifier: "h1" }),
      [D]: row(D, "d", {}, "edit-not-publish"),
    }));
    expect(cut.moved).toEqual(["lares"]);
    expect(cut.diff).toEqual([{
      slug: "lares",
      added: [{ title: D, by: "edit-not-publish" }],
      changed: [{ title: B, by: "h1" }],
      removed: [{ title: C, by: null }],
    }]);
  });

  test("CONTROL: a cut over unmoved canon names no diff", async () => {
    const cut = await cutReleaseFloor(ports({ [A]: row(A, "a"), [B]: row(B, "b"), [C]: row(C, "c") }));
    expect(cut.moved).toEqual([]);
    expect(cut.diff).toEqual([]);
  });
});
