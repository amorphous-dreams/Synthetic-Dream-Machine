import { beforeEach, describe, expect, test, vi } from "vitest";

const seam = vi.hoisted(() => ({ calls: [] as Array<[string, Record<string, unknown>]>, output: { id: "intent-1", entries: [] } as Record<string, unknown> }));
vi.mock("../src/store-door.js", () => ({
  storeVerb: async (verb: string, args: Record<string, unknown>) => {
    seam.calls.push([verb, args]);
    return { output: seam.output };
  },
  StoreDoorRefusal: class extends Error {},
}));

const card = vi.hoisted(() => ({ asked: [] as string[][], answer: { ok: true } as Record<string, unknown> }));
vi.mock("../src/commands/call.js", () => ({
  askCard: async (args: { positional: string[] }) => { card.asked.push(args.positional); return card.answer; },
  printAnswer: () => 0,
}));

import { cmdIntent } from "../src/commands/intent.js";
import { cmdIntentRelay } from "../src/commands/intent-relay.js";
import { parseArgs } from "../src/parse-args.js";

const run = (...argv: string[]) => cmdIntent(parseArgs(["intent", ...argv]));

describe("intent CLI face", () => {
  beforeEach(() => { seam.calls = []; card.asked = []; card.answer = { ok: false, named: "affordance-unhandled", message: "no seat" }; seam.output = { id: "intent-1", entries: [], delegations: [] }; vi.spyOn(console, "log").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {}); });

  test("the worn face's reads ask their card; face= and json=true read the store door alone", async () => {
    card.answer = { ok: true };
    expect(await run("show", "one")).toBe(0);
    expect(await run("delegations")).toBe(0);
    expect(card.asked).toEqual([["show", "one"], ["delegations"]]);
    expect(seam.calls).toEqual([]);
    expect(await run("show", "face=0")).toBe(0);
    expect(await run("show", "json=true")).toBe(0);
    expect(card.asked).toHaveLength(2);
    expect(seam.calls.map(([verb]) => verb)).toEqual(["intent-show", "intent-show"]);
  });

  test("a place that draws no page reads the store door; any other refusal stops", async () => {
    for (const answer of [{ named: "place-faceless" }, { named: "vessel-locked" }, { named: "affordance-unhandled" }, { named: null, dark: true }]) {
      card.answer = { ok: false, message: "no page", ...answer };
      expect(await run("show")).toBe(0);
    }
    expect(seam.calls).toHaveLength(4);
    card.answer = { ok: false, named: "intent-view-no-capability", message: "intent-view-no-capability" };
    expect(await run("show")).toBe(1);
    expect(seam.calls).toHaveLength(4);
  });

  test("control: explicit h1 reaches issue; absent face reaches resolver for a sole-face positive", async () => {
    expect(await run("issue", "face-join", "face=1", `to=${"a".repeat(64)}`)).toBe(0);
    expect(seam.calls[0]).toEqual(["intent-issue", expect.objectContaining({ face: 1 })]);
    expect(await run("show")).toBe(0);
    expect(seam.calls[1]).toEqual(["intent-show", expect.not.objectContaining({ face: expect.anything() })]);
  });

  test("bare, negated and malformed face refuse before the store door", async () => {
    for (const arg of ["face=true", "face=false", "face=1.5", "face=-1"]) {
      expect(await run("show", arg)).toBe(1);
    }
    expect(seam.calls).toEqual([]);
  });

  test("show prints a duplicate and unknown outcome count; control prints a proven zero", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    seam.output = { entries: [{ id: "one", status: "unknown-frontier", winner: null, duplicates: ["duplicate-cid"], voidAfterAct: ["late-cid"], outcomeCount: "unknown" }], standing: "unknown", strayAnswers: ["stray-cid"], refused: [] };
    expect(await run("show", "face=0")).toBe(0);
    expect(lines.join("\n")).toMatch(/duplicate-cid.*late-cid.*outcomes=unknown/);
    lines.length = 0;
    seam.output = { entries: [{ id: "one", status: "open", winner: null, duplicates: [], voidAfterAct: [], outcomeCount: 0 }], standing: "stands", strayAnswers: [], refused: [] };
    expect(await run("show", "face=0")).toBe(0);
    expect(lines.join("\n")).toMatch(/outcomes=0/);
  });

  test("show with an id prints the words that save holds; CONTROL: the list names its verb and holds back the words", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    const entry = { id: "one", verb: "tiddler-put", status: "open", winner: null, duplicates: [], voidAfterAct: [], outcomeCount: 0 };
    seam.output = { entries: [{ ...entry, args: { title: "T", text: "words nobody landed" } }], standing: "stands", strayAnswers: [], refused: [] };
    expect(await run("show", "one", "face=0")).toBe(0);
    expect(seam.calls.at(-1)).toEqual(["intent-show", expect.objectContaining({ target: "one" })]);
    expect(lines.join("\n")).toContain("words nobody landed");
    lines.length = 0;
    seam.output = { ...seam.output, entries: [entry] };
    expect(await run("show", "face=0")).toBe(0);
    expect(lines.join("\n")).toMatch(/verb=tiddler-put/);
    expect(lines.join("\n")).not.toContain("words nobody");
  });
});

describe("intent CLI co-sign detail", () => {
  beforeEach(() => { seam.calls = []; seam.output = { id: "intent-1", entries: [] }; vi.spyOn(console, "error").mockImplementation(() => {}); });
  test("RED: ask without --detail carries none; CONTROL: --detail reaches the ask entry, and answer prints the act it approves", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    expect(await run("ask", "intent-1", "face=0")).toBe(0);
    expect(seam.calls[0]![1]).not.toHaveProperty("detail");
    const digest = "d".repeat(64);
    expect(await run("ask", "intent-1", "face=0", `detail=${digest}`)).toBe(0);
    expect(seam.calls[1]).toEqual(["intent-ask", expect.objectContaining({ target: "intent-1", detail: digest })]);
    seam.output = { cid: "answer-1", shown: { verb: "ward-push-lei", askedBy: "a".repeat(64), intent: "intent-1", detail: digest } };
    expect(await run("answer", "ask-1", "face=0", `executor=${"b".repeat(64)}`)).toBe(0);
    expect(lines.join("\n")).toMatch(new RegExp(`act ward-push-lei asked-by=a+ intent=intent-1 detail=${digest}\\nanswer-1`));
  });
});

describe("intent relay CLI", () => {
  beforeEach(() => { seam.calls = []; seam.output = { enabled: false, path: null, pin: null }; vi.spyOn(console, "log").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {}); });
  test("the relay acts as the worn face: enable, status and rotate send their entries with no face", async () => {
    expect(await cmdIntentRelay(parseArgs(["intent-relay", "enable"]))).toBe(0);
    expect(await cmdIntentRelay(parseArgs(["intent-relay", "status"]))).toBe(0);
    expect(await cmdIntentRelay(parseArgs(["intent-relay", "rotate"]))).toBe(0);
    expect(seam.calls).toEqual([["intent-relay-enable", {}], ["intent-relay-status", {}], ["intent-relay-rotate", {}]]);
  });
});
