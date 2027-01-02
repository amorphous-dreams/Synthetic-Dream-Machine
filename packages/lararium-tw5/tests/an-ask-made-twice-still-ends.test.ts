/** A call may ask the house twice under its one id. Withdrawn while its second ask waits, it ends. */
import { expect, it } from "vitest";
import { makeDelegationBook } from "../src/delegation-book.js";

const ask = { requestId: "watch-1", action: "filter-watch", args: {}, targets: [], requestedBy: "a" } as never;

it("a second ask under one id ends with its caller, as the first would have", async () => {
  const posted: unknown[] = [], caller = new AbortController(), book = makeDelegationBook((msg) => { posted.push(msg); });
  const first = book.route(ask, caller.signal);
  expect(book.answer("watch-1", { result: { band: "moved" } })).toBe(true);
  expect(await first).toEqual({ band: "moved" });

  let ended: string | null = null;
  void book.route(ask, caller.signal).catch((why: Error) => { ended = why.message; });
  expect(posted).toHaveLength(2);
  caller.abort();
  await Promise.resolve(); await Promise.resolve();
  expect(ended).toBe("delegation abandoned: filter-watch (watch-1)");
  expect(book.size()).toBe(0);
});

it("an ask whose post throws leaves no leaving behind for the next one", async () => {
  let throws = true; const caller = new AbortController();
  const book = makeDelegationBook(() => { if (throws) throw new Error("the port closed"); });
  await expect(book.route(ask, caller.signal)).rejects.toThrow("the port closed");
  throws = false;
  let ended = false;
  void book.route(ask, caller.signal).catch(() => { ended = true; });
  caller.abort();
  await Promise.resolve(); await Promise.resolve();
  expect(ended).toBe(true);
});
