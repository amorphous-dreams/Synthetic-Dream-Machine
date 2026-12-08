/**
 * THE RESUME FORK (yin-collapse#14). A founding that stopped after custody sealed (a bare `found` before `hearth=true`, or a
 * hearth founding stopped at its card read-back) leaves a sealed tree a fresh process must open to finish. Only the vessel's
 * own image opens it (the founding one-shot, `LARES_IN_CONTAINER`), by the operator's route; a LAR_ROOT host house refuses
 * by name and names `reset`. `force=true` over a standing tree opens nothing, in either seat.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cpSync } from "node:fs";
import { join } from "node:path";
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { seatCustody, seatReadBackStandIn } from "@lararium/node";
import { cmdVessel } from "../src/commands/vessel.js";
import { IN_CONTAINER_ENV } from "../src/surface-env.js";
import type { ParsedArgs } from "../src/parse-args.js";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const found = (options: Record<string, string>, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "vessel", positional: ["found"], options, flags: { json: true, ...flags } });
const outcome = (args: ParsedArgs) => cmdVessel(args).then((code) => `exit ${code}`, (err: Error) => `${err.name}: ${err.message}`);

let house: Scratch;
let errors: string[];
const seat = process.env[IN_CONTAINER_ENV];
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
  if (seat === undefined) delete process.env[IN_CONTAINER_ENV]; else process.env[IN_CONTAINER_ENV] = seat;
  seatCustody(null);
  closeScratch(house);
});

/** A fresh founding process: it holds no seat, and it stands where the case puts it. */
function freshProcess(inImage: boolean): void {
  seatCustody(null);
  if (inImage) process.env[IN_CONTAINER_ENV] = "1"; else delete process.env[IN_CONTAINER_ENV];
}

test("a host house refuses to resume a stopped founding by name, and names reset", async () => {
  freshProcess(false);
  expect(await outcome(found({}))).toBe("exit 0");
  freshProcess(false);
  expect(await outcome(found({ name: "keeper" }, { hearth: true }))).toBe("exit 1");
  expect(errors.join("\n")).toMatch(/FoundingResumeRefused/);
  expect(errors.join("\n")).toMatch(/reset/);
});

test("a host house re-runs a finished bare founding idempotently: no sealed row, no key asked", async () => {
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
