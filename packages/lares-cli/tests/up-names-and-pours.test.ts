/**
 * up-names-and-pours — THE FOUNDING ROAD READS found (faces=) -> cards -> up -> census (operator ruling 2026-12-13,
 * lay-and-bundle-burn). No `persona new` and no `wear 0 pour=true` walk after a founding: the shim's `up`, once the vessel holds
 * its key, runs `lares wear pour=true`, and that one step names and pours every lit face.
 *
 *   U1  a founding with faces= whose label writes landed nowhere (the keeper's container binds config read-only) reads, after
 *       the stand's step alone, every face labelled off its SEALED pet-name and every face poured by a settled wear, the vessel
 *       resting on face 0 at the end.
 *   U2  the rest face: the face worn stays worn; a vessel wearing none wears face 0 first, so every pour wears back onto it.
 *   U3  a torn pour reads torn: the step exits non-zero and names the face.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
seatSuiteWard();
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));

type Frame = Record<string, unknown>;
const door = vi.hoisted(() => ({ answer: null as ((frame: Record<string, unknown>) => Record<string, unknown> | null) | null, sent: [] as Array<Record<string, unknown>>, relations: {} as Record<number, string> }));
vi.mock("../src/custody-door.js", async (actual) => ({
  ...(await actual<typeof import("../src/custody-door.js")>()),
  sendCustodyFrame: async (frame: Frame) => { if (door.answer === null) return null; door.sent.push(frame); return door.answer(frame); },
}));
vi.mock("../src/face-labels.js", async (actual) => ({
  ...(await actual<typeof import("../src/face-labels.js")>()),
  faceRelationOnStage: async (n: number) => door.relations[n] ?? null,
}));

import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seatCustody, seatFaceRoute, seatReadBackStandIn } from "@lararium/node";
import { cmdFound, setFoundingRoute } from "../src/commands/found.js";
import { cmdWear } from "../src/commands/wear.js";
import { faceLabelsDir, labelledRelations, readFaceLabel } from "../src/face-labels.js";
import { VESSEL_IMAGE_ENV } from "../src/surface-env.js";
import { TEST_PASSPHRASE } from "./support/found-route.js";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 });

const SLOTS = [{ t: 1, pins: [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }] }];
const saved: Record<string, string | undefined> = {};
const setEnv = (k: string, v: string | undefined): void => {
  if (!(k in saved)) saved[k] = process.env[k];
  if (v === undefined) delete process.env[k]; else process.env[k] = v;
};
let root = "";

beforeEach(() => {
  seatReadBackStandIn(true);
  root = mkdtempSync(join(tmpdir(), "lares-upnames-"));
  setEnv("LAR_ROOT", root);
  setEnv("LAR_PULAMA_HAND", undefined);
  setEnv(VESSEL_IMAGE_ENV, undefined);
  writeFileSync(join(root, ".lar-test-scratch"), "");
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  setFoundingRoute(async () => SLOTS);
  seatFaceRoute(async () => SLOTS);
  door.answer = null; door.sent = []; door.relations = {};
});
afterEach(() => {
  seatReadBackStandIn(false);
  seatCustody(null);
  vi.restoreAllMocks();
  door.answer = null;
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  for (const k of Object.keys(saved)) delete saved[k];
  rmSync(root, { recursive: true, force: true });
});

const PETS = ["steward", "heron", "egret"];
const leafOf = (face: unknown) => ({ leaves: [{ leaf: `faces/${PETS[Number(face)]}/`, reading: { landed: 1, refused: [], standsOff: [], unanswered: 0 } }] });

/** The standing vessel, as the stand's step meets it over the custody door: its key held, faces 0..2 lit, `worn` as named. */
function vesselAnswers(opts: { worn: number | null; tornAt?: number }): (frame: Frame) => Frame | null {
  let worn = opts.worn;
  return (f) => {
    if (f["op"] === "custody") return { op: "custody", unlocked: true, standing: "vessel" };
    if (f["op"] === "census") return { op: "census", facesLit: [0, 1, 2], ...(worn !== null ? { worn } : {}) };
    if (f["op"] === "wear") {
      worn = Number(f["face"]);
      if (f["settle"] !== true) return { op: "wear", face: f["face"], held: true };
      return { op: "wear", face: f["face"], held: true, pour: f["face"] === opts.tornAt ? { leaves: [{ leaf: `faces/${PETS[worn]}/`, failed: "the island refused the wave" }] } : leafOf(f["face"]) };
    }
    return null; // every other frame (a sealed act) finds no vessel, and the suite's holder answers it
  };
}

/** Found persona zero and two faces, then clear the label shelf as the keeper's read-only config bind leaves it. */
async function foundWithFacesInsideTheKeeper(): Promise<void> {
  expect(await cmdFound({ command: "found", positional: [], options: { name: PETS[0]!, faces: `${PETS[1]},${PETS[2]}` }, flags: { json: true, hearth: true } })).toBe(0);
  for (const r of labelledRelations()) { const l = readFaceLabel(r); if (l !== null) door.relations[l.handleIndex] = r; }
  expect(Object.keys(door.relations).sort()).toEqual(["0", "1", "2"]);
  rmSync(faceLabelsDir(), { recursive: true, force: true });
  expect(labelledRelations()).toEqual([]);
}

const standStep = () => cmdWear({ command: "wear", positional: [], options: {}, flags: { pour: true, json: true } });
const settles = () => door.sent.filter((f) => f["op"] === "wear" && f["settle"] === true).map((f) => f["face"]);
const lastWear = () => door.sent.filter((f) => f["op"] === "wear").at(-1)?.["face"];

describe("the stand names and pours every face the founding sealed", () => {
  test("RED U1: after the stand's step alone, every face stands labelled off its sealed pet-name and poured, resting on face 0", async () => {
    await foundWithFacesInsideTheKeeper();
    door.answer = vesselAnswers({ worn: 0 });
    expect(await standStep()).toBe(0);
    const labels = labelledRelations().map((r) => readFaceLabel(r)).map((l) => [l?.handleIndex, l?.petname]).sort();
    expect(labels).toEqual([[0, "steward"], [1, "heron"], [2, "egret"]]);
    expect([...new Set(settles())].sort()).toEqual([0, 1, 2]);
    expect(lastWear()).toBe(0);
  });

  test("U2: a vessel wearing none wears face 0 first, and every pour wears back onto it", async () => {
    door.answer = vesselAnswers({ worn: null });
    expect(await standStep()).toBe(0);
    const wears = door.sent.filter((f) => f["op"] === "wear");
    expect(wears[0]).toEqual({ op: "wear", face: 0, yes: true });
    expect(settles()).toEqual([1, 2, 0]);
    expect(lastWear()).toBe(0);
  });

  test("U2b: the face worn stays the rest face", async () => {
    door.answer = vesselAnswers({ worn: 2 });
    expect(await standStep()).toBe(0);
    expect(settles()).toEqual([0, 1, 2]);
    expect(lastWear()).toBe(2);
    // Each borrowed wear names the face it returns to; the rest face's own pour and each wear back name none.
    expect(door.sent.filter((f) => f["op"] === "wear").map((f) => [f["face"], f["returns"]])).toEqual([[0, 2], [2, undefined], [1, 2], [2, undefined], [2, undefined]]);
  });

  test("U3: a torn pour exits non-zero and names its face, and the other faces still pour", async () => {
    door.answer = vesselAnswers({ worn: 0, tornAt: 1 });
    expect(await standStep()).toBe(1);
    expect(settles()).toEqual([1, 2, 0]);
    expect(lastWear()).toBe(0);
  });
});
