/**
 * WHERE A PERSON LOOKS, THE HOUSE SAYS WHO WAITS: a plain read names what this device waits for beside its answer or its refusal,
 * and a share says who opens the book now and who still waits.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { cmdCall } from "../src/commands/call.js";
import { readerLines } from "../src/commands/nexus.js";
import { udsSocketPath } from "../src/local-connector.js";
import { parseArgs } from "../src/parse-args.js";

vi.mock("../src/env.js", async (orig) => ({ ...(await orig<typeof import("../src/env.js")>()), vesselDid: async () => "0x" + "ab".repeat(32) }));
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test("a plain read says on stderr what this device waits for, when the page answers and when it refuses", async () => {
  const house = mkdtempSync(join(tmpdir(), "says-waits-")), waits = ["this device waits to be let in"];
  vi.stubEnv("LAR_ROOT", house); vi.stubEnv("LARES_HOUSE", ""); vi.stubEnv("LARES_OUTBOX", "");
  const answers: Record<string, unknown>[] = [
    { status: "done", results: { summary: { ok: true, output: { title: "x" } } }, waits },
    { status: "error", errorMessage: "which this island neither mounts nor reaches by access", waits },
    { status: "done", results: { summary: { ok: true, output: { title: "x" } } } }];
  const server = createServer((c) => { c.on("error", () => {}); c.once("data", (line) => c.end(JSON.stringify({ requestId: JSON.parse(String(line)).requestId, ...answers.shift() }) + "\n")); });
  const path = udsSocketPath(); mkdirSync(dirname(path), { recursive: true });
  await new Promise<void>((resolve) => server.listen(path, resolve));
  const said: string[] = [];
  vi.spyOn(console, "error").mockImplementation((line) => { said.push(String(line)); }); vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    for (const expected of [1, 1, 0]) { said.length = 0; await cmdCall(parseArgs(["get", "title=x"])); expect(said.filter((line) => line === waits[0]), said.join("\n")).toHaveLength(expected); }
  } finally { server.close(); rmSync(house, { recursive: true, force: true }); }
});

test("a share names its readers and those who wait, each with the next act, and says so when nobody reads yet", () => {
  const [ann, ben, cal] = ["a", "b", "c"].map((x) => x.repeat(64)) as [string, string, string];
  const lines = readerLines({ reads: [{ name: ann, writes: true }], waits: [{ name: ben, for: "seat" }, { name: cal, for: "card" }] });
  expect(lines).toHaveLength(3);
  expect(lines[0]).toContain(`${ann.slice(0, 16)}… (writes too)`);
  expect(lines[1]).toMatch(/waiting for a seat: b{16}…/);
  expect(lines[2]).toContain("accept-carriage");
  expect(readerLines({ reads: [], waits: [{ name: ben, for: "seat" }] })[0]).toBe("Nobody besides you can read it yet.");
  expect(readerLines({ reads: [], waits: [] })).toHaveLength(1);
  expect(readerLines(null)).toEqual([]);
});
