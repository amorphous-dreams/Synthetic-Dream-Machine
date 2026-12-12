import { expect, test } from "vitest";
import { waitForSlotDocument } from "../src/slot-wait.js";
function rig() {
 let answer = (_a: any) => {}; let ready = (_h: string) => {}; let stopped = 0;
 const q = { subscribe: () => () => { stopped++; }, peek: () => ({ state: "loading" }), whenReady: () => new Promise<string>(r => { ready = r; }) };
 const read = waitForSlotDocument({ askId: "one", slot: "canon", docUrl: "automerge:real", query: () => q, post: () => {}, subscribe: l => { answer = l; return () => { stopped++; }; }, signal: new AbortController().signal });
 return { read, answer: (verdict: string, code?: string) => answer({ type: "slot:answer", askId: "one", docUrl: "automerge:real", verdict, code }), ready: (h: string) => ready(h), stopped: () => stopped };
}
test("owner absence and refusal settle by their own correlated frame", async () => {
 const absent = rig(); absent.answer("absent"); expect(await absent.read).toEqual({ outcome: "absent" }); expect(absent.stopped()).toBe(2);
 const refused = rig(); refused.answer("refused", "source-refused"); expect(await refused.read).toEqual({ outcome: "refused", why: "source-refused" });
});
test("the real document arriving settles without a clock or an absence verdict", async () => {
 const r = rig(); r.ready("same-handle"); expect(await r.read).toEqual({ outcome: "ready", handle: "same-handle" }); expect(r.stopped()).toBe(2);
});
