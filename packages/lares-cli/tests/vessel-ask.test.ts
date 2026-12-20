/**
 * vessel-ask.test.ts — the one asker, driven against a real unix socket: an answer, a close with no answer, a bad line
 * (the asker hands it back unparsed), an abort, and a refused dial.
 */
import { afterEach, describe, expect, it } from "vitest";
import { createServer, type Server, type Socket } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askLine } from "../src/vessel-ask.js";

const dirs: string[] = [];
const servers: Server[] = [];
afterEach(() => { for (const s of servers.splice(0)) s.close(); for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** A listener whose `on` hears each connection and the one line it sent. */
async function listen(on: (sock: Socket, line: string) => void): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), "vessel-ask-"));
  dirs.push(dir);
  const path = join(dir, "r.sock");
  const server = createServer((sock) => {
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("error", () => { /* the asker hung up */ });
    sock.on("data", (c: string) => { buf += c; const nl = buf.indexOf("\n"); if (nl !== -1) on(sock, buf.slice(0, nl)); });
  });
  servers.push(server);
  await new Promise<void>((r) => server.listen(path, r));
  return path;
}

describe("askLine", () => {
  it("answers with the vessel's first line, having sent one JSON line", async () => {
    const path = await listen((sock, line) => sock.write(`{"echo":${line}}\n{"second":1}\n`));
    expect(await askLine(path, { op: "custody" })).toEqual({ kind: "line", line: '{"echo":{"op":"custody"}}' });
  });

  it("reads a close with no answer as closed, the line having left", async () => {
    const path = await listen((sock) => sock.end());
    expect(await askLine(path, { q: 1 })).toEqual({ kind: "closed", sent: true, partial: "" });
  });

  it("hands back the bytes of a line cut short by the close", async () => {
    const path = await listen((sock) => sock.end('{"half":'));
    expect(await askLine(path, { q: 1 })).toEqual({ kind: "closed", sent: true, partial: '{"half":' });
  });

  it("hands a bad line back unparsed, for the caller to read as bad", async () => {
    const path = await listen((sock) => sock.write("not json\n"));
    const asked = await askLine(path, { q: 1 });
    expect(asked).toEqual({ kind: "line", line: "not json" });
  });

  it("hangs up on its own caller's abort and settles once", async () => {
    let hungUp: () => void = () => {};
    const heard = new Promise<void>((r) => { hungUp = r; });
    const path = await listen((sock) => { sock.on("close", hungUp); });
    const ctl = new AbortController();
    const pending = askLine(path, { q: 1 }, ctl.signal);
    setTimeout(() => ctl.abort(), 20);
    expect(await pending).toEqual({ kind: "aborted" });
    await heard;
  });

  it("reads a refused dial as failed before the line left", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vessel-ask-"));
    dirs.push(dir);
    const asked = await askLine(join(dir, "none.sock"), { q: 1 });
    expect(asked).toMatchObject({ kind: "failed", sent: false });
    expect(asked.kind === "failed" && asked.error.code).toBe("ENOENT");
  });
});
