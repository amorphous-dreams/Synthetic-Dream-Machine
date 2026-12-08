/**
 * verb-intake-gates — the door's intake: acts accumulate and start in arrival order, twin reads share a run, and a
 * withdrawn ask waiting behind its effect key never reaches its handler.
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { answerRingOf } from "@lararium/mesh/answer-home";
import { VerbDispatcher, VerbTable } from "../src/verb-dispatcher.js";
import { memoryAnswerStore } from "./answer-store-fixture.js";

async function settle(turns = 20): Promise<void> {
  for (let i = 0; i < turns; i++) await new Promise((r) => setTimeout(r, 0));
}

function gate(): { wait: Promise<void>; open: () => void } {
  let open!: () => void;
  const wait = new Promise<void>((r) => { open = r; });
  return { wait, open };
}

function stand(registry: VerbTable, answers: CompositeStore = memoryAnswerStore()) {
  const dispatcher = new VerbDispatcher({ daemon: new CompositeStore(), answers, registry });
  dispatcher.start();
  const place = (verb: string, requestId: string, args: Record<string, unknown> = {}, more: { effectKey?: string; requestedBy?: string } = {}) =>
    dispatcher.placeVerb({ verb, args, requestedBy: "did:key:test", requestId, ...more });
  return { dispatcher, answers, place };
}

describe("the order law", () => {
  test("asks start in arrival order even where an earlier look-up answers later", async () => {
    const answers = memoryAnswerStore();
    const getLive = answers.getLive.bind(answers);
    const slow = gate();
    answers.getLive = async (title: string) => { if (title === OUTCOME_URI_PREFIX + "first") await slow.wait; return getLive(title); };
    const started: string[] = [];
    const registry = new VerbTable();
    registry.register("act", async (_a, ctx) => { started.push(ctx.invocation.requestId); return {}; });
    const { place } = stand(registry, answers);
    place("act", "first");
    place("act", "second");
    await settle();
    expect(started).toEqual([]);
    slow.open();
    await settle();
    expect(started).toEqual(["first", "second"]);
  });

  test("a running act holds no later one", async () => {
    const hold = gate();
    const started: string[] = [];
    const registry = new VerbTable();
    registry.register("act", async (_a, ctx) => { started.push(ctx.invocation.requestId); if (ctx.invocation.requestId === "a") await hold.wait; return {}; });
    const { place } = stand(registry);
    place("act", "a");
    place("act", "b");
    await settle();
    expect(started).toEqual(["a", "b"]);
    hold.open();
  });
});

describe("reads coalesce, acts accumulate", () => {
  function reading() {
    const holds: Array<() => void> = [];
    let runs = 0;
    const registry = new VerbTable();
    registry.register("tiddler-get", async () => { const n = ++runs; const g = gate(); holds.push(g.open); await g.wait; return { n }; });
    return { registry, holds, runs: () => runs };
  }
  const answerOf = (answers: CompositeStore, id: string): string => String(answerRingOf(answers).get(id)?.tiddler["results"] ?? "");

  test("a burst behind a running read shares ONE more run, and every ask takes its own answer from it", async () => {
    const { registry, holds, runs } = reading();
    const { place, answers, dispatcher } = stand(registry);
    place("tiddler-get", "r1", { title: "T" });
    await settle();
    for (const id of ["r2", "r3", "r4"]) place("tiddler-get", id, { title: "T" });
    await settle();
    expect(runs()).toBe(1);
    holds[0]!();
    await settle();
    expect(runs()).toBe(2);
    holds[1]!();
    await settle();
    expect(runs()).toBe(2);
    expect(answerOf(answers, "r1")).toContain('"n":1');
    for (const id of ["r2", "r3", "r4"]) {
      expect(answerOf(answers, id)).toContain('"n":2');
      expect(dispatcher.holds(id)).toBe(false);
    }
  });

  test("CONTROL: other args or another requester never share a run", async () => {
    const { registry, runs } = reading();
    const { place } = stand(registry);
    place("tiddler-get", "a", { title: "T" });
    place("tiddler-get", "b", { title: "U" });
    place("tiddler-get", "c", { title: "T" }, { requestedBy: "did:key:other" });
    await settle();
    expect(runs()).toBe(3);
  });

  test("CONTROL: twin acts each run", async () => {
    let runs = 0;
    const registry = new VerbTable();
    registry.register("tiddler-put", async () => ({ n: ++runs }));
    const { place } = stand(registry);
    for (const id of ["a", "b", "c"]) place("tiddler-put", id, { title: "T" });
    await settle();
    expect(runs).toBe(3);
  });
});

describe("a withdrawn ask at the queue", () => {
  test("waiting behind its effect key, it never reaches its handler and leaves no outcome", async () => {
    const hold = gate();
    const ran: string[] = [];
    const registry = new VerbTable();
    registry.register("act", async (_a, ctx) => { ran.push(ctx.invocation.requestId); await hold.wait; throw new Error("failed, so no effect indexes"); });
    const { place, dispatcher, answers } = stand(registry);
    place("act", "ahead", {}, { effectKey: "eff" });
    place("act", "left", {}, { effectKey: "eff" });
    await settle();
    expect(dispatcher.withdraw("left")).toBe(true);
    hold.open();
    await settle();
    expect(ran).toEqual(["ahead"]);
    expect(dispatcher.holds("left")).toBe(false);
    expect(await answers.getLive(OUTCOME_URI_PREFIX + "left")).toBeNull();
  });
});
