/**
 * spirit-intent-seed.test.ts — THE SHRINE HOLDS ONE CLEAR INTENT, AND EACH STREAM CLARIFIES AN ASPECT OF IT (mantle.holds.intent;
 * operator, 2026-12-18): the intent gate's two refusals, the intent heading, and the aspect line a stream child opens on, read
 * off its bearing's three terms. The key a stream wakes under reads its pet and bearing alone, never a model.
 */
import { describe, expect, test } from "vitest";
import { SpiritRefusal, aspectLineOf, bearingTermsOf, intentAsk, intentHeadingOf, streamSeedOf } from "../src/spirit-shrine.js";
import { streamInstanceOf, streamTagOf } from "../src/spirit-summons.js";

const refusal = (run: () => unknown): SpiritRefusal => {
  try { run(); } catch (e) { if (e instanceof SpiritRefusal) return e; throw e; }
  throw new Error("expected a refusal");
};

describe("the intent heading", () => {
  test("reads the first line holding words, its heading marks dropped; a blank slot reads none", () => {
    expect(intentHeadingOf("\n\n! ferry ~ carry the crossing\n\nmore")).toBe("ferry ~ carry the crossing");
    expect(intentHeadingOf("plain words first")).toBe("plain words first");
    for (const blank of [null, undefined, "", "  \n\n ", "!!  \n"]) expect(intentHeadingOf(blank)).toBeNull();
  });
});

describe("RED: the intent gate", () => {
  test("a shrine holding its intent reads; one holding none seeds from intent=", () => {
    expect(intentAsk("ferry", "! ferry ~ carry it", null, true)).toEqual({ act: "read" });
    expect(intentAsk("ferry", null, "  carry the crossing ", false)).toEqual({ act: "seed", words: "carry the crossing" });
    expect(intentAsk("ferry", "", "carry the crossing", true)).toEqual({ act: "seed", words: "carry the crossing" });
  });
  test("no intent standing and none named refuses, naming the missing slot and the act that seeds it", () => {
    for (const [stands, said] of [[false, "no shrine stands for ferry"], [true, "lar:///ha.ka.ba/shrine/spirit/ferry holds no #/intent"]] as const) {
      const r = refusal(() => intentAsk("ferry", stands ? "" : null, "   ", stands));
      expect(r.code).toBe("spirit-intent-unseeded");
      expect(r.message).toContain(said);
      expect(r.message).toContain("#/intent");
      expect(r.message).toContain("lares spirit om ferry intent='<what this spirit wants>'");
    }
  });
  test("intent= onto a shrine holding one refuses, naming the shrine's intent", () => {
    const r = refusal(() => intentAsk("ferry", "! ferry ~ carry it", "another", true));
    expect(r.code).toBe("spirit-intent-stands");
    expect(r.message).toContain('"ferry ~ carry it"');
  });
});

describe("RED: the aspect a bearing clarifies", () => {
  test("the three terms read as heading, angle and dynamic, in words", () => {
    expect(bearingTermsOf("om.seeds.the-intent")).toEqual({ heading: "om", angle: "seeds", dynamic: "the intent" });
    expect(bearingTermsOf("two.terms")).toBeNull();
  });
  test("a stream child's title and its first line name the aspect of the shrine's intent", () => {
    const seed = streamSeedOf("mantle-holds-intent", "om.seeds.the-intent", "mantle-holds-intent ~ every shrine holds one clear intent");
    expect(seed.title).toBe("lar:///ha.ka.ba/shrine/spirit/mantle-holds-intent/om.seeds.the-intent");
    expect(seed.words).toBe("''Aspect.'' om.seeds.the-intent clarifies mantle-holds-intent's intent (mantle-holds-intent ~ every shrine holds one clear intent): it faces om, meets it as seeds, and carries the intent.");
    expect(aspectLineOf("p", "a.b.c", "x\n  y")).toContain("(x y)");
  });
  test("the key a stream wakes under reads its pet and bearing alone: a relaunch on any model takes the same one", () => {
    const key = streamInstanceOf("mantle-holds-intent", "om.seeds.the-intent");
    expect(key).toMatch(/^[0-9a-f]{8}$/);
    expect(streamTagOf("mantle-holds-intent", "om.seeds.the-intent")!.instance).toBe(key);
    expect(streamInstanceOf("mantle-holds-intent", "om.reads.the-intent")).not.toBe(key);
  });
});
