/**
 * floor-lag — `lares vessel floor status` reads each checkout workspace's working-layer lag off disk and the worn face's seats,
 * writing nothing. Canon carries no lag: the vessel cuts the checkout's canon into the floor itself (floor-design §1).
 *
 * The reads run over a scratch LAR_ROOT (LAR_BAGS set per test, never globally).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { LagDoors } from "../src/floor-lag.js";

describe("the floor's disk lag", () => {
  let root: string;
  const prior = { root: process.env["LAR_ROOT"], bags: process.env["LAR_BAGS"] };
  beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lares-floor-lag-")); });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    if (prior.root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior.root;
    if (prior.bags === undefined) delete process.env["LAR_BAGS"]; else process.env["LAR_BAGS"] = prior.bags;
  });

  /** A scratch corpus: `<root>/corpus/{bags,wikis}/notes/ha.ka.ba/notes/…`, the house root at `<root>/lar`. */
  function corpus(): string {
    const dir = join(root, "corpus");
    mkdirSync(join(dir, "bags", "notes", "ha.ka.ba", "notes"), { recursive: true });
    writeFileSync(join(dir, "bags", "notes", "ha.ka.ba", "notes", "one.tid"), "title: lar:///ha.ka.ba/notes/one\n\nthe first\n");
    mkdirSync(join(dir, "wikis", "notes", "ha.ka.ba", "notes"), { recursive: true });
    writeFileSync(join(dir, "wikis", "notes", "ha.ka.ba", "notes", "two.tid"), "title: lar:///ha.ka.ba/notes/two\n\nthe second\n");
    writeFileSync(join(dir, "pnpm-workspace.yaml"), "packages: []\n");
    process.env["LAR_ROOT"] = join(root, "lar");
    process.env["LAR_BAGS"] = join(dir, "bags");
    return dir;
  }

  /** The live doors with the vessel-side reads answered here: the seat and the faces. */
  async function doors(seat: { writeSlot: "working" | "personal" | null; bound: boolean }): Promise<LagDoors> {
    const { LIVE_LAG_DOORS } = await import("../src/floor-lag.js");
    return { ...LIVE_LAG_DOORS, faces: async () => [], benchSeat: async () => seat, shareEntries: () => [{ kind: "wiki", slug: "shared", owner: "someone" } as never] };
  }

  it("the owner gate: worn face \"me\", sourced notes unbound, a share entry naming another owner: the lag never offers its working layer", async () => {
    const { readHouseLag } = await import("../src/floor-lag.js");
    corpus();
    const base = await doors({ writeSlot: null, bound: false });
    const owned: LagDoors = {
      ...base,
      faces: async () => [{ handleIndex: 1, petname: "me", relation: "f".repeat(64), handle: null, seat: false, chair: null, kahua: [], mounted: true }],
      shareEntries: () => [{ kind: "wiki", slug: "notes", owner: "someone-else" } as never],
    };
    const lag = await readHouseLag(owned);
    expect(lag.benches[0]).toMatchObject({ slug: "notes", mounts: false, why: expect.stringMatching(/someone-else/) });
  });

  it("the lag reads the working layer behind wikis/ and whether the worn face mounts it", async () => {
    const { readHouseLag } = await import("../src/floor-lag.js");
    const dir = corpus();
    const lag = await readHouseLag(await doors({ writeSlot: "working", bound: true }));
    expect(lag).toEqual({ wikis: join(dir, "wikis"), benchLag: 1, benches: [{ slug: "notes", toBag: "lar:///ha.ka.ba/wikis/notes/working", planned: ["lar:///ha.ka.ba/notes/two"], mounts: true }] });
    const sealed = await readHouseLag(await doors({ writeSlot: null, bound: true }));
    expect(sealed.benches[0]).toMatchObject({ slug: "notes", mounts: false, why: expect.stringMatching(/no writer's seat/) });
  });
});
