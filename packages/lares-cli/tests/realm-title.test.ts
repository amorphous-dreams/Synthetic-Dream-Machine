/**
 * realm-title.test.ts — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK
 * (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm), AND A REALM NAMES A COLLECTION, NEVER A RECIPE
 * (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/realm.holds.many-wikis).
 *
 * The first live Codex wake called `lares get title=lar://forge/ha.ka.ba/shrine/spirit/…` and read "no tiddler"; the cure read the
 * authority `forge` as `recipe=forge`, which held only because the forge realm's one wiki shares its name. A realm MAY hold many
 * wikis (lar:///ha.ka.ba/memory/rulings/2026-12-09-owners-own-many), so an absolute title now resolves through the realm's OWN
 * index (`realms/<pet>/wikis/<slug>/`, its label's slugs): the one wiki it holds; of several, the one the call names or the one
 * the vessel answers holding the title; else a refusal listing them. An authority naming no realm reads as an island, as before.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { DoorUsage } from "../src/commands/door-call.js";
import { runDoorTool, type DoorCall } from "../src/mcp-door.js";
import { parseArgs } from "../src/parse-args.js";
import { realmIndexAt, realmTitleOf, realmTitleParams, type HoldsTitle } from "../src/realm-title.js";
import { summonedStreamRef } from "../src/summoned-stream.js";

const STREAM = "ha.ka.ba/shrine/spirit/talos-sprite-awakens/talos.crest.hears-ci";
const REALM = `lar://forge/${STREAM}`;
const HOSTLESS = `lar:///${STREAM}`;

/** A scratch house: the forge realm holding one wiki `forge`; the `kahu` realm holding two (`kahu` and `notes`, the second by label). */
const roots: string[] = [];
function house(): string {
  const root = mkdtempSync(join(tmpdir(), "realm-title-"));
  roots.push(root);
  mkdirSync(join(root, "realms", "forge", "wikis", "forge"), { recursive: true });
  mkdirSync(join(root, "realms", "kahu", "wikis", "kahu"), { recursive: true });
  mkdirSync(join(root, "config", "realm-labels"), { recursive: true });
  writeFileSync(join(root, "config", "realm-labels", "kahu.json"), JSON.stringify({ schema: 1, petName: "kahu", realms: [{ slug: "kahu", id: null }, { slug: "notes", id: null }], bags: [] }));
  return root;
}
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });
const ROOT = house();
const INDEX = realmIndexAt(ROOT);

/** A vessel that holds `title` in the named wikis alone. */
const holdsIn = (...wikis: string[]): HoldsTitle => async (recipe) => wikis.includes(recipe);

const seat = (holds: HoldsTitle = holdsIn()): CallSources => ({
  read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => null,
  realms: () => INDEX, holds,
});
const sent = async (argv: string[], holds?: HoldsTitle): Promise<Record<string, unknown>> =>
  ((await callPlan(parseArgs(argv), seat(holds))).plan.args["params"] as Record<string, unknown>);

function planted(held: readonly string[] = []): { call: DoorCall; seen: Record<string, unknown>[] } {
  const seen: Record<string, unknown>[] = [];
  return { seen, call: async (p) => {
    const params = p["params"] as Record<string, unknown>;
    // The probe: a get under a recipe answers ok only where that wiki holds the title.
    if (p["verb"] === "lar:///engine.record.reads" && Object.keys(params).length === 2 && typeof params["recipe"] === "string" && held.length > 0) {
      return held.includes(String(params["recipe"])) ? { ok: true, output: {} } : { ok: false, message: "no tiddler" };
    }
    seen.push(p);
    return { ok: true, output: { title: params["title"] } };
  } };
}

describe("an absolute title reads in the wiki its realm holds", () => {
  test("the pure read: an absolute title splits into its authority and the hostless title; every other word names none", () => {
    expect(realmTitleOf(REALM)).toEqual({ island: "forge", title: HOSTLESS });
    for (const word of [HOSTLESS, "Room 4", "lar://mara:operator@crossroads/operator.weighs.deps", "lar://Forge/x", "lar://forge", undefined, 3]) {
      expect(realmTitleOf(word), String(word)).toBeNull();
    }
  });

  test("the realms' own index reads each realm's wikis off its root and its label", () => {
    expect(INDEX.realms()).toEqual(["forge", "kahu"]);
    expect(INDEX.wikisOf("forge")).toEqual(["forge"]);
    expect(INDEX.wikisOf("kahu")).toEqual(["kahu", "notes"]);
    expect(INDEX.wikisOf("elsewhere")).toBeNull();
    expect(realmIndexAt(null).realms()).toEqual([]);
  });

  test("a realm holding one wiki: the address reads in that wiki", async () => {
    expect(await sent(["get", `title=${REALM}`, "face=1"])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["put", `title=${REALM}`, "append=a line"])).toEqual({ title: HOSTLESS, recipe: "forge", append: "a line" });
  });

  test("RED without (the realm's name read as its recipe), GREEN with: a realm holding two wikis reads in the one holding the title", async () => {
    const address = `lar://kahu/${STREAM}`;
    // The fused read sent recipe=kahu whatever wiki held the title; the realm's index asks, and the `notes` wiki holds it.
    expect(await sent(["get", `title=${address}`], holdsIn("notes"))).toEqual({ title: HOSTLESS, recipe: "notes" });
    expect(await sent(["get", `title=${address}`], holdsIn("kahu"))).toEqual({ title: HOSTLESS, recipe: "kahu" });
    // The call names which: no probe decides.
    expect(await sent(["get", `title=${address}`, "recipe=notes"], holdsIn("kahu"))).toEqual({ title: HOSTLESS, recipe: "notes" });
  });

  test("where several could, or none does, the read refuses by name, listing the realm's wikis; a recipe it holds none of refuses", async () => {
    const address = `lar://kahu/${STREAM}`;
    await expect(sent(["get", `title=${address}`], holdsIn("kahu", "notes"))).rejects.toThrow(DoorUsage);
    await expect(sent(["get", `title=${address}`], holdsIn("kahu", "notes"))).rejects.toThrow(/realm-wiki-unnamed: .*the kahu realm, which holds 2 wikis: kahu, notes; kahu and notes each hold .*recipe=<kahu\|notes>/);
    await expect(sent(["get", `title=${address}`], holdsIn())).rejects.toThrow(/realm-wiki-unnamed: .*none of them holds/);
    await expect(sent(["get", `title=${REALM}`, "recipe=default"])).rejects.toThrow(/realm-wiki-unheld: .*the forge realm, which holds the wiki forge; recipe=default names no wiki that realm holds/);
    expect(await realmTitleParams({ title: address }, { index: INDEX })).toEqual({ refusal: expect.stringMatching(/this hand holds no probe/) });
  });

  test("an authority naming no realm reads as an island this vessel binds; neither refuses as out of reach, naming both", async () => {
    const bare = realmIndexAt(null);
    expect(await realmTitleParams({ title: REALM }, { index: bare })).toEqual({ params: { title: HOSTLESS, recipe: "forge" } });
    expect(await realmTitleParams({ title: REALM, recipe: "default" }, { index: bare })).toEqual({ refusal: expect.stringMatching(/^island-recipe-crossed: /) });
    await expect(sent(["get", "title=lar://elsewhere/ha.ka.ba/x"])).rejects.toThrow(/address-out-of-reach: .*names elsewhere.*its realms: forge, kahu.*its islands: forge/);
  });

  test("CONTROL: a hostless title and a plain title pass untouched", async () => {
    expect(await sent(["get", `title=${HOSTLESS}`, "recipe=forge"])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["get", "title=Room 4"])).toEqual({ title: "Room 4" });
  });

  test("the door child reads alike: each record tool resolves through the realm's index, and asks the vessel where it holds several", async () => {
    const env = { LAR_ROOT: ROOT };
    const door = planted();
    await runDoorTool(door.call, "get", { title: REALM }, env);
    await runDoorTool(door.call, "put", { title: REALM, append: "x" }, env);
    await runDoorTool(door.call, "delete", { title: REALM }, env);
    await runDoorTool(door.call, "rename", { title: REALM, to: "lar:///ha.ka.ba/y" }, env);
    expect(door.seen.map((p) => p["params"])).toEqual([
      { title: HOSTLESS, recipe: "forge" },
      { title: HOSTLESS, append: "x", recipe: "forge" },
      { title: HOSTLESS, recipe: "forge" },
      { title: HOSTLESS, to: "lar:///ha.ka.ba/y", recipe: "forge" },
    ]);
    await expect(runDoorTool(door.call, "get", { title: REALM, recipe: "default" }, env)).rejects.toThrow(/realm-wiki-unheld/);
    expect(door.seen).toHaveLength(4);
    const two = planted(["notes"]);
    await runDoorTool(two.call, "put", { title: `lar://kahu/${STREAM}`, append: "y" }, env);
    expect(two.seen.map((p) => p["params"])).toEqual([{ title: HOSTLESS, append: "y", recipe: "notes" }]);
  });

  test("a summoned body's stream resolves alike: its realm's one wiki, never a guess among several", () => {
    const env = (address: string) => ({ LARES_SUMMONED: `talos-sprite-awakens@${address}`, LAR_ROOT: ROOT });
    expect(summonedStreamRef(env(REALM), undefined, INDEX)?.recipe).toBe("forge");
    expect(summonedStreamRef(env(`lar://kahu/${STREAM}`), undefined, INDEX)).toBeNull();
  });
});
