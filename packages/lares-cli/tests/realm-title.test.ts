/**
 * realm-title.test.ts — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK
 * (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm).
 *
 * The first live Codex wake on the lit house called `lares get title=lar://forge/ha.ka.ba/shrine/spirit/…` (the address its
 * fold printed) and read "no tiddler": the record stands at the hostless title inside the forge's space. A realm-form title now
 * reads as `lar:///<path>` under `recipe=<the island's space>`, on the CLI and the door child alike; a `recipe=` naming another
 * space refuses by name, and an island this vessel holds no space for refuses as out of reach.
 */
import { describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { DoorUsage } from "../src/commands/door-call.js";
import { runDoorTool, type DoorCall } from "../src/mcp-door.js";
import { parseArgs } from "../src/parse-args.js";
import { realmTitleOf, realmTitleParams } from "../src/realm-title.js";

const STREAM = "ha.ka.ba/shrine/spirit/talos-sprite-awakens/talos.crest.hears-ci";
const REALM = `lar://forge/${STREAM}`;
const HOSTLESS = `lar:///${STREAM}`;

const sources: CallSources = {
  read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => null,
};
const sent = async (argv: string[]): Promise<Record<string, unknown>> =>
  ((await callPlan(parseArgs(argv), sources)).plan.args["params"] as Record<string, unknown>);

function planted(): { call: DoorCall; seen: Record<string, unknown>[] } {
  const seen: Record<string, unknown>[] = [];
  return { seen, call: async (p) => { seen.push(p); return { ok: true, output: { title: (p["params"] as Record<string, unknown>)["title"] } }; } };
}

describe("a realm-form title reads in its realm", () => {
  test("the pure read: a realm-form title splits into its island and the hostless title; every other word names none", () => {
    expect(realmTitleOf(REALM)).toEqual({ island: "forge", title: HOSTLESS });
    for (const word of [HOSTLESS, "Room 4", "lar://mara:operator@crossroads/operator.weighs.deps", "lar://Forge/x", "lar://forge", undefined, 3]) {
      expect(realmTitleOf(word), String(word)).toBeNull();
    }
  });

  test("RED: the CLI sent the realm-form title as written (no tiddler); GREEN: it sends the hostless title under the island's recipe", async () => {
    expect(await sent(["get", `title=${REALM}`, "recipe=forge", "face=1"])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["get", `title=${REALM}`])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["put", `title=${REALM}`, "append=a line"])).toEqual({ title: HOSTLESS, recipe: "forge", append: "a line" });
  });

  test("CONTROL: a hostless title, a plain title and a recipe the call names pass untouched", async () => {
    expect(await sent(["get", `title=${HOSTLESS}`, "recipe=forge"])).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(await sent(["get", "title=Room 4"])).toEqual({ title: "Room 4" });
  });

  test("a recipe naming another space refuses by name; an island the vessel holds no space for refuses as out of reach", async () => {
    await expect(sent(["get", `title=${REALM}`, "recipe=default"])).rejects.toThrow(DoorUsage);
    await expect(sent(["get", `title=${REALM}`, "recipe=default"])).rejects.toThrow(/realm-recipe-crossed: .*the forge island \(its space recipe=forge\), and the call named recipe=default/);
    await expect(sent(["get", "title=lar://elsewhere/ha.ka.ba/x"])).rejects.toThrow(/realm-out-of-reach: .*the elsewhere island.*it reaches forge/);
    expect(realmTitleParams({ title: REALM, recipe: "" })).toEqual({ params: { title: HOSTLESS, recipe: "forge" } });
  });

  test("the door child reads alike: each record tool sends the hostless title under the island's recipe, and refuses as the CLI does", async () => {
    const door = planted();
    await runDoorTool(door.call, "get", { title: REALM, recipe: "forge" });
    await runDoorTool(door.call, "put", { title: REALM, append: "x" });
    await runDoorTool(door.call, "delete", { title: REALM });
    await runDoorTool(door.call, "rename", { title: REALM, to: "lar:///ha.ka.ba/y" });
    expect(door.seen.map((p) => p["params"])).toEqual([
      { title: HOSTLESS, recipe: "forge" },
      { title: HOSTLESS, append: "x", recipe: "forge" },
      { title: HOSTLESS, recipe: "forge" },
      { title: HOSTLESS, to: "lar:///ha.ka.ba/y", recipe: "forge" },
    ]);
    await expect(runDoorTool(door.call, "get", { title: REALM, recipe: "default" })).rejects.toThrow(/realm-recipe-crossed/);
    expect(door.seen).toHaveLength(4);
  });
});
