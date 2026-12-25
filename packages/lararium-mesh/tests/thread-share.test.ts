/** thread-share: each job's share of a thread, read off a clock the test turns by hand. */
import { afterEach, expect, test } from "vitest";
import { hearRepoWork, makeThreadShare, seatThreadShare, threadShare, type ThreadReading } from "../src/thread-share.js";

let unseat = (): void => {};
afterEach(() => unseat());

function seated(strideMs: number, gapMs = 1e9) {
  let at = 0;
  const heard: ThreadReading[] = [];
  unseat = seatThreadShare(makeThreadShare({ hear: (r) => heard.push(r), strideMs, gapMs, clock: () => at, worked: () => at }));
  return { heard, work: (ms: number) => { at += ms; } };
}
const holding = <T>(name: string, run: () => T): T => threadShare()!.hold(name, run);
const says = (lines: ThreadReading["jobs"]): string[] => lines.map((l) => `${l.ms} in ${l.runs} by ${l.name}`);

test("a reading bills the outermost job whole, each name its own time, and unnamed work before the call that followed", () => {
  const { heard, work } = seated(10_000);
  work(3_000);
  expect(() => holding("ask", () => { work(2_000); holding("read", () => work(5_000)); throw new Error("kept"); })).toThrow("kept");
  expect(heard).toHaveLength(1);
  expect(says(heard[0]!.jobs)).toEqual(["7000 in 1 by ask", "3000 in 1 by before ask"]);
  expect(says(heard[0]!.parts)).toEqual(["5000 in 1 by read", "3000 in 1 by before ask", "2000 in 1 by ask"]);
  expect(heard[0]).toMatchObject({ workedMs: 10_000, longest: { name: "ask", ms: 7_000 } });
});

test("work no hook named takes the name of the call that came next, and of who called it", () => {
  const { heard, work } = seated(9_000, 2);
  function sweepsUnseen(): void { work(9_000); holding("read", () => work(10)); }
  sweepsUnseen();
  expect(heard[0]!.longest!.name).toMatch(/^before read < .*sweepsUnseen /);
});

test("what a Repo says it ran bills once: inside the job it ran in, or on its own", () => {
  const { heard, work } = seated(1_000);
  let say = (_e: unknown): void => {};
  hearRepoWork({ on: (_event, hear) => { say = hear as typeof say; } });
  holding("ask", () => { work(300); say({ type: "doc-saved", documentId: "D", durationMillis: 200 }); });
  work(700);
  say({ type: "receive-sync-message", documentId: "D", durationMillis: 600 });
  say({ type: "doc-denied", documentId: "D" });
  expect(says(heard[0]!.jobs)).toEqual(["600 in 1 by automerge takes a sync of D", "300 in 1 by ask", "100 in 1 by before automerge takes a sync of D"]);
  expect(says(heard[0]!.parts)).toEqual(["600 in 1 by automerge takes a sync of D", "200 in 1 by automerge saves D", "100 in 1 by ask", "100 in 1 by before automerge takes a sync of D"]);
});
