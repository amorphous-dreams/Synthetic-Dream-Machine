/**
 * found-one-route — THE FOUNDING READS THE ROUTE ONCE (operator ruling 2026-12-09) and carries every step with it.
 *
 *   O1  `found hearth=true faces=<pet1>,<pet2>` founds persona zero and both faces in one act, asking the founding route ONCE
 *       and no face route; each face seals a tree of its own (its own slot ids), and each opens under that one route; each
 *       face's label names its pet-name.
 *   O2  INSIDE THE KEEPER (`LAR_PULAMA_HAND` names its hand door) the route reads as a passphrase alone, and once the founding
 *       lands it rides ONE `light` frame with `admit: true` to the hand door; the answer and the log carry no route.
 *   O3  faces= refuses without hearth=true, a blank or repeated pet-name refuses, and nothing founds.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
seatSuiteWard();
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decodeSlotTree } from "@lararium/mesh/keyslot-door";
import { FsCustodyIo, listPersonaRoots, openFaceTree, readFaceIndexSync, seatFaceRoute, seatReadBackStandIn } from "@lararium/node";
import { cmdVessel } from "../src/commands/vessel.js";
import { setFoundingRoute } from "../src/commands/found.js";
import { gatherNewFaceRoute } from "../src/face-route-prompt.js";
import { larDataDir, larIdentityDir, larSealHome } from "../src/env.js";
import { labelledRelations, readFaceLabel } from "../src/face-labels.js";
import { TEST_PASSPHRASE } from "./support/found-route.js";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 });

const SLOTS = [{ t: 1, pins: [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }] }];
const saved: Record<string, string | undefined> = {};
const setEnv = (k: string, v: string | undefined): void => {
  if (!(k in saved)) saved[k] = process.env[k];
  if (v === undefined) delete process.env[k]; else process.env[k] = v;
};
let root = "";
let asked: Array<{ readonly passphraseOnly?: string } | undefined> = [];
let faceAsks = 0;
let server: Server | null = null;

beforeEach(() => {
  seatReadBackStandIn(true);
  root = mkdtempSync(join(tmpdir(), "lares-found1-"));
  setEnv("LAR_ROOT", root);
  setEnv("LAR_PULAMA_HAND", undefined);
  writeFileSync(join(root, ".lar-test-scratch"), "");
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  asked = []; faceAsks = 0;
  setFoundingRoute(async (opts) => { asked.push(opts); return SLOTS; });
  // THE PRODUCT'S FACE GATHERER, counted: under a founding it answers the founding's own route and asks nothing.
  seatFaceRoute(async (face) => { faceAsks++; return gatherNewFaceRoute(face); });
});
afterEach(async () => {
  seatReadBackStandIn(false);
  setFoundingRoute(async () => SLOTS);
  seatFaceRoute(async () => SLOTS);
  vi.restoreAllMocks();
  await new Promise<void>((resolve) => { if (server) server.close(() => resolve()); else resolve(); });
  server = null;
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  for (const k of Object.keys(saved)) delete saved[k];
  rmSync(root, { recursive: true, force: true });
});

const found = (options: Record<string, string>, flags: Record<string, boolean> = { hearth: true }) =>
  cmdVessel({ command: "vessel", positional: ["found"], options, flags: { json: true, ...flags } });

describe("the founding reads the route once", () => {
  test("O1 persona zero and the faces faces= names found in one act, under one route, each in a tree of its own", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    expect(await found({ name: "pet-zero", faces: "pet-one,pet-two" })).toBe(0);
    expect(asked, "the founding route reads once").toHaveLength(1);
    expect(asked[0]?.passphraseOnly, "outside a keeper every route kind binds").toBeUndefined();
    expect(await listPersonaRoots()).toEqual([0, 1, 2]);
    const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
    const io = new FsCustodyIo(homes);
    const index = readFaceIndexSync(homes.identity).faces;
    const slotIds = new Set<string>();
    for (const n of [0, 1, 2]) {
      const at = index[n];
      expect(at && "fcid" in at, `h${n} stands in the floor index`).toBe(true);
      const fcid = (at as { fcid: string }).fcid;
      const tree = decodeSlotTree(readFileSync(join(homes.identity, "faces", fcid, "fk-slots.bin")));
      expect(tree.reading).toBe("readable");
      for (const sl of (tree as { tree: { slots: Array<{ id: string }> } }).tree.slots) slotIds.add(sl.id);
      const o = await openFaceTree({ io, homes, fcid, credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }] });
      expect(o.reading, `h${n} opens under the founding's one route`).toBe("opens");
      if (o.reading === "opens") o.fck.fill(0);
    }
    expect(slotIds.size, "three trees, three slots of their own").toBe(3);
    const labels = labelledRelations(root).map((r) => readFaceLabel(r, root));
    expect(labels.map((l) => l?.petname).sort()).toEqual(["pet-one", "pet-two", "pet-zero"]);
    expect(faceAsks, "each face asked the seated gatherer, which answered the founding route").toBeGreaterThanOrEqual(3);
  });

  test("O2 inside the keeper the route binds as a passphrase, and one light frame carries it to the hand door", async () => {
    const hand = join(root, "hand.sock");
    const frames: Array<Record<string, unknown>> = [];
    server = createServer((sock) => {
      let buf = "";
      sock.setEncoding("utf8");
      sock.on("data", (c: string) => {
        buf += c;
        if (!buf.includes("\n")) return;
        frames.push(JSON.parse(buf.slice(0, buf.indexOf("\n"))) as Record<string, unknown>);
        sock.end(JSON.stringify({ op: "light", reading: "opens", faceReadings: ["opens", "opens"], admit: "admitted" }) + "\n");
      });
    });
    await new Promise<void>((resolve) => server!.listen(hand, resolve));
    setEnv("LAR_PULAMA_HAND", hand);
    const out = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    expect(await found({ name: "pet-zero", faces: "pet-one" })).toBe(0);
    expect(asked).toHaveLength(1);
    expect(asked[0]?.passphraseOnly).toMatch(/passphrase alone/);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toEqual({ op: "light", credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }], admit: true });
    const printed = out.mock.calls.map((c) => String(c[0])).join("");
    expect(printed).toMatch(/"keeper":\{"reading":"opens","faces":2,"admit":"admitted"\}/);
    expect(printed).not.toContain(TEST_PASSPHRASE);
  });

  test("O3 faces= refuses without hearth=true, and a blank or repeated pet-name refuses, before any route reads", async () => {
    expect(await found({ name: "pet-zero", faces: "pet-one" }, {})).toBe(1);
    expect(await found({ name: "pet-zero", faces: "pet-one,,pet-two" })).toBe(1);
    expect(await found({ name: "pet-zero", faces: "pet-one,pet-zero" })).toBe(1);
    expect(asked).toHaveLength(0);
    expect(existsSync(join(larIdentityDir(), "s-slots.bin"))).toBe(false);
  });
});
