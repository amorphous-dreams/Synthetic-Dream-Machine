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
import { composeProject, lifecycleCall, recordCall, relayFault, relaySpawnFor, seatDoor, thinHouseNamed, THIN_HOUSE_ENV } from "../src/thin-call.js";
import { writeFileSync } from "node:fs";
import { decideRoute, forwardEnvFor } from "../src/host-bridge.js";
import { bearingArgv } from "../src/parse-args.js";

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

describe("one house, one engine, one door", () => {
  it("names every record call, the ones that read stdin, a host file or a bench included", () => {
    for (const argv of [["get", "title=x"], ["put", "title=x", "file=/tmp/a"], ["put", "title=x", "append=-"], ["get", "work=thin-client"], ["watch", "filter=[[x]]", "hold=25000"], ["msg", "note=x"], ["delete", "title=x"], ["rename", "title=x", "to=y"], ["-"], ["lar:///engine.wave.steers", "control=hold"]]) {
      expect(recordCall(argv), argv.join(" ")).toBe(true);
    }
    expect(recordCall(["vessel", "read"])).toBe(false);
    expect(recordCall(["spirit", "om", "x"])).toBe(false);
  });
  it("names the lifecycle family by its verbs", () => {
    expect(lifecycleCall(["up"])).toBe("up");
    expect(lifecycleCall(["vessel", "found"])).toBe("vessel found");
    expect(lifecycleCall(["vault", "unlock"])).toBe("vault unlock");
    expect(lifecycleCall(["rite", "kukulu"])).toBe("rite kukulu");
    expect(lifecycleCall(["persona", "new", "0"])).toBe("persona new");
    expect(lifecycleCall(["get", "title=x"])).toBeNull();
    expect(lifecycleCall(["vessel", "read"])).toBeNull();
  });
  it("reads the compose project and crosses the seat marks into the relay by name", () => {
    expect(composeProject("# x\nname: lares-surface\nservices:\n  lares:\n")).toBe("lares-surface");
    expect(composeProject("services: {}\n")).toBeNull();
    const how = relaySpawnFor("abc123", { CLAUDECODE: "1", TERM: "xterm", SECRET: "no" });
    expect(how.args).toEqual(["exec", "-i", "-e", "TERM", "-e", "CLAUDECODE", "abc123", "node", "-e", RELAY_SOURCE]);
  });

  const compose = (): string => { const f = join(mkdtempSync(join(tmpdir(), "thin-compose-")), "c.yml"); writeFileSync(f, "name: house-x\n"); return f; };
  const ps = (id: string) => (() => ({ status: 0, stdout: id })) as never;

  it("refuses by name where no container runs, its cure `lares up`", async () => {
    const r = await seatDoor({ argv: ["get", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("") });
    expect(r).toEqual({ refused: expect.stringMatching(/^lares get: no-vessel: no container of the house \(house-x\) runs.*cure: `lares up`$/) });
  });

  it("refuses naming the daemon's standing where the socket answers nothing, its cure `lares vessel stand`; no second engine", async () => {
    root = mkdtempSync(join(tmpdir(), "thin-root-"));
    const at = rendezvousOf(root);
    mkdirSync(join(at, ".."), { recursive: true, mode: 0o700 });
    writeFileSync(at.replace(/\.sock$/, ".standing"), "restand face lit\n");
    const r = await seatDoor({ argv: ["put", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
    rmSync(at.replace(/\.sock$/, ".standing"), { force: true });
    expect(r).toEqual({ refused: expect.stringMatching(/^lares put: door-silent: the vessel \(house-x\) runs and its socket answers nothing \(ENOENT\); the daemon's standing: restand face lit; cure: `lares vessel stand`$/) });
  });

  it("seats the door where the probe reaches the daemon", async () => {
    root = mkdtempSync(join(tmpdir(), "thin-root-"));
    await standDaemon(rendezvousOf(root));
    const before = { root: process.env["LAR_ROOT"], thin: process.env[THIN_HOUSE_ENV] };
    try {
      const r = await seatDoor({ argv: ["get", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
      expect(r).toEqual({ seated: true });
      expect(process.env["LAR_ROOT"]).toBe("/h/.lares");
      const answer = await invokeLocal("call", { verb: "get" }, "0xabc", { dataDir: "/nowhere/on/this/host", env: {} });
      expect(answer).toMatchObject({ status: "ok", results: { heard: "call" } });
    } finally {
      if (before.root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = before.root;
      if (before.thin === undefined) delete process.env[THIN_HOUSE_ENV]; else process.env[THIN_HOUSE_ENV] = before.thin;
    }
  });

  it("reads the relay's fault and standing words", () => {
    expect(relayFault("fault: ECONNREFUSED\nstanding: attach\n")).toEqual({ fault: "ECONNREFUSED", standing: "attach" });
    expect(relayFault("")).toEqual({ fault: "the relay said nothing", standing: "unread" });
  });
});

describe("a root the door road named", () => {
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

describe("routing by bearing", () => {
  it("turns a bare three-term bearing into the address call the door resolves by its carrier", () => {
    expect(bearingArgv(["engine.law.indexes"])).toEqual(["lar:///engine.law.indexes"]);
    expect(bearingArgv(["library.oracle.speaks", "query=x"])).toEqual(["lar:///library.oracle.speaks", "query=x"]);
    expect(bearingArgv(["face.draft-row.stages", "a=b"])).toEqual(["lar:///face.draft-row.stages", "a=b"]);
    expect(recordCall(bearingArgv(["engine.law.indexes"]))).toBe(true);
  });
  it("leaves every other line as written", () => {
    for (const argv of [["get", "title=x"], ["a.b"], ["a.b.c.d"], ["lar:///engine.law.indexes"], ["vessel", "read"], ["x.y.z=1"], ["Engine.Law.Indexes"]]) {
      expect(bearingArgv(argv)).toEqual(argv);
    }
  });
});
