/**
 * THE OVERLAY OWNS ITS CARRIER (the-floor: a read falls through the overlay to the floor; the overlay above takes live writes).
 *
 * A canon bag's live document holds only what someone changed over the floor: a write equal to its floor record clears. So a
 * live edit of one slot of a floor carrier leaves the root answering from the floor (`$origin-bag` = the floor bag) and the
 * edited slot answering from the bag's overlay. The projector reads that carrier as the overlay's to mirror: the root's owner
 * reads as the mirrored bag one of its family records rests in. A family the overlay never touched projects nowhere, and a
 * root a mirrored bag answers itself keeps the ordinary road (this reading leaves it alone).
 */
import { describe, expect, test } from "vitest";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { overlayOwnerOf } from "../src/disk-projector/reconcile.js";
import type { ProjectorCore } from "../src/disk-projector/core.js";

const CANON = "lar:///ha.ka.ba/bags/lararium";
const ROOT = "lar:///ha.ka.ba/lares/api/seed";

function coreOver(records: Record<string, Record<string, unknown>>, mirrored: readonly string[]): ProjectorCore {
  const wiki = {
    allTitles: () => Object.keys(records),
    getTiddler: (title: string) => (records[title] ? { fields: { title, ...records[title] } } : undefined),
  };
  return { _tw5: { $tw: { wiki } }, mirrors: mirrored.map((bagId) => ({ bagId, mirrorRoot: "/nowhere", scope: "s" })) } as unknown as ProjectorCore;
}

const carrier = (slotOrigin: string): Record<string, Record<string, unknown>> => ({
  [ROOT]: { text: "<<~ kahea ahu slot=`#/a`>>\n<<~ kahea ahu slot=`#/b`>>", "$origin-bag": FLOOR_BAG },
  [`${ROOT}#/a`]: { text: "a (live edit)", "$fragment-parent": ROOT, "$origin-bag": slotOrigin },
  [`${ROOT}#/b`]: { text: "b", "$fragment-parent": ROOT, "$origin-bag": FLOOR_BAG },
});

describe("the overlay owns its carrier", () => {
  test("a slot the lares overlay holds over a floor root names the lares mirror the carrier's owner", () => {
    expect(overlayOwnerOf(coreOver(carrier(CANON), [CANON]), ROOT)).toBe(CANON);
  });

  test("a family the floor answers whole names no owner: the floor's own bytes reach no mirror", () => {
    expect(overlayOwnerOf(coreOver(carrier(FLOOR_BAG), [CANON]), ROOT)).toBeUndefined();
  });

  test("an overlay record in a bag no mirror holds names no owner", () => {
    expect(overlayOwnerOf(coreOver(carrier("lar:///ha.ka.ba/bags/elsewhere"), [CANON]), ROOT)).toBeUndefined();
  });
});
