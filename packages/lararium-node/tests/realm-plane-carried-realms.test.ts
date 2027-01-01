import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { emptyLarDoc, tiddlerText } from "@lararium/mesh/base-doc";
import { realmDocPointer } from "@lararium/mesh/realm-bag";
import { type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { namedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { makeRealmPlane } from "@lararium/mesh/realm-plane";
import { runRealmBags } from "@lararium/keyhive/realm-steward";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** This house met none of the people who seal here. */
const MET_NOBODY = { heldChain: () => null };

const aid = (name: string): string => `nexus-${createHash("sha256").update(name).digest("hex")}`;
const charter = (name: string): NexusDoc => namedCharter(aid(name));

describe("carried realm planes without a primary charter", () => {
  test("boot and refresh list every carried plane and leave the primary default empty", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const registry = await repo.create(emptyLarDoc());
    let carried = [charter("carried-a"), charter("carried-b")];
    const holder = makeRealmPlane({
      sealReading: MET_NOBODY, repo, registry,
      membership: { holdsCarriagePeer: () => false },
      base: { mayFederate: async () => false },
      carried: () => carried,
    });
    const first = aid("carried-a"), second = aid("carried-b");
    try {
      await holder.refresh(null);
      expect(holder.realmId()).toBeNull();
      expect(holder.plane(null)).toBeNull();
      expect(holder.realms()).toEqual([first, second].sort());
      expect(holder.plane(first)?.realmId()).toBe(first);
      expect(tiddlerText(registry.doc()!.tiddlers[realmDocPointer(first)])).toBe(holder.plane(first)?.realmUrl());
      const listed = await runRealmBags({ plane: holder });
      expect(listed.realms).toEqual([first, second].sort());
      expect(listed.realm).toBe([first, second].sort()[0]);

      carried = [charter("carried-b")];
      await holder.refresh(null);
      expect(holder.realms()).toEqual([second]);
      expect(holder.plane(first)).toBeNull();
      expect(registry.doc()!.tiddlers[realmDocPointer(first)]).toBeUndefined();
    } finally {
      holder.dispose();
    }
  });
});
