/**
 * local-connector-events — THE HELD CALL (lar:///clocks.yield.events). `invokeLocal` sends one keyed line and holds until the
 * vessel's correlated answer, a transport close, or the caller's own signal. No clock on this side ends it and no wait figure
 * rides the wire: a pending call survives any clock jump, and a close after admission throws `OutcomeUnknown` naming its id.
 */
import { createServer, type Socket } from "node:net";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { invokeLocal, OutcomeUnknown, udsSocketPath } from "../src/local-connector.js";

const houses: string[] = [];
afterEach(() => { vi.useRealTimers(); for (const h of houses.splice(0)) rmSync(h, { recursive: true, force: true }); });

/** A vessel on a scratch house's socket that hands each line to `took` and keeps the connection for the test to answer or drop. */
async function vessel() {
  const house = mkdtempSync(join(tmpdir(), "held-call-"));
  houses.push(house);
  const socket = udsSocketPath(house);
  mkdirSync(dirname(socket), { recursive: true });
  const lines: Array<{ line: Record<string, unknown>; conn: Socket }> = [];
  const waiters: Array<() => void> = [];
  const server = createServer((c) => {
    c.setEncoding("utf8");
    let buf = "";
    c.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      lines.push({ line: JSON.parse(buf.slice(0, nl)) as Record<string, unknown>, conn: c });
      for (const wake of waiters.splice(0)) wake();
    });
    c.on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(socket, resolve));
  const took = (n: number): Promise<void> => (lines.length >= n ? Promise.resolve() : new Promise((resolve) => { waiters.push(() => { if (lines.length >= n) resolve(); }); }));
  return { house, lines, took, close: () => { for (const { conn } of lines) conn.destroy(); server.close(); } };
}

describe("the held call", () => {
  test("a pending call survives a clock jump far past any old budget, then settles on the vessel's answer", async () => {
    const v = await vessel();
    try {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
      let settled = false;
      const call = invokeLocal("tiddler-get", { title: "x" }, "did:key:z", { dataDir: v.house });
      void call.then(() => { settled = true; }, () => { settled = true; });
      await v.took(1);
      vi.setSystemTime(Date.now() + 1e12);
      await vi.advanceTimersByTimeAsync(1e9);
      vi.setSystemTime(0);
      await vi.advanceTimersByTimeAsync(1e9);
      expect(settled).toBe(false);
      const { line, conn } = v.lines[0]!;
      expect(line["timeoutMs"]).toBeUndefined();
      conn.end(JSON.stringify({ status: "done", requestId: line["requestId"] }) + "\n");
      await expect(call).resolves.toMatchObject({ status: "done", requestId: line["requestId"] });
    } finally { v.close(); }
  });

  test("a close after admission throws OutcomeUnknown with the request id, and sends nothing more", async () => {
    const v = await vessel();
    try {
      const call = invokeLocal("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house, requestId: "req-held" });
      await v.took(1);
      v.lines[0]!.conn.destroy();
      const err = await call.catch((e: unknown) => e);
      expect(err).toBeInstanceOf(OutcomeUnknown);
      expect((err as OutcomeUnknown).requestId).toBe("req-held");
      expect((err as OutcomeUnknown).message).toContain("`lares vessel request req-held`");
      expect(v.lines).toHaveLength(1);
    } finally { v.close(); }
  });

  test("the caller's own signal withdraws the held call and closes its socket", async () => {
    const v = await vessel();
    try {
      const abort = new AbortController();
      const call = invokeLocal("filter-watch", {}, "did:key:z", { dataDir: v.house, signal: abort.signal });
      await v.took(1);
      const closed = new Promise<void>((resolve) => v.lines[0]!.conn.once("close", () => resolve()));
      abort.abort();
      await expect(call).rejects.toThrow(/aborted by its own caller/);
      await closed;
    } finally { v.close(); }
  });
});
