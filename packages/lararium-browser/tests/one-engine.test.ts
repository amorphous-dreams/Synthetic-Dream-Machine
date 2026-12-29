/** One engine per face's daemon wiki: the count the vessel names at every step (`one-engine`). */
import { expect, test } from "vitest";
import { oneEngine } from "../src/one-engine.js";

const later = <T = void>() => { let settle!: (value: T) => void; const done = new Promise<T>((resolve) => { settle = resolve; }); return { done, settle }; };
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function vessel() {
  const pages: string[] = [], log: string[] = [];
  let worker = false, lent = false, most = 0;
  const one = oneEngine({ page: (_wiki, asked) => (asked !== undefined && pages.includes(asked) ? asked : pages.at(-1)), pages: () => pages, worker: () => worker, lent: () => lent,
    cool: async () => { log.push("cool"); await turn(); worker = false; } });
  const count = (): number => { const now = one.engines("daemon").length; most = Math.max(most, now); return now; };
  return {
    one, pages, log, count, most: () => most, cools: () => { worker = false; }, lend: (on: boolean) => { lent = on; },
    errand: (name: string, until: Promise<unknown> = Promise.resolve(), asked?: string) => one.errand("daemon", asked, {
      page: async (session) => { log.push(`${name}@${session}`); count(); return session; },
      worker: async () => { worker = true; log.push(`${name}@worker`); count(); await until; count(); return "worker"; },
    }),
    arrive: (session: string, opens: Promise<unknown> = Promise.resolve()) => one.arrive("daemon", async () => { count(); await opens; pages.push(session); count(); }),
  };
}

test("RED a page standing names one engine; the last page gone names none; an errand wakes one, and it cools", async () => {
  const v = vessel();
  expect(v.count()).toBe(0);
  await v.arrive("p1");
  expect(await v.errand("read")).toBe("p1");
  expect(v.count()).toBe(1);
  v.pages.splice(0);
  expect(v.count(), "the last page left").toBe(0);
  expect(await v.errand("votum")).toBe("worker");
  expect(v.count()).toBe(1);
  v.cools();
  expect(v.count()).toBe(0);
});

test("RED a page that arrives during an errand waits it out, sends the worker's engine off, and ends as the only engine; an errand meanwhile runs there", async () => {
  const v = vessel(), running = later(), opens = later();
  const errand = v.errand("long", running.done);
  await turn();
  const page = v.arrive("p1", opens.done);
  await turn();
  expect(v.log, "the errand still runs, so its engine stays").toEqual(["long@worker"]);
  expect(await v.errand("nested"), "an errand the running one asks for joins its engine").toBe("worker");
  running.settle(); await errand; await turn(); await turn();
  const waits = v.errand("late");
  await turn();
  expect(v.log, "the page opens: the late errand waits for it").toEqual(["long@worker", "nested@worker", "cool"]);
  opens.settle(); await page;
  expect(await waits).toBe("p1");
  expect([v.count(), v.most()]).toEqual([1, 1]);
});

test("a page that never stands leaves the wiki to a worker, and the asking page answers its own errand", async () => {
  const v = vessel();
  await expect(v.arrive("p0", Promise.reject(new Error("shut")))).rejects.toThrow("shut");
  expect(await v.errand("read")).toBe("worker");
  await v.arrive("p1"); await v.arrive("p2");
  expect(await v.errand("read", undefined, "p1")).toBe("p1");
  expect(v.one.engines("daemon")).toEqual(["p1", "p2"]);
});

test("RED two views people hold open count two engines, a page's own and the worker its port reads; errands run in the page alone", async () => {
  const v = vessel();
  await v.errand("port opens"); v.lend(true);
  await v.arrive("p1");
  expect([v.one.engines("daemon"), v.log]).toEqual([["p1", "worker"], ["port opens@worker"]]);
  expect(await v.errand("read")).toBe("p1");
  v.lend(false); await v.arrive("p2");
  expect(v.one.engines("daemon")).toEqual(["p1", "p2"]);
});
