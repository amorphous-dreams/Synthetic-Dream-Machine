/**
 * floor-cut-names-its-diff.test — THE PUBLISH CUT NAMES WHAT IT PUBLISHES (operator ruling 2026-12-03, work/edit-not-publish).
 *
 * The household realm edits canon and the Kahu publishes it; the checkout cut stands as the Kahu's one read before the DreamNet
 * takes the floor. Per moved slug, `floorCutDiff` names each title added, changed and removed since the prior floor, each with
 * the hand its floor row names (`modifier`), and an unattributed edit names none rather than guessing.
 *
 * CONTROL: two equal snapshots name no title.
 */
import { describe, expect, test } from "vitest";
import { floorCutDiff } from "../src/canon-offer.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///ha.ka.ba/lares/docs/a";
const B = "lar:///ha.ka.ba/lares/docs/b";
const C = "lar:///ha.ka.ba/lares/docs/c";
const D = "lar:///ha.ka.ba/lares/docs/d";
const row = (title: string, text: string, extra: Record<string, string> = {}): LarTiddlerRecord =>
  ({ tiddler: { title, text, ...extra } }) as LarTiddlerRecord;
const prior = { [A]: row(A, "a"), [B]: row(B, "b"), [C]: row(C, "c", { modifier: "h0" }) };

describe("the publish cut names its diff since the last cut (work/edit-not-publish)", () => {
  test("RED: each title added, changed and removed, with the hand its floor row names", () => {
    const diff = floorCutDiff("lares", prior, { [A]: row(A, "a"), [B]: row(B, "b, edited", { modifier: "h1" }), [D]: row(D, "d") });
    expect(diff).toEqual({
      slug: "lares",
      added: [{ title: D, by: null }],
      changed: [{ title: B, by: "h1" }],
      removed: [{ title: C, by: null }],
    });
  });

  test("CONTROL: equal snapshots name no title", () => {
    expect(floorCutDiff("lares", prior, { ...prior })).toEqual({ slug: "lares", added: [], changed: [], removed: [] });
  });
});
