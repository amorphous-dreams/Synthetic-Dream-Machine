/** One hive across stops: what its archive alone brings back, and what each kind of member opens. */
import { expect, test } from "vitest";
import { HiveRefused } from "@lararium/mesh/hive-rest";
import { Hive, countedWords, type HiveRest, type Opened, type Sealed } from "../src/hive.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
/** The same bytes with one byte turned. */
const turned = (from: Uint8Array, at: number, to: number): Uint8Array => { const out = Uint8Array.from(from); out[at] = to; return out; };
const words = (word: Opened | null): string | null => word === null ? null : new TextDecoder().decode(word.plain);

/** A vessel's rest in memory, and how often the hive swapped it. */
function vessel(seed: number, archive: Uint8Array | null = null): { stand(): Promise<Hive>; copy(): Uint8Array | null; readonly swaps: number; readonly size: number } {
  let swaps = 0;
  const rest: HiveRest = { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); swaps += 1; } };
  return { stand: () => Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest }), copy: () => archive, get swaps() { return swaps; }, get size() { return archive?.length ?? 0; } };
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

test("a cold key founds a circle and leaves; a stolen device takes nothing over, and falls with its own guest alone", async () => {
  const cold = vessel(20), [laptop, thief, phone, planted] = await Promise.all([21, 22, 23, 24].map((n) => vessel(n).stand())) as [Hive, Hive, Hive, Hive];
  let root = await cold.stand();
  const devices = [laptop, thief, phone, planted], round = async (all: readonly Hive[]): Promise<void> => {
    for (let n = 0; n < 2; n += 1) for (const a of all) for (const b of all) if (a !== b) await hand(a, b);
  };
  const meetAll = async (all: readonly Hive[]): Promise<void> => { for (const a of all) for (const b of all) if (a !== b) await a.meet(await b.card()); };
  await meetAll([root, ...devices]);
  const circle = await root.circleBorn(laptop.id);
  await hand(root, laptop); await root.close();

  await laptop.seat(circle, thief.id, "edit"); await round(devices);
  const store = await thief.storeBorn(circle); await round(devices);
  await thief.seat(circle, phone.id, "edit"); await thief.seat(circle, planted.id, "edit"); await round(devices);
  const before = await laptop.seal(store, bytes("before")); await round(devices);
  expect(await Promise.all(devices.map(async (d) => words(await d.open(store, before.bytes))))).toEqual(["before", "before", "before", "before"]);
  await expect(thief.unseat(circle, laptop.id)).rejects.toThrow(/no standing/);
  await expect(thief.seat(circle, planted.id, "admin")).rejects.toThrow(/cannot grant Admin/);

  root = await vessel(20).stand();   // the card alone: no archive, only the seed
  await meetAll([root, ...devices]); await round([root, ...devices]);
  await root.unseat(circle, thief.id, [phone.id]); await round([root, ...devices]);
  expect([...(await laptop.seats(circle)).keys()].sort()).toEqual([root.id, laptop.id, phone.id].sort());
  const after = await laptop.seal(store, bytes("after"), [before]); await round([root, ...devices]);
  expect(await Promise.all(devices.map(async (d) => words(await d.open(store, after.bytes))))).toEqual(["after", null, "after", null]);
  expect((await laptop.seats(store)).has(thief.id), "a store's maker holds no seat of its own").toBe(false);
});

test("standing again and handing out the card swaps nothing and grows nothing", async () => {
  const mine = vessel(9);
  await (await mine.stand()).storeBorn();
  const { size, swaps } = mine;
  for (let n = 0; n < 4; n += 1) { const again = await mine.stand(); await again.card(); await again.close(); }
  expect([mine.size, mine.swaps]).toEqual([size, swaps]);
});

test("the archive rests sealed, and an unknown format, another seed or an altered byte refuses by name and leaves the rest alone", async () => {
  let rest: Uint8Array | null = null, swaps = 0;
  const port: HiveRest = { read: async () => rest, swap: async (next) => { rest = Uint8Array.from(next); swaps += 1; } };
  const stand = (n: number): Promise<Hive> => Hive.open({ seed: async () => new Uint8Array(32).fill(n), rest: port });
  const mine = await stand(30), store = await mine.storeBorn(), first = await mine.seal(store, bytes("same")), again = await mine.seal(store, bytes("same"));
  expect(first.ref, "one word sealed twice shows two references").not.toBe(again.ref);
  await expect(mine.open(store, turned(first.bytes, 0, 2))).rejects.toThrow(/hive-format-unknown: a sealed word opens on 02/);
  await expect(mine.open(store, rest!)).rejects.toThrow(/a sealed word opens on [0-9a-f]{8}, the mark of the archive/);
  await mine.close();
  const held = rest!, stood = swaps;
  await expect(stand(31)).rejects.toThrow(HiveRefused);
  rest = turned(held, 0, 2); await expect(stand(30)).rejects.toThrow(/hive-format-unknown: the archive/);
  rest = turned(held, 40, held[40]! ^ 1); await expect(stand(30)).rejects.toThrow(/hive-rest-unopened/);
  expect(swaps, "a refused rest gets no new archive written over it").toBe(stood);
  rest = held;
  const back = await stand(30);
  expect(words(await back.open(store, first.bytes))).toBe("same");
});

test("what counts: no reader's planted word, and of a removed writer only what a seated one went on from", async () => {
  const mine = vessel(40), [writer, reader] = await Promise.all([41, 42].map((n) => vessel(n).stand())) as [Hive, Hive];
  let a = await mine.stand();
  const round = async (): Promise<void> => { const all = [a, writer, reader]; for (let n = 0; n < 2; n += 1) for (const x of all) for (const y of all) if (x !== y) await hand(x, y); };
  await acquaint(a, writer); await acquaint(a, reader); await acquaint(writer, reader);
  const store = await a.storeBorn(), sealed: Record<string, Sealed> = {}, seal = async (by: Hive, word: string, after: string[]): Promise<void> => {
    sealed[word] = await by.seal(store, bytes(word), after.map((w) => sealed[w]!)); await round();
  };
  const counts = async (hive: Hive): Promise<string[]> => {
    const open = await Promise.all(Object.values(sealed).map((s) => hive.open(store, s.bytes))), counted = countedWords(open.filter((w) => w !== null));
    return open.filter((w) => w !== null && counted.has(w.ref)).map((w) => words(w)!);
  };
  await seal(a, "first", []);
  await a.seat(store, writer.id, "edit"); await a.seat(store, reader.id, "read"); await round();
  await seal(reader, "planted", ["first"]); await seal(writer, "honest", ["first"]);
  expect(await counts(a)).toEqual(["first", "honest"]);

  await a.unseat(store, writer.id);
  await seal(writer, "backdated", ["first"]);
  await seal(a, "onward", ["honest"]);
  await expect(writer.seal(store, bytes("after hearing"))).rejects.toThrow();
  await a.close(); a = await mine.stand();
  for (const hive of [a, reader]) expect(await counts(hive)).toEqual(["first", "honest", "onward"]);
});

test("a hive stood again and again writes nothing, and each card it ever handed out still seats it", async () => {
  const home = vessel(0x6e), first = await home.stand(), { id } = first, cards = [await first.card()];
  await first.close();
  const { swaps, size } = home;
  // A stand hands out whichever of its standing prekeys comes first, so two stands may show two cards of one person.
  for (let stand = 0; stand < 4; stand++) {
    const again = await home.stand();
    cards.push(await again.card());
    await again.close();
  }
  expect([home.swaps, home.size], "a start keeps the archive as it lay").toEqual([swaps, size]);
  const mine = await home.stand();
  for (const [i, card] of cards.entries()) {
    const owner = await vessel(0x70 + i).stand(), store = await owner.storeBorn(), past = await owner.seal(store, bytes("before"));
    expect(await owner.meet(card)).toBe(id);
    await owner.seat(store, id, "read");
    await mine.meet(await owner.card()); await hand(owner, mine);
    expect(words(await mine.open(store, past.bytes))).toBe("before");
  }
});

/** A circle whose every device is gone: a relay holds the events, somebody kept the sealed words, and the cold key wakes again. */
async function everyDeviceGone(keeps: "seed" | "archive"): Promise<{ readonly opened: Array<string | null>; readonly power: string | null; readonly sealsOn: boolean }> {
  const card = vessel(40), cold = await card.stand(), laptop = await vessel(41).stand(), phone = await vessel(42).stand(), relay = await vessel(43).stand();
  await acquaint(cold, laptop); await acquaint(relay, laptop); await acquaint(laptop, phone);
  const circle = await cold.circleBorn(laptop.id);
  await hand(cold, laptop);
  const kept = card.copy();
  await laptop.seat(circle, phone.id, "edit");
  const store = await laptop.storeBorn(circle), second = await laptop.storeBorn(circle);
  for (const each of [store, second]) await laptop.seat(each, relay.id, "relay");
  await hand(laptop, phone);
  const first = await laptop.seal(store, bytes("first")), byPhone = await phone.seal(store, bytes("by phone"), [first]);
  await hand(phone, laptop);
  const late = await laptop.seal(store, bytes("late"), [byPhone]), beside = await laptop.seal(second, bytes("beside"));
  await hand(laptop, relay);

  const woken = await vessel(40, keeps === "archive" ? kept : null).stand(), fresh = await vessel(44).stand();
  await acquaint(woken, relay); await acquaint(woken, fresh); await acquaint(relay, fresh);
  await hand(relay, woken);
  await woken.seat(circle, fresh.id, "edit");
  for (const gone of [laptop, phone]) await woken.unseat(circle, gone.id);
  await hand(woken, fresh); await hand(relay, fresh);
  const opened = [await fresh.open(store, first.bytes), await fresh.open(store, byPhone.bytes), await fresh.open(store, late.bytes), await fresh.open(second, beside.bytes)].map(words);
  return { opened, power: await fresh.power(store, fresh.id), sealsOn: await fresh.seal(store, bytes("new")).then(() => true, () => false) };
}

test("every device gone: the cold key and the archive it closed on bring a new device every word", async () => {
  expect(await everyDeviceGone("archive")).toEqual({ opened: ["first", "by phone", "late", "beside"], power: "edit", sealsOn: true });
});

test("every device gone: the cold key's seed alone seats a new device that opens nothing and seals nothing", async () => {
  expect(await everyDeviceGone("seed")).toEqual({ opened: [null, null, null, null], power: "edit", sealsOn: false });
});
