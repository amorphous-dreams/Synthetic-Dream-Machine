/**
 * A BAG ANSWERS ITS MAKER BY THE WORD SHE GAVE IT, whoever gets worn. A face makes a bag and names it; a page lands in it by that word
 * and by its address, a wiki of hers stacks it by the word, and the other face's same word reaches nothing of hers.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
const ids: string[] = [];
beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
  for (const face of [0, 1]) {
    const made = await two.place("CREATE", { face, "bag-uri": "lar:///ha.ka.ba/bags/pantry", bag: "lar:///ha.ka.ba/bags/pantry", yes: true });
    ids[face] = /lar:\/\/\/ha\.ka\.ba\/bags\/id-[a-z2-7]+/.exec(made)?.[0] ?? "";
    expect(ids[face], made.slice(0, 600)).not.toBe("");
  }
  expect(ids[0], "each face's pantry bears an address of its own").not.toBe(ids[1]);
});
afterAll(async () => { await two?.close(); });

const put = (face: number, bag: string, title: string, text: string): Promise<string> => two.call({ title, text, bag, because: "sibling-lane", create: true }, "put", face);
const get = (face: number, bag: string, title: string): Promise<string> => two.call({ title, bag }, "get", face);

test.each([[0, 1], [1, 0]])("h%i writes into the bag it made while h%i wears, by the address and by the word", async (face, other) => {
  await two.wear(other);
  const byAddress = `lar:///ha.ka.ba/jam-${face}`, byWord = `lar:///ha.ka.ba/salt-${face}`;
  expect(await put(face, ids[face]!, byAddress, `jam of h${face}`), "by its address").toContain('"status":"done"');
  expect(await get(face, ids[face]!, byAddress)).toContain(`jam of h${face}`);
  expect(await put(face, "pantry", byWord, `salt of h${face}`), "by its word").toContain('"status":"done"');
  expect(await get(face, "pantry", byWord)).toContain(`salt of h${face}`);
  expect(await get(other, "pantry", byWord), "the other face's word names its own pantry").not.toContain(`salt of h${face}`);
});

test("RED: a save that names a wiki's own canon lands nothing there, since a page reaches canon by a promotion", async () => {
  const made = await two.place("init-wiki", { face: 0, slug: "galley" }), id = /id-[a-z0-9]{20,}/.exec(made)?.[0] ?? "";
  expect(id, made.slice(0, 400)).not.toBe("");
  const canon = `lar:///ha.ka.ba/bags/${id}`, title = "lar:///ha.ka.ba/straight-to-canon";
  for (const bag of [canon, id]) {
    const said = await put(0, bag, title, "no promotion carried this");
    expect(said, said.slice(0, 700)).not.toContain('"status":"done"');
    expect(said).toContain("face-lane-holds-its-own");
  }
  expect(await two.place("where", { face: 0, tiddler: title }), "nothing landed").not.toContain(id);
});

test("a wiki stacks the bag by its maker's word, and holds no address nothing answers", async () => {
  await two.wear(1);
  expect(await two.place("init-wiki", { face: 0, slug: "kitchen" })).toContain("minted");
  const heard = await two.place("call", { face: 0, words: ["wiki", "add-bag"], params: { slug: "kitchen", "bag-uri": "pantry" }, surface: "cli", bind: true });
  expect(heard, "the word leads to the bag's own address").toContain(ids[0]!);
});

test("a bag handed over for reading alone takes no word from the face that reads it", async () => {
  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await two.place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line).slice(0, 800));
    return line.results?.summary?.output ?? line.output ?? {};
  };
  const keys: string[] = [];
  for (const face of [1, 0]) { await two.wear(face); await ask("init-wiki", { slug: "larder" }); keys[face] = String((await ask("share-list", { slug: "larder" }))["maker"]); }
  await ask("share-set", { slug: "pantry", kind: "bag", owner: keys[0], read: keys[1], write: "", handle: "pantry" });
  const landed = await ask("share-apply", { faces: [0, 1].map((handleIndex) => ({ handleIndex, petname: ["ana", "ben"][handleIndex], key: keys[handleIndex] })) });
  expect(landed, JSON.stringify(landed)).toMatchObject({ pending: 0 });
  const title = "lar:///ha.ka.ba/jam-0";
  await vi.waitFor(async () => expect(await get(1, ids[0]!, title), "the reader reads it").toContain("jam of h0"), { timeout: 30_000 });
  const said = await put(1, ids[0]!, "lar:///ha.ka.ba/reader-writes", "a reader's word");
  expect(said, said.slice(0, 700)).not.toContain('"status":"done"');
  expect(said).toMatch(/cap-denied|read-only|edit on/);
  expect(await get(0, ids[0]!, "lar:///ha.ka.ba/reader-writes")).not.toContain("a reader's word");
  expect(await put(0, ids[0]!, "lar:///ha.ka.ba/maker-writes", "the maker's word")).toContain('"status":"done"');
});
