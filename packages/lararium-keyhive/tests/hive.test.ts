/** One hive across stops: what its archive alone brings back, and what each kind of member opens. */
import { expect, test } from "vitest";
import { Hive, type HiveRest } from "../src/hive.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const words = (plain: Uint8Array | null): string | null => plain === null ? null : new TextDecoder().decode(plain);

/** A vessel's rest in memory, and how often the hive swapped it. */
function vessel(seed: number): { stand(): Promise<Hive>; readonly swaps: number; readonly size: number } {
  let archive: Uint8Array | null = null, swaps = 0;
  const rest: HiveRest = { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); swaps += 1; } };
  return { stand: () => Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest }), get swaps() { return swaps; }, get size() { return archive?.length ?? 0; } };
}
const acquaint = async (a: Hive, b: Hive): Promise<void> => { await a.meet(await b.card()); await b.meet(await a.card()); };
const hand = async (from: Hive, to: Hive): Promise<number> => to.hear(await from.eventsFor(to.id));

test("a hive that dies without a goodbye opens every word it sealed, and seals on after them", async () => {
  const mine = vessel(1), other = vessel(2);
  let a = await mine.stand();
  const b = await other.stand(), store = await a.storeBorn(), id = a.id;
  await acquaint(a, b);
  const sealed = [await a.seal(store, bytes("before"))];
  await a.seat(store, b.id, "read");
  sealed.push(await a.seal(store, bytes("beside"), [sealed[0]!]));
  await a.unseat(store, b.id);
  sealed.push(await a.seal(store, bytes("after"), [sealed[1]!]));
  const swaps = mine.swaps;
  sealed.push(await a.seal(store, bytes("plain"), [sealed[2]!]));
  expect(mine.swaps, "a seal that moves no key saves nothing").toBe(swaps);

  a = await mine.stand();
  expect(a.id).toBe(id);
  expect(await Promise.all(sealed.map(async (s) => words(await a.open(store, s.bytes))))).toEqual(["before", "beside", "after", "plain"]);
  const next = await a.seal(store, bytes("again"), [sealed[3]!]);
  expect(words(await a.open(store, next.bytes))).toBe("again");
});

test("a relay carries and opens nothing; a member set aside opens nothing new; a bundle heard twice changes nothing", async () => {
  const [mine, theirs, carrier] = [vessel(3), vessel(4), vessel(5)];
  const a = await mine.stand(), relay = await carrier.stand();
  let b = await theirs.stand();
  await acquaint(a, b); await acquaint(a, relay);
  const store = await a.storeBorn(), before = await a.seal(store, bytes("before"));
  await a.seat(store, b.id, "read"); await a.seat(store, relay.id, "relay");
  expect([await hand(a, b), await hand(a, relay), await hand(a, b)]).toEqual([0, 0, 0]);
  expect(words(await b.open(store, before.bytes))).toBe("before");
  expect(await relay.open(store, before.bytes)).toBeNull();

  b = await theirs.stand();
  expect(words(await b.open(store, before.bytes)), "what a peer handed over rests too").toBe("before");
  await a.unseat(store, b.id);
  const away = await a.seal(store, bytes("while away"), [before]);
  await hand(a, b);
  expect(await b.open(store, away.bytes)).toBeNull();
});

test("two stores that share an address hold two key documents, and neither opens the other's words", async () => {
  const a = await vessel(6).stand(), b = await vessel(7).stand();
  const mine = await a.storeBorn(), theirs = await b.storeBorn();
  expect(mine).not.toBe(theirs);
  expect(await b.open(mine, (await a.seal(mine, bytes("private"))).bytes)).toBeNull();
});

test("a hive stood again seals after a word it never reopened", async () => {
  const mine = vessel(8);
  let a = await mine.stand();
  const store = await a.storeBorn(), first = await a.seal(store, bytes("first")), second = await a.seal(store, bytes("second"), [first]);
  a = await mine.stand();
  const third = await a.seal(store, bytes("third"), [second]);
  expect(words(await a.open(store, third.bytes))).toBe("third");
});
