/**
 * A FACE LIT AGAIN READS ITS OWN WIKIS AS THEY STAND NOW. Ana goes dark beside Ben, lights again and founds a wiki: the house's word for it
 * reaches her at once, with no turn of the seat between.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });
const found = async (slug: string): Promise<string> => {
  expect(await two.place("init-wiki", { slug })).toContain('"status":"minted"');
  return two.call({ title: `lar://${slug}/#Pear`, text: `${slug} words` }, "put");
};

test("a wiki founded after a dark and a light answers by its name", async () => {
  await two.wear(0);
  expect(await found("orchard")).toContain('"rested":true');
  await two.wear(1);
  await two.vessel.dropFace(0); two.vessel.releaseFace(0);
  expect(await two.vessel.lightFace(0)).toBe("lit");
  await two.wear(0);
  expect(await found("meadow")).toContain('"rested":true');
  expect(await two.call({ title: "lar://orchard/#Pear" })).toContain("orchard words");
});
