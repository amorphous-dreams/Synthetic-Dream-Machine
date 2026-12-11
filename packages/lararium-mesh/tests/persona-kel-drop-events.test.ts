import { afterEach, expect, test, vi } from "vitest";
import { httpPersonaKelDropHerm, pullPersonaKelSuccessors, depositPersonaKelChain } from "../src/persona-kel-drop.js";
const address = "ws://herm.test#" + "ab".repeat(32);
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
test.each(["pull", "deposit"] as const)("a delayed %s survives clock jumps and ends on fetch response", async method => {
  vi.useFakeTimers();
  let answer!: (r: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(resolve => { answer = resolve; })));
  const herm = httpPersonaKelDropHerm(address);
  let done = false;
  const read = (method === "pull" ? herm.pull("name") : herm.deposit("name", {} as never)).then(v => { done = true; return v; });
  await vi.advanceTimersByTimeAsync(1e9);
  expect(done).toBe(false);
  const init = vi.mocked(fetch).mock.calls[0]?.[1];
  expect(init?.signal?.aborted ?? false).toBe(false);
  answer(new Response("[]")); await read;
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("caller cancellation rejects an uncertain POST without sending it twice", async () => {
  const cancel = new AbortController();
  vi.stubGlobal("fetch", vi.fn((_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true });
  })));
  const herm = httpPersonaKelDropHerm(address, { signal: cancel.signal });
  const posting = herm.deposit("same-name", {} as never);
  cancel.abort(); await expect(posting).rejects.toBeDefined();
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("a hanging herm holds only its own request; late successors still reach the board", async () => {
  const { rotatedKeeping, SEEDS, DROP_GATES } = await import("./fixtures/sibling-fleet.js");
  const { personaKelDropName } = await import("../src/persona-kel-drop.js");
  const chain = await rotatedKeeping([SEEDS.deviceX]);
  let release!: (values: readonly unknown[]) => void;
  const waiting = { gatePubKey: DROP_GATES[0], deposit: async () => {}, pull: () => new Promise<readonly unknown[]>(r => { release = r; }) };
  const honest = { gatePubKey: DROP_GATES[1], deposit: async () => {}, pull: async () => [] };
  let update!: (v: unknown) => void;
  const landed = new Promise(r => { update = r; });
  const result = await pullPersonaKelSuccessors([chain[0]!], [waiting, honest], p => {
    if (p.kel.length > 1) update(p);
  });
  expect(result.pending).toEqual([DROP_GATES[0]]);
  // The next lookup at this herm answers empty after the released successor.
  waiting.pull = async () => [];
  release([chain[1]!]);
  expect((await landed as { kel: unknown[] }).kel).toHaveLength(2);
});
test("one herm silent, the rest land; a herm that answers once and then hangs still lands what it served", async () => {
  const { rotatedKeeping, SEEDS, DROP_GATES } = await import("./fixtures/sibling-fleet.js");
  const chain = await rotatedKeeping([SEEDS.deviceX]);
  const silent = { gatePubKey: DROP_GATES[0], deposit: async () => {}, pull: () => new Promise<readonly unknown[]>(() => {}) };
  let asks = 0;
  // Serves the rotation under inception, then never answers the next name (the rotation's successors).
  const halfway = { gatePubKey: DROP_GATES[1], deposit: async () => {}, pull: () => (++asks === 1 ? Promise.resolve([chain[1]!]) : new Promise<readonly unknown[]>(() => {})) };
  let update!: (v: { kel: unknown[]; pending?: readonly string[] }) => void;
  const landed = new Promise<{ kel: unknown[]; pending?: readonly string[] }>(r => { update = r; });
  void pullPersonaKelSuccessors([chain[0]!], [silent, halfway], p => { if (p.kel.length > 1) update(p as never); });
  const read = await landed;
  expect(read.kel).toHaveLength(2);
  expect([...(read.pending ?? [])].sort()).toEqual([DROP_GATES[0], DROP_GATES[1]].sort());
  expect(asks).toBe(2);
});
