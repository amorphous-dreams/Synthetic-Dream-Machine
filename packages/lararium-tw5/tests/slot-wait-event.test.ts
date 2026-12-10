import { expect, test } from "vitest";
import { waitForSlotDocument } from "../src/slot-wait.js";
test("subscribe precedes the ask, so an immediate correlated absent answer cannot slip past", async () => {
 let answer = (_a: any) => {}; const order: string[] = [];
 const q = { subscribe: () => () => {}, peek: () => ({ state: "loading" }), whenReady: () => new Promise<string>(() => {}) };
 const read = waitForSlotDocument({ askId: "new", slot: "private", docUrl: "automerge:real", query: () => q, subscribe: l => { order.push("subscribe"); answer = l; return () => {}; }, post: ask => { order.push("ask"); answer({ type: "slot:answer", askId: ask.askId, docUrl: ask.docUrl, verdict: "absent" }); }, signal: new AbortController().signal });
 expect(await read).toEqual({ outcome: "absent" }); expect(order).toEqual(["subscribe", "ask"]);
});
