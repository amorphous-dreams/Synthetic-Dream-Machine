/**
 * seed-follow (genesis-follows) — THE SEED FOLLOWS THE IMAGE. A boot whose image offers a seed adopts it with no hand at the
 * home charter and at every Nexus the place accepted, before any mount reads an accept. The follow record rests beside each
 * accept in the daemon document (the mesh's `followSeedFloor` reads and lands it), so the node keeps no side file: a Nexus that
 * answers `already` moves nothing, whatever the operator did by hand since. A refusal at one Nexus blocks no other. A shut floor
 * key and a charter or genesis island the boot stands later ask again at the next mount; any other throw waits for the next boot.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { type FloorFollowOutcome, type FloorPin, type FloorPinPorts } from "@lararium/mesh/floor-pin";
import { FloorUnavailable } from "@lararium/mesh/floor-registry";
import { FloorRefused } from "../src/commands/floor.js";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid } from "@lararium/mesh/genesis-doc";
import { followImageSeed, seedFloorOf, seedFollowLine, seedFollower } from "../src/seed-follow.js";

const scratch: string[] = [];
afterEach(() => { for (const d of scratch.splice(0)) rmSync(d, { recursive: true, force: true }); });

function house(floor = "a".repeat(64)) {
  const root = mkdtempSync(join(tmpdir(), "seed-follow-"));
  scratch.push(root);
  const genesisDir = join(root, "genesis");
  mkdirSync(genesisDir);
  const plant = (f: string) => writeFileSync(join(genesisDir, "seed.json"), JSON.stringify({ format: "x", tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: f } } } }));
  plant(floor);
  return { root, genesisDir, plant };
}

const PIN: FloorPin = { kind: "floor-accept", nexus: "n", release: null, manifest: "9".repeat(64), took: [], local: { base: "b".repeat(64), receipt: "5".repeat(64), prior: null, state: "staged" } } as unknown as FloorPin;
const ADOPTED: FloorFollowOutcome = { confirmed: false, adopt: { ok: true, moved: true, applied: true, staged: [], remount: null, moves: ["plugins"], held: [], prior: PIN, pin: PIN, manifest: { format: "lararium-floor-manifest", engine: "e".repeat(64), plugins: "c".repeat(64), records: {} }, manifestBytes: new Uint8Array() } as unknown as Exclude<FloorFollowOutcome, { already: true }>["adopt"] };
const HOME = "home-nexus";

/** A rig whose follow keeps one record per Nexus, as the daemon document does. */
function rig(h: ReturnType<typeof house>, opts: { accepted?: string[]; refuse?: (aid: string) => unknown } = {}) {
  const followed = new Map<string, string>();
  const follows: Array<[string, string]> = [], lines: string[] = [];
  const args = {
    genesisDir: h.genesisDir, log: (l: string) => lines.push(l),
    nexuses: async () => opts.accepted ?? [],
    ports: async (aid?: string) => { const nexus = aid ?? HOME; const e = opts.refuse?.(nexus); if (e) throw e; return { nexus } as FloorPinPorts; },
    follow: async (p: FloorPinPorts, seed: { seedCid: string; seedFloor: string }): Promise<FloorFollowOutcome> => {
      if (followed.get(p.nexus) === seed.seedCid) return { already: true };
      followed.set(p.nexus, seed.seedCid); follows.push([p.nexus, seed.seedCid]); return ADOPTED;
    },
  };
  return { args, follows, lines, followed };
}

describe("the seed a genesis dir offers", () => {
  test("RED: the seed's CID and its floor witness read off seed.json; a seed naming no floor says why", () => {
    const h = house();
    const seed = seedFloorOf(h.genesisDir);
    expect(seed).toMatchObject({ seedFloor: "a".repeat(64), seedCid: expect.stringMatching(/^[0-9a-f]{64}$/) });
    writeFileSync(join(h.genesisDir, "seed.json"), JSON.stringify({ tiddlers: {} }));
    expect(seedFloorOf(h.genesisDir)).toMatchObject({ why: expect.stringContaining("names no floor") });
    expect(seedFloorOf(join(h.root, "nonexistent-genesis"))).toMatchObject({ why: expect.stringContaining("no seed.json") });
  });
});

describe("the seed's core, pinned to its own engine witness (engine.follows.the-holder)", () => {
  const plantCore = (genesisDir: string, core: string, engine: string) => writeFileSync(join(genesisDir, "seed.json"), JSON.stringify({ format: "x",
    tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: "a".repeat(64) } }, [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { cid: engine } } },
    blobs: { tiddlywikicore: { id: "tiddlywikicore", sha256: core } } }));

  test("RED: the seed offers its core where that core folds to its engine witness; one that folds elsewhere, or no witness, offers none", () => {
    const h = house();
    const core = "c".repeat(64);
    plantCore(h.genesisDir, core, computeEngineCid(core));
    expect(seedFloorOf(h.genesisDir)).toMatchObject({ seedCore: core });
    plantCore(h.genesisDir, core, computeEngineCid("d".repeat(64)));
    expect(seedFloorOf(h.genesisDir)).toMatchObject({ seedCore: null });
    h.plant("a".repeat(64));
    expect(seedFloorOf(h.genesisDir)).toMatchObject({ seedCore: null });
  });

  test("RED: a follow that moved the engine says so: the engine follows with the skins, its core pinned; a held one names the cadence", () => {
    const adopt = ADOPTED.adopt as Extract<typeof ADOPTED.adopt, { ok: true; moved: true }>;
    expect(seedFollowLine("5".repeat(64), { confirmed: false, adopt: { ...adopt, moves: ["plugins", "engine"] } })).toContain("the engine follows with the skins, its core pinned to the seed's engine CID");
    expect(seedFollowLine("5".repeat(64), { confirmed: false, adopt: { ...adopt, held: ["engine"] } })).toContain("the engine holds at the base's own, this Nexus's cadence offering it, never a seed");
  });
});

describe("the raise follows the image's seed with no hand", () => {
  test("RED: a boot adopts the unfollowed seed at the home charter and each accepted Nexus, and says so; no side file rests", async () => {
    const h = house();
    const r = rig(h, { accepted: ["nexus-b"] });
    expect(await followImageSeed(r.args)).toBe("followed");
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    expect(r.follows).toEqual([[HOME, seed.seedCid], ["nexus-b", seed.seedCid]]);
    expect(r.lines.join("\n")).toMatch(/\[seed follow\] the image's seed .* adopted over the accept's base: local floor .* staged/);
    expect(r.lines.join("\n")).toContain("the boot that mounts it settles it: par confirms it, else the prior lands back");
    expect(r.lines.join("\n")).not.toContain("floor adopt");
    expect(existsSync(join(h.root, "seed-followed.json"))).toBe(false);
  });

  test("RED: the operator's hand stands: a boot over a seed every Nexus followed moves nothing; a newer seed follows again", async () => {
    const h = house();
    const r = rig(h);
    await followImageSeed(r.args);
    expect(await followImageSeed(r.args)).toBe("skipped");
    expect(r.follows.length).toBe(1);
    h.plant("d".repeat(64));
    expect(await followImageSeed(r.args)).toBe("followed");
    expect(r.follows.length).toBe(2);
  });

  test("RED: a refusal at one Nexus blocks no other", async () => {
    const h = house();
    const r = rig(h, { accepted: ["nexus-b"], refuse: (aid) => aid === HOME ? new FloorRefused("floor-adopt-faulted", "boom") : null });
    expect(await followImageSeed(r.args)).toBe("followed");
    expect(r.follows.map(([n]) => n)).toEqual(["nexus-b"]);
  });

  test("CONTROL: a shut floor key asks again at the next mount; once it opens, the follow lands once", async () => {
    const h = house();
    let locked = true;
    const r = rig(h, { refuse: () => locked ? new FloorUnavailable("vessel-locked") : null });
    const follower = seedFollower(r.args);
    await follower();
    expect(r.follows).toEqual([]);
    locked = false;
    await follower();
    await follower();
    expect(r.follows.length).toBe(1);
  });

  test("RED: a boot whose charter or genesis island stands later than its first mount asks again at the next mount", async () => {
    for (const refusal of ["floor-no-charter", "floor-no-genesis"]) {
      const h = house();
      let standing = false;
      const r = rig(h, { refuse: () => standing ? null : new FloorRefused(refusal, "not yet") });
      const follower = seedFollower(r.args);
      await follower();
      expect(r.follows).toEqual([]);
      standing = true;
      await follower();
      await follower();
      expect(r.follows.length).toBe(1);
    }
  });

  test("CONTROL: a herm (`floor-unkeyed`) follows nothing and never asks again; a seed dir that names no floor follows nothing", async () => {
    const h = house();
    let asked = 0;
    const r = rig(h, { refuse: () => { asked++; return new FloorUnavailable("floor-unkeyed"); } });
    const follower = seedFollower(r.args);
    await follower();
    await follower();
    expect(asked).toBe(1);
    expect(r.lines.length).toBe(1);
    writeFileSync(join(h.genesisDir, "seed.json"), JSON.stringify({ tiddlers: {} }));
    const bare = rig(h);
    expect(await followImageSeed(bare.args)).toBe("skipped");
    expect(bare.lines.join("\n")).toMatch(/names no floor/);
  });
});
