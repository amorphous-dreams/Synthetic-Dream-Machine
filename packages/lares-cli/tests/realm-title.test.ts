/**
 * realm-title.test.ts — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK
 * (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm), THROUGH THE ISLAND BOOK ALONE
 * (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/crossing.reads.one-book).
 *
 * The first live Codex wake called `lares get title=lar://forge/ha.ka.ba/shrine/spirit/…` and read "no tiddler"; the cure reads the
 * authority as an ISLAND the vessel's book binds to a space. realm.holds.many-wikis read a realm first (its own index of wikis);
 * the recorded law un-does that (lar:///ha.ka.ba/memory/rulings/who-at-island: realms keep custody and leave the address; a SPACE
 * address names where a read lands; the operator, 2026-12-16: the authority names a SPACE, its recipe name serving as its word).
 * So the CLI, the door child and the summoned body read one book, the same book kilo's `wire` pass crosses through in the wiki VM,
 * and a realm folder standing under `LAR_ROOT` decides nothing.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { DoorUsage } from "../src/commands/door-call.js";
import { runDoorTool, type DoorCall } from "../src/mcp-door.js";
import { parseArgs } from "../src/parse-args.js";
import { realmTitleOf, realmTitleParams } from "../src/realm-title.js";
import { summonedStreamRef } from "../src/summoned-stream.js";
import { islandBookOf, islandBookOfRecords, islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { seatLabelRead } from "../src/island-book-door.js";

const STREAM = "ha.ka.ba/shrine/spirit/talos-sprite-awakens/talos.crest.hears-ci";
const FORGE = `lar://forge/${STREAM}`;
const HOME = `lar://default/${STREAM}`;
const HOSTLESS = `lar:///${STREAM}`;

/** A scratch house whose realms would have led under realm-first: the `kahu` realm holding two wikis, `forge` one named `forge-works`. */
const roots: string[] = [];
function house(): string {
  const root = mkdtempSync(join(tmpdir(), "realm-title-"));
  roots.push(root);
  mkdirSync(join(root, "realms", "forge", "wikis", "forge-works"), { recursive: true });
  mkdirSync(join(root, "realms", "kahu", "wikis", "kahu"), { recursive: true });
  mkdirSync(join(root, "config", "realm-labels"), { recursive: true });
  writeFileSync(join(root, "config", "realm-labels", "kahu.json"), JSON.stringify({ schema: "lar-realm-label", petName: "kahu", realms: [{ slug: "kahu", id: null }, { slug: "notes", id: null }], bags: [] }));
  return root;
}
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });
const ROOT = house();

/** The label records the worn face's daemon wiki holds (the plugin's shipped labels), as the door reads them. */
const LABELS = [{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }];
const BOOK = islandBookOfRecords(LABELS);
seatLabelRead(async () => LABELS);
const seat: CallSources = { read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => null, book: async () => BOOK };
const sent = async (argv: string[]): Promise<Record<string, unknown>> => ((await callPlan(parseArgs(argv), seat)).plan.args["params"] as Record<string, unknown>);

function planted(): { call: DoorCall; seen: Record<string, unknown>[] } {
  const seen: Record<string, unknown>[] = [];
  return { seen, call: async (p) => { seen.push(p); return { ok: true, output: { title: (p["params"] as Record<string, unknown>)["title"] } }; } };
}

describe("an absolute title reads in the space its island word binds, through the one book", () => {
  test("the pure read: an absolute title splits into its island and the hostless title; every other word names none", () => {
    expect(realmTitleOf(FORGE)).toEqual({ island: "forge", title: HOSTLESS });
    for (const word of [HOSTLESS, "Room 4", "lar://mara:operator@crossroads/operator.weighs.deps", "lar://Forge/x", "lar://forge", undefined, 3]) {
      expect(realmTitleOf(word), String(word)).toBeNull();
    }
  });

  test("the word names a space by its recipe name: the forge's, and `default` the worn face's wiki", async () => {
    expect(await sent(["get", `title=${FORGE}`, "face=1"])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["put", `title=${FORGE}`, "append=a line"])).toEqual({ title: HOSTLESS, recipe: "forge", append: "a line" });
    expect(await sent(["get", `title=${HOME}`])).toEqual({ title: HOSTLESS, recipe: "default" });
  });

  test("RED without (realm-first), GREEN with: a realm standing under LAR_ROOT never leads the word", async () => {
    const prior = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = ROOT;
    try {
      // Realm-first read the forge realm's one wiki (forge-works); the book binds `forge` to the forge space.
      expect(await sent(["get", `title=${FORGE}`])).toEqual({ title: HOSTLESS, recipe: "forge" });
      // A realm the book binds no island to stays out of reach: a realm never stands in an authority slot.
      await expect(sent(["get", `title=lar://kahu/${STREAM}`])).rejects.toThrow(/address-out-of-reach: .*names the island kahu.*it binds default, forge.*a realm never stands in an authority slot/);
    } finally {
      if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior;
    }
  });

  test("a recipe naming another space refuses as crossed; a word the book binds none to refuses as out of reach", async () => {
    expect(realmTitleParams({ title: FORGE, recipe: "default" }, BOOK)).toEqual({ refusal: expect.stringMatching(/^island-recipe-crossed: /) });
    await expect(sent(["get", "title=lar://elsewhere/ha.ka.ba/x"])).rejects.toThrow(DoorUsage);
    const book = islandBookOf({ labels: { elsewhere: "far-wiki" } });
    expect(realmTitleParams({ title: "lar://elsewhere/ha.ka.ba/x" }, book)).toEqual({ params: { title: "lar:///ha.ka.ba/x", recipe: "far-wiki" } });
  });

  test("THE HANDLE BOOK READS THROUGH who@ (island.book.wires-what-stands): `<who>@<slug>` reaches the space a handle label binds", () => {
    expect(realmTitleOf(`lar://kaimana@kwln/${STREAM}`)).toEqual({ island: "kaimana@kwln", title: HOSTLESS });
    expect(realmTitleOf("lar://mara:operator@crossroads/operator.weighs.deps"), "a session form names a speaker, never an island").toBeNull();
    const kwln = { title: islandLabelTitle("kaimana", "kwln"), owner: "kaimana", slug: "kwln", petname: "kwln-home", who: "kaimana" };
    const book = islandBookOfRecords([kwln]);
    expect(realmTitleParams({ title: `lar://kaimana@kwln/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "kwln" } });
    expect(realmTitleParams({ title: `lar://stranger@kwln/${STREAM}` }, book)).toEqual({ refusal: expect.stringMatching(/^address-out-of-reach: .*names the island stranger@kwln/) });
  });

  test("a realm prefix rides beside the authority: the book reads `<owner>:<slug>`, and words the ruling never stands refuse by name", () => {
    expect(realmTitleOf(`kahu:lar://notes/${STREAM}#/intent`)).toEqual({ island: "kahu:notes", title: `${HOSTLESS}#/intent` });
    const book = islandBookOf({ labels: { "kahu:notes": "notes" } });
    expect(realmTitleParams({ title: `kahu:lar://notes/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "notes" } });
    expect(realmTitleParams({ title: `kahu:lar://notes/${STREAM}` }, BOOK)).toEqual({ refusal: expect.stringMatching(/^address-out-of-reach: .*names the island kahu:notes/) });
    for (const [word, why] of [[`lar:lar://forge/${STREAM}`, /owner-lar/], [`kahu:forge:lar://notes/${STREAM}`, /stacked-prefix/], [`lar://notes.kahu/${STREAM}`, /dotted-slug/]] as const) {
      expect(realmTitleParams({ title: word }, BOOK), word).toEqual({ refusal: expect.stringMatching(new RegExp(`^address-never-stands: .*${why.source}`)) });
    }
  });

  test("CONTROL: a hostless title and a plain title pass untouched", async () => {
    expect(await sent(["get", `title=${HOSTLESS}`, "recipe=forge"])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["get", "title=Room 4"])).toEqual({ title: "Room 4" });
  });

  test("the door child reads alike: each record tool resolves through the book, whatever realms stand", async () => {
    const env = { LAR_ROOT: ROOT };
    const door = planted();
    await runDoorTool(door.call, "get", { title: FORGE }, env);
    await runDoorTool(door.call, "put", { title: FORGE, append: "x" }, env);
    await runDoorTool(door.call, "delete", { title: FORGE }, env);
    await runDoorTool(door.call, "rename", { title: FORGE, to: "lar:///ha.ka.ba/y" }, env);
    await runDoorTool(door.call, "put", { title: HOME, append: "y" }, env);
    expect(door.seen.map((p) => p["params"])).toEqual([
      { title: HOSTLESS, recipe: "forge" },
      { title: HOSTLESS, append: "x", recipe: "forge" },
      { title: HOSTLESS, recipe: "forge" },
      { title: HOSTLESS, to: "lar:///ha.ka.ba/y", recipe: "forge" },
      { title: HOSTLESS, append: "y", recipe: "default" },
    ]);
    await expect(runDoorTool(door.call, "get", { title: FORGE, recipe: "default" }, env)).rejects.toThrow(/island-recipe-crossed/);
    expect(door.seen).toHaveLength(5);
  });

  test("a summoned body's stream resolves alike: the book's space, a realm's folders deciding nothing", () => {
    const env = (address: string) => ({ LARES_SUMMONED: `talos-sprite-awakens@${address}`, LAR_ROOT: ROOT });
    expect(summonedStreamRef(env(FORGE), BOOK)?.recipe).toBe("forge");
    expect(summonedStreamRef(env(HOME), BOOK)?.recipe).toBe("default");
    expect(summonedStreamRef(env(`lar://kahu/${STREAM}`), BOOK)).toBeNull();
    // With no book in hand, the space's word names its recipe, and the door that takes the write answers for it.
    expect(summonedStreamRef(env(`lar://kahu/${STREAM}`))?.recipe).toBe("kahu");
  });

  test("RED WITHOUT: a space added as a label record reads reachable at the next read, with no rebuild", async () => {
    seatLabelRead(async () => [...LABELS, { title: islandLabelTitle("house", "herm") }]);
    try {
      const door = planted();
      await runDoorTool(door.call, "get", { title: `lar://herm/${STREAM}` }, {});
      expect(door.seen.map((p) => p["params"])).toEqual([{ title: HOSTLESS, recipe: "herm" }]);
    } finally { seatLabelRead(async () => LABELS); }
    await expect(runDoorTool(planted().call, "get", { title: `lar://herm/${STREAM}` }, {})).rejects.toThrow(/address-out-of-reach/);
  });
});

describe("a msg's `to` names another island and reads its space through the same book (msg.names.another-island)", () => {
  const FAR = "lar://default/ha.ka.ba/shrine/spirit/vulcan-sprite-awakens";
  test("an island the book binds rides to the VM whole; a pet and a hostless `to` ask the book nothing", async () => {
    expect(await sent(["msg", "stream=skein", `to=${FAR}`, "note=a word that crosses"])).toMatchObject({ to: FAR, stream: "skein" });
    expect(await sent(["msg", "stream=skein", "to=forge:lar://forge/ha.ka.ba/shrine/spirit/tern", "note=x"])).toMatchObject({ to: "forge:lar://forge/ha.ka.ba/shrine/spirit/tern" });
    const blind: CallSources = { ...seat, book: async () => { throw new Error("a pet asks the book nothing"); } };
    const plan = async (argv: string[]) => (await callPlan(parseArgs(argv), blind)).plan.args["params"] as Record<string, unknown>;
    expect(await plan(["msg", "stream=skein", "to=tern", "note=x"])).toMatchObject({ to: "tern" });
    expect(await plan(["msg", "stream=skein", "to=lar:///ha.ka.ba/shrine/spirit/tern", "note=x"])).toMatchObject({ to: "lar:///ha.ka.ba/shrine/spirit/tern" });
  });

  test("RED WITHOUT: an island the book binds no space to refuses by name before any entry lands, naming what the book binds", async () => {
    await expect(sent(["msg", "stream=skein", "to=lar://nowhere/ha.ka.ba/shrine/spirit/tern", "note=x"])).rejects.toThrow(/address-out-of-reach: to=lar:\/\/nowhere\/.* names the island nowhere.*it binds default, forge/);
    await expect(sent(["msg", "stream=skein", "to=kahu:lar://default/ha.ka.ba/shrine/spirit/tern", "note=x"])).rejects.toThrow(/address-out-of-reach.*kahu:default/);
    await expect(sent(["msg", "stream=skein", "to=lar:lar://default/ha.ka.ba/x", "note=x"])).rejects.toThrow(/address-never-stands/);
  });
});
