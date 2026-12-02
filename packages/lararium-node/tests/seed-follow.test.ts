/**
 * seed-follow (genesis-follows#1) — THE SEED FOLLOWS THE IMAGE. A boot whose image offers a seed the vessel never followed adopts it
 * with no hand, before any mount reads the pin, and marks that seed followed. A boot over a seed already followed moves nothing,
 * whatever the operator did by hand since (a revert stands). A newer seed follows again. A control home that reads locked asks again
 * at the next mount; any other throw marks nothing and waits for the next boot.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { type FloorFollowOutcome, type FloorPin, type FloorPinPorts } from "@lararium/mesh/floor-pin";
import { FloorRefused } from "../src/commands/floor.js";
import { SEED_FOLLOW_FILE, followImageSeed, readSeedFollowed, seedFloorOf, seedFollower } from "../src/seed-follow.js";

const scratch: string[] = [];
afterEach(() => { for (const d of scratch.splice(0)) rmSync(d, { recursive: true, force: true }); });

function house(floor = "a".repeat(64)) {
  const root = mkdtempSync(join(tmpdir(), "seed-follow-"));
  scratch.push(root);
  const genesisDir = join(root, "genesis"), storageDir = join(root, "store");
  mkdirSync(genesisDir); mkdirSync(storageDir);
  const plant = (f: string) => writeFileSync(join(genesisDir, "seed.json"), JSON.stringify({ format: "x", tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: f } } } }));
  plant(floor);
  return { genesisDir, storageDir, plant };
}

const PIN: FloorPin = { kind: "floor-pin", nexus: "n", release: null, manifest: "9".repeat(64), local: { base: "b".repeat(64), receipt: "5".repeat(64), prior: null, state: "staged" } } as unknown as FloorPin;
const ADOPTED: FloorFollowOutcome = { committed: false, adopt: { ok: true, moved: true, applied: true, staged: [], remount: null, moves: ["plugins"], prior: PIN, pin: PIN, manifest: { format: "lararium-floor", engine: "e".repeat(64), plugins: "c".repeat(64), snapshots: {} }, manifestBytes: new Uint8Array() } as unknown as FloorFollowOutcome["adopt"] };

function rig(h: ReturnType<typeof house>, portsFault?: () => never) {
  const follows: string[] = [], lines: string[] = [];
  let asked = 0;
  const args = {
    storageDir: h.storageDir, genesisDir: h.genesisDir, log: (l: string) => lines.push(l),
    ports: async () => { asked++; if (portsFault) portsFault(); return {} as FloorPinPorts; },
    follow: async (_p: FloorPinPorts, seed: { seedCid: string; seedFloor: string }) => { follows.push(seed.seedCid); return ADOPTED; },
  };
  return { args, follows, lines, asked: () => asked };
}

describe("the raise follows the image's seed with no hand", () => {
  test("RED: a boot whose image offers an unfollowed seed adopts it, marks it followed and says so", async () => {
    const h = house();
    const r = rig(h);
    expect(await followImageSeed(r.args)).toBe("followed");
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    expect(r.follows).toEqual([seed.seedCid]);
    expect(readSeedFollowed(h.storageDir)).toBe(seed.seedCid);
    expect(JSON.parse(readFileSync(join(h.storageDir, SEED_FOLLOW_FILE), "utf8"))).toEqual({ seed: seed.seedCid });
    expect(r.lines.join("\n")).toMatch(/\[seed follow\] the image's seed .* adopted over the pin's base: local floor .* staged/);
    expect(r.lines.join("\n")).toContain("lares vessel floor adopt revert=true");
  });

  test("RED: the operator's hand stands: a boot over the seed already followed moves nothing (a revert is never re-adopted)", async () => {
    const h = house();
    await followImageSeed(rig(h).args);
    const again = rig(h);
    expect(await followImageSeed(again.args)).toBe("skipped");
    expect(again.follows).toEqual([]);
    expect(again.asked()).toBe(0);
  });

  test("RED: a newer image's seed follows again", async () => {
    const h = house();
    await followImageSeed(rig(h).args);
    h.plant("d".repeat(64));
    const next = rig(h);
    expect(await followImageSeed(next.args)).toBe("followed");
    expect(next.follows.length).toBe(1);
  });

  test("CONTROL: a locked control home marks nothing and asks again at the next mount; once it opens, the follow lands once", async () => {
    const h = house();
    let locked = true;
    const r = rig(h);
    const follower = seedFollower({ ...r.args, ports: async () => { if (locked) throw new FloorRefused("floor-state-unread", "locked"); return {} as FloorPinPorts; } });
    await follower();
    expect(readSeedFollowed(h.storageDir)).toBeNull();
    expect(r.follows).toEqual([]);
    locked = false;
    await follower();
    await follower();
    expect(r.follows.length).toBe(1);
    expect(readSeedFollowed(h.storageDir)).not.toBeNull();
  });

  test("RED: a boot whose charter or genesis island stands later than its first mount asks again at the next mount, and one rite's boot follows the seed (no second raise)", async () => {
    for (const refusal of ["floor-no-charter", "floor-no-genesis"]) {
      const h = house();
      let standing = false;
      const r = rig(h);
      const follower = seedFollower({ ...r.args, ports: async () => { if (!standing) throw new FloorRefused(refusal, "not yet"); return {} as FloorPinPorts; } });
      await follower();
      expect(readSeedFollowed(h.storageDir)).toBeNull();
      expect(r.follows).toEqual([]);
      standing = true;
      await follower();
      await follower();
      expect(r.follows.length).toBe(1);
      expect(readSeedFollowed(h.storageDir)).not.toBeNull();
    }
  });

  test("CONTROL: a place in no charter says so once however many mounts ask; a seed dir that names no floor follows nothing", async () => {
    const h = house();
    const r = rig(h, () => { throw new FloorRefused("floor-no-charter", "no charter"); });
    const follower = seedFollower(r.args);
    await follower();
    await follower();
    expect(r.lines.length).toBe(1);
    expect(readSeedFollowed(h.storageDir)).toBeNull();
    writeFileSync(join(h.genesisDir, "seed.json"), JSON.stringify({ tiddlers: {} }));
    const bare = rig(h);
    expect(await followImageSeed(bare.args)).toBe("skipped");
    expect(bare.lines.join("\n")).toMatch(/names no floor/);
  });
});
