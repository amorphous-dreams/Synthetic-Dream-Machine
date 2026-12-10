import { expect, test } from "vitest";
import { slotSourceAnswers, type SlotAnswer } from "../src/island-protocol/slot-wire.js";
import { isIslandToVesselMsg, isVesselToIslandMsg } from "../src/island-protocol/unions.js";
test.each([false, true])("only a completed private source answers absent (private=%s)", privateSource => {
  let see = (_s: any) => {}; let off = 0;
  const q = { subscribe: (l: typeof see) => { see = l; return () => { off++; }; }, peek: () => ({ state: "loading" }), whenReady: () => new Promise<any>(() => {}) };
  const answers: SlotAnswer[] = [];
  const owner = slotSourceAnswers({ findWithProgress: () => q } as any, { privateSource: () => privateSource, permits: () => true, post: a => answers.push(a) });
  const ask = { type: "slot:ask", askId: "ask-1", docUrl: "automerge:real", slot: "canon" } as const;
  expect(isIslandToVesselMsg(structuredClone(ask))).toBe(true);
  owner.ask(ask); expect(answers).toEqual([]);
  see({ state: "unavailable" });
  expect(answers.at(-1)?.verdict).toBe(privateSource ? "absent" : "pending");
  expect(isVesselToIslandMsg(structuredClone(answers.at(-1)))).toBe(true);
  if (!privateSource) { see({ state: "ready" }); expect(answers.at(-1)?.verdict).toBe("ready"); }
  owner.close(); expect(off).toBe(1);
});
test("closing the owner releases a still-pending query and a late event answers nothing", () => {
  let see = (_s: any) => {}; let off = 0;
  const answers: SlotAnswer[] = [];
  const owner = slotSourceAnswers({ findWithProgress: () => ({ subscribe: (l: typeof see) => { see = l; return () => { off++; }; }, peek: () => ({ state: "loading" }), whenReady: () => new Promise<any>(() => {}) }) } as any, { privateSource: () => false, permits: () => true, post: a => answers.push(a) });
  owner.ask({ type: "slot:ask", askId: "one", slot: "canon", docUrl: "automerge:real" });
  owner.close(); see({ state: "ready" }); expect(answers).toHaveLength(0); expect(off).toBe(1);
});
