/**
 * sealed-rest-composed — the lit set a sibling face registers (sealed-store#/the-lit-set), read off the mesh classification
 * itself. The composition reads as behaviour elsewhere: `sealed-rest.test.ts` (the door over a modelled key shore),
 * `packages/lararium-node/tests/sealed-rest-vessel.test.ts` (a real founded island) and
 * `packages/lararium-node/tests/node-vessel-rests-by-fate.test.ts` (the node vessel's Repo resting by fate on disk).
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { describe, expect, it } from "vitest";
import { litFaceOwnBags, DAEMON_WIKI_SLOT_BAGS, FACE_CATALOG_BAG_ID, daemonFaceCanonBag, selvesRecordOf } from "../src/index.js";

describe("the node holds the lit set (sealed-store#/the-lit-set)", () => {
  // What a lit sibling's hive registers reads off `litFaceOwnBags` itself (the node's `joined-face-auth.test.ts` pins that
  // `joinedFaceAuth` hands each sibling exactly this set, by its own group).
  it("a lit face's own bags carry its daemon slots, its canon, its catalog half and its own selves record, never another face's", () => {
    const relation = "11111111-1111-4111-8111-111111111111";
    const own = litFaceOwnBags(relation, "group-own");
    expect(own).toEqual(expect.arrayContaining([...DAEMON_WIKI_SLOT_BAGS, daemonFaceCanonBag(relation), FACE_CATALOG_BAG_ID, selvesRecordOf("group-own").bagId]));
    expect(own).not.toContain(selvesRecordOf("group-other").bagId);
    expect(litFaceOwnBags(null).some((b) => b.includes("/selves-")), "no group, no selves record").toBe(false);
  });
});
