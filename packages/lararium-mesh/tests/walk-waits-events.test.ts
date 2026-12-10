import { expect, test, vi } from "vitest";
import { carryDocument, HOSTING_CARRIED_SESSION_KIND } from "../src/walk-carry.js";
import type { LarSessionMsg } from "../src/leaf-presentation.js";
import type { WalkRecord, WalkStore } from "../src/walk-client.js";
test("a carry ignores wrong CIDs through clock jumps, settles on its own answer and releases on channel loss", async () => {
  let record = { nexusAid: "nexus-test", grant: {} } as WalkRecord;
  const store: WalkStore = { read: async () => record, update: async (_key, fn) => {
    const next = fn(record); if (next) record = next; return next;
  } };
  const sessions = new Set<(msg: LarSessionMsg) => void>();
  const closes = new Set<() => void>();
  let sent!: (cid: string) => void;
  let sending = new Promise<string>(r => { sent = r; });
  const transport = {
    onSession: (l: (msg: LarSessionMsg) => void) => { sessions.add(l); return () => { sessions.delete(l); }; },
    onClose: (l: () => void) => { closes.add(l); return () => { closes.delete(l); }; },
    sendSession: (_kind: string, body: unknown) => { sent((body as { cid: string }).cid); return true; },
  };
  vi.useFakeTimers();
  try {
    const opts = { transport, store, gatePubKey: "ab".repeat(32), leaf: { seed: new Uint8Array(32).fill(12), verifyingKey: "cd".repeat(32) }, plaintext: new Uint8Array([1, 2, 3]) };
    let done = false;
    const read = carryDocument(opts).then(r => { done = true; return r; });
    const cid = await sending;
    for (const l of sessions) l({ type: "lar:session", kind: HOSTING_CARRIED_SESSION_KIND, body: { cid: "wrong", held: true } });
    await vi.advanceTimersByTimeAsync(1e9); expect(done).toBe(false);
    for (const l of sessions) l({ type: "lar:session", kind: HOSTING_CARRIED_SESSION_KIND, body: { cid, held: true } });
    expect(await read).toEqual({ cid, held: true });
    expect(sessions.size + closes.size).toBe(0);
    sending = new Promise<string>(r => { sent = r; });
    const next = carryDocument({ ...opts, plaintext: new Uint8Array([4, 5]) });
    await sending;
    for (const close of [...closes]) close();
    expect(await next).toBeNull(); expect(sessions.size + closes.size).toBe(0);
  } finally { vi.useRealTimers(); }
});
