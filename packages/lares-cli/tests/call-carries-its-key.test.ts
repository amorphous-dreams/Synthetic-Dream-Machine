/**
 * call-carries-its-key — ONE KEY NAMES ONE INVOCATION (yin-collapse decision 1). The client mints the request id once per call
 * and carries it through the re-send its expired wait makes, so the vessel's ask book answers the first outcome (or joins the
 * running ask) and never runs the call a second time. Read or write, the rule reads the same: no receipt op, no read carve-out.
 */
import { createServer, type Socket } from "node:net";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { LocalWaitExpired, udsSocketPath } from "../src/local-connector.js";
import { runVerb, runVerbAsFace, verbFailure } from "../src/verb-call.js";

const houses: string[] = [];
afterEach(() => { for (const h of houses.splice(0)) rmSync(h, { recursive: true, force: true }); });

/** A vessel on a scratch house's socket: `answer(n, line)` replies to the n-th line, holds it (null), hangs up on it, or dies on it. */
async function vessel(answer: (n: number, line: Record<string, unknown>) => Record<string, unknown> | "hang-up" | "die" | null) {
  const house = mkdtempSync(join(tmpdir(), "key-carry-"));
  houses.push(house);
  const socket = udsSocketPath(house);
  mkdirSync(dirname(socket), { recursive: true });
  const lines: Record<string, unknown>[] = [];
  const held: Socket[] = [];
  const server = createServer((c) => {
    c.setEncoding("utf8");
    let buf = "";
    c.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      const line = JSON.parse(buf.slice(0, nl)) as Record<string, unknown>;
      lines.push(line);
      const reply = answer(lines.length, line);
      if (reply === null) held.push(c);
      else if (reply === "hang-up") c.end();
      else if (reply === "die") { server.close(); c.destroy(); }
      else c.end(JSON.stringify(reply) + "\n");
    });
    c.on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(socket, resolve));
  return { house, lines, close: () => { for (const c of held) c.destroy(); server.close(); } };
}

describe("a call carries its key through its re-send", () => {
  for (const verb of ["tiddler-put", "tiddler-get"]) {
    test(`${verb}: an expired unstated wait re-sends the same invocation under the same id, and hears the first outcome`, async () => {
      const v = await vessel((n, line) => (n === 1 ? null : { status: "done", requestId: line["requestId"], results: { r: 1 } }));
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      try {
        const asked = runVerb(verb, { title: "x" }, "did:key:z", { dataDir: v.house });
        while (v.lines.length < 1) await new Promise((r) => setImmediate(r));
        await vi.advanceTimersByTimeAsync(30_000);
        const out = await asked;
        expect(out.status).toBe("done");
        expect(v.lines).toHaveLength(2);
        expect(v.lines[1]!["requestId"]).toBe(v.lines[0]!["requestId"]);
        expect(v.lines[1]!["verb"]).toBe(verb);
        expect(v.lines[1]!["op"]).toBeUndefined();
      } finally { vi.useRealTimers(); v.close(); }
    });
  }

  test("the vessel's own wait expiry re-sends under the same id too", async () => {
    const v = await vessel((n, line) => (n === 1 ? { status: "unknown", requestId: line["requestId"] } : { status: "done", requestId: line["requestId"] }));
    try {
      const out = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house, timeoutMs: 5_000 });
      expect(out.status).toBe("done");
      expect(v.lines.map((l) => l["requestId"])).toEqual([v.lines[0]!["requestId"], v.lines[0]!["requestId"]]);
    } finally { v.close(); }
  });

  test("a re-send that expires as well answers outcome-unknown under the one id, and sends nothing more", async () => {
    const v = await vessel((n) => (n === 1 ? "hang-up" : null));
    try {
      const err = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house, timeoutMs: 300 }).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(LocalWaitExpired);
      expect((err as LocalWaitExpired).requestId).toBe(v.lines[0]!["requestId"]);
      expect(v.lines).toHaveLength(2);
    } finally { v.close(); }
  });

  test("a vessel that dies mid-write answers outcome-unknown under the id the first send carried", async () => {
    const v = await vessel(() => "die");
    try {
      const err = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house, timeoutMs: 5_000 }).catch((e: unknown) => e);
      expect(verbFailure(err)).toMatchObject({ code: "outcome-unknown", requestId: v.lines[0]!["requestId"] });
    } finally { v.close(); }
  });

  test("a stated ceiling bounds both sends together: a wait that spent it sends nothing more", async () => {
    const v = await vessel(() => null);
    try {
      const err = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house, timeoutMs: 200 }).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(LocalWaitExpired);
      expect(v.lines).toHaveLength(1);
    } finally { v.close(); }
  });

  test("face=: a session that hangs up on a write answers outcome-unknown under its id, and names that face's receipt", async () => {
    const house = mkdtempSync(join(tmpdir(), "key-face-"));
    houses.push(house);
    mkdirSync(dirname(udsSocketPath(house)), { recursive: true });
    const calls: Record<string, unknown>[] = [];
    const server = createServer((c) => {
      c.setEncoding("utf8");
      c.on("data", (chunk: string) => {
        for (const text of chunk.split("\n").filter(Boolean)) {
          const line = JSON.parse(text) as Record<string, unknown>;
          if (line["op"] === "session:open") c.write(JSON.stringify({ kind: "session:opened", requestId: line["requestId"], ownerEpoch: "e", sessionId: "s", generation: 1, faceRef: "h1" }) + "\n");
          else if (line["op"] === "session:call") { calls.push(line); c.destroy(); }
        }
      });
      c.on("error", () => {});
    });
    await new Promise<void>((resolve) => server.listen(udsSocketPath(house), resolve));
    try {
      const err = await runVerbAsFace("tiddler-put", { title: "x" }, 1, { dataDir: house }).catch((e: unknown) => e);
      const failure = verbFailure(err);
      expect(failure).toMatchObject({ code: "outcome-unknown", requestId: calls[0]!["requestId"] });
      expect(failure.hint).toContain("session of face h1");
      expect(failure.hint).not.toContain("lares vessel request");
    } finally { server.close(); }
  });
});
