/**
 * realm-cmd — `lares realm list`: each realm on this house's disk, by its pet name. A realm gets made, renamed and filled by its
 * address (`tests/place-acts.test.ts` in lararium-tw5, `tests/e2e/a-wiki-keeps-its-realm.test.ts` in lararium-node).
 *
 *   RC1 the list says each wiki's folder, a label whose slug the catalog holds no entry for reads `(no wiki stands here)`, and with
 *       no vessel up nothing reads as absent
 *   RC2 a stray word and a verb the table lacks refuse as usage
 *   RC5 the help: `realm` stands in the table with one line on the list
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureRealmLabel } from "@lararium/node";
import { cmdRealm, type RealmDoors } from "../src/commands/realm.js";
import { COMMANDS, dispatch } from "../src/bin/lares.js";
import { heldWords } from "../src/commands/realm-doors.js";
import type { ParsedArgs } from "../src/parse-args.js";

let p: string;
let said: string[];
let live: boolean;
let doors: RealmDoors;
beforeEach(() => {
  p = mkdtempSync(join(tmpdir(), "lar-realm-cmd-"));
  said = []; live = false;
  doors = {
    projections: () => p,
    wikis: async () => (live ? ["notes", "elyncia"] : null),
    out: (l) => { said.push(l); },
    err: (l) => { said.push(l); },
  };
});
afterEach(() => { rmSync(p, { recursive: true, force: true }); vi.restoreAllMocks(); });

const args = (positional: string[]): ParsedArgs => ({ command: "realm", positional, options: {}, flags: { json: false } });
const run = (positional: string[]): Promise<number> => cmdRealm(args(positional), doors);

describe("lares realm", () => {
  test("a wiki a sibling face shares reads as standing, by the name its maker published, though it runs under an id", () => {
    expect(heldWords([{ slug: "elyncia" }, { slug: "notes-0123456789", word: "notes", maker: "x" }, null])).toEqual(["elyncia", "notes-0123456789", "notes"]);
  });

  test("RC1 list names a label whose slug the catalog holds no entry for as `(no wiki stands here)`; a catalogued slug draws no note", async () => {
    ensureRealmLabel(p, "works");     // an orphan label: no wiki in the catalog
    ensureRealmLabel(p, "elyncia");   // a real wiki the catalog names
    live = true;
    expect(await run(["list"])).toBe(0);
    const lines = said.join("\n").split("\n");
    expect(said.join("\n")).toContain(join(p, "realms", "elyncia", "wikis", "elyncia"));
    expect(lines.find((l) => l.includes("wiki works")), "the orphan says no wiki stands").toContain("(no wiki stands here)");
    expect(lines.find((l) => l.includes("wiki elyncia")), "a catalogued wiki draws no note").not.toContain("(");
    said = []; live = false;
    expect(await run(["list"])).toBe(0);
    expect(said.join("\n"), "no vessel answers the catalog: nothing reads as absent").not.toContain("(no wiki stands here)");
  });

  test("RC2 a stray word and a verb the table lacks refuse as usage", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const line of [["list", "stray"], ["move", "notes"], ["rename", "notes"]]) expect(await run(line), line.join(" ")).toBe(2);
  });

  test("RC5 the help keeps its entry: one line for the door on the list, depth on the unfold", async () => {
    const entry = COMMANDS.find((c) => c.name === "realm");
    expect(entry).toBeDefined();
    // The realm door flipped to its carriers (comms landings 10 + 23): its words render through the wiki; the contact walk's
    // `help` door reads that every verb its table answers routes to a carrier.
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await dispatch(["help"])).toBe(0);
    // Progressive display retires the screen budget: the list's rung names the door on one line, and `lares help realm` unfolds it.
    expect(out.join("\n").split("\n").filter((l) => /^\s+(✍ )?realm\s/.test(l))).toHaveLength(1);
  });
});
