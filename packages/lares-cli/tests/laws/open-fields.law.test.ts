/**
 * Open fields, over generated names: a wiki operator names a field anything and gives it any value, and the
 * house reads it back whole.
 *
 * L-open-1 · any field name and any value (string · number · list · inline table) survives a TOML parse unchanged
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/the-laws
 */
import "./fixed-seed.js";
import { describe, expect } from "vitest";
import { fc, test } from "@fast-check/vitest";
import { parseTaploFields } from "@lararium/tw5";

const keyArb = fc.stringMatching(/^[a-z][a-z0-9]{0,9}$/);
const strArb = fc.stringMatching(/^[A-Za-z0-9 .,_-]{0,20}$/);
type Val = { kind: "str"; v: string } | { kind: "int"; v: number } | { kind: "list"; v: string[] } | { kind: "table"; sub: string; v: string };
const valArb: fc.Arbitrary<Val> = fc.oneof(
  strArb.map((v) => ({ kind: "str" as const, v })),
  fc.integer({ min: -1000, max: 1000 }).map((v) => ({ kind: "int" as const, v })),
  fc.array(strArb, { maxLength: 4 }).map((v) => ({ kind: "list" as const, v })),
  fc.tuple(keyArb, strArb).map(([sub, v]) => ({ kind: "table" as const, sub, v })),
);

const toToml = (k: string, x: Val): string =>
  x.kind === "str" ? `${k} = ${JSON.stringify(x.v)}`
  : x.kind === "int" ? `${k} = ${x.v}`
  : x.kind === "list" ? `${k} = [${x.v.map((s) => JSON.stringify(s)).join(", ")}]`
  : `${k} = { ${x.sub} = ${JSON.stringify(x.v)} }`;
const expected = (k: string, x: Val): Record<string, string | string[]> =>
  x.kind === "str" ? { [k]: x.v } : x.kind === "int" ? { [k]: String(x.v) } : x.kind === "list" ? { [k]: x.v } : { [`${k}-${x.sub}`]: x.v };

describe("open fields", () => {
  test.prop([fc.uniqueArray(fc.tuple(keyArb, valArb), { selector: ([k]) => k, maxLength: 8 })])(
    "L-open-1 · every generated field survives a TOML parse unchanged",
    (entries) => {
      const want = Object.assign({}, ...entries.map(([k, x]) => expected(k, x)));
      const got = parseTaploFields(entries.map(([k, x]) => toToml(k, x)).join("\n") + "\n");
      expect(got).toEqual(want);
    },
  );
});
