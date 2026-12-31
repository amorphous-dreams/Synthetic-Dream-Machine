/**
 * A GUEST'S LEAVE DRAWS ITS OWN PAGE: every surface reads one text, a switch reaches the act as a plain yes, and the vessel's wiki
 * list says which wikis another face shared and whose share ended.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { makeWikiRenderReactor } from "../src/index.js";
import { makersNamed } from "../src/shared-wikis.js";
import { callRig, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const LEAVES = "lar:///engine.wiki.leaves", LAYERS = "lar:///engine.layer.reads", MAKER = "k7Qm2xPzAbCdEf";

describe.skipIf(wikiSkip)(`a guest leaves a shared wiki, drawn${skipNote}`, () => {
  let r: CallRig, answer: Record<string, unknown> = {};
  const asked: Array<Record<string, unknown>> = [];
  beforeAll(async () => {
    r = await callRig({ cards: [LEAVES, LAYERS] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("leave-wiki", async (args) => {
      asked.push({ ...args });
      if (answer["refuses"]) throw new VerbRefusal("own-wiki", "own-wiki: this face made it");
      return answer;
    });
    r.table.register("wiki-survey", async () => ({
      catalog: { wikis: [
        { slug: "mine", uri: "lar:///r/mine", automergeUrl: null, kind: "user" },
        { slug: "garden-x1", word: "garden", maker: MAKER, handed: true, uri: "lar:///r/garden-x1", automergeUrl: null, kind: "user" },
        { slug: "shed-x2", word: "shed", maker: MAKER, handed: true, ended: true, uri: "lar:///r/shed-x2", automergeUrl: null, kind: "user" },
      ] },
      activation: { active: [], held: [], activationCap: 4, holdBudget: 3 }, residency: { pinned: [], wela: [], anuCount: 0, hotCap: 8 },
    }));
  });
  const lines = async (params: Record<string, unknown>, surface = "cli", card = LEAVES) => String((await r.on(surface, card, params))["human"]).split("\n");

  test("a leave names the wiki by its maker's word, says the words saved there stay, and names the way back", async () => {
    answer = { slug: "garden-x1", word: "garden", status: "left", ownWords: true };
    const drawn = await lines({ slug: "garden" });
    expect(drawn).toEqual(["garden left your list", "  the words you saved there stay where they rest", "  the same act with back=true brings it back"]);
    for (const surface of ["mcp", "tw5", "console"]) expect(await lines({ slug: "garden" }, surface), surface).toEqual(drawn);
    expect(asked.at(-1)).toEqual({ slug: "garden" });
    answer = { ...answer, status: "already-left", ownWords: false };
    expect(await lines({ slug: "garden" })).toEqual(["garden had left your list before; nothing moved", "  the same act with back=true brings it back"]);
  });

  test("a return says what opens now; a wiki never left says so", async () => {
    answer = { slug: "garden-x1", word: "garden", status: "back", ownWords: true };
    expect(await lines({ slug: "garden", back: "true" })).toEqual(["garden stands on your list again, open on your own words; its maker's pages follow at the next landing of the share"]);
    expect(asked.at(-1), "the terminal's word reaches the act as a plain yes").toEqual({ slug: "garden", back: true });
    answer = { ...answer, ownWords: false };
    expect(await lines({ slug: "garden", back: true }, "mcp")).toEqual(["garden comes back at the next landing of the share"]);
    answer = { ...answer, status: "not-left" };
    expect(await lines({ slug: "garden", back: true })).toEqual(["garden never left your list; nothing moved"]);
  });

  test("the list draws each wiki left, its maker and its own address; an empty list says none; a refusal rides out under its name", async () => {
    answer = { left: [{ slug: "garden-x1", word: "garden", maker: MAKER }, { slug: "tw5-docs", word: "tw5-docs", maker: null }] };
    expect(await lines({ list: "true" })).toEqual(["wikis this face left (2):", "  garden (shared by k7Qm2xPz)  as lar://garden-x1/", "  tw5-docs"]);
    expect(asked.at(-1)).toEqual({ list: true });
    answer = { left: [] };
    expect(await lines({ list: true }, "mcp")).toEqual(["wikis this face left (0):", "  (none)"]);
    answer = { refuses: true };
    await expect(r.on("cli", LEAVES, { slug: "mine" })).rejects.toThrow("own-wiki");
  });

  test("RED: a maker this house knows reads by name on both lists, with the address a person types", async () => {
    const words = [{ owner: "ben", slug: "garden", space: "garden-x1", maker: true as const }, { owner: "kitchen", slug: "garden", space: "garden-x1" }];
    const named = makersNamed({ left: [{ slug: "garden-x1", word: "garden", maker: MAKER }, { slug: "shed-x2", word: "shed", maker: MAKER }] }, words);
    answer = named;
    expect(await lines({ list: "true" })).toEqual(["wikis this face left (2):", "  garden (shared by ben)  as lar://ben@garden/", "  shed (shared by k7Qm2xPz)  as lar://shed-x2/"]);
    expect(makersNamed({ catalog: { wikis: [{ slug: "garden-x1", word: "garden", maker: MAKER }, { slug: "mine" }], more: 1 } }, words)).toEqual({ catalog: { wikis: [{ slug: "garden-x1", word: "garden", maker: MAKER, by: "ben", at: "lar://ben@garden/" }, { slug: "mine" }], more: 1 } });
    const other = { titles: ["x"] };
    expect(makersNamed(other, words), "an answer that lists no wiki passes untouched").toBe(other);
  });

  test("the wiki list says who shared a wiki, and who ended one that stands on this face's own words", async () => {
    expect((await lines({}, "cli", LAYERS)).filter((line) => /^ {2}(mine|garden|shed)/.test(line))).toEqual([
      "  mine (user) lar:///r/mine",
      "  garden (shared by k7Qm2xPz) lar:///r/garden-x1",
      "  shed (k7Qm2xPz ended the share; your own words stay) lar:///r/shed-x2",
    ]);
  });
});
