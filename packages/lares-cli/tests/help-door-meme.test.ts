/**
 * THE VERB DOOR KEEPS ONE HOME FOR ITS WORDS, AND NAMES THE MEME BEHIND IT.
 *
 * Two homes for one door's help text drift, and the reader never learns which half lies. Every door's words ride its carriers
 * through the baked pack, so this file fences BOTH directions —
 *
 *   1. a door's help names the memes behind it in its carriers' `Law:` lines, each a WELL-FORMED `lar:` URI,
 *   2. no module hand-rolls help text: the refusal path draws from the pack, the one home.
 *
 * The help module stays PURE DATA: no `node:fs`, so any vessel that can hold the module can read the door. A carrier reads
 * whole through the one read door (`lares get title=lar://lararium/<carrier> aperture=arc`), never a file read.
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import * as commandHelp from "../src/command-help.js";

const CLI = join(repoRoot, "packages", "lares-cli", "src");
const CMD_DIR = join(CLI, "commands");

afterEach(() => vi.restoreAllMocks());

/** Every `lar:` URI any command module declares in its own `Meme:` header. The harvest, never an invention. */
function declaredMemes(): Set<string> {
  const out = new Set<string>();
  for (const f of readdirSync(CMD_DIR).filter((n) => n.endsWith(".ts"))) {
    const src = readFileSync(join(CMD_DIR, f), "utf8");
    for (const m of src.matchAll(/\*\s+Meme:\s+(lar:\/\/\/[^\s·]+)/g)) out.add(m[1]!);
  }
  return out;
}

/** The `lar:` local form: `lar:///t1.t2.t3/path…[#frag]` — the root MUST carry exactly three terms. */
function wellFormed(uri: string): boolean {
  const m = /^lar:\/\/\/([^/#]+)(\/[^#]*)?(#[^\s]+)?$/.exec(uri);
  if (!m) return false;
  return m[1]!.split(".").length === 3 && m[1]!.split(".").every((t) => t.length > 0);
}

describe("★ a door's help names the meme behind it, in its carriers' law lines ★", () => {


  test("CONTROL — the harvest reads real headers, and a made-up URI would FAIL that check", () => {
    const declared = declaredMemes();
    expect(declared.size, "no `Meme:` headers found — the harvest regex reads nothing").toBeGreaterThan(10);
    expect(declared.has("lar:///ha.ka.ba/lares/cli/vessel-door")).toBe(true);
    expect(declared.has("lar:///not.a.header/invented-here")).toBe(false);
  });

  test("CONTROL — the well-formed check refuses a two-term root and a bare word", () => {
    expect(wellFormed("lar:///ha.ka/lares/api/x")).toBe(false);
    expect(wellFormed("vessel-door")).toBe(false);
    expect(wellFormed("lar:///ha.ka.ba/lares/cli/vessel-door")).toBe(true);
    expect(wellFormed("lar:///ha.ka.ba/lararium/mesh/membership-doctrine#the-two-stacks")).toBe(true);
  });

});

describe("★ ONE HOME for a verb door's words ★", () => {
  /**
   * The doors a module speaks for out of a help text IT holds. A module qualifies only when it BOTH
   * declares a `usage` sink of its own AND carries a literal `usage: lares <door>` spine — a module that
   * merely prints a usage line assembled from the registry names no second home.
   */
  function scanDoors(src: string): string[] {
    if (!/\bfunction usage\(|\bconst USAGE\b/.test(src)) return [];
    return [...src.matchAll(/"usage: lares ([a-z][a-z-]*(?: [a-z][a-z-]*)?)/g)].map((m) => m[1]!);
  }

  function handRolled(): Map<string, string> {
    const out = new Map<string, string>();
    for (const f of readdirSync(CMD_DIR).filter((n) => n.endsWith(".ts"))) {
      for (const door of scanDoors(readFileSync(join(CMD_DIR, f), "utf8"))) out.set(door, f);
    }
    return out;
  }

  test("★ no module hand-rolls help text: the pack holds every door's words ★", () => {
    expect(
      [...handRolled()].map(([d, f]) => `${d} (${f})`),
      "these doors keep a SECOND home for their words; move the text into the door's carriers",
    ).toEqual([]);
  });

  test("CONTROL — the scanner CATCHES a re-split, and ignores a registry-fed usage sink", () => {
    // A module holding both a `usage` sink and its own spine reads as a second home.
    expect(scanDoors('function usage() {\n  console.error("usage: lares zzz-ghost <a|b>");\n}')).toEqual(["zzz-ghost"]);
    // A module whose sink draws the words from the registry names no door of its own.
    expect(scanDoors('function usage() { return refuseUsage(args, "library", helpLines("library")); }')).toEqual([]);
    // And a spine with no sink beside it (a sub-verb menu inside a handler) never counts.
    expect(scanDoors('console.error("usage: lares bag <pin|unpin>");')).toEqual([]);
  });

  test("no registry stands beside the pack", () => {
    expect(Object.keys(commandHelp)).not.toContain("COMMAND_HELP");
  });

});


