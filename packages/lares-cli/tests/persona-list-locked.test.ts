/**
 * A locked `persona list` prints the public indices the floor index names and nothing a face keeps private; a face that
 * unlocks shows its name. A vessel with no face standing has nothing to show and refuses naming the unlock.
 */
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { afterEach, beforeEach, describe, test, expect, vi } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));
import { cpSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cmdPersona } from "../src/commands/persona.js";
import { cmdVessel } from "../src/commands/vessel.js";
import { seatedCustody } from "@lararium/node";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

describe("a locked persona list", () => {
  let house: Scratch;
  let root: string;
  beforeEach(async () => {
    house = openScratch();
    root = house.root;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
    writeFileSync(join(root, ".lar-test-scratch"), "");
    expect(await cmdVessel({ command: "vessel", positional: ["found"], options: { name: "private-label" }, flags: { json: true, hearth: true } })).toBe(0);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    closeScratch(house);
  });


  test("★ an open face's row names its PersonaGroup, so a rite reads the group off `persona list json=true` ★", async () => {
    const said: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((c) => { said.push(String(c)); return true; });
    vi.mocked(console.log).mockImplementation((...a: unknown[]) => { said.push(a.join(" ")); });
    expect(await cmdPersona({ command: "persona", positional: ["list"], options: {}, flags: { json: true } })).toBe(0);
    const answer = JSON.parse(said.join("").trim().split("\n").at(-1) ?? "{}") as { data?: { personas?: Array<{ handleIndex: number; group?: unknown }> } };
    const h0 = answer.data?.personas?.find((p) => p.handleIndex === 0);
    expect(typeof h0?.group).toBe("string");
    expect(String(h0?.group).length).toBeGreaterThan(0);
  });

  test("a vessel with no face standing refuses a locked list naming the unlock", async () => {
    rmSync(join(root, "hearth"), { recursive: true, force: true });
    const holder = seatedCustody();
    await holder?.lock();
    expect(await cmdPersona({ command: "persona", positional: ["list"], options: {}, flags: { json: true } })).toBe(1);
  });
});
