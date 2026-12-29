import { afterEach, describe, expect, test, vi } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { daemonFaceCanonBag } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { ownEntry } from "@lararium/mesh/stored-value";
import { standFaceDaemonCanon } from "@lararium/mesh/face-daemon-canon";

describe("browser daemon face canon", () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const relation = "123e4567-e89b-42d3-a456-426614174000";

  test("reopens the document named in the face catalog", async () => {
    const catalog = await repo.create<LarDoc>(emptyLarDoc());
    const first = await standFaceDaemonCanon({ repo, state: catalog, faceRelation: relation });
    const second = await standFaceDaemonCanon({ repo, state: catalog, faceRelation: relation });
    expect(second.url).toBe(first.url);
  });
  test("control names a vessel's canon separately from another device and the face catalog", async () => {
    const deviceRepo = openRepo({ backend: new MemoryBackend() });
    const otherRepo = openRepo({ backend: new MemoryBackend() });
    const catalog = await deviceRepo.create<LarDoc>(emptyLarDoc());
    const control = await deviceRepo.create<LarDoc>(emptyLarDoc());
    const otherControl = await otherRepo.create<LarDoc>(emptyLarDoc());
    const faceRelation = "123e4567-e89b-42d3-a456-426614174000";
    const first = await standFaceDaemonCanon({ repo: deviceRepo, state: control, faceRelation });
    const again = await standFaceDaemonCanon({ repo: deviceRepo, state: control, faceRelation });
    const other = await standFaceDaemonCanon({ repo: otherRepo, state: otherControl, faceRelation });
    const title = `lar:///ha.ka.ba/bags/secret/daemon-canon/${encodeURIComponent(faceRelation)}`;
    expect(tiddlerText(ownEntry(control.doc()?.tiddlers, title))).toBe(first.url);
    expect(catalog.doc()?.tiddlers[title]).toBeUndefined();
    expect(catalog.doc()?.tiddlers[first.bagId]).toBeUndefined();
    expect(again.url).toBe(first.url);
    expect(other.url).not.toBe(first.url);
    await deviceRepo.shutdown(); await otherRepo.shutdown();
  });

});
