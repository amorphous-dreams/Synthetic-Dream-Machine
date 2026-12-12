/**
 * lay-reads-the-lag — `lares vessel lay lag=true` reads each checkout workspace's working-layer lag off disk and the worn face's
 * seats, writing nothing. Canon carries no lag: the vessel cuts the checkout's canon into the floor itself (floor-design §1).
 *
 * The vessel half runs over a scratch LAR_ROOT (LAR_BAGS set per test, never globally).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { HouseLag } from "../src/commands/lay.js";
import type { ParsedArgs } from "../src/parse-args.js";
import type { MirrorDoors, MirrorWave } from "../src/seed-mirrors.js";


describe("the vessel half: `vessel lay lag=true`", () => {
  let root: string;
  const prior = { root: process.env["LAR_ROOT"], bags: process.env["LAR_BAGS"] };
  beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lares-kukulu-lag-")); });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    if (prior.root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior.root;
    if (prior.bags === undefined) delete process.env["LAR_BAGS"]; else process.env["LAR_BAGS"] = prior.bags;
  });

  /** A scratch corpus: `<root>/corpus/{bags,wikis}/notes/ha.ka.ba/notes/…`, the house root at `<root>/lar`. */
  function corpus(checkout: boolean): string {
    const dir = join(root, "corpus");
    mkdirSync(join(dir, "bags", "notes", "ha.ka.ba", "notes"), { recursive: true });
    writeFileSync(join(dir, "bags", "notes", "ha.ka.ba", "notes", "one.tid"), "title: lar:///ha.ka.ba/notes/one\n\nthe first\n");
    mkdirSync(join(dir, "wikis", "notes", "ha.ka.ba", "notes"), { recursive: true });
    writeFileSync(join(dir, "wikis", "notes", "ha.ka.ba", "notes", "two.tid"), "title: lar:///ha.ka.ba/notes/two\n\nthe second\n");
    if (checkout) writeFileSync(join(dir, "pnpm-workspace.yaml"), "packages: []\n");
    process.env["LAR_ROOT"] = join(root, "lar");
    process.env["LAR_BAGS"] = join(dir, "bags");
    return dir;
  }

  /** The live doors with the vessel-side reads answered here: the seat, the faces, and every write door refusing. */
  async function doors(seat: { writeSlot: "working" | "personal" | null; bound: boolean }, waves: MirrorWave[] = []): Promise<MirrorDoors> {
    const { LIVE_MIRROR_DOORS } = await import("../src/seed-mirrors.js");
    const refuse = (name: string) => async () => { throw new Error(`${name} must not run`); };
    return {
      ...LIVE_MIRROR_DOORS,
      faces: async () => [],
      heldSlugs: async () => new Set<string>(),
      benchSeat: async () => seat,
      lay: async (wave, apply) => { waves.push(wave); return LIVE_MIRROR_DOORS.lay(wave, false).then((r) => (apply ? { ...r, landed: r.planned } : r)); },
      mintBag: refuse("mintBag"), kahuaLift: refuse("kahuaLift"), landShares: refuse("landShares"),
      shareEntries: () => [{ kind: "wiki", slug: "shared", owner: "someone" } as never],
    };
  }

  it("RED (owner gate): worn face \"me\", sourced notes unbound, a share entry naming another owner: the lag never offers its working layer", async () => {
    const { readHouseLag } = await import("../src/commands/lay.js");
    corpus(true);
    const base = await doors({ writeSlot: null, bound: false });
    const owned: MirrorDoors = {
      ...base,
      faces: async () => [{ handleIndex: 1, petname: "me", relation: "f".repeat(64), handle: null, seat: false, chair: null, kahua: [], mounted: true }],
      shareEntries: () => [{ kind: "wiki", slug: "notes", owner: "someone-else" } as never],
    };
    const lag = await readHouseLag(owned);
    expect(lag.benches[0]).toMatchObject({ slug: "notes", mounts: false, why: expect.stringMatching(/someone-else/) });
  });

  it("RED: the lag reads the working layer behind wikis/ and whether the worn face mounts it", async () => {
    const { readHouseLag } = await import("../src/commands/lay.js");
    const dir = corpus(true);
    const lag = await readHouseLag(await doors({ writeSlot: "working", bound: true }));
    expect(lag).toEqual({ wikis: join(dir, "wikis"), benchLag: 1, benches: [{ slug: "notes", toBag: "lar:///ha.ka.ba/wikis/notes/working", planned: ["lar:///ha.ka.ba/notes/two"], mounts: true }] });
    const sealed = await readHouseLag(await doors({ writeSlot: null, bound: true }));
    expect(sealed.benches[0]).toMatchObject({ slug: "notes", mounts: false, why: expect.stringMatching(/no writer's seat/) });
  });

  it("RED: `vessel lay lag=true json=true` answers the reading as one JSON line and writes nothing", async () => {
    const { cmdLay } = await import("../src/commands/lay.js");
    corpus(true);
    const waves: MirrorWave[] = [];
    const written: string[] = [];
    const write = process.stdout.write;
    process.stdout.write = ((chunk: unknown) => { written.push(String(chunk)); return true; }) as typeof process.stdout.write;
    try {
      expect(await cmdLay({ command: "vessel", positional: [], options: {}, flags: { lag: true, json: true } } as unknown as ParsedArgs, await doors({ writeSlot: "working", bound: true }, waves))).toBe(0);
    } finally { process.stdout.write = write; }
    const answer = JSON.parse(written.join("").trim().split("\n").at(-1)!) as { ok: boolean; data: HouseLag };
    expect(answer).toMatchObject({ ok: true, data: { benchLag: 1 } });
    expect(waves.every((w) => w.toBag === "lar:///ha.ka.ba/wikis/notes/working")).toBe(true);
  });
});
