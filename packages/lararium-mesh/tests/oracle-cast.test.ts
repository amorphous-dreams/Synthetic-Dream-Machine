/**
 * oracle-cast — the three-coin cast's own laws: the coins draw through the entropy door alone, an operator's typed
 * throw stands as its own source, the King Wen numbers map one figure each and back, and the core reads no clock (the
 * caller names the time). The readings rest in the library realm, outside every tracked tree, so no law here reads them.
 */
import { describe, test, expect } from "vitest";
import {
  CAST_METHOD, CAST_TITLE_PREFIX, NO_READING_READ, OPERATOR_COINS, ORACLE_THROW_STANDS, askingCastTitle, askingId, castFields, castFromCoins,
  castFromLines, castReadingTitles, castText, castThreeCoins, castTitle, figureOf, hexagramOf, normalizeAsking, parseCoins,
  throwLine, type LineValue, DIE_METHOD, castDie, drawDie, castFromDie, dieFace, dieReadingTitle, RUN_METHODS,
  DEFAULT_JING, ORACLE_SPREAD_PARAM, jingLayoutFault, parseJing,
} from "../src/oracle-cast.js";
import { PLATFORM_ENTROPY, seededEntropy, type EntropyDoor } from "../src/entropy-door.js";

/** A door that hands back the bytes it was given, in order, and names itself as a replay. */
function scripted(bytes: readonly number[]): EntropyDoor {
  let at = 0;
  return {
    source: "test:scripted",
    fill: (view) => {
      for (let i = 0; i < view.length; i += 1) { view[i] = bytes[at % bytes.length] ?? 0; at += 1; }
      return view;
    },
  };
}
/** A seeded door: a fixed xorshift walk, named as a replay. */
function seeded(seed: number): EntropyDoor {
  let s = seed >>> 0 || 1;
  return {
    source: `test:seeded(${seed})`,
    fill: (bytes) => {
      for (let i = 0; i < bytes.length; i += 1) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; bytes[i] = s & 0xff; }
      return bytes;
    },
  };
}
/** One coin as four door bytes: an even 32-bit draw reads tails (2), an odd one heads (3). */
const TAILS = [0, 0, 0, 0];
const HEADS = [0, 0, 0, 1];
const ASK = { caster: "operator", at: "2026-11-20T23:15:02.123Z" };

describe("oracle-cast — three coins a line, drawn through the entropy door", () => {
  test("a line sums three coins, heads three and tails two: 6 old yin, 7 young yang, 8 young yin, 9 old yang", () => {
    expect(throwLine(scripted([...TAILS, ...TAILS, ...TAILS]))).toBe(6);
    expect(throwLine(scripted([...HEADS, ...TAILS, ...TAILS]))).toBe(7);
    expect(throwLine(scripted([...HEADS, ...HEADS, ...TAILS]))).toBe(8);
    expect(throwLine(scripted([...HEADS, ...HEADS, ...HEADS]))).toBe(9);
  });

  test("a cast throws six lines, bottom line first, and names the door it drew from", () => {
    const cast = castThreeCoins(seeded(5), ASK);
    expect(cast.method).toBe(CAST_METHOD);
    expect(cast.entropy).toBe("test:seeded(5)");
    expect(cast.lines).toHaveLength(6);
    for (const line of cast.lines) expect([6, 7, 8, 9]).toContain(line);
    expect(cast.caster).toBe("operator");
    expect(cast.at).toBe(ASK.at);
  });

  test("the same seed casts the same figure; the platform door names crypto.getRandomValues", () => {
    expect(castThreeCoins(seeded(42), ASK)).toEqual(castThreeCoins(seeded(42), ASK));
    expect(castThreeCoins(PLATFORM_ENTROPY, ASK).entropy).toBe("platform:crypto.getRandomValues");
  });

  test("six old yang lines cast hexagram 1 changing whole into hexagram 2", () => {
    const allHeads = scripted(HEADS);
    const cast = castThreeCoins(allHeads, ASK);
    expect(cast.lines).toEqual([9, 9, 9, 9, 9, 9]);
    expect(cast.changing).toEqual([1, 2, 3, 4, 5, 6]);
    expect(cast.primary.number).toBe(1);
    expect(cast.relating?.number).toBe(2);
  });

  test("a cast with no changing line names no relating hexagram", () => {
    const cast = castFromCoins([7, 8, 7, 8, 7, 8], ASK);
    expect(cast.changing).toEqual([]);
    expect(cast.relating).toBeNull();
    // 7 8 7 8 7 8 bottom first: yang yin yang | yin yang yin, Li below Kan above, hexagram 63 (After Completion).
    expect(cast.primary.number).toBe(63);
  });

  test("the cast draws ONLY through the door: a door that refuses to fill casts nothing", () => {
    const broken: EntropyDoor = { source: "test:broken", fill: () => { throw new Error("no entropy"); } };
    expect(() => castThreeCoins(broken, ASK)).toThrow("no entropy");
  });
});

describe("oracle-cast — the operator's own three coins", () => {
  test("six typed values cast as the operator's throw, named operator:three-coins", () => {
    const cast = castFromCoins([8, 8, 9, 6, 8, 8], ASK);
    expect(cast.entropy).toBe(OPERATOR_COINS);
    expect(cast.entropy).toBe("operator:three-coins");
    expect(cast.lines).toEqual([8, 8, 9, 6, 8, 8]);
    expect(cast.changing).toEqual([3, 4]);
    // 8 8 9 | 6 8 8 → yin yin yang | yin yin yin: Gen below, Kun above, hexagram 15; the changed lines read yin yin yin | yang yin yin: Kun below, Zhen above, hexagram 16.
    expect(cast.primary.number).toBe(15);
    expect(cast.relating?.number).toBe(16);
  });

  test("parseCoins reads six values written with commas, spaces or nothing between", () => {
    const six: LineValue[] = [7, 8, 9, 6, 7, 7];
    expect(parseCoins("7,8,9,6,7,7")).toEqual(six);
    expect(parseCoins("7 8 9 6 7 7")).toEqual(six);
    expect(parseCoins("789677")).toEqual(six);
  });

  test("anything but six values of 6 to 9 refuses", () => {
    expect(parseCoins("7,8,9,6,7")).toBeNull();
    expect(parseCoins("7,8,9,6,7,5")).toBeNull();
    expect(parseCoins("7,8,9,6,7,7,7")).toBeNull();
    expect(parseCoins("heads")).toBeNull();
    expect(() => castFromCoins([7, 8, 9, 6, 7], ASK)).toThrow(/six/);
    expect(() => castFromCoins([7, 8, 9, 6, 7, 10], ASK)).toThrow(/6, 7, 8 or 9/);
  });

  test("the core reads no clock: a cast without a time, or without a caster, refuses", () => {
    expect(() => castFromCoins([7, 7, 7, 7, 7, 7], { caster: "operator", at: "" })).toThrow(/time/);
    expect(() => castThreeCoins(seeded(1), { caster: "", at: ASK.at })).toThrow(/caster/);
  });
});

describe("oracle-cast — King Wen numbering, 1 to 64", () => {
  test("every number maps to one figure and back", () => {
    const seen = new Set<string>();
    for (let n = 1; n <= 64; n += 1) {
      const figure = figureOf(n);
      expect(figure).toMatch(/^[01]{6}$/);
      seen.add(figure);
      expect(hexagramOf(figure).number).toBe(n);
    }
    expect(seen.size).toBe(64);
    expect(hexagramOf("111111").glyph).toBe("䷀");
    expect(hexagramOf("000000").glyph).toBe("䷁");
    expect(hexagramOf("100010")).toMatchObject({ number: 3, lower: "zhen", upper: "kan" });
  });
});

describe("oracle-cast — the result as a tiddler, written once", () => {
  const cast = castFromCoins([8, 8, 9, 6, 8, 8], ASK);

  test("the title sits under a casts/ prefix and carries the caller's time", () => {
    expect(castTitle(cast)).toBe("lar:///ha.ka.ba/lares/oracle/casts/2026-11-20T23-15-02-123Z-15-16");
  });

  test("the fields name method, entropy, lines, both hexagrams, caster and time", () => {
    const fields = castFields(cast);
    expect(fields).toMatchObject({
      title: castTitle(cast),
      type: "text/vnd.tiddlywiki",
      tags: "oracle/cast",
      method: "three-coins",
      entropy: "operator:three-coins",
      lines: "8 8 9 6 8 8",
      changing: "3 4",
      primary: "15",
      "primary-figure": "001000",
      relating: "16",
      "relating-figure": "000100",
      caster: "operator",
      "cast-at": "2026-11-20T23:15:02.123Z",
    });
    expect(fields["readings"]).toBe(castReadingTitles(cast).map((t) => `[[${t}]]`).join(" "));
    expect(fields["text"]).toContain(ORACLE_THROW_STANDS);
  });

  test("the body holds the readings its caller quoted, and with none in hand says so in words; no body leans on a transclusion", () => {
    const quoted = castFields(cast, undefined, "''15. Turn Me On''\n\nthe words\n\n//DOA//")["text"]!;
    expect(quoted).toContain("the words\n\n//DOA//");
    expect(quoted).not.toContain(NO_READING_READ);
    const die = castFromDie(3, 6, "seeded", ASK, "d6");
    for (const text of [castFields(cast)["text"]!, castFields(die)["text"]!]) expect(text).toContain(NO_READING_READ);
    expect(castFields(die, undefined, "the third face")["text"]).toContain("the third face");
    for (const text of [quoted, castFields(cast)["text"]!, castFields(die)["text"]!]) expect(text).not.toContain("{{");
  });

  test("the readings name both sources for both hexagrams", () => {
    expect(castReadingTitles(cast)).toEqual([
      "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-15",
      "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-15",
      "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-16",
      "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-16",
    ]);
  });

  test("the plain reading names the figure, the change and the oracle's limit", () => {
    const text = castText(cast);
    expect(text).toContain("Hexagram 15");
    expect(text).toContain("16");
    expect(text).toContain("operator:three-coins");
    expect(text).toContain(ORACLE_THROW_STANDS);
    expect(ORACLE_THROW_STANDS).toBe("a blind throw to collide uncertainty with: the throw stands, the reading stays open");
  });
});

describe("oracle-cast — one asking, one throw", () => {
  const asking = { asker: "cli:0xab", asking: "which road first?" };

  test("the asking's id hashes the booked asker, what, the nonce, the seed and typed coins, and never the time", () => {
    const id = askingId(asking);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(askingId({ ...asking })).toBe(id);
    expect(askingId({ ...asking, asker: "seat:0xab" })).not.toBe(id);
    expect(askingId({ ...asking, asking: "which road last?" })).not.toBe(id);
    expect(askingId({ ...asking, nonce: "n1" })).not.toBe(id);
    expect(askingId({ ...asking, seed: "s1" })).not.toBe(id);
    expect(askingId({ ...asking, coins: [7, 7, 7, 7, 7, 7] })).not.toBe(id);
  });

  test("trivial edits to the words replay the same asking: case, spacing, Unicode form and trailing punctuation", () => {
    const id = askingId(asking);
    for (const words of ["Which Road First?", "  which   road\tfirst ", "which road first", "which road first?!.", "WHICH ROAD FIRST…"]) {
      expect(normalizeAsking(words)).toBe("which road first");
      expect(askingId({ ...asking, asking: words })).toBe(id);
    }
    expect(normalizeAsking("café")).toBe(normalizeAsking("café"));
  });

  test("an asking's title sits under casts/ and names the asking, so a second ask finds the first throw", () => {
    const id = askingId(asking);
    expect(askingCastTitle(id)).toBe(`${CAST_TITLE_PREFIX}asked-${id.slice(0, 16)}`);
  });

  test("a seeded door throws the same coins for the same seed and names the seed's digest, never the seed", () => {
    const one = castThreeCoins(seededEntropy("kahiko"), ASK);
    expect(castThreeCoins(seededEntropy("kahiko"), ASK)).toEqual(one);
    expect(one.entropy).toMatch(/^seed:sha256:[0-9a-f]{16}$/);
    expect(one.entropy).not.toContain("kahiko");
    expect(castThreeCoins(seededEntropy("other"), ASK).entropy).not.toBe(one.entropy);
  });

  test("a standing cast reads back from its lines and its door, the same figure", () => {
    const cast = castFromCoins([8, 8, 9, 6, 8, 8], ASK);
    const back = castFromLines([8, 8, 9, 6, 8, 8], "platform:crypto.getRandomValues", ASK);
    expect(back.primary).toEqual(cast.primary);
    expect(back.relating).toEqual(cast.relating);
    expect(back.entropy).toBe("platform:crypto.getRandomValues");
  });

  test("the fields an asking writes carry its title, its intent and its words", () => {
    const cast = castFromCoins([8, 8, 9, 6, 8, 8], ASK);
    const id = askingId(asking);
    const fields = castFields(cast, { title: askingCastTitle(id), intent: id, asking: asking.asking });
    expect(fields).toMatchObject({ title: askingCastTitle(id), intent: id, asking: "which road first?", primary: "15" });
  });
});

describe("oracle-cast — a die throws one face, drawn through the entropy door", () => {
  test("a face is entropyBelow(door, sides) + 1: the bytes 0..sides-1 name faces 1..sides", () => {
    for (let n = 0; n < 6; n += 1) expect(castDie(scripted([0, 0, 0, n]), 6, ASK, "d6").face).toBe(n + 1);
    expect(castDie(scripted([0, 0, 0, 7]), 8, ASK, "d8").face).toBe(8);
  });

  test("the cast names method, door, sides, caster and time; the platform door names crypto.getRandomValues", () => {
    const cast = castDie(PLATFORM_ENTROPY, 6, ASK, "d6");
    expect(cast).toMatchObject({ method: DIE_METHOD, entropy: "platform:crypto.getRandomValues", sides: 6, by: "d6", ...ASK });
    expect(cast.face).toBeGreaterThanOrEqual(1);
    expect(cast.face).toBeLessThanOrEqual(6);
    expect(dieFace(cast)).toBe(["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][cast.face - 1]);
  });

  test("the same seed throws the same face; a read-back die names the throw it read", () => {
    expect(castDie(seeded(9), 6, ASK, "d6")).toEqual(castDie(seeded(9), 6, ASK, "d6"));
    expect(castFromDie(4, 6, "test:seeded(9)", ASK, "d6")).toMatchObject({ face: 4, sides: 6, entropy: "test:seeded(9)" });
  });

  test("the die joins the methods the consult runs, its reading titles name the face, and the core reads no clock", () => {
    expect(RUN_METHODS).toContain(DIE_METHOD);
    expect(castReadingTitles(castDie(scripted([0, 0, 0, 3]), 6, ASK, "d6"))).toEqual([dieReadingTitle("d6", 4)]);
    expect(() => castDie(seeded(1), 6, { caster: "", at: ASK.at }, "d6")).toThrow(/caster/);
    expect(() => castDie(seeded(1), 0, ASK, "d6")).toThrow(/sides/);
  });

  test("the pure draw answers face, sides and source with no caster or time, and the recorded cast draws the same face from it", () => {
    expect(drawDie(scripted([0, 0, 0, 4]), 6)).toEqual({ face: 5, sides: 6, entropy: "test:scripted" });
    expect(castDie(scripted([0, 0, 0, 4]), 6, ASK, "d6").face).toBe(5);
    expect(() => drawDie(seeded(1), 0)).toThrow(/sides/);
  });
});

describe("jing: family/shelf/layout names the throw", () => {
  test("the parameter's name rests in one constant, and the default reads the e-jing shelf", () => {
    expect(ORACLE_SPREAD_PARAM).toBe("jing");
    expect(parseJing(DEFAULT_JING)).toEqual({ family: "oracle", shelf: "e-jing", layout: "hexagram", kind: "e-jing" });
  });
  test("the die shelf reaches the shelf its layout names; every other shelf reaches its own name", () => {
    expect(parseJing("oracle/die/d6")).toMatchObject({ shelf: "die", layout: "d6", kind: "d6" });
    expect(parseJing("oracle/doa/hexagram")?.kind).toBe("doa");
  });
  test("a malformed jing reads null", () => {
    for (const bad of ["", "e-jing", "oracle/e-jing", "oracle/e-jing/hexagram/x", "tarot/e-jing/hexagram", "oracle/../hexagram", "oracle/E-Jing/hexagram"]) expect(parseJing(bad)).toBeNull();
  });
  test("a layout the method cannot lay out names the fault", () => {
    expect(jingLayoutFault("three-coins", 0, "hexagram")).toBeNull();
    expect(jingLayoutFault("die", 6, "d6")).toBeNull();
    expect(jingLayoutFault("die", 6, "d20")).toContain("d6");
    expect(jingLayoutFault("three-coins", 0, "celtic-cross")).toContain("hexagram");
  });
});
