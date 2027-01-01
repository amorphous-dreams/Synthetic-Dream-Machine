/**
 * spirit-summons.test.ts — a stream's address read apart, its breath, what a wake on it hands the card, and the one wake line. The
 * line welds to the host launch tool: this suite runs `wakeLineOfStream` through the tool's own `launchPlan`.
 */
import { idOf, namesOf } from "./support/names.js";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, test } from "vitest";
import * as S from "../src/spirit-summons.js";

const H = "a".repeat(64);

test("one session key per pet and bearing", () => {
  expect(S.streamInstanceOf("cold-reader", "reader.cold.reads")).toMatch(/^[0-9a-f]{8}$/);
  expect(S.streamInstanceOf("cold-reader", "reader.warm.reads")).not.toBe(S.streamInstanceOf("cold-reader", "reader.cold.reads"));
});

describe("a record named with its hash", () => {
  test("a ref splits on its last @ whose tail holds no slash", () => {
    expect(S.refSplit("lar://a:b@host/x")).toEqual({ head: "lar://a:b@host/x", hash: null });
    expect(S.refSplit(`lar:///ha.ka.ba/memory/x@sha256:${H}`)).toEqual({ head: "lar:///ha.ka.ba/memory/x", hash: `sha256:${H}` });
  });
  test("reads the hex out of every canonical base the door names", () => {
    expect(S.canonicalHex(`sha256:${H}`)).toBe(H);
    expect(S.canonicalHex(`partial:#/orders:sha256:${H}`)).toBe(H);
    expect(S.canonicalHex("nothing")).toBe("");
  });
});

describe("what a stream hands", () => {
  test("a breath reads by its own words alone", () => {
    expect([S.breathOf({ breath: "om" }), S.breathOf({ breath: "cut" }), S.breathOf({ breath: "standing" })]).toEqual(["om", "cut", null]);
  });
  test("ONE CARD: a wake on a stream hands its card fields alone (the template composes every line), never a line of prose", () => {
    const own = "lar:///ha.ka.ba/shrine/spirit/cold-reader";
    const fields = S.streamWaking(S.streamPartsOf(`${own}/reader.cold.reads`)!, { model: "claude-fable-5-2", "msg-from": "lares-alpha", work: "read", place: "herm-lanai", text: " carry it \n" });
    expect(fields).toEqual({ at: `${own}/reader.cold.reads`, model: "claude-fable-5-2", words: "carry it", setter: "lares-alpha", work: "read" });
    expect(S.streamWaking(S.streamPartsOf(`${own}/reader.cold.reads`)!, null)).toEqual({ at: `${own}/reader.cold.reads`, model: "", words: "", setter: "", work: "" });
  });
});

describe("one wake line: the core writes it and the host launch tool takes it", () => {
  const TOOL = fileURLToPath(new URL("../../../tools/summon-launch.mjs", import.meta.url));
  const tool = async (): Promise<{ launchPlan: (ask: { cap: string; prompt: string; model?: string | null }) => { pet: string; bearing: string; shrine: string; turn: string } }> =>
    await import(/* @vite-ignore */ pathToFileURL(TOOL).href);
  const OWN = "lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  const FORGE_OWN = "lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  const HERM_OWN = "lar://herm/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  test("the pattern matches the line a stream speaks, the island leading its address, and nothing beside it", () => {
    for (const [island, own] of [["herm", HERM_OWN], ["forge", FORGE_OWN]] as const) {
      const line = S.wakeLineOfStream(OWN, island)!;
      expect(line).toBe(`lares spirit om cold-reader stream=${own}`);
      expect(S.WAKE_LINE.exec(line)!.slice(1, 5)).toEqual(["cold-reader", own, island, "cold-reader"]);
    }
    const line = `lares spirit om cold-reader stream=${OWN}`;
    expect(S.WAKE_LINE.test(line)).toBe(true);
    for (const bad of [`${line} face=1`, `${line} act=x`, `${line}\nand a brief`, `wake as cold-reader: ${line}`]) expect(S.WAKE_LINE.test(bad), bad).toBe(false);
    for (const bad of ["lar://Forge/", "lar://x@y/", "lar://forge:default/"]) expect(S.WAKE_LINE.test(`lares spirit om cold-reader stream=${bad}ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads`), bad).toBe(false);
  });
  test("a stream title reads apart into its pet, its shrine and its name; an address reads its island; the stream itself speaks the line or nothing", () => {
    expect(S.streamPartsOf(OWN)).toEqual({ pet: "cold-reader", shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader", name: "reader.cold.reads", title: OWN });
    expect(S.streamPartsOf("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent")?.name).toBe("#/intent");
    for (const bad of ["lar:///ha.ka.ba/shrine/spirit/cold-reader", "lar:///ha.ka.ba/shrine/spirit/cold-reader#/kulana", "lar:///ha.ka.ba/memory/x/y"]) expect(S.streamPartsOf(bad), bad).toBeNull();
    expect(S.streamRefOf(FORGE_OWN)).toMatchObject({ pet: "cold-reader", title: OWN, island: "forge", address: FORGE_OWN });
    expect(S.streamRefOf(OWN)).toMatchObject({ title: OWN, island: null });
    for (const bad of ["forge:" + OWN, "lar://forge/ha.ka.ba/memory/wake/x", "lar://For+ge/ha.ka.ba/shrine/spirit/cold-reader/x", ""]) expect(S.streamRefOf(bad), bad).toBeNull();
    expect(S.streamAddressOf(OWN, null)).toBe(OWN);
    expect(S.streamAddressOf(OWN, "forge")).toBe(FORGE_OWN);
    // A reader binds an island to the space it runs through the book its label records hold; an island it binds none for reads out of reach.
    const book = namesOf(["forge"]);
    expect([S.spaceOfIsland("forge", "default", book), S.spaceOfIsland(null, "default", book), S.spaceOfIsland("elyncia", "default", book)]).toEqual(["forge", "default", null]);
    const friends = namesOf([], { handed: [{ slug: idOf("garden"), maker: "1b1b1b1b", handle: "garden" }], realms: [{ owner: "ana", slug: "garden", space: idOf("garden"), maker: true }] });
    expect([S.spaceOfIsland("ana@garden", "default", friends), S.spaceOfIsland("ben@garden", "default", friends)]).toEqual([idOf("garden"), null]);
    expect("recipeOfRealm" in S).toBe(false);
    // THE CARRIAGE ACT absolutizes here to there; a stream's address names its island.
    expect(S.carriedAddress(OWN, "forge")).toBe(FORGE_OWN);
    expect(S.carriedAddress(FORGE_OWN, "herm")).toBe(FORGE_OWN);
    expect([S.streamRefOf(FORGE_OWN)?.island, S.streamRefOf(OWN)?.island]).toEqual(["forge", null]);
    expect(S.wakeLineOfStream(OWN)).toBe(`lares spirit om cold-reader stream=${OWN}`);
    expect(S.wakeLineOfStream("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent")).toBe("lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent");
    expect(S.wakeLineOfStream("lar:///ha.ka.ba/memory/wake/0123456789abcdef")).toBeNull();
  });
  test("the host tool's launchPlan takes the line the core writes", async () => {
    const t = await tool();
    const line = S.wakeLineOfStream(OWN, "herm")!;
    const plan = t.launchPlan({ cap: "claude-cli", prompt: line, model: "claude-fable-5-2" });
    expect(plan).toMatchObject({ pet: "cold-reader", bearing: "reader.cold.reads", shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader" });
    expect(plan.turn).toContain(line);
  });
  test("a wake on a stream hands its address as it rests (absolute where it crosses), and its words off the stream's own fields", () => {
    const crossed = S.streamWaking(S.streamPartsOf(OWN)!, { act: "read-the-far-bank", text: "carry it" }, "forge");
    expect(crossed).toEqual({ at: FORGE_OWN, model: "", words: "carry it", setter: "", work: "" });
    expect(S.streamWaking(S.streamPartsOf(OWN)!, null).at).toBe(OWN);
  });
});
