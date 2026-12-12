/**
 * The node dyad capability: the daemon island asks the vessel's main thread for its live fleet-edge standing, through
 * the `dyad` member of the capability record the vessel handed it.
 * The browser daemon island asks its vessel worker the same way; the vessel keeps the edge ledger and reads the board for sibling sync too.
 *
 *   D1 no `dyad` standing answers aside. control: clear and all four valid standings pass through unchanged.
 *   D2 throws, an unknown standing, and a non-string ask field answer aside. control: a valid ask returns the capability's standing.
 *   D3 only a same-request-id answer settles; silence and unknown standings answer aside. control: concurrent asks settle independently.
 *   D4 daemon asks reach the capability. control: wiki asks answer aside and log DyadRefused once; session asks draw no answer.
 *   D5 each protocol guard accepts its own dyad message and refuses the opposite direction.
 *   D6 the node folds its worn fleet and stands the floor's dyad door before daemon boot.
 *   D7 the browser vessel keeps sibling sync current and answers its daemon island's dyad ask off the same fleet read; the island
 *      keeps no edge ledger. 9564793975 (f8-sibling-fleets) moved the read into `followFleet` (one read per lit face, the worn
 *      face's landing in `fleetShadows`); the weld reads the law there.
 *   D8 the ring's door reads a fleet its standing fold never read by folding again: a face founded after the fold reads its own
 *      edge. control: a fleet the fold holds answers off that fold, with no second fold.
 */
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { isIslandToVesselMsg, isVesselToIslandMsg } from "@lararium/mesh/island-protocol";
import { type CapabilityRecord } from "@lararium/mesh/capability-record";
import { type EdgeStanding } from "@lararium/mesh/edge-kapae";
import { vesselDyadAsker } from "../src/sovereign-island-model.js";
import { answerDyad, nodeWorkerHandle } from "../src/worker-handle.js";
import { ringDyadDoor, type EdgeShadowFold } from "../src/edge-shadow-ring.js";

const standings: EdgeStanding[] = ["clear", "aside", "owing", "returned", "unknown"];

function portPair() {
  const island = new EventEmitter();
  const posted: Array<Record<string, unknown>> = [];
  const port = {
    postMessage: (msg: unknown) => { posted.push(msg as Record<string, unknown>); },
    on: (ev: "message", fn: (m: unknown) => void) => { island.on(ev, fn); },
  };
  return { island, posted, port };
}

type Worker = Parameters<typeof nodeWorkerHandle>[0];
function fakeWorker() {
  const emitter = new EventEmitter();
  const said: Array<Record<string, unknown>> = [];
  const worker = Object.assign(emitter, {
    postMessage: (msg: unknown) => { said.push(msg as Record<string, unknown>); },
    terminate: async () => 0,
  }) as unknown as Worker;
  return {
    worker, said,
    async ask(msg: unknown) { emitter.emit("message", msg); await new Promise((resolve) => setTimeout(resolve, 10)); },
  };
}

const ask = (requestId: string, fleetRoot: unknown = "fleet", deviceKey: unknown = "device") => ({
  type: "dyad:ask", requestId, fleetRoot, deviceKey,
});

/** The record the vessel hands; each test starts from an empty one. */
let caps: CapabilityRecord = {};
beforeEach(() => { caps = {}; });
afterEach(() => { vi.restoreAllMocks(); });

describe("the dyad capability", () => {
  test("D1 — a missing capability reads aside; each valid standing passes through", async () => {
    await expect(answerDyad(caps, { requestId: "none", fleetRoot: "fleet", deviceKey: "device" })).resolves.toMatchObject({ standing: "aside" });
    caps.dyad = (_fleet, _device) => "clear";
    await expect(answerDyad(caps, { requestId: "clear", fleetRoot: "fleet", deviceKey: "device" })).resolves.toMatchObject({ standing: "clear" }); // control
    for (const standing of standings) {
      caps.dyad = () => standing;
      await expect(answerDyad(caps, { requestId: standing, fleetRoot: "fleet", deviceKey: "device" })).resolves.toMatchObject({ standing });
    }
  });

  test("D2 — faults and malformed readings fail closed; a valid ask reaches its capability", async () => {
    caps.dyad = () => { throw new Error("closed"); };
    await expect(answerDyad(caps, { requestId: "throws", fleetRoot: "fleet", deviceKey: "device" })).resolves.toMatchObject({ standing: "aside" });
    caps.dyad = () => "fifth" as EdgeStanding;
    await expect(answerDyad(caps, { requestId: "fifth", fleetRoot: "fleet", deviceKey: "device" })).resolves.toMatchObject({ standing: "aside" });
    await expect(answerDyad(caps, { requestId: "bad", fleetRoot: 5, deviceKey: "device" } as never)).resolves.toMatchObject({ standing: "aside" });
    caps.dyad = () => "owing";
    await expect(answerDyad(caps, { requestId: "good", fleetRoot: "fleet", deviceKey: "device" })).resolves.toMatchObject({ standing: "owing" }); // control
  });

  test("D3 — correlation, a failed post, invalid reply, and concurrent asks", async () => {
    const w = portPair();
    const read = vesselDyadAsker(w.port);
    const one = read("fleet-a", "device-a");
    const two = read("fleet-b", "device-b");
    const firstId = String(w.posted[0]?.["requestId"]);
    const secondId = String(w.posted[1]?.["requestId"]);
    let firstSettled = false;
    void one.then(() => { firstSettled = true; });
    w.island.emit("message", { type: "dyad:read", requestId: "other-request", standing: "returned" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(firstSettled).toBe(false); // control: another request id settles nothing
    w.island.emit("message", { type: "dyad:read", requestId: secondId, standing: "owing" });
    w.island.emit("message", { type: "dyad:read", requestId: firstId, standing: "clear" });
    await expect(Promise.all([one, two])).resolves.toEqual(["clear", "owing"]); // control: each ask gets its own answer
    await expect(vesselDyadAsker({ postMessage: () => { throw new Error("the port closed"); }, on: () => {} })("fleet", "device")).resolves.toBe("aside");
    const invalid = portPair();
    const invalidRead = vesselDyadAsker(invalid.port)("fleet", "device");
    invalid.island.emit("message", { type: "dyad:read", requestId: invalid.posted[0]?.["requestId"], standing: "fifth" });
    await expect(invalidRead).resolves.toBe("aside");
  });

  test("D4 — worker class controls dyad capability access", async () => {
    caps.dyad = () => "clear";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const daemon = fakeWorker();
    nodeWorkerHandle(daemon.worker, { island: "daemon", caps });
    await daemon.ask(ask("daemon-1"));
    expect(daemon.said.map((m) => [m["type"], m["standing"]])).toEqual([["dyad:read", "clear"]]); // control

    const wiki = fakeWorker();
    nodeWorkerHandle(wiki.worker, { island: "wiki", caps });
    await wiki.ask(ask("wiki-1"));
    await wiki.ask(ask("wiki-2"));
    expect(wiki.said.map((m) => [m["type"], m["standing"]])).toEqual([["dyad:read", "aside"], ["dyad:read", "aside"]]);
    expect(warn.mock.calls.filter((call) => /DyadRefused/.test(String(call[0])))).toHaveLength(1);

    const session = fakeWorker();
    nodeWorkerHandle(session.worker, { island: "session", caps });
    await session.ask(ask("session-1"));
    // A session island reaches no dyad standing; since clock-sweep F3 (d98f1c576) its ask answers `aside` by name on the
    // same request id instead of drawing silence (its asks keep no clock). `caps.dyad` answers "clear": `aside` proves
    // the capability was never reached.
    expect(session.said.map((m) => [m["type"], m["requestId"], m["standing"]])).toEqual([["dyad:read", "session-1", "aside"]]);
  });

  test("D5 — protocol guards accept only their dyad direction", () => {
    const dyadAsk = ask("ask-1");
    const dyadRead = { type: "dyad:read", requestId: "read-1", standing: "clear" };
    expect(isIslandToVesselMsg(dyadAsk)).toBe(true); // control: ask belongs to island → vessel
    expect(isVesselToIslandMsg(dyadRead)).toBe(true); // control: read belongs to vessel → island
    expect(isVesselToIslandMsg(dyadAsk)).toBe(false);
    expect(isIslandToVesselMsg(dyadRead)).toBe(false);
  });

  test("D6 — the composition folds the worn fleet and stands the dyad capability before its island boots (a source weld)", () => {
    const src = readFileSync(join(__dirname, "..", "src", "open-node-vessel.ts"), "utf8");
    // Presence first: an ordering over an absent call passes vacuously.
    // The door the vessel serves is the ring's own (`ringDyadDoor`, edge-shadow-ring.ts), bound once over this ring.
    const ringSrc = readFileSync(join(__dirname, "..", "src", "edge-shadow-ring.ts"), "utf8");
    expect((src.match(/^\s*const dyadDoor: DyadReader = ringDyadDoor\(shadowRing\);$/gm) ?? []).length).toBe(1);
    expect((src.match(/bootWait\("daemon-island", [^\n]*standDaemonIsland\(\{/g) ?? []).length).toBe(1);
    expect(src).toMatch(/islandFloorStack\(\{[\s\S]*?dyad: dyadDoor/);
    const door = src.indexOf("const dyadDoor: DyadReader = ringDyadDoor(shadowRing);");
    const floor = src.indexOf("islandFloorStack({");
    const fold = src.indexOf("if (activeAtom) await shadowRing.refold();");
    const boot = src.indexOf("standDaemonIsland({");
    expect(door).toBeGreaterThan(-1);
    expect(floor).toBeGreaterThan(-1);
    expect(fold).toBeGreaterThan(-1);
    expect(boot).toBeGreaterThan(-1);
    expect(door).toBeLessThan(floor);
    expect(floor).toBeLessThan(boot);
    expect(fold).toBeLessThan(boot);
    expect(src).toMatch(/if \(wornFleetRoot\) roots\.add\(wornFleetRoot\);/);
    expect(ringSrc).toMatch(/return ring\.deviceStanding\(fleetRoot, deviceKey\);/);
    expect(ringSrc).toMatch(/try \{ await ring\.refold\(\); \} catch \{ return "aside"; \}/);
    expect(ringSrc).toMatch(/for \(let tries = 0; tries < 3 && !ring\.fold\(\); tries\+\+\) \{/);
    // The floor goes down after the daemon island (T27).
    const floorDown = 'what: "the island\'s floor", down: () => islandFloor.dispose()';
    const daemonDown = 'what: "the daemon island"';
    expect(src).toContain(floorDown);
    expect(src).toContain(daemonDown);
    expect(src.indexOf(floorDown)).toBeLessThan(src.indexOf(daemonDown));
  });

  test("D8 — the ring's door folds again for a fleet its standing fold never read, so a face founded after the fold reads its own edge", async () => {
    const W = "a".repeat(64), L = "b".repeat(64);
    const foldOf = (roots: readonly string[]): EdgeShadowFold => ({ fleets: roots.map((fleetRoot) => ({ fleetRoot }) as unknown as EdgeShadowFold["fleets"][number]), realms: [] });
    let roots = [W];
    let last: EdgeShadowFold | null = null;
    let folds = 0;
    const ring = {
      fold: () => last,
      refold: async () => { folds++; last = foldOf(roots); return last; },
      deviceStanding: (fleetRoot: string) => (last?.fleets.some((f) => f.fleetRoot === fleetRoot) ? "clear" as const : "aside" as const),
    };
    const door = ringDyadDoor(ring);
    expect(await door(W, "d")).toBe("clear");
    expect(folds).toBe(1);
    // CONTROL: a fleet the standing fold holds answers off it, with no second fold.
    expect(await door(W, "d")).toBe("clear");
    expect(folds).toBe(1);
    // A face founded after the fold: its fleet root joins the roots the ring folds, and the fold standing never read it.
    roots = [W, L];
    expect(await door(L, "d")).toBe("clear");
    expect(folds).toBe(2);
  });

  test("D7 — the leaf reads its fleet board for sibling sync and answers its daemon island's dyad ask off that read (a source weld)", () => {
    const src = readFileSync(join(__dirname, "..", "..", "lararium-browser", "src", "open-browser-vessel.ts"), "utf8");
    const island = readFileSync(join(__dirname, "..", "..", "lararium-browser", "src", "daemon-island-start.ts"), "utf8");
    const behavior = readFileSync(join(__dirname, "..", "..", "lararium-keyhive", "src", "operator-daemon-behavior.ts"), "utf8");
    const boardReader = readFileSync(join(__dirname, "..", "..", "lararium-keyhive", "src", "board-dyad-reader.ts"), "utf8");

    // The tab attaches a worker handle without standing a dyad capability on it.
    expect(src).not.toMatch(/attachBrowserDyad|\.dyad\s*=/);
    expect((src.match(/openBrowserDaemonVm\(\{/g) ?? []).length).toBe(1);   // the island opens once, inside the holder's open step
    expect((src.match(/holdDaemonVm\(/g) ?? []).length).toBe(1);
    // The shared holder's spawn seam burned (holder.path.burns): the daemon island spawns through the VM's own door, and no
    // spawn override stands in the boot to carry a dyad answer onto the handle.
    expect(src).not.toMatch(/spawnWorker:/);
    expect(src).not.toMatch(/answerBrowserDyadAsk/);

    // The leaf still folds the worn face's fleet board before boot, then keeps its sibling gate current on changes: a board move
    // darkens the reading (the follow's own and the worn face's `fleetShadows`) and sets off the read that lands next.
    expect((src.match(/^\s*await worn\.read\(\);$/gm) ?? []).length).toBe(1);
    const read = src.search(/^\s*await worn\.read\(\);$/m);
    expect(src).toMatch(/read\.handle\.on\("change", \(\) => \{\n\s*shadows = null;\n\s*f\.moved\?\.\(\);\n\s*moves \+= 1;\n\s*inFlight = readOnce\(\);/);
    expect(src).toMatch(/if \(startedAt !== moves\) return;/);
    expect(src).toMatch(/moved: \(\) => \{ fleetShadows = null; \},\n\s*landed: \(ledger, shadows\) => \{ floorLedger = ledger; fleetShadows = shadows; \}/);
    // The widening reads the fleet's signed frontier.
    expect(src).toMatch(/const frontier: WideningRead = lineage \? readFleetFrontier\(\{/);
    expect(src).toMatch(/aside: \(peerId\) => siblingAside\(peerId\)/);
    expect(src).toMatch(/deviceAside: \(vesselKey\) => !fleetShadows \|\| fleetShadows\.frontier\.status !== "known" \|\| fleetShadows\.readings\.get\(deviceEdgeId\(fleetShadows\.root, vesselKey\)\)\?\.stands === true/);
    const boot = src.indexOf("daemonHolder = holdDaemonVm(");
    expect(read).toBeGreaterThan(0);
    expect(read).toBeLessThan(boot);

    // The daemon island asks its vessel for each standing, and keeps no edge ledger of its own (custody follows the keys).
    expect(island).toMatch(/const dyadOnVessel = islandDyadAsker\(port, /);
    expect(island).toMatch(/dyadReading: dyadOnVessel,/);
    expect(island).not.toMatch(/island-edge-ledger|IndexedDBStorageAdapter|edgeLedgerDocUrl|new Repo\(/);
    expect(behavior).not.toMatch(/readDyadFromBoard|dyadLedger|restDyadLedger/);
    // The vessel's floor seats the dyad member off the fleet read the leaf already keeps.
    expect(src).toMatch(/wornFleet = \{ root: \(\) => \(wornAtom \? fleetRootOfFace : null\), shadows: \(\) => fleetShadows, read: worn\.read \};/);
    expect(src).toMatch(/dyad: browserDyadDoor\(\(\) => \[\.\.\.\(wornFleet \? \[wornFleet\] : \[\]\), \.\.\.siblingFleets\.values\(\)\]\)/);
    expect(boardReader).toMatch(/findOrThrow\(repo, fleetEdgeBoardDocUrl\(fleetRootDid\)/);
    expect(boardReader).toMatch(/readEdgeBoard\(\{[^}]*board,[^}]*kept[^}]*authorityFor: fleetEdgeAuthority\(fleetRootDid\)[^}]*\}\)/);   // the fold counts into the ledger it receives
    expect(boardReader).toMatch(/keptFromLedger\(/);
  });
});

describe("the handle hears its worker through ONE listener", () => {
  test("a daemon island's whole record, its document store door and every later subscriber share one `message` listener on the worker; each still hears, an unsubscribe leaves alone, and the dyad still answers (control)", async () => {
    const emitter = new EventEmitter();
    const said: Array<Record<string, unknown>> = [];
    const worker = Object.assign(emitter, { postMessage: (msg: unknown) => { said.push(msg as Record<string, unknown>); }, terminate: async () => 0 }) as unknown as Worker;
    const doorHeard: unknown[] = [];
    const handle = nodeWorkerHandle(worker, { island: "daemon", caps: {
      dyad: () => "clear",
      // The document store's door listens on the island's channel several times over (its answers, its askers).
      docStore: (port) => { const stops = [1, 2, 3, 4, 5].map(() => port.listen((m) => { doorHeard.push(m); })); return () => { for (const stop of stops) stop(); }; },
    } });
    const heard: string[] = [];
    const stops = ["a", "b", "c", "d", "e", "f"].map((name) => handle.listen(() => { heard.push(name); }));
    expect(emitter.listenerCount("message"), "one listener stands on the worker, whatever the design hangs on it").toBe(1);
    emitter.emit("message", { type: "probe" });
    expect(heard).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(doorHeard).toHaveLength(5);
    stops[1]!();
    emitter.emit("message", { type: "probe" });
    expect(heard.slice(6), "an unsubscribe leaves alone").toEqual(["a", "c", "d", "e", "f"]);
    // CONTROL: the record's own answers still hear the worker.
    emitter.emit("message", ask("one-listener"));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(said.map((m) => [m["type"], m["standing"]])).toEqual([["dyad:read", "clear"]]);
  });
});

