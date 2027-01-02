/**
 * A WIRE FIRES FOR THE FACE WHOSE WIKI HOLDS IT. Ana wears the house and Ben's face stands open beside hers. A wire in Ben's wiki lands
 * its message in Ben's own daemon wiki, answered, and Ana's holds none of it.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const STREAM = "ha.ka.ba/shrine/spirit/kite/papalohe.flows.live", SHRINE = "lar:///ha.ka.ba/shrine/spirit/kite";
const WIRE = `<<~ papalohe from=\`lar:///${STREAM}\` to=\`lar://default/ha.ka.ba/shrine/spirit/kite\` listenable=\`moved\` subscribable=\`fold\`>>`;
let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

const put = async (title: string, text: string, face: number): Promise<void> => {
  const said = await two.call({ title, text, create: true }, "put", face);
  expect(said, title).toContain('"status":"done"');
};
/** The messages that rest in a face's own daemon wiki, by title. */
const arrived = async (face: number): Promise<readonly string[]> => {
  const said = await two.call({ title: "lar:///", filter: `[prefix[${SHRINE}/msg/]has[answered]]` }, "get", face);
  return (JSON.parse(said) as { results: { summary: { output: { titles: string[] } } } }).results.summary.output.titles;
};

test("Ben's wire crosses as Ben while Ana wears the house", async () => {
  await two.wear(1);
  expect(await two.place("init-wiki", { slug: "orchard" })).toContain('"status":"minted"');
  await two.wear(0);
  await put("lar://orchard/ha.ka.ba/lararium/wires/kite-moves", WIRE, 1);
  await put(`lar://orchard/${STREAM}`, "the kite rose", 1);
  // barrier: the message's own answer, which its arrival in Ben's wiki writes.
  await vi.waitFor(async () => { expect(await arrived(1)).toHaveLength(1); }, { timeout: 0x7fffffff, interval: 500 });
  expect(await arrived(0), "Ana's own wiki holds no message of Ben's").toEqual([]);
});
