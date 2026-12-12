import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { realmDocPointer, realmStewardPointer, realmStandingPointer } from "@lararium/mesh/realm-bag";
import { namedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { makeRealmPlane } from "../src/realm-plane.js";

const aid = `nexus-${createHash("sha256").update("contract-gate").digest("hex")}`;

describe("carried realm contract gate", () => {
  test("stands only on a contract and clears every pin when it lapses", async () => {
    const repo = new Repo({});
    const registry = repo.create(emptyLarDoc());
    let consent = false, admit = false;
    const holder = makeRealmPlane({
      repo, registry, announceHandle: repo.create(emptyLarDoc()),
      membership: { holdsCarriagePeer: () => false },
      base: { mayFederate: async () => false },
      carried: () => [namedCharter(aid)],
      contracted: async () => consent && admit,
    });
    try {
      await holder.refresh(null);
      expect(registry.doc()!.tiddlers[realmDocPointer(aid)]).toBeUndefined();
      consent = true;
      await holder.refresh(null);
      expect(registry.doc()!.tiddlers[realmDocPointer(aid)]).toBeUndefined();
      admit = true;
      await holder.refresh(null);
      expect(registry.doc()!.tiddlers[realmDocPointer(aid)]).toBeDefined();
      expect(holder.realms()).toContain(aid);
      consent = false;
      await holder.refresh(null);
      for (const key of [realmDocPointer(aid), realmStewardPointer(aid), realmStandingPointer(aid)]) {
        expect(registry.doc()!.tiddlers[key]).toBeUndefined();
      }
      expect(holder.realms()).not.toContain(aid);
    } finally { holder.dispose(); }
  });
});
