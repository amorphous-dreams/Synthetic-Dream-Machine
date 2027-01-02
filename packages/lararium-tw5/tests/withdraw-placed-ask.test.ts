/**
 * withdraw-placed-ask — THE ISLAND HALF OF A WITHDRAWN ASK (lar:///engine.filter.watches, comms-ux-enacts landing 16): the vessel's
 * seat hands the island the id of an ask whose caller left (`daemon:withdraw-verb`); the dispatcher aborts the handler's
 * signal, so a held handler (a watch) stops. The seat half reads in `packages/lararium-node/tests/uds-withdraw-ask.test.ts`.
 *
 * The dispatcher takes no wiki: an ask rests in its own memory from intake to conclusion.
 */
import { memoryAnswerStore } from "./answer-store-fixture.js";
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { isVesselToIslandMsg, mkDaemonWithdrawVerb } from "@lararium/mesh/island-protocol";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { VerbDispatcher, VerbTable } from "../src/verb-dispatcher.js";
import { standEarly } from "../src/daemon-behavior.js";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";

function makeDaemon(): CompositeStore {
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  return composite;
}

async function settle(turns = 20): Promise<void> {
  for (let i = 0; i < turns; i++) await new Promise((r) => setTimeout(r, 0));
}

describe("the island withdraws a placed ask whose caller left", () => {
  test("RED: the withdraw message reads whole at the island door; CONTROL: a message carrying more than the id vanishes", () => {
    expect(mkDaemonWithdrawVerb("r1")).toEqual({ type: "daemon:withdraw-verb", requestId: "r1" });
    expect(isVesselToIslandMsg(mkDaemonWithdrawVerb("r1"))).toBe(true);
    expect(isVesselToIslandMsg({ type: "daemon:withdraw-verb", requestId: "" })).toBe(false);
    expect(isVesselToIslandMsg({ type: "daemon:withdraw-verb", requestId: "r1", verb: "x" })).toBe(false);
  });

  test("RED: withdrawing a held ask aborts its handler's signal; CONTROL: an ask that stands nowhere moves nothing", async () => {
    const registry = new VerbTable();
    let aborted = false;
    let runs = 0;
    const concluded: string[] = [];
    registry.register("hold", (_args, ctx) => new Promise((resolve) => {
      runs += 1;
      ctx.signal?.addEventListener("abort", () => { aborted = true; resolve({ withdrawn: true }); }, { once: true });
    }));
    const dispatcher = new VerbDispatcher({ daemon: makeDaemon(), answers: memoryAnswerStore(), registry, localOf: () => true, onConcluded: (id) => concluded.push(id) });
    dispatcher.start();
    try {
      dispatcher.placeVerb({ verb: "hold", args: {}, requestedBy: "me", requestId: "held-1" });
      dispatcher.placeVerb({ verb: "hold", args: {}, requestedBy: "me", requestId: "held-1" });
      await settle();
      expect(runs, "a re-send under a running id runs nothing").toBe(1);
      expect(dispatcher.withdraw("never-placed")).toBe(false);
      expect(aborted).toBe(false);
      expect(concluded).toEqual([]);
      expect(dispatcher.withdraw("held-1")).toBe(true);
      await settle();
      expect(aborted).toBe(true);
      expect(concluded).toEqual(["held-1"]);
      expect(dispatcher.withdraw("held-1"), "a concluded ask stands nowhere").toBe(false);
    } finally { dispatcher.stop(); }
  });

  test("RED: asks start in the order they arrive; CONTROL: a stopped dispatcher takes none", async () => {
    const registry = new VerbTable();
    const ran: unknown[] = [];
    registry.register("note", async (args) => { ran.push((args as { n: number }).n); return {}; });
    const dispatcher = new VerbDispatcher({ daemon: makeDaemon(), answers: memoryAnswerStore(), registry, localOf: () => true });
    dispatcher.start();
    for (const n of [1, 2, 3]) dispatcher.placeVerb({ verb: "note", args: { n }, requestedBy: "me", requestId: `n-${n}` });
    await settle();
    expect(ran).toEqual([1, 2, 3]);
    dispatcher.stop();
    dispatcher.placeVerb({ verb: "note", args: { n: 4 }, requestedBy: "me", requestId: "n-4" });
    await settle();
    expect(ran).toEqual([1, 2, 3]);
  });
});

describe("an ask withdrawn before the dispatcher stands", () => {
  test("an ask whose dispatch falls still gets its end told", async () => {
    const answers = memoryAnswerStore(), getLive = answers.getLive.bind(answers);
    let falls = true;
    answers.getLive = async (title: string) => { if (falls) { falls = false; throw new Error("the look-up fell"); } return getLive(title); };
    const dispatcher = new VerbDispatcher({ daemon: makeDaemon(), answers, registry: new VerbTable(), localOf: () => true });
    dispatcher.start();
    dispatcher.placeVerb({ verb: "hold", args: {}, requestedBy: "me", requestId: "fell" });
    await settle();
    dispatcher.stop();
    expect((await getLive(OUTCOME_URI_PREFIX + "fell"))?.tiddler["error-message"]).toContain("the look-up fell");
  });
  test("a caller that left in the instant its ask got placed, or before the dispatcher stood, still gets its end told, and nothing runs", async () => {
    const registry = new VerbTable(), ran: string[] = [], answers = memoryAnswerStore();
    registry.register("hold", async (_args, ctx) => { ran.push(ctx.invocation.requestId); return {}; });
    const dispatcher = new VerbDispatcher({ daemon: makeDaemon(), answers, registry, localOf: () => true });
    dispatcher.start();
    const place = (requestId: string): void => { dispatcher.placeVerb({ verb: "hold", args: {}, requestedBy: "me", requestId }); };
    place("at-once");
    dispatcher.withdraw("at-once");
    standEarly([{ requestId: "early" }, { requestId: "stays" }, { requestId: "early" }], new Set(["early"]), (msg) => place(msg.requestId), dispatcher);
    await settle();
    dispatcher.stop();
    const said = async (id: string): Promise<unknown> => (await answers.getLive(OUTCOME_URI_PREFIX + id))?.tiddler["refusal"];
    expect([await said("at-once"), await said("early")]).toEqual(["watch-withdrawn", "watch-withdrawn"]);
    expect(ran, "CONTROL: an ask nobody withdrew runs").toEqual(["stays"]);
  });
});
