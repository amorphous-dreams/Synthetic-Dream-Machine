/**
 * names-at-the-shore — ONE RULE READS EVERY SLOT OF AN ADDRESS (lar:///ha.ka.ba/memory/rulings/each-address-slot-takes-zookos-triangle).
 *
 * `<realm:?>lar://<who@?><wiki?>/…` holds three slots, and each may stay blank or take one of three marks: an id for machines, a handle
 * its publisher suggests, a pet name out of the reader's own book. This file answers one question for all three: this word, in this
 * book, names which thing, and by which mark? And its mirror: which word does this reader see, and which id gets saved?
 *
 * GOING IN, the first that answers wins:
 *   blank      here and now
 *   id         the book gets asked about that one id. A word shaped like a key never falls through to a name, so nobody takes a
 *              person's address by wearing their twelve characters
 *   pet name   the reader's own word
 *   handle     the publisher's word, where one thing alone wears it, and never where it wears an id's shape. A word another thing
 *              wore before counts as two things under one word, so a publisher takes no old link by choosing its word
 *   beside     the long word, `<maker>-<wiki>`
 *   earlier    a pet name one thing wore before and nothing answers to now
 * Two things under one word at one rung: both get named and neither gets picked.
 * While the book still waits for pages, only an id and a pet name answer: the page on its way may hold the reader's own word.
 *
 * COMING OUT, the word shown always reads back to the thing it shows; where no name would, the id stands in its place.
 *
 * An answer opens no seat: the door still asks. THE BOOK LISTS NO NAME BESIDE A KEY: `holds` answers one id at a time.
 * Pet names and earlier names rest with the reader and never travel.
 *
 * Pure: no disk, no document, no clock, so it rides in a TiddlyWiki module.
 */
import { wordKey } from "./place-book.js";

/** Which mark answered. */
export type Mark = "here" | "id" | "petname" | "handle" | "beside" | "earlier";

/** One thing a slot may name, as this reader's book holds it. */
export interface Named<T> {
  readonly thing: T;
  readonly petname?: string | null | undefined;
  /** The word its publisher suggests. Whoever sends it chose it, so it decides nothing. */
  readonly handle?: string | null | undefined;
  readonly beside?: string | null | undefined;
  /** The pet names it wore before. */
  readonly wore?: readonly string[] | undefined;
}

/** One slot's book, as one reader holds it. `T` compares by `===`. */
export interface SlotBook<T> {
  /** What a blank slot means; null where nothing stands here. */
  readonly here: T | null;
  readonly things: readonly Named<T>[];
  /** The thing one id names, or null. A thing may answer to several ids: a person signs by another in each wiki. */
  readonly holds: (id: string) => T | null;
  /** The id to save for a thing, beside the wiki the reader stands in; null where it has none. */
  readonly idOf: (thing: T) => string | null;
  /** Whether a name may still be on its way here. */
  readonly arriving?: boolean | undefined;
}

export type SlotReading<T> =
  | { readonly found: "one"; readonly thing: T; readonly by: Mark }
  | { readonly found: "several"; readonly things: readonly T[]; readonly by: Mark }
  | { readonly found: "not-yet" }
  | { readonly found: "none" };

/** A person's id, or a whole key: no name may wear this shape. */
const KEY_SHAPE = /^(?:[0-9a-f]{12}|[0-9a-f]{64})$/;
/** A shared wiki's computed id, `<word>-<ten hex>`. A reader may own a wiki whose plain name looks so (`mum-5551234567`). */
const SLUG_SHAPE = /^.+-[0-9a-f]{10}$/;

const said = (word: string | null | undefined): string => String(word ?? "").trim().normalize("NFC");
/** A name as it compares: `Kitchen` and `kitchen` name one thing. An id compares as it stands. */
const name = (word: string | null | undefined): string => wordKey(word ?? "");

/** Whether a word wears the shape of a person's id or a key, so no name may answer for it. */
export const keyShaped = (word: string | null | undefined): boolean => KEY_SHAPE.test(name(word));

/** What a slot's word names. */
export function readSlot<T>(word: string | null | undefined, book: SlotBook<T>): SlotReading<T> {
  const w = said(word);
  if (w === "") return book.here === null ? { found: "none" } : { found: "one", thing: book.here, by: "here" };
  const held = book.holds(w);
  if (held !== null) return { found: "one", thing: held, by: "id" };
  const missing: SlotReading<T> = { found: book.arriving === true ? "not-yet" : "none" };
  if (keyShaped(w)) return missing;
  const n = name(w);
  const wore = (one: Named<T>): boolean => (one.wore ?? []).some((earlier) => name(earlier) === n);
  const published = (one: Named<T>): boolean => !SLUG_SHAPE.test(n) && name(one.handle) === n;
  const rungs: readonly (readonly [Mark, (one: Named<T>) => boolean])[] = [
    ["petname", (one) => name(one.petname) === n],
    ["handle", book.things.some(published) ? (one) => published(one) || wore(one) : published],
    ["beside", (one) => name(one.beside) === n],
    ["earlier", wore],
  ];
  for (const [by, wears] of rungs) {
    if (by !== "petname" && book.arriving === true) return missing;
    const things = [...new Set(book.things.filter(wears).map((one) => one.thing))];
    if (things.length === 1) return { found: "one", thing: things[0]!, by };
    if (things.length > 1) return { found: "several", things, by };
  }
  return missing;
}

/**
 * The other things that wore a word before. A door that gives a name asks this first, since a reused word turns every old link that
 * spells it; a page that opens a reused word says it from here.
 */
export function onceWore<T>(word: string | null | undefined, book: SlotBook<T>): readonly T[] {
  const n = name(word), now = readSlot(word, book);
  if (n === "") return [];
  const wore = book.things.filter((one) => (one.wore ?? []).some((earlier) => name(earlier) === n)).map((one) => one.thing);
  return [...new Set(wore)].filter((thing) => !(now.found === "one" && now.by !== "earlier" && now.thing === thing));
}

/** The word this reader sees for a thing, and the mark it came from. Null where neither a name nor an id reads back to it. */
export function wordFor<T>(thing: T, book: SlotBook<T>): { readonly word: string; readonly by: Mark } | null {
  const mine = book.things.filter((one) => one.thing === thing);
  const words = [...mine.map((one) => one.petname), ...mine.map((one) => one.handle), ...mine.map((one) => one.beside), book.idOf(thing)];
  for (const word of words.map(said)) {
    if (word === "") continue;
    const back = readSlot(word, book);
    if (back.found === "one" && back.thing === thing) return { word, by: back.by };
  }
  return null;
}

/** A pet name as an address spells it: small letters, and a hyphen wherever the name holds anything else. */
export const spokenName = (petname: string): string => petname.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
