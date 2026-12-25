// vm-grammar-boundary: exempt — the unit test of the compile layer's ATTRIBUTE reading — which
// separator and which quoting a sigil's trailing parameters may carry. The blessed edge reader
// anchors on `to=` alone and never exposes family or role, so the claim has no other surface.
// It blesses no grammar; it holds one layer to the range TiddlyWiki itself parses.
/**
 * A PRANALA'S FAMILY AND ROLE READ IN EVERY SPELLING THE GRAPH WRITES.
 *
 * ── MEASURED ─────────────────────────────────────────────────────────────────────────────────────────────
 * Across the lares bags the attribute appears as `family=reference` (121) and `family="reference"` (4);
 * a reader keyed on the quoted form alone silently hands back the default for the rest — an edge that
 * declares its family reads as `relation`, and nothing says so.
 *
 * RULED: a CALL binds with `=`. `:` binds a DEFAULT in a `\procedure` definition, and only `=` unlocks
 * an indirect value. Measured at the ruling: no carrier binds family or role with `:`.
 *
 * TiddlyWiki's `parseMacroParameterAsAttribute` takes `=` or `:`, then a string literal or an unquoted
 * run — AND THE PARSER IS CANONICAL HERE. The memetic-wikitext SPEC locks a CALL to `=`, the separator
 * that also unlocks an indirect value; the ENGINE keeps back-compat, because a reader narrower than the
 * parser would refuse a sigil the wiki renders.
 *
 * So: the spec writes one spelling, the engine reads every spelling TiddlyWiki reads.
 *
 * ── AND THE BEARING ENDS TAKE THE SAME LAW ───────────────────────────────────────────────────────
 * The corpus writes ``from=`?` to=`lar:///d` ``, because an unticked `lar:///x` binds a phantom
 * parameter and the slot stays empty (tw5-calls-colon-caveat). The RENDER-path rule once kept its own
 * spelling of that capture and handed back `"\"lar:///d\""` — quote marks rendered into the address a
 * reader clicks. Every spelling must reach one value on every path.
 */

import { describe, test, expect } from "vitest";
import { buildMemeAst, collectEvents, edgesFromMemeAst } from "../src/meme-ast/index.js";

const URI = "lar:///a.b.c/doc";

function pranalaOf(sigil: string) {
  const src = sigil + "\n";
  return buildMemeAst(collectEvents(src), URI, undefined, src)[0] as any;
}

import { matchPranalaOpenAt } from "../src/wikirules/lar-sigil-shared.js";

describe("★ the RENDER path reads both spellings of the bearing ★", () => {
  const bare   = '<<~ pranala slot=`#x` from=`?` to=`lar:///d` family=`code` role=`has`>>';
  const quoted = '<<~ pranala slot=`#x` from=`?` to=`lar:///d` family="code" role="has">>';

  test("a quoted bearing hands back its interior, never the pair", () => {
    const m = matchPranalaOpenAt(quoted, 0)!;
    expect(m.from).toBe("?");
    expect(m.to).toBe("lar:///d");
  });

  test("and the bare spelling reaches the same value", () => {
    const m = matchPranalaOpenAt(bare, 0)!;
    expect(m.from).toBe("?");
    expect(m.to).toBe("lar:///d");
  });

  test("★ the trailing parameters follow the same law ★", () => {
    expect(matchPranalaOpenAt(quoted, 0)!.attrs).toEqual({ family: "code", role: "has" });
    expect(matchPranalaOpenAt(bare, 0)!.attrs).toEqual({ family: "code", role: "has" });
  });
});

describe("a pranala reads its family in every spelling the CALL form admits", () => {
  test("quoted with an equals sign", () => {
    expect(pranalaOf('<<~ pranala slot=`#x` from=`?` to=`lar:///d` family=`reference`>>').family).toBe("reference");
  });

  test("★ unquoted with an equals sign — the graph's commonest form ★", () => {
    expect(pranalaOf('<<~ pranala slot=`#x` from=`?` to=`lar:///d` family=`reference`>>').family).toBe("reference");
  });

  test("★ the ENGINE still reads the colon — the parser is canonical ★", () => {
    // The SPEC writes `=`. A carrier already written with `:` still binds, because TiddlyWiki binds
    // it and a reader narrower than the parser would refuse a sigil the wiki renders.
    expect(pranalaOf('<<~ pranala slot=`#x` from=`?` to=`lar:///d` family:reference>>').family).toBe("reference");
  });

  test("role reads the same way", () => {
    expect(pranalaOf('<<~ pranala slot=`#x` from=`?` to=`lar:///d` family=`relation` role=`precedes`>>').role).toBe("precedes");
  });

  test("an absent family falls back to relation", () => {
    expect(pranalaOf('<<~ pranala slot=`#x` from=`?` to=`lar:///d`>>').family).toBe("relation");
  });

  test("★ a scan that fails grades the sigil `missing` and loses its target — none of these may ★", () => {
    for (const src of [
      '<<~ pranala slot=`#x` from=`?` to=`lar:///d` family=`reference`>>',
      '<<~ pranala slot=`#x` from=`?` to=`lar:///d` family=`reference` role=`source`>>',
      '<<~ pranala slot=`#x` from=`?` to=`lar:///d` family:reference>>',
    ]) {
      const p = pranalaOf(src);
      expect(p.recoveredAs ?? null).toBe(null);
      expect(p.toRaw).not.toBe("");
    }
  });

  test("★ the retired unticked, arrowed spelling grades `missing` and names no target ★", () => {
    const p = pranalaOf('<<~ pranala #x from=? -> to=lar:///d family:reference>>');
    expect(p.recoveredAs).toBe("missing");
    expect(p.toRaw).toBe("");
  });

  test("★ a named end resolves to the address, not to the parameter that carried it ★", () => {
    // `tok` recognizes a target by its `lar:///` prefix. A `to=` in front of it reaches neither branch,
    // so the edge points at a token no bag answers for.
    const src = '<<~ pranala slot=`#x` from=`?` to=`lar:///d.e.f/target` family=`reference`>>\n';
    const ast = buildMemeAst(collectEvents(src), URI, undefined, src);
    const edges = edgesFromMemeAst(ast, URI);
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.some((e: any) => String(e.to ?? e.toUri) === "lar:///d.e.f/target")).toBe(true);
  });
});
