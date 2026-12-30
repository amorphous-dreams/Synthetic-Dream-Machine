/** Sealed files a full database refused, kept in the page's own storage: what each step leaves there. */
import { afterEach, expect, test } from "vitest";
import type { Fold } from "@lararium/keyhive/hive-backend";
import type { HiveRests } from "@lararium/keyhive/vessel-hives";
import { hiveWaitsRest, holdHive, holdingRests, seatHiveOverflow } from "@lararium/keyhive/hive-waits";
import { overflowOver, serveOverflow } from "../src/sealed-overflow.js";

const bytes = (...n: number[]): Uint8Array => new Uint8Array(n);
/** One database that outlives its process, and refuses while `full`. */
const database = () => {
  const at = { full: false, archive: null as Uint8Array | null, pieces: new Map<string, Uint8Array>(), folds: new Map<string, Fold>(), locks: new Set<string>() };
  const take = async (act: () => void): Promise<void> => { if (at.full) throw new Error("QuotaExceededError: no room"); act(); };
  const open = async (): Promise<HiveRests> => ({
    archive: { read: async () => at.archive, swap: (next) => take(() => { at.archive = next; }) },
    pieces: {
      names: async (store) => [...at.pieces.keys()].filter((key) => key.startsWith(`${store}/`)).map((key) => key.slice(store.length + 1)),
      read: async (store, piece) => at.pieces.get(`${store}/${piece}`) ?? null,
      write: (store, piece, one) => take(() => { at.pieces.set(`${store}/${piece}`, one); }),
      drop: async (store) => { for (const key of [...at.pieces.keys()]) if (key.startsWith(`${store}/`)) at.pieces.delete(key); },
    },
    folds: { read: async (store) => [...at.folds].filter(([key]) => key.startsWith(`${store}/`)).map(([, fold]) => fold), write: (store, fold) => take(() => { at.folds.set(`${store}/${fold.name}`, fold); }), drop: async () => {} },
    locks: { all: async () => [...at.locks].map((key) => key.split("/") as [string, string]), add: (store, lock) => take(() => { at.locks.add(`${store}/${lock}`); }) },
    close: () => {},
  });
  return { at, open };
};
/** One origin's `localStorage`, with room for so many characters. */
const origin = (room = Infinity) => {
  const held = new Map<string, string>();
  return { held, storage: { get length() { return held.size; }, key: (i: number) => [...held.keys()][i] ?? null, getItem: (key: string) => held.get(key) ?? null, removeItem: (key: string) => { held.delete(key); },
    setItem: (key: string, value: string) => { if (value.length > room) throw new DOMException("full", "QuotaExceededError"); held.set(key, value); } } };
};
const ports: MessagePort[] = [];
/** A new worker beside a page of this origin. It shares no memory with the last one: each stands under a database name of its own here. */
const beside = (storage: ReturnType<typeof origin>["storage"]): void => {
  const { port1, port2 } = new MessageChannel();
  ports.push(port1, port2);
  serveOverflow(port1, () => storage);
  seatHiveOverflow(overflowOver(port2));
};
afterEach(() => { seatHiveOverflow(null); for (const port of ports.splice(0)) port.close(); });
const settled = (want: string) => expect.poll(() => hiveWaitsRest()).toBe(want);
/** The next process reads what the last one left: the same entries under the name it opens. */
const nextProcess = (held: Map<string, string>, from: string, to: string): void => { for (const [key, value] of [...held]) { held.delete(key); held.set(key.replace(from, to), value); } };

test("a refused file rests beside the database at once, the next process reads and lands it, and the entry leaves", async () => {
  const db = database(), { held, storage } = origin();
  beside(storage);
  holdHive("one-a", "this browser");
  const first = await holdingRests("one-a", db.open);
  await first.archive.swap(bytes(1));
  db.at.full = true;
  await first.archive.swap(bytes(1, 2));
  await first.pieces.write("aa", "ab", bytes(7, 8));
  await first.pieces.write("aa", "ab", bytes(7, 8));
  await first.folds.write("aa", { name: "f0", over: ["ab"], holds: [] });
  await first.locks.add("aa", "ee");
  await settled("kept");
  expect([...held.keys()].sort()).toEqual(["lares:sealed:one-a/archive", "lares:sealed:one-a/folds/aa/f0", "lares:sealed:one-a/locks/aa/ee", "lares:sealed:one-a/pieces/aa/ab"]);

  nextProcess(held, "one-a", "one-b");
  holdHive("one-b", "this browser");
  const second = await holdingRests("one-b", db.open);   // the storage still stands full
  expect(await second.archive.read()).toEqual(bytes(1, 2));
  expect(await second.pieces.read("aa", "ab")).toEqual(bytes(7, 8));
  expect(held.size, "nothing leaves before the database took it").toBe(4);
  db.at.full = false;
  await second.pieces.write("aa", "ac", bytes(9));
  expect(db.at.archive).toEqual(bytes(1, 2));
  expect([...db.at.pieces.keys()].sort()).toEqual(["aa/ab", "aa/ac"]);
  expect([...db.at.locks]).toEqual(["aa/ee"]);
  await expect.poll(() => held.size).toBe(0);
  await first.pieces.drop("zz");
});

test("an older archive left beside a newer one that rests never lands over it", async () => {
  const db = database(), { held, storage } = origin();
  beside(storage);
  holdHive("two-a", "this browser");
  const first = await holdingRests("two-a", db.open);
  await first.archive.swap(bytes(1));
  db.at.full = true;
  await first.archive.swap(bytes(1, 2));
  await expect.poll(() => held.size).toBe(1);
  nextProcess(held, "two-a", "two-b");
  db.at.full = false; db.at.archive = bytes(1, 2, 3);   // the newer one rested, and the process ended before the entry left
  const second = await holdingRests("two-b", db.open);
  expect(await second.archive.read()).toEqual(bytes(1, 2, 3));
  await expect.poll(() => held.size).toBe(0);
});

test("a storage that refuses too leaves the file in memory, and says so", async () => {
  const db = database(), { held, storage } = origin(4);
  beside(storage);
  holdHive("three", "this browser");
  const rests = await holdingRests("three", db.open);
  db.at.full = true;
  await rests.pieces.write("aa", "ab", new Uint8Array(64));
  await settled("memory");
  expect(held.size).toBe(0);
  expect(await rests.pieces.read("aa", "ab")).toEqual(new Uint8Array(64));
  await rests.pieces.drop("aa");
});

test("a dropped store leaves no copy that brings it back", async () => {
  const db = database(), { held, storage } = origin();
  beside(storage);
  holdHive("four", "this browser");
  const rests = await holdingRests("four", db.open);
  db.at.full = true;
  await rests.pieces.write("aa", "ab", bytes(7));
  await expect.poll(() => held.size).toBe(1);
  await rests.pieces.drop("aa");
  expect(held.size).toBe(0);
});
