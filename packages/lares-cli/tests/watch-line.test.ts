/**
 * watch-line — `lares watch` LOOPS HELD CALLS (lar:///engine.filter.watches, comms-ux-enacts landing 16): each call carries the
 * last answer's `id` and `as-of`, the line prints one answer per change, and it ends when the watch ends, leaves, or is unasked.
 * A fake asker stands in for the vessel; nothing here polls on a timer.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { watchAsker, watchLine, type WatchAsk, type WatchDoor } from "../src/commands/watch-line.js";
import { OutcomeUnknown } from "../src/local-connector.js";
import { SessionRefused, type LocalSession } from "../src/session-connector.js";
import { isCallWord } from "../src/parse-args.js";
import type { ParsedArgs } from "../src/parse-args.js";
import type { SubmitResult } from "../src/verb-result.js";

const args: ParsedArgs = { command: "watch", positional: [], options: {}, flags: { json: true } };
const plan = (params: Record<string, string>) => ({ verb: "call", args: { verb: "watch", params, surface: "cli" } });
const answer = (output: Record<string, unknown>, requestId = "r"): SubmitResult =>
  ({ status: "done", requestId, results: { summary: { ok: true, output } } }) as unknown as SubmitResult;

/** An asker that answers in turn and records each call's params and the arguments it took. */
function scripted(answers: readonly SubmitResult[]): { ask: WatchAsk; calls: Array<{ params: Record<string, unknown>; arity: number }> } {
  const calls: Array<{ params: Record<string, unknown>; arity: number }> = [];
  let i = 0;
  return {
    calls,
    ask: async (...given: Parameters<WatchAsk>) => {
      const [callArgs] = given;
      calls.push({ params: { ...(callArgs["params"] as Record<string, unknown>) }, arity: given.length });
      const next = answers[i++];
      if (next === undefined) throw new Error("the line asked past the script");
      return next;
    },
  };
}

afterEach(() => { vi.restoreAllMocks(); });

describe("lares watch holds its calls in a loop", () => {
  test("renders arrivals and bands as single memetic lines in text form", async () => {
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { out.push(String(line)); });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const asker = scripted([
      answer({ band: "changed", id: "w1", asOf: "d1", total: 2, entries: [{ title: "lar:///message.one.arrives", address: "lar://forge/message.one.arrives", fields: { stream: "forge", about: "work/forge", note: "hello\nsecond line" } }] }),
      answer({ band: "changed", id: "w1", asOf: "d2", total: 2, entries: [] }),
      answer({ band: "ended", id: "w1" }),
    ]);
    const textArgs: ParsedArgs = { ...args, flags: { json: false } };
    expect(await watchLine(textArgs, plan({ filter: "[tag[memory]]", fields: "note,stream,about" }), asker)).toBe(0);
    expect(out).toEqual(["<<~ heard title=`lar://forge/message.one.arrives` from=`forge` about=`work/forge` note=`hello`>>", "<<~ watch band=`changed` total=`2`>>", "<<~ watch band=`ended`>>"]);
  });
  test("prints the wiki's multiline arrival render unchanged", async () => {
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { out.push(String(line)); });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const asker = scripted([answer({ band: "changed", id: "w1", rendered: ["first\nsecond"] }), answer({ band: "ended", id: "w1" })]);
    expect(await watchLine({ ...args, flags: { json: false } }, plan({ filter: "[tag[memory]]", render: "" }), asker)).toBe(0);
    expect(out).toEqual(["first\nsecond", "<<~ watch band=`ended`>>"]);
  });
  test("RED: watch reads as a call head beside get, put, delete and rename", () => {
    expect(isCallWord("watch")).toBe(true);
  });

  test("RED: each call carries the last id and as-of; one line prints per change; ended ends the line", async () => {
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { out.push(String(chunk)); return true; });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const asker = scripted([
      answer({ band: "changed", id: "w1", asOf: "d1", filter: "[tag[memory]]", has: "<<~ has name=`lar:///engine.filter.watches` params=`band/changed`>>" }),
      answer({ band: "changed", id: "w1", asOf: "d2" }),
      answer({ band: "ended", id: "w1", asOf: "d3" }),
    ]);
    expect(await watchLine(args, plan({ filter: "[tag[memory]]" }), asker)).toBe(0);
    expect(asker.calls.map((c) => [c.params["id"], c.params["as-of"]])).toEqual([[undefined, undefined], ["w1", "d1"], ["w1", "d2"]]);
    // The call holds on the vessel alone: it carries no wait figure and no hold param.
    expect(asker.calls.every((c) => c.arity === 1 && c.params["hold"] === undefined)).toBe(true);
    const bands = out.map((line) => (JSON.parse(line) as { data: { band: string } }).data.band);
    expect(bands).toEqual(["changed", "changed", "ended"]);
  });

  test("RED: an unask answers once and ends; CONTROL: a refusal prints the vessel's words and exits non-zero", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const unask = scripted([answer({ band: "removed", id: "w1" })]);
    expect(await watchLine(args, plan({ id: "w1", mu: "unask" }), unask)).toBe(0);
    expect(unask.calls).toHaveLength(1);
    const refused = scripted([{ status: "error", requestId: "r", errorMessage: "watch-withdrawn: the caller left" } as SubmitResult]);
    expect(await watchLine(args, plan({ filter: "[tag[memory]]" }), refused)).not.toBe(0);
  });
});

describe("lares watch takes its ask up again", () => {
  test("carries the last id and as-of across a lost socket; the house's word on the filter still ends it", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const said: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: unknown) => { said.push(String(line)); });
    const inner = scripted([
      answer({ band: "changed", id: "w1", asOf: "d1" }),
      { status: "error", requestId: "r", errorMessage: "watch-filter-malformed: no", refusal: { reason: "watch-filter-malformed" } } as unknown as SubmitResult,
    ]);
    let asks = 0, retakes = 0;
    const door: WatchDoor = {
      ask: (callArgs) => {
        if (++asks === 2) return Promise.reject(new OutcomeUnknown("call", "r2"));
        return inner.ask(callArgs);
      },
      retake: async () => { retakes++; },
    };
    expect(await watchLine(args, plan({ filter: "[tag[memory]]" }), door)).not.toBe(0);
    expect(retakes).toBe(1);
    expect(inner.calls.map((c) => [c.params["id"], c.params["as-of"]])).toEqual([[undefined, undefined], ["w1", "d1"]]);
    expect(said.filter((l) => l.includes("watch w1") && l.includes("taking the ask up again"))).toHaveLength(1);
    expect(said.some((l) => l.includes("may go unheard"))).toBe(false);
  });

  test("RED: a line taken up again opens as the face that bound the watch, never as the one worn since, and waits while that face stands dark", async () => {
    const asked: string[] = [];
    const answers: Array<() => Promise<LocalSession>> = [];
    const session = { face: "h0", close: async () => {}, call: async () => ({ status: "done" }) } as unknown as LocalSession;
    answers.push(async () => session, async () => { throw new SessionRefused("face-dark"); }, async () => session);
    const door = await watchAsker((faceRef) => { asked.push(faceRef); return answers.shift()!(); }, async () => {}, async () => true);
    await door.retake();
    expect(asked).toEqual(["worn", "h0", "h0"]);
  });

  test("a loss before any answer, with no until, says a word may go unheard", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const said: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: unknown) => { said.push(String(line)); });
    const inner = scripted([answer({ band: "ended", id: "w1" })]);
    let asks = 0;
    const door: WatchDoor = {
      ask: (callArgs) => ++asks === 1 ? Promise.reject(new OutcomeUnknown("call", "r1")) : inner.ask(callArgs),
      retake: async () => {},
    };
    expect(await watchLine(args, plan({ filter: "[tag[memory]]" }), door)).toBe(0);
    expect(said.filter((l) => l.includes("may go unheard"))).toHaveLength(1);
  });
});
