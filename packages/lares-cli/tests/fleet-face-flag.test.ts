/**
 * THE WORN FACE REACHES (rulings/the-worn-face-is-the-default-reach): `lares fleet join` names no face. The root holder's
 * offer and answer reach the store door with no face, which rides the worn face's session (`lares wear N` turns it), and a
 * face= on any act refuses at the binder before anything reaches the door.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";

// The joinee's acts ride the store door too (`fleet-joinee-rides-the-vessel.test.ts`): a refused act reaches no entry.
const seam = vi.hoisted(() => ({ asked: [] as Array<[string, Record<string, unknown>]> }));

vi.mock("../src/store-door.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/store-door.js")>()),
  storeVerb: async (verb: string, args: Record<string, unknown>) => {
    seam.asked.push([verb, args]);
    return { output: verb === "fleet-join-offer" ? { offer: { kind: "offer" } } : { answer: { kind: "answer" } } };
  },
}));
vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  readFileSync: () => JSON.stringify({ nonce: "0".repeat(64) }),
}));

import { cmdFleet } from "../src/commands/fleet.js";
import { parseArgs } from "../src/parse-args.js";

const run = (...argv: string[]) => cmdFleet(parseArgs(["fleet", "join", ...argv]));

describe("fleet join names no face", () => {
  beforeEach(() => {
    seam.asked = [];
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  });

  test("CONTROL: offer and answer ask the store door with no face", async () => {
    expect(await run("offer")).toBe(0);
    expect(await run("answer", "request.json")).toBe(0);
    expect(seam.asked.map(([verb, args]) => [verb, args["face"]])).toEqual([["fleet-join-offer", undefined], ["fleet-join-answer", undefined]]);
  });

  test("RED: face= on any act refuses at the binder, naming `lares wear N`, and asks nothing", () => {
    for (const argv of [["offer", "face=2"], ["answer", "request.json", "face=2"], ["request", "offer.json", "face=1"], ["land", "answer.json", "face=0"], ["abandon", "face=1"]]) {
      expect(() => parseArgs(["fleet", "join", ...argv]), argv.join(" ")).toThrow(/face-refused: .*lares wear N/);
    }
    expect(seam.asked).toEqual([]);
  });
});
