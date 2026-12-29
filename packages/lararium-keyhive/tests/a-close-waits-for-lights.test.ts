/** A vessel's homes close whole: no face's files stay held behind a close that has answered, so the vessel's next stand finds them free. */
import { expect, test } from "vitest";
import { standRepoHomes } from "../src/repo-homes.js";
import type { HiveRests } from "../src/vessel-hives.js";

const seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);

/** The files of one vessel: `held` names each home whose files stand open; `gate` holds the next opening of a face's files. */
function files() {
  const held = new Set<string>(), archives = new Map<string, Uint8Array>();
  let opens = (): void => {}, gate: Promise<void> = Promise.resolve(), asked = (): void => {};
  const reached = new Promise<void>((resolve) => { asked = resolve; });
  const rests = async (key: string): Promise<HiveRests> => {
    if (key !== "place") { asked(); await gate; }
    held.add(key);
    return {
      archive: { read: async () => archives.get(key) ?? null, swap: async (next) => { archives.set(key, Uint8Array.from(next)); } },
      pieces: { names: async () => [], read: async () => null, write: async () => {}, drop: async () => {} },
      folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [], add: async () => {} },
      close: () => { held.delete(key); },
    };
  };
  return { held, rests, reached, hold: () => { gate = new Promise((resolve) => { opens = resolve; }); }, open: () => opens() };
}
const stand = (rests: (key: string) => Promise<HiveRests>) => standRepoHomes({ place: { key: "place", seed: async () => seedOf(0x51) }, rests, acts: () => null as never, fault: () => {} });

test("RED: a close asked while a face still opens its files answers once those files stand free again", async () => {
  const disk = files(); disk.hold();
  const homes = await stand(disk.rests), lit = homes.light("face", seedOf(0x52), "a".repeat(64)).then(() => "lit", () => "refused");
  await disk.reached;
  let closed = false;
  const closing = homes.hives.close().then(() => { closed = true; });
  await Promise.resolve();
  expect(closed, "the close waits for the light under way").toBe(false);
  disk.open(); await lit; await closing;
  expect([...disk.held]).toEqual([]);
});

test("RED: a face asked to light after the close refuses by name and holds nothing", async () => {
  const disk = files(), homes = await stand(disk.rests);
  await homes.hives.close();
  await expect(homes.light("face", seedOf(0x52), "a".repeat(64))).rejects.toThrow("hives-closed");
  expect([...disk.held]).toEqual([]);
});
