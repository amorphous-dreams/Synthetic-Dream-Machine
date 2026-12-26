import { expect, test } from "vitest";
import { waitForSlotDocument, type SlotQueryState } from "../src/slot-wait.js";

type Answer = Parameters<Parameters<Parameters<typeof waitForSlotDocument>[0]["subscribe"]>[0]>[0];

function rig(first: SlotQueryState<string> = { status: "loading" }, onAsk: (say: (verdict: string, askId?: string) => void) => void = () => {}) {
  const life = new AbortController(), order: string[] = [];
  let hears = 0, answer = (_a: Answer): void => {}, move = (_s: SlotQueryState<string>): void => {};
  const say = (verdict: string, askId = "one", code?: string): void => answer({ type: "slot:answer", askId, docUrl: "automerge:real", verdict, ...(code ? { code } : {}) } as Answer);
  const read = waitForSlotDocument<string>({
    askId: "one", slot: "canon", docUrl: "automerge:real", signal: life.signal,
    query: () => ({ state: () => first, subscribe: (l) => { hears++; move = l; return () => { hears--; }; } }),
    subscribe: (l) => { order.push("subscribe"); hears++; answer = l; return () => { hears--; }; },
    post: () => { order.push("ask"); onAsk(say); },
  });
  return { read, say, move: (s: SlotQueryState<string>) => move(s), close: () => life.abort(), hears: () => hears, order };
}

test("the owner's own correlated answer settles absence and refusal, and an answer to the ask arrives heard", async () => {
  const absent = rig(undefined, (say) => say("absent"));
  expect(await absent.read).toEqual({ outcome: "absent" });
  expect(absent.order).toEqual(["subscribe", "ask"]);
  expect(absent.hears()).toBe(0);
  const refused = rig(); refused.say("refused", "one", "source-refused");
  expect(await refused.read).toEqual({ outcome: "refused", why: "source-refused" });
});

test("a document that stands or arrives settles the wait, even after every linked peer said it holds none", async () => {
  expect(await rig({ status: "ready", handle: "held" }).read).toEqual({ outcome: "ready", handle: "held" });
  const r = rig({ status: "unavailable" });
  r.move({ status: "unavailable" }); r.move({ status: "ready", handle: "arrived" });
  expect(await r.read).toEqual({ outcome: "ready", handle: "arrived" });
  expect(r.hears()).toBe(0);
});

test("a document that fails to open refuses by its own words", async () => {
  expect(await rig({ status: "failed", error: new Error("torn bytes") }).read).toEqual({ outcome: "refused", why: "Error: torn bytes" });
});

test("another ask's answer settles nothing, and a close releases every listener", async () => {
  const r = rig(); let done = false; void r.read.then(() => { done = true; });
  r.say("absent", "old"); r.say("pending");
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(done).toBe(false);
  r.close();
  expect(await r.read).toEqual({ outcome: "refused", why: "slot-channel-closed" });
  expect(r.hears()).toBe(0);
});
