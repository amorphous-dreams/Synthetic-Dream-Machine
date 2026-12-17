import { describe, expect, test } from "vitest";
import { laneFoldSlot } from "../src/commands/spirit/hum.js";
import { landAh, summonedStreamOf } from "../src/commands/spirit/slots.js";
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
  test("each breath lands as its own entry, create-only, and the stream's head never takes a put", async () => {
    const calls: Record<string, unknown>[] = [];
    const door = async (_args: ReturnType<typeof parseArgs>, _label: string, verb: string, args: Record<string, unknown>) => {
      expect(verb).toBe("tiddler-put");
      calls.push(args);
      return { decision: "put" };
    };
    const args = parseArgs([]);
    const title = "lar:///ha.ka.ba/shrine/spirit/kahakaha/streams.write.own-tiddler";
    const at = { title, recipe: "forge" };
    const t0 = new Date("2026-12-17T05:00:00.000Z");
    await landAh(door, args, at, "first words\nand more\n", { writer: "kahakaha", breath: "ah", now: t0 });
    await landAh(door, args, at, "second words", { writer: "kahakaha", breath: "ah", now: new Date(t0.getTime() + 1) });
    await landAh(door, args, at, "what stays open", { writer: "kahakaha", breath: "hum", now: new Date(t0.getTime() + 2) });
    expect(calls).toHaveLength(3);
    const titles = calls.map((c) => String(c["title"]));
    for (const t of titles) expect(t).toMatch(new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/ah/[0-9a-f]{8}$`));
    expect(new Set(titles).size).toBe(3);
    // No put ever names the head, and none appends: each entry rides create-only with its own words alone.
    for (const c of calls) { expect(c["title"]).not.toBe(title); expect(c["append"]).toBeUndefined(); expect(c["create"]).toBe(true); }
    expect(calls[0]).toEqual({ recipe: "forge", title: titles[0], create: true, text: "first words\nand more", fields: { writer: "kahakaha", bearing: "streams.write.own-tiddler", breath: "ah", created: "20261217050000000" } });
    expect(calls[1]!["text"]).toBe("second words");
    expect((calls[2]!["fields"] as Record<string, string>)["breath"]).toBe("hum");
  });

  test("an entry's h8 reads its birth fields, minted once: the same birth answers the same title", async () => {
    const titles: string[] = [];
    const door = async (_a: unknown, _l: string, _v: string, args: Record<string, unknown>) => { titles.push(String(args["title"])); return { decision: titles.length === 1 ? "put" : "exists" }; };
    const at = { title: "lar:///ha.ka.ba/shrine/spirit/kahakaha/streams.write.own-tiddler", recipe: "forge" };
    const birth = { writer: "kahakaha", breath: "ah" as const, now: new Date("2026-12-17T05:00:00.000Z") };
    const one = await landAh(door, parseArgs([]), at, "words", birth);
    const two = await landAh(door, parseArgs([]), at, "words", birth);
    expect(titles[0]).toBe(titles[1]);
    expect(one["title"]).toBe(two["title"]);
    expect(two["decision"]).toBe("exists");
  });

  test("refuses empty words and refused writes", async () => {
    const args = parseArgs([]);
    const door = async () => ({ decision: "conflict" });
    const at = { title: "lar:///ha.ka.ba/shrine/spirit/kahakaha/stream", recipe: "default" };
    const birth = { writer: "kahakaha", breath: "ah" as const, now: new Date() };
    await expect(landAh(door, args, at, "  ", birth)).rejects.toThrow();
    await expect(landAh(door, args, at, "words", birth)).rejects.toThrow("spirit-write-refused");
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
