/**
 * ONE ROUTE, EVERY STEP (operator ruling 2026-12-09): while a founding runs, every face it founds takes the route the founding
 * read, with no question asked; each face still seals a tree of its own. Once the founding settles, a new face asks its own.
 */
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { SlotSpec } from "@lararium/mesh/keyslot-door";

let prompted = 0;
const typed: SlotSpec[] = [{ t: 1, pins: [{ kind: "passphrase", passphrase: "typed-for-the-face" }] }];
vi.mock("../src/custody-prompt.js", () => ({
  gatherFoundingRoute: async () => { prompted++; return typed; },
  requireTty: () => {},
}));

// The suite's setup file loaded the real prompt layer before this mock registered: reset the graph and load the module fresh.
let gatherNewFaceRoute: typeof import("../src/face-route-prompt.js").gatherNewFaceRoute;
let noteFoundingRoute: typeof import("../src/face-route-prompt.js").noteFoundingRoute;
beforeAll(async () => {
  vi.resetModules();
  ({ gatherNewFaceRoute, noteFoundingRoute } = await import("../src/face-route-prompt.js"));
});
const foundingRoute: SlotSpec[] = [{ t: 1, pins: [{ kind: "passphrase", passphrase: "typed-once-for-the-founding" }] }];

beforeEach(() => { prompted = 0; noteFoundingRoute(null); vi.spyOn(process.stdout, "write").mockImplementation(() => true); });

describe("the founding's one route", () => {
  test("RED: every face of a running founding takes the founding's route, and nothing prompts", async () => {
    noteFoundingRoute(foundingRoute);
    for (const label of ["persona zero", "h1", "h2"]) expect(await gatherNewFaceRoute({ label })).toBe(foundingRoute);
    expect(prompted).toBe(0);
  });

  test("CONTROL: once the founding settles, a new face asks a route of its own", async () => {
    noteFoundingRoute(foundingRoute);
    noteFoundingRoute(null);
    expect(await gatherNewFaceRoute({ label: "h3" })).toBe(typed);
    expect(prompted).toBe(1);
  });
});
