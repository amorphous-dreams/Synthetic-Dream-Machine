/**
 * page-ward — a shared keeper's ward act runs in a worker a page starts, and a page that leaves fails the acts it carried.
 */
import { expect, test } from "vitest";
import { pageWards, servePageWards, type WardLocks, type WardWorkerHandle } from "../src/page-ward.js";

/** Web Locks in one process: a name's holders wait in order; `leave` ends a document, so its held names pass on. */
function lockHouse() {
  const tails = new Map<string, Promise<unknown>>(), leaves = new Map<string, () => void>();
  const locks: WardLocks = {
    request(name, held) {
      const run = (tails.get(name) ?? Promise.resolve()).then(() => Promise.race([Promise.resolve(held()), new Promise((gone) => leaves.set(name, () => gone(undefined)))]));
      tails.set(name, run);
      return run;
    },
  };
  return { locks, leave: (name: string) => leaves.get(name)?.() };
}
/** One tab at the keeper's door, its workers answering `echo` unless told to stay silent or to fail. */
function tab(house: ReturnType<typeof lockHouse>, keeper: ReturnType<typeof pageWards>, name: string, how: "answers" | "silent" | "fails" = "answers") {
  const door = new MessageChannel(), ended: string[] = [];
  let started = 0;
  servePageWards(door.port1, { locks: house.locks, name, spawn: () => {
    started += 1;
    const worker: WardWorkerHandle = {
      postMessage: (_first, [port]) => {
        const end = port as MessagePort;
        if (how === "answers") { end.onmessage = (e) => { end.postMessage(`${name} signed ${String(e.data)}`); }; }
        if (how === "fails") queueMicrotask(() => worker.onerror?.({} as ErrorEvent));
      },
      terminate: () => { ended.push(name); },
      onerror: null,
    };
    return worker;
  } });
  keeper.attach(door.port2);
  door.port1.start(); door.port2.start();
  return { ended, started: () => started, close: () => { door.port1.close(); door.port2.close(); } };
}
/** One act as `browserWardActOnce` runs it. */
async function act(keeper: ReturnType<typeof pageWards>, words: string): Promise<string> {
  const worker = keeper.spawn(), channel = new MessageChannel();
  try {
    return await new Promise<string>((resolve) => {
      worker.onerror = () => resolve("failed");
      channel.port1.onmessage = (m) => resolve(m.data as string);
      worker.postMessage(null, [channel.port2]);
      channel.port1.postMessage(words);
    });
  } finally { channel.port1.close(); worker.terminate(); }
}
const turns = async (n = 6): Promise<void> => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

test("the newest page starts the act's worker, the answer crosses the act's own port, and the worker ends with its act", async () => {
  const house = lockHouse(), keeper = pageWards(house.locks);
  const first = tab(house, keeper, "first"), second = tab(house, keeper, "second");
  expect(await act(keeper, "the bytes")).toBe("second signed the bytes");
  await turns();
  expect([first.started(), second.started(), second.ended]).toEqual([0, 1, ["second"]]);
  first.close(); second.close();
});

test("RED: a page that leaves mid-act fails that act, and the next act runs through a page still here", async () => {
  const house = lockHouse(), keeper = pageWards(house.locks);
  const stays = tab(house, keeper, "stays"), leaves = tab(house, keeper, "leaves", "silent");
  await turns();
  const open = act(keeper, "one");
  await turns();
  expect(leaves.started()).toBe(1);
  house.leave("leaves");
  expect(await open).toBe("failed");
  expect(await act(keeper, "two")).toBe("stays signed two");
  stays.close(); leaves.close();
});

test("a worker that fails to load fails its act, and a keeper with no page at its door fails at once", async () => {
  const house = lockHouse(), keeper = pageWards(house.locks);
  expect(await act(keeper, "nobody")).toBe("failed");
  const broken = tab(house, keeper, "broken", "fails");
  expect(await act(keeper, "one")).toBe("failed");
  broken.close();
});
