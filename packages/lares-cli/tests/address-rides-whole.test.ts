/**
 * address-rides-whole.test.ts — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK
 * (lar:///ha.ka.ba/memory/rulings/who-at-island).
 *
 * The terminal and a summoned body hand the address on as spoken; the vessel reads its word by the caller's own names, as kilo's crossing
 * does. So a realm folder standing under `LAR_ROOT` decides nothing here.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { parseArgs } from "../src/parse-args.js";
import { summonedStreamRef } from "../src/summoned-stream.js";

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

const seat: CallSources = { read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => null };
const sent = async (argv: string[]): Promise<Record<string, unknown>> => ((await callPlan(parseArgs(argv), seat)).plan.args["params"] as Record<string, unknown>);


describe("the CLI sends an address as spoken; the vessel's call verb folds it (packages/lararium-mesh/tests/address-fold.test.ts)", () => {
  test("an absolute title rides whole to the call verb, beside every other param, and no door read stands in the CLI", async () => {
    expect(await sent(["get", `title=${FORGE}`])).toEqual({ title: FORGE });
    expect(await sent(["put", `title=${FORGE}`, "text=a line"])).toEqual({ title: FORGE, text: "a line" });
    expect(await sent(["get", `title=${HOME}`])).toEqual({ title: HOME });
    expect(await sent(["get", "title=lar://forge/", "filter=[tag[x]]"])).toEqual({ title: "lar://forge/", filter: "[tag[x]]" });
  });

  test("a file too long for one shell word rides beside its path, so a refusal names the file; a shorter one and stdin ride as words alone", async () => {
    const args = async (text: string, file: string) => (await callPlan(parseArgs(["put", "title=T", "recipe=shelf", `file=${file}`]), { ...seat, read: () => Buffer.from(text), stdin: async () => Buffer.from(text) })).plan.args;
    const long = "a".repeat(140_000);
    expect(await args(long, "/tmp/x.md")).toEqual({ verb: "put", params: { title: "T", recipe: "shelf", text: long }, surface: "cli", file: "/tmp/x.md" });
    expect(await args("short", "/tmp/x.md")).not.toHaveProperty("file");
    expect(await args(long, "-")).not.toHaveProperty("file");
  });

  test("CONTROL: a hostless title and a plain title pass untouched", async () => {
    expect(await sent(["get", `title=${HOSTLESS}`])).toEqual({ title: HOSTLESS });
    expect(await sent(["get", "title=Room 4"])).toEqual({ title: "Room 4" });
  });

  test("a summoned body's stream hands its wiki's word on as written, and a realm's folders decide nothing", () => {
    const env = (address: string) => ({ LARES_SUMMONED: `talos-sprite-awakens@${address}`, LAR_ROOT: ROOT });
    expect([FORGE, HOME, HOSTLESS, `lar://kahu/${STREAM}`].map((address) => summonedStreamRef(env(address))?.recipe)).toEqual(["forge", "default", "default", "kahu"]);
  });
});
