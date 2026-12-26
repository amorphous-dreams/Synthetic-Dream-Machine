/** The face a session wears rides its own placed act (`makeLocalAskBook`): the verb and its args, so no other act under the id reads it. */
import { expect, test } from "vitest";
import { makeLocalAskBook } from "../src/daemon-behavior.js";

test("the island books a session's worn face with the placed act, and only that act reads it", () => {
  const book = makeLocalAskBook();
  const ask = { requestId: "r1", action: "tiddler-put", args: { title: "x" }, requestedBy: "p", origin: "channel" as const, worn: { ordinal: 1, presenter: "p", group: "persona-group-b" } };
  book.add(ask);
  expect(book.wornOf(ask)).toEqual({ ordinal: 1, presenter: "p", group: "persona-group-b" });
  expect(book.wornOf({ ...ask, args: { title: "y" } }), "another act under the id reads no face").toBeUndefined();
  book.add({ requestId: "r2", action: "tiddler-put", args: {}, requestedBy: "p", origin: "channel" as const });
  expect(book.wornOf({ requestId: "r2", action: "tiddler-put", args: {}, requestedBy: "p" })).toBeUndefined();
});
