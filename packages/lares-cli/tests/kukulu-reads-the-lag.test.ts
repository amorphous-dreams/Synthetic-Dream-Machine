/**
 * kukulu-reads-the-lag — the vessel's `lares vessel lay lag=true` reads the gaps off disk and the worn face's seats, writing
 * nothing, and names the floor's drift beside them (`floorDrift`, its own field). The kūkulu itself reads no lag and follows no
 * canon since the floor landed (floor-design §1; `kukulu-names-the-seed.test.ts` holds its seed line); the drift rows burn at C4.
 *
 * The vessel half runs over a scratch LAR_ROOT (LAR_BAGS set per test, never globally).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HouseLag } from "../src/commands/lay.js";
import type { ParsedArgs } from "../src/parse-args.js";
import type { MirrorDoors, MirrorWave } from "../src/seed-mirrors.js";

vi.mock("../src/commands/act.js", () => ({ cmdAct: vi.fn(async () => 0) }));
vi.mock("../src/commands/ingest.js", async (orig) => ({ ...(await orig<typeof import("../src/commands/ingest.js")>()), cmdIngest: vi.fn(async () => 0) }));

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
      shareRows: () => [{ kind: "wiki", slug: "shared", owner: "someone" } as never],
    };
  }

  it("RED (owner gate): worn face \"me\", sourced notes unbound, a share row naming another owner: the lag never offers its working layer", async () => {
    const { readHouseLag } = await import("../src/commands/lay.js");
    corpus(true);
    const base = await doors({ writeSlot: null, bound: false });
    const owned: MirrorDoors = {
      ...base,
      faces: async () => [{ handleIndex: 1, petname: "me", relation: "f".repeat(64), handle: null, seat: false, chair: null, kahua: [], mounted: true }],
      shareRows: () => [{ kind: "wiki", slug: "notes", owner: "someone-else" } as never],
    };
    const lag = await readHouseLag(owned);
    expect(lag.benches[0]).toMatchObject({ slug: "notes", mounts: false, why: expect.stringMatching(/someone-else/) });
  });

  it("RED: the lag reads canon behind the source, the working layer behind wikis/, and whether the worn face mounts it; CONTROL: no checkout reads checkout false", async () => {
    const { readHouseLag } = await import("../src/commands/lay.js");
    const dir = corpus(true);
    const lag = await readHouseLag(await doors({ writeSlot: "working", bound: true }));
    expect(lag).toMatchObject({ source: join(dir, "bags"), checkout: true, lag: 1, wikis: join(dir, "wikis"), benchLag: 1 });
    expect(lag.holdings).toEqual([{ holding: "notes", toBag: "lar:///ha.ka.ba/bags/notes", new: ["lar:///ha.ka.ba/notes/one"], changed: [] }]);
    expect(lag.benches).toEqual([{ slug: "notes", toBag: "lar:///ha.ka.ba/wikis/notes/working", planned: ["lar:///ha.ka.ba/notes/two"], mounts: true }]);
    const sealed = await readHouseLag(await doors({ writeSlot: null, bound: true }));
    expect(sealed.benches[0]).toMatchObject({ slug: "notes", mounts: false, why: expect.stringMatching(/no writer's seat/) });
    rmSync(join(dir, "pnpm-workspace.yaml"));
    expect(await readHouseLag(await doors({ writeSlot: "working", bound: true }))).toMatchObject({ checkout: false });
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
    expect(answer).toMatchObject({ ok: true, data: { checkout: true, lag: 1, benchLag: 1 } });
    const { cmdIngest } = await import("../src/commands/ingest.js");
    expect(cmdIngest).not.toHaveBeenCalled();
  });

  it("RED: `vessel lay lag=true json=true` names the floor's drift as its own field, never folded into lag; CONTROL: an unread drift reads null, not zero", async () => {
    const { cmdLay } = await import("../src/commands/lay.js");
    corpus(true);
    const CREST = "lar:///ha.ka.ba/lararium/mesh/wave-crest";
    const drift = { manifest: "f".repeat(64), count: 1, carriers: [CREST], slugs: [{ slug: "lararium", missing: [CREST], older: [] }], unread: [] };
    const answer = async (read: () => Promise<unknown>): Promise<{ ok: boolean; data: HouseLag & { floorDrift: unknown } }> => {
      const written: string[] = [];
      const write = process.stdout.write;
      process.stdout.write = ((chunk: unknown) => { written.push(String(chunk)); return true; }) as typeof process.stdout.write;
      try {
        expect(await cmdLay({ command: "vessel", positional: [], options: {}, flags: { lag: true, json: true } } as unknown as ParsedArgs, await doors({ writeSlot: "working", bound: true }), read as never)).toBe(0);
      } finally { process.stdout.write = write; }
      return JSON.parse(written.join("").trim().split("\n").at(-1)!) as { ok: boolean; data: HouseLag & { floorDrift: unknown } };
    };
    const read = await answer(async () => ({ drift }));
    expect(read.data).toMatchObject({ lag: 1, floorDrift: drift });
    expect(read.data).not.toHaveProperty("floorDriftWhy");
    const unread = await answer(async () => ({ drift: null, why: "no standing vessel answers the floor read" }));
    expect(unread.data).toMatchObject({ lag: 1, floorDriftWhy: "no standing vessel answers the floor read" });
    expect(unread.data).toHaveProperty("floorDrift", null);
    const thrown = await answer(async () => { throw new Error("the socket went"); });
    expect(thrown.data).toMatchObject({ floorDrift: null, floorDriftWhy: "the floor read faulted: the socket went" });
  });

  it("RED: the human lag names the floor's drift on its own line, by carrier; CONTROL: an unread drift says so", async () => {
    const { cmdLay } = await import("../src/commands/lay.js");
    corpus(true);
    const CREST = "lar:///ha.ka.ba/lararium/mesh/wave-crest";
    const human = async (read: () => Promise<unknown>): Promise<string[]> => {
      const out: string[] = [];
      const log = console.log;
      console.log = (...a: unknown[]) => { out.push(a.map(String).join(" ")); };
      try {
        expect(await cmdLay({ command: "vessel", positional: [], options: {}, flags: { lag: true, json: false } } as unknown as ParsedArgs, await doors({ writeSlot: "working", bound: true }), read as never)).toBe(0);
      } finally { console.log = log; }
      return out;
    };
    const lines = await human(async () => ({ drift: { manifest: "f".repeat(64), count: 1, carriers: [CREST], slugs: [{ slug: "lararium", missing: [CREST], older: [] }], unread: [] } }));
    expect(lines.some((l) => /^lay: canon lags .* by 1 carrier\(s\)/.test(l))).toBe(true);
    expect(lines).toContain("floor: the floor this vessel serves trails live canon by 1 carrier(s) · lararium 1 missing, 0 older");
    expect(lines).toContain(`  missing: ${CREST}`);
    expect(await human(async () => ({ drift: null, why: "no standing vessel answers the floor read" }))).toContain("floor: drift unread (no standing vessel answers the floor read)");
  });
});
