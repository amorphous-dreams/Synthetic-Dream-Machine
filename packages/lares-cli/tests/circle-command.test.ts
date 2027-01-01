/** THE TYPED FOLLOW (`lares circle`): which ask the house hears, what the person reads back, and that the command rests no file of its own. */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const house = vi.hoisted(() => ({ asks: [] as [string, Record<string, unknown>][], answer: {} as Record<string, unknown>, refuses: "" }));
vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    house.asks.push([verb, args]);
    return house.refuses ? { status: "error", requestId: "r", errorMessage: house.refuses } : { status: "done", requestId: "r", results: { summary: { ok: true, output: house.answer } } };
  },
}));
vi.mock("../src/env.js", async (orig) => ({ ...(await orig<typeof import("../src/env.js")>()), vesselDid: async () => `0x${"ab".repeat(32)}` }));
import { cmdCircle } from "../src/commands/circle.js";
import { toHandleCardCarriage } from "../src/handle-carriage.js";
import type { ParsedArgs } from "../src/parse-args.js";
import { HANDLE_CARD_DOMAIN, type HandleCard } from "@lararium/mesh/handle-card";

const BEN = `handle-${"b".repeat(64)}`, CARD = { kind: HANDLE_CARD_DOMAIN, nym: BEN, glamour: "Kiln", chain: [{}], parents: [], actCid: "a".repeat(64), sig: "00" } as unknown as HandleCard;
let root = "", lines: string[] = [];
const typed = (positional: string[], options: Record<string, string> = {}) => cmdCircle({ command: "circle", positional, options, flags: {} } as unknown as ParsedArgs);
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lares-circle-")); vi.stubEnv("LAR_ROOT", root); Object.assign(house, { asks: [], answer: {}, refuses: "" }); lines = [];
  for (const door of ["log", "error"] as const) vi.spyOn(console, door).mockImplementation((...said) => { lines.push(said.join(" ")); });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); rmSync(root, { recursive: true, force: true }); });

test("a follow with no card asks the house all the same, and says that no card has come", async () => {
  house.answer = { circle: "following", added: true, heard: "unheard" };
  expect(await typed(["add", BEN], { petname: "Benny" })).toBe(0);
  expect(house.asks).toEqual([["circle-add", { circle: "following", nym: BEN, petname: "Benny" }]]);
  expect(lines.join("\n")).toMatch(/"Benny" stands in your circle "following"[\s\S]*no card of theirs has come yet/);
  expect(readdirSync(root)).toEqual([]);
});
test("a card comes from a file or off the line, and names the person by itself", async () => {
  house.answer = { circle: "family", added: true, heard: "stands", word: "Kiln" };
  const file = join(root, "ben.json"); writeFileSync(file, JSON.stringify(CARD));
  for (const card of [file, `@${file}`, toHandleCardCarriage(CARD)]) expect(await typed(["add"], { to: "family", card })).toBe(0);
  expect(house.asks).toEqual(Array(3).fill(["circle-add", { circle: "family", nym: BEN, card: CARD }]));
  expect(lines.join("\n")).toContain('they go by "Kiln" in public today');
  expect([await typed(["add"], { card: join(root, "none") }), await typed(["add"]), house.asks.length]).toEqual([2, 2, 3]);
});
test("lifting a block names each circle they stand in again", async () => {
  house.answer = { circle: "blocked", removed: true, stands: ["following", "family"] };
  expect(await typed(["remove", BEN], { to: "blocked" })).toBe(0);
  expect(lines.join("\n")).toContain("they stand in: following, family.");
});
test("the list reads my word and their public one, and a refusal reads in the house's words", async () => {
  house.answer = { circles: [{ circle: "following", people: [{ nym: BEN, petname: "Benny", word: "Kiln" }] }, { circle: "muted", people: [] }] };
  expect(await typed(["list"])).toBe(0);
  expect(lines).toEqual(["following (1):", `  Benny · goes by "Kiln" · ${BEN.slice(0, 16)}…`]);
  house.refuses = "no-such-circle: no circle of yours goes by that word";
  expect(await typed(["remove", BEN], { to: "chess" })).not.toBe(0);
  expect(lines.at(-1)).toContain("no circle of yours goes by that word");
});
