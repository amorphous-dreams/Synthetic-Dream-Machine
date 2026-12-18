/**
 * ah-title-reads-the-words — AN ENTRY'S TITLE HASHES ITS WORDS, NEVER ITS INSTANT (operator, 2026-12-18).
 *
 *   T1  the same breath retried at a later instant mints the same title (the door answers `exists`, the first `created` stands)
 *   T2  different words mint a different title
 *   T3  each put still carries its own local `created` witness, the field a stream sorts on
 */
import { describe, expect, test } from "vitest";
import { ahPutOf } from "../src/commands/spirit/slots.js";

const at = { title: "lar:///ha.ka.ba/shrine/spirit/kilo/reads.the-floor", recipe: "default" };
const first = new Date("2026-12-18T02:00:00.000Z");
const later = new Date("2026-12-18T02:00:07.000Z");

describe("ah title reads the words", () => {
  test("T1 a retried breath mints the title it already holds", () => {
    const a = ahPutOf(at, "the floor reads par", { writer: "kilo", breath: "ah", now: first });
    const b = ahPutOf(at, "the floor reads par", { writer: "kilo", breath: "ah", now: later });
    expect(b.title).toBe(a.title);
  });
  test("T2 different words mint a different title", () => {
    const a = ahPutOf(at, "the floor reads par", { writer: "kilo", breath: "ah", now: first });
    const b = ahPutOf(at, "the floor reads red", { writer: "kilo", breath: "ah", now: first });
    expect(b.title).not.toBe(a.title);
  });
  test("T3 each put carries its own created witness", () => {
    const a = ahPutOf(at, "the floor reads par", { writer: "kilo", breath: "ah", now: first });
    const b = ahPutOf(at, "the floor reads par", { writer: "kilo", breath: "ah", now: later });
    expect(a.fields.created).not.toBe(b.fields.created);
  });
});
