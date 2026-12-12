/**
 * THE JOINEE'S ACTS RIDE ITS OWN VESSEL. `lares fleet join request|land|abandon` mint and land the joining face's keys under the
 * vessel key, and no command opens that key in its own process: each act rides the store door's entry into the standing, unlocked
 * vessel, a vessel that does not stand refuses `vessel-absent` before anything is asked, and a locked one refuses by its name.
 * A request whose face custody needs a route asks it only when the vessel names `face-route-absent`, parks it over the custody
 * door, and runs once more under that ref.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";

const seam = vi.hoisted(() => ({
  asked: [] as Array<[string, Record<string, unknown>]>,
  ran: [] as string[],
  routes: [] as string[],
  standing: { reading: "vessel", unlocked: true, composing: false } as Record<string, unknown>,
  wantsRoute: false,
}));

// The in-process runners: no joinee act may reach one.
vi.mock("@lararium/node", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@lararium/node")>()),
  runFleetJoinRequest: async () => { seam.ran.push("request"); return { kind: "request" }; },
  runFleetJoinLand: async () => { seam.ran.push("land"); },
  runFleetJoinAbandon: async () => { seam.ran.push("abandon"); return true; },
  ownedStore: async (_dir: string, use: (repo: unknown) => unknown) => { seam.ran.push("ownedStore"); return use({}); },
}));

vi.mock("../src/custody-door.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/custody-door.js")>()),
  vesselStanding: async () => seam.standing,
}));

vi.mock("../src/face-route-prompt.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/face-route-prompt.js")>()),
  handFaceRouteToVessel: async (_label: string, purpose: string) => { seam.routes.push(purpose); return "ref-1"; },
}));

vi.mock("../src/store-door.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/store-door.js")>();
  return {
    ...real,
    storeVerb: async (verb: string, args: Record<string, unknown>) => {
      seam.asked.push([verb, args]);
      if (verb === "fleet-join-request" && seam.wantsRoute && args["faceRouteRef"] === undefined) {
        // The vessel's own words: its FleetJoinRefused names the door before the want (`[lares fleet join] face-route-absent: …`).
        throw new real.StoreDoorRefusal("[lares fleet join] face-route-absent: face g1234 asks its own human route and none was given");
      }
      if (verb === "fleet-join-request") return { output: { request: { kind: "fleet-join-request" } }, via: "daemon" };
      if (verb === "fleet-join-abandon") return { output: { stood: true }, via: "daemon" };
      return { output: { landed: true }, via: "daemon" };
    },
  };
});

vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  readFileSync: () => JSON.stringify({ kind: "fleet-join-offer", nonce: "0".repeat(64) }),
}));

import { cmdFleet } from "../src/commands/fleet.js";
import { parseArgs } from "../src/parse-args.js";

const run = (...argv: string[]) => cmdFleet(parseArgs(["fleet", "join", ...argv]));

describe("the joinee's fleet acts ride its own vessel", () => {
  let errors: string[];
  beforeEach(() => {
    seam.asked = []; seam.ran = []; seam.routes = []; seam.wantsRoute = false;
    seam.standing = { reading: "vessel", unlocked: true, composing: false };
    errors = [];
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation((line: unknown) => { errors.push(String(line)); });
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  });

  test("request, land and abandon each ride their store door entry, and no runner runs in this process", async () => {
    expect(await run("request", "offer.json")).toBe(0);
    expect(await run("land", "answer.json")).toBe(0);
    expect(await run("abandon")).toBe(0);
    expect(seam.asked.map(([verb]) => verb)).toEqual(["fleet-join-request", "fleet-join-land", "fleet-join-abandon"]);
    expect(seam.asked[0]![1]["offer"]).toEqual({ kind: "fleet-join-offer", nonce: "0".repeat(64) });
    expect(seam.ran).toEqual([]);
    expect(seam.routes).toEqual([]);
  });

  test("no vessel standing: each act refuses vessel-absent, asks the door nothing, runs nothing", async () => {
    seam.standing = { reading: "none" };
    for (const argv of [["request", "offer.json"], ["land", "answer.json"], ["abandon"]]) {
      errors.length = 0;
      expect(await run(...argv), argv.join(" ")).toBe(1);
      expect(errors.join("\n"), argv.join(" ")).toMatch(/vessel-absent/);
      expect(errors.join("\n"), argv.join(" ")).toMatch(/lares wear/);
    }
    expect(seam.asked).toEqual([]);
    expect(seam.ran).toEqual([]);
  });

  test("a locked vessel refuses by its name and runs nothing", async () => {
    seam.standing = { reading: "vessel", unlocked: false, composing: false };
    expect(await run("land", "answer.json")).toBe(1);
    expect(errors.join("\n")).toMatch(/vessel-locked/);
    expect(seam.asked).toEqual([]);
    expect(seam.ran).toEqual([]);
  });

  test("a request whose face custody wants a route asks it once, parks it, and runs once more under the ref", async () => {
    seam.wantsRoute = true;
    expect(await run("request", "offer.json")).toBe(0);
    expect(seam.routes).toEqual(["fleet-join-request"]);
    expect(seam.asked.map(([verb, args]) => [verb, args["faceRouteRef"]])).toEqual([["fleet-join-request", undefined], ["fleet-join-request", "ref-1"]]);
    expect(seam.ran).toEqual([]);
  });
});
