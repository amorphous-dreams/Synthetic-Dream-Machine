/** `lares edge kapae device=<name> for-good=true`: whose hand types the card, what crosses to the vessel, and the words a person reads. */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import { faceFromCard, faceInception } from "@lararium/mesh/face-card";
import { hex } from "@lararium/mesh/crypto";

const seam = vi.hoisted(() => ({ calls: [] as unknown[][], answer: {} as Record<string, unknown> }));
vi.mock("../src/store-door.js", async (orig) => ({ ...(await orig<typeof import("../src/store-door.js")>()), storeVerb: async (...ask: unknown[]) => { seam.calls.push(ask); return { output: seam.answer[ask[0] as string], via: "vessel" }; } }));
const { cmdEdge, setEndSeatHand, setEndSeatShares } = await import("../src/commands/edge.js");
const { setFaceCardPrompt } = await import("../src/face-card-prompt.js");

const CARD = new Uint8Array(32).fill(5), KEY = "ab".repeat(32), HERE = "cd".repeat(32), TABLET = "ef".repeat(32);
const face = await faceFromCard(CARD, 0);
const prefix = (await faceInception(face)).prefix;
const phone = { key: KEY, name: "blue phone", here: false, aside: false, seated: true };
let said: string[];
const asked = vi.fn(async () => coldKeyCode(CARD));
beforeEach(() => {
  said = []; seam.calls = []; asked.mockClear();
  for (const at of ["log", "error"] as const) vi.spyOn(console, at).mockImplementation((line: string) => { said.push(line); });
  setFaceCardPrompt(asked);
  setEndSeatHand(() => ({ admit: "hand" }));
  setEndSeatShares({ vouch: async () => { seam.calls.push(["vouch"]); }, faces: async () => [{ handleIndex: 1, key: null, petname: "kai" }] });
  seam.answer = {
    "edge-device": { prefix, device: phone },
    "edge-seat-end": { did: "ended", went: [], device: { ...phone, aside: true, seated: false }, stays: [{ key: HERE, here: true, aside: false, seated: true }, { key: TABLET, name: "tablet", here: false, aside: false, seated: true }] },
  };
});
afterEach(() => vi.restoreAllMocks());
const run = (options: Record<string, string> = { device: "blue phone" }) => cmdEdge({ command: "edge", positional: ["kapae"], options, flags: { "for-good": true } } as never);

test("two keys grown off the card cross, for this act alone, and the card's words reach neither the vessel nor the screen", async () => {
  expect(await run()).toBe(0);
  expect(seam.calls.map((c) => [c[0], c[1]]), "this device seats its own guests before the lost one goes").toEqual([["edge-device", { device: "blue phone" }], ["vouch", undefined], ["edge-seat-end", { device: KEY }]]);
  expect(seam.calls[2]![4]).toEqual({ rootSeed: hex(face.root.seed), circleSeed: hex(face.circle.seed) });
  const code = coldKeyCode(CARD), everything = said.join("\n") + JSON.stringify(seam.calls);
  for (const secret of [code, hex(CARD)]) expect(everything).not.toContain(secret);
  for (const secret of [hex(face.root.seed), hex(face.circle.seed)]) expect(said.join("\n")).not.toContain(secret);
  expect(said.join("\n")).toContain("What it already holds stays readable on it");
  expect(said.join("\n")).toContain('Done. "blue phone" lost its seat for good.');
  expect(said.join("\n")).toContain("tablet: each hears of it the next time it connects");
});

test("a hand that reads as no person's gets refused before any card gets asked", async () => {
  setEndSeatHand(() => ({ refusal: "hand-act-only" }));
  expect(await run()).toBe(1);
  expect(asked).not.toHaveBeenCalled();
  expect(seam.calls.map((c) => c[0])).toEqual(["edge-device"]);
});

test("a seat that already left, and the device one types on, ask for no card", async () => {
  seam.answer["edge-device"] = { prefix, device: { ...phone, aside: true, seated: false } };
  expect(await run()).toBe(0);
  expect(said.join("\n")).toContain('"blue phone" lost its seat already');
  seam.answer["edge-device"] = { prefix, device: { ...phone, here: true } };
  expect(await run()).toBe(1);
  expect(asked).not.toHaveBeenCalled();
});

test("another face's card refuses here, and nothing crosses", async () => {
  setFaceCardPrompt(async () => coldKeyCode(new Uint8Array(32).fill(6)));
  expect(await run()).toBe(1);
  expect(seam.calls.map((c) => c[0])).toEqual(["edge-device"]);
  expect(said.join("\n")).toContain("another face");
  expect(said.join("\n")).toContain("lares edge kapae device='blue phone' for-good=true");
});

test("the word fits one device alone", async () => {
  expect(await run({ member: KEY })).toBe(2);
  expect(seam.calls).toEqual([]);
});

test("the device list names what a person still owes this device, and pass=true answers each one that waits", async () => {
  const devices = (options: Record<string, string>, flags: Record<string, boolean>) => cmdEdge({ command: "edge", positional: ["devices"], options, flags } as never);
  seam.answer = { "edge-devices": { prefix, devices: [phone], waits: ["This device waits."] }, "edge-device-pass": { passed: 1 } };
  expect(await devices({}, {})).toBe(0);
  expect(said).toContain("This device waits.");
  expect(await devices({}, { pass: true })).toBe(0);
  expect(said.at(-1)).toBe("Done. 1 pass given: each device calls that Nexus by itself from now on.");
  seam.answer["edge-device-pass"] = { passed: 0 };
  await devices({}, { pass: true });
  expect(said.at(-1)).toBe("None of your devices waits for a pass.");
  expect(seam.calls.map((c) => c[0])).toEqual(["edge-devices", "edge-device-pass", "edge-device-pass"]);
  expect(await devices({ name: "blue phone" }, { pass: true })).toBe(2);
});

test("RED whoever the lost device alone let in gets named, with the way to ask them back, and a guest nobody here knows gets counted", async () => {
  await run();
  expect(said.join("\n"), "CONTROL: nobody left, so nobody gets named").not.toContain("left with it");
  seam.answer["edge-seat-end"] = { ...seam.answer["edge-seat-end"] as object, went: [{ guest: "12".repeat(32), face: 1 }, { guest: "34".repeat(32), face: null }] };
  await run();
  const words = said.join("\n");
  expect(words).toContain("they left with it: kai, 1 guest this device knows no name for.");
  expect(words).toContain("lares wiki share <wiki> read=<face>");
  expect(words, "no guest shows by a key").not.toContain("34".repeat(32));
});

test("a landing that fails holds no ending back", async () => {
  setEndSeatShares({ vouch: async () => { throw new Error("no house answered"); }, faces: async () => [] });
  expect(await run()).toBe(0);
  expect(said.join("\n")).toContain("Your guests took no second seat first (no house answered)");
  expect(said.join("\n")).toContain('Done. "blue phone" lost its seat for good.');
});
