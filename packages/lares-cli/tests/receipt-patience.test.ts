/**
 * receipt-patience.test.ts — `queryReceipt`/`cancelRequest` wait on the vessel's own word, never a clock.
 *
 * A frozen or wedged vessel that accepted the connection but never answers a `{op:"receipt"}`/`{op:"cancel"}` line leaves
 * the read open (unknown means wait): no span turns its silence into `unanswered`, and the caller, a person or a spirit,
 * may interrupt. This suite stands a bare listener that accepts the connection and never writes a byte back (the
 * frozen-peer shape): the read stays pending through many turns of the loop, and the peer's own CLOSE (an event) ends it
 * as `{state:"unanswered"}`.
 *
 * CONTROL: a listener that answers promptly still reads its real answer, and an absent socket rejects at once.
 */
import { describe, test, expect, afterEach, vi } from "vitest";
import { createServer, type Server } from "node:net";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rendezvousPath } from "@lararium/mesh/rendezvous-path";
import { queryReceipt, cancelRequest } from "../src/local-connector.js";

let dir: string;
let server: Server | undefined;
let liveSockets: Set<{ destroy: () => void }> = new Set();

afterEach(async () => {
  for (const s of liveSockets) { try { s.destroy(); } catch { /* already gone */ } }
  liveSockets = new Set();
  if (server) { await new Promise<void>((r) => server!.close(() => r())); server = undefined; }
  if (dir) rmSync(dir, { recursive: true, force: true });
});

function freshDataDir(): string {
  dir = mkdtempSync(join(tmpdir(), "receipt-patience-"));
  mkdirSync(dir, { recursive: true });
  return dir;
}

function socketPathFor(dataDir: string): string {
  return rendezvousPath({ root: dataDir, uid: process.getuid?.() ?? 0 });
}

/** A listener that accepts the connection and then never writes a byte back — frozen/wedged. Tracks
 *  its own live sockets so teardown can destroy them explicitly rather than wait on the client's own
 *  RST to propagate before `server.close()`'s callback is allowed to fire. */
async function standFrozenListener(socketPath: string): Promise<Server> {
  const srv = createServer((sock) => {
    liveSockets.add(sock);
    sock.on("error", () => { /* caller destroyed us — expected */ });
    sock.on("close", () => { liveSockets.delete(sock); });
  });
  await new Promise<void>((resolve, reject) => { srv.once("error", reject); srv.listen(socketPath, resolve); });
  return srv;
}

/** A listener that answers `{requestId, state:"done"}` the instant a line arrives. */
async function standPromptListener(socketPath: string): Promise<Server> {
  const srv = createServer((sock) => {
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("data", (c: string) => {
      buf += c;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      const req = JSON.parse(buf.slice(0, nl)) as { requestId: string };
      sock.end(JSON.stringify({ requestId: req.requestId, state: "done", results: { ok: true } }) + "\n");
    });
  });
  await new Promise<void>((resolve, reject) => { srv.once("error", reject); srv.listen(socketPath, resolve); });
  return srv;
}

const turns = async (n = 50): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((r) => setImmediate(r)); };

describe("queryReceipt / cancelRequest — the vessel's own word ends the read", () => {
  test("a frozen peer leaves the read pending; the peer's close resolves `unanswered`", async () => {
    const dataDir = freshDataDir();
    server = await standFrozenListener(socketPathFor(dataDir));
    let settled = false;
    const read = queryReceipt("req-frozen-1", { dataDir }).then((a) => { settled = true; return a; });
    await vi.waitFor(() => expect(liveSockets.size).toBe(1));
    await turns();
    expect(settled).toBe(false);
    for (const s of liveSockets) s.destroy();   // the peer's own close is the event
    expect(await read).toEqual({ requestId: "req-frozen-1", state: "unanswered" });
  });

  test("cancelRequest waits on the same word over a frozen peer", async () => {
    const dataDir = freshDataDir();
    server = await standFrozenListener(socketPathFor(dataDir));
    let settled = false;
    const read = cancelRequest("req-frozen-2", { dataDir }).then((a) => { settled = true; return a; });
    await vi.waitFor(() => expect(liveSockets.size).toBe(1));
    await turns();
    expect(settled).toBe(false);
    for (const s of liveSockets) s.destroy();
    expect(await read).toEqual({ requestId: "req-frozen-2", state: "unanswered" });
  });

  test("CONTROL — a peer that answers PROMPTLY reads its real answer", async () => {
    const dataDir = freshDataDir();
    server = await standPromptListener(socketPathFor(dataDir));
    expect(await queryReceipt("req-prompt-1", { dataDir })).toEqual({ requestId: "req-prompt-1", state: "done", results: { ok: true } });
  });

  test("CONTROL — with no listener at all, the call rejects (UdsUnreachable) at once", async () => {
    const dataDir = freshDataDir(); // never stood a listener
    await expect(queryReceipt("req-absent", { dataDir })).rejects.toThrow();
  });
});
