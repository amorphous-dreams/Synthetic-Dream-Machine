import { createHash } from "node:crypto";
import { describe, expect } from "vitest";
import { join } from "node:path";
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
import { scratchRoot, test } from "./support/scratch-fixture.js";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { realmDocPointer, realmStewardPointer, realmStandingPointer } from "@lararium/mesh/realm-bag";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { namedCharter, seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { makeRealmPlane } from "@lararium/mesh/realm-plane";
import { contractedInto, hasContractedInto, importCarriedCharter, readCarriedCharters } from "../src/carried-set.js";
import { renderNexusDoc } from "../src/nexus-doc.js";
import { generateOrLoadVesselIdentity } from "../src/node-vessel-identity.js";
import { landTestRoot } from "./support/test-face-root.js";
import { runNexusAcceptCarriage } from "../src/commands/nexus-contract.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** This house met none of the people who seal here. */
const MET_NOBODY = { heldChain: () => null };

seatSuiteWard();

const aid = `nexus-${createHash("sha256").update("contract-gate").digest("hex")}`;

describe("carried realm contract gate", () => {
  async function carriedPlane() {
    const sealHome = join(scratchRoot, "state", "nexus");
    await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
    await landTestRoot(0);
    const charter = await seatedCharter({ seats: 1, threshold: 1 });
    const { aid } = importCarriedCharter(sealHome, renderNexusDoc(charter.doc()));
    const repo = openRepo({ backend: new MemoryBackend() });
    const registry = await repo.create(emptyLarDoc());
    const holder = makeRealmPlane({
      sealReading: MET_NOBODY, repo, registry,
      membership: { holdsCarriagePeer: () => false },
      base: { mayFederate: async () => false },
      carried: () => [...readCarriedCharters(sealHome).values()],
      contracted: (realm) => contractedInto(sealHome, realm),
    });
    return { aid, holder, registry, sealHome };
  }

  test("a carried charter without consent or admit pins no realm doc", async () => {
    const { aid, holder, registry, sealHome } = await carriedPlane();
    try {
      expect(await contractedInto(sealHome, aid)).toBe(false);
      await holder.refresh(null);
      expect(registry.doc()!.tiddlers[realmDocPointer(aid)]).toBeUndefined();
    } finally { holder.dispose(); }
  });

  test("consent without an admit pins no realm doc", async () => {
    const { aid, holder, registry, sealHome } = await carriedPlane();
    try {
      await runNexusAcceptCarriage({ handleIndex: 0, sealHome, aid });
      expect(await hasContractedInto(sealHome, aid)).toBe(true);
      expect(await contractedInto(sealHome, aid)).toBe(false);
      await holder.refresh(null);
      expect(registry.doc()!.tiddlers[realmDocPointer(aid)]).toBeUndefined();
    } finally { holder.dispose(); }
  });

  test("revoking the contracted option removes the plane and its pins", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const registry = await repo.create(emptyLarDoc());
    let contracted = true;
    const holder = makeRealmPlane({
      sealReading: MET_NOBODY, repo, registry,
      membership: { holdsCarriagePeer: () => false },
      base: { mayFederate: async () => false },
      carried: () => [namedCharter(aid)],
      contracted: async () => contracted,
    });
    try {
      await holder.refresh(null);
      const keys = [realmDocPointer(aid), realmStewardPointer(aid), realmStandingPointer(aid)];
      await registry.change((doc) => {
        for (const key of keys.slice(1)) doc.tiddlers[key] = storedLarRecord(key, { text: "held" }, "realm-bag");
      });
      for (const key of keys) expect(registry.doc()!.tiddlers[key]).toBeDefined();
      expect(holder.realms()).toContain(aid);
      contracted = false;
      await holder.refresh(null);
      for (const key of keys) {
        expect(registry.doc()!.tiddlers[key]).toBeUndefined();
      }
      expect(holder.realms()).not.toContain(aid);
    } finally { holder.dispose(); }
  });

  test("stands only on a contract and clears every pin when it lapses", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const registry = await repo.create(emptyLarDoc());
    let consent = false, admit = false;
    const holder = makeRealmPlane({
      sealReading: MET_NOBODY, repo, registry,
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
