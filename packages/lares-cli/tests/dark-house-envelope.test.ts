/**
 * dark-house-envelope — every answer a dark or waking house gives carries `error.dark`, and a refusal a standing house speaks carries none.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { guardDoor, runDoor } from "../src/commands/door-call.js";
import { HouseStandsDown, VesselKeyAbsent } from "../src/env.js";
import { OutcomeUnknown, UdsUnreachable } from "../src/local-connector.js";
import { DaemonUnreachable } from "../src/verb-call.js";
import { readVerbOutcome } from "../src/verb-result.js";
import type { ParsedArgs } from "../src/parse-args.js";

const vessel = vi.hoisted(() => ({ answer: null as unknown }));
vi.mock("../src/env.js", async (original) => ({ ...await original<object>(), vesselDid: async () => "0x00" }));
vi.mock("../src/verb-call.js", async (original) => ({ ...await original<object>(), runVerb: async () => vessel.answer }));

const args = { command: "spirit", positional: ["om", "pueo"], options: {}, flags: { json: true } } as unknown as ParsedArgs;
afterEach(() => { vi.restoreAllMocks(); });

/** Run one door and read the envelope it printed. */
async function envelope(run: () => Promise<unknown>): Promise<{ exit: unknown; error: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  let exit: unknown;
  try { exit = await run(); } finally { out.mockRestore(); }
  return { exit, error: (JSON.parse(chunks.join("")) as { error: Record<string, unknown> }).error };
}
const thrown = (fault: Error) => envelope(() => guardDoor(args, "spirit om", async () => { throw fault; }));

describe("a door that met no standing house", () => {
  test.each([
    ["no daemon at the socket", new DaemonUnreachable("/tmp/x.sock"), 3],
    ["a socket that closed before the line left", new UdsUnreachable("closed"), 3],
    ["a root that shares a dark house's door", new HouseStandsDown("the house stands down"), 3],
    ["a socket that went before its answer", new OutcomeUnknown("wiki-render", "r1"), 6],
  ])("%s carries dark", async (_name, fault, exit) => {
    const said = await thrown(fault);
    expect(said.error["dark"]).toBe(true);
    expect(said.exit).toBe(exit);
  });

  test("the stood-down house's words name no act for this root to run", async () => {
    expect((await thrown(new HouseStandsDown("the house stands down"))).error["hint"]).toBeUndefined();
  });

  test.each([
    ["an unfounded root", new VesselKeyAbsent("no vessel key — run `lares found`")],
    ["a plain fault", new Error("the house stands down, say these words alone")],
  ])("%s carries none", async (_name, fault) => {
    expect((await thrown(fault)).error).not.toHaveProperty("dark");
  });
});

describe("a vessel that answers before it stands", () => {
  const refused = (reason: string) => ({ status: "error", requestId: "r", errorMessage: `${reason}: said`, refusal: { reason } }) as const;
  const door = (reason: string) => {
    vessel.answer = refused(reason);
    return envelope(() => runDoor(args, "spirit om", { verb: "wiki-render", args: {} }));
  };
  test.each(["recomposing", "vessel-composing", "vessel-waking"])("%s carries dark", (reason) => {
    expect(readVerbOutcome(refused(reason)).dark).toBe(true);
  });
  test.each(["cap-denied", "face-not-open", "wiki-unreached"])("%s speaks for the line", (reason) => {
    expect(readVerbOutcome(refused(reason)).dark).toBeUndefined();
  });
  test("the door prints it on the envelope", async () => {
    expect((await door("vessel-waking")).error["dark"]).toBe(true);
    expect((await door("cap-denied")).error).not.toHaveProperty("dark");
  });
});
