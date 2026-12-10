/**
 * call-carries-its-key — ONE KEY NAMES ONE INVOCATION, SENT ONCE (yin-collapse decision 1). The client mints the request id once
 * per call; a socket that goes after the line left reads the receipt under that id once (`{op:"receipt"}`, which dispatches
 * nothing), so no uncertain call rides a second dispatch. Read or write, the rule reads the same.
 */
import { createServer, type Socket } from "node:net";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { udsSocketPath } from "../src/local-connector.js";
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

describe("a call carries its key, sent once", () => {
  test("a hang-up after admission reads the receipt under the same id ONCE and never dispatches the call again", async () => {
    const v = await vessel((n, line) => (n === 1 ? "hang-up" : { requestId: line["requestId"], state: "done", results: { x: 1 } }));
    try {
      const out = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house });
      expect(out).toMatchObject({ status: "done", results: { x: 1 } });
      expect(v.lines).toHaveLength(2);
      expect(v.lines[0]!["verb"]).toBe("tiddler-put");
      expect(v.lines[1]).toEqual({ op: "receipt", requestId: v.lines[0]!["requestId"] });
    } finally { v.close(); }
  });

  test("a receipt still running leaves the outcome unknown under the first id, with one read and one dispatch", async () => {
    const v = await vessel((n, line) => (n === 1 ? "hang-up" : { requestId: line["requestId"], state: "running" }));
    try {
      const err = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house }).catch((e: unknown) => e);
      expect(verbFailure(err)).toMatchObject({ code: "outcome-unknown", requestId: v.lines[0]!["requestId"] });
      expect(v.lines.filter((l) => l["verb"] !== undefined)).toHaveLength(1);
    } finally { v.close(); }
  });

  test("a vessel that dies mid-write answers outcome-unknown under the id the first send carried", async () => {
    const v = await vessel(() => "die");
    try {
      const err = await runVerb("tiddler-put", { title: "x" }, "did:key:z", { dataDir: v.house }).catch((e: unknown) => e);
      expect(verbFailure(err)).toMatchObject({ code: "outcome-unknown", requestId: v.lines[0]!["requestId"] });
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
