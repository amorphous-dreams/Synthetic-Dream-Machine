/**
 * floor-cut-names-its-diff.test — THE PUBLISH CUT NAMES WHAT IT PUBLISHES (operator ruling 2026-12-03, work/edit-not-publish).
 *
 * The household realm edits canon and the Kahu publishes it; the checkout cut stands as the Kahu's one read before the DreamNet
 * takes the floor. Per moved slug, `floorCutDiff` names each title added, changed and removed since the prior floor, each with
 * the hand its floor entry names (`modifier`), and an unattributed edit names none rather than guessing.
 *
 * Both sides read as record indexes (collapse-survey K5: the floor's one inventory): a title whose envelope CID moved reads
 * changed, and the hand reads off the cut's index entry, so no body opens.
 *
 * CONTROL: two equal indexes name no title.
 */
import { describe, expect, test } from "vitest";
import { floorCutDiff } from "../src/canon-offer.js";
import { cutFloorBag, readFloorIndex, type FloorIndex } from "../src/floor-manifest.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///ha.ka.ba/lares/docs/a";
const B = "lar:///ha.ka.ba/lares/docs/b";
const C = "lar:///ha.ka.ba/lares/docs/c";
const D = "lar:///ha.ka.ba/lares/docs/d";
const entry = (title: string, text: string, extra: Record<string, string> = {}): LarTiddlerRecord =>
  ({ tiddler: { title, text, ...extra } }) as LarTiddlerRecord;
const indexOf = (entries: Record<string, LarTiddlerRecord>): FloorIndex => {
  const { index } = cutFloorBag(entries);
  const read = readFloorIndex(index.bytes, index.cid);
  if (!("index" in read)) throw new Error(read.reason);
  return read.index;
};
const prior = indexOf({ [A]: entry(A, "a"), [B]: entry(B, "b"), [C]: entry(C, "c", { modifier: "h0" }) });

describe("the publish cut names its diff since the last cut (work/edit-not-publish)", () => {
  test("RED: each title added, changed and removed, with the hand its floor entry names", () => {
    const diff = floorCutDiff("lararium", prior, indexOf({ [A]: entry(A, "a"), [B]: entry(B, "b, edited", { modifier: "h1" }), [D]: entry(D, "d") }));
    expect(diff).toEqual({
      slug: "lararium",
      added: [{ title: D, by: null }],
      changed: [{ title: B, by: "h1" }],
      removed: [{ title: C, by: null }],
    });
  });

  test("CONTROL: equal indexes name no title", () => {
    expect(floorCutDiff("lararium", prior, { ...prior })).toEqual({ slug: "lararium", added: [], changed: [], removed: [] });
  });
});
