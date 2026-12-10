import { describe, expect, test } from "vitest";
import { emptyLarDoc } from "../src/base-doc.js";
import { GENESIS_FLOOR_TIDDLER } from "../src/floor-manifest.js";
import { resolveFloorWhole } from "../src/floor-offering.js";
import { acceptFloorRelease, vesselMountFloorCid } from "../src/floor-pin.js";
import { storedLarRecord } from "../src/stored-record.js";
import { seatedCharter } from "./charter-fixture.js";
import { PLUGIN, releaseFloor, releaseFor, releaseHome, releasePorts } from "./release-floor-fixture.js";

describe("the founding's explicit floor source", () => {
  test("a release source ignores checkout cache and mounts only its accept or baked floor", async () => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const baked = releaseFloor("baked"), next = releaseFloor("next");
    const island = emptyLarDoc();
    island.tiddlers[GENESIS_FLOOR_TIDDLER] = storedLarRecord(GENESIS_FLOOR_TIDDLER, { cid: baked.manifestCid }, "genesis");
    const home = releaseHome();
    const args = { source: "release" as const, pick: { nexus: charter.aid }, daemon: async () => home, islandDoc: () => island,
      house: () => { throw new Error("a release source must never consult checkout cache"); } };
    expect(await vesselMountFloorCid(args)).toBe(baked.manifestCid);
    const release = await releaseFor(charter, next);
    const rig = releasePorts(charter.aid, baked.manifestCid, home, next.cas, async () => [{ keyCid: release.cid, record: release }]);
    expect(await acceptFloorRelease(rig.ports)).toMatchObject({ ok: true, moved: true });
    expect(await vesselMountFloorCid(args)).toBe(next.manifestCid);
    // A checkout recut failure never switches this source to the unrelated accepted release.
    expect(await vesselMountFloorCid({ ...args, source: "checkout", house: () => null })).toBe(baked.manifestCid);
    const lastVerified = releaseFloor("last verified checkout");
    expect(await vesselMountFloorCid({ ...args, source: "checkout", house: () => lastVerified.manifestCid })).toBe(lastVerified.manifestCid);
  });

  test("a PENDING envelope fetch cannot hold floor selection or move an accept; retry follows an explicit read", async () => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const baked = releaseFloor("baked"), next = releaseFloor("next"), release = await releaseFor(charter, next);
    const home = releaseHome(), rig = releasePorts(charter.aid, baked.manifestCid, home, next.cas, async () => [{ keyCid: release.cid, record: release }]);
    await acceptFloorRelease(rig.ports);
    const writes = home.writes;
    const envelope = next.snapshots.lares!.envelopes[0]!;
    let finish!: (bytes: Uint8Array | null) => void;
    let started!: () => void;
    const atFetch = new Promise<void>((resolve) => { started = resolve; });
    const held = new Promise<Uint8Array | null>((resolve) => { finish = resolve; });
    const read = resolveFloorWhole(next.manifestCid, async (cid) => {
      if (cid === envelope.cid) { started(); return held; }
      return rig.local.get(cid) ?? null;
    }, { required: [PLUGIN] });
    await atFetch;
    // The mount-selection door carries no fetch dependency; face/wear composition can use it while the body waits.
    expect(await vesselMountFloorCid({ source: "release", pick: { nexus: charter.aid }, daemon: async () => home, islandDoc: () => null })).toBe(next.manifestCid);
    expect(home.writes).toBe(writes);
    finish(null);
    expect(await read).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining(envelope.cid) });
    expect(await resolveFloorWhole(next.manifestCid, async (cid) => rig.local.get(cid) ?? null, { required: [PLUGIN] })).toHaveProperty("members");
    expect(home.writes).toBe(writes);
  });
});
