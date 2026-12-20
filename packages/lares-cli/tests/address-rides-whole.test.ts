/**
 * address-rides-whole.test.ts — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK
 * (lar:///ha.ka.ba/memory/rulings/who-at-island), THROUGH THE ISLAND BOOK ALONE
 * (lar:///ha.ka.ba/lares/api/pono/lar-uri#/islands).
 *
 * The first live Codex wake called `lares get title=lar://forge/ha.ka.ba/shrine/spirit/…` and read "no tiddler"; the cure reads the
 * authority as an ISLAND the vessel's book binds to a space. realm.holds.many-wikis read a realm first (its own index of wikis);
 * the recorded law un-does that (lar:///ha.ka.ba/memory/rulings/who-at-island: realms keep custody and leave the address; a SPACE
 * address names where a read lands; the operator, 2026-12-16: the authority names a SPACE, its recipe name serving as its word).
 * So the CLI and the summoned body read one book, the same book kilo's `wire` pass crosses through in the wiki VM,
 * and a realm folder standing under `LAR_ROOT` decides nothing.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { parseArgs } from "../src/parse-args.js";
import { summonedStreamRef } from "../src/summoned-stream.js";
import { islandBookOfRecords, islandLabelTitle } from "@lararium/mesh/spirit-summons";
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
const seat: CallSources = { read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => null };
const sent = async (argv: string[]): Promise<Record<string, unknown>> => ((await callPlan(parseArgs(argv), seat)).plan.args["params"] as Record<string, unknown>);


describe("the CLI sends an address as spoken; the vessel's call verb folds it (packages/lararium-mesh/tests/address-fold.test.ts)", () => {
  test("an absolute title rides whole to the call verb, beside every other param, and no door read stands in the CLI", async () => {
    expect(await sent(["get", `title=${FORGE}`])).toEqual({ title: FORGE });
    expect(await sent(["put", `title=${FORGE}`, "append=a line"])).toEqual({ title: FORGE, append: "a line" });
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

  test("a summoned body's stream resolves alike: the book's space, a realm's folders deciding nothing", () => {
    const env = (address: string) => ({ LARES_SUMMONED: `talos-sprite-awakens@${address}`, LAR_ROOT: ROOT });
    expect(summonedStreamRef(env(FORGE), BOOK)?.recipe).toBe("forge");
    expect(summonedStreamRef(env(HOME), BOOK)?.recipe).toBe("default");
    expect(summonedStreamRef(env(`lar://kahu/${STREAM}`), BOOK)).toBeNull();
    // With no book in hand, the space's word names its recipe, and the door that takes the write answers for it.
    expect(summonedStreamRef(env(`lar://kahu/${STREAM}`))?.recipe).toBe("kahu");
  });
});
