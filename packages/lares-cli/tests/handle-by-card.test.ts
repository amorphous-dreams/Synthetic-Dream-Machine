/** `lares handle …` at a house that joined the face: the card signs, its words stay here, and a house holding the root asks for none. */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import { faceFromCard, faceInception } from "@lararium/mesh/face-card";
import { hex } from "@lararium/mesh/crypto";

const seam = vi.hoisted(() => ({ calls: [] as unknown[][], answer: {} as Record<string, unknown> }));
vi.mock("../src/store-door.js", async (orig) => ({ ...(await orig<typeof import("../src/store-door.js")>()), storeVerb: async (...ask: unknown[]) => { seam.calls.push(ask); return { output: seam.answer[ask[0] as string], via: "vessel" }; } }));
const { cmdHandle, setNameHand } = await import("../src/commands/handle.js");
const { setFaceCardPrompt } = await import("../src/face-card-prompt.js");

const CARD = new Uint8Array(32).fill(5), face = await faceFromCard(CARD, 0), prefix = (await faceInception(face)).prefix;
const KEYS = { rootSeed: hex(face.root.seed), circleSeed: hex(face.circle.seed) };
const asked = vi.fn(async () => coldKeyCode(CARD));
let out: string[], err: string[];
beforeEach(() => {
  out = []; err = []; seam.calls = []; asked.mockClear();
  vi.spyOn(console, "log").mockImplementation((line: string) => { out.push(line); });
  vi.spyOn(console, "error").mockImplementation((line: string) => { err.push(line); });
  setFaceCardPrompt(asked); setNameHand(() => ({ admit: "hand" }));
  const card = { glamour: "Walking Guru", nym: "ab".repeat(32), actCid: "cd".repeat(32), parents: [] };
  seam.answer = { "handle-signer": { held: false, prefix }, "handle-publish": { card }, "handle-rotate": { card }, "handle-burn": { card }, "handle-take-down": { moved: true }, "handle-put-back": { moved: true }, "handle-attest": { statement: { prefix: "p" } } };
});
afterEach(() => vi.restoreAllMocks());
const run = (sub: string, rest: string[] = [], options: Record<string, string> = {}, flags: Record<string, boolean> = {}) => cmdHandle({ command: "handle", positional: [sub, ...rest], options, flags } as never);

test.for([["publish", ["Walking Guru"], {}], ["take-down", [], {}], ["put-back", [], {}], ["rotate", [], {}], ["burn", [], {}], ["attest", [], { surface: "dns-control", subject: "example.net" }]] as const)("RED %s crosses with the keys one card grew, and no word of the card", async ([act, rest, options]) => {
  expect(await run(act, [...rest], options)).toBe(0);
  expect(seam.calls.map((c) => c[0])).toEqual(["handle-signer", `handle-${act}`]);
  expect(seam.calls[1]![4]).toEqual(KEYS);
  const everything = [...out, ...err].join("\n") + JSON.stringify(seam.calls);
  for (const secret of [coldKeyCode(CARD), hex(CARD)]) expect(everything).not.toContain(secret);
  if (act === "attest") expect(out, "a statement prints alone").toEqual([JSON.stringify({ prefix: "p" })]);
});

test("CONTROL a house that holds the root asks for no card, and the face named on the line rides both asks", async () => {
  seam.answer["handle-signer"] = { held: true, prefix };
  expect(await run("take-down", [], { persona: "1" })).toBe(0);
  expect(asked).not.toHaveBeenCalled();
  expect(seam.calls.map((c) => [c[0], c[1], c[4]])).toEqual([["handle-signer", { handleIndex: 1 }, undefined], ["handle-take-down", { handleIndex: 1 }, undefined]]);
});

test("RED a hand that reads as no person's, and another face's card, each refuse before the act", async () => {
  setNameHand(() => ({ refusal: "hand-act-only" }) as never);
  expect(await run("rotate")).toBe(1);
  expect(asked).not.toHaveBeenCalled();
  setNameHand(() => ({ admit: "hand" }));
  setFaceCardPrompt(async () => coldKeyCode(new Uint8Array(32).fill(6)));
  expect(await run("rotate")).toBe(1);
  expect(err.join("\n")).toContain("card-another-face");
  expect(new Set(seam.calls.map((c) => c[0]))).toEqual(new Set(["handle-signer"]));
});
