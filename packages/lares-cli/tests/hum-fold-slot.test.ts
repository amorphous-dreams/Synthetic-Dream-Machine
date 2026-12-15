import { describe, expect, test } from "vitest";
import { laneFoldSlot } from "../src/commands/spirit/hum.js";
import { appendToStream, streamFromWake } from "../src/commands/spirit/slots.js";
import { parseArgs } from "../src/parse-args.js";

describe("a stream appends to its own shrine tiddler", () => {
  test("reads its bearing from the matching summoned wake", async () => {
    const wake = "lar:///ha.ka.ba/memory/wake/0123456789abcdef";
    const env = { LARES_SUMMONED: `kahakaha@${wake}` };
    const read = async (_args: ReturnType<typeof parseArgs>, label: string, title: string) => {
      expect([label, title]).toEqual(["ah", wake]);
      return { fields: { to: "kahakaha", bearing: "streams.wire.the-verbs" }, hash: null };
    };
    expect(await streamFromWake(read, parseArgs([]), "kahakaha", env)).toBe("streams.wire.the-verbs");
    await expect(streamFromWake(read, parseArgs([]), "another", env)).rejects.toThrow("spirit-stream-unidentified");
    await expect(streamFromWake(read, parseArgs([]), "kahakaha", { LARES_SUMMONED: "kahakaha" })).rejects.toThrow("spirit-stream-unidentified");
    const wrongWake = async () => ({ fields: { to: "another", bearing: "streams.wire.the-verbs" }, hash: null });
    await expect(streamFromWake(wrongWake, parseArgs([]), "kahakaha", env)).rejects.toThrow("spirit-stream-unidentified");
    const badBearing = async () => ({ fields: { to: "kahakaha", bearing: "../another" }, hash: null });
    await expect(streamFromWake(badBearing, parseArgs([]), "kahakaha", env)).rejects.toThrow("spirit-stream-unidentified");
  });
  test("creates and appends plain words through the tiddler door", async () => {
    const calls: Record<string, unknown>[] = [];
    const door = async (_args: ReturnType<typeof parseArgs>, _label: string, verb: string, args: Record<string, unknown>) => {
      expect(verb).toBe("tiddler-put");
      calls.push(args);
      return { decision: "put" };
    };
    const args = parseArgs([]);
    const shrine = "lar:///ha.ka.ba/shrine/spirit/kahakaha";
    await appendToStream(door, args, shrine, "streams.write.own-tiddler", "first words\nand more");
    await appendToStream(door, args, shrine, "streams.write.own-tiddler", "second words");
    expect(calls).toEqual([
      { recipe: "default", title: `${shrine}/streams.write.own-tiddler`, append: "first words\nand more", create: true },
      { recipe: "default", title: `${shrine}/streams.write.own-tiddler`, append: "second words", create: true },
    ]);
  });

  test("refuses invalid stream names, empty words, and refused writes", async () => {
    const args = parseArgs([]);
    const door = async () => ({ decision: "conflict" });
    await expect(appendToStream(door, args, "shrine", "../another", "words")).rejects.toThrow();
    await expect(appendToStream(door, args, "shrine", "stream", "  ")).rejects.toThrow();
    await expect(appendToStream(door, args, "shrine", "stream", "words")).rejects.toThrow("spirit-write-refused");
  });
});

describe("the lane fold lands talk where the record holds a slot", () => {
  test("a record holding #/open folds its talk there", () => {
    expect(laneFoldSlot(["#/entry", "#/open", "#/work-drives"], null)).toBe("#/open");
  });

  test("a shrine founded without #/open folds its talk into #/work-drives, never refusing on the slot it never had", () => {
    expect(laneFoldSlot(["#/entry", "#/kulana", "#/work-drives"], null)).toBe("#/work-drives");
  });

  test("an asked slot rides as asked", () => {
    expect(laneFoldSlot(["#/entry", "#/kulana", "#/work-drives"], "#/kulana")).toBe("#/kulana");
  });
});
