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
  const place = (verb: string, requestId: string, args: Record<string, unknown> = {}, more: { effectKey?: string; requestedBy?: string; listenable?: string } = {}) =>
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

describe("noi's crossings of one title land in the order they fired", () => {
  const MSG = "lar:///ha.ka.ba/shrine/spirit/x/msg/fold/1";
  /** A put whose first run (head `h1`) waits past its start, as a cold capability check does, then lands whole. */
  function landing() {
    const cold = gate();
    const started: string[] = [];
    const stands = new Map<string, string>();
    const registry = new VerbTable();
    registry.register("tiddler-put", async (args, ctx) => {
      started.push(ctx.invocation.requestId);
      const { recipe, title, fields } = args as { recipe: string; title: string; fields: Record<string, string> };
      if (fields["caused-by"] === "h1") await cold.wait;
      if (fields["caused-by"] === "fails") throw new Error("cap-denied: the crossing refused");
      stands.set(`${recipe} ${title}`, fields["caused-by"]!);
      return {};
    });
    return { registry, cold, started, stands };
  }
  const cross = (head: string, title = MSG, recipe = "default") => ({ recipe, title, fields: { "caused-by": head } });
  const noi = { listenable: "papalohe-cross" };

  test("RED WITHOUT: a slow older head never lands over the newer one", async () => {
    const { registry, cold, stands } = landing();
    const { place } = stand(registry);
    place("tiddler-put", "older", cross("h1"), noi);
    place("tiddler-put", "newer", cross("h2"), noi);
    await settle();
    cold.open();
    await settle();
    expect(stands.get(`default ${MSG}`)).toBe("h2");
  });

  test("another title, another space and a put that rides no crossing wait on none of it", async () => {
    const { registry, cold, started } = landing();
    const { place } = stand(registry);
    place("tiddler-put", "older", cross("h1"), noi);
    place("tiddler-put", "newer", cross("h2"), noi);
    place("tiddler-put", "other-title", cross("h2", `${MSG}2`), noi);
    place("tiddler-put", "other-space", cross("h2", MSG, "forge"), noi);
    place("tiddler-put", "plain", cross("h2"));
    await settle();
    expect(started.sort()).toEqual(["older", "other-space", "other-title", "plain"]);
    cold.open();
    await settle();
    expect(started).toContain("newer");
  });

  test("a crossing that fails, or that its caller withdraws, frees the next", async () => {
    const { registry, cold, started, stands } = landing();
    const { place, dispatcher } = stand(registry);
    place("tiddler-put", "older", cross("h1"), noi);
    place("tiddler-put", "fails", cross("fails"), noi);
    place("tiddler-put", "gone", cross("h3"), noi);
    place("tiddler-put", "last", cross("h4"), noi);
    await settle();
    dispatcher.withdraw("gone");
    cold.open();
    await settle();
    expect(started).toEqual(["older", "fails", "last"]);
    expect(stands.get(`default ${MSG}`)).toBe("h4");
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
  test("waiting behind its effect key, it never reaches its handler, and its waiter hears it withdrew", async () => {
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
    expect((await answers.getLive(OUTCOME_URI_PREFIX + "left"))?.tiddler["refusal"]).toBe("watch-withdrawn");
  });
});
