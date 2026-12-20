/**
 * island — an island names a group holding a space; its key derives from the group (the ring), never the recipe fingerprint.
 * Anchor: lar:///ha.ka.ba/memory/rulings/who-at-island#/islands
 */
import { describe, expect, it } from "vitest";
import { ISLAND_KEY, ISLAND_RING_TITLE, WORN_OWNER, derivedIslandLabels, islandBookOf, islandBookOfRecords, islandKeyOf, islandLabelOf, islandLabelTitle, islandRingOf, islandRingRecord, type IslandGroup } from "../src/island.js";
import { makePersonaGroupIdentityRing } from "../src/persona-group-ring.js";
import { HOME_SPACE, ISLAND_LABELS_FILTER, spaceOfIsland } from "../src/shrine-pin.js";
import * as Pin from "../src/shrine-pin.js";

const FLEET: IslandGroup = { kind: "persona-group", id: "a3".repeat(32) };
const ringOf = (personaGroupId?: string) => makePersonaGroupIdentityRing({
  ...(personaGroupId === undefined ? {} : { personaGroupId }),
  governs: () => false, provenVesselKey: () => null, deviceAside: () => true,
  grants: { records: () => [], verify: async () => false },
});

describe("islandKeyOf: one group holding one space", () => {
  it("names one stable 64-hex key per (group, space), and a new key for either half", () => {
    const key = islandKeyOf(FLEET, "forge");
    expect(key).toMatch(ISLAND_KEY);
    expect(islandKeyOf({ ...FLEET }, "forge")).toBe(key);
    expect(islandKeyOf(FLEET, "elyncia-referee")).not.toBe(key);
    expect(islandKeyOf({ kind: "cabal-group", id: FLEET.id }, "forge")).not.toBe(key);
    expect(islandKeyOf({ ...FLEET, id: "b3".repeat(32) }, "forge")).not.toBe(key);
  });
  it("refuses a malformed group or space by name (a key over a typo names no island)", () => {
    expect(() => islandKeyOf({ kind: "realm" as never, id: FLEET.id }, "forge")).toThrow(/island-group-kind/);
    expect(() => islandKeyOf({ ...FLEET, id: "" }, "forge")).toThrow(/island-group-id/);
    expect(() => islandKeyOf(FLEET, "Forge Wiki")).toThrow(/island-space/);
  });
});

describe("the ring holds the PersonaGroup, so the island key derives from the ring", () => {
  it("a ring naming its group keys each space under it", () => {
    const ring = ringOf(FLEET.id);
    expect(ring.group).toEqual(FLEET);
    expect(ring.islandKeyOf("forge")).toBe(islandKeyOf(FLEET, "forge"));
  });
  it("a ring stood without its group keys no island", () => {
    const ring = ringOf();
    expect(ring.group).toBeNull();
    expect(ring.islandKeyOf("forge")).toBeNull();
  });
});

const rec = (owner: string, slug: string, extra: Record<string, unknown> = {}) => ({ title: islandLabelTitle(owner, slug), owner, slug, petname: slug, space: slug, ...extra });
/** The labels the plugin ships (packages/lararium-tw5/tiddlers-lararium/island-*.tid). */
const SHIPPED = [rec("worn", "default"), rec("forge", "forge")];

describe("the island book rests as records, keyed by (owner, slug)", () => {
  it("NO BOOK STANDS IN CODE: the frozen label table and its import-time book burn", () => {
    expect("ISLAND_SPACES" in Pin).toBe(false);
    expect("LOCAL_ISLANDS" in Pin).toBe(false);
    expect(ISLAND_LABELS_FILTER).toContain("all[shadows+tiddlers]");
    expect(ISLAND_LABELS_FILTER).toContain("lar:///ha.ka.ba/lararium/islands/");
  });
  it("a label record reads apart by its (owner, slug) title; a malformed one binds nothing", () => {
    expect(islandLabelTitle("forge", "forge")).toBe("lar:///ha.ka.ba/lararium/islands/forge/forge");
    expect(islandLabelOf(rec("worn", "default"))).toEqual({ owner: "worn", slug: "default", petname: "default", space: "default" });
    expect(islandLabelOf({ title: islandLabelTitle("house", "herm") }), "petname and space default to the slug").toEqual({ owner: "house", slug: "herm", petname: "herm", space: "herm" });
    expect(islandLabelOf({ title: "lar:///ha.ka.ba/lararium/islands/forge" })).toBeNull();
    expect(islandLabelOf({ title: "lar:///ha.ka.ba/lararium/islands/a/b/c" })).toBeNull();
    expect(islandLabelOf(rec("forge", "forge", { space: "Forge Wiki" }))).toBeNull();
    expect(() => islandLabelTitle("Forge", "forge")).toThrow(/island-label-owner/);
  });
  it("with no ring, each label reads its space and carries no key", () => {
    const book = islandBookOfRecords(SHIPPED);
    expect(book.islands).toEqual([{ petname: "default", space: "default", group: null, key: null }, { petname: "forge", space: "forge", group: null, key: null }]);
    expect([spaceOfIsland("forge", "default", book), spaceOfIsland(null, "default", book), spaceOfIsland("elyncia", "default", book)]).toEqual(["forge", "default", null]);
  });
  it("RED WITHOUT: a space added as a record reads reachable at once, with no rebuild", () => {
    expect(islandBookOfRecords(SHIPPED).spaceOf("herm")).toBeNull();
    expect(islandBookOfRecords([...SHIPPED, rec("house", "herm")]).spaceOf("herm")).toBe("herm");
    expect(islandBookOfRecords([...SHIPPED, rec("elyncia", "referee", { petname: "referees" })]).spaceOf("referees")).toBe("referee");
    // realm-prefixes-the-crossing: the prefixed word `<owner>:<slug>` reads the label resting at that key, and lists no second island
    const prefixed = islandBookOfRecords([...SHIPPED, rec("kahu", "notes", { petname: "kahu-notes" })]);
    expect([prefixed.spaceOf("kahu:notes"), prefixed.spaceOf("forge:forge"), prefixed.spaceOf("kahu:forge")]).toEqual(["notes", "forge", null]);
    expect(prefixed.petnames()).toEqual(["default", "forge", "kahu-notes"]);
  });
  it("the space's word is its recipe name: `default` names the worn face's wiki, as hostless reads", () => {
    const book = islandBookOfRecords(SHIPPED);
    expect(HOME_SPACE).toBe("default");
    expect(spaceOfIsland(HOME_SPACE, "default", book)).toBe(spaceOfIsland(null, "default", book));
    expect(book.petnames()).toEqual(["default", "forge"]);
  });
  it("with a ring, the same label takes the fleet's group and its stable key, and the key reads the space too", () => {
    const book = islandBookOfRecords(SHIPPED, { ring: ringOf(FLEET.id) });
    const forge = book.islandOf("forge")!;
    expect(forge).toEqual({ petname: "forge", space: "forge", group: FLEET, key: islandKeyOf(FLEET, "forge") });
    expect(spaceOfIsland(forge.key, "default", book)).toBe("forge");
    expect(book.islandOf(forge.key)).toBe(forge);
    expect(spaceOfIsland(forge.key, "default", islandBookOfRecords(SHIPPED))).toBeNull();          // the keyless book never reads a key
  });
  it("a cabal island keys by its own group, ring or no ring; a petname names one island", () => {
    const cabal = "c3".repeat(32);
    const book = islandBookOf({ labels: { forge: "forge" }, cabals: { referees: { space: "elyncia-referee", groupId: cabal } } });
    expect(book.islandOf("referees")).toEqual({
      petname: "referees", space: "elyncia-referee", group: { kind: "cabal-group", id: cabal },
      key: islandKeyOf({ kind: "cabal-group", id: cabal }, "elyncia-referee"),
    });
    expect(book.petnames()).toEqual(["forge", "referees"]);
    expect(() => islandBookOf({ labels: { forge: "forge" }, cabals: { forge: { space: "x", groupId: cabal } } })).toThrow(/island-petname-twice/);
  });
});

describe("the book wires what stands (island.book.wires-what-stands)", () => {
  it("THE RING RESTS AS A RECORD: the vessel's ring group, laid as `islands/ring`, keys every label no other group claims", () => {
    const ring = islandRingRecord(FLEET);
    expect(ring.title).toBe(ISLAND_RING_TITLE);
    expect(islandLabelOf(ring), "the ring binds no label").toBeNull();
    const book = islandBookOfRecords([...SHIPPED, ring]);
    expect(book.islandOf("forge")).toEqual({ petname: "forge", space: "forge", group: FLEET, key: islandKeyOf(FLEET, "forge") });
    expect(book.spaceOf(islandKeyOf(FLEET, "default"))).toBe("default");
    // the record road and the live ring read one key: a Node seat holding the vessel's ring answers the same book
    expect(islandBookOfRecords(SHIPPED, { ring: ringOf(FLEET.id) }).islands).toEqual(book.islands);
    expect(islandRingOf({ title: ISLAND_RING_TITLE, "group-kind": "realm", "group-id": FLEET.id }), "a malformed ring keys nothing").toBeNull();
  });
  it("CABALS REACH THE BOOK: a label naming its cabal group keys by that group, ring or no ring", () => {
    const cabal = "c3".repeat(32);
    const referees = rec("elyncia", "referee", { petname: "referees", "group-kind": "cabal-group", "group-id": cabal });
    const group = { kind: "cabal-group", id: cabal } as const;
    for (const book of [islandBookOfRecords([...SHIPPED, referees]), islandBookOfRecords([...SHIPPED, referees, islandRingRecord(FLEET)])]) {
      expect(book.islandOf("referees")).toEqual({ petname: "referees", space: "referee", group, key: islandKeyOf(group, "referee") });
      expect(book.spaceOf(islandKeyOf(group, "referee"))).toBe("referee");
    }
    expect(islandLabelOf(rec("elyncia", "referee", { "group-kind": "cabal-group", "group-id": "" })), "a torn group binds nothing").toBeNull();
  });
  it("THE HANDLE BOOK READS THROUGH who@: a label naming a handle petname answers `<who>@<slug>`; an unknown who stays out of reach", () => {
    const kwln = rec("kaimana", "kwln", { petname: "kwln-home", who: "kaimana", nym: `handle-${"d4".repeat(32)}` });
    const book = islandBookOfRecords([...SHIPPED, kwln]);
    expect(book.spaceOf("kaimana@kwln")).toBe("kwln");
    expect(book.spaceOf("kaimana:kaimana@kwln")).toBe("kwln");
    expect(book.spaceOf("stranger@kwln")).toBeNull();
    expect(islandLabelOf(kwln)).toMatchObject({ who: "kaimana", nym: `handle-${"d4".repeat(32)}` });
    const ref = Pin.streamRefOf("lar://kaimana@kwln/ha.ka.ba/shrine/spirit/iris-sprite-awakens/one.two.three");
    expect(ref?.island, "streamRefOf reads the who@ form").toBe("kaimana@kwln");
    expect(spaceOfIsland(ref!.island, "default", book)).toBe("kwln");
  });
  it("A FOREIGN LABEL TAKES ITS OWN WORD: `kahu/default` with no petname answers `kahu-default`, and `default` stays the worn face's", () => {
    const foreign = { title: islandLabelTitle("kahu", "default"), owner: "kahu", slug: "default" };
    const book = islandBookOfRecords([foreign, ...SHIPPED]);
    expect(book.islandOf("default")).toMatchObject({ petname: "default", space: "default" });
    expect(book.petnames()).toEqual(["default", "forge", "kahu-default"]);
    expect(book.spaceOf("kahu:default")).toBe("default");
  });
  it("THE VESSEL DERIVES A LABEL PER RECIPE: herm and kahu gain theirs; default, forge, the daemon slug and authored words do not", () => {
    const derived = derivedIslandLabels(["lares", "herm", "forge", "default", "daemon", "kahu", "herm"], [...SHIPPED, rec("house", "lares")]);
    expect(derived.map((r) => r.title)).toEqual([islandLabelTitle(WORN_OWNER, "herm"), islandLabelTitle(WORN_OWNER, "kahu")]);
    const book = islandBookOfRecords([...SHIPPED, ...derived]);
    expect([book.spaceOf("herm"), book.spaceOf("kahu"), book.spaceOf("worn:herm")]).toEqual(["herm", "kahu", "herm"]);
    expect(derivedIslandLabels(["herm"], [...SHIPPED, ...derived]), "a derivation over its own labels derives nothing more").toEqual([]);
  });
});

describe("every wiki holds one word of its own, whatever a hand labels", () => {
  const SLUGS = ["works", "notes", "worn-works", "herm"];
  const derive = (hand: Readonly<Record<string, unknown>>[]) => islandBookOfRecords([...SHIPPED, ...hand, ...derivedIslandLabels(SLUGS, [...SHIPPED, ...hand])]);
  it("RED: a label that takes another wiki's slug as its petname leaves that wiki a word under its owner", () => {
    const book = derive([rec("kahu", "notes", { petname: "works" })]);
    expect([book.spaceOf("works"), book.spaceOf("worn:works")]).toEqual(["notes", "works"]);
    expect(book.wordOf("works")).toEqual({ owner: "worn", slug: "works" });
  });
  it.each([
    ["no hand label", []],
    ["a petname over a slug", [rec("kahu", "notes", { petname: "works" })]],
    ["a petname over the displaced word too", [rec("kahu", "notes", { petname: "works" }), rec("kahu", "herm", { petname: "worn-works" })]],
    ["two labels claiming one petname", [rec("kahu", "notes", { petname: "works" }), rec("mara", "herm", { petname: "works" })]],
    ["a label at the derivation's own title naming another wiki", [rec("worn", "works", { space: "notes", petname: "notes" })]],
    ["swapped words", [rec("kahu", "notes", { petname: "works" }), rec("kahu", "works", { petname: "notes" })]],
  ] as [string, Readonly<Record<string, unknown>>[]][])("%s: no two wikis share a word, and none stands without one", (_name, hand) => {
    const book = derive(hand);
    const words = SLUGS.map((slug) => { const w = book.wordOf(slug); return w === null ? null : w.owner === null ? w.slug : `${w.owner}:${w.slug}`; });
    expect(words).not.toContain(null);
    expect(new Set(words).size).toBe(SLUGS.length);
    expect(words.map((w) => book.spaceOf(w)), "each word reads back to its own wiki").toEqual(SLUGS);
    expect(new Set(book.petnames()).size).toBe(book.petnames().length);
  });
});

describe("one name law: the island word reads the wiki word", () => {
  it("a digit island word reads in an address and a wake line; a dotted one reads none; a dotted who reads, a dotted wiki refuses", () => {
    expect(Pin.islandOf("lar://4821/ha.ka.ba/x")).toBe("4821");
    expect(Pin.islandOf("lar://my_wiki/ha.ka.ba/x")).toBe("my_wiki");
    expect(Pin.islandOf("lar://mara.example@4821/ha.ka.ba/x")).toBe("mara.example@4821");
    expect(Pin.islandOf("lar://my.wiki/ha.ka.ba/x")).toBeNull();
    expect(Pin.ISLAND_WORD.test("4821")).toBe(true);
    expect(Pin.ISLAND_WORD.test("my.wiki")).toBe(false);
    const stream = "ha.ka.ba/shrine/spirit/cold-reader/talos.crest.hears-ci";
    expect(Pin.WAKE_LINE.test(`lares spirit om cold-reader stream=lar://4821/${stream}`)).toBe(true);
    expect(Pin.WAKE_LINE.test(`lares spirit om cold-reader stream=lar://my.wiki/${stream}`)).toBe(false);
  });
  it("a label answers a digit petname; its who reads a handle, dots allowed; its slug refuses a dot", () => {
    const label = islandLabelOf({ title: islandLabelTitle("kaimana", "4821"), petname: "4821", who: "mara.example" });
    expect(label).toMatchObject({ petname: "4821", space: "4821", who: "mara.example" });
    expect(islandLabelOf({ title: "lar:///ha.ka.ba/lararium/islands/kaimana/my.wiki" })).toBeNull();
    expect(islandLabelOf({ title: islandLabelTitle("kaimana", "kwln"), petname: "my.wiki" })).toBeNull();
    expect(derivedIslandLabels(["4821", "my.wiki"], []).map((r) => r["slug"])).toEqual(["4821"]);
  });
});

