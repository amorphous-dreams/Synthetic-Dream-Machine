import { expect, test, vi } from "vitest";
import { confirmLockByCensus } from "../src/lock-receipt.js";
test("one held census supplies positive lock evidence without repeated reads", async () => {
 let answer!: (v: any) => void;
 const read = vi.fn(() => new Promise<any>(r => { answer = r; }));
 const result = confirmLockByCensus(1, read);
 answer({ op: "census", standing: "hearth", locked: false, facesLocked: [1] });
 expect((await result).confirmed).toBe(true); expect(read).toHaveBeenCalledTimes(1);
});
test("transport loss or incomplete census leaves the lock unconfirmed without redispatch", async () => {
 for (const census of [null, { op: "census", standing: "hearth", locked: false }, { op: "census", standing: "recomposing" }]) {
  const read = vi.fn(async () => census); expect((await confirmLockByCensus(1, read)).confirmed).toBe(false); expect(read).toHaveBeenCalledTimes(1);
 }
});
