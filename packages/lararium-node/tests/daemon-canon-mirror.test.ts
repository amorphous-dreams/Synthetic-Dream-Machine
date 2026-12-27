/**
 * daemon-canon-mirror — the daemon wiki's mirrors follow the worn face: its working top projects to
 * `<root>/faces/<pet name>/wikis/daemon`, its canon `bags/daemon-<F>` to `<root>/faces/<pet name>/bags/daemon`. The daemon document
 * (`bags/daemon`) and the secret home carry no mirror, and a verb's answers rest in no document, so none reaches disk by placement.
 */
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { describe, test, expect } from "vitest";
import { ANSWER_HOME_ID, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { KAHUA_BAG, daemonFaceCanonBag, expandRecipe, daemonRecipe, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { ownEntry } from "@lararium/mesh/stored-value";
import { daemonDiskMirrors } from "../src/bag-paths.js";
import { standFaceDaemonCanon } from "@lararium/mesh/face-daemon-canon";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const F = "123e4567-e89b-42d3-a456-426614174000";

describe("the daemon wiki's mirrors follow the worn face", () => {
  test("RED: a worn face with its canon mirrors the working top at faces/<pet name>/wikis/daemon and the canon bag bags/daemon-<F> at faces/<pet name>/bags/daemon; neither the daemon nor the control document mirrors", () => {
    const list = daemonDiskMirrors({ projectionRoot: "/p", face: { relation: F, segment: "Heron" }, canon: true });
    expect(list.find((m) => m.scope === "daemon")).toMatchObject({ bagId: wikiSlotUri("daemon", "personal"), mirrorRoot: "/p/faces/Heron/wikis/daemon" });
    expect(list.find((m) => m.scope === "daemon-canon")).toMatchObject({ bagId: daemonFaceCanonBag(F), mirrorRoot: "/p/faces/Heron/bags/daemon" });
    expect(list.map((m) => m.scope)).toEqual(expect.arrayContaining(["kahua"]));
    expect(list.some((m) => m.bagId === DAEMON_BAG_ID || m.bagId === ANSWER_HOME_ID)).toBe(false);
  });

  test("CONTROL: the floor (no face worn) mirrors no private layer; a face whose catalog names no canon mirrors no canon", () => {
    const floor = daemonDiskMirrors({ projectionRoot: "/p", face: null });
    expect(floor).toEqual([]);
    const noCanon = daemonDiskMirrors({ projectionRoot: "/p", face: { relation: F, segment: "Heron" } });
    expect(noCanon.some((m) => m.scope === "daemon-canon")).toBe(false);
    expect(noCanon.some((m) => m.scope === "daemon")).toBe(true);
  });
});

describe("the daemon wiki's canon per face", () => {
  test("RED: the daemon recipe reads personal and working -> bags/daemon-<F> -> bags/kahua, and the daemon document rides beneath every canon", () => {
    const slots = expandRecipe(daemonRecipe({ wikiSlug: "daemon", canonBag: daemonFaceCanonBag(F) }));
    const at = (slot: string) => slots.indexOf(slot);
    expect(at(wikiSlotUri("daemon", "personal"))).toBeLessThan(at(daemonFaceCanonBag(F)));
    expect(at(daemonFaceCanonBag(F))).toBe(at(wikiSlotUri("daemon", "working")) + 1);
    expect(at(KAHUA_BAG)).toBe(at(daemonFaceCanonBag(F)) + 1);
    expect(at(DAEMON_BAG_ID)).toBeGreaterThan(at(KAHUA_BAG));
    expect(slots).not.toContain(ANSWER_HOME_ID);
  });

  test("CONTROL: a recipe naming no canonBag keeps its own bag as canon", () => {
    const slots = expandRecipe({ wikiSlug: "notes" });
    expect(slots.indexOf("lar:///ha.ka.ba/bags/notes")).toBe(slots.indexOf(wikiSlotUri("notes", "working")) + 1);
  });

  test("RED: the face's first stand mints its daemon canon and names it in the vessel control document; CONTROL: a second stand returns that same document", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const catalog = await repo.create<LarDoc>(emptyLarDoc());
    const first = await standFaceDaemonCanon({ repo, state: catalog, faceRelation: F });
    expect(first.bagId).toBe(daemonFaceCanonBag(F));
    expect(tiddlerText(ownEntry(catalog.doc()?.tiddlers, `${VESSEL_STATE_HOME}/daemon-canon/${encodeURIComponent(F)}`))).toBe(first.url);
    const second = await standFaceDaemonCanon({ repo, state: catalog, faceRelation: F });
    expect(second.documentId).toBe(first.documentId);
  });

  test("a face relation that is no relation names no canon", () => {
    expect(() => daemonFaceCanonBag("not-a-relation")).toThrow(/invalid relation/);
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
