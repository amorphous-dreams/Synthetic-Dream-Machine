import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { save } from "@automerge/automerge";
import type { LarDoc } from "../src/base-doc.js";
import { sha256HexBytesSync } from "../src/crypto.js";
import { floorManifestBytes } from "../src/floor-manifest.js";
import { openFloorEnvelope } from "../src/floor-envelope.js";
import { resolveFloorWhole } from "../src/floor-offering.js";
import { acceptFloorRelease, floorPinOf, vesselMountFloorCid } from "../src/floor-pin.js";
import { seatedCharter } from "./charter-fixture.js";
import { PAGE, PLUGIN, PLUGIN_TEXT, releaseFloor, releaseFor, releaseHome, releasePorts } from "./release-floor-fixture.js";

describe("a package release holds every named member", () => {
  test("accept stages envelopes before moving the pin; restart reads canon and a whole plugin offline", async () => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const genesis = releaseFloor("baked"), next = releaseFloor("accepted");
    const release = await releaseFor(charter, next);
    const home = releaseHome();
    const rig = releasePorts(charter.aid, genesis.manifestCid, home, next.cas, async () => [{ keyCid: release.cid, record: release }]);
    const change = home.change.bind(home);
    home.change = (fn) => { expect(new Set(rig.local.keys())).toEqual(new Set(next.cas.keys())); rig.events.push("pin"); change(fn); };
    expect(await acceptFloorRelease(rig.ports)).toMatchObject({ ok: true, moved: true });
    expect(rig.events.indexOf("pin")).toBeGreaterThan(next.cas.size - 1);
    expect(rig.events.at(-1)).toBe(`swap:${next.manifestCid}`);

    const repo = new Repo({ network: [] });
    const handle = repo.create<LarDoc>(home.doc());
    const bytes = save(handle.doc());
    await repo.shutdown();
    const restarted = new Repo({ network: [] });
    try {
      const restored = restarted.import<LarDoc>(bytes);
      const cid = await vesselMountFloorCid({ daemon: async () => restored, islandDoc: () => null, pick: { nexus: charter.aid } });
      expect(cid).toBe(next.manifestCid);
      const whole = await resolveFloorWhole(cid!, async (c) => rig.local.get(c) ?? null, { required: [PLUGIN] });
      if ("refusal" in whole) throw new Error(whole.reason);
      expect(new Set(whole.members)).toEqual(new Set(next.cas.keys()));
      const page = next.snapshots.lares!.envelopes[0]!;
      expect(openFloorEnvelope(rig.local.get(page.cid)!, page.cid).tiddler.text).toBe("accepted");
      const envelope = next.snapshots.lararium!.envelopes[0]!;
      expect(openFloorEnvelope(rig.local.get(envelope.cid)!, envelope.cid).tiddler.text).toBe(PLUGIN_TEXT);
      // The daemon holds the pin alone; canon never entered a live document.
      expect(Object.values(restored.doc().tiddlers).some((r) => r.tiddler.title === PAGE)).toBe(false);
      const writes = home.writes, events = [...rig.events];
      expect(await acceptFloorRelease(rig.ports)).toMatchObject({ ok: true, moved: false });
      expect(home.writes).toBe(writes);
      expect(rig.events).toEqual(events);
    } finally { await restarted.shutdown(); }
  });

  test.each(["index", "census", "envelope"] as const)("missing or corrupt %s refuses without staging or moving the pin", async (kind) => {
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const next = releaseFloor("next"), release = await releaseFor(charter, next);
    const snap = next.snapshots.lares!;
    const cid = kind === "index" ? snap.index.cid : kind === "census" ? snap.census.cid : snap.envelopes[0]!.cid;
    for (const corrupt of [false, true]) {
      const remote = new Map(next.cas);
      if (corrupt) remote.set(cid, new TextEncoder().encode("wrong bytes")); else remote.delete(cid);
      const home = releaseHome();
      const rig = releasePorts(charter.aid, releaseFloor("baked").manifestCid, home, remote, async () => [{ keyCid: release.cid, record: release }]);
      expect(await acceptFloorRelease(rig.ports)).toMatchObject({ ok: false, refusal: "floor-bytes-absent" });
      expect(home.writes).toBe(0);
      expect(rig.events).toEqual([]);
      expect(floorPinOf(home.doc(), charter.aid, rig.ports.genesisManifest).source).toBe("genesis");
    }
  });

  test("a valid index or census for different records cannot pass as the manifest's snapshot", async () => {
    const f = releaseFloor("one"), other = releaseFloor("two");
    // One swapped view disagrees with the other (resolveFloor names it); both swapped still disagree with the snapshot.
    for (const [kinds, refusal, reason] of [
      [["records"], "floor-census-disagrees", "different envelopes"],
      [["census"], "floor-census-disagrees", "different envelopes"],
      [["records", "census"], "floor-manifest-malformed", "differs from its snapshot"],
    ] as const) {
      const manifest = { ...f.manifest, ...Object.fromEntries(kinds.map((kind) => [kind, other.manifest[kind]])) };
      const bytes = floorManifestBytes(manifest), cid = sha256HexBytesSync(bytes);
      const cas = new Map([...f.cas, ...other.cas, [cid, bytes] as const]);
      expect(await resolveFloorWhole(cid, async (c) => cas.get(c) ?? null, { required: [PLUGIN] }))
        .toMatchObject({ refusal, reason: expect.stringContaining(reason) });
    }
  });
});
