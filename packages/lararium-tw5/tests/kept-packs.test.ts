/** The herm's commands answer while the herm stays silent, and say so. */
import { expect, test } from "vitest";
import { keepPacks } from "../src/kept-packs.js";
import type { CallPack } from "../src/modules/call.js";

const PUT = "lar:///engine.record.puts";
const pack = (as: string): CallPack => ({ as, records: { [PUT]: as }, receipts: { [PUT]: { carrier: PUT, bag: "canon", base: as } }, listed: {} });

test("a moved pack replaces the one held; a silent or broken island leaves the held one answering, named silent; with none held the fault stands", async () => {
  const read = keepPacks(20), asked: (string | undefined)[] = [];
  const answering = (next?: CallPack) => async (_slug: string, as?: string) => { asked.push(as); return next ? { pack: next } : {}; };
  await expect(read("herm", async () => { throw new Error("asleep"); })).rejects.toThrow("asleep");
  expect((await read("herm", answering(pack("one")))).textOf(PUT)).toBe("one");
  expect((await read("herm", answering())).receiptOf(PUT)).toEqual({ carrier: PUT, bag: "canon", base: "one" });
  expect((await read("herm", async () => { throw new Error("gone"); })).receiptOf(PUT)).toMatchObject({ base: "one", silent: "herm" });
  let wake!: (answer: { pack: CallPack }) => void;
  expect((await read("herm", () => new Promise((resolve) => { wake = resolve; }))).receiptOf(PUT)).toMatchObject({ base: "one", silent: "herm" });
  // The ask ran on: what the island said late serves the next call.
  wake({ pack: pack("two") });
  await Promise.resolve();
  expect((await read("herm", answering())).textOf(PUT)).toBe("two");
  expect(asked).toEqual([undefined, "one", "two"]);
});
