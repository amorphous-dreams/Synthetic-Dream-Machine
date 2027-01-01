/**
 * people-book — THE PEOPLE AND THE CIRCLES IN ONE FACE'S NAMES BOOK: what a follow saves, what an unfollow saves, and who stands where.
 *
 * A person stands as one page, titled by the lasting id of their public name, and wears the title of each circle they stand in as a tag. A circle
 * stands as a thing of the book (`names: circle`) under an id by chance, or as one of the three the house ships. TiddlyWiki reads the same
 * tags on a page (`people.in`, lar:///ha.ka.ba/lararium/tw5/people/functions), so a press on a box and a typed line write one thing.
 *
 * A PERSON NOBODY HAS HEARD FROM STILL GETS A PAGE. Their id grows from the first signed act of their name, so a card that comes later proves
 * itself against it or never counts. The answer says no card has come (`heard`), and an id of the wrong shape refuses at once.
 *
 * TWO CIRCLES UNDER ONE WORD read together until their devices meet, so an unfollow by word takes the person out of each.
 *
 * Pure: a book in, pages out. It opens no document, holds no key and asks no board.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-two-stacks
 */
import { parseTitleList } from "./field-form.js";
import { linksOf, livingLink, NAMES_BOOK, readWord, wordKey, type PageToSave, type PlaceBook } from "./place-book.js";
import { makeThing } from "./wiki-by-word.js";

/** The circles the house ships in its own shadows, each titled by its word; `covers` lies over every other circle. */
export const HOUSE_CIRCLES: readonly { readonly word: string; readonly covers?: true }[] = [{ word: "following" }, { word: "muted" }, { word: "blocked", covers: true }];
const PERSON = /^handle-[0-9a-f]{64}$/;
/** Whether `nym` spells the lasting id of a public name. */
export const spellsPerson = (nym: string): boolean => PERSON.test(nym);
/** The title of a person's page. */
export const personTitle = (nym: string): string => NAMES_BOOK + nym;

export interface PersonInBook { readonly nym: string; /** My own word for them, where I gave one. */ readonly petname: string | null }
export interface CircleInBook { readonly circle: string; readonly title: string; readonly covers: boolean; readonly people: readonly PersonInBook[] }
/** What a follow or an unfollow came to: the pages to save in order, or why nothing gets saved. */
export type PeopleChange =
  | { readonly pages: readonly PageToSave[]; readonly moved: boolean }
  | { readonly refusal: "no-such-person" | "no-such-circle" | "not-here-yet" };

const tagsOf = (page: Readonly<Record<string, unknown>> | null | undefined): readonly string[] => parseTitleList(page?.["tags"]) ?? [];
const tagList = (tags: readonly string[]): string => tags.map((tag) => /\s/.test(tag) ? `[[${tag}]]` : tag).join(" ");
const houseCircle = (word: string) => HOUSE_CIRCLES.find((one) => one.word === wordKey(word));
const captionOf = (page: Readonly<Record<string, unknown>> | null | undefined): string | null => { const said = page?.["caption"]; return typeof said === "string" && said.trim() !== "" ? said.trim() : null; };

/** Every title a word's circles wear: the house's own, or each circle of the book under it. */
function titlesOf(book: PlaceBook, word: string): readonly string[] {
  const house = houseCircle(word);
  return house ? [NAMES_BOOK + house.word] : readWord(linksOf(book), "circle", word).map((link) => link.title);
}
/** The circle a tag leads to today: itself, or the one it was gathered into. */
const leads = (book: PlaceBook) => { const links = linksOf(book); return (tag: string): string => { const on = livingLink(links, tag.slice(NAMES_BOOK.length)); return tag.startsWith(NAMES_BOOK) && on ? on.title : tag; }; };

/** Put somebody in a circle, which gets made where the word names none. `petname` turns my word for them, and absent leaves it. */
export function followIn(book: PlaceBook, ask: { readonly nym: string; readonly circle: string; readonly petname?: string }): PeopleChange {
  if (!spellsPerson(ask.nym)) return { refusal: "no-such-person" };
  if (ask.circle.trim() === "") return { refusal: "no-such-circle" };
  const pages: PageToSave[] = [], standing = titlesOf(book, ask.circle);
  let circle = standing[0];
  if (circle === undefined) {
    const made = makeThing(book, "circle", ask.circle);
    if ("shut" in made) return { refusal: "not-here-yet" };
    if (made.page) pages.push(made.page);
    circle = NAMES_BOOK + made.id;
  }
  const title = personTitle(ask.nym), held = book.page(title), tags = tagsOf(held), to = leads(book), stands = held != null && tags.some((tag) => standing.includes(to(tag)));
  const caption = ask.petname?.trim() ?? captionOf(held) ?? "", named = caption !== (captionOf(held) ?? "");
  if (!stands || named) pages.push({ ...held as Record<string, string> | undefined, title, tags: tagList(stands ? tags : [...tags, circle]), ...(caption === "" && !named ? {} : { caption }) });
  return { pages, moved: pages.length > 0 };
}

/** Take somebody out of a circle, by each tag that leads to it. Their page, my word for them and my notes stay. */
export function unfollowIn(book: PlaceBook, ask: { readonly nym: string; readonly circle: string }): PeopleChange {
  if (!spellsPerson(ask.nym)) return { refusal: "no-such-person" };
  const standing = titlesOf(book, ask.circle);
  if (standing.length === 0) return { refusal: "no-such-circle" };
  const title = personTitle(ask.nym), held = book.page(title), to = leads(book), tags = tagsOf(held), left = tags.filter((tag) => !standing.includes(to(tag)));
  return left.length === tags.length ? { pages: [], moved: false } : { pages: [{ ...held as Record<string, string>, title, tags: tagList(left) }], moved: true };
}

/** Each circle with the people who count in it: while a covering circle holds somebody, no other circle counts them. One circle by `word`, or all. */
export function circlesIn(book: PlaceBook, word?: string): readonly CircleInBook[] {
  const to = leads(book), links = linksOf(book);
  const people = [...book.titles()].filter((title) => title.startsWith(NAMES_BOOK) && spellsPerson(title.slice(NAMES_BOOK.length))).sort()
    .map((title) => ({ nym: title.slice(NAMES_BOOK.length), petname: captionOf(book.page(title)), in: new Set(tagsOf(book.page(title)).map(to)) }));
  const circles = [
    ...HOUSE_CIRCLES.map((one) => ({ circle: one.word, title: NAMES_BOOK + one.word, covers: one.covers === true })),
    ...links.filter((link) => link.names === "circle" && livingLink(links, link.id) === link).map((link) => ({ circle: link.word, title: link.title, covers: link.fields["covers"] === "yes" })),
  ];
  const covering = circles.filter((one) => one.covers), covered = (one: (typeof people)[number]): boolean => covering.some(({ title }) => one.in.has(title));
  return circles.filter((one) => word === undefined || wordKey(one.circle) === wordKey(word))
    .map((circle) => ({ ...circle, people: people.filter((one) => one.in.has(circle.title) && (circle.covers || !covered(one))).map(({ nym, petname }) => ({ nym, petname })) }));
}
