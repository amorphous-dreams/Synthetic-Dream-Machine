/**
 * THE KUPONO ENDS — the frame's ends speak the named-field grammar.
 *
 * Every value names itself and rides a backtick run; the bearing pair `from=` / `to=` carries the
 * relation, and no arrow stands between them. The writer emits `from` before `to`; a reader accepts
 * either order. A malformed end reads as a tear.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing
 */
import { describe, test, expect } from "vitest";
import {
  CARRIER_DECLARATION, frameCarrier, headSigil, markSigil, releaseSigil,
  matchCarrierHead, matchCarrierMark, carrierReleasePattern, verdict, verifyBcc, META_OPEN_CANON,
} from "../src/index.js";

const URI = "lar:///t/kupono";
const BODY = `${META_OPEN_CANON}\ntitle = "${URI}"\n\`\`\`\n\nProse.`;

describe("★ the writer speaks the cut ★", () => {
  test("the declaration names its type and its spec", () => {
    expect(CARRIER_DECLARATION).toBe(
      "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>");
  });

  test("the head ticks every value and writes from before to, no arrow", () => {
    expect(headSigil({ uri: URI })).toBe("<<^ code=`&#x0001;` from=`?` to=`lar:///t/kupono`>>");
    expect(headSigil({ uri: URI, namespace: "ॐ ँ", kapu: true }))
      .toBe("<<^ code=`&#x0011;` namespace=`ॐ ँ` from=`?` to=`lar:///t/kupono`>>");
  });

  test("the marks and the release tick their values", () => {
    expect(markSigil("STX")).toBe("<<^ code=`&#x0002;`>>");
    expect(markSigil("ETX")).toBe("<<^ code=`&#x0003;`>>");
    expect(releaseSigil()).toBe("<<^ code=`&#x0004;` to=`?`>>");
  });

  test("a framed carrier carries the canonical ends and its check verifies", () => {
    const c = frameCarrier({ head: { uri: URI }, body: BODY });
    const ends = c.split("\n").filter((l) => l.startsWith("<<^") || l.startsWith("<<!"));
    expect(ends).toHaveLength(5);
    expect(ends[0]).toBe(CARRIER_DECLARATION);
    expect(ends[1]).toBe(headSigil({ uri: URI }));
    expect(ends[2]).toBe(markSigil("STX"));
    expect(ends[3]).toContain(markSigil("ETX").slice(0, -2));
    expect(ends[4]).toBe(releaseSigil());
    expect(verifyBcc(c)).toBe("ok");
    expect(verdict(c).kind).toBe("match");
  });
});

describe("★ the reader reads the cut, either order ★", () => {
  test("from then to: the head names its address and its namespace", () => {
    const h = matchCarrierHead("<<^ code=`&#x0001;` namespace=`ॐ ँ` from=`?` to=`lar:///a/b`>>");
    expect(h?.uri).toBe("lar:///a/b");
    expect(h?.namespace).toBe("ॐ ँ");
    expect(h?.code).toBe("0001");
  });

  test("to then from: the same address", () => {
    expect(matchCarrierHead("<<^ code=`&#x0001;` to=`lar:///a/b` from=`?`>>")?.uri).toBe("lar:///a/b");
  });

  test("the Kapu head reads", () => {
    expect(matchCarrierHead("<<^ code=`&#x0011;` from=`?` to=`lar:///k`>>")?.code).toBe("0011");
  });

  test("the release reads `to=`?``", () => {
    expect(carrierReleasePattern().test("<<^ code=`&#x0004;` to=`?`>>")).toBe(true);
    expect(matchCarrierMark("x\n<<^ code=`&#x0004;` to=`?`>>\n", "release")?.code).toBe("0004");
  });

  test("CONTROL: a head with no `from` names nothing; a release aimed at an address is no release", () => {
    expect(matchCarrierHead("<<^ code=`&#x0001;` to=`lar:///a/b`>>")).toBeNull();
    expect(carrierReleasePattern().test("<<^ code=`&#x0004;` to=`lar:///x`>>")).toBe(false);
  });

  test("a head missing its destination reads torn", () => {
    const c = frameCarrier({ head: { uri: URI }, body: BODY });
    const malformed = c.replace(headSigil({ uri: URI }), "<<^ code=`&#x0001;` from=`?`>>");
    expect(matchCarrierHead(malformed)).toBeNull();
    expect(malformed).not.toBe(c);
    const v = verdict(malformed);
    expect(v.kind === "torn" && v.faults.map((f) => f.kind)).toEqual(["torn-spelling"]);
  });

  test("a release with an extra field reads torn", () => {
    expect(carrierReleasePattern().test("<<^ code=`&#x0004;` extra=`x` to=`?`>>")).toBe(false);
    expect(carrierReleasePattern().test("<<^ code=`&#x0004;` to=`lar:///x`>>")).toBe(false);
    const c = frameCarrier({ head: { uri: URI }, body: BODY });
    const malformed = c.replace(releaseSigil(), "<<^ code=`&#x0004;` extra=`x` to=`?`>>");
    expect(malformed).not.toBe(c);
    const v = verdict(malformed);
    expect(v.kind === "torn" && v.faults.map((f) => f.kind)).toEqual(["torn-spelling"]);
  });

  test("CONTROL: the canonical release reads, spaced or tight before its close", () => {
    expect(carrierReleasePattern().test("<<^ code=`&#x0004;` to=`?`>>")).toBe(true);
    expect(carrierReleasePattern().test("<<^ code=`&#x0004;` to=`?` >>")).toBe(true);
    expect(verdict(frameCarrier({ head: { uri: URI }, body: BODY })).kind).toBe("match");
  });

  test("a declaration missing its spec reads torn", () => {
    const c = frameCarrier({ head: { uri: URI }, body: BODY });
    const malformed = c.replace(CARRIER_DECLARATION, "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki`>>");
    expect(malformed).not.toBe(c);
    const v = verdict(malformed);
    expect(v.kind === "torn" && v.faults.map((f) => f.kind)).toEqual(["torn-spelling"]);
  });
});
