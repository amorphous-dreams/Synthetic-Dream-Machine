import { describe, expect, it } from "vitest";
import { bookReader } from "@lararium/mesh/book-reader";
import { nameThing, type Page } from "@lararium/mesh/place-book";
import { mintFace, mintThing } from "@lararium/mesh/thing-id";
import { answerWikiIslandAsks, WHERE_LEADS, WHO_SIGNS } from "@lararium/mesh/repo-wear";
import { standCallRoad, type CallAsker, type CallRoadPorts } from "../src/wiki-call-road.js";

/** A road whose one wiki asks its vessel `asks` while the call runs there, and hands back what it heard. */
function house(ask: (call: string) => Promise<unknown>) {
  const repo = {}, outside: string[] = [];
  const ports = {
    repo, composite: {}, gate: { settled: async () => {}, admitRouted: () => {} }, verifier: () => null,
    grants: { grantOf: async (wiki: string) => ({ wiki, place: { bags: {} } }) },
    house: { get: () => undefined, has: () => false }, asksItself: () => false, wikiAt: async () => ({ slug: "garden" }),
    place: async ({ grant }: { readonly grant: { readonly ask?: { readonly call?: string } } }) => ({ heard: await ask(grant.ask!.call!) }),
    wake: async () => {}, leave: async () => ({}), faceAt: () => null, census: async () => ({}),
    rest: async (verb: string) => { outside.push(verb); throw new Error(`no-verb: ${verb}`); },
    names: { ownFace: () => false, faceRealms: () => ({}), visits: () => ({ self: 0, lit: { wren: 1 }, dark: [], whoOf: (id: string, wiki: string) => id === "abcdefabcdef" && wiki === "garden" ? "wren" : null }) },
    bookOf: async ({ presenter }: CallAsker) => (presenter === who.presenter ? { names: bookReader({ mine: { titles: () => pages.keys(), page: (title) => pages.get(title) } }), waits: false } : presenter === joining.presenter ? { names: bookReader({ mine: null }), waits: true } : null),
  } as unknown as CallRoadPorts;
  return { repo, road: standCallRoad(ports), outside };
}
/** One ask over the island's own channel, as its thread sends it. */
const askOver = (repo: object, call: string, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => new Promise((done) => {
  let hear: (msg: unknown) => void = () => {};
  answerWikiIslandAsks({ post: (msg) => done(msg as Record<string, unknown>), listen: (cb) => { hear = cb; return () => {}; } }, repo);
  hear({ type: "wiki:call-ask", requestId: "one", call, verb, args });
});
const who: CallAsker = { presenter: `0x${"aa".repeat(32)}` }, joining: CallAsker = { presenter: `0x${"bb".repeat(32)}` }, other: CallAsker = { presenter: `0x${"cc".repeat(32)}` };
const me = mintFace(), plot = mintThing(me.id), GARDEN = plot.id, pages = new Map<string, Page>([nameThing({ ...me, word: "ana", names: "face" }), nameThing({ ...plot, word: "plot", names: "wiki" })].map((page) => [page.title, page]));

describe("a running call asks where a word leads", () => {
  const asks = async (as: CallAsker, args: Record<string, unknown>) => {
    let repo: object = {};
    const h = house((call) => askOver(repo, call, WHERE_LEADS, args));
    repo = h.repo;
    return (await h.road.call(as, "garden", {}) as { readonly heard: unknown }).heard;
  };
  it("reads the book of the face whose call runs, whatever face the question names", async () => {
    expect(await asks(who, { wiki: "plot" })).toMatchObject({ result: { ids: [GARDEN] } });
    expect(await asks(other, { wiki: "plot", presenter: who.presenter, face: 0 })).toMatchObject({ result: { ids: [] } });
  });
  it("keeps a word nobody wears apart from a book still on its way", async () => {
    expect(await asks(who, { wiki: "orchard" })).toMatchObject({ result: { ids: [] } }); expect(JSON.stringify(await asks(who, { wiki: "orchard" }))).not.toContain("waits");
    expect(await asks(joining, { wiki: "plot" })).toMatchObject({ result: { ids: [], waits: true } });
  });
  it("answers no door that runs it by name", async () => {
    const h = house(async () => null);
    await expect(h.road.run(who, WHERE_LEADS, { wiki: "plot" })).rejects.toThrow(/no-verb/);
  });
});

describe("a running call asks who signs by an id", () => {
  it("hears the open face's pet name, and null beside another wiki", async () => {
    let repo: object = {};
    const h = house(async (call) => [await askOver(repo, call, WHO_SIGNS, { id: "abcdefabcdef", wiki: "garden" }), await askOver(repo, call, WHO_SIGNS, { id: "abcdefabcdef", wiki: "choir" })]);
    repo = h.repo;
    const { heard } = await h.road.call(who, "garden", {}) as { readonly heard: readonly unknown[] };
    expect(heard).toMatchObject([{ result: { name: "wren" } }, { result: { name: null } }]);
  });
  it("answers no call that ended, and no door that runs a verb by name", async () => {
    let kept = "";
    const h = house(async (call) => { kept = call; return null; });
    await h.road.call(who, "garden", {});
    expect(JSON.stringify(await askOver(h.repo, kept, WHO_SIGNS, { id: "abcdefabcdef", wiki: "garden" }))).toContain("call-closed");
    await expect(h.road.run(who, WHO_SIGNS, { id: "abcdefabcdef", wiki: "garden" })).rejects.toThrow(/no-verb/);
    expect(h.outside).toEqual([WHO_SIGNS]);
  });
});

describe("an act hears which page asked", () => {
  /** A road over a house that holds one verb, which answers the page its context names. */
  const pages = () => standCallRoad({
    repo: {}, composite: {}, gate: { settled: async () => {}, admitRouted: () => {} }, verifier: () => null, grants: {}, asksItself: () => false,
    house: { get: () => async (_args: unknown, context: { readonly page?: string }) => ({ page: context.page ?? null }), has: () => true },
  } as unknown as CallRoadPorts);
  it("names the page of the asker, and none where no page asked", async () => {
    expect(await pages().run({ ...who, page: "tab-b" }, "face-publish", {})).toEqual({ page: "tab-b" });
    expect(await pages().run(who, "face-publish", {})).toEqual({ page: null });
  });
  it("takes no page off the arguments", async () => {
    expect(await pages().run(who, "face-publish", { page: "tab-b" })).toEqual({ page: null });
  });
});
