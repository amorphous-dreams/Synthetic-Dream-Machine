/**
 * verb-gate — WHAT A FACE BESIDE THE WORN ONE REACHES BY ITS OWN SESSION: the verbs its page's calls run, and nothing that rests on the
 * worn face's keys.
 */
import { expect, test } from "vitest";
import type { VerbContext } from "@lararium/tw5";
import { verbGate } from "../src/verb-gate.js";

const WORN = "aa".repeat(32), BESIDE = "bb".repeat(32);
const gate = verbGate({ worn: { key: WORN, handleIndex: 0 }, siblings: () => new Map([[BESIDE, { handleIndex: 1 }]]), intents: () => true });
const asks = (verb: string, session: boolean): string => {
  const context = { local: true, presenter: `0x${BESIDE}`, invocation: { args: {}, ...(session ? { face: "group" } : {}) } } as unknown as VerbContext;
  try { gate.check(verb, context); return "clears"; } catch (refused) { return (refused as { reason: string }).reason; }
};

test("RED: a face beside the worn one searches every wiki from its own page; CONTROL: with no session, or by a verb of the worn face's keys, it refuses", () => {
  for (const verb of ["call", "wiki-carriers", "wiki-filter", "wiki-visited"]) {
    expect([verb, asks(verb, true), asks(verb, false)]).toEqual([verb, "clears", "content-mounted-only"]);
  }
  expect(asks("intent-view", true)).toBe("clears");
  expect(Object.keys(gate.open ?? {})).toEqual(expect.arrayContaining(["offer-list", "offer-show"]));
  for (const verb of ["offer-make", "where", "canon-layer"]) expect(asks(verb, true), verb).toBe("content-mounted-only");
});
