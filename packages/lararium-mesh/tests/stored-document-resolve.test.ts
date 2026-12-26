/**
 * stored-document-resolve — the resolve waits on the library's events, and no clock decides absence.
 *
 * No-Global-Now holds as Causal Island Law: unknown means wait. The resolve ends on one of two events only: the library
 * delivers the document, or the library answers it unavailable, and the refusal names the sources that answered.
 */
import { afterEach, describe, expect, test } from "vitest";
import { type Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { DocumentUnavailableRefusal, findOrThrow } from "../src/find-or-throw.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const repos: Repo[] = [];
afterEach(async () => {
  for (const repo of repos.splice(0)) await repo.shutdown().catch(() => {});
});
const standRepo = (): Repo => { const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo); return repo; };

describe("the library's own answer refuses by name", () => {
  test("a document no source holds refuses, naming each source the library asked, never 'this vessel's store'", async () => {
    const lone = standRepo();
    const origin = openRepo({ backend: new MemoryBackend() });
    const absent = (await origin.create<LarDoc>(emptyLarDoc())).url;
    await origin.shutdown();
    const refusal = await findOrThrow(lone, absent, "an absent slot").catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    const message = (refusal as Error).message;
    expect(message).toContain("[document-unavailable] an absent slot unavailable");
    expect(message).toContain("was reported unavailable by every source this repo asked");
    expect(message).toContain("backend: unavailable");
    expect(message).not.toContain("this vessel's store");
    expect(message).not.toMatch(/\d+ms/);
  });

  test("a library's unavailable answer refuses by name with the sources it reports", async () => {
    const answered = {
      findWithProgress: () => ({ peek: () => ({ state: "unavailable", sources: { storage: "unavailable", sync: "unavailable" } }), subscribe: () => () => {} }),
      find: () => Promise.reject(new Error("Document 4Xy is unavailable")),
    } as unknown as Repo;
    const refusal = await findOrThrow(answered, "automerge:4Xy", "a named document").catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    expect((refusal as DocumentUnavailableRefusal).answered).toBe("was reported unavailable by every source this repo asked (storage: unavailable, sync: unavailable)");
  });

  test("a failed query refuses naming the failure, not as an unavailable document", async () => {
    const failed = { find: () => Promise.reject(new Error("Document 4Xy was deleted")) } as unknown as Repo;
    const refusal = await findOrThrow(failed, "automerge:4Xy", "a deleted document").catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    expect((refusal as Error).message).toContain("the library's query failed (Document 4Xy was deleted)");
  });
});
