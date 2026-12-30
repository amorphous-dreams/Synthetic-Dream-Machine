/**
 * house-door.test.ts — ONE HOUSE, ONE ENGINE, ONE DOOR (house-door.ts).
 *
 * Proven over a real unix socket and the real relay source, run by this node in place of `docker exec`:
 *   · the call path's one line reaches a daemon's rendezvous through the relay and its answer comes back whole;
 *   · the relay's hello names the place, and a call through the door presents it, the host reading no house root;
 *   · a relay that reaches no daemon says so before any byte crosses;
 *   · each process opens its door once, every asker riding it, and a door that answered nothing knocks again;
 *   · a root a person named runs here, and no root is ever written for a child to inherit.
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L1
 */
import { afterEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:net";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { invokeLocal, UdsUnreachable } from "../src/local-connector.js";
import { relayedPlaceDid, relayReached, relaySocket, RELAY_SOURCE, releaseRelays, seatDial, seatRelay, type RelaySpawn } from "../src/vessel-dial.js";
import { watchAsker } from "../src/commands/watch-line.js";
import type { LocalSession } from "../src/session-connector.js";
import { composeProject, houseProject, doorRoad, houseAsk, relayFault, relaySpawnFor, runningVessel, seatHouseAsk, seatHouseDoor, standingIslands } from "../src/house-door.js";
import { renderSpan } from "../src/command-help.js";
import { writeFileSync } from "node:fs";
import { decideRoute, forwardEnvFor, recordCall } from "../src/host-bridge.js";
import { bearingArgv } from "../src/parse-args.js";

const rendezvousOf = (root: string): string =>
  `/tmp/lares-${process.getuid!()}/${createHash("sha256").update(`${root}/hearth/vessel`).digest("hex").slice(0, 12)}.sock`;

const relayFor = (root: string): RelaySpawn => ({ command: process.execPath, args: ["-e", RELAY_SOURCE], env: { ...process.env, LAR_ROOT: root } });

/** What the stand-in daemon heard: each line's verb and its presenter. */
const h = { calls: [] as Array<{ verb: string; by: string }>, args: [] as unknown[] };

const KEY = "cd".repeat(32);
/** The place's key where the vessel keeps it: `<root>/hearth/identity/.vessel-key.json`. */
const keyUnder = (at: string): void => {
  mkdirSync(join(at, "hearth", "identity"), { recursive: true });
  writeFileSync(join(at, "hearth", "identity", ".vessel-key.json"), JSON.stringify({ verifyingKey: KEY }));
};

const compose = (): string => { const f = join(mkdtempSync(join(tmpdir(), "door-compose-")), "c.yml"); writeFileSync(f, "name: house-x\n"); return f; };
const ps = (id: string) => (() => ({ status: 0, stdout: id.trim() === "" ? "" : `${id.trim()} lares\n` })) as never;

let server: Server | null = null;
let root = "";
const road = { ...doorRoad };
afterEach(() => {
  seatHouseAsk(null);
  Object.assign(doorRoad, road);
  h.calls.length = 0;
  h.args.length = 0;
  seatDial(null);
  releaseRelays();
  server?.close();
  server = null;
  if (root) { rmSync(root, { recursive: true, force: true }); rmSync(standingOf(rendezvousOf(root)), { force: true }); }
});

const standingOf = (at: string): string => at.replace(/\.sock$/, ".standing");

/** A daemon's stand-in: it answers each line with the line's request id and the verb it heard; `waking`, it holds the socket and published no standing. */
function standDaemon(at: string, waking = false): Promise<void> {
  mkdirSync(join(at, ".."), { recursive: true, mode: 0o700 });
  rmSync(at, { force: true });
  if (!waking) writeFileSync(standingOf(at), "{}\n");
  server = createServer((sock) => {
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      const line = JSON.parse(buf.slice(0, nl)) as { requestId: string; verb: string; args?: unknown; seat?: string; requestedBy: string; early?: boolean };
      h.calls.push({ verb: line.verb, by: line.requestedBy, ...(line.early === true ? { early: true } : {}) });
      h.args.push(line.args);
      sock.write(`${JSON.stringify({ status: "ok", requestId: line.requestId, results: { heard: line.verb, seat: line.seat ?? null } })}\n`);
    });
  });
  return new Promise((resolve) => server!.listen(at, () => resolve()));
}

describe("the relay carries the call path's line to the rendezvous", () => {
  it("answers a verb through the seated relay, the socket file never read on this side", async () => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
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
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    const probe = relaySocket(relayFor(root));
    expect(await relayReached(probe)).toBe(false);
    seatDial(() => relaySocket(relayFor(root)));
    await expect(invokeLocal("call", {}, "0xabc", { dataDir: "/nowhere/on/this/host", env: {} })).rejects.toBeInstanceOf(UdsUnreachable);
  });
});

describe("one house, one engine, one door", () => {
  it("names every record call, the ones that read stdin, a host file or a bench included", () => {
    for (const argv of [["get", "title=x"], ["put", "title=x", "file=/tmp/a"], ["put", "title=x", "text=-"], ["get", "work=a-bench"], ["watch", "filter=[[x]]", "hold=25000"], ["msg", "note=x"], ["delete", "title=x"], ["rename", "title=x", "to=y"], ["-"]]) {
      expect(recordCall(argv), argv.join(" ")).toBe(true);
    }
    expect(recordCall(["vessel", "read"])).toBe(false);
    expect(recordCall(["spirit", "om", "x"])).toBe(false);
  });
  it("reads the compose project and crosses the seat marks into the relay by name", () => {
    expect(composeProject("# x\nname: lares-surface\nservices:\n  lares:\n")).toBe("lares-surface");
    expect(composeProject("services: {}\n")).toBeNull();
    const how = relaySpawnFor("abc123", { CLAUDECODE: "1", TERM: "xterm", SECRET: "no" });
    expect(how.args).toEqual(["exec", "-i", "-e", "TERM", "-e", "CLAUDECODE", "abc123", "node", "-e", RELAY_SOURCE]);
  });

  it("RED: a home that names its own project opens that house's door, never the one the compose file names", () => {
    const home = mkdtempSync(join(tmpdir(), "scratch-home-"));
    expect(houseProject(compose(), { HOME: home })).toBe("house-x");
    mkdirSync(join(home, ".lares")); writeFileSync(join(home, ".lares", "lares-surface.env"), "COMPOSE_PROJECT_NAME=lares-scratch-x\n");
    expect(houseProject(compose(), { HOME: home })).toBe("lares-scratch-x");
    expect(houseProject(compose(), { HOME: home, COMPOSE_PROJECT_NAME: "lares-scratch-y" })).toBe("lares-scratch-y");
  });


  it("refuses by name where no container runs, its cure `lares up`", async () => {
    const r = await seatHouseDoor({ argv: ["get", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("") });
    expect(r).toEqual({ refused: expect.stringMatching(/^lares get: no-vessel: no container of the house \(house-x\) runs.*cure: `lares up`$/), dark: true });
  });

  it("refuses naming the daemon's standing where the socket answers nothing, its cure `lares vessel stand`; no second engine", async () => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    const at = rendezvousOf(root);
    mkdirSync(join(at, ".."), { recursive: true, mode: 0o700 });
    writeFileSync(standingOf(at), "restand face lit\n");
    const r = await seatHouseDoor({ argv: ["put", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
    expect(r).toEqual({ refused: expect.stringMatching(/^lares put: door-silent: the vessel \(house-x\) runs and its socket answers nothing \(ENOENT\); the daemon's standing: restand face lit; cure: `lares vessel stand`$/), dark: true });
  });

  it("reads a house that holds its socket and published no standing as waking: dark at once, no call sent to hang", async () => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    await standDaemon(rendezvousOf(root), true);
    const r = await seatHouseDoor({ argv: ["get", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
    expect(r).toEqual({ refused: expect.stringMatching(/^lares get: door-silent: the house \(house-x\) wakes/), dark: true });
    expect(h.calls).toEqual([]);
  });

  it("while the house wakes, a herm get knocks on the early door where its sign stands; every other line still refuses", async () => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    const at = rendezvousOf(root);
    await standDaemon(at, true);
    const knock = (argv: string[]) => seatHouseDoor({ argv, composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
    const wakes = { refused: expect.stringMatching(/door-silent: the house \(house-x\) wakes/), dark: true };
    const herm = ["get", "title=lar://herm/ha.ka.ba/x"];
    expect(await knock(herm)).toEqual(wakes);   // no sign yet: the herm stands not
    writeFileSync(at.replace(/\.sock$/, ".early"), "");
    for (const argv of [["put", "title=lar://herm/ha.ka.ba/x"], ["get", "title=x"], ["get", "title=lar://herm/ha.ka.ba/x", "face=1"], ["get", "filter=[all[]]"], []]) {
      expect(await knock(argv)).toEqual(wakes);
    }
    expect(h.calls).toEqual([]);
    expect(await knock(herm)).toEqual({ seated: true });
    await invokeLocal("call", { verb: "get" }, "0xabc", { dataDir: "/nowhere/on/this/host", env: {} });
    expect(h.calls).toEqual([{ verb: "call", by: "0xabc", early: true }]);
    rmSync(at.replace(/\.sock$/, ".early"), { force: true });
  });

  it("seats the door where the probe reaches the daemon, its hello naming the place; no house root moves", async () => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    keyUnder(root);
    await standDaemon(rendezvousOf(root));
    const before = process.env["LAR_ROOT"];
    const r = await seatHouseDoor({ argv: ["get", "title=x"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
    expect(r).toEqual({ seated: true });
    expect(process.env["LAR_ROOT"]).toBe(before);
    expect(relayedPlaceDid()).toBe(`0x${KEY}`);
    const answer = await invokeLocal("call", { verb: "get" }, "0xabc", { dataDir: "/nowhere/on/this/host", env: {} });
    expect(answer).toMatchObject({ status: "ok", results: { heard: "call" } });
  });

  it("CONTROL: a vessel holding no key names no place; a call through its door presents none", async () => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    await standDaemon(rendezvousOf(root));
    await seatHouseDoor({ argv: ["get"], composeFile: compose(), house: "/h/.lares", env: {} }, { run: ps("cid"), relay: () => relayFor(root) });
    expect(relayedPlaceDid()).toBeNull();
  });

  it("reads the relay's fault and standing words", () => {
    expect(relayFault("fault: ECONNREFUSED\nstanding: attach\n")).toEqual({ fault: "ECONNREFUSED", standing: "attach" });
    expect(relayFault("")).toEqual({ fault: "the relay said nothing", standing: "unread" });
  });
});

describe("the process's one door", () => {
  const plant = async (): Promise<void> => {
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    keyUnder(root);
    await standDaemon(rendezvousOf(root));
    let opened = 0;
    doorRoad.inside = () => false;
    doorRoad.input = () => { opened++; return { argv: [], composeFile: compose(), house: "/h/.lares", env: {} }; };
    doorRoad.ports = { run: ps("cid"), relay: () => relayFor(root) };
    Object.defineProperty(doorRoad, "opened", { get: () => opened, configurable: true });
  };

  it("RED: every asker rides ONE door, opened once, presenting the place its hello named", async () => {
    await plant();
    const first = await houseAsk();
    const second = await houseAsk();
    expect(first).not.toBeNull();
    expect(second).toBe(first);
    await first!("wiki-render", { text: "<<x>>" });
    await second!("call", { bind: true });
    expect((doorRoad as unknown as { opened: number }).opened).toBe(1);
    expect(h.calls).toEqual([{ verb: "wiki-render", by: `0x${KEY}` }, { verb: "call", by: `0x${KEY}` }]);
  });

  it("RED: a watch taken up again reaches the container the house woke in, never the one it rested", async () => {
    await plant();
    const knocked: string[] = [], standing = ["the-old-one", "", "the-new-one"];
    doorRoad.ports = { run: (() => { const id = standing.shift() ?? ""; return { status: 0, stdout: id && `${id} lares\n` }; }) as never, relay: (id) => { knocked.push(id); return relayFor(root); } };
    await houseAsk();
    const session = { face: "h0", close: async () => {}, call: async () => ({ status: "done" }) } as unknown as LocalSession;
    const line = await watchAsker(async () => session, async () => {});
    await line.retake();
    expect(knocked).toEqual(["the-old-one", "the-new-one"]);
  });

  it("help renders its span in the herm, where canon rests", async () => {
    await plant();
    await renderSpan("<<x>>");
    expect(h.args).toEqual([{ recipe: "herm", text: "<<x>>" }]);
  });

  it("a record call's seat and the asks share the door: seated once, never twice", async () => {
    await plant();
    expect(await seatHouseDoor({ argv: ["get"], composeFile: compose(), house: "/h/.lares", env: {} }, doorRoad.ports)).toEqual({ seated: true });
    await houseAsk();
    expect((doorRoad as unknown as { opened: number }).opened).toBe(0);
  });

  it("RED: a process that outlives its vessel reaches the next one, its door let go with the dial that named the dead container", async () => {
    await plant();
    // The house's own check for a socket here, which reads a seated dial as one.
    doorRoad.inside = road.inside;
    await (await houseAsk())!("call", { bind: true });
    const old = root;
    server!.close();
    rmSync(rendezvousOf(old), { force: true });
    await expect((await houseAsk())!("call", { bind: true })).rejects.toThrow();
    root = mkdtempSync(join(tmpdir(), "door-root-"));
    keyUnder(root);
    await standDaemon(rendezvousOf(root));
    expect(await (await houseAsk())!("wiki-render", { text: "<<x>>" })).toMatchObject({ results: { heard: "wiki-render" } });
    rmSync(old, { recursive: true, force: true });
    rmSync(standingOf(rendezvousOf(old)), { force: true });
  });

  it("CONTROL: a door that answered nothing holds no refusal; the next ask knocks again", async () => {
    let knocks = 0;
    doorRoad.inside = () => false;
    doorRoad.input = () => { knocks++; return null; };
    expect(await houseAsk()).toBeNull();
    expect(await houseAsk()).toBeNull();
    expect(knocks).toBe(2);
  });
});

describe("a root a person named", () => {
  const probe = { exists: () => true };
  it("runs here; a host line naming none rides the bridge", () => {
    expect(decideRoute({ argv: ["get", "title=x"], env: { HOME: "/home/x", LAR_ROOT: "/scratch" }, fsProbe: probe, tty: false, shim: "/c/tools/lares-container.sh", commands: ["get"] })).toBe("local");
    expect(decideRoute({ argv: ["get", "title=x"], env: { HOME: "/home/x" }, fsProbe: probe, tty: false, shim: "/c/tools/lares-container.sh", commands: ["get"] })).toBe("forward");
  });
  it("crosses into the shim as it stands, the seat mark added where no hand reads", () => {
    expect(forwardEnvFor({ HOME: "/h" }, "ai")).toEqual({ HOME: "/h", CLAUDECODE: "1" });
    expect(forwardEnvFor({ LAR_ROOT: "/scratch" }, "hand")).toEqual({ LAR_ROOT: "/scratch" });
  });
});

describe("routing by bearing", () => {
  it("turns a bare three-term bearing into the address call the door resolves by its carrier", () => {
    expect(bearingArgv(["engine.status.follows"])).toEqual(["lar:///engine.status.follows"]);
    expect(bearingArgv(["library.oracle.speaks", "query=x"])).toEqual(["lar:///library.oracle.speaks", "query=x"]);
    expect(bearingArgv(["face.draft-tiddler.stages", "a=b"])).toEqual(["lar:///face.draft-tiddler.stages", "a=b"]);
    expect(recordCall(bearingArgv(["engine.status.follows"]))).toBe(true);
  });
  it("leaves every other line as written", () => {
    for (const argv of [["get", "title=x"], ["a.b"], ["a.b.c.d"], ["lar:///engine.status.follows"], ["vessel", "read"], ["x.y.z=1"], ["Engine.Status.Follows"]]) {
      expect(bearingArgv(argv)).toEqual(argv);
    }
  });
});

it("the islands that stand read from one question; a docker that answers nothing reads unknown, never asleep", () => {
  const asked: string[][] = [];
  const says = (status: number, stdout: string) => ((_c: string, args: string[]) => { asked.push(args); return { status, stdout }; }) as never;
  const standing = standingIslands("house-x", says(0, "a1 lares\nb2 pulama-b\nc3 crossing-helper\nd4 forge-node\n"));
  expect([...standing!]).toEqual([["house", "a1"], ["pulama", "b2"], ["forge", "d4"]]);
  expect(asked).toHaveLength(1);
  expect(standingIslands("house-x", says(0, "\n"))).toEqual(new Map());
  expect(standingIslands("house-x", says(1, ""))).toBeNull();
  expect(runningVessel("house-x", says(0, "d4 forge-node\n"))).toBeNull();
});
