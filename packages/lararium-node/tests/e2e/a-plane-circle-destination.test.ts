import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { ownedStore, vesselPlace } from "../../dist/src/owned-store.js";
import { loadFaceAtom } from "../../dist/src/face-atom-store.js";
import { homesOf, docAtRest } from "@lararium/keyhive/repo-homes";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { readFaceAddressSecret } from "../../dist/src/fleet-join-custody.js";
import { join } from "node:path";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { loadIdentityAnchors } from "../../dist/src/index.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("a circle added while the boot book names another face's plane rests with the face that asked, and crosses to nobody", async () => {
  await two.wear(0);
  const ana = await loadIdentityAnchors(0), ben = await loadIdentityAnchors(1);
  expect(ana).not.toBeNull(); expect(ben).not.toBeNull();
  const names = await Promise.all([ana!.personaGroupId, ben!.personaGroupId].map((group) => readFaceAddressSecret(group)));
  expect(names.every((name) => name !== null)).toBe(true);
  const personalUrls = names.map((name) => wikiLayers(name!, "daemon").personal);
  await two.dropKey(1);
  await vi.waitFor(() => {
    expect(two.vessel.backupDoor.lit(1)).toBe(false);
    expect(two.vessel.faceLife.state(1).kind).not.toBe("closing");
  }, { timeout: 60_000 });
  const path = join(two.root, "hearth", "vessel", "social-bootstrap.json");
  const book = JSON.parse(readFileSync(path, "utf8")) as { entries: Record<string, { text: string }> };
  const first = personaBagIdFor(ana!.personaGroupId), second = personaBagIdFor(ben!.personaGroupId);
  expect(book.entries[first]!.text).not.toBe(book.entries[second]!.text);
  const firstUrl = book.entries[first]!.text, secondUrl = book.entries[second]!.text;
  book.entries[second]!.text = firstUrl;
  writeFileSync(path, `${JSON.stringify(book, null, 2)}\n`);
  await two.openKeys();
  setMountedFace(1);
  const answer = await two.vessel.wearMounted();
  expect(answer).toMatchObject({ turned: true });
  const nym = `handle-${"d".repeat(64)}`;
  const placed = await two.place("circle-add", { face: 1, nym, circle: "following" });
  expect(placed).toContain('"status":"done"');
  const copy = mkdtempSync(join(tmpdir(), "circle-plane-copy-"));
  try {
    await two.restand(() => {
      cpSync(join(two.root, "hearth", "vessel"), copy, { recursive: true, filter: (from) => !statSync(from, { throwIfNoEntry: false })?.isSocket() && !from.endsWith(".tmp") });
      book.entries[second]!.text = secondUrl;
      writeFileSync(path, `${JSON.stringify(book, null, 2)}\n`);
    });
    const results = [];
    for (const [face, url] of [[0, firstUrl], [1, secondUrl]] as const) {
      const doc = await ownedStore(copy, await vesselPlace(), async (repo) => {
        const anchors = (await loadIdentityAnchors(face))!, seed = (await loadFaceAtom(face))!;
        await homesOf(repo).light(faceAtomKeyFromSeed(seed, anchors.personaGroupId).key, seed, anchors.personaGroupId);
        return docAtRest(repo, url);
      });
      results.push({ face, found: doc !== null, includesNym: JSON.stringify(doc).includes(nym) });
    }
    const personal = [];
    for (const face of [0, 1]) {
      const doc = await ownedStore(copy, await vesselPlace(), async (repo) => {
        const anchors = (await loadIdentityAnchors(face))!, seed = (await loadFaceAtom(face))!;
        await homesOf(repo).light(faceAtomKeyFromSeed(seed, anchors.personaGroupId).key, seed, anchors.personaGroupId);
        return docAtRest(repo, personalUrls[face]!);
      });
      personal.push({ face, found: doc !== null, includesNym: JSON.stringify(doc).includes(nym) });
    }
    writeFileSync("/tmp/ahi-circle-result.json", JSON.stringify({ placement: JSON.parse(placed), planes: results, personal }));
    expect(results, "no persona plane holds the circle, the other face's least of all").toEqual([{ face: 0, found: true, includesNym: false }, { face: 1, found: true, includesNym: false }]);
    expect(personal, "the circle rests with the face that asked").toEqual([{ face: 0, found: true, includesNym: false }, { face: 1, found: true, includesNym: true }]);
  } finally { rmSync(copy, { recursive: true, force: true }); }
});
