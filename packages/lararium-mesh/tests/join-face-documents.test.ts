/** join-face-documents — the device's own entry joins its face's identities plane on the first boot that holds it. Control: it does join once held; red: an unheld document is left alone and never awaited; an existing entry is never written again. */
import { describe, expect, test } from "vitest";
import { generateAutomergeUrl } from "@automerge/automerge-repo";
import * as A from "@automerge/automerge";
import { emptyIdentitiesDoc } from "../src/lar-uris.js";
import { joinFaceDocuments, joinFaceDocumentsOnArrival } from "../src/join-face-documents.js";
import { didKeyFromVerifyingKey } from "../src/cold-boot-ceremony.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const KEY = "ab".repeat(32);
const names = (tiddlers: object, key: string): boolean => Object.keys(tiddlers).some((k) => k.includes(didKeyFromVerifyingKey(key)));

describe("joinFaceDocuments", () => {
  test("RED: a document the replica does not hold takes no write and no wait; CONTROL: once held, this device's entry joins, once", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const identities = await repo.create(emptyIdentitiesDoc());
    expect(await joinFaceDocuments(repo, generateAutomergeUrl(), KEY)).toBe(false);
    expect(await joinFaceDocuments(repo, identities.url, KEY)).toBe(true);
    const keys = Object.keys(identities.doc()!.tiddlers);
    expect(names(identities.doc()!.tiddlers, KEY)).toBe(true);
    expect(await joinFaceDocuments(repo, identities.url, KEY), "an entry standing is never written again").toBe(false);
    expect(Object.keys(identities.doc()!.tiddlers)).toEqual(keys);
  });

  test("the entry joins a document that ARRIVES, off the repo's own progress view; a stopped join writes nothing", async () => {
    const origin = openRepo({ backend: new MemoryBackend() }), joinee = openRepo({ backend: new MemoryBackend() });
    const [mine, left] = [await origin.create(emptyIdentitiesDoc()), await origin.create(emptyIdentitiesDoc())];
    joinFaceDocumentsOnArrival(joinee, mine.url, KEY);
    joinFaceDocumentsOnArrival(joinee, left.url, KEY).stop();
    await joinee.import(A.save(left.doc()!), { docId: left.documentId });
    await joinee.import(A.save(mine.doc()!), { docId: mine.documentId });
    await expect.poll(() => names(joinee.handles[mine.documentId]!.doc()!.tiddlers, KEY)).toBe(true);
    expect(names(joinee.handles[left.documentId]!.doc()!.tiddlers, KEY)).toBe(false);
  });

  test("RED: two devices that join apart both stand in the plane after they meet", async () => {
    const founder = openRepo({ backend: new MemoryBackend() });
    const keys = ["cd".repeat(32), "ab".repeat(32), "ef".repeat(32)] as const;
    const identities = await founder.create(emptyIdentitiesDoc());
    expect(await joinFaceDocuments(founder, identities.url, keys[0])).toBe(true);
    const started = A.save(identities.doc()!);
    const apart = async (key: string) => {
      const repo = openRepo({ backend: new MemoryBackend() });
      await repo.import(started, { docId: identities.documentId });
      expect(await joinFaceDocuments(repo, identities.url, key)).toBe(true);
      return A.load<Record<string, unknown>>(A.save(repo.handles[identities.documentId]!.doc()!));
    };
    const met = A.merge(await apart(keys[1]), await apart(keys[2])) as unknown as { tiddlers: object };
    for (const key of keys) expect(names(met.tiddlers, key), key.slice(0, 2)).toBe(true);
  });
});
