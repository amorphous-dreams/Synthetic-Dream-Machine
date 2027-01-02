/** Each carrier load belongs to the face that asked, independently of the worn face. */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
});
afterAll(async () => { await two?.close(); });

test.each([0, 1])("LOAD from h%i writes only that face's working layer", async (face) => {
  const other = 1 - face;
  await two.wear(other);
  const title = `lar:///ha.ka.ba/memory/load-for-face-${face}`;
  const body = `carrier for h${face}`;
  const answer = await two.place("LOAD", {
    face, "source-uri": `face-${face}.txt`, "to-bag": wikiSlotUri("daemon", "working"), "change-id": `load-h${face}`,
    carriers: [{ title, text: body }],
  });
  expect(answer, `LOAD h${face}`).toContain('"status":"done"');
  expect(await two.call({ title }, "get", face)).toContain(body);
  expect(await two.call({ title }, "get", other)).not.toContain(body);
});

test.each([0, 1])("h%i finds and drafts its own page, and the other face finds none", async (face) => {
  const other = 1 - face, title = `lar:///ha.ka.ba/memory/load-for-face-${face}`;
  const bag = wikiSlotUri("daemon", "working");
  expect(await two.place("where", { face, tiddler: title }), `where h${face}`).toContain(bag);
  expect(await two.place("where", { face: other, tiddler: title }), `where h${other}`).not.toContain(bag);
// A page lifts out of the personal layer into the working one, where edits show.
  const resting = `lar:///ha.ka.ba/memory/rests-for-face-${face}`;
  expect(await two.place("LOAD", { face, "source-uri": "rests.txt", "to-bag": wikiSlotUri("daemon", "personal"), "change-id": `rests-h${face}`, carriers: [{ title: resting, text: "lifted" }] }), `LOAD personal h${face}`).toContain('"status":"done"');
  expect(await two.place("draft", { face, tiddler: resting }), `draft h${face}`).toContain('"status":"drafted"');
  // The wiki writes in an island of its own, so the house reads the lifted page as it arrives.
  await vi.waitFor(async () => expect(await two.place("where", { face, tiddler: resting }), `where after h${face}`).toContain(bag), { timeout: 60_000 });
  expect(await two.place("where", { face: other, tiddler: resting }), `where after h${other}`).not.toContain(bag);
});
