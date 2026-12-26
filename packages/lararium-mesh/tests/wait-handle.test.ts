import { expect, test } from "vitest";
import { Repo, generateAutomergeUrl } from "@automerge/automerge-repo";
import { waitHandle } from "../src/wait-handle.js";

test("a wait holds through absence and ends on the document's own handle", async () => {
  const repo = new Repo(), there = await repo.create({ tiddlers: {} });
  expect(await waitHandle(repo, there.url)).toBe(there);
  let done = false;
  void waitHandle(repo, generateAutomergeUrl()).then(() => { done = true; }, () => { done = true; });
  await repo.flush();
  expect(done, "no peer holds it yet, and the wait stands").toBe(false);
  await repo.shutdown();
});
