/**
 * pulama-keeper-struck-fifty — THE STRUCK FIRE COUNTS FIFTY (operator ruling, 2026-12-03 late): "increase struck due to 50 and have
 * the pulama say the remaining value on every vested handoff". The keeper's law carries the count; the remaining line names the
 * handed links left before the passphrase-lit raise.
 * Meme: lar:///ha.ka.ba/kahua/memory/work/one-kukulu-lei#/struck-due
 */
import { describe, expect, test } from "vitest";
import { KEEPER_STRUCK_EVERY, keeperLinksRemain, keeperRemainLine } from "../src/pulama-keeper.js";

describe("RED the struck fire counts fifty handed links", () => {
  test("the count reads 50, and the remaining line names the links left after a vest", () => {
    expect(KEEPER_STRUCK_EVERY).toBe(50);
    expect(keeperLinksRemain(13)).toBe(37);
    expect(keeperLinksRemain(50)).toBe(0);
    expect(keeperLinksRemain(77)).toBe(0);
    expect(keeperRemainLine(13)).toBe("vested · 37 handed links remain before the struck fire");
    expect(keeperRemainLine(49)).toBe("vested · 1 handed link remains before the struck fire");
    expect(keeperRemainLine(50)).toBe("vested · 0 handed links remain: the next raise asks the struck fire");
  });
});
