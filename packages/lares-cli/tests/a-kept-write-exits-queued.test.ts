/**
 * a-kept-write-exits-queued — a house that judged nothing (a face closing, a vessel stopping) asks a write to wait. The outbox keeps it
 * and the line exits `queued`, so no caller marks finished work refused; a write the house judged exits as the refusal it met.
 */
import { createServer } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { standingPath } from "@lararium/mesh/rendezvous-path";
import { cmdCall } from "../src/commands/call.js";
import { larDataDir } from "../src/env.js";
import { udsSocketPath } from "../src/local-connector.js";
import { listOutbox } from "../src/outbox.js";
import { exitFor } from "../src/render.js";

const undo: (() => void)[] = [];
const PLACE = `0x${"a".repeat(64)}`;
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); for (const u of undo.splice(0)) u(); });

/** One put through a played door that refuses each call by `refusal`, over an outbox of its own. */
async function putAgainst(refusal: string): Promise<number> {
  const house = mkdtempSync(join(tmpdir(), "kept-write-"));
  vi.stubEnv("LAR_ROOT", house);
  const socket = udsSocketPath();
  mkdirSync(dirname(socket), { recursive: true });
  const server = createServer((c) => {
    let buf = "";
    c.setEncoding("utf8").on("data", (chunk: string) => {
      buf += chunk;
      for (let nl = buf.indexOf("\n"); nl !== -1; nl = buf.indexOf("\n")) {
        const line = JSON.parse(buf.slice(0, nl)) as Record<string, unknown>;
        buf = buf.slice(nl + 1);
        c.write(JSON.stringify({ requestId: line["requestId"], status: "error", errorMessage: `${refusal}: the played door says so`, refusal: { reason: refusal } }) + "\n");
      }
    }).on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(socket, resolve));
  const marker = standingPath({ root: larDataDir(), uid: process.getuid?.() ?? 0 });
  writeFileSync(marker, JSON.stringify({ place: PLACE }));
  undo.push(() => { server.close(); rmSync(marker, { force: true }); rmSync(house, { recursive: true, force: true }); });
  vi.stubEnv("LARES_OUTBOX", join(house, "outbox"));
  vi.stubEnv("LARES_SUMMONED", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  return cmdCall({ command: "put", positional: ["title=Room 4", "text=hello"], options: {}, flags: {} });
}

it("a write a closing face put off waits in the outbox, and its line exits queued", async () => {
  expect(await putAgainst("face-closing")).toBe(exitFor("queued"));
  expect(listOutbox()).toHaveLength(1);
});

it("a write the house judged leaves nothing waiting, and its line exits as the refusal", async () => {
  expect(await putAgainst("cap-denied")).not.toBe(exitFor("queued"));
  expect(listOutbox()).toHaveLength(0);
});
