import { describe, expect, test } from "vitest";
import { floorReleaseBodyBytes, rosterOfLineage, verifyFloorRelease } from "../src/floor-release.js";
import { acceptFloorRelease, floorPinOf, readFloorStatus } from "../src/floor-pin.js";
import { seatedCharter } from "./charter-fixture.js";
import { releaseFloor, releaseFor, releaseHome, releasePorts } from "./release-floor-fixture.js";

describe("the release's named charter key set", () => {
  test("verify names its proven epoch; an independently named wrong epoch or seat set refuses", async () => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const floor = releaseFloor("signed"), release = await releaseFor(charter, floor);
    const read = rosterOfLineage(charter.aid, charter.chain, charter.head.epochCid);
    if (!read.ok) throw new Error(read.reason);
    const args = { record: release, nexus: charter.aid, manifestBytes: floor.manifestBytes };
    expect(verifyFloorRelease({ ...args, keySet: read.roster })).toMatchObject({ ok: true, keySet: charter.head.epochCid });
    expect(verifyFloorRelease({ ...args, keySet: { ...read.roster, sealEpochCid: "wrong-epoch" } })).toMatchObject({ ok: false, reason: "key-set-differs" });
    expect(verifyFloorRelease({ ...args, keySet: { ...read.roster, keys: ["0".repeat(64)] } })).toMatchObject({ ok: false, reason: "key-set-differs" });
    const stranger = await seatedCharter({ seats: 3, threshold: 1, seed: 41 });
    const [hand] = await stranger.signers([0]);
    expect(verifyFloorRelease({ ...args, record: { ...release, seal: { signer: hand!.signer, sig: await hand!.sign(floorReleaseBodyBytes(release.body)) } } }))
      .toMatchObject({ ok: false, reason: "steward-not-seated" });
    expect(verifyFloorRelease({ ...args, nexus: stranger.aid })).toMatchObject({ ok: false, reason: "foreign-nexus" });
  });

  test("unsigned claims refuse by name at verify, status and accept; the baked floor stays selected", async () => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const baked = releaseFloor("baked"), next = releaseFloor("unaccepted");
    const signed = await releaseFor(charter, next);
    for (const record of [{ body: signed.body, cid: signed.cid }, { ...signed, seal: { signer: signed.seal.signer, sig: "" } },
      { ...signed, approval: { ...signed.approval, signatures: [] } }]) {
      expect(verifyFloorRelease({ record, nexus: charter.aid, manifestBytes: next.manifestBytes })).toMatchObject({ ok: false, reason: "unsigned-release" });
      const home = releaseHome();
      const rig = releasePorts(charter.aid, baked.manifestCid, home, next.cas, async () => [{ keyCid: signed.cid, record }]);
      expect(await readFloorStatus(rig.ports)).toMatchObject({ board: "absent", refused: [{ reason: "unsigned-release" }] });
      expect(await acceptFloorRelease(rig.ports)).toMatchObject({ ok: false, refusal: "floor-release-unsigned" });
      expect(await acceptFloorRelease(rig.ports, signed.cid)).toMatchObject({ ok: false, refusal: "floor-release-unsigned" });
      expect(floorPinOf(home.doc(), charter.aid, baked.manifestCid).pin.manifest).toBe(baked.manifestCid);
      expect(home.writes).toBe(0); expect(rig.events).toEqual([]);
    }
  });

  test("indexed releases follow prior in any arrival order; two Nexuses keep distinct pins and forks never choose", async () => {
    const a = await seatedCharter({ seats: 3, threshold: 1 });
    const b = await seatedCharter({ seats: 3, threshold: 1, seed: 39 });
    const baked = releaseFloor("baked"), one = releaseFloor("one"), two = releaseFloor("two"), fork = releaseFloor("fork");
    const r1 = await releaseFor(a, one), r2 = await releaseFor(a, two, r1.cid), rf = await releaseFor(a, fork, r1.cid), rb = await releaseFor(b, fork);
    const home = releaseHome(), remote = new Map([...one.cas, ...two.cas, ...fork.cas]);
    let entries = [r2, r1];
    const rig = releasePorts(a.aid, baked.manifestCid, home, remote, async () => entries.map((r) => ({ keyCid: r.cid, record: r })));
    expect((await readFloorStatus(rig.ports)).pinned.manifest).toBe(baked.manifestCid);
    expect(home.writes).toBe(0);
    expect(await acceptFloorRelease(rig.ports)).toMatchObject({ ok: true, path: [r1.cid, r2.cid] });
    const other = releasePorts(b.aid, baked.manifestCid, home, remote, async () => [{ keyCid: rb.cid, record: rb }]);
    expect(await acceptFloorRelease(other.ports)).toMatchObject({ ok: true });
    expect(floorPinOf(home.doc(), a.aid, baked.manifestCid).pin.manifest).toBe(two.manifestCid);
    expect(floorPinOf(home.doc(), b.aid, baked.manifestCid).pin.manifest).toBe(fork.manifestCid);
    const writes = home.writes;
    entries = [r1, rf, r2];
    expect(await acceptFloorRelease(rig.ports, rf.cid)).toMatchObject({ ok: false, refusal: "floor-fork-unsettled" });
    expect(home.writes).toBe(writes);
    entries = [r2, r1];
    expect(await acceptFloorRelease(rig.ports, r1.cid)).toMatchObject({ ok: false, refusal: "floor-not-descendant" });
  });
});
