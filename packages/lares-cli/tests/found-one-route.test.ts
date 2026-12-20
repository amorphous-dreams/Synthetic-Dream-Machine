/**
 * found-one-route — THE FOUNDING READS THE ROUTE ONCE (operator ruling 2026-12-09) and carries every step with it.
 *
 *   O1  `found hearth=true faces=<pet1>,<pet2>` founds persona zero and both faces in one act, asking the founding route ONCE
 *       and no face route; each face seals a tree of its own (its own slot ids), and each opens under that one route; each
 *       face's label names its pet-name.
 *   O2  INSIDE THE KEEPER (`LAR_PULAMA_HAND` names its hand door) the route reads as a passphrase alone, and once the founding
 *       lands it rides ONE `light` frame with `admit: true` to the hand door; the answer and the log carry no route.
 *   O3  faces= refuses without hearth=true, a blank or repeated pet-name refuses, and nothing founds.
 *   O4  A RESUMED FOUNDING SEATS THE PROVED ROUTE: a founding that stopped after custody sealed reads the route once to open the
 *       vessel's tree, and every face it still founds seals under that route: no face prompt, no second route.
 *   O5  A FACE AFTER THE FOUNDING (`face=N name=P`) founds whole under the route read once, in a tree of its own, and opens under it.
 *   O6  A PET NAME ANOTHER FACE OF THIS HEARTH WEARS refuses by name before any route reads, and nothing mints.
 *   O1b EACH FACE faces= NAMES ANSWERS BY ITS PET-NAME: the sealed pet-name store (the one a door's `target=` reads) holds each
 *       face's name as it holds persona zero's, never the plaintext label alone.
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
import { FsCustodyIo, listPersonaRoots, makeCustodyHolder, makeNodePersonaPetnameStore, openFaceTree, readFaceIndexSync, seatCustody, seatFaceRoute, seatReadBackStandIn } from "@lararium/node";
import { cmdFound, setFoundingResumeRoute, setFoundingRoute } from "../src/commands/found.js";
import { VESSEL_IMAGE_ENV } from "../src/surface-env.js";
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
let resumeAsks = 0;
let server: Server | null = null;

beforeEach(() => {
  seatReadBackStandIn(true);
  root = mkdtempSync(join(tmpdir(), "lares-found1-"));
  setEnv("LAR_ROOT", root);
  setEnv("LAR_PULAMA_HAND", undefined);
  setEnv(VESSEL_IMAGE_ENV, undefined);
  writeFileSync(join(root, ".lar-test-scratch"), "");
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  asked = []; faceAsks = 0; resumeAsks = 0;
  setFoundingRoute(async (opts) => { asked.push(opts); return SLOTS; });
  setFoundingResumeRoute(async () => { resumeAsks++; return [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]; });
  // THE PRODUCT'S FACE GATHERER, counted: under a founding it answers the founding's own route and asks nothing.
  seatFaceRoute(async (face) => { faceAsks++; return gatherNewFaceRoute(face); });
});
afterEach(async () => {
  seatReadBackStandIn(false);
  setFoundingRoute(async () => SLOTS);
  seatFaceRoute(async () => SLOTS);
  setFoundingResumeRoute(async () => [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  seatCustody(null);
  vi.restoreAllMocks();
  await new Promise<void>((resolve) => { if (server) server.close(() => resolve()); else resolve(); });
  server = null;
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  for (const k of Object.keys(saved)) delete saved[k];
  rmSync(root, { recursive: true, force: true });
});

const found = (options: Record<string, string>, flags: Record<string, boolean> = { hearth: true }) =>
  cmdFound({ command: "found", positional: [], options, flags: { json: true, ...flags } });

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
      expect(at && "custodyId" in at, `h${n} stands in the floor index`).toBe(true);
      const custodyId = (at as { custodyId: string }).custodyId;
      const tree = decodeSlotTree(readFileSync(join(homes.identity, "faces", custodyId, "fk-slots.bin")));
      expect(tree.reading).toBe("readable");
      if (tree.reading !== "readable") throw new Error("slot tree unreadable");
      for (const sl of tree.tree.slots) slotIds.add(sl.id);
      const o = await openFaceTree({ io, homes, custodyId, credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }] });
      expect(o.reading, `h${n} opens under the founding's one route`).toBe("opens");
      if (o.reading === "opens") o.fck.fill(0);
    }
    expect(slotIds.size, "three trees, three slots of their own").toBe(3);
    const labels = labelledRelations(root).map((r) => readFaceLabel(r, root));
    expect(labels.map((l) => l?.petname).sort()).toEqual(["pet-one", "pet-two", "pet-zero"]);
    expect(faceAsks, "each face asked the seated gatherer, which answered the founding route").toBeGreaterThanOrEqual(3);
  });

  test("O1b each face faces= names answers by its pet-name: the sealed pet-name store holds it, as persona zero's", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    expect(await found({ name: "pet-zero", faces: "pet-one,pet-two" })).toBe(0);
    const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
    const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
    seatCustody(holder);
    expect((await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }])).reading).toBe("opens");
    for (const n of [0, 1, 2]) await holder.unlockFace({ ordinal: n }, [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
    expect(await (await makeNodePersonaPetnameStore()).entries()).toEqual([[0, "pet-zero"], [1, "pet-one"], [2, "pet-two"]]);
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

  /** Each face h0..hN opens under the one route, in a tree of its own. */
  const opensUnderTheRoute = async (ordinals: readonly number[]): Promise<void> => {
    const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
    const io = new FsCustodyIo(homes);
    const index = readFaceIndexSync(homes.identity).faces;
    for (const n of ordinals) {
      const at = index[n];
      expect(at && "custodyId" in at, `h${n} stands in the floor index`).toBe(true);
      const o = await openFaceTree({ io, homes, custodyId: (at as { custodyId: string }).custodyId, credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }] });
      expect(o.reading, `h${n} opens under the one route`).toBe("opens");
      if (o.reading === "opens") o.fck.fill(0);
    }
  };
  /** A fresh founding process inside the vessel's own image: it holds no seat. */
  const freshProcess = (): void => { seatCustody(null); setEnv(VESSEL_IMAGE_ENV, "1"); };

  test("O4 a resumed founding seats the proved route for every face it still founds", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    freshProcess();
    expect(await found({}, {}), "a bare founding seals custody and stops short of the hearth").toBe(0);
    expect(asked).toHaveLength(1);
    freshProcess();
    expect(await found({ name: "pet-zero", faces: "pet-one" })).toBe(0);
    expect(asked, "the resumed founding asks no founding route").toHaveLength(1);
    expect(resumeAsks, "the resumed founding reads the route once").toBe(1);
    expect(faceAsks, "each face asked the seated gatherer, which answered the proved route").toBeGreaterThanOrEqual(1);
    await opensUnderTheRoute([0, 1]);
  });

  test("O5 a face after the founding founds whole under the route read once", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    freshProcess();
    expect(await found({ name: "pet-zero", faces: "pet-one" })).toBe(0);
    freshProcess();
    expect(await found({ face: "2", name: "pet-two" }, {})).toBe(0);
    expect(asked, "no founding route asked again").toHaveLength(1);
    expect(resumeAsks, "the late face reads the route once").toBe(1);
    expect(await listPersonaRoots()).toEqual([0, 1, 2]);
    await opensUnderTheRoute([0, 1, 2]);
    expect(labelledRelations(root).map((r) => readFaceLabel(r, root)?.petname).sort()).toEqual(["pet-one", "pet-two", "pet-zero"]);
    // a second run over the standing face lands nothing new and still answers 0
    freshProcess();
    expect(await found({ face: "2", name: "pet-two" }, {})).toBe(0);
    expect(await listPersonaRoots()).toEqual([0, 1, 2]);
  });

  test("O6 a pet name another face of this hearth wears refuses before any route reads", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    freshProcess();
    expect(await found({ name: "pet-zero", faces: "pet-one" })).toBe(0);
    const before = readFileSync(join(larIdentityDir(), "face-index.json"), "utf8");
    freshProcess();
    const errs = vi.mocked(console.error);
    expect(await found({ face: "2", name: "pet-one" }, {})).toBe(1);
    expect(await found({ face: "2", name: "PET-ONE" }, {}), "a name folding onto the worn folder refuses too").toBe(1);
    expect(await found({ name: "pet-zero", faces: "pet-two,pet-one" }), "a resumed founding's faces= refuses the same way").toBe(1);
    expect(errs.mock.calls.map((c) => c.join(" ")).join("\n")).toMatch(/face-petname-collision/);
    expect(resumeAsks, "no route read").toBe(0);
    expect(readFileSync(join(larIdentityDir(), "face-index.json"), "utf8"), "nothing minted").toBe(before);
  });
});
