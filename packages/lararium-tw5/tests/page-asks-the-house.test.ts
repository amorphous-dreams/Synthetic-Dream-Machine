/** A page's wiki that holds no command card sends the word to the house as spoken; every other refusal stays the page's own (`page-stand`). */
import { describe, expect, test } from "vitest";
import { seatStockPage } from "../src/page-stand.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const API = "lar:///ha.ka.ba/lares/api";
const carrier = (bearing: string, word: string, tags: string) => [
  { title: `lar:///${bearing}`, tags, text: `! ${bearing} ~ a test act`, role: "a test act" },
  { title: `lar:///${bearing}#/skins`, text: `<<has entity=\`skin\` name=\`cli\` params=\`spells/[[lares ${word}]] grammar/call ~ the terminal\`>>` },
  { title: `lar:///${bearing}#/takes`, text: "" },
];

async function page(answers: (word: string) => object) {
  const { $tw } = await bootTestWiki({ tiddlers: carrier("test.ghost.answers", "ghost", "") }) as unknown as { $tw: { lares: { call(word: string, params?: object): Promise<unknown> } } };
  const heard: unknown[] = [];
  const seated = seatStockPage({ tw: $tw, here: "daemon", unkept: () => [], onRested: () => () => {},
    call: async (word, params) => { heard.push([word, params]); return answers(word) as never; } });
  return { call: $tw.lares.call, heard, seated };
}

describe.skipIf(!!wikiSkip)(`a page's call${skipNote}`, () => {
  test("RED a word the page's wiki spells nowhere runs at the house, once, as spoken", async () => {
    const p = await page(() => ({ status: "answered", answer: { human: "read" } }));
    expect(await p.call("get", { title: `${API}/x` })).toEqual({ human: "read" });
    expect(p.heard).toEqual([["get", { title: `${API}/x` }]]);
    p.seated.close();
  });

  test("RED a whole address whose card this wiki lacks runs at the house too, as spoken", async () => {
    const p = await page(() => ({ status: "answered", answer: { human: "made" } }));
    expect(await p.call("lar:///engine.place.makes", { title: "garden:lar:///", create: "true" })).toEqual({ human: "made" });
    expect(p.heard).toEqual([["lar:///engine.place.makes", { title: "garden:lar:///", create: "true" }]]);
    await expect(p.call("lar:///test.ghost.answers")).rejects.toMatchObject({ reason: "act-unlisted" });
    expect(p.heard).toHaveLength(1);
    p.seated.close();
  });

  test("RED the house's own refusal reaches the caller by name, and a word this wiki refuses for another reason never leaves", async () => {
    const p = await page(() => ({ status: "refused", reason: "call-unrouted", detail: "nobody spells it" }));
    await expect(p.call("nonesuch")).rejects.toMatchObject({ reason: "call-unrouted", message: expect.stringContaining("nobody spells it") });
    expect(p.heard).toHaveLength(1);
    await expect(p.call("ghost")).rejects.toMatchObject({ reason: "act-unlisted" });
    expect(p.heard).toHaveLength(1);
    p.seated.close();
  });
});
