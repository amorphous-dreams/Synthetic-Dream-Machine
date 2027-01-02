/**
 * persona-selves-plane — each carried face's own selves record as the vessel's main thread writes it, off its own Repo.
 *
 *   R1  a write lands in the face's OWN record document, under that record's bag, and a second reader of the
 *       document folds it back; no other document of the Repo moves.
 *   R2  ONE FACE, ONE RECORD. A vessel that carries two faces writes each face's name into that face's record
 *       alone: face 0's record holds nothing of face 1, and the read answers each record for its own face only.
 *   R3  a face this vessel carries no record for writes nothing and says so (`plane: false`).
 *   R4  every rename lands whatever its stamp.   R5  `fill` never replaces.
 *   R6  a record whose document this Repo cannot open refuses by throwing.
 *   R7  the Repo's own records: each face's record derives off its group (`selvesRecordOf`), stands on first ask with
 *       no url carried, and a face whose plane no proof vouched for carries none. (W1-W5 stand in `selves-record-*`.)
 *   R8  RED: a face counted 0 on one device and 1 on another reads one name on both.
 *   R1-R6 run over a rest that seals.
 */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { PERSONA_SELF_TITLE } from "@lararium/mesh/lar-uris";
import { petnameEverHeld, petnameInSelves, selvesRecordOf } from "@lararium/mesh/persona-selves";
import { personaSelvesPlaneOver, repoPersonaSelvesPlane } from "../src/persona-selves-plane.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const G0 = "a0".repeat(16), G1 = "b1".repeat(16);
const sealed = () => "sealed" as const;

async function twoFaces() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const p0 = await repo.create<LarDoc>(emptyLarDoc()), p1 = await repo.create<LarDoc>(emptyLarDoc()), bystander = await repo.create<LarDoc>(emptyLarDoc());
  // Each face's record, a document of its own, over a rest that seals.
  const plane = personaSelvesPlaneOver(async () => [
    { handleIndex: 0, store: async () => new AutomergeDocStore(p0 as never, selvesRecordOf(G0).bagId), rest: sealed },
    { handleIndex: 1, store: async () => new AutomergeDocStore(p1 as never, selvesRecordOf(G1).bagId), rest: sealed },
  ]);
  return { repo, p0, p1, bystander, plane };
}

describe("each face's persona plane off the main thread's Repo", () => {
  test("R1 — a write lands on the face's own plane document alone, and a second reader folds it back", async () => {
    const { p0, p1, bystander, plane } = await twoFaces();
    const before = JSON.stringify(bystander.doc());
    expect(await plane.write(0, "petname", "veil-one")).toEqual({ written: true, plane: true });
    const second = new AutomergeDocStore(p0 as never, selvesRecordOf(G0).bagId);
    expect(((await second.get(PERSONA_SELF_TITLE))?.tiddler as { petname?: string }).petname).toBe("veil-one");
    expect(Object.keys(p0.doc()!.tiddlers)).toEqual([PERSONA_SELF_TITLE]);
    expect(Object.keys(p1.doc()!.tiddlers)).toEqual([]);
    expect(JSON.stringify(bystander.doc())).toBe(before);
  });

  test("R2 — one face, one plane: no plane holds, and no read answers, another face's name", async () => {
    const { p0, p1, plane } = await twoFaces();
    await plane.write(0, "petname", "the-work-face");
    await plane.write(1, "petname", "the-quiet-face");
    await plane.write(1, "handle", "The Lindwyrm");
    expect(JSON.stringify(p0.doc()).includes("the-quiet-face") || JSON.stringify(p0.doc()).includes("The Lindwyrm")).toBe(false);
    expect(JSON.stringify(p1.doc()).includes("the-work-face")).toBe(false);
    expect(JSON.stringify(p1.doc()).includes("the-quiet-face")).toBe(true);                    // control: the name reached its own plane
    expect(await plane.read()).toEqual([{ handleIndex: 0, petname: "the-work-face" }, { handleIndex: 1, petname: "the-quiet-face", handle: "The Lindwyrm" }]);
  });

  test("R3 — a face this vessel carries no plane for writes nothing and says so", async () => {
    const { p0, p1, plane } = await twoFaces();
    expect(await plane.write(7, "petname", "nobody")).toEqual({ written: false, plane: false });
    expect([...Object.keys(p0.doc()!.tiddlers), ...Object.keys(p1.doc()!.tiddlers)]).toEqual([]);
  });

  test("R4 — every rename lands whatever its stamp", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const persona = await repo.create<LarDoc>(emptyLarDoc());
    const stamps = ["t2", "t3", "t1"];
    const plane = personaSelvesPlaneOver(async () => [{ handleIndex: 0, store: async () => new AutomergeDocStore(persona as never, selvesRecordOf(G0).bagId), rest: sealed }], { stamp: () => stamps.shift()! });
    await plane.write(0, "petname", "first");
    expect(await plane.write(0, "petname", "second")).toEqual({ written: true, plane: true });
    expect(await plane.write(0, "petname", "a-behind-clock")).toEqual({ written: true, plane: true });   // stamp t1 behind t3 still lands
    expect(await plane.read()).toEqual([{ handleIndex: 0, petname: "a-behind-clock" }]);
  });

  test("R5 — fill lands over nothing and never over a name the plane holds", async () => {
    const { plane } = await twoFaces();
    expect(await plane.write(0, "petname", "carried-up", { fill: true })).toEqual({ written: true, plane: true });
    expect(await plane.write(0, "petname", "an-old-local-name", { fill: true })).toEqual({ written: false, plane: true });
    expect(await plane.read()).toEqual([{ handleIndex: 0, petname: "carried-up" }]);
    expect(await plane.write(0, "petname", "a-rename")).toEqual({ written: true, plane: true });           // control: a plain write replaces
  });

  test("R6 — a record whose document this Repo cannot open refuses", async () => {
    const plane = personaSelvesPlaneOver(async () => [{ handleIndex: 0, store: () => Promise.reject(new Error("no such document")), rest: sealed }]);
    await expect(plane.read()).rejects.toThrow();
    await expect(plane.write(0, "petname", "x")).rejects.toThrow();
  });

  test("R7 — the Repo's own records derive off each face's group, stand on first ask, and need a proven plane", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const p0 = await repo.create<LarDoc>(emptyLarDoc());
    const opened: string[] = [];
    // h1's group has no proven plane on this vessel: it carries no record.
    const plane = repoPersonaSelvesPlane(repo, [{ personaGroupId: G0, url: p0.url }],
      async () => [{ handleIndex: 0, personaGroupId: G0 }, { handleIndex: 1, personaGroupId: G1 }],
      { restOf: () => "sealed", opened: (r) => opened.push(r.bagId) });
    expect(await plane.write(0, "petname", "the-derived-face")).toEqual({ written: true, plane: true });
    expect(await plane.write(1, "petname", "unproven")).toEqual({ written: false, plane: false });
    const record = await repo.find<LarDoc>(selvesRecordOf(G0).url as never);
    const second = new AutomergeDocStore(record as never, selvesRecordOf(G0).bagId);
    expect(((await second.get(PERSONA_SELF_TITLE))?.tiddler as { petname?: string }).petname).toBe("the-derived-face");
    expect(Object.keys(p0.doc()?.tiddlers ?? {}), "the plane takes no name").toEqual([]);
    expect(opened, "the record's catalog entry hears its bag once").toEqual([selvesRecordOf(G0).bagId]);
    expect(await plane.restOf(0)).toBe("sealed");
    expect(await plane.restOf(1)).toBeNull();
  });

  test("R8 — RED: a face the desk counts first and the laptop counts second bears one name on both", async () => {
    const repo = openRepo({ backend: new MemoryBackend() }), record = await repo.create<LarDoc>(emptyLarDoc());
    const device = (handleIndex: number) => personaSelvesPlaneOver(async () => [{ handleIndex, store: async () => new AutomergeDocStore(record as never, selvesRecordOf(G0).bagId), rest: sealed }]);
    const desk = device(0), laptop = device(1);
    await desk.write(0, "petname", "alpha");
    expect(await laptop.read()).toEqual([{ handleIndex: 1, petname: "alpha" }]);
    expect([petnameInSelves(record.doc()!), petnameEverHeld(record.doc()!), petnameEverHeld(null)]).toEqual(["alpha", true, false]);
    await laptop.write(1, "petname", "alpha-abroad");
    expect(await desk.read()).toEqual([{ handleIndex: 0, petname: "alpha-abroad" }]);
  });

  test("R9 — a face named, locked and opened again takes a new name, and hears the one another device gave", async () => {
    const repo = openRepo({ backend: new MemoryBackend() }), url = selvesRecordOf(G0).url as never;
    const plane = repoPersonaSelvesPlane(repo, [{ personaGroupId: G0, url: "automerge:unused" }], async () => [{ handleIndex: 0, personaGroupId: G0 }], { restOf: sealed });
    await plane.write(0, "petname", "first");
    const { documentId } = await repo.find<LarDoc>(url);
    const leaves = async (): Promise<void> => { await repo.flush([documentId]); await repo.removeFromCache(documentId); };   // as a lock lets it go
    await leaves();
    await new AutomergeDocStore(await repo.find<LarDoc>(url) as never, selvesRecordOf(G0).bagId).get(PERSONA_SELF_TITLE);
    const elsewhere = personaSelvesPlaneOver(async () => [{ handleIndex: 0, store: async () => new AutomergeDocStore(await repo.find<LarDoc>(url) as never, selvesRecordOf(G0).bagId), rest: sealed }]);
    await elsewhere.write(0, "petname", "from-the-phone");
    expect((await plane.read())[0]?.petname).toBe("from-the-phone");
    await leaves();
    expect(await plane.write(0, "petname", "after-the-lock")).toEqual({ written: true, plane: true });
    expect(petnameInSelves((await repo.find<LarDoc>(url)).doc() ?? null)).toBe("after-the-lock");
  });
});
