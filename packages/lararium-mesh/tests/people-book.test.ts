/** PEOPLE AND CIRCLES IN ONE NAMES BOOK: what a typed follow saves, and what two devices apart come to when they meet. */
import { describe, expect, test } from "vitest";
import { circlesIn, followIn, personTitle, unfollowIn, type PeopleChange } from "../src/people-book.js";
import { NAMES_BOOK, type PageToSave, type PlaceBook } from "../src/place-book.js";
import { settleTwins } from "../src/gather-twins.js";
import { openBook } from "../src/wiki-by-word.js";

const BEN = `handle-${"b".repeat(64)}`, MIA = `handle-${"c".repeat(64)}`;
function face() {
  const pages = new Map<string, PageToSave>();
  const book: PlaceBook = { titles: () => pages.keys(), page: (title) => pages.get(title) };
  const save = (all: readonly PageToSave[]): void => { for (const one of all) pages.set(one.title, one); };
  save([openBook(book, "mine")!]);
  const act = (got: PeopleChange) => { if ("refusal" in got) return got.refusal; save(got.pages); return got.moved; };
  return { pages, book, save, follow: (nym: string, circle: string, petname?: string) => act(followIn(book, { nym, circle, ...(petname === undefined ? {} : { petname }) })),
    drop: (nym: string, circle: string) => act(unfollowIn(book, { nym, circle })),
    in: (word: string) => circlesIn(book, word).map(({ people }) => people.map(({ nym, petname }) => [nym, petname])) };
}

describe("the people in my book", () => {
  test("a follow writes one page, a second circle adds a tag, and a second press moves nothing", () => {
    const ana = face();
    expect([ana.follow(BEN, "following"), ana.follow(BEN, "Family", "Benny"), ana.follow(BEN, "family"), ana.follow(BEN, "following", "Benny")]).toEqual([true, true, false, false]);
    expect([ana.in("following"), ana.in("FAMILY")]).toEqual([[[[BEN, "Benny"]]], [[[BEN, "Benny"]]]]);
    expect([...ana.pages.keys()].filter((title) => title.startsWith(`${NAMES_BOOK}handle-`))).toEqual([personTitle(BEN)]);
  });

  test("an unfollow takes one circle and leaves the page, my word and my notes", () => {
    const ana = face();
    ana.follow(BEN, "following", "Benny"); ana.follow(BEN, "family");
    ana.pages.set(personTitle(BEN), { ...ana.pages.get(personTitle(BEN))!, text: "sells kiln bricks" });
    expect([ana.drop(BEN, "following"), ana.drop(BEN, "following"), ana.in("following"), ana.in("family")]).toEqual([true, false, [[]], [[[BEN, "Benny"]]]]);
    expect(ana.pages.get(personTitle(BEN))).toMatchObject({ caption: "Benny", text: "sells kiln bricks" });
  });

  test("a block covers every other circle, and lifting it brings each back", () => {
    const ana = face();
    ana.follow(BEN, "family"); ana.follow(MIA, "family"); ana.follow(BEN, "blocked");
    expect([ana.in("family"), ana.in("blocked")]).toEqual([[[[MIA, null]]], [[[BEN, null]]]]);
    ana.drop(BEN, "blocked");
    expect(ana.in("family")).toEqual([[[BEN, null], [MIA, null]]]);
  });

  test("a mistyped id, an unmade circle and a book that has not come each say so, and save nothing", () => {
    const ana = face(), held = ana.pages.size, blank: PlaceBook = { titles: () => [], page: () => null };
    expect([ana.follow(BEN.slice(0, -1), "following"), ana.follow(BEN, "  "), ana.drop(BEN, "chess")]).toEqual(["no-such-person", "no-such-circle", "no-such-circle"]);
    expect([followIn(blank, { nym: BEN, circle: "chess" }), ana.pages.size]).toEqual([{ refusal: "not-here-yet" }, held]);
  });

  test("two devices each make family apart: one word reads both, they join at the meeting, and one unfollow takes her out whole", () => {
    const laptop = face(), phone = face();
    laptop.follow(BEN, "family"); phone.follow(MIA, "family");
    laptop.save([...phone.pages.values()]);
    expect(laptop.in("family").flat().map(([nym]) => nym).sort()).toEqual([BEN, MIA]);
    for (const { pages } of settleTwins(laptop.book, () => true)) laptop.save(pages);
    expect(laptop.in("family")).toEqual([[[BEN, null], [MIA, null]]]);
    expect([laptop.drop(MIA, "family"), laptop.in("family")]).toEqual([true, [[[BEN, null]]]]);
  });
});
