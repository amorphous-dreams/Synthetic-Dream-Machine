/** A WIKI'S MEMES: the listing names every one a reader would open, once; a projection renders the one the listing names. */
import { describe, expect, test } from "vitest";
import { bagUri } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MEME_LIST_PAGE } from "../src/meme-verbs.js";
import { placeMeme, wikiMemeSink } from "../src/place-meme.js";
import { boundOutcomeOutput } from "../src/verb-vm.js";
import { DAEMON, MEME, SECRET, everywhere, houseRig, memeText, stranger, type Answer, type Cap } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const SHELF = bagUri("shelf"), GARDEN = bagUri("garden");
const layerOf = (kind: "personal" | "working"): string => wikiSlotUri("garden", kind);
type House = Awaited<ReturnType<typeof houseRig>>;
const house = (): Promise<House> => houseRig({ stacks: { daemon: [SHELF], garden: [GARDEN, bagUri("away")] }, registers: [SHELF, GARDEN] });
const at = (n: number): string => `lar:///t/many/${String(n).padStart(4, "0")}`;
const uris = (page: Answer): string[] => page["roots"].map((root: Answer) => root["uri"]);

describe.skipIf(wikiSkip)(`the listing${skipNote}`, () => {
  /** Each seat a listing reads, and how a meme comes to rest there. */
  const SEATS: Array<[string, Record<string, unknown>, (h: House, uri: string) => Promise<unknown>]> = [
    ["the worn wiki", {}, (h, uri) => placeMeme({ uri, text: memeText(["a"], undefined, uri) }, wikiMemeSink(h.wiki))],
    ["one bag", { bag: "shelf" }, (h, uri) => h.lay(SHELF, ["a"], uri)],
    ["a named wiki", { recipe: "garden" }, (h, uri) => h.lay(GARDEN, ["a"], uri)],
  ];

  test.each(SEATS)("of %s names every root once, page by page, with the base a writer hands back; a plain page never lists", async (_seat, ask, lay) => {
    const h = await house();
    for (let n = 0; n < 5; n++) await lay(h, at(n));
    await (await h.store(SHELF)).put({ tiddler: { title: "plain", text: "prose" } }, h.ORIGIN);
    const seen: string[] = [];
    for (let after: string | null = null, pages = 1; ; pages++) {
      const page = await h.list({ ...ask, limit: 2, ...(after ? { after } : {}) });
      seen.push(...uris(page));
      after = page["next"];
      if (after === null) { expect(pages).toBe(3); break; }
      expect(after).toBe(seen.at(-1));
    }
    expect(seen).toEqual([0, 1, 2, 3, 4].map(at));
    const [first] = (await h.list({ ...ask, tree: true, limit: 1 }))["roots"];
    expect(first).toMatchObject({ uri: at(0), canonicalHash: expect.stringMatching(/^sha256:/), slots: [{ slot: "#/a", uri: `${at(0)}#/a`, slots: [] }] });
  });

  test("no page outgrows what an answer carries, whatever limit the ask names", async () => {
    const h = await house();
    for (let n = 0; n <= MEME_LIST_PAGE; n++) await placeMeme({ uri: at(n), text: memeText(["a"], undefined, at(n)) }, wikiMemeSink(h.wiki));
    for (const limit of [undefined, 10_000, "10000", 0]) {
      const page = await h.list({ limit });
      expect([uris(page).length, page["next"]]).toEqual([MEME_LIST_PAGE, at(MEME_LIST_PAGE - 1)]);
      expect(boundOutcomeOutput(page)["roots"]).toEqual(page["roots"]);
    }
  });

  test("a root in a layer the reader may not read refuses by name; an unreadable layer that answers no root asks nothing, and an unreached one is named", async () => {
    const h = await house();
    await h.lay(GARDEN, ["a"]);
    await h.store(layerOf("personal"));
    const but = (closed: string): Cap => async (_access, bag) => (bag === closed ? { ok: false, reason: "no" } : { ok: true });
    expect(await h.list({ recipe: "garden" }, but(layerOf("personal")))).toMatchObject({ roots: [{ uri: MEME, bag: GARDEN }], unreached: expect.arrayContaining([bagUri("away")]) });
    await expect(h.list({ recipe: "garden" }, but(GARDEN))).rejects.toThrow(/cap-denied: read on .*bags\/garden/);
    for (const ask of [{}, { bag: "shelf" }]) await expect(h.list(ask, stranger)).rejects.toThrow(/cap-denied: read on/);
  });

  test("a wiki stacks what its own recipe says; the floor's recipe answers where the vessel wrote none", async () => {
    const h = await houseRig({ floorStacks: { garden: [SHELF], meadow: [SHELF] }, stacks: { garden: [GARDEN] }, registers: [SHELF, GARDEN] });
    await h.lay(SHELF, ["a"], at(1));
    await h.lay(GARDEN, ["a"], at(2));
    expect([uris(await h.list({ recipe: "garden" })), uris(await h.list({ recipe: "meadow" }))]).toEqual([[at(2)], [at(1)]]);
    for (const ask of [() => h.list({ recipe: "ghost" }), () => h.project({ recipe: "ghost", uri: MEME, to: "md" })]) await expect(ask()).rejects.toThrow(/recipe "ghost" not found/);
  });
});

describe.skipIf(wikiSkip)(`a named wiki answers from its topmost layer that holds the page${skipNote}`, () => {
  const setAside = async (h: House, bag: string, how: "tombstone" | "remove"): Promise<void> => { const store = await h.store(bag); for (const title of [MEME, `${MEME}#/a`, `${MEME}#/b`]) await store[how](title, h.ORIGIN); };
  test.each<[string, (h: House) => Promise<void>, string | null, string]>([
    ["canon, where no layer above holds it", async (h) => { await h.lay(GARDEN, ["a"]); }, GARDEN, "a"],
    ["the personal layer over canon", async (h) => { await h.lay(GARDEN, ["a"]); await h.lay(layerOf("personal"), ["b"]); }, layerOf("personal"), "b"],
    ["the personal layer over the working one", async (h) => { await h.lay(layerOf("working"), ["a"]); await h.lay(layerOf("personal"), ["b"]); }, layerOf("personal"), "b"],
    ["nothing, where the working layer set it aside", async (h) => { await h.lay(GARDEN, ["a"]); await setAside(h, layerOf("working"), "tombstone"); }, null, ""],
    ["the personal layer, over a mark in canon", async (h) => { await h.lay(layerOf("personal"), ["b"]); await setAside(h, GARDEN, "tombstone"); }, layerOf("personal"), "b"],
    ["canon again, once the working copy left whole", async (h) => { await h.lay(GARDEN, ["a"]); await h.lay(layerOf("working"), ["b"]); await setAside(h, layerOf("working"), "remove"); }, GARDEN, "a"],
    ["nothing, where no layer holds it", async () => {}, null, ""],
  ])("%s", async (_what, lay, bag, slot) => {
    const h = await house();
    await lay(h);
    expect((await h.list({ recipe: "garden" }))["roots"].map((root: Answer) => [root["uri"], root["bag"]])).toEqual(bag === null ? [] : [[MEME, bag]]);
    const shown = h.project({ recipe: "garden", uri: MEME, to: "md" });
    if (bag === null) await expect(shown).rejects.toThrow(/no meme stands/);
    else expect((await shown)["text"]).toContain(`body of ${slot}`);
  });
});

describe.skipIf(wikiSkip)(`a projection${skipNote}`, () => {
  test("renders every form in the worn wiki, and markdown with its sidecar from a bag", async () => {
    const h = await house();
    await h.family("a");
    await h.lay(SHELF, ["b"]);
    for (const [to, contentType, text] of [["md", "text/markdown", "# a"], ["html", "text/html", "body of a"], ["tid", "", "title: "], ["json", "application/json", MEME]] as const) {
      expect(await h.project({ uri: MEME, to }), to).toMatchObject({ uri: MEME, to, text: expect.stringContaining(text), contentType: expect.stringContaining(contentType) });
    }
    expect(await h.project({ bag: "shelf", uri: MEME, to: "md" })).toMatchObject({ contentType: "text/markdown", text: expect.stringContaining("# b"), meta: expect.any(String) });
  });

  test("refuses by name: a form it lacks, the carrier itself, a wiki's form from a bag, a page that stands nowhere or stays home, a closed seat", async () => {
    const h = await house();
    for (const [ask, said] of [
      [{ uri: MEME, to: "docx" }, /docx.*md · html · tid · json/], [{ uri: MEME, to: "mem" }, /tiddler-get \(meme: true, aperture: "arc"\)/], [{ uri: MEME }, /args\.to/], [{ to: "md" }, /args\.uri/],
      [{ bag: "shelf", uri: MEME, to: "html" }, /anchor/], [{ bag: "shelf", uri: MEME, to: "md" }, /no meme stands under lar:\/\/\/t\/x/], [{ uri: SECRET, to: "md" }, /tiddler-withheld/],
    ] as const) await expect(h.project(ask, everywhere), JSON.stringify(ask)).rejects.toThrow(said);
    await expect(h.project({ uri: MEME, to: "md" }, stranger)).rejects.toThrow(`cap-denied: read on ${DAEMON}`);
  });
});
