/** A `bag=` CALL REACHES ONE STORE: the document the vessel's registry, its realm or the wiki's own stack names, or none by name. */
import { describe, expect, test } from "vitest";
import { carrierHashOf } from "@lararium/mesh/carrier-form";
import { bagUri, CATALOG_DOC_URI } from "@lararium/mesh/lar-uris";
import { overrideBaseOf } from "@lararium/mesh/override-base";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { recomposeMeme } from "../src/meme-project.js";
import { DAEMON, MEME, OWN_REALM, everywhere, houseRig, memeText, stranger, writer, type Pin } from "./door-rig.js";
import { houseCarrier, skipNote, wikiSkip } from "./test-wiki.js";

const SHELF = bagUri("shelf"), BOOK = bagUri("book"), GARDEN = bagUri("garden");
const CUSTODY = { because: "custody" }, LAW = "lar:///ha.ka.ba/lares/api/pono/affordance";

describe.skipIf(wikiSkip)(`a bag the vessel registers${skipNote}`, () => {
  test("takes a whole carrier with no layer of it mounted, and hands it back byte for byte", async () => {
    const h = await houseRig({ stacks: { daemon: [SHELF] }, registers: [SHELF] });
    expect(await h.put({ ...CUSTODY, bag: "shelf", title: LAW, text: houseCarrier(LAW) }, everywhere)).toMatchObject({ decision: "put", bag: SHELF });
    expect((await h.get({ bag: "shelf", title: LAW, meme: true, aperture: "arc" }))["meme"].text).toBe(houseCarrier(LAW));
    const rested = new Map((await Promise.all((await (await h.store(SHELF)).listVisible()).map(async (title) => [title, (await (await h.store(SHELF)).get(title))!.tiddler] as const))));
    expect(recomposeMeme({ getTiddler: (title: string) => (rested.has(title) ? { fields: rested.get(title) } : undefined) } as never, LAW), "the same bytes the layer carries").toBe(houseCarrier(LAW));
    expect(h.stands(LAW), "the wiki holds none of it").toBe(false);
    await expect(h.get({ bag: "shelf", title: LAW }, stranger)).rejects.toThrow(/cap-denied: read on/);
  });

  test("a bag nothing registers, the catalog and house canon take no write; a bag this wiki lacks names the wikis that stack it", async () => {
    const h = await houseRig({ stacks: { daemon: [SHELF, CATALOG_DOC_URI, bagUri("lararium")], garden: [BOOK] }, registers: [bagUri("lararium"), BOOK] });
    const put = (bag: string) => h.put({ ...CUSTODY, bag, title: "x", text: "y" }, everywhere);
    await expect(put(SHELF)).rejects.toThrow(/holds no writable layer/);
    await expect(put(bagUri("lararium")), "canon names the road an edit takes").rejects.toThrow(/canon-rests-in-git.*lares meme offer <uri> bag=lararium/);
    for (const write of [() => put(CATALOG_DOC_URI), () => h.del({ ...CUSTODY, bag: CATALOG_DOC_URI, title: wikiSlotUri("garden", "working") }, everywhere)]) await expect(write()).rejects.toMatchObject({ reason: "catalog-read-only" });
    await expect(h.get({ bag: "shelf", title: "x" })).rejects.toThrow(/neither mounts nor reaches/);
    for (const ask of [() => put(BOOK), () => h.get({ bag: BOOK, title: "x" }), () => h.list({ bag: BOOK })]) await expect(ask()).rejects.toMatchObject({ reason: "wiki-layer-unstacked", message: expect.stringContaining("lar://garden/") });
    expect(await (await h.store(BOOK)).listVisible()).toEqual([]);
  });
});

describe.skipIf(wikiSkip)(`a book the realm keeps${skipNote}`, () => {
  const TITLE = "a page", steward = "hand-a", CLUB = "contracted-club", CABAL = "c".repeat(64);
  /** The vessel's own registry knows no book: every cap ask refuses, and a bag of the same name stands registered beside it. */
  const house = (pins: readonly Pin[]) => houseRig({ stacks: { daemon: [BOOK] }, registers: [BOOK], pins });
  const reads = /realm-pen-unasked: .*hand-a/, lapsed = /realm-pen-lapsed: /, writes = "reads and writes", nothing = "reaches nothing";

  test.each<[string, Pin[], string | RegExp]>([
    ["its steward", [{ bag: BOOK, steward }], writes],
    ["a member", [{ bag: BOOK, keptBy: steward }], reads],
    ["a member beside another realm's steward", [{ bag: BOOK, keptBy: steward }, { realm: CLUB, bag: BOOK, doc: "club-book", steward }], reads],
    ["the steward of a contracted realm", [{ bag: SHELF, doc: "other" }, { realm: CLUB, bag: BOOK, steward }], writes],
    ["its steward, on the lease's last roll", [{ bag: BOOK, steward, expiry: 12, pace: 12 }], writes],
    ["its steward, a roll past the lease", [{ bag: BOOK, steward, expiry: 12, pace: 13 }], lapsed],
    ["a hand no realm holds", [], nothing],
    ["a realm whose document stands unpinned", [{ bag: BOOK, steward, pin: null }], nothing],
    ["a realm whose pin names another document", [{ bag: BOOK, steward, pin: "automerge:elsewhere" }], nothing],
    ["a realm that keeps another book", [{ bag: SHELF, steward }], nothing],
    ["a cabal", [{ realm: CABAL, bag: BOOK, steward }], nothing],
  ])("%s %#", async (_who, pins, reach) => {
    const h = await house(pins);
    const put = await h.put({ because: "realm-book", bag: "book", title: TITLE, text: "ours" }, stranger).then((a) => a["decision"], (e: Error) => e.message);
    expect(put).toMatch(reach === writes ? /^put$/ : reach instanceof RegExp ? reach : /cap-denied: edit/);
    if (pins.length > 0) expect(await h.inBook(TITLE)).toBe(reach === writes ? "ours" : null);
    const got = await h.get({ bag: "book", title: TITLE }, stranger).then(() => "read", (e: Error) => e.message);
    expect(got).toMatch(reach === nothing ? /cap-denied: read/ : /^read$/);
    expect(await (await h.store(BOOK)).listVisible(), "the bag of the same name takes none of it").toEqual([]);
  });

  test("a listed book that has not come says so, and the bag of the same name neither speaks nor takes a word for it", async () => {
    const h = await house([{ bag: BOOK, steward, away: true }]);
    await expect(h.get({ bag: "book", title: TITLE }, everywhere)).rejects.toMatchObject({ reason: "realm-book-away" });
    await expect(h.put({ because: "realm-book", bag: "book", title: TITLE, text: "ours" }, everywhere)).rejects.toMatchObject({ reason: "realm-book-away" });
    expect(await (await h.store(BOOK)).listVisible()).toEqual([]);
  });

  test("the vessel's own realm answers ahead of another that keeps the same book", async () => {
    const h = await house([{ realm: "a-club", bag: BOOK, doc: "club-book", steward }, { realm: OWN_REALM, bag: BOOK, steward }]);
    await h.put({ because: "realm-book", bag: "book", title: TITLE, text: "ours" }, stranger);
    expect([await h.inBook(TITLE), await h.inBook(TITLE, "club-book")]).toEqual(["ours", null]);
  });
});

describe.skipIf(wikiSkip)(`a named wiki's own layer${skipNote}`, () => {
  const WORKING = wikiSlotUri("garden", "working"), A = `${MEME}#/a`, B = `${MEME}#/b`;
  const LAYER = { ...CUSTODY, recipe: "garden", bag: WORKING };

  test("takes a put in its own document and names itself; `temp` answers no door", async () => {
    const h = await houseRig({ stacks: { garden: [] } });
    expect(await h.put({ ...LAYER, title: MEME, text: memeText(["a"]) }, everywhere)).toMatchObject({ decision: "put", bag: WORKING, layer: "working", created: true });
    expect((await (await h.store(WORKING)).listVisible()).sort()).toEqual([MEME, A]);
    expect((await h.get({ recipe: "garden", bag: WORKING, title: MEME, meme: true, aperture: "arc" }))["meme"].text).toContain("body of a");
    expect(await h.layer(DAEMON, MEME)).toBeNull();
    await h.lay(wikiSlotUri("garden", "temp"), ["a"]);
    await expect(h.get({ recipe: "garden", bag: wikiSlotUri("garden", "temp"), title: MEME })).rejects.toThrow(/neither mounts nor reaches/);
    await expect(h.put({ ...LAYER, title: MEME, text: "no" }, writer)).rejects.toThrow(/cap-denied: edit/);
  });

  test("a copy over canon remembers the canon it forked from, through every later write; a page canon lacks remembers none", async () => {
    const h = await houseRig({ stacks: { garden: [GARDEN], far: [SHELF] }, registers: [GARDEN, SHELF] });
    const canon = await h.store(GARDEN), baseAt = async (bag: string, title: string) => overrideBaseOf(await (await h.store(bag)).get(title));
    await h.lay(GARDEN, ["a"]);
    const [root, slot] = [carrierHashOf((await canon.get(MEME))!.tiddler), carrierHashOf((await canon.get(A))!.tiddler)];
    await h.put({ ...LAYER, title: MEME, text: memeText(["a", "b"]) }, everywhere);
    expect([await baseAt(WORKING, MEME), await baseAt(WORKING, A), await baseAt(WORKING, B)]).toEqual([root, slot, null]);
    await h.lay(GARDEN, ["a", "moved"]);
    await h.put({ ...LAYER, title: MEME, text: memeText(["a", "b", "c"]) }, everywhere);
    expect(await baseAt(WORKING, MEME)).toBe(root);
    // Canon set aside forks nothing, and a layer nobody can read beneath leaves the copy unstamped, though a lower one holds the page.
    await canon.put({ tiddler: { title: "Gone", text: "x" } }, h.ORIGIN);
    await canon.tombstone("Gone", h.ORIGIN);
    await h.put({ ...LAYER, title: "Gone", text: "mine" }, everywhere);
    await (await h.store(SHELF)).put({ tiddler: { title: "Far", text: "x" } }, h.ORIGIN);
    const FAR = wikiSlotUri("far", "working");
    await h.put({ ...CUSTODY, recipe: "far", bag: FAR, title: "Far", text: "mine" }, everywhere);
    expect([await baseAt(WORKING, "Gone"), await baseAt(FAR, "Far")]).toEqual([null, null]);
  });
});
