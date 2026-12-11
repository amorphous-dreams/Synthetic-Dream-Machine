/**
 * THE RESUME FORK (yin-collapse#14). A founding that stopped after custody sealed (a bare `found` before `hearth=true`, or a
 * hearth founding stopped at its card read-back) leaves a sealed tree a fresh process must open to finish. Only the vessel's
 * own image opens it (the founding one-shot, `LARES_VESSEL_IMAGE`), by the operator's route; a LAR_ROOT host house refuses
 * by name and names `reset`. `force=true` over a standing tree opens nothing, in either seat.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createHash } from "node:crypto";
import { cpSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { larIdentityDir, seatCustody, seatReadBackStandIn } from "@lararium/node";
import { dispatch } from "../src/bin/lares.js";
import { cmdFound } from "../src/commands/found.js";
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

test("a host house refuses to resume a stopped founding by name, and names reset", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 1");
  expect(errors.join("\n")).toMatch(/FoundingResumeRefused/);
  expect(errors.join("\n")).toMatch(/reset/);
});

test("the dispatcher names the resume refusal on one line, exit 1, no stack, and the identity home moves not a byte", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  const before = digest(larIdentityDir());
  expect(await dispatch(["found", "hearth=true", "name=keeper", "json=true"])).toBe(1);
  expect(errors.filter((l) => l.includes("FoundingResumeRefused")), errors.join("\n")).toHaveLength(1);
  expect(errors.join("\n")).toMatch(/reset/);
  expect(errors.join("\n")).not.toMatch(/^\s+at /m);
  expect(digest(larIdentityDir()), "the refused founding minted nothing in the identity home").toEqual(before);
});

test("a face after the founding on a host house refuses as its own act: it names the face's roads, never reset, and moves not a byte", async () => {
  freshProcess(false);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 0");
  freshProcess(false);
  errors = [];
  const before = digest(larIdentityDir());
  expect(await outcome(found({ face: "1", name: "second-face" }))).toBe("exit 1");
  const said = errors.join("\n");
  expect(said).toMatch(/FoundingResumeRefused: face h1 founds after the founding only inside the vessel's own image/);
  expect(said, "a late face stopped no founding").not.toMatch(/a founding stopped/);
  expect(said, "a late face never reads as a hearth to clear").not.toMatch(/reset/);
  expect(said).toMatch(/faces=<pet>/);
  expect(said).toMatch(/persona new 1 name=<pet>/);
  expect(digest(larIdentityDir()), "the refused face minted nothing in the identity home").toEqual(before);
});

test("a host house re-runs a finished bare founding idempotently: no sealed record, no key asked", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
});

test("the vessel's image finishes a bare founding's hearth in a fresh process", async () => {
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
