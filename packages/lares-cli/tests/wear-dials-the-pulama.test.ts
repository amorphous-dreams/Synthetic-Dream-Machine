/**
 * wear-dials-the-pulama — `lares wear` at a vessel whose custody a pūlama holds, the vessel holding no key: it gathers no
 * credential, reads the door first, sends an unlock frame that carries none, and names the pūlama and what it waits on. A
 * vessel holding no key and no pūlama refuses `custody-locked` and sends nothing.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let prompts = 0;
vi.mock("../src/prompt-secret.js", () => {
  const asked = (): Promise<string> => { prompts += 1; return Promise.resolve("a-route-nobody-should-be-asked-for"); };
  return { canPromptSecret: () => true, promptLine: asked, promptSecret: asked, promptSecretConfirmed: asked };
});

const frames: Array<Record<string, unknown>> = [];
let door: (frame: Record<string, unknown>) => Record<string, unknown> | null = () => null;
vi.mock("../src/custody-door.js", async (real) => ({
  ...(await real<typeof import("../src/custody-door.js")>()),
  sendCustodyFrame: async (frame: Record<string, unknown>) => { frames.push(frame); return door(frame); },
}));
vi.mock("../src/local-connector.js", async (real) => ({ ...(await real<typeof import("../src/local-connector.js")>()), udsAlive: async () => true }));

import { parseArgs } from "../src/parse-args.js";

let cmdWear: typeof import("../src/commands/wear.js").cmdWear;
let PULAMA_PROBE: typeof import("../src/commands/wear.js").PULAMA_PROBE;
beforeAll(async () => {
  vi.resetModules();
  ({ cmdWear, PULAMA_PROBE } = await import("../src/commands/wear.js"));
  // The probe's waits run at once here: a suite waits on no clock.
  PULAMA_PROBE.waitMs = 0;
});

let out: string[];
let root: string;
// Every HOME here stands under the scratch root, so the surface env file a pūlama reading looks for never names the real one.
const PULAMA_KEYS = ["HOME", "LARES_PULAMA", "LAR_PULAMA_SOCKET"] as const;
let priorEnv: Record<string, string | undefined>;
beforeEach(() => {
  prompts = 0; frames.length = 0; out = [];
  root = mkdtempSync(join(tmpdir(), "wear-pulama-"));
  process.env["LAR_ROOT"] = root;
  priorEnv = Object.fromEntries(PULAMA_KEYS.map((k) => [k, process.env[k]]));
  process.env["HOME"] = join(root, "operator");
  delete process.env["LARES_PULAMA"];
  delete process.env["LAR_PULAMA_SOCKET"];
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { out.push(a.join(" ")); });
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { out.push(a.join(" ")); });
  vi.spyOn(process.stdout, "write").mockImplementation((c) => { out.push(String(c)); return true; });
});
afterEach(() => {
  vi.restoreAllMocks(); delete process.env["LAR_ROOT"];
  for (const k of PULAMA_KEYS) { if (priorEnv[k] === undefined) delete process.env[k]; else process.env[k] = priorEnv[k]; }
  rmSync(root, { recursive: true, force: true });
});

const custody = (pulama?: { session: boolean; waits: string | null }) => ({ op: "custody", unlocked: pulama?.session === true, slot: null, attemptsLeft: 0, standing: "herm", ...(pulama ? { pulama } : {}) });
const run = (...argv: string[]): Promise<number> => cmdWear(parseArgs(["wear", ...argv, "json=true"]));
const answer = (): { ok: boolean; data?: Record<string, unknown>; error?: { code: string; message: string } } => JSON.parse(out.join("").trim().split("\n").at(-1) ?? "{}");

describe("RED wear-dials-the-pulama (the command)", () => {
  it("asks for no method, no passphrase and no pin; sends an unlock with no credential; refuses naming the pūlama and what it waits on", async () => {
    door = (frame) => frame["op"] === "custody" ? custody({ session: false, waits: "kukulu-unvouched" })
      : { op: "unlock", reading: "pulama-waits", held: false, standing: "herm", pulama: { session: false, waits: "kukulu-unvouched" } };
    expect(await run()).toBe(1);
    expect(prompts).toBe(0);
    expect(frames).toEqual([{ op: "custody" }, { op: "unlock" }]);
    const a = answer();
    expect(a.ok).toBe(false);
    expect(a.error?.code).toBe("pulama-waits");
    expect(a.error?.message).toMatch(/custody rests with a pūlama/);
    expect(a.error?.message).toMatch(/kukulu-unvouched/);
    expect(a.error?.message).toMatch(/lares rite kukulu/);
    expect(a.error?.message).toMatch(/No route typed here opens it/);
  });

  it("an unlit pūlama names the hand that lights it; an unreachable one names the raise; a named face changes nothing; none asks a route", async () => {
    for (const [waits, hint, flags] of [["pulama-locked", /your route once on a terminal/, []], ["pulama-unreachable", /lares up`/, []], ["pulama-locked", /your route once on a terminal/, ["0"]]] as const) {
      frames.length = 0; out.length = 0;
      door = (frame) => frame["op"] === "custody" ? custody({ session: false, waits }) : { op: "unlock", reading: "pulama-waits", held: false, standing: "herm", pulama: { session: false, waits } };
      expect(await run(...flags)).toBe(1);
      expect(prompts, waits).toBe(0);
      expect(frames[1]).toEqual({ op: "unlock" });
      expect(answer().error?.code).toBe("pulama-waits");
      expect(answer().error?.message).toMatch(hint);
      expect(answer().error?.message).toContain(waits);
    }
  });

  it("wear-names-the-refused-composition: the unlock frame reads no answer and a second probe names `composition-refused`; the answer names it and the vessel's log", async () => {
    let probes = 0;
    door = (frame) => frame["op"] === "custody"
      ? custody(++probes === 1 ? { session: false, waits: "pulama-image-unadmitted" } : { session: false, waits: "composition-refused" })
      : null;
    expect(await run()).toBe(1);
    expect(prompts).toBe(0);
    expect(frames).toEqual([{ op: "custody" }, { op: "unlock" }, { op: "custody" }]);
    const a = answer();
    expect(a.error?.code).toBe("pulama-waits");
    expect(a.error?.message).toContain("composition-refused");
    expect(a.error?.message).toMatch(/the sovereign composition refused/);
  });

  it("RED probe-waits-out-the-recomposition: the unlock frame reads no answer while the vessel recomposes; the probe waits out the gap (no socket, then `composing` with the session still standing) and names `composition-refused` once the dial settles", async () => {
    let probes = 0;
    door = (frame) => {
      if (frame["op"] !== "custody") return null;
      probes += 1;
      if (probes === 1) return custody({ session: false, waits: "pulama-image-unadmitted" });
      // THE GAP: the composition tore down (no socket answers), then the floor stands while the dial still runs.
      if (probes === 2) return null;
      if (probes === 3) return { ...custody({ session: true, waits: null }), composing: true };
      return { ...custody({ session: false, waits: "composition-refused" }), composing: false };
    };
    expect(await run()).toBe(1);
    expect(prompts).toBe(0);
    expect(frames).toEqual([{ op: "custody" }, { op: "unlock" }, { op: "custody" }, { op: "custody" }, { op: "custody" }]);
    expect(answer().error?.code).toBe("pulama-waits");
    expect(answer().error?.message).toContain("composition-refused");
  });

  it("a pūlama that serves the vessel answers standing, with no route asked", async () => {
    door = (frame) => frame["op"] === "custody" ? custody({ session: false, waits: "pulama-locked" })
      : { op: "unlock", reading: "opens", held: true, standing: "hearth", pulama: { session: true, waits: null } };
    expect(await run()).toBe(0);
    expect(prompts).toBe(0);
    expect(answer()).toMatchObject({ ok: true, data: { reading: "opens", standing: "hearth" } });
  });

  it("a pūlama that serves the vessel, then a named face: the dial lands and the wear frame follows it", async () => {
    door = (frame) => frame["op"] === "custody" ? custody({ session: false, waits: "pulama-locked" })
      : frame["op"] === "unlock" ? { op: "unlock", reading: "opens", held: true, standing: "hearth", pulama: { session: true, waits: null } }
      : { op: "wear", status: "ok", face: 1, standing: "hearth" };
    await run("1");
    expect(prompts).toBe(0);
    expect(frames.slice(0, 2)).toEqual([{ op: "custody" }, { op: "unlock" }]);
    expect(frames.some((f) => f["op"] === "wear" && f["face"] === 1)).toBe(true);
  });

  it("CONTROL wear-refuses-a-locked-vessel-with-no-pulama: custody-locked, no unlock frame sent, no route asked", async () => {
    door = (frame) => frame["op"] === "custody" ? custody() : null;
    expect(await run()).toBe(1);
    expect(prompts).toBe(0);
    expect(frames).toEqual([{ op: "custody" }]);
    expect(answer().error?.code).toBe("custody-locked");
    expect(answer().error?.message).toMatch(/lares found/);
  });

  it("CONTROL wear-refuses-an-unread-door: no vessel answers, nothing gets asked or sent beyond the probe", async () => {
    door = () => null;
    expect(await run()).toBe(1);
    expect(prompts).toBe(0);
    expect(frames).toEqual([{ op: "custody" }]);
    expect(answer().error?.code).toBe("daemon-unreachable");
  });
});
