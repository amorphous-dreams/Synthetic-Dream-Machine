/** The herm's commands answer while the herm does not stand, and say so. */
import { expect, test } from "vitest";
import { keepPacks } from "../src/kept-packs.js";
import type { CallPack } from "../src/modules/call.js";

const PUT = "lar:///engine.record.puts";
const pack = (as: string): CallPack => ({ as, records: { [PUT]: as }, receipts: { [PUT]: { carrier: PUT, bag: "canon", base: as } }, listed: {} });

test("a moved pack replaces the one held; an island that does not stand leaves the held one answering, named silent; with none held the fault stands", async () => {
  const read = keepPacks(), asked: (string | undefined)[] = [];
  const answering = (next?: CallPack) => async (_slug: string, as?: string) => { asked.push(as); return next ? { pack: next } : {}; };
  const down = async (): Promise<never> => { throw new Error("asleep"); };
  await expect(read("herm", down)).rejects.toThrow("asleep");
  expect((await read("herm", answering(pack("one")))).textOf(PUT)).toBe("one");
  expect((await read("herm", answering())).receiptOf(PUT)).toEqual({ carrier: PUT, bag: "canon", base: "one" });
  expect((await read("herm", down)).receiptOf(PUT)).toMatchObject({ base: "one", silent: "herm" });
  expect((await read("herm", answering(pack("two")))).receiptOf(PUT)).toEqual({ carrier: PUT, bag: "canon", base: "two" });
  expect(asked).toEqual([undefined, "one", "one"]);
});
