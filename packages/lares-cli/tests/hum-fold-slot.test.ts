import { describe, expect, test } from "vitest";
import { laneFoldSlot } from "../src/commands/spirit/hum.js";
import { appendToStream, summonedStreamOf } from "../src/commands/spirit/slots.js";
import { parseArgs } from "../src/parse-args.js";

describe("a stream appends to its own shrine tiddler", () => {
  test("reads the stream tiddler its summons address names (wake.burns.into-the-stream), in the recipe its realm binds", () => {
    const shrine = "lar:///ha.ka.ba/shrine/spirit/kahakaha";
    const title = `${shrine}/streams.wire.the-verbs`;
    expect(summonedStreamOf("kahakaha", { LARES_SUMMONED: `kahakaha@lar://forge/ha.ka.ba/shrine/spirit/kahakaha/streams.wire.the-verbs` })).toEqual({ title, recipe: "forge", address: "lar://forge/ha.ka.ba/shrine/spirit/kahakaha/streams.wire.the-verbs" });
    expect(summonedStreamOf("kahakaha", { LARES_SUMMONED: `kahakaha@${title}` })).toEqual({ title, recipe: "default", address: title });
    expect(() => summonedStreamOf("another", { LARES_SUMMONED: `kahakaha@${title}` })).toThrow("spirit-stream-unidentified");
    expect(() => summonedStreamOf("kahakaha", { LARES_SUMMONED: "kahakaha" })).toThrow("spirit-stream-unidentified");
    expect(() => summonedStreamOf("kahakaha", { LARES_SUMMONED: "kahakaha@lar:///ha.ka.ba/memory/wake/0123456789abcdef" })).toThrow("spirit-stream-unidentified");
    expect(() => summonedStreamOf("kahakaha", { LARES_SUMMONED: `kahakaha@${shrine}#/intent` })).toThrow("spirit-stream-unidentified");
  });
  test("creates and appends plain words through the tiddler door", async () => {
    const calls: Record<string, unknown>[] = [];
    const door = async (_args: ReturnType<typeof parseArgs>, _label: string, verb: string, args: Record<string, unknown>) => {
      expect(verb).toBe("tiddler-put");
      calls.push(args);
      return { decision: "put" };
    };
    const args = parseArgs([]);
    const title = "lar:///ha.ka.ba/shrine/spirit/kahakaha/streams.write.own-tiddler";
    await appendToStream(door, args, { title, recipe: "forge" }, "first words\nand more");
    await appendToStream(door, args, { title, recipe: "forge" }, "second words");
    expect(calls).toEqual([
      { recipe: "forge", title, append: "first words\nand more", create: true },
      { recipe: "forge", title, append: "second words", create: true },
    ]);
  });

  test("refuses empty words and refused writes", async () => {
    const args = parseArgs([]);
    const door = async () => ({ decision: "conflict" });
    const at = { title: "lar:///ha.ka.ba/shrine/spirit/kahakaha/stream", recipe: "default" };
    await expect(appendToStream(door, args, at, "  ")).rejects.toThrow();
    await expect(appendToStream(door, args, at, "words")).rejects.toThrow("spirit-write-refused");
  });
});

describe("the lane fold lands talk where every distill lands, never in the streams view", () => {
  test("a shrine folds its talk into #/kulana", () => {
    expect(laneFoldSlot(["#/intent", "#/kulana", "#/streams"], null)).toBe("#/kulana");
  });

  test("a named fold slot the record lacks falls back to #/kulana, never to the #/streams view", () => {
    expect(laneFoldSlot(["#/intent", "#/kulana", "#/streams"], null, "#/open")).toBe("#/kulana");
  });

  test("an asked slot rides as asked", () => {
    expect(laneFoldSlot(["#/intent", "#/kulana", "#/streams"], "#/intent")).toBe("#/intent");
  });
});
