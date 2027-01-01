/**
 * handed-wiki — two wikis of one word both reach a reader, each under the id its maker gave it, and the reader's own book turns words.
 *
 *   HW1 — a catalog lists each handed wiki by its id and published name, and the word its maker keeps for it nowhere
 *   HW2 — an own wiki keeps the word; a handed one answers `<maker>@<word>`; both answer whichever arrived first
 *   HW3 — a handed wiki with no own one of its word answers to the word
 *   HW4 — two makers' wikis of one word and none of the reader's: the bare word refuses and names both
 *   HW5 — a link stored in a shared wiki reads the maker's wiki for both readers
 *   HW7 — a bag shared alone lists as no wiki, and answers to its published name
 */
import { wikiNamed } from "../src/address-fold.js";
import { describe, expect, it } from "vitest";
import { addressOf, foldAddressParams } from "../src/address-fold.js";
import { calledOf, handedBagsMeant, handleWord, handedWikisOf, type HandedWiki } from "../src/handed-wiki.js";
import { seatHouseCanon } from "../src/house-canon.js";
import type { RealmWord } from "../src/island.js";
import { bookOf as mineOf, idOf, namesOf } from "./support/names.js";
import { bagUri, recipeUri } from "../src/lar-uris.js";
/** The id one maker's book gave their wiki, as everyone holds it: opaque, and apart for each maker. */
const heldAs = (maker: string, word: string): string => idOf(`${word} ${maker}`);

const MARA = "1b1b1b1b-0000-4000-8000-000000000001", BRAM = "2c2c2c2c-0000-4000-8000-000000000002";
const given = (maker: string, word = "notes"): HandedWiki => ({ slug: heldAs(maker, word), handle: word, maker });
const bookOf = (own: string[], handed: HandedWiki[], opts: { within?: string; realms?: RealmWord[] } = {}) => namesOf(["default"], { mine: mineOf(...own), handed, ...opts });
const reads = (book: ReturnType<typeof bookOf>, title: string) => { const folded = foldAddressParams({ title }, book); return folded.refusal?.reason ?? folded.params?.["recipe"]; };
const PAGE = "ha.ka.ba/page", mara = given(MARA), bram = given(BRAM);

seatHouseCanon(["sdm"]);

describe("a handed wiki rests under its maker's id, and the word lives at the shore", () => {
  it("HW1 — a catalog lists each handed wiki by its id and its published name; one with no name shows its id, and the house's canon lists as nobody's", () => {
    const entry = (slug: string, meta: object) => [recipeUri("catalog", slug), { tiddler: { title: recipeUri("catalog", slug), text: "" }, meta }] as const;
    const catalog = { tiddlers: Object.fromEntries([entry("id-a", { shareMaker: MARA, shareHandle: "Ana's Garden", shareWore: "old yard" }), entry("id-b", { shareMaker: BRAM }), entry("id-c", {}), entry("sdm", { shareMaker: MARA }), entry("id-d", { shareMaker: MARA, deleted: true })]) } as never;
    const held = handedWikisOf(catalog);
    expect(held).toEqual([{ slug: "id-a", maker: MARA, handle: "Ana's Garden", wore: ["old", "yard"] }, { slug: "id-b", maker: BRAM }]);
    expect(held.map(calledOf)).toEqual(["anas-garden", "id-b"]);
  });

  it("HW2 — my own wiki keeps its word, the handed one answers beside it, and each answer folds back", () => {
    for (const handed of [[mara, bram], [bram, mara]]) {
      const book = bookOf(["notes"], handed, { realms: [{ owner: "mara", slug: "notes", space: mara.slug, maker: true }] });
      expect([reads(book, `lar://notes/${PAGE}`), reads(book, `lar://mara@notes/${PAGE}`), reads(book, `lar://${bram.slug}/${PAGE}`)]).toEqual([idOf("notes"), mara.slug, bram.slug]);
      expect(addressOf(`lar:///${PAGE}`, mara.slug, { names: book })).toBe(`lar://${mara.slug}/${PAGE}`);
      expect(addressOf(`lar:///${PAGE}`, idOf("notes"), { names: book })).toBe(`lar://notes/${PAGE}`);
    }
  });

  it("HW8 — a published name: its plain word opens the wiki, the maker's own word opens nothing, and the id always does", () => {
    expect(["Ana's Garden", "Café à la Mer", "  Ko\u02bbolau  ", "2027"].map(handleWord)).toEqual(["anas-garden", "cafe-a-la-mer", "koolau", "2027"]);
    expect(["庭", "!!!", "Ana 庭"].map(handleWord), "no alphabet gets guessed at").toEqual([null, null, null]);
    const garden: HandedWiki = { ...mara, handle: "Ana's Garden" };
    expect([calledOf(mara), calledOf(garden)]).toEqual(["notes", "anas-garden"]);
    const book = bookOf([], [garden]);
    expect(reads(book, `lar://anas-garden/${PAGE}`)).toBe(mara.slug);
    expect(reads(book, `lar://notes/${PAGE}`), "her own word leads the reader nowhere").not.toBe(mara.slug);
    expect(addressOf(`lar:///${PAGE}`, mara.slug, { names: book })).toBe(`lar://anas-garden/${PAGE}`);
    const moved: HandedWiki = { ...mara, handle: "The Rose Yard", wore: ["anas-garden"] };
    expect(reads(bookOf([], [moved]), `lar://anas-garden/${PAGE}`), "a link under the name it wore still leads there").toBe(mara.slug);
    expect(addressOf(`lar:///${PAGE}`, mara.slug, { names: bookOf([], [moved]) })).toBe(`lar://the-rose-yard/${PAGE}`);
    expect(reads(bookOf(["anas-garden"], [moved]), `lar://anas-garden/${PAGE}`), "until something of mine wears it").toBe(idOf("anas-garden"));
    const taken = bookOf([], [moved, { ...bram, handle: "anas garden" }]), named = foldAddressParams({ title: `lar://anas-garden/${PAGE}` }, taken).refusal;
    expect(named?.reason, "another maker publishing the word takes no old link").toBe("address-word-shared");
    for (const word of ["the-rose-yard", bram.slug]) expect(named?.detail).toContain(`lar://${word}/`);
    for (const wiki of [mara.slug, bram.slug]) expect(reads(taken, addressOf(`lar:///${PAGE}`, wiki, { names: taken }) ?? ""), "each answer folds back").toBe(wiki);
    expect(reads(bookOf([], [{ ...mara, slug: heldAs(MARA, "garden"), handle: "rose", wore: ["tools"] }, given(BRAM, "tools")], { within: BRAM }), `lar://tools/${PAGE}`), "inside Bram's wiki his own word stands").toBe(heldAs(BRAM, "tools"));
    expect(reads(bookOf([], [moved, { ...bram, handle: "bram", wore: ["anas-garden"] }]), `lar://anas-garden/${PAGE}`), "two that wore it: neither gets picked").toBe("address-word-shared");
    for (const word of ["herm", "crossroads", "daemon", "default", "catalog", "library", "floor", "lararium", "tw5-docs"]) for (const given of [{ ...mara, handle: word }, { ...mara, handle: "rose", wore: [word] }])
      expect(reads(bookOf([], [given]), `lar://${word}/${PAGE}`), `${word} stays the house's own, listed or not`).not.toBe(mara.slug);
    expect(reads(bookOf([], [{ ...mara, handle: "Herm" }], { realms: [{ owner: "mara", slug: "notes", space: mara.slug, maker: true }] }), `lar://mara@herm/${PAGE}`), "beside its maker it still opens").toBe(mara.slug);
    const own = bookOf(["anas-garden"], [garden]);
    expect([reads(own, `lar://anas-garden/${PAGE}`), reads(own, `lar://${mara.slug}/${PAGE}`)], "my own wiki of that word keeps it").toEqual([idOf("anas-garden"), mara.slug]);
    expect(reads(bookOf([], [garden, { ...bram, handle: "anas garden" }]), `lar://anas-garden/${PAGE}`), "two makers, one published word: neither gets picked").toBe("address-word-shared");
    expect(reads(bookOf([], [garden], { within: MARA }), `lar://${mara.slug}/${PAGE}`), "a link she stored in it carries the id, and still means it").toBe(mara.slug);
  });

  it("HW9 — every small book: what shows for a wiki opens it, and a word two makers wore or wear opens neither's wiki", () => {
    const words = ["garden", "forge"], makers = [MARA, BRAM, "3d3d3d3d-0000-4000-8000-000000000003"], looks = words.flatMap((now) => [[], ...words.filter((w) => w !== now).map((w) => [w])].map((wore) => ({ now, wore })));
    const faults: string[] = [];
    for (const own of [[], ["garden"], ["forge"]]) for (const a of looks) for (const b of looks) for (const c of [null, ...looks]) {
      const handed = [a, b, c].flatMap((look, i) => look === null ? [] : [{ ...given(makers[i]!, `w${i}`), handle: look.now, wore: look.wore }]), book = bookOf(own, handed);
      const told = JSON.stringify([own, a, b, c]);
      for (const space of [...own.map(idOf), ...handed.map((h) => h.slug)]) {
        const shown = addressOf(`lar:///${PAGE}`, space, { names: book });
        if (shown === null || reads(book, shown) !== space) faults.push(`${told}: ${space} shows ${shown}`);
      }
      for (const word of words.filter((w) => !own.includes(w))) {
        const claims = handed.filter((h) => h.handle === word || h.wore.includes(word)), opens = reads(book, `lar://${word}/${PAGE}`);
        if (claims.length === 1 ? opens !== claims[0]!.slug : claims.length > 1 && opens !== "address-word-shared") faults.push(`${told}: ${word} opens ${opens} of ${claims.length}`);
      }
    }
    expect([faults.length, faults.slice(0, 6)]).toEqual([0, []]);
  });

  it("HW3 — with none of mine the word means the one handed wiki, and a house that stands a wiki of the word keeps it", () => {
    const book = bookOf([], [mara, given(MARA, "forge")]);
    expect(reads(book, `lar://notes/${PAGE}`)).toBe(mara.slug);
    expect(addressOf(`lar:///${PAGE}`, mara.slug, { names: book })).toBe(`lar://notes/${PAGE}`);
    expect([reads(book, `lar://forge/${PAGE}`), reads(book, `forge:lar:///${PAGE}`)], "as a wiki, and as the realm of its own name").toEqual([heldAs(MARA, "forge"), heldAs(MARA, "forge")]);
    expect(reads(bookOf(["forge"], [given(MARA, "forge")]), `lar://forge/${PAGE}`), "CONTROL: my own forge keeps the word").toBe(idOf("forge"));
    expect(reads(namesOf(["forge"], { handed: [given(MARA, "forge")] }), `lar://forge/${PAGE}`), "CONTROL: so does one the house stands").toBe("forge");
    expect(reads(bookOf([], [mara], { realms: [{ owner: "lei", slug: "notes" }] }), `lei:lar://notes/${PAGE}`), "a realm's label reaches the wiki its word means").toBe(mara.slug);
  });

  it("HW4 — two makers and none of mine: the bare word refuses and names both", () => {
    const book = bookOf([], [mara, bram], { realms: [{ owner: "mara", slug: "notes", space: mara.slug, maker: true }, { owner: "bram", slug: "notes", space: bram.slug, maker: true }] });
    const refusal = foldAddressParams({ title: `lar://notes/${PAGE}` }, book).refusal;
    expect(refusal?.reason).toBe("address-word-shared");
    expect(refusal?.detail).toContain(`lar://${mara.slug}/ (from mara)`);
    expect(refusal?.detail).toContain(`lar://${bram.slug}/ (from bram)`);
    expect([reads(book, `lar://mara@notes/${PAGE}`), reads(book, `lar://bram@notes/${PAGE}`)]).toEqual([mara.slug, bram.slug]);
  });

  it("HW5 — a link the maker stored reads her wiki in her book and in her reader's, inside the shared wiki", () => {
    expect(reads(bookOf(["notes", "garden"], []), `lar://garden/${PAGE}`)).toBe(idOf("garden"));
    const reader = bookOf(["notes", "garden"], [mara, given(MARA, "garden"), bram], { within: MARA });
    expect([reads(reader, `lar://garden/${PAGE}`), reads(reader, `lar://notes/${PAGE}`), reads(reader, `lar://${idOf("notes")}/${PAGE}`)]).toEqual([heldAs(MARA, "garden"), mara.slug, idOf("notes")]);
    expect(reads(bookOf(["forge"], [given(MARA, "forge")], { within: MARA }), `lar://forge/${PAGE}`)).toBe(heldAs(MARA, "forge"));
  });

  it("HW7 — a bag shared alone lists as no wiki, and answers to its published name", () => {
    const lent = bagUri("id-t"), catalog = { tiddlers: {
      [bagUri("cooking")]: { tiddler: { title: bagUri("cooking"), text: "automerge:maras" }, meta: {} },
      [lent]: { tiddler: { title: lent, text: "automerge:brams" }, meta: { shareHanded: "{}", shareMaker: BRAM, shareHandle: "Tools", shareKind: "bag" } },
    } } as never;
    expect([handedWikisOf(catalog), handedBagsMeant(catalog, "tools"), handedBagsMeant(catalog, "cooking")]).toEqual([[], [lent], []]);
  });
});

describe("an act that takes a whole wiki", () => {
  const realms = [{ owner: "mara", slug: "notes", space: mara.slug, maker: true as const }, { owner: "bram", slug: "notes", space: bram.slug, maker: true as const }];
  const reach = (own: readonly string[], handed: readonly HandedWiki[], more: object = {}) => ({ names: bookOf([...own], [...handed], { realms }), realms, faces: { ana: "default" }, visits: { self: 0, lit: { mara: 1 }, dark: ["bram"] }, ...more });

  it("RED: a friend's name, a capital, an address and a bare word all name the wiki that friend handed over", () => {
    const one = reach([], [mara]);
    for (const word of ["notes", "Notes", "lar://notes/", "mara@notes", "lar://mara@notes/", "lar://Mara@Notes/", "mara:lar://notes/", mara.slug, `lar://${mara.slug}/`]) expect(wikiNamed(word, one), word).toEqual({ space: mara.slug });
  });

  it("RED: my own wiki answers its bare word, and my friend's answers beside my friend's name", () => {
    const both = reach(["notes"], [mara]);
    expect([wikiNamed("notes", both), wikiNamed("ana@notes", both), wikiNamed("mara@notes", both)]).toEqual([{ space: idOf("notes") }, { space: idOf("notes") }, { space: mara.slug }]);
  });

  it("RED: a word two friends share refuses and offers a way to name each; each friend's name picks one, locked or open", () => {
    const two = reach([], [mara, bram]);
    expect(wikiNamed("notes", two)).toMatchObject({ refusal: { reason: "address-word-shared" } });
    expect([wikiNamed("mara@notes", two), wikiNamed("bram@notes", two)]).toEqual([{ space: mara.slug }, { space: bram.slug }]);
  });

  it("a page, a blank wiki, a stranger and a friend who shared nothing refuse; a word no book holds rides on to the act", () => {
    const one = reach([], [mara]), why = (word: string) => (wikiNamed(word, one) as { refusal?: { reason: string } }).refusal?.reason;
    expect(why("lar://notes/ha.ka.ba/x")).toBe("address-names-a-page");
    expect(why("lar://notes/#Soup")).toBe("address-names-a-page");
    expect(why("lar:///")).toBe("address-names-no-wiki");
    expect(why("lar://zed@notes/")).toBe("address-who-unknown");
    expect(why("bram@garden")).toBe("address-who-unknown");
    expect(why("mara@garden")).toBe("address-who-unknown");
    expect(wikiNamed("Left", one)).toEqual({ space: "left" });
  });

  it("RED: a wiki this face left still answers its friend's name, so the same words bring it back", () => {
    expect(wikiNamed("lar://mara@notes/", reach([], []))).toEqual({ space: mara.slug });
  });
});
