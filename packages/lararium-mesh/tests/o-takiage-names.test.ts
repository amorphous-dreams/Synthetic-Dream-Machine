/**
 * o-takiage-names — the o-takiage of W26: the oracle pointer retired, so no code name says "oracle" for a thing that is
 * now the flow, the floor, the release or a catalog entry. Every file name and every code token (comments aside) in
 * packages, tools, tests, deploy and the workflows that carries the word must sit in a named, reasoned allowlist; a
 * name outside it is a retired relation still wearing the old word (one name, one relation).
 *
 * The genesis island document wore the word until slice 5 (`lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane` #/owed): it
 * now reads as the floor (`BAG_IDS.floor`, `FLOOR_BAG`, `floorUrl`, `lar:///ha.ka.ba/bags/floor`, the `floor` plane and
 * layer); the registry tiddlers once kinded `oracle` carry `kind: "registry"`. Two senses stay by ruling:
 *   · DIVINATION  the house's I Ching cast: `oracle_cast`, `lares oracle`, the `oracle-cast` verb and its shelves.
 *   · OTHER       a sense that never meant the pointer: the blind gauge `<<~ oracle>>`, a reference implementation a test
 *                 compares against (`oracleTw`, `tw5-oracle.js`), and the tests that pin a retired symbol absent.
 *
 * CONTROLS: a stale allowlist entry (a name no source carries) fails, so the list burns down with its lane; the new
 * flow names exist where the old ones stood.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const REPO = join(import.meta.dirname, "..", "..", "..");
const ROOTS = ["packages", "tools", "tests", "deploy", ".github"];
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "fixtures", "VSCode-TW5-Syntax", "tiddlers", "tiddlers-lararium", "lararium-sensorium"]);
const CODE = /\.(ts|mjs|js|sh|yml|conf)$/;

const OTHER = "a sense that never meant the pointer";
const DIVINATION = "the divination oracle by ruling (state/decisions, the oracle designs): the house's I Ching cast, never the pointer";

/** token -> the reason it stands. */
const TOKENS: Record<string, string> = Object.fromEntries([
  ...["oracleTw", "oracleRel", "oracleReadFace"].map((t) => [t, OTHER] as const),
  // The seed law that checks each `<<~ oracle>>` throw (die == face == tail) names the live blind gauge itself.
  ["oracleCrossCheck", OTHER],
  // The residue witness reads each hand-back's `<<~ oracle throw>>` sigil and its cross-check: the blind gauge, never the pointer.
  ...["OracleReading", "oracleSigil"].map((t) => [t, OTHER] as const),
  // The witness's throw reader and its test sigil, and a test's "two oracles" (reference implementations): never the floor.
  ...["oracleOf", "ORACLE", "oracles"].map((t) => [t, OTHER] as const),
  // The bare word: the `<<~ oracle>>` sigil, the `oracle-cast` verb, the `lares oracle` door and the `library.oracle.speaks` address.
  ["oracle", DIVINATION],
  // The I Ching cast: its core, its verb, its widget and its CLI door each name the divination sense.
  ...["ORACLE_THROW_STANDS", "OracleCast", "OracleAsking", "makeOracleCastReactor", "ActionOracleCast", "ActionOracleCastWidget", "oracleCastFor",
    "cmdOracle", "oraclePlan", "oracleCast",
    // The consult as an OODA-HA act record (`library.oracle.speaks`): its affordance address and its carrier.
    "ORACLE_AFFORDANCE", "ORACLE_CARRIER",
    // The call seat the one `call` verb answers the consult's address with (comms-ux-enacts landing 4).
    "ORACLE_CALL_SEATS",
    // The library shelves the consult names by kind: the shelf prefix, the default kind, a shelf's index title, the verb's options.
    "ORACLE_SHELF_PREFIX", "ORACLE_LIBRARY_RECIPE", "DEFAULT_ORACLE_KIND", "oracleShelfTitle", "OracleConsultOptions",
    // The shelf a consult reads, under its custody `oracles`; the capital spelling proves a shelf address folds its case.
    "oracleShelfKind", "Oracles",
    // A throw's own address (`jing=oracle/<shelf>/<layout>`): the parameter that carries it and the family word that leads it.
    "ORACLE_SPREAD_PARAM", "ORACLE_FAMILY",
    // The cast's MCP tool spelling, which the affordance bake and entry tests render.
    "oracle_cast",
    // The contact walk (`lares house answers`) casts the divination as one door: the question it asks.
    "ORACLE_ASKING"].map((t) => [t, DIVINATION] as const),
]);

const FILES: Record<string, string> = {
  "packages/lararium-mesh/tests/couple-oracle.test.ts": "a recovery oracle for the coupling estimator, a test oracle",
  "packages/lararium-mesh/src/oracle-cast.ts": DIVINATION,
  "packages/lararium-mesh/tests/oracle-cast.test.ts": DIVINATION,
  "packages/lararium-tw5/src/oracle-cast-verb.ts": DIVINATION,
  "packages/lararium-tw5/src/widgets/action-oracle-cast.ts": DIVINATION,
  "packages/lararium-tw5/tests/action-oracle-cast.test.ts": DIVINATION,
  "packages/lararium-tw5/tests/oracle-cast-verb.test.ts": DIVINATION,
  "packages/lararium-tw5/tests/oracle-shelf-reaches-the-cast.test.ts": DIVINATION,
  "packages/lares-cli/src/commands/oracle-cmd.ts": DIVINATION,
  "packages/lares-cli/tests/oracle-cmd.test.ts": DIVINATION,
  "packages/lararium-mesh/src/oracle-record.ts": DIVINATION,
  "packages/lararium-mesh/tests/oracle-record.test.ts": DIVINATION,
};

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const codeOf = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, (b) => b.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1").replace(/^\s*#.*$/gm, "");

function census() {
  const names: string[] = [];
  const tokens = new Map<string, string[]>();
  for (const root of ROOTS) {
    for (const path of walk(join(REPO, root))) {
      const rel = path.slice(REPO.length + 1);
      if (/oracle/i.test(rel.split("/").pop()!)) names.push(rel);
      if (!CODE.test(rel) || rel === "packages/lararium-mesh/tests/o-takiage-names.test.ts") continue;
      for (const t of codeOf(readFileSync(path, "utf8")).match(/[A-Za-z0-9_]*[Oo][Rr][Aa][Cc][Ll][Ee][A-Za-z0-9_]*/g) ?? []) {
        tokens.set(t, [...(tokens.get(t) ?? []), rel]);
      }
    }
  }
  return { names, tokens };
}

describe("no code name says oracle for a thing that is now the flow, the floor, the release or a catalog entry", () => {
  const { names, tokens } = census();

  test("RED: every code token carrying the word sits in the reasoned allowlist", () => {
    const stray = [...tokens].filter(([t]) => !(t in TOKENS)).map(([t, where]) => `${t}  (${[...new Set(where)].slice(0, 2).join(", ")})`);
    expect(stray, "retired names still wearing the old word").toEqual([]);
  });

  test("RED: every file name carrying the word sits in the allowlist", () => {
    expect(names.filter((n) => !(n in FILES))).toEqual([]);
  });

  test("CONTROL: a stale allowlist entry fails, so each list burns down with its lane", () => {
    expect(Object.keys(TOKENS).filter((t) => !tokens.has(t))).toEqual([]);
    expect(Object.keys(FILES).filter((f) => !names.includes(f))).toEqual([]);
  });

  test("CONTROL: the flow and floor names stand where the old ones did, and the wire route and environment carry the new word", () => {
    const read = (p: string) => readFileSync(join(REPO, p), "utf8");
    const client = read("packages/lararium-mesh/src/flow-read-client.ts");
    expect(client).toContain('FLOW_SOCKET_ROUTE  = "/flow"');
    expect(read("packages/lararium-mesh/src/hearth-floor-pins.ts")).toContain('HEARTH_FLOOR_CARD_ROUTE = "/flow"');
    expect(read("packages/lararium-node/src/lares-config.ts")).toContain("LAR_FLOW_ORIGIN");
    expect(read("packages/lararium-mesh/src/catalog-entry.ts")).toContain("resolveCatalogEntry");
    expect(read("packages/lararium-mesh/src/cap-tier.ts")).toContain("TierFloorSource");
    expect(read("packages/lararium-mesh/src/lar-uris.ts")).toContain('FLOOR_DOC_URI    = bagUri("floor")');
    expect(read("packages/lararium-mesh/src/recipe-planes.ts")).toContain('RECIPE_PLANES = ["catalog", "floor"]');
  });
});
