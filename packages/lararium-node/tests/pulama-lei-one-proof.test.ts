/**
 * pulama-lei-one-proof — `pulama-main.js lei kui '<terms>' --keeper <returns> [--yes]`: one route proof strings both halves.
 *
 * Operator 2026-12-04: "lei restrung, tho it did ask for my password twice and that's friction." The kukulu lei's vessel half and
 * its keeper half (the sealed restart slot) string in ONE hand act: the verb reads the route once and hands the same proof to both
 * door frames, so each door still proves the route itself (no weaker proof for either half). A refused vessel half strings no
 * keeper half. Meme: lar:///ha.ka.ba/kahua/memory/work/one-proof
 */
import { describe, expect, test } from "vitest";
import { PulamaVerbUsage, runHandVerb } from "../src/pulama-verbs.js";

const ROUTE = [{ kind: "passphrase", passphrase: "the-route" }];
const terms = (face: number) => ({ face, rite: "kukulu", branch: "main", returns: 3, after: null });

function ports(answer: (frame: Readonly<Record<string, unknown>>) => Record<string, unknown> | null = () => null) {
  const frames: Array<Record<string, unknown>> = [], asked: string[] = [];
  return {
    frames, asked,
    ask: async (frame: Readonly<Record<string, unknown>>) => {
      frames.push({ ...frame });
      const own = answer(frame);
      if (own !== null) return own;
      if (frame["op"] === "status") return { op: "status", lit: true };
      if (frame["check"] === true) return { op: String(frame["op"]), reading: "ready" };
      return frame["op"] === "hoala-string" ? { op: "hoala-string", reading: "strung", returns: frame["returns"] } : { op: "lei", reading: "signed", face: frame["face"] };
    },
    route: async (label: string) => { asked.push(label); return "the-route"; },
  };
}

describe("one route proof strings both halves of the kukulu lei", () => {
  test("RED: `lei kui <terms> --keeper 3` reads the route ONCE, checks both halves before it, signs the vessel half and strings the keeper half under that same proof; the prompt names one route, both halves strung", async () => {
    const p = ports();
    const answer = await runHandVerb("lei", ["kui", JSON.stringify(terms(0)), "--keeper", "3"], p);
    expect(p.asked).toHaveLength(1);
    expect(p.asked[0]).toMatch(/one route, both halves strung/);
    expect(p.asked[0]).toMatch(/keeper half of 3 return/);
    expect(p.frames).toEqual([
      { op: "status" },
      { op: "lei", act: "kui", ...terms(0), check: true },
      { op: "hoala-string", returns: 3, check: true },
      { op: "lei", act: "kui", ...terms(0), credentials: ROUTE },
      { op: "hoala-string", returns: 3, credentials: ROUTE },
    ]);
    expect(answer).toEqual({ op: "lei", reading: "signed", face: 0, keeper: { op: "hoala-string", reading: "strung", returns: 3 } });
  });

  test("RED: every face under one route, then the keeper half under the same route; `--yes` confirms the keeper's count", async () => {
    const p = ports();
    const answer = await runHandVerb("lei", ["kui", JSON.stringify({ faces: [terms(0), terms(2)] }), "--keeper", "40", "--yes"], p);
    expect(p.asked).toHaveLength(1);
    expect(p.frames.filter((f) => f["credentials"] !== undefined).map((f) => [f["op"], f["face"] ?? f["returns"]])).toEqual([["lei", 0], ["lei", 2], ["hoala-string", 40]]);
    expect(p.frames.find((f) => f["op"] === "hoala-string" && f["credentials"] !== undefined)).toEqual({ op: "hoala-string", returns: 40, confirm: true, credentials: ROUTE });
    expect(answer).toMatchObject({ op: "lei", act: "kui", reading: "signed", keeper: { reading: "strung", returns: 40 } });
  });

  test("RED: a refused vessel half strings no keeper half; the answer reads the vessel's refusal and carries no keeper", async () => {
    const p = ports((f) => f["op"] === "lei" && f["credentials"] !== undefined ? { op: "lei", reading: "ward-no-slot-opens", face: 0 } : null);
    const answer = await runHandVerb("lei", ["kui", JSON.stringify(terms(0)), "--keeper", "3"], p);
    expect(answer).toEqual({ op: "lei", reading: "ward-no-slot-opens", face: 0 });
    expect(p.frames.some((f) => f["op"] === "hoala-string" && f["credentials"] !== undefined)).toBe(false);
  });

  test("RED: a keeper half its door refuses before the route still lets the vessel half string, sends the keeper no route, and names the keeper's refusal; CONTROL: no `--keeper` reaches no keeper", async () => {
    const p = ports((f) => f["op"] === "hoala-string" && f["check"] === true ? { op: "hoala-string", reading: "hoala-device-unseated", detail: "no device" } : null);
    const answer = await runHandVerb("lei", ["kui", JSON.stringify(terms(0)), "--keeper", "3"], p);
    expect(p.asked).toHaveLength(1);
    expect(p.asked[0]).not.toMatch(/keeper half/);
    expect(p.frames.some((f) => f["op"] === "hoala-string" && f["credentials"] !== undefined)).toBe(false);
    expect(answer).toEqual({ op: "lei", reading: "signed", face: 0, keeper: { op: "hoala-string", reading: "hoala-device-unseated", detail: "no device" } });
    const plain = ports();
    await runHandVerb("lei", ["kui", JSON.stringify(terms(0))], plain);
    expect(plain.frames.some((f) => f["op"] === "hoala-string")).toBe(false);
  });

  test("RED: `--keeper` rides a kukulu kui alone, with a whole count; anything else reads as usage before the door", async () => {
    for (const arg of [
      ["restring", JSON.stringify({ ...terms(0), after: "c".repeat(64) }), "--keeper", "3"],
      ["unstring", JSON.stringify({ face: 0, rite: "kukulu", branch: "main", lei: "c".repeat(64) }), "--keeper", "3"],
      ["kui", JSON.stringify({ ...terms(0), rite: "push" }), "--keeper", "3"],
      ["kui", JSON.stringify(terms(0)), "--keeper", "0"],
      ["kui", JSON.stringify(terms(0)), "--keeper"],
      ["kui", JSON.stringify(terms(0)), "--keeper", "3", "--no"],
      ["kui", JSON.stringify(terms(0)), "--yes"],
    ]) {
      const p = ports();
      await expect(runHandVerb("lei", arg, p), JSON.stringify(arg)).rejects.toBeInstanceOf(PulamaVerbUsage);
      expect(p.frames).toEqual([]);
    }
  });
});
