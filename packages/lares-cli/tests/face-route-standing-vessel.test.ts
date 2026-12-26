/**
 * A new face's route over a standing vessel's door: the door takes a passphrase route alone, so the bind asks no menu
 * (one route returns unasked) and no sheet ever prints. With no vessel standing, the
 * same gatherer still offers the sheet.
 */
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { houseFaceCard } from "./support/test-face-card.js";

const lines: string[] = [];
const asked: string[] = [];
const said: string[] = [];
const sent: Array<Record<string, unknown>> = [];
vi.mock("../src/prompt-secret.js", () => ({
  canPromptSecret: () => true,
  promptLine: async (label: string) => { asked.push(label); return lines.shift() ?? ""; },
  promptSecret: async (label: string) => { asked.push(label); return "read-back-words"; },
  promptSecretConfirmed: async () => "a-new-face-passphrase",
}));
vi.mock("../src/custody-door.js", () => ({
  sendCustodyFrame: async (frame: Record<string, unknown>) => { sent.push(frame); return { ref: "route-ref" }; },
}));

let face: typeof import("../src/face-route-prompt.js");
let node: typeof import("@lararium/node");
beforeAll(async () => {
  vi.resetModules();
  face = await import("../src/face-route-prompt.js");
  node = await import("@lararium/node");
});

beforeEach(() => {
  lines.length = 0; asked.length = 0; said.length = 0; sent.length = 0;
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { said.push(String(chunk)); return true; });
  node.seatFaceRoute(null);
  face.seatNewFaceRoute();
  node.seatFaceCard(houseFaceCard);
});

describe("RED a standing vessel's new face binds a passphrase with no menu and no sheet", () => {
  test("a standing vessel's door offers one route, so the bind asks no menu, says the route, and the passphrase binds", async () => {
    expect(await face.handFaceRouteToVessel("h2", "persona-new", { handleIndex: 2 })).toBe("route-ref");
    // NO SHEET PRINTED, no read-back asked, and no bind menu: the one route returns unasked.
    expect(said.join("")).not.toMatch(/PAPER PIN|sheet 1:/);
    expect(asked.filter((a) => /read sheet|bind/.test(a))).toEqual([]);
    expect(said.join("")).toMatch(/the route binds a passphrase \(.*stop the vessel to bind a paper sheet/s);
    const slots = sent[0]?.["slots"] as Array<{ pins: Array<{ kind: string }> }>;
    expect(slots.flatMap((s) => s.pins.map((p) => p.kind))).toEqual(["passphrase"]);
  });

  test("CONTROL: with no vessel standing, the same gatherer still offers the sheet", async () => {
    lines.push("p");
    await node.gatherFaceRoute("h3");
    expect(asked.find((a) => /bind/.test(a))).toMatch(/\[s\]heet/);
  });
});
