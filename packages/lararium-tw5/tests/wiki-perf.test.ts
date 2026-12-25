/** A wiki reads its own thread only where TiddlyWiki's own switch asks, and the reading rests in the wiki. */
import { afterEach, expect, test } from "vitest";
import { makeThreadShare, threadShare } from "@lararium/mesh/thread-share";
import { bootTestWiki } from "./test-wiki.js";

const WIKI_PERF = "$:/state/lares/perf";
const forget = (): void => { delete (globalThis as unknown as Record<symbol, unknown>)[Symbol.for("lararium.thread-share")]; };
afterEach(forget);
type Fn = () => unknown;
interface PerfTw {
  larariumThread: (hear: Parameters<typeof makeThreadShare>[0]["hear"]) => ReturnType<typeof makeThreadShare>;
  perf: { measure(name: string, fn: Fn): Fn };
  readonly Performance: new (enabled: boolean) => PerfTw["perf"];
}
const boot = async (text: string) => (await bootTestWiki({ seed: [
  { title: "$:/config/Performance/Instrumentation", text }, { title: "Tagged", tags: "warm" }, { title: "Bare" },
] })).$tw as unknown as Awaited<ReturnType<typeof bootTestWiki>>["$tw"] & PerfTw;

test("switched on, an island boots, its filters keep the tag index, and the thread's reading lands in the wiki", async () => {
  const $tw = await boot("yes");
  const each = $tw.wiki.each;
  let walked = 0;
  $tw.wiki.each = Object.assign((...args: unknown[]) => { walked++; return each.apply($tw.wiki, args as never); }, each);
  expect($tw.wiki.filterTiddlers("[tag[warm]]")).toEqual(["Tagged"]);
  expect(walked, "a tag filter asks the index and walks no page").toBe(0);
  expect(threadShare(), "the boot seats the ledger where the Repo's own hooks find it").not.toBeNull();
  // The same class over a ledger that speaks at every job.
  $tw.larariumThread = (hear) => makeThreadShare({ hear, strideMs: 0 });
  $tw.perf = new $tw.Performance(true);
  $tw.wiki.filterTiddlers("[tag[warm]count[]]");
  await Promise.resolve();
  // Which job ran longest falls to the clock: the filter, or the moment the ledger names "before" it.
  expect($tw.wiki.getTiddler(WIKI_PERF)?.fields).toMatchObject({ longest: expect.stringContaining("filter: [tag[warm]count[]]"), text: expect.stringContaining("|1 |``filter: [tag[warm]count[]]`` |") });
});

test("switched off, no ledger stands and the engine's own compiled filter runs bare", async () => {
  const $tw = await boot("no");
  expect(threadShare()).toBeNull();
  const fn = () => "ran";
  expect($tw.perf.measure("x", fn)).toBe(fn);
  expect($tw.wiki.filterTiddlers("[tag[warm]]")).toEqual(["Tagged"]);
});

test("a switch that arrives after the boot acts at once, and one that leaves lets the filters run bare", async () => {
  const $tw = await boot("no");
  $tw.wiki.filterTiddlers("[tag[warm]]");
  const turn = async (text: string): Promise<void> => {
    $tw.wiki.addTiddler({ title: "$:/config/Performance/Instrumentation", text });
    await new Promise((resolve) => { setTimeout(resolve, 20); });
  };
  // One reading and no more: each one moves the wiki, and at no stride at all every move would bring the next.
  let spoken = 0;
  $tw.larariumThread = (hear) => makeThreadShare({ hear: (reading) => { if (spoken++ === 0) hear(reading); }, strideMs: 0 });
  await turn("yes");
  $tw.wiki.filterTiddlers("[tag[warm]]");
  await Promise.resolve();
  expect($tw.wiki.getTiddler(WIKI_PERF)?.fields["text"]).toContain("filter: ");
  await turn("no");
  const fn = () => "ran";
  expect($tw.perf.measure("x", fn)).toBe(fn);
});
