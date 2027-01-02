/**
 * a-face-lists-its-own-memes — THE FAMILY LISTING ANSWERS THE FACE THAT ASKS, over the whole wiki it names.
 *
 * Every open face runs in an island of its own, so a listing with no bag reaches the asking face's own daemon wiki or the
 * wiki it names; a bag beside the wiki lists that one layer.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

const ANA = 0, BEN = 1, MEME = "text/memetic-wikitext+tiddlywiki";
const writes = async (title: string): Promise<void> => {
  const said = await two.call({ title, text: "! a page\n\nits words", create: true, fields: { type: MEME } }, "put");
  expect(said, said).toContain('"status":"done"');
};
/** The addresses a listing names over every page it holds, or the refusal it gives. */
const lists = async (args: Record<string, unknown>): Promise<readonly string[] | string> => {
  const roots: string[] = [];
  for (let after: string | undefined; ;) {
    const said = await two.call({ meme: true, ...args, ...(after !== undefined && { after }) });
    if (!said.includes('"status":"done"')) return said;
    roots.push(...[...said.matchAll(/\\?"uri\\?":\\?"(lar:[^"\\]+)/g)].map((hit) => hit[1]!));
    const next = /\\?"next\\?":\\?"(lar:[^"\\]+)/.exec(said)?.[1];
    if (next === undefined || next === after) return roots;
    after = next;
  }
};
const HERS = "lar:///ha.ka.ba/notes/ana-keeps", HIS = "lar:///ha.ka.ba/notes/ben-keeps", SPROUT = "ha.ka.ba/notes/a-sprout";

beforeAll(async () => {
  await two.wear(BEN); await writes(HIS);
  await two.wear(ANA); await writes(HERS);
  const made = await two.call({ title: "garden:lar:///", create: true }, "put");
  expect(made, made).toContain('"status":"done"');
  await writes(`lar://garden/${SPROUT}`);
});

test("her own wiki, by its address and by its one layer, lists what she wrote and none of his", async () => {
  for (const args of [{ title: "lar:///" }, { title: "lar:///", bag: "working" }]) {
    const said = await lists(args);
    expect(said, JSON.stringify(args)).toContain(HERS);
    expect(said, JSON.stringify(args)).not.toContain(HIS);
  }
});

test("a wiki she made lists its own pages, whole and by its one layer", async () => {
  for (const args of [{ title: "lar://garden/" }, { title: "lar://garden/", bag: "working" }]) expect(await lists(args), JSON.stringify(args)).toContain(`lar:///${SPROUT}`);
});
