/**
 * thin-call.test.ts — a call speaks to the warm house (lar:///ha.ka.ba/kahua/memory/work/thin-client, act 2).
 *
 * Proven over a real unix socket and the real relay source, run by this node in place of `docker exec`:
 *   · the call path's one line reaches a daemon's rendezvous through the relay and its answer comes back whole;
 *   · a relay that reaches no daemon says so before any byte crosses (the bridge then keeps the cold road);
 *   · which argv rides the warm road, and which stays cold;
 *   · a root the thin road named keeps the bridge's route in a child, and never crosses into the shim.
 */
import { afterEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:net";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { invokeLocal, UdsUnreachable } from "../src/local-connector.js";
import { relayReached, relaySocket, RELAY_SOURCE, releaseRelays, seatDial, seatRelay, type RelaySpawn } from "../src/vessel-dial.js";
import { composeProject, relaySpawnFor, thinCallable, thinHouseNamed, THIN_HOUSE_ENV } from "../src/thin-call.js";
import { decideRoute, forwardEnvFor } from "../src/host-bridge.js";

const rendezvousOf = (root: string): string =>
  `/tmp/lares-${process.getuid!()}/${createHash("sha256").update(`${root}/hearth/vessel`).digest("hex").slice(0, 12)}.sock`;

const relayFor = (root: string): RelaySpawn => ({ command: process.execPath, args: ["-e", RELAY_SOURCE], env: { ...process.env, LAR_ROOT: root } });

let server: Server | null = null;
let root = "";
afterEach(() => {
  seatDial(null);
  releaseRelays();
  server?.close();
  server = null;
  if (root) rmSync(root, { recursive: true, force: true });
});

/** A daemon's stand-in: it answers each line with the line's request id and the verb it heard. */
function standDaemon(at: string): Promise<void> {
  mkdirSync(join(at, ".."), { recursive: true, mode: 0o700 });
  rmSync(at, { force: true });
  server = createServer((sock) => {
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      const line = JSON.parse(buf.slice(0, nl)) as { requestId: string; verb: string; seat?: string };
      sock.write(`${JSON.stringify({ status: "ok", requestId: line.requestId, results: { heard: line.verb, seat: line.seat ?? null } })}\n`);
    });
  });
  return new Promise((resolve) => server!.listen(at, () => resolve()));
}

describe("the relay carries the call path's line to the rendezvous", () => {
  it("answers a verb through the seated relay, the socket file never read on this side", async () => {
    root = mkdtempSync(join(tmpdir(), "thin-root-"));
    await standDaemon(rendezvousOf(root));
    const probe = relaySocket(relayFor(root));
    expect(await relayReached(probe)).toBe(true);
    seatRelay(relayFor(root), probe);
    const first = await invokeLocal("call", { verb: "get" }, "0xabc", { dataDir: "/nowhere/on/this/host", env: { CLAUDECODE: "1" } });
    expect(first).toMatchObject({ status: "ok", results: { heard: "call", seat: "ai" } });
    // a second call starts its own relay
    const second = await invokeLocal("call", { verb: "put" }, "0xabc", { dataDir: "/nowhere/on/this/host", env: {} });
    expect(second).toMatchObject({ status: "ok", results: { heard: "call", seat: null } });
  });

  it("names no daemon before any byte crosses, where none holds the rendezvous", async () => {
    root = mkdtempSync(join(tmpdir(), "thin-root-"));
    const probe = relaySocket(relayFor(root));
    expect(await relayReached(probe)).toBe(false);
    seatDial(() => relaySocket(relayFor(root)));
    await expect(invokeLocal("call", {}, "0xabc", { dataDir: "/nowhere/on/this/host", env: {} })).rejects.toBeInstanceOf(UdsUnreachable);
  });
});

describe("which calls ride the warm road", () => {
  it("takes the call verbs whose bytes all cross as argv", () => {
    expect(thinCallable(["get", "title=x", "face=1"])).toBe(true);
    expect(thinCallable(["put", "title=x", "text=y", "work=lane"])).toBe(true);
    expect(thinCallable(["msg", "stream=a#1", "note=hi"])).toBe(true);
    expect(thinCallable(["delete", "title=x"])).toBe(true);
    expect(thinCallable(["rename", "title=x", "to=y"])).toBe(true);
  });
  it("leaves stdin, host files, bench reads, watches and every other verb on the cold road", () => {
    expect(thinCallable(["put", "title=x", "file=/tmp/a"])).toBe(false);
    expect(thinCallable(["put", "title=x", "append=-"])).toBe(false);
    expect(thinCallable(["get", "work=thin-client"])).toBe(false);
    expect(thinCallable(["watch", "filter=[[x]]", "hold=25000"])).toBe(false);
    expect(thinCallable(["-"])).toBe(false);
    expect(thinCallable(["vessel", "stand"])).toBe(false);
    expect(thinCallable(["lar:///engine.wave.steers", "control=hold"])).toBe(false);
  });
  it("reads the compose project and crosses the seat marks into the relay by name", () => {
    expect(composeProject("# x\nname: lares-surface\nservices:\n  lares:\n")).toBe("lares-surface");
    expect(composeProject("services: {}\n")).toBeNull();
    const how = relaySpawnFor("abc123", { CLAUDECODE: "1", TERM: "xterm", SECRET: "no" });
    expect(how.args).toEqual(["exec", "-i", "-e", "TERM", "-e", "CLAUDECODE", "abc123", "node", "-e", RELAY_SOURCE]);
  });
});

describe("a root the thin road named", () => {
  const probe = { exists: () => true };
  it("keeps a child's call on the bridge, where a root a person named keeps it local", () => {
    const bridged = { HOME: "/home/x", LAR_ROOT: "/home/x/.lares", [THIN_HOUSE_ENV]: "/home/x/.lares" };
    expect(thinHouseNamed(bridged)).toBe(true);
    expect(decideRoute({ argv: ["get", "title=x"], env: bridged, fsProbe: probe, tty: false, shim: "/c/tools/lares-container.sh", commands: ["get"] })).toBe("forward");
    expect(decideRoute({ argv: ["get", "title=x"], env: { HOME: "/home/x", LAR_ROOT: "/scratch" }, fsProbe: probe, tty: false, shim: "/c/tools/lares-container.sh", commands: ["get"] })).toBe("local");
  });
  it("never crosses into the shim's environment", () => {
    const out = forwardEnvFor({ HOME: "/h", LAR_ROOT: "/h/.lares", [THIN_HOUSE_ENV]: "/h/.lares" }, "ai");
    expect(out).toEqual({ HOME: "/h", CLAUDECODE: "1" });
    expect(forwardEnvFor({ LAR_ROOT: "/scratch" }, "hand")).toEqual({ LAR_ROOT: "/scratch" });
  });
});
