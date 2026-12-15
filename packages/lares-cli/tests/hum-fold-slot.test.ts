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
  test("reads the stream a kilo wake speaks (wake.speaks.the-nouns): its stream's name, or the act an #/intent wake names", async () => {
    const wake = "lar:///ha.ka.ba/memory/wake/owed-0123456789abcdef";
    const env = { LARES_SUMMONED: `kahakaha@${wake}` };
    const shrine = "lar:///ha.ka.ba/shrine/spirit/kahakaha";
    const of = (fields: Record<string, string>) => async () => ({ fields, hash: null });
    expect(await streamFromWake(of({ to: "kahakaha", stream: `${shrine}/streams.wire.the-verbs` }), parseArgs([]), "kahakaha", env)).toBe("streams.wire.the-verbs");
    expect(await streamFromWake(of({ to: "kahakaha", stream: `${shrine}#/intent`, act: "ship-crates" }), parseArgs([]), "kahakaha", env)).toBe("ship-crates");
    await expect(streamFromWake(of({ to: "kahakaha", stream: `${shrine}#/intent` }), parseArgs([]), "kahakaha", env)).rejects.toThrow("spirit-stream-unidentified");
    await expect(streamFromWake(of({ to: "kahakaha", stream: "lar:///ha.ka.ba/shrine/spirit/another/x.y.z" }), parseArgs([]), "kahakaha", env)).rejects.toThrow("spirit-stream-unidentified");
  });
  test("reads the wake in the wiki its launch names, and a bare wake under the shrine's own recipe (ah.finds.its-stream)", async () => {
    const wake = "lar:///ha.ka.ba/memory/wake/d99752f0ab8a8699";
    const shrine = "lar:///ha.ka.ba/shrine/spirit/kahakaha";
    const reads: [string, string | undefined][] = [];
    // The forge wiki alone holds this wake, as a forge launch leaves it; the default recipe answers nothing for it.
    const wikis = async (_args: ReturnType<typeof parseArgs>, _label: string, title: string, recipe?: string) => {
      reads.push([title, recipe]);
      return recipe === "forge" ? { fields: { to: "kahakaha", stream: `${shrine}/ah.finds.its-stream` }, hash: null } : { fields: {}, hash: null };
    };
    expect(await streamFromWake(wikis, parseArgs([]), "kahakaha", { LARES_SUMMONED: `kahakaha@forge:${wake}` })).toBe("ah.finds.its-stream");
    expect(reads).toEqual([[wake, "forge"]]);
    await expect(streamFromWake(wikis, parseArgs([]), "kahakaha", { LARES_SUMMONED: `kahakaha@${wake}` })).rejects.toThrow("spirit-stream-unidentified");
    expect(reads.at(-1)).toEqual([wake, "default"]);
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
