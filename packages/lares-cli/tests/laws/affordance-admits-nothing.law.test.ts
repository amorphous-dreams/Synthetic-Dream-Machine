/**
 * W8 · NO DOOR ADMITS ON A CARRIER (DAM law 1: tags gather, ocaps authorize; lar:///ha.ka.ba/lares/api/pono/affordance#/head).
 *
 * Inputs: every CLI source file, and the in-VM affordance readers. No copy of a carrier stands in the terminal: the CLI imports
 * no affordance reader, and asks its wiki (help renders through `lares wiki render`; a line binds at the vessel's `call`).
 * The in-VM face names no `gate` line in code: a carrier describes, and grants nothing.
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/the-laws
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(HERE, "../../src");
const TW5 = resolve(HERE, "../../../lararium-tw5/src");

function* walk(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) yield* walk(full);
    else if (e.name.endsWith(".ts")) yield full;
  }
}

const code = (text: string): string => text.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");

/** A CLI file that carries carriers itself: an import of a reader that composes them outside the wiki. */
const CARRIES = /from\s+"@lararium\/tw5\/(affordance-[a-z-]+|affordance-read|affordance-lines)"/;

/** An admission branch on a carrier's testimony: an `if`/ternary reading a `gate` or `signs` field off an entry or the pack. */
const ADMITS = /(if\s*\(|\?)[^;\n]*\b(entry|entries|carrier|pack|r)\b[^;\n]*\[\s*["'](gate|signs)["']\s*\]/;

describe("W8 · no door admits on a carrier", () => {
  test("★ the CLI carries no carrier: it imports no affordance reader, and asks its wiki ★", () => {
    const carriers = [...walk(SRC)].filter((f) => CARRIES.test(code(readFileSync(f, "utf8")))).map((f) => relative(SRC, f));
    expect(carriers).toEqual([]);
  });

  test("★ the in-VM face and the reader branch on no gate line ★", () => {
    const files = [...walk(TW5)].filter((f) => /affordance-|afford-face|filters\/afford/.test(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => ADMITS.test(code(readFileSync(f, "utf8")))).map((f) => relative(TW5, f))).toEqual([]);
  });

  test("CONTROL: a planted admission branch, and a planted pack import, both read red", () => {
    expect(ADMITS.test(`if (entry["gate"] === "hand") return refuse();`)).toBe(true);
    expect(CARRIES.test(`import { affordancePack } from "@lararium/tw5/affordance-pack";`)).toBe(true);
    expect(CARRIES.test(`import { renderSpan } from "../command-help.js";`)).toBe(false);
  });
});
