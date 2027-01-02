/**
 * TWO FACES STAND LIT, NOBODY SITS, AND EACH KEEPS ITS OWN. A backup reads the keys, the circle and the device list of the face it names,
 * and a name lands on the record of the face that carries it. Meme: lar:///ha.ka.ba/lararium/mesh/custody#/the-cut
 *
 *   B1 RED each lit face's backup cuts, with that face's own root and its own circle
 *   B2 RED a name written for one face reads from that face's record; CONTROL: the other face's record holds none of it
 *   B3 RED a face that goes dark backs up no more; CONTROL: the face still lit goes on
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { cutFaceBundleBody } from "@lararium/keyhive/face-bundle-cut";
import { cutShoreHere } from "../../dist/src/cut-shore-here.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); await vi.waitFor(() => { expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]); }, { timeout: 60_000 }); });
afterAll(async () => { await two?.close(); });

const cut = (face: number) => cutFaceBundleBody({ face, door: two.vessel.backupDoor, shore: cutShoreHere("at-the-pulama") });
const said = (p: Promise<unknown>): Promise<string> => p.then(() => "CUT", (e: unknown) => (e as { reason?: string }).reason ?? String(e));

test("B1 RED: nobody sits, and each lit face's backup cuts with its own root and its own circle", async () => {
  expect(two.vessel.mountOrdinal()).toBeNull();
  const ana = await cut(0), ben = await cut(1);
  expect([ana.face.handleIndex, ben.face.handleIndex]).toEqual([0, 1]);
  expect(ana.body.rosterLine.verifyingKey).not.toBe(ben.body.rosterLine.verifyingKey);
  // No device stands set aside here, and the vessel really weighs that for each face.
  expect([await two.vessel.backupDoor.ownEdgeShadowed(0), await two.vessel.backupDoor.ownEdgeShadowed(1)]).toEqual([false, false]);
  expect([ana.body.personaGroup!.key === ben.body.personaGroup!.key, ana.body.personaGroup!.group === ben.body.personaGroup!.group]).toEqual([false, false]);
});

test("B2 RED: a name lands on the record of the face it names; CONTROL: the other face's record holds none of it", async () => {
  const plane = two.vessel.personaSelves!;
  for (const face of [0, 1]) expect(await plane.write(face, "petname", `name of ${face}`)).toMatchObject({ plane: true });
  const lines = await plane.read(), of = (face: number) => JSON.stringify(lines.filter((line) => JSON.stringify(line).includes(`name of ${face}`)));
  expect(lines).toHaveLength(2);
  for (const face of [0, 1]) { expect(of(face)).toContain(`name of ${face}`); expect(of(face)).not.toContain(`name of ${1 - face}`); }
});

test("B3 RED: a face that goes dark backs up no more; CONTROL: the face still lit goes on", async () => {
  await two.dropKey(1);
  await vi.waitFor(() => { expect(two.vessel.backupDoor.lit(1)).toBe(false); }, { timeout: 60_000 });
  // A locked face's root line stays sealed, so the cut says it reads no root and names the act that opens the face.
  expect([await said(cut(1)), await said(cut(0))]).toEqual(["face-not-held", "CUT"]);
});
