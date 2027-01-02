/**
 * e2e/face-catalog-split — the catalog splits by face on a running node vessel (lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed,
 * U1): the floor's catalog names public entries alone, the lit face's own catalog names that face's entries, and a locked vessel
 * boots and serves on the floor with no face entry to read.
 *
 *   S1 — a lit vessel CREATEs a user bag: the floor's catalog, decoded off its rest, names no face-class entry at all
 *        (POSITIVE FIRST: the floor decodes to its public entries); the face's own catalog rests in the face's own hive,
 *        which the place's hive never reads, and decodes to the bag's entry there
 *   S2 — CONTROL, the floor: the same root restarts LOCKED, reaches live, opens no face's catalog and binds its rendezvous
 *   S3 — the locked floor's catalog, decoded at rest after its boot, still names no face-class entry: nothing at the floor
 *        wrote one
 *
 * One staged vessel; scratch LAR_ROOT; no LAR_BAGS. The split stands by face: each hive keeps its own documents, so the
 * floor's catalog and the face's rest apart.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { awaitRendezvous, bootDocUrl, openStaged, readStagedAtRest, stagedTarget, type LarInstance } from "../harness/instance.js";
import { catalogEntryHalf, faceCatalogDocUrl } from "../../packages/lararium-mesh/src/catalog-view.js";

/** The word the maker gives the bag; the house answers the address it rests at. */
const WORD = `split-${process.pid}`;
let A: LarInstance | null = null;
let root = "";
let port = 0;
const said = (r: { stdout: string; stderr: string }): string => `${r.stdout}\n${r.stderr}`;

/** The live titles one document's rest decodes to, read off a copy of the vessel's store: through the place's hive alone,
 *  or with face `face`'s hive lit beside it. null: no hive opened for the read holds the document. */
async function titlesAtRest(vessel: LarInstance, url: string, face?: number): Promise<string[] | null> {
  return readStagedAtRest(vessel, async (repo) => {
    let timer: NodeJS.Timeout | undefined;
    try {
      const handle = await Promise.race([
        repo.find<{ tiddlers?: Record<string, unknown> }>(url as never),
        new Promise<null>((r) => { timer = setTimeout(() => r(null), 15_000); }),
      ]);
      return handle ? Object.keys(handle.doc()?.tiddlers ?? {}) : null;
    } catch { return null; }
    finally { clearTimeout(timer); }
  }, face);
}
/** Where face 0's own catalog rests, read off that face's sealed custody as the vessel reads it. */
const faceCatalogOf = (v: LarInstance): Promise<string | null> => readStagedAtRest(v, async () => {
  const { loadIdentityAnchors } = await import("../../packages/lararium-node/src/identity-anchors.js");
  const { readFaceAddressSecret } = await import("../../packages/lararium-node/src/fleet-join-custody.js");
  const anchors = await loadIdentityAnchors(0), secret = anchors && await readFaceAddressSecret(anchors.personaGroupId);
  return secret ? faceCatalogDocUrl(secret) : null;
}, 0);
let faceUrl: string | null = null;

beforeAll(async () => {
  if (!stagedTarget) return;
  A = await openStaged({ tag: "face-catalog-split" });
  root = A.root; port = A.port;
});
afterAll(async () => { await A?.stop(); });

describe.skipIf(!stagedTarget)("the catalog splits by face on a running node vessel", () => {
  test("S1 — a lit vessel's user bag rests in the face's own catalog, in the face's own hive; the floor's names no face-class entry", async () => {
    const mint = await A!.cli(["lar:///carriage.bag.creates", `bag=${WORD}`, "yes=true", "json=true"]);
    expect(mint.json?.["ok"], said(mint)).toBe(true);
    const BAG = String((mint.json?.["data"] as { bag?: string }).bag);
    expect(BAG, said(mint)).toMatch(/^lar:\/\/\/ha\.ka\.ba\/bags\/id-[a-z0-9]+$/);
    const floorUrl = bootDocUrl(A!, "catalog");
    expect(floorUrl).not.toBeNull();
    await A!.stopDaemonOnly();
    // barrier: the stand-down's own exit.
    faceUrl = await faceCatalogOf(A!);
    expect(faceUrl, "the face's custody names its own catalog").not.toBeNull();
    const floor = await titlesAtRest(A!, floorUrl!);
    expect(floor?.length ?? 0, "POSITIVE: the floor decodes to its public entries").toBeGreaterThan(0);
    expect(floor!.filter((t) => catalogEntryHalf(t) === "face")).toEqual([]);
    expect(floor).not.toContain(BAG);
    // barrier: the face's catalog rests apart from the floor's: the place's hive alone reads no entry of it, the lit face's does.
    expect(faceUrl, "the face's catalog stands apart from the floor's").not.toBe(floorUrl);
    expect(await titlesAtRest(A!, faceUrl!), "the place's hive holds no copy of the face's catalog").toBeNull();
    const face = await titlesAtRest(A!, faceUrl!, 0);
    expect(face, `the face catalog's rest at ${faceUrl}`).not.toBeNull();
    expect(face, "the face catalog names the bag the face minted").toContain(BAG);
  });

  test("S2 — CONTROL: the same root restarts locked, reaches live, opens no face catalog and binds its rendezvous", async () => {
    A = await openStaged({ tag: "face-catalog-split-locked", root, port, locked: true, found: async () => {} });
    expect(A.bootLog(), "a locked floor names no face's catalog").not.toContain(faceUrl!);
    // It serves: its rendezvous binds and answers.
    expect(await awaitRendezvous(A), A.bootLog().slice(-2000)).toBe(true);
  });

  test("S3 — the locked floor's catalog, at rest after its boot, still names no face-class entry", async () => {
    const floorUrl = bootDocUrl(A!, "catalog");
    await A!.stopDaemonOnly();
    const floor = await titlesAtRest(A!, floorUrl!);
    expect(floor?.length ?? 0).toBeGreaterThan(0);
    expect(floor!.filter((t) => catalogEntryHalf(t) === "face")).toEqual([]);
  });
});
