/**
 * `lares shore` reaches EVERY island that mounts a disk shore.
 *
 * The vessel names them (`shore-islands`). Each wiki's island answers the shore verb through `wiki-act`, by name; the daemon island mounts a projector
 * of its own (the daemon wiki's working layer, crossroads) and answers the verb itself. A pending removal
 * the daemon island holds took no answer while the door sent one line. `askShore` sends the
 * act to each and answers as one shore: the list names each entry's island, the counts add, the settle word
 * stands where each gave it, and an answer goes to the island that holds its state.
 *
 * Controls: an island that mounts no projection lists nothing and refuses nothing; an act a wiki's
 * island answers never reaches the daemon island.
 */
import { describe, test, expect } from "vitest";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { askShore, readShoreList, askSettle, SETTLE_PAGE } from "../src/shore-core.js";
import type { SubmitResult } from "../src/verb-result.js";

type Island = (args: Record<string, unknown>) => Record<string, unknown>;

const page = (entries: { pending?: Array<Record<string, unknown>> }): Record<string, unknown> => ({
  ok: true, op: "list", pending: entries.pending ?? [], pendingCount: (entries.pending ?? []).length, mark: "m", next: null,
});
const NO_SHORE: Record<string, unknown> = { ok: false, refusal: "no-disk-shore", why: "this island mounts no disk projection" };

/** A vessel: its islands as functions of the shore args, `works` first and any other wiki after; each line the door sends gets logged. */
function vessel(works: Island, daemon: Island | "unregistered", others: Record<string, Island> = {}, roster?: unknown) {
  const wikis: Record<string, Island> = { works, ...others };
  const sent: Array<{ island: string; op: unknown }> = [];
  const run = async (name: string, args: Record<string, unknown>): Promise<SubmitResult> => {
    if (name === "shore-islands") return { status: "done", requestId: "roster", results: { [VERB_RESULT_KEY]: { ok: true, output: { islands: roster ?? [...Object.keys(wikis).map((w) => `wiki:${w}`), "daemon"] } } } } as SubmitResult;
    const island = name === "wiki-act" ? `wiki:${String(args["wiki"])}` : "daemon";
    const shoreArgs = name === "wiki-act" ? (args["args"] as Record<string, unknown>) : args;
    sent.push({ island, op: shoreArgs["op"] });
    if (name === "wiki-act") expect(args["verb"]).toBe("shore"); else expect(name).toBe("shore");
    if (island === "daemon" && daemon === "unregistered") return { status: "error", requestId: "req", errorMessage: "no handler for verb shore" } as SubmitResult;
    const output = (name === "wiki-act" ? wikis[String(args["wiki"])]! : daemon as Island)(shoreArgs);
    return { status: "done", requestId: `req-${island}`, results: { [VERB_RESULT_KEY]: { ok: true, output } } } as SubmitResult;
  };
  return { run, sent };
}

/** Carriers as a settle ask names them. */
const carriersOf = (uris: string[]) => uris.map((uri) => ({ uri, records: "h" }));
/** An island that mirrors the bag and reads each carrier of the page it gets as `kindOf` says, entries and counts. */
function settleIsland(kindOf: (uri: string) => "settled" | "elsewhere" | "superseded", onPage?: (n: number) => void): Island {
  return (a) => {
    const page = (a["carriers"] as Array<{ uri: string }>).map((c) => c.uri);
    onPage?.(page.length);
    const of = (k: string) => page.filter((u) => kindOf(u) === k);
    return { ok: true, op: "settle", mirrored: true, settled: of("settled"), settledCount: of("settled").length, elsewhere: of("elsewhere"), elsewhereCount: of("elsewhere").length, superseded: of("superseded"), supersededCount: of("superseded").length };
  };
}

const wikiTiddler = { bagId: "lar:///ha.ka.ba/bags/lararium", uri: "lar:///a/w", path: "/m/w.mem" };
const daemonEntry = { bagId: "lar:///ha.ka.ba/wikis/daemon/personal", uri: "lar:///a/d", path: "/m/d.mem" };

describe("the list reads both islands as one shore", () => {
  test("a pending removal the daemon island holds lists beside a wiki's, each naming its island", async () => {
    const v = vessel(() => page({ pending: [wikiTiddler] }), () => page({ pending: [daemonEntry] }));
    const listed = await readShoreList((a) => askShore(a, "did:test", v.run), {});
    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    expect(listed.pending).toEqual([{ ...wikiTiddler, island: "wiki:works" }, { ...daemonEntry, island: "daemon" }]);
    expect(v.sent).toEqual([{ island: "wiki:works", op: "list" }, { island: "daemon", op: "list" }]);
  });

  test("RED: a removal owed in a second open wiki lists, and a roster read in part refuses", async () => {
    const third = { bagId: "lar:///ha.ka.ba/wikis/garden/working", uri: "lar:///a/g", path: "/m/g.mem" };
    const v = vessel(() => page({}), () => page({}), { garden: () => page({ pending: [third] }) });
    const listed = await readShoreList((a) => askShore(a, "did:test", v.run), {});
    expect(listed.ok ? listed.pending : []).toEqual([{ ...third, island: "wiki:garden" }]);
    for (const roster of [[], ["wiki:works"], ["daemon", 4], "daemon"]) {
      await expect(askShore({ op: "list" }, "did:test", vessel(() => page({}), () => page({}), {}, roster).run)).rejects.toThrow("shore-roster-unread");
    }
  });

  test("CONTROL: an island that mounts no projection lists nothing; the other's entries stand", async () => {
    const v = vessel(() => NO_SHORE, () => page({ pending: [daemonEntry] }));
    const listed = await readShoreList((a) => askShore(a, "did:test", v.run), {});
    expect(listed.ok ? listed.pending : []).toEqual([{ ...daemonEntry, island: "daemon" }]);
  });

  test("a daemon island that does not answer refuses the list by name: a list over an unread island states nothing", async () => {
    const v = vessel(() => page({ pending: [wikiTiddler] }), "unregistered");
    const listed = await readShoreList((a) => askShore(a, "did:test", v.run), {});
    expect(listed).toMatchObject({ ok: false, refusal: "verb-error" });
    expect(listed.ok ? "" : listed.why).toContain("daemon island");
  });
});

describe("sense and settle reach both islands", () => {
  test("sense: each island looks, and the counts add", async () => {
    const v = vessel(() => ({ ok: true, op: "sense", pendingCount: 2 }), () => ({ ok: true, op: "sense", pendingCount: 3 }));
    expect((await askShore({ op: "sense", uris: ["u"] }, "did:test", v.run)).output).toEqual({ ok: true, op: "sense", pendingCount: 5 });
  });

  test("settle: the island that mirrors the bag gives the word; the other answers it mirrors nothing", async () => {
    const v = vessel(() => ({ ok: true, op: "settle", mirrored: false, settledCount: 0, elsewhereCount: 0, supersededCount: 0 }), settleIsland((u) => (u === "c" ? "superseded" : "settled")));
    expect((await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a", "b", "c"]) }, "did:test", v.run)).output).toMatchObject({ ok: true, shore: true, mirrored: true, settledCount: 2, supersededCount: 1 });
  });

  test("F3.1 settle: two islands that mirror one bag count each carrier ONCE", async () => {
    const both = settleIsland(() => "settled");
    const v = vessel(both, both);
    expect((await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a", "b"]) }, "did:test", v.run)).output).toMatchObject({ settledCount: 2, elsewhereCount: 0 });
    // A carrier one island projects and the other reads under a higher bag stands settled, once.
    const split = vessel(settleIsland(() => "settled"), settleIsland(() => "elsewhere"));
    expect((await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", split.run)).output).toMatchObject({ settledCount: 1, elsewhereCount: 0 });
  });

  test("settle: an island that mounts no layer for the bag refuses only where no other island read the carrier", async () => {
    const herm: Island = () => ({ ok: false, op: "settle", refusal: "bag-unmounted", why: "mounts no layer" });
    const settle = (v: ReturnType<typeof vessel>) => askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", v.run);
    expect((await settle(vessel(herm, settleIsland(() => "settled")))).output).toMatchObject({ ok: true, mirrored: true, settledCount: 1 });
    expect(await settle(vessel(herm, () => NO_SHORE))).toMatchObject({ ok: false, refusal: "bag-unmounted" });
    expect(await settle(vessel(herm, () => ({ ok: false, refusal: "projection-failed", why: "threw" })))).toMatchObject({ ok: false, refusal: "projection-failed" });
  });

  test("settle: where no open wiki reads the bag, the bag's own wiki gets asked last, and only then", async () => {
    const herm: Island = () => ({ ok: false, op: "settle", refusal: "bag-unmounted", why: "mounts no layer" });
    const reads = settleIsland(() => "settled"), roster = ["wiki:works", "daemon"];
    const settle = (v: ReturnType<typeof vessel>) => askShore({ op: "settle", bag: "lar:///ha.ka.ba/bags/lararium", carriers: carriersOf(["a"]) }, "did:test", v.run);
    const asleep = vessel(herm, () => NO_SHORE, { lararium: reads }, roster);
    expect((await settle(asleep)).output).toMatchObject({ ok: true, mirrored: true, settledCount: 1 });
    expect(asleep.sent.at(-1)).toEqual({ island: "wiki:lararium", op: "settle" });
    const read = vessel(herm, reads, { lararium: reads }, roster);
    await settle(read);
    expect(read.sent.map((s) => s.island)).not.toContain("wiki:lararium");
    expect(await settle(vessel(herm, () => NO_SHORE, { lararium: herm }, roster))).toMatchObject({ ok: false, refusal: "bag-unmounted" });
  });

  test("settle: carriers past a page ride in pages under the entry cap, and every carrier counts", async () => {
    const uris = Array.from({ length: 2 * SETTLE_PAGE + 6 }, (_, i) => `lar:///a/c${i}`);
    const seen: number[] = [];
    const island = settleIsland(() => "settled", (n) => seen.push(n));
    const v = vessel(island, () => NO_SHORE);
    expect((await askShore({ op: "settle", bag: "b", carriers: carriersOf(uris) }, "did:test", v.run)).output).toMatchObject({ settledCount: uris.length });
    expect(seen).toEqual([SETTLE_PAGE, SETTLE_PAGE, 6]);
  });

  test("F3.2 settle: no island mounts a disk shore, and the reading says so instead of a settle over nothing", async () => {
    const v = vessel(() => NO_SHORE, () => NO_SHORE);
    const out = (await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", v.run)).output;
    expect(out).toMatchObject({ ok: true, shore: false, mirrored: false, settledCount: 0 });
    const read = await askSettle((a) => askShore(a, "did:test", v.run), "b", [{ uri: "a", records: "h" }]);
    expect(read).toMatchObject({ settled: true, shore: false, mirrored: false });
  });

  test("CONTROL: an island whose settle answer carries no whole entries refuses by name, never counts", async () => {
    const v = vessel(() => ({ ok: true, op: "settle", mirrored: true, settledCount: 2, elsewhereCount: 0, supersededCount: 0, settled: ["a"], elsewhere: [], superseded: [] }), () => NO_SHORE);
    expect(await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a", "b"]) }, "did:test", v.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
  });

  test("an island whose entries miss a carrier, name one twice, or name one never asked refuses by name", async () => {
    const short = vessel(() => ({ ok: true, op: "settle", mirrored: true, settled: [], settledCount: 0, elsewhere: [], elsewhereCount: 0, superseded: [], supersededCount: 0 }), () => NO_SHORE);
    expect(await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", short.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    const twice = vessel(() => ({ ok: true, op: "settle", mirrored: true, settled: ["a"], settledCount: 1, elsewhere: ["a"], elsewhereCount: 1, superseded: [], supersededCount: 0 }), () => NO_SHORE);
    expect(await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", twice.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    const stranger = vessel(() => ({ ok: true, op: "settle", mirrored: true, settled: ["z"], settledCount: 1, elsewhere: [], elsewhereCount: 0, superseded: [], supersededCount: 0 }), () => NO_SHORE);
    expect(await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", stranger.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
  });

  test("the weld: a settle page never exceeds the outcome's entry cap, and a full page's entries ride whole", async () => {
    const { boundOutcomeOutput, AUDIT_ARRAY_CAP } = await import(new URL("../../lararium-tw5/dist/verb-vm.js", import.meta.url).href) as {
      boundOutcomeOutput: (o: Record<string, unknown>) => Record<string, unknown>; AUDIT_ARRAY_CAP: number;
    };
    expect(SETTLE_PAGE).toBeGreaterThan(0);
    expect(SETTLE_PAGE).toBeLessThanOrEqual(AUDIT_ARRAY_CAP);
    const entries = Array.from({ length: SETTLE_PAGE }, (_, i) => `lar:///a/c${i}`);
    expect(Array.isArray(boundOutcomeOutput({ settled: entries })["settled"])).toBe(true);
    // CONTROL: one entry past the cap rides as a summary.
    expect(Array.isArray(boundOutcomeOutput({ settled: [...entries, ...Array.from({ length: AUDIT_ARRAY_CAP + 1 - SETTLE_PAGE }, (_, i) => `x${i}`)] })["settled"])).toBe(false);
  });

  test("settle: an island that stopped before its carriers settled refuses the word by name", async () => {
    const v = vessel(settleIsland(() => "settled"), () => ({ ok: false, refusal: "projector-stopped", why: "stopped" }));
    expect(await askShore({ op: "settle", bag: "b", carriers: carriersOf(["a"]) }, "did:test", v.run)).toMatchObject({ ok: false, refusal: "projector-stopped" });
  });
});

describe("an answer goes to the island whose list holds its state", () => {
  /** An island that lists `entries` and answers any act with `act`. */
  const island = (entries: Parameters<typeof page>[0], act: Island = () => { throw new Error("this island never takes the act"); }): Island =>
    (a) => (a["op"] === "list" ? page(entries) : act(a));
  const acts = (sent: Array<{ island: string; op: unknown }>) => sent.filter((s) => s.op !== "list");

  test("restore of a carrier the daemon island holds pending reaches it", async () => {
    const v = vessel(island({}), island({ pending: [daemonEntry] }, () => ({ ok: true, op: "restore", bag: daemonEntry.bagId, done: [daemonEntry.uri], doneCount: 1, left: [], leftCount: 0 })));
    expect(await askShore({ op: "restore", uris: [daemonEntry.uri] }, "did:test", v.run)).toMatchObject({ ok: true, output: { done: [daemonEntry.uri] } });
    expect(acts(v.sent)).toEqual([{ island: "daemon", op: "restore" }]);
  });

  test("a set of carriers split across the islands refuses by name, and neither island acts", async () => {
    const v = vessel(island({ pending: [wikiTiddler] }), island({ pending: [daemonEntry] }));
    expect(await askShore({ op: "remove", uris: [wikiTiddler.uri, daemonEntry.uri], count: 2 }, "did:test", v.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    expect(acts(v.sent)).toEqual([]);
  });

  test("an answer over all, with no bag or with a bag both islands hold pending, refuses by name", async () => {
    const v = vessel(island({ pending: [wikiTiddler] }), island({ pending: [daemonEntry] }));
    expect(await askShore({ op: "remove", all: true, count: 1 }, "did:test", v.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    const same = { ...daemonEntry, bagId: wikiTiddler.bagId };
    const w = vessel(island({ pending: [wikiTiddler] }), island({ pending: [same] }));
    expect(await askShore({ op: "restore", all: true, count: 1, bag: wikiTiddler.bagId }, "did:test", w.run)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    expect([...acts(v.sent), ...acts(w.sent)]).toEqual([]);
  });

  test("no island holds the state: the first one named answers, and its refusal names it", async () => {
    const v = vessel(island({}, () => ({ ok: false, refusal: "not-pending", why: "none here" })), island({}));
    const a = await askShore({ op: "restore", uris: ["u"] }, "did:test", v.run);
    expect(a).toMatchObject({ ok: false, refusal: "not-pending" });
    expect(a.why).toContain("works wiki's island");
  });

  test("CONTROL: an act a wiki's island holds goes there alone; the daemon island only lists; an island's own refusal keeps its name", async () => {
    const v = vessel(island({ pending: [wikiTiddler] }, () => ({ ok: true, op: "restore", bag: wikiTiddler.bagId, done: [wikiTiddler.uri], left: [] })), island({}));
    expect(await askShore({ op: "restore", uris: [wikiTiddler.uri] }, "did:test", v.run)).toMatchObject({ ok: true });
    expect(acts(v.sent)).toEqual([{ island: "wiki:works", op: "restore" }]);
    const w = vessel(island({ pending: [wikiTiddler] }, () => ({ ok: false, refusal: "pending-count-moved", why: "3 stand", count: 3 })), island({}));
    expect(await askShore({ op: "restore", all: true, count: 2, bag: wikiTiddler.bagId }, "did:test", w.run)).toMatchObject({ ok: false, refusal: "pending-count-moved" });
  });
});
