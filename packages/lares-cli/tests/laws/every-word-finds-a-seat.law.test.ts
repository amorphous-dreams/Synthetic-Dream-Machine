/**
 * EVERY WORD FINDS A SEAT: a terminal line stops where a word sits in no seat of its card, so each verb a door answers needs a card
 * that spells it, or a card beneath it whose seat takes the verb as a word. A verb with neither would refuse the day it ran.
 * Control: an undeclared verb finds neither.
 *
 * Law: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { commands, UNKNOWN, verbTables } from "./harness.js";

const BAGS = join(import.meta.dirname, "..", "..", "..", "..", "bags");
interface Seat { readonly at: number; readonly tail: boolean }

/** Each spelling a card's terminal skin names, with the seats its args take. */
const cards = new Map<string, readonly Seat[]>();
for (const file of globSync("**/*.mem", { cwd: BAGS })) {
  const text = readFileSync(join(BAGS, file), "utf8");
  const skin = /<<has entity=`skin` name=`cli` params=`([^`]*)`/.exec(text)?.[1];
  if (skin === undefined) continue;
  const seats = [...text.matchAll(/<<has entity=`arg` name=`[^`]*` params=`([^`]*)`/g)].flatMap(([, line]) => {
    const at = /(?:^| )seat\/(\d+)/.exec(line!)?.[1];
    return at === undefined ? [] : [{ at: Number(at), tail: /(?:^| )as\/\S*…/.test(line!) }];
  });
  for (const [, spelled] of skin.matchAll(/lares ([a-z][a-z0-9 _-]*)/g)) cards.set(spelled!.trim(), [...(cards.get(spelled!.trim()) ?? []), ...seats]);
}

const seated = (words: readonly string[]): boolean => {
  for (let n = words.length; n > 0; n--) {
    const seats = cards.get(words.slice(0, n).join(" "));
    if (seats !== undefined) return words.slice(n).every((_, i) => seats.some((s) => s.at === i + 1 || (s.tail && s.at <= i)));
  }
  return true; // no card spells the door, so the binder leaves the line to its handler
};

test("each verb a door answers has a card that spells it, or a seat that takes it", () => {
  const passes = new Set(commands().filter((c) => c.passesThrough !== undefined && c.name !== "floor").map((c) => c.name));
  const lines = verbTables().filter((t) => !passes.has(t.door.split(" ")[0]!)).flatMap((t) => t.verbs.filter((v) => v !== "help").map((v) => `${t.door} ${v}`));
  expect(lines.length).toBeGreaterThan(150);
  expect(lines.filter((line) => !seated(line.split(" ")))).toEqual([]);
  expect(seated(["vault", "lock", UNKNOWN])).toBe(false);
});
