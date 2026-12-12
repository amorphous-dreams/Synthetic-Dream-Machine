import { expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { waitHandle } from "../src/wait-handle.js";
test("an available document returns its original handle and never mints", async () => {
  const repo = new Repo(); const real = repo.create({ tiddlers: {} });
  expect(await waitHandle(repo, real.url, "bag")).toBe(real); await repo.shutdown();
});
test("a completed permitted-source absence authorizes one mint", async () => {
  const repo = new Repo(); const other = new Repo(); const missing = other.create({ tiddlers: {} });
  let minted = 0;
  const got = await waitHandle(repo, missing.url, "bag", { absent: Promise.resolve(), mint: () => { minted++; return repo.create({ tiddlers: {} }); } });
  expect(minted).toBe(1); expect(got.documentId).not.toBe(missing.documentId);
  await repo.shutdown(); await other.shutdown();
});
