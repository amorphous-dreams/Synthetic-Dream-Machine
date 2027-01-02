/** Each open face reads its own wikis while the herm keeps its own pages. */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
const page = "ha.ka.ba/memory/face-marker";
const anaWord = "ana keeps the amber lantern";
const benWord = "ben keeps the blue lantern";
const lands = async (answer: Promise<string>): Promise<string> => {
  const line = await answer;
  expect(line, line.slice(0, 800)).toContain('"status":"done"');
  return line;
};
const list = (face: number): Promise<string> => two.place("list-wikis", { face });
const read = (face: number, wiki: string): Promise<string> => two.call({ title: "lar://" + wiki + "/" + page }, "get", face);
const put = (face: number, wiki: string, text: string): Promise<string> => lands(two.call({ title: "lar://" + wiki + "/" + page, text }, "put", face));
const make = async (face: number, word: string): Promise<void> => {
  await two.wear(face);
  const answer = await two.place("init-wiki", { slug: word });
  expect(answer, answer.slice(0, 800)).toContain('"status":"minted"');
};

beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]));
});
afterAll(async () => { await two?.close(); });

test("the two faces stand open with nobody seated", () => {
  expect(two.vessel.mountOrdinal()).toBeNull();
});

test("C1 Ana sees her wiki and page; Ben sees neither", async () => {
  await make(0, "ana-garden");
  await put(0, "ana-garden", anaWord);
  expect(await list(0)).toContain("ana-garden");
  expect(await read(0, "ana-garden")).toContain(anaWord);
  expect(await list(1)).not.toContain("ana-garden");
  expect(await read(1, "ana-garden")).not.toContain(anaWord);
});

test("C2 Ben names his face while Ana wears; Ana sees neither wiki nor page", async () => {
  await make(1, "ben-garden");
  await two.wear(0);
  await put(1, "ben-garden", benWord);
  expect(await list(1)).toContain("ben-garden");
  expect(await read(1, "ben-garden")).toContain(benWord);
  expect(await list(0)).not.toContain("ben-garden");
  expect(await read(0, "ben-garden")).not.toContain(benWord);
});

test("C3 each face reads its own page under the same wiki word", async () => {
  await make(0, "shared-word");
  await put(0, "shared-word", anaWord);
  await make(1, "shared-word");
  await put(1, "shared-word", benWord);
  const ana = await read(0, "shared-word"), ben = await read(1, "shared-word");
  expect(ana).toContain(anaWord); expect(ana).not.toContain(benWord);
  expect(ben).toContain(benWord); expect(ben).not.toContain(anaWord);
});

test("C4 wearing Ben and Ana preserves both lists and pages", async () => {
  const wikis = async (face: number): Promise<unknown> => {
    const line = JSON.parse(await list(face));
    expect(line.results.summary.ok).toBe(true);
    return line.results.summary.output.wikis;
  };
  const before = await Promise.all([wikis(0), wikis(1)]);
  await two.wear(1); await two.wear(0);
  expect(await Promise.all([wikis(0), wikis(1)])).toEqual(before);
  expect(await read(0, "ana-garden")).toContain(anaWord);
  expect(await read(1, "ana-garden")).not.toContain(anaWord);
  expect(await read(1, "ben-garden")).toContain(benWord);
  expect(await read(0, "ben-garden")).not.toContain(benWord);
  expect(await read(0, "shared-word")).toContain(anaWord);
  expect(await read(1, "shared-word")).toContain(benWord);
});

test("H1 the herm does not answer with Ana's daemon page", async () => {
  const title = "lar:///" + page;
  await lands(two.call({ title, text: anaWord }, "put", 0));
  expect(await two.call({ title }, "get", 0)).toContain(anaWord);
  const answer = await two.call({ title: "lar://herm/" + page }, "get", 0);
  expect(answer).not.toContain(anaWord);
  const output = JSON.parse(answer).results.summary.output;
  expect(output.tiddler).toBeNull();
  expect(output.miss.kind).toBe("nothing-here");
});
