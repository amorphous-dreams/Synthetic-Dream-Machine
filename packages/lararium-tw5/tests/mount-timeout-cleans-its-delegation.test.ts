/**
 * mount-timeout-cleans-its-delegation — the daemon island's pending book holds one entry per ask until main answers.
 *
 * `mountAimedWiki` asks main to `wiki-switch` through `routeFn`, and the daemon island holds a resolver per ask in its
 * delegation book until main answers. Main answers every delegate (its verb's result or its error), and the mount it
 * runs ends on the island's own answer, its fault or the pool's named liveness bound, so the gate waits on that answer
 * and no clock gives up on it (operator, 2026-11-06: no timeout, no global now). The dispatcher hands `routeFn` an
 * AbortSignal that aborts once the ask settles, and the book drops an aborted entry. CONTROL: an answered ask leaves
 * the book empty by its own settle, and an ask still awaiting its answer holds one entry.
 */
import { describe, expect, test } from "vitest";
import { makeDelegationBook } from "../src/delegation-book.js";
import type { Verb } from "@lararium/mesh/verb-tiddler";


const verb = (requestId: string): Verb => ({ requestId, action: "wiki-switch", args: {}, requestedBy: "did:key:x", targets: [] } as unknown as Verb);

describe("the delegation book", () => {
  test("RED: an aborted ask leaves no entry and rejects by name", async () => {
    const book = makeDelegationBook(() => {});
    const gone = new AbortController();
    const asked = book.route(verb("a1"), gone.signal);
    expect(book.size()).toBe(1);   // CONTROL: an ask awaiting its answer holds one entry
    gone.abort();
    await expect(asked).rejects.toThrow(/abandoned/);
    expect(book.size()).toBe(0);
  });

  test("RED (Copilot's read): a post that throws leaves no entry", async () => {
    const book = makeDelegationBook(() => { throw new Error("port closed"); });
    await expect(book.route(verb("a3"), new AbortController().signal)).rejects.toThrow(/port closed/);
    expect(book.size()).toBe(0);
  });

  test("RED: a second ask under a standing id refuses by name, and the first still gets its answer", async () => {
    const book = makeDelegationBook(() => {});
    const first = book.route(verb("a4"));
    await expect(book.route(verb("a4"))).rejects.toMatchObject({ reason: "delegation-standing" });
    book.answer("a4", { result: { ok: true } });
    await expect(first).resolves.toEqual({ ok: true });
  });

  test("CONTROL: an answered ask settles and leaves the book empty", async () => {
    const book = makeDelegationBook(() => {});
    const asked = book.route(verb("a2"), new AbortController().signal);
    expect(book.answer("a2", { result: { ok: true } })).toBe(true);
    await expect(asked).resolves.toEqual({ ok: true });
    expect(book.size()).toBe(0);
  });
});

