/**
 * house-ask.test.ts — ONE DOOR PER PROCESS: a line's bind and help's render ask the house on one door.
 *
 * A host-run line (no vessel socket on this disk) opens the record road's door once and holds it as its own dial, naming the
 * container house's DID as a value; the bind (`call`, bind alone) and the render (`wiki-render`) both ride it, and nothing in
 * this process moves. A house standing down answers nothing. Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L1
 */
import { afterEach, describe, expect, test, vi } from "vitest";

const h = vi.hoisted(() => ({
  calls: [] as Array<{ verb: string; args: Record<string, unknown>; by: string; dial: unknown }>,
  opened: 0, seated: [] as unknown[], identity: [] as string[],
  house: true, reason: "param-unknown" as string | null,
}));
vi.mock("../src/local-connector.js", async (orig) => ({ ...(await orig<typeof import("../src/local-connector.js")>()), udsSocketPresent: () => false }));
vi.mock("../src/thin-call.js", async (orig) => ({
  ...(await orig<typeof import("../src/thin-call.js")>()),
  hostDoorInput: (argv: readonly string[]) => (h.house ? { argv, composeFile: "/c.yml", house: "/house", env: process.env } : null),
  openDoor: async () => { h.opened++; return { door: { how: { command: "true", args: [], env: {} }, probe: {} } }; },
}));
vi.mock("../src/vessel-dial.js", async (orig) => ({
  ...(await orig<typeof import("../src/vessel-dial.js")>()),
  relayDial: () => "the-door's-dial",
  seatDial: (d: unknown) => { h.seated.push(d); },
}));
vi.mock("@lararium/node/door", async (orig) => ({
  ...(await orig<typeof import("@lararium/node/door")>()),
  readVesselDid: (dir: string) => { h.identity.push(dir); return "0x" + "cd".repeat(32); },
}));
vi.mock("../src/verb-call.js", async (orig) => ({
  ...(await orig<typeof import("../src/verb-call.js")>()),
  runVerb: async (verb: string, args: Record<string, unknown>, by: string, opts: { dial?: unknown } = {}) => {
    h.calls.push({ verb, args, by, dial: opts.dial });
    if (verb === "wiki-render") return { status: "done", requestId: "r", results: { summary: { ok: true, output: { text: "lares repo read — rendered" } } } };
    const said = `${h.reason}: repo read takes no param "zz"; cure: lares help repo`;
    return h.reason === null
      ? { status: "done", requestId: "r", results: { summary: { ok: true, output: { bound: true } } } }
      : { status: "error", requestId: "r", refusal: { reason: h.reason }, errorMessage: said, results: { summary: { ok: false, error: said } } };
  },
}));

// The suites' setup seat loaded these modules ahead of the mocks above; each test reads them fresh, so the mocks stand under them.
const fresh = async () => {
  vi.resetModules();
  return {
    vesselBinder: (await import("../src/line-bind.js")).vesselBinder,
    renderSpan: (await import("../src/command-help.js")).renderSpan,
    callWalk: (await import("../src/call-walk.js")).callWalk,
  };
};

afterEach(() => { h.calls.length = 0; h.opened = 0; h.seated.length = 0; h.identity.length = 0; h.house = true; h.reason = "param-unknown"; });

describe("one door per process", () => {
  test("RED: a typo'd param on a host line refuses by name, the bind alone asked on the door's dial as the container house", async () => {
    const { vesselBinder } = await fresh();
    const said = await vesselBinder(["repo", "read"], { zz: "1" });
    expect(said).toMatchObject({ code: "param-unknown" });
    expect(said?.message).toContain("cure: lares help repo");
    expect(h.calls).toEqual([{ verb: "call", args: { words: ["repo", "read"], params: { zz: "1" }, surface: "cli", bind: true }, by: "0x" + "cd".repeat(32), dial: "the-door's-dial" }]);
    expect(h.identity).toEqual(["/house/hearth/identity"]);
  });

  test("RED: help's render and the bind ride ONE door, opened once; nothing in this process moves", async () => {
    const { vesselBinder, renderSpan, callWalk } = await fresh();
    const env = { ...process.env };
    const from = callWalk.from;
    expect(await renderSpan("<<x>>")).toEqual({ ok: true, text: "lares repo read — rendered" });
    await vesselBinder(["repo", "read"], { zz: "1" });
    expect(h.opened).toBe(1);
    expect(h.calls.map((c) => [c.verb, c.dial])).toEqual([["wiki-render", "the-door's-dial"], ["call", "the-door's-dial"]]);
    expect(h.seated).toEqual([]);
    expect(process.env).toEqual(env);
    expect(callWalk.from).toBe(from);
  });

  test("CONTROL: a house standing down answers nothing: the handler runs, help names the dark", async () => {
    h.house = false;
    const { vesselBinder, renderSpan } = await fresh();
    expect(await vesselBinder(["repo", "read"], { zz: "1" })).toBeNull();
    expect(await renderSpan("<<x>>")).toEqual({ ok: false, reason: "no house answers" });
    expect(h.calls).toEqual([]);
  });

  test("CONTROL: a line that binds, or a refusal outside the stops, lets the handler run", async () => {
    const { vesselBinder } = await fresh();
    h.reason = null;
    expect(await vesselBinder(["repo", "read"], { branch: "x" })).toBeNull();
    h.reason = "call-unrouted";
    expect(await vesselBinder(["ddate"], { zz: "1" })).toBeNull();
  });
});
