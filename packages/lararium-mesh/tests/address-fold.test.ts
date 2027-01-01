/**
 * address-fold.test.ts — A SHORE SPEAKS THE ADDRESS, THE VESSEL FOLDS IT ONCE
 * (lar:///ha.ka.ba/memory/rulings/shores-speak-the-address), THROUGH THE ISLAND BOOK ALONE.
 * `lar://<wiki>/<path>` reads as `lar:///<path>` under the wiki's recipe; a path-less authority names the wiki whole; no
 * authority-bearing title lands as a literal title.
 */
import { describe, expect, test } from "vitest";
import { addressedParams, addressOf, faceOfVisit, foldAddressParams, foldRenameTarget, placeAsked, spokenParams } from "../src/address-fold.js";
import { HANDLE_WORD, qualifiedLarText, readQualifiedLar, WIKI_WORD } from "../src/realm-prefix.js";
import { islandBookOf, islandBookOfRecords, islandLabelTitle } from "../src/spirit-summons.js";
import { namesWholeWiki } from "../src/realm-prefix.js";
import { wikiTitle } from "../src/wiki-title.js";
import { faceRealmsOfLabels } from "../src/face-label.js";

const RELATION = "0b8f6c1e-3f0a-4c55-9d7e-2a4f6b8c0d1e";
const STREAM = "ha.ka.ba/shrine/spirit/talos-sprite-awakens/talos.crest.hears-ci";
const HOSTLESS = `lar:///${STREAM}`;
const BOOK = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
const refusal = (params: Record<string, unknown>, book = BOOK) => foldAddressParams(params, book).refusal?.reason;

describe("an absolute title reads in the space its island word binds", () => {
  test("the wiki's word names its recipe; `default` the worn face's wiki", () => {
    expect(foldAddressParams({ title: `lar://forge/${STREAM}` }, BOOK)).toEqual({ params: { title: HOSTLESS, recipe: "forge" } });
    expect(foldAddressParams({ title: `lar://default/${STREAM}`, text: "a line" }, BOOK)).toEqual({ params: { title: HOSTLESS, recipe: "default", text: "a line" } });
    expect(foldAddressParams({ title: `lar://forge/${STREAM}#/intent` }, BOOK)).toEqual({ params: { title: `${HOSTLESS}#/intent`, recipe: "forge" } });
  });

  test("a card that answers a whole wiki hears it alone: the bare address picks the wiki, `lar:///` picks here, and no other call moves", () => {
    const whole = { whole: true };
    expect(foldAddressParams({ title: "lar://forge/" }, BOOK, whole)).toEqual({ params: { recipe: "forge" } });
    expect(foldAddressParams({ title: "lar:///" }, BOOK, whole)).toEqual({ params: { recipe: "default" } });
    expect(foldAddressParams({ title: "lar://forge/", text: "{{T}}" }, BOOK, whole)).toEqual({ params: { text: "{{T}}", recipe: "forge" } });
    expect(foldAddressParams({ title: "lar://elsewhere/" }, BOOK, whole).refusal?.reason).toBe("address-out-of-reach");
    expect(foldAddressParams({ title: `lar://forge/${STREAM}` }, BOOK, whole)).toEqual({ params: { title: HOSTLESS, recipe: "forge" } });
    const reach = { book: BOOK, faces: { mara: "default" } };
    expect(spokenParams({ recipe: "forge", text: "x" }, { ...reach, whole: true })).toEqual({ title: "forge:lar:///", text: "x" });
    expect(["lar://notes/", "forge:lar:///", "lar:///"].every(namesWholeWiki)).toBe(true);
    expect(["lar://notes/#Room", HOSTLESS, "lar://notes", "Room 4", undefined].some(namesWholeWiki)).toBe(false);
  });

  test("a recipe naming another space refuses as crossed; an unbound word refuses as out of reach", () => {
    expect(refusal({ title: `lar://forge/${STREAM}`, recipe: "default" })).toBe("island-recipe-crossed");
    expect(foldAddressParams({ title: `lar://forge/${STREAM}`, recipe: "forge" }, BOOK).params).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(refusal({ title: "lar://elsewhere/ha.ka.ba/x" })).toBe("address-out-of-reach");
    expect(foldAddressParams({ title: "lar://elsewhere/ha.ka.ba/x" }, islandBookOf({ labels: { elsewhere: "far-wiki" } }))).toEqual({ params: { title: "lar:///ha.ka.ba/x", recipe: "far-wiki" } });
  });

  test("a wiki's card reads as its own title here, its realm and all; a slot beneath it and a place address fold as ever", () => {
    const book = islandBookOf({ labels: { "forge:notes": "notes" } }), reach = { book, faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: [] } };
    for (const card of ["lar:///ha.ka.ba/wikis/notes", "forge:lar:///ha.ka.ba/wikis/notes", "engineer:lar:///ha.ka.ba/wikis/daemon"]) {
      expect(foldAddressParams({ title: card }, book, reach), card).toEqual({ params: { title: card } });
      expect(addressOf(card, "notes", reach), card).toBe(card);
    }
    expect(foldAddressParams({ title: "engineer:lar:///ha.ka.ba/wikis/notes/working" }, book, reach)).toMatchObject({ visit: "engineer" });
    const leaving = { ...reach, visits: { self: 0, lit: {}, dark: ["engineer"] }, leaving: true };
    expect(foldAddressParams({ title: "engineer:lar:///ha.ka.ba/wikis/notes" }, book, leaving), "a dark face's card leaves no page").toEqual({ params: { title: "engineer:lar:///ha.ka.ba/wikis/notes" } });
    expect(foldAddressParams({ title: "engineer:lar:///ha.ka.ba/x" }, book, leaving), "CONTROL: its page does").toMatchObject({ visit: "engineer", dark: true });
    expect(foldAddressParams({ title: "forge:lar://notes/ha.ka.ba/x" }, book, reach).params).toEqual({ title: "lar:///ha.ka.ba/x", recipe: "notes" });
  });

  test("the handle book reads through who@", () => {
    const book = islandBookOfRecords([{ title: islandLabelTitle("kaimana", "kwln"), owner: "kaimana", slug: "kwln", petname: "kwln-home", who: "kaimana" }]);
    expect(foldAddressParams({ title: `lar://kaimana@kwln/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "kwln" } });
    expect(refusal({ title: `lar://stranger@kwln/${STREAM}` }, book)).toBe("address-out-of-reach");
  });

  test("a realm prefix rides beside the authority; words the ruling never stands refuse by name; an owner with no wiki and no label refuses", () => {
    const book = islandBookOf({ labels: { "kahu:notes": "notes" } });
    expect(foldAddressParams({ title: `kahu:lar://notes/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "notes" } });
    expect(refusal({ title: `kahu:lar://notes/${STREAM}` })).toBe("address-out-of-reach");
    for (const word of [`lar:lar://forge/${STREAM}`, `kahu:forge:lar://notes/${STREAM}`, `lar://notes.kahu/${STREAM}`]) expect(refusal({ title: word }), word).toBe("address-never-stands");
    expect(refusal({ title: `kahu:lar:///${STREAM}` })).toBe("address-owner-unknown");
  });

  test("no authority-bearing title lands as a literal title: a root outside the grammar, a malformed slug refuse", () => {
    expect(refusal({ title: "lar://forge/not_a_root" })).toBe("address-malformed");
    expect(refusal({ title: "lar://For+ge/ha.ka.ba/x" })).toBe("address-malformed");
    expect(refusal({ title: "Ka_hu:lar://notes/ha.ka.ba/x" }), "RED: a prefix outside the petname grammar").toBe("address-malformed");
    expect(refusal({ title: "lar://forge/ha..ka/x" })).toBe("address-malformed");
  });

  test("CONTROL: hostless, plain, session-form and non-string titles pass untouched", () => {
    for (const title of [HOSTLESS, "Room 4", "$:/config/x", "see lar://forge/x for this", "lar://mara:operator@crossroads/operator.weighs.deps"]) {
      expect(foldAddressParams({ title, recipe: "forge" }, BOOK), title).toEqual({ params: { title, recipe: "forge" } });
    }
    expect(foldAddressParams({ title: 3, filter: "[all[]]" }, BOOK)).toEqual({ params: { title: 3, filter: "[all[]]" } });
  });
});

describe("a path-less authority names the wiki whole (the bearing root governs the first path segment, never the authority)", () => {
  test("the reader accepts an empty path and reports the wiki itself; a path opens on any root", () => {
    expect(readQualifiedLar("lar://forge/")).toMatchObject({ ok: true, lar: { slug: "forge", root: "", path: "" } });
    expect(readQualifiedLar("lar:///")).toMatchObject({ ok: true, lar: { slug: null, root: "", path: "" } });
    expect(readQualifiedLar("kahu:lar://notes/")).toMatchObject({ ok: true, lar: { owner: "kahu", slug: "notes", root: "" } });
    expect(readQualifiedLar("lar://forge/x")).toMatchObject({ ok: true, lar: { slug: "forge", root: "x", path: "x" } });
    expect(readQualifiedLar("lar://forge")).toEqual({ ok: false, refusal: "no-bearing-root" });
  });

  test("RED: a title on a looser root folds into its wiki and spells back; a letter outside the grammar still refuses", () => {
    for (const path of ["notes/x", "ha.ka/x", "a.b.c.d#/slot"]) {
      expect(foldAddressParams({ title: `lar:///${path}` }, BOOK).params, path).toEqual({ title: `lar:///${path}` });
      expect(foldAddressParams({ title: `lar://forge/${path}` }, BOOK).params, path).toEqual({ title: `lar:///${path}`, recipe: "forge" });
      expect(addressOf(`lar:///${path}`, "forge", { book: BOOK }), path).toBe(`forge:lar:///${path}`);
    }
    expect(refusal({ title: "lar://forge/Notes/x" })).toBe("address-malformed");
  });

  test("RED: beside meme=true it picks the wiki whose memes the door lists, a terminal's word and a seat's switch alike", () => {
    expect(foldAddressParams({ title: "lar://forge/", meme: true, tree: true }, BOOK)).toEqual({ params: { meme: true, tree: true, recipe: "forge" } });
    expect(foldAddressParams({ title: "lar://forge/", meme: "true" }, BOOK)).toEqual({ params: { meme: "true", recipe: "forge" } });
  });

  test("beside filter= it picks the wiki and the title leaves the call; alone it refuses by name", () => {
    expect(foldAddressParams({ title: "lar://forge/", filter: "[tag[x]]" }, BOOK)).toEqual({ params: { filter: "[tag[x]]", recipe: "forge" } });
    expect(foldAddressParams({ title: "lar:///", filter: "[tag[x]]" }, BOOK)).toEqual({ params: { filter: "[tag[x]]" } });
    expect(refusal({ title: "lar://forge/" })).toBe("address-names-a-wiki");
    expect(refusal({ title: "lar:///" })).toBe("address-names-a-wiki");
    expect(refusal({ title: "lar://forge/", meme: false })).toBe("address-names-a-wiki");
    expect(refusal({ title: "lar://forge/", filter: "[x]", recipe: "default" })).toBe("island-recipe-crossed");
    expect(refusal({ title: "lar://nowhere/", filter: "[x]" })).toBe("address-out-of-reach");
  });
});

describe("one name law: the wiki word", () => {
  test("a word of all digits, or opening on one, reads and folds", () => {
    const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "4821") }, { title: islandLabelTitle("worn", "9lives_x") }]);
    expect(readQualifiedLar(`lar://4821/${STREAM}`)).toMatchObject({ ok: true, lar: { slug: "4821" } });
    expect(foldAddressParams({ title: `lar://4821/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "4821" } });
    expect(foldAddressParams({ title: `lar://9lives_x/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "9lives_x" } });
    expect(foldAddressParams({ title: "lar://4821/", filter: "[all[]]" }, book)).toEqual({ params: { filter: "[all[]]", recipe: "4821" } });
  });

  test("a wiki word holding a dot refuses by name; the label slug and the word grammar refuse it too", () => {
    expect(readQualifiedLar(`lar://my.wiki/${STREAM}`)).toEqual({ ok: false, refusal: "dotted-slug" });
    expect(refusal({ title: `lar://my.wiki/${STREAM}` })).toBe("address-never-stands");
    expect(refusal({ title: `kahu:lar://my.wiki/${STREAM}` })).toBe("address-never-stands");
    expect(WIKI_WORD.test("my.wiki")).toBe(false);
    expect(WIKI_WORD.test("4821")).toBe(true);
    expect(() => islandLabelTitle("worn", "my.wiki")).toThrow(/island-label-slug/);
    expect(() => islandLabelTitle("4owner", "forge")).toThrow(/island-label-owner/);
    expect(islandBookOfRecords([{ title: "lar:///ha.ka.ba/lararium/islands/worn/my.wiki" }]).petnames()).toEqual([]);
  });

  test("a dotted who resolves through the handle book, or refuses by name", () => {
    const book = islandBookOfRecords([{ title: islandLabelTitle("kaimana", "kwln"), owner: "kaimana", slug: "kwln", petname: "kwln-home", who: "mara.example" }]);
    expect(HANDLE_WORD.test("mara.example")).toBe(true);
    expect(HANDLE_WORD.test("mara..x")).toBe(false);
    expect(foldAddressParams({ title: `lar://mara.example@kwln/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "kwln" } });
    expect(refusal({ title: `lar://stranger.example@kwln/${STREAM}` }, book)).toBe("address-out-of-reach");
    expect(foldAddressParams({ title: `lar://Mara.Example@KWLN/${STREAM}` }, book), "RED: a name reads without its capitals").toEqual({ params: { title: HOSTLESS, recipe: "kwln" } });
    expect(readQualifiedLar("Kitchen:lar://Mara@Notes/x.y.z/Tall#Room"), "a path and a fragment keep theirs").toMatchObject({ ok: true, lar: { owner: "kitchen", who: "mara", slug: "notes", path: "x.y.z/Tall", fragment: "Room" } });
    expect(readQualifiedLar("lar://Mara:Operator@notes/x.y.z"), "a session form reads as written").toMatchObject({ ok: true, lar: { who: "Mara", grant: "Operator" } });
    expect(refusal({ title: `lar://mara.example@my.wiki/${STREAM}` }, book)).toBe("address-never-stands");
  });

  test("the session form keeps its road: who and grant split apart, the first @ ends the userinfo", () => {
    expect(readQualifiedLar("lar://mara:operator@crossroads/operator.weighs.deps")).toMatchObject({ ok: true, lar: { who: "mara", grant: "operator", slug: "crossroads" } });
    expect(readQualifiedLar("lar://mara@a@b/x.y.z")).toEqual({ ok: false, refusal: "slug-malformed" });
    expect(foldAddressParams({ title: "lar://mara:operator@crossroads/operator.weighs.deps", recipe: "forge" }, BOOK)).toEqual({ params: { title: "lar://mara:operator@crossroads/operator.weighs.deps", recipe: "forge" } });
  });

  test("the reader splits the pin from the path and refuses empty and dot segments", () => {
    const pin = "a".repeat(64);
    expect(readQualifiedLar(`lar:///x.y.z/a@sha256:${pin}`)).toMatchObject({ ok: true, lar: { path: "x.y.z/a", pin: `sha256:${pin}` } });
    expect(readQualifiedLar("lar:///x.y.z//a")).toEqual({ ok: false, refusal: "empty-segment" });
    expect(readQualifiedLar("lar:///x.y.z/a/")).toEqual({ ok: false, refusal: "empty-segment" });
    expect(readQualifiedLar("lar:///x.y.z/../a")).toEqual({ ok: false, refusal: "dot-segment" });
    expect(readQualifiedLar("lar:///x.y.z/./a")).toEqual({ ok: false, refusal: "dot-segment" });
    expect(refusal({ title: "lar://forge/x.y.z/../a" })).toBe("address-malformed");
  });
});

describe("a realm with a blank wiki folds by name", () => {
  const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
  test("forge:lar:///x and forge:lar://forge/x fold alike", () => {
    const blank = foldAddressParams({ title: `forge:lar:///${STREAM}` }, book);
    expect(blank).toEqual(foldAddressParams({ title: `forge:lar://forge/${STREAM}` }, book));
    expect(blank).toEqual({ params: { title: HOSTLESS, recipe: "forge" } });
  });
  test("a face's realm folds to that face's daemon wiki; an unlabelled realm refuses by name", () => {
    expect(foldAddressParams({ title: `mara-face:lar:///${STREAM}` }, book, { faces: { "mara-face": "default" } })).toEqual({ params: { title: HOSTLESS, recipe: "default" } });
    expect(refusal({ title: `nowhere:lar:///${STREAM}` })).toBe("address-owner-unknown");
    expect(foldAddressParams({ title: `forge:lar:///${STREAM}`, recipe: "default" }, book).refusal?.reason).toBe("island-recipe-crossed");
  });
});

describe("a name still on its way says so", () => {
  const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }]);
  const seen = faceRealmsOfLabels([{ schema: "lar-face-label", relation: RELATION, petname: "mara", handleIndex: 0 }], { caller: { handleIndex: 0, relation: RELATION }, others: [{ handleIndex: 1, relation: null }] });
  const { own, ...visits } = seen, ctx = { faces: own, visits };

  test("a word of the caller's own, asked before their book of names reached this device, waits; once the book came it reads unknown", () => {
    const asks = (bookWaits: boolean) => foldAddressParams({ title: "lar://garden/a.b.c" }, islandBookOfRecords([]), { visits: { self: 0, lit: {}, dark: [], bookWaits } }).refusal;
    expect(asks(true)?.reason).toBe("address-not-here-yet");
    expect(asks(true)?.detail).toContain("a second one");
    expect(asks(false)?.reason).toBe("address-out-of-reach");
  });

  test("a lit face with no label yet waits for its log or its name, and an address that may mean it answers `not here yet`", () => {
    expect(visits.arriving).toEqual([1]);
    for (const title of [`lar://alpha@notes/${STREAM}`, "lar://alpha@daemon/ha.ka.ba/x", `alpha:lar:///${STREAM}`, `alpha:lar://notes/${STREAM}`]) {
      const read = foldAddressParams({ title }, book, ctx).refusal;
      expect(read?.reason, title).toBe("address-not-here-yet");
      expect(read?.detail, title).toContain("h1");
    }
  });

  test("CONTROL: once every lit face wears its name, an unknown one reads as no such name, and the worn face's own names never wait", () => {
    const all = { faces: own, visits: { ...visits, arriving: [] } };
    expect(foldAddressParams({ title: `lar://alpha@notes/${STREAM}` }, book, all).refusal?.reason).toBe("address-who-unknown");
    expect(foldAddressParams({ title: `alpha:lar:///${STREAM}` }, book, all).refusal?.reason).toBe("address-owner-unknown");
    expect(foldAddressParams({ title: `mara:lar:///${HOSTLESS.slice("lar:///".length)}` }, book, ctx).refusal).toBeUndefined();
  });
});

describe("one herm stands under every face", () => {
  test("a face's name in front of the herm falls away, worn, lit or shut; a stranger's still refuses, and a face's own wiki still visits", () => {
    const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("herm", "herm") }]);
    const ctx = { faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["quiet"] } };
    const one = { params: { title: HOSTLESS, recipe: "herm" } };
    for (const title of [`lar://herm/${STREAM}`, `engineer:lar://herm/${STREAM}`, `lar://engineer@herm/${STREAM}`, `mara:lar://herm/${STREAM}`, `quiet:lar://herm/${STREAM}`]) expect(foldAddressParams({ title }, book, ctx), title).toEqual(one);
    expect(foldAddressParams({ title: "engineer:lar://herm/#Room%204" }, book, ctx)).toEqual({ params: { title: "Room 4", recipe: "herm" } });
    expect(foldAddressParams({ title: `nobody:lar://herm/${STREAM}` }, book, ctx).refusal).toBeDefined();
    // The crossroads stands at the place too, and an answer names the one herm by its own realm, no face in it.
    const place = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("crossroads", "crossroads") }]);
    expect(foldAddressParams({ title: `lar://engineer@crossroads/${STREAM}` }, place, ctx)).toEqual({ params: { title: HOSTLESS, recipe: "crossroads" } });
    expect(addressOf(HOSTLESS, "herm", { book, ...ctx })).toBe(`herm:${HOSTLESS}`);
    expect(foldAddressParams({ title: `engineer:lar://notes/${STREAM}` }, book, ctx)).toMatchObject({ params: { target: "h1", recipe: "notes" }, visit: "engineer" });
  });
});

describe("a local name rides the fragment", () => {
  const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("herm", "herm") }]);
  test("the encoded and the raw fragment read one title in that wiki; here reads the default", () => {
    expect(foldAddressParams({ title: "lar://herm/#Room%204" }, book)).toEqual({ params: { title: "Room 4", recipe: "herm" } });
    expect(foldAddressParams({ title: "lar://herm/#Room 4" }, book)).toEqual({ params: { title: "Room 4", recipe: "herm" } });
    expect(foldAddressParams({ title: "lar:///#Room 4" }, book)).toEqual({ params: { title: "Room 4" } });
    expect(foldAddressParams({ title: "lar://herm/#$%3A/config/x" }, book)).toEqual({ params: { title: "$:/config/x", recipe: "herm" } });
    expect(foldAddressParams({ title: "herm:lar:///#Room 4" }, book)).toEqual({ params: { title: "Room 4", recipe: "herm" } });
  });
  test("an unescaped colon refuses by name and names the %3A cure; a bad escape refuses", () => {
    const fold = foldAddressParams({ title: "lar://herm/#$:/config/x" }, book);
    expect(fold.refusal).toMatchObject({ reason: "address-fragment-colon", cure: { title: "lar://herm/#$%3A/config/x" } });
    expect(refusal({ title: "lar://herm/#100%" }, book)).toBe("address-malformed");
  });
  test("a fragment on a path still reads a slot; the wiki must be reachable", () => {
    expect(foldAddressParams({ title: `lar://herm/${STREAM}#/intent` }, book)).toEqual({ params: { title: `${HOSTLESS}#/intent`, recipe: "herm" } });
    expect(refusal({ title: "lar://nowhere/#Room 4" }, book)).toBe("address-out-of-reach");
  });
});

describe("the fold reads backwards: an address for each record, and a call as its caller would speak it", () => {
  const book = islandBookOfRecords([
    { title: islandLabelTitle("worn", "default"), petname: "default" }, { title: islandLabelTitle("forge", "forge") },
    { title: islandLabelTitle("kahu", "default"), space: "kahu-notes" }, { title: islandLabelTitle("worn", "herm"), petname: "porch", space: "herm" },
  ]);
  const reach = { book, faces: { "mara-face": "default", "ilo-face": "ilo-daemon" } };

  test("each form round trips: the address folds back to the same title in the same space", () => {
    const titles = [HOSTLESS, `${HOSTLESS}#/intent`, "Room 4", "$:/config/x", "a#b", "50% `x` (it's) 🜂", "lar:///config/two-term", `lar://forge/${STREAM}`, `forge:lar://forge/${STREAM}`, "lar:///", " padded ", `${HOSTLESS}@sha256:${"a".repeat(64)}`];
    for (const space of ["default", "forge", "herm", "kahu-notes", "ilo-daemon"]) {
      for (const title of titles) {
        const address = addressOf(title, space, reach);
        expect(address, `${space} ${title}`).not.toBeNull();
        const { params } = foldAddressParams({ title: address! }, book, reach);
        expect({ title: params?.["title"], recipe: params?.["recipe"] ?? "default" }, `${space} ${title} → ${address}`).toEqual({ title, recipe: space });
      }
    }
  });

  test("hostless here, the wiki's word elsewhere, the realm in front where an owner alone reaches it", () => {
    expect(addressOf(HOSTLESS, "default", reach)).toBe(HOSTLESS);
    expect(addressOf("Room 4", "default", reach)).toBe("Room 4");
    expect(addressOf(HOSTLESS, "forge", reach)).toBe(`forge:lar:///${STREAM}`);
    expect(addressOf(HOSTLESS, "herm", reach)).toBe(`lar://porch/${STREAM}`);
    expect(addressOf(HOSTLESS, "kahu-notes", reach)).toBe(`kahu:lar://default/${STREAM}`);
    expect(addressOf(HOSTLESS, "ilo-daemon", reach)).toBe(`ilo-face:lar:///${STREAM}`);
    expect(addressOf("$:/config/x", "ilo-daemon", reach)).toBe("ilo-face:lar:///#$%3A/config/x");
    expect(addressOf(HOSTLESS, "default", { ...reach, here: "forge" })).toBe(`mara-face:lar:///${STREAM}`);
    expect(addressOf(HOSTLESS, "unlabelled", reach)).toBeNull();
  });

  test("a realm's own wiki reads blank under its owner; its wiki at the slug `default` keeps that word, which never names the caller's default", () => {
    // Another label claims the bare word `kahu`, so the realm's own wiki answers under its owner alone.
    const realms = islandBookOfRecords([
      { title: islandLabelTitle("worn", "default"), petname: "default" }, { title: islandLabelTitle("worn", "porch"), petname: "kahu", space: "porch" },
      { title: islandLabelTitle("kahu", "kahu"), space: "kahu-own" }, { title: islandLabelTitle("kahu", "default"), space: "kahu-default" },
    ]);
    const at = { book: realms };
    const space = (title: string) => foldAddressParams({ title }, realms).params?.["recipe"];
    expect(addressOf(HOSTLESS, "kahu-own", at)).toBe(`kahu:lar:///${STREAM}`);
    expect(space(`kahu:lar:///${STREAM}`)).toBe("kahu-own");
    expect(addressOf("Room 4", "kahu-own", at)).toBe("kahu:lar:///#Room%204");
    expect(spokenParams({ filter: "[all[]]", recipe: "kahu-own" }, at)).toEqual({ title: "kahu:lar:///", filter: "[all[]]" });
    expect(addressOf(HOSTLESS, "kahu-default", at)).toBe(`kahu:lar://default/${STREAM}`);
    expect(space(`kahu:lar://default/${STREAM}`)).toBe("kahu-default");
    expect(space(`lar://default/${STREAM}`)).toBe("default");
    expect(addressOf(HOSTLESS, "porch", at)).toBe(`lar://kahu/${STREAM}`);
    // A realm holding no wiki of its own pet name: the blank form refuses, so the `default` word stands as the one road back.
    expect(foldAddressParams({ title: `kahu:lar:///${STREAM}` }, book).refusal).toMatchObject({ reason: "address-owner-unknown" });
  });

  test("RED: a seat with a blank wiki names that face's own daemon wiki; the worn face's own folds away; a seat nobody holds refuses", () => {
    const book = islandBookOf({ labels: {} }), ctx = { book, faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["steward"] } };
    expect(readQualifiedLar(`lar://engineer@/${STREAM}`)).toMatchObject({ ok: true, lar: { who: "engineer", slug: null } });
    expect(foldAddressParams({ title: `lar://engineer@/${STREAM}` }, book, ctx)).toEqual(foldAddressParams({ title: `engineer:lar:///${STREAM}` }, book, ctx));
    expect(foldAddressParams({ title: `lar://mara@/${STREAM}` }, book, ctx).params).toEqual({ title: HOSTLESS });
    expect(foldAddressParams({ title: `lar://steward@/${STREAM}` }, book, ctx).refusal?.reason).toBe("face-not-open");
    expect(foldAddressParams({ title: `lar://stranger@/${STREAM}` }, book, ctx).refusal?.reason).toBe("address-who-unknown");
    expect(refusal({ title: `lar://stranger@/${STREAM}` })).toBe("address-who-unknown");
    for (const word of ["lar://engineer@/", `engineer:lar://engineer@/${STREAM}`]) { const r = readQualifiedLar(word); expect(r.ok && qualifiedLarText(r.lar), word).toBe(word); }
    expect(readQualifiedLar(`lar://mara:operator@/${STREAM}`), "a session speaker names its host").toEqual({ ok: false, refusal: "slug-malformed" });
    expect(readQualifiedLar(`lar://@/${STREAM}`)).toEqual({ ok: false, refusal: "who-malformed" });
  });

  test("★ a refusal's cure keeps the wiki it was asked for, and folds as written; where no wiki answers it names none ★", () => {
    const book = islandBookOf({ labels: { library: "library" } }), ctx = { book, faces: { mara: "default" }, visits: { self: 0, lit: {}, dark: [] } };
    const refused = foldAddressParams({ title: `mara:lar://library/${STREAM}` }, book, ctx).refusal;
    expect(refused).toMatchObject({ reason: "address-out-of-reach", cure: { title: `lar://library/${STREAM}` } });
    expect(foldAddressParams({ ...refused!.cure }, book, ctx).params).toEqual({ title: HOSTLESS, recipe: "library" });
    for (const title of [`mara:lar://nowhere/${STREAM}`, `lar://nowhere/${STREAM}`, `ghost:lar:///${STREAM}`]) {
      const none = foldAddressParams({ title }, book, ctx).refusal;
      expect(none?.reason, title).toMatch(/^address-(out-of-reach|owner-unknown)$/);
      expect(none?.cure, title).toBeUndefined();
      expect(none?.detail, title).not.toContain(`title=${HOSTLESS}`);
    }
  });

  test("a face stands as a realm and `daemon` names its own wiki there, by pet name or by the id it signs with there", () => {
    const book = islandBookOf({ labels: {} }), keys: Record<string, string> = { "140ae733af31": "mara", "35c8c83c5ecf": "engineer" };
    const ctx = { book, faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["steward"], whoOf: (id: string, wiki: string) => (wiki === "daemon" ? keys[id] ?? null : null) } };
    const fold = (title: string) => foldAddressParams({ title }, book, ctx);
    const visited = fold(`engineer:lar:///${STREAM}`);
    expect(visited).toMatchObject({ params: { title: HOSTLESS, target: "h1" }, visit: "engineer" });
    for (const asked of ["lar://engineer@daemon/", "engineer:lar://daemon/", "lar://35c8c83c5ecf@daemon/"]) expect(fold(`${asked}${STREAM}`), asked).toEqual(visited);
    for (const asked of ["lar://daemon/", "lar://mara@daemon/", "mara:lar://daemon/", "lar://140ae733af31@daemon/"]) expect(fold(`${asked}${STREAM}`).params, asked).toEqual({ title: HOSTLESS, recipe: "default" });
    expect(fold(`lar://steward@daemon/${STREAM}`).refusal?.reason).toBe("face-not-open");
    expect(fold(`lar://stranger@daemon/${STREAM}`).refusal?.reason).toBe("address-who-unknown");
    // A program asks by id; every answer speaks the pet name.
    expect(addressOf(HOSTLESS, "default", ctx, "engineer")).toBe(`engineer:lar:///${STREAM}`);
    // A realm that wears no face binds no `daemon`.
    expect(fold(`kahu:lar://daemon/${STREAM}`).refusal?.reason).toBe("address-out-of-reach");
  });

  test("an id opens a face beside the wiki it signs there, and nowhere else", () => {
    const G = "aaaaaaaaaaaa", C = "bbbbbbbbbbbb", signs: Record<string, Record<string, string>> = { garden: { [G]: "mara" }, choir: { [C]: "engineer" } };
    const book = islandBookOf({ labels: { garden: "garden", choir: "choir" } });
    const ctx = { faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["steward"], whoOf: (id: string, wiki: string) => signs[wiki]?.[id] ?? null } };
    const fold = (title: string, more = {}) => foldAddressParams({ title }, book, { ...ctx, ...more });
    expect(fold(`lar://${C}@choir/${STREAM}`)).toEqual(fold(`lar://engineer@choir/${STREAM}`));
    expect(fold(`lar://${G}@garden/${STREAM}`).params).toMatchObject({ recipe: "garden" });
    // Kai pastes garden's id onto a choir page: the click there tells nobody whose it reads.
    expect(fold(`lar://${G}@choir/${STREAM}`).refusal?.reason).toBe("address-who-unknown");
    expect(fold(`lar://${G}@/${STREAM}`, { here: "choir" }).refusal?.reason).toBe("address-who-unknown");
    expect(fold(`lar://${C}@/${STREAM}`, { here: "choir" })).toMatchObject({ visit: "engineer" });
  });

  test("a locked face the book leaves out reads word for word as a stranger, and a put says nothing got saved", () => {
    const book = islandBookOf({ labels: {} }), ctx = { faces: { mara: "default" }, visits: { self: 0, lit: {}, dark: [] } };
    const said = (name: string, more = {}) => foldAddressParams({ title: `lar://${name}@daemon/${STREAM}` }, book, { ...ctx, ...more }).refusal!;
    expect(said("steward").detail.replaceAll("steward", "X")).toBe(said("stranger").detail.replaceAll("stranger", "X"));
    expect(said("steward").detail).not.toMatch(/not saved/);
    expect(said("steward", { leaving: true }).detail).toContain("the words were not saved");
  });

  test("a renamed realm opens its starting place, beside another wiki that shares its new name", () => {
    const realms = [{ owner: "kitchen", slug: "cooking", starts: true as const, wore: ["cooking"] }, { owner: "kitchen", slug: "kitchen" }];
    const book = islandBookOfRecords([], { realms }), labelled = islandBookOfRecords(["cooking", "kitchen"].map((slug) => ({ title: islandLabelTitle("worn", slug), petname: slug, space: slug })), { realms });
    const at = (title: string) => foldAddressParams({ title }, labelled, { realms }).params?.["recipe"];
    expect(at(`kitchen:lar:///${STREAM}`)).toBe("cooking");
    expect(at(`cooking:lar:///${STREAM}`)).toBe("cooking");
    expect(at(`kitchen:lar://kitchen/${STREAM}`)).toBe("kitchen");
    expect(addressOf(HOSTLESS, "cooking", { book: labelled, realms })).toBe(`kitchen:lar:///${STREAM}`);
    expect(addressOf(HOSTLESS, "kitchen", { book: labelled, realms })).toBe(`lar://kitchen/${STREAM}`);
    expect(foldAddressParams({ title: `kitchen:lar:///${STREAM}` }, book, { realms }).refusal?.reason).toBe("address-out-of-reach");
  });

  test("a realm's own name in the wiki slot opens its starting place, where no wiki wears the word", () => {
    const realms = [{ owner: "kitchen", slug: "cooking", starts: true as const, wore: ["galley"] }, { owner: "kitchen", slug: "notes" }];
    const book = islandBookOfRecords(["cooking", "notes"].map((slug) => ({ title: islandLabelTitle("worn", slug), petname: slug, space: slug })), { realms });
    const at = (title: string) => foldAddressParams({ title }, book, { realms, faces: { mara: "default" } });
    for (const place of ["kitchen:lar://kitchen/", "lar://kitchen/", "galley:lar://kitchen/", "kitchen:lar://cooking/"]) expect(at(`${place}${STREAM}`).params?.["recipe"], place).toBe("cooking");
    expect(at(`kitchen:lar://notes/${STREAM}`).params?.["recipe"]).toBe("notes");
    expect(at(`lar://mara/${STREAM}`).refusal?.reason).toBe("address-out-of-reach");
  });

  test("a who belongs in an ask: whatever seat a call names, the printed address names the realm, carries no who@, and reads the same record", () => {
    const house = { book, faces: { "mara-face": "default" }, visits: { self: 0, lit: { "ilo-face": 1 }, dark: [] } };
    for (const [asked, printed] of [[`lar://ilo-face@default/${STREAM}`, `ilo-face:${HOSTLESS}`], [`lar://mara-face@default/${STREAM}`, HOSTLESS], [`lar://mara-face@forge/${STREAM}`, `forge:${HOSTLESS}`]] as const) {
      const folded = foldAddressParams({ title: asked }, book, house);
      if (folded.refusal !== undefined) throw new Error(folded.refusal.detail);
      const address = addressOf(String(folded.params["title"]), String(folded.params["recipe"] ?? "default"), house, folded.visit);
      expect(address).toBe(printed);
      const again = foldAddressParams({ title: address! }, book, house);
      expect([again.params?.["title"], again.params?.["recipe"] ?? "default", again.params?.["target"]]).toEqual([folded.params["title"], folded.params["recipe"] ?? "default", folded.params["target"]]);
    }
    expect(addressOf(HOSTLESS, "herm", { book: islandBookOf({ labels: { "mara@herm": "herm" } }) })).toBeNull();
    // A cure that repeats a refused call never repeats the fault.
    const twoFaces = foldAddressParams({ title: `mara-face:lar://ilo-face@default/${STREAM}` }, book, house);
    expect(twoFaces.refusal).toMatchObject({ reason: "address-target-crossed" });
    expect(twoFaces.refusal?.cure).toBeUndefined();
  });

  test("a lit face's visit reads back under that face's realm, and a spoken visit carries its face in the title", () => {
    const house = { book, faces: { "mara-face": "default" }, visits: { self: 0, lit: { "ilo-face": 1 }, dark: ["quiet"] } };
    for (const title of [HOSTLESS, "Room 4", "$:/config/x", `lar://forge/${STREAM}`]) {
      const address = addressOf(title, "default", house, "ilo-face");
      expect(address, title).toMatch(/^ilo-face:lar:\/\/\//);
      expect(foldAddressParams({ title: address! }, book, house)).toEqual({ params: { title, target: "h1" }, visit: "ilo-face" });
    }
    // A NAMED wiki the visit read prints under the face's realm with the wiki's word, and folds back to the same visit.
    const named = addressOf(HOSTLESS, "notes", house, "ilo-face");
    expect(named).toBe(`ilo-face:lar://notes/${STREAM}`);
    expect(foldAddressParams({ title: named! }, book, house)).toEqual({ params: { title: HOSTLESS, target: "h1", recipe: "notes" }, visit: "ilo-face" });
    expect([faceOfVisit("h1", house), faceOfVisit("h0", house), faceOfVisit("h7", house), faceOfVisit("<atom>", house)]).toEqual(["ilo-face", undefined, null, undefined]);
    expect(spokenParams({ title: HOSTLESS, target: "h1", aperture: "arc" }, house)).toEqual({ title: `ilo-face:${HOSTLESS}`, aperture: "arc" });
    expect(spokenParams({ filter: "[all[]]", target: "h1" }, house)).toEqual({ title: "ilo-face:lar:///", filter: "[all[]]" });
    expect(spokenParams({ title: HOSTLESS, target: "h7" }, house)).toEqual({ title: HOSTLESS, target: "h7" });
  });

  test("a spoken call names its wiki in the title and drops the default; a layer and an unreached wiki keep their recipe", () => {
    expect(spokenParams({ title: HOSTLESS, recipe: "forge", aperture: "arc" }, reach)).toEqual({ title: `forge:lar:///${STREAM}`, aperture: "arc" });
    expect(spokenParams({ title: "Room 4", recipe: "default" }, reach)).toEqual({ title: "Room 4" });
    expect(spokenParams({ filter: "[all[]]", recipe: "forge" }, reach)).toEqual({ title: "forge:lar:///", filter: "[all[]]" });
    expect(spokenParams({ filter: "[all[]]", recipe: "default" }, reach)).toEqual({ filter: "[all[]]" });
    expect(spokenParams({ meme: true, tree: true, recipe: "forge" }, reach)).toEqual({ title: "forge:lar:///", meme: true, tree: true });
    expect(spokenParams({ title: "<title>", recipe: "forge" }, reach)).toEqual({ title: "forge:lar:///#<title>" });
    expect(spokenParams({ title: "<title>", recipe: "default" }, reach)).toEqual({ title: "<title>" });
    expect(spokenParams({ title: HOSTLESS, recipe: "default", bag: "daemon-canon" }, reach), "a layer alone reads beneath the daemon wiki").toEqual({ title: HOSTLESS, bag: "daemon-canon" });
    expect(spokenParams({ title: HOSTLESS, recipe: "unlabelled" }, reach)).toEqual({ title: HOSTLESS, recipe: "unlabelled" });
  });
});

describe("a rename's to= reads the same address, and two wikis refuse by name", () => {
  const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }, { title: islandLabelTitle("herm", "herm") }]);
  const OTHER = "ha.ka.ba/probe/renamed";
  const fold = (params: Record<string, unknown>) => foldRenameTarget(params, foldAddressParams(params, book), book);

  test("both ends in one wiki fold to hostless titles under that wiki; a hostless to= rides the title's wiki", () => {
    expect(fold({ title: `lar://forge/${STREAM}`, to: `lar://forge/${OTHER}` }).params).toEqual({ title: HOSTLESS, recipe: "forge", to: `lar:///${OTHER}` });
    expect(fold({ title: `lar://forge/${STREAM}`, to: `lar:///${OTHER}` }).params).toEqual({ title: HOSTLESS, recipe: "forge", to: `lar:///${OTHER}` });
    expect(fold({ title: HOSTLESS, to: `lar:///${OTHER}` }).params).toEqual({ title: HOSTLESS, to: `lar:///${OTHER}` });
    expect(fold({ title: "Room 4", to: "Room 5" }).params).toEqual({ title: "Room 4", to: "Room 5" });
  });

  test("a to= in another face's realm than the title refuses address-wikis-crossed, the face lit or locked; one realm at both ends folds", () => {
    const reach = { book, faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["quiet"] }, leaving: true };
    const move = (title: string, to: string) => foldRenameTarget({ title, to }, foldAddressParams({ title, to }, book, reach), book, reach);
    for (const [title, to] of [[HOSTLESS, `quiet:lar:///${OTHER}`], [HOSTLESS, `engineer:lar:///${OTHER}`], [`engineer:${HOSTLESS}`, `quiet:lar:///${OTHER}`]] as const) expect(move(title, to).refusal?.reason, `${title} -> ${to}`).toBe("address-wikis-crossed");
    for (const face of ["quiet", "engineer"]) for (const to of [`${face}:lar:///${OTHER}`, `lar:///${OTHER}`]) expect(move(`${face}:${HOSTLESS}`, to), to).toMatchObject({ visit: face, params: { title: HOSTLESS, to: `lar:///${OTHER}` } });
  });

  test("a to= in another wiki than the title refuses address-wikis-crossed, and a to= that cannot fold refuses by its own name", () => {
    expect(fold({ title: `lar://forge/${STREAM}`, to: `lar://herm/${OTHER}` }).refusal?.reason).toBe("address-wikis-crossed");
    expect(fold({ title: HOSTLESS, to: `lar://forge/${OTHER}` }).refusal?.reason).toBe("address-wikis-crossed");
    expect(fold({ title: `lar://forge/${STREAM}`, to: `lar:///${OTHER}`, recipe: "forge" }).refusal).toBeUndefined();
    expect(fold({ title: HOSTLESS, to: `lar://elsewhere/${OTHER}` }).refusal?.reason).toBe("address-out-of-reach");
    expect(fold({ title: HOSTLESS, to: `lar://elsewhere/${OTHER}` }).refusal?.detail).toMatch(/^to=/);
  });
});

describe("a realm label names its wiki, and both spellings of the realm's own wiki name one record", () => {
  // THE LIVE HOUSE'S SHAPE: four realms (forge, herm, kahu, library), one wiki each, a bag of the same name. The forge carries the
  // shipped label; the others stand as the recipes the vessel derives (`worn/<slug>`, the daemon wiki's slug `default` aside).
  const standing = [
    { title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") },
    ...["herm", "kahu", "library"].map((slug) => ({ title: islandLabelTitle("worn", slug), owner: "worn", slug, petname: slug, space: slug })),
  ];
  const labelled = [{ owner: "forge", slug: "forge" }, { owner: "herm", slug: "herm" }, { owner: "kahu", slug: "kahu" }, { owner: "library", slug: "library" }];
  const open = islandBookOfRecords(standing, { realms: labelled });
  const bare = islandBookOfRecords(standing);
  const X = "ha.ka.ba/probe/realm-labels.open-the.book";
  for (const realm of ["forge", "herm", "kahu", "library"]) {
    test(`RED: ${realm}:lar:///x and ${realm}:lar://${realm}/x fold to one record in the ${realm} wiki`, () => {
      const blank = foldAddressParams({ title: `${realm}:lar:///${X}` }, open);
      const named = foldAddressParams({ title: `${realm}:lar://${realm}/${X}` }, open);
      expect(blank).toEqual({ params: { title: `lar:///${X}`, recipe: realm } });
      expect(named).toEqual(blank);
      // A label names and seats no one, so the bare word reads as before and the printed address keeps its spelling.
      expect(foldAddressParams({ title: `lar://${realm}/${X}` }, open)).toEqual(foldAddressParams({ title: `lar://${realm}/${X}` }, bare));
      expect(open.wordOf(realm)).toEqual(bare.wordOf(realm));
    });
  }

  test("CONTROL: with no label the realm's words refuse as before, and a name no label holds still refuses", () => {
    expect(refusal({ title: `herm:lar:///${X}` }, bare)).toBe("address-owner-unknown");
    expect(refusal({ title: `herm:lar://herm/${X}` }, bare)).toBe("address-out-of-reach");
    expect(refusal({ title: `ghost:lar:///${X}` }, open)).toBe("address-owner-unknown");
    expect(refusal({ title: `ghost:lar://ghost/${X}` }, open)).toBe("address-out-of-reach");
    // A realm's label does not lend its name to another realm's wiki.
    expect(refusal({ title: `kahu:lar://herm/${X}` }, open)).toBe("address-out-of-reach");
  });

  test("a label naming a wiki this vessel stands none of refuses out of reach, in the label's own words, never as an unknown realm", () => {
    const book = islandBookOfRecords(standing, { realms: [...labelled, { owner: "attic", slug: "attic" }] });
    const ctx = { realms: [...labelled, { owner: "attic", slug: "attic" }] };
    for (const title of [`attic:lar:///${X}`, `attic:lar://attic/${X}`]) {
      const folded = foldAddressParams({ title }, book, ctx);
      expect(folded.refusal?.reason, title).toBe("address-out-of-reach");
      expect(folded.refusal?.detail, title).toMatch(/realm label names it/);
    }
    // Without the realms in the context the refusal keeps its present words.
    expect(foldAddressParams({ title: `attic:lar:///${X}` }, book).refusal?.reason).toBe("address-owner-unknown");
  });

  test("a label added or renamed reads at the next fold: the book is built per call from the labels as they stand", () => {
    const before = islandBookOfRecords(standing, { realms: [{ owner: "herm", slug: "herm" }] });
    const after = islandBookOfRecords(standing, { realms: [{ owner: "hermes", slug: "herm" }] });
    expect(refusal({ title: `hermes:lar://herm/${X}` }, before)).toBe("address-out-of-reach");
    expect(foldAddressParams({ title: `hermes:lar://herm/${X}` }, after).params).toEqual({ title: `lar:///${X}`, recipe: "herm" });
    expect(refusal({ title: `herm:lar://herm/${X}` }, after)).toBe("address-out-of-reach");
  });
});

describe("wikiTitle spells what the fold reads", () => {
  const book = islandBookOf({ labels: { forge: "forge" } });
  test("every title shape a script holds folds back to that title in that wiki", () => {
    for (const title of ["lar:///ha.ka.ba/x/y", "lar:///ha.ka.ba/x#/slot", "lar:///engine.filter.pages", "Room 4", "$:/config/lares/x", "a: b (c)'s * #1", "lar:///t/x"]) {
      const folded = foldAddressParams({ title: wikiTitle("forge", title) }, book);
      expect(folded.refusal, title).toBeUndefined();
      expect(folded.params, title).toEqual({ title, recipe: "forge" });
    }
  });
  test("no title names the wiki whole; the daemon wiki's word leaves a title as it stands", () => {
    expect(foldAddressParams({ title: wikiTitle("forge"), filter: "[all[]]" }, book).params).toEqual({ recipe: "forge", filter: "[all[]]" });
    expect(foldAddressParams({ title: wikiTitle("default"), filter: "[all[]]" }, book)).toMatchObject({ params: { filter: "[all[]]" } });
    expect(foldAddressParams({ title: wikiTitle("default"), meme: "true" }, book).params).not.toHaveProperty("title");
    expect(wikiTitle("default", "Room 4")).toBe("Room 4");
    expect(wikiTitle(null, "lar:///ha.ka.ba/x")).toBe("lar:///ha.ka.ba/x");
  });
});

describe("a call that spoke recipe= says itself again as an address", () => {
  const book = islandBookOf({ labels: { forge: "forge" } });
  const reach = { book, visits: { self: 0, lit: { engineer: 1 }, dark: [] }, faces: { steward: "default" } };
  test("every shape loses the word, and folds back to the wiki it named", () => {
    for (const said of [
      { title: "lar:///ha.ka.ba/x", recipe: "forge", aperture: "arc" }, { title: "Room 4", recipe: "forge" }, { filter: "[all[]]", recipe: "forge" },
      { meme: "true", recipe: "forge" }, { title: "Room 4", recipe: "default" }, { filter: "[all[]]", recipe: "default" }, { title: "$:/x", recipe: "forge", bag: "forge" },
    ]) {
      const again = addressedParams(said, reach);
      expect(again, JSON.stringify(said)).not.toHaveProperty("recipe");
      const folded = foldAddressParams(again, book, reach);
      expect(folded.refusal, JSON.stringify(again)).toBeUndefined();
      const { recipe, ...rest } = said;
      expect(folded.params, JSON.stringify(again)).toMatchObject(recipe === "default" ? rest : { ...rest, recipe });
    }
  });
  test("a title that names a place wins; a word no label binds still rides as an address", () => {
    expect(addressedParams({ title: "lar://forge/ha.ka.ba/x", recipe: "herm" }, reach)).toEqual({ title: "lar://forge/ha.ka.ba/x" });
    expect(addressedParams({ title: "Room 4", recipe: "nowhere" }, reach)).toEqual({ title: "lar://nowhere/#Room%204" });
  });
});

describe("a place named whole, for an act that makes, moves or renames one", () => {
  const book = islandBookOf({ labels: { garden: "id-g", "garden:garden": "id-g", "garden:notes": "id-n", "yard:tools": "id-t" } });
  const reach = { faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["referee"] } };
  const place = (title: string, more = {}) => { const got = placeAsked(title, book, { ...reach, ...more }); return got.refusal === undefined ? got.place : got.refusal.reason; };

  test("RED: it answers the words typed and what stands there now, a second wiki of one word in another realm included", () => {
    expect(place("garden:lar://notes/")).toEqual({ realm: "garden", wiki: "notes", id: "id-n" });
    expect(place("garden:lar:///")).toEqual({ realm: "garden", wiki: "", id: "id-g" });
    expect(place("yard:lar://notes/")).toEqual({ realm: "yard", wiki: "notes", id: null });
    expect(place("meadow:lar:///")).toEqual({ realm: "meadow", wiki: "", id: null });
    expect(place("meadow:lar://notes/")).toEqual({ realm: "meadow", wiki: "notes", id: null });
    expect(place("lar://todo/"), "no realm typed").toEqual({ realm: "", wiki: "todo", id: null });
  });

  test("RED: nothing it could not see reads as an empty place", () => {
    expect(place("lar://todo/", { visits: { ...reach.visits, bookWaits: true } }), "my own names still travel here").toBe("address-not-here-yet");
    expect(place("garden:lar://shed/", { realms: [{ owner: "garden", slug: "shed" }] }), "a label names a wiki that stands in no engine").toBe("address-out-of-reach");
    expect(place("referee:lar://notes/"), "a shut face").toBe("face-not-open");
    expect(place("engineer:lar://notes/"), "an open face's own realm").toBe("address-target-crossed");
    expect(place("lar://stranger@notes/")).toBe("address-who-unknown");
  });

  test("a page, a plain title and a broken address name no place", () => {
    for (const title of ["garden:lar://notes/ha.ka.ba/x", "garden:lar://notes/#Room%204"]) expect(place(title), title).toBe("address-names-a-page");
    for (const title of ["Room 4", "a:b:lar:///", "garden:lar://No Tes/"]) expect(place(title), title).toMatch(/^address-(malformed|never-stands)$/);
  });
});
