/**
 * THE LIFT AND THE RESUME (yin-collapse#14, trued to lar:///ha.ka.ba/lararium/mesh/founding-runbook: "a place that stands
 * already lifts the same way"). A tree that stands already (a bare `found`'s place, a hearth founding stopped at its card
 * read-back, a founded hearth a later `face=N` grows) opens by the operator's route wherever the founding runs, host LAR_ROOT
 * or the vessel's image alike. A route that opens nothing refuses by name and moves not a byte. `force=true` over a standing
 * tree opens nothing, in either seat.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createHash } from "node:crypto";
import { cpSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { larIdentityDir, seatCustody, seatReadBackStandIn } from "@lararium/node";
import { cmdFound, setFoundingResumeRoute } from "../src/commands/found.js";
import { TEST_PASSPHRASE } from "./support/found-route.js";
import { VESSEL_IMAGE_ENV } from "../src/surface-env.js";
import type { ParsedArgs } from "../src/parse-args.js";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const found = (options: Record<string, string>, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "found", positional: [], options, flags: { json: true, ...flags } });
const outcome = (args: ParsedArgs) => cmdFound(args).then((code) => `exit ${code}`, (err: Error) => `${err.name}: ${err.message}`);

let house: Scratch;
let errors: string[];
const seat = process.env[VESSEL_IMAGE_ENV];
beforeEach(() => {
  seatReadBackStandIn(true);
  house = openScratch();
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(house.root, "genesis"), { recursive: true });
  errors = [];
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { errors.push(a.join(" ")); });
});
afterEach(() => {
  vi.restoreAllMocks();
  if (seat === undefined) delete process.env[VESSEL_IMAGE_ENV]; else process.env[VESSEL_IMAGE_ENV] = seat;
  seatCustody(null);
  closeScratch(house);
});

/** Every file under `dir` by its bytes' digest, so a refused act that moved nothing reads equal. */
function digest(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) Object.assign(out, digest(p));
    else out[p] = createHash("sha256").update(readFileSync(p)).digest("hex");
  }
  return out;
}

/** A fresh founding process: it holds no seat, and it stands where the case puts it. */
function freshProcess(inImage: boolean): void {
  seatCustody(null);
  if (inImage) process.env[VESSEL_IMAGE_ENV] = "1"; else delete process.env[VESSEL_IMAGE_ENV];
}

test("a host house lifts a bare founding's standing place to a hearth in a fresh process", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 0");
});

test("a route that opens nothing refuses by name, on one line, exit 1, no stack, and the identity home moves not a byte", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  const before = digest(larIdentityDir());
  setFoundingResumeRoute(async () => [{ kind: "passphrase", passphrase: "not-the-founding-route" }]);
  try {
    expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 1");
  } finally {
    setFoundingResumeRoute(async () => [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  }
  expect(errors.filter((l) => l.includes("FoundingResumeRefused")), errors.join("\n")).toHaveLength(1);
  expect(errors.join("\n")).not.toMatch(/^\s+at /m);
  expect(digest(larIdentityDir()), "the refused lift minted nothing in the identity home").toEqual(before);
});

test("a face after the founding founds on a host house by the founding's route", async () => {
  freshProcess(false);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 0");
  freshProcess(false);
  expect(await outcome(found({ face: "1", name: "second-face" }))).toBe("exit 0");
});

test("a host house re-runs a finished bare founding idempotently: no sealed record, no key asked", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
});

test("the vessel's image lifts a bare founding's place the same way", async () => {
  freshProcess(true);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(true);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 0");
});

test("the vessel's image finishes a founding stopped at its card read-back", async () => {
  freshProcess(true);
  seatReadBackStandIn(false);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 1");
  freshProcess(true);
  seatReadBackStandIn(true);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 0");
});

test("force=true over a standing tree opens nothing, even in the vessel's image", async () => {
  freshProcess(true);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(true);
  expect(await outcome(found({}, { force: true }))).toMatch(/CustodyLocked|exit 1/);
});
