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
