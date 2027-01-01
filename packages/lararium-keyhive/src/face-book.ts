/**
 * face-book: where a face's own book of names rests, who opens it, and the act that writes a page in it.
 *
 * THE BOOK RESTS IN THE DAEMON WIKI'S PRIVATE LAYER, at the address the face's private name computes (`wikiLayers`), sealed in the
 * face's own home. So every device of the face finds one book, and nobody else holds a key to it.
 *
 * A FOUNDING OPENS IT (`openFaceBook`), and so does a face brought back by its card and a backup that lacked it, since no other device may live
 * to send one. No other act does. A device that joined holds the layer blank until its pages travel, and a
 * blank layer reads as a book that has not come (`comeBook`): a device that opened one there would let a person make a wiki twice.
 *
 * A MAKING RESTS ITS PAGE BEFORE IT ANSWERS (`bookOfFace().make`), so a making cut short finds the same id when it runs once more.
 * Two makings on one device take turns, since each reads the book and then writes it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import type { DocHandle } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";

import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { landRecords, movedFields, storedLarRecord, storedRecord } from "@lararium/mesh/stored-record";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { answersFor, comeBook, linksOf, livingLink, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { joinByWord, oneSpaceOf } from "@lararium/mesh/gather-twins";
import { callHanded, realmsWorn, standIn, turnThing, realmWordsOf } from "@lararium/mesh/stands-in";
import { circlesIn, type CircleInBook, type PeopleChange } from "@lararium/mesh/people-book";
import { ownFace } from "@lararium/mesh/thing-id";
import { makeThing, openBook, wordsOfWikis, type WikiMaking } from "@lararium/mesh/wiki-by-word";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import type { MeetingBook } from "@lararium/tw5";
import type { FaceHome } from "./face-home.js";

/** What a person calls the page of their own face, until they say otherwise. */
const OWN_FACE_WORD = "mine";

/** The pages a private layer holds, read as a book: a deleted page names nothing. */
const bookOfLayer = (layer: DocHandle<LarDoc>): PlaceBook => {
  const tiddlers = layer.doc()?.tiddlers;
  const standing = (title: string) => { const held = ownEntry(tiddlers, title) as StoredLarRecord | undefined; return held !== undefined && !storedDeleted(held) ? plainRecordOrNull(held)?.tiddler ?? null : null; };
  return { titles: () => Object.keys(tiddlers ?? {}).filter((title) => standing(title) !== null), page: standing };
};

/** `privateName` hands over a fresh copy of the face's private name; each call spends one (`wikiLayers` wipes it). */
const layerOf = (home: Pick<FaceHome, "stand">, privateName: () => Uint8Array): Promise<DocHandle<LarDoc>> =>
  home.stand<LarDoc>(documentIdOfUrl(wikiLayers(privateName(), DAEMON_WIKI_SLUG).personal)!, emptyLarDoc());

/** A page this book lacks lands whole. Over a standing page the moved fields land alone, so what another device says of it at the same moment stays beside them. */
const rest = async (home: Pick<FaceHome, "flush">, layer: DocHandle<LarDoc>, page: PageToSave): Promise<void> => {
  const after = storedLarRecord(page.title, { ...page }, "face-book"), held = ownEntry(layer.doc()?.tiddlers, page.title) as StoredLarRecord | undefined;
  // Over a standing page only what moved gets written, so a word or a circle another device turned at the same moment stands beside it.
  await (held === undefined || storedDeleted(held) ? landRecords(layer, { [page.title]: after }) : landRecords(layer, {}, [], { [page.title]: movedFields(held, after) }));
  await home.flush([layer.documentId]);
};

/** How many people the book in this layer names, or null where the book has not come: a blank layer never reads as a book that knows nobody. */
export function peopleInLayer(layer: DocHandle<LarDoc>): number | null {
  const book = comeBook(bookOfLayer(layer), ownFace);
  return book && new Set(circlesIn(book).flatMap((circle) => circle.people.map(({ nym }) => nym))).size;
}

/** Open a face's book at its founding: its own face's page, written once. A founding that runs again finds the page and writes none. */
export async function openFaceBook(home: Pick<FaceHome, "stand" | "flush">, privateName: () => Uint8Array): Promise<void> {
  const layer = await layerOf(home, privateName), page = openBook(bookOfLayer(layer), OWN_FACE_WORD);
  if (page !== null) await rest(home, layer, page);
}

/** One face's book, as its vessel reads and writes it. No engine opens it: the vessel hands out the words (`words`). */
export interface FaceBook {
  /** The id of the wiki, the bag or the realm this face calls `word`, made where none stands; a fresh wiki or bag stands in `realm`. One that stands already stays where it stands. */
  make(word: string, names?: "wiki" | "bag" | "realm", realm?: string): Promise<WikiMaking>;
  /**
   * Turn a place in one saved page: the word this face calls it by, the realm a wiki stands in, or both (`turnThing`). `handed` says that somebody
   * handed this face the thing, so a word for one the book holds no page for writes its first (`callHanded`).
   */
  turn(id: string, to: { readonly word?: string; readonly realm?: string }, handed?: "wiki" | "bag"): Promise<{ readonly id: string; readonly moved: boolean } | { readonly refusal: "no-such-name" | "not-here-yet" }>;
  /** Move a wiki or a bag to another realm, both by id. */
  stand(id: string, realm: string): Promise<{ readonly realm: string } | { readonly refusal: "no-such-name" | "not-here-yet" }>;
  /** What this face calls each realm. */
  realms(): Promise<ReadonlyMap<string, string>>;
  /** The realms each wiki and bag stands in: one as a rule, none where its page names none, more where two devices moved it apart. */
  standing(): Promise<ReadonlyMap<string, readonly string[]>>;
  words(): Promise<ReadonlyMap<string, string>>;
  /** What this face calls each bag it made that stands with no wiki around it. */
  bags(): Promise<ReadonlyMap<string, string>>;
  /** Each wiki gathered into another, with the one it goes on as. */
  joined(): Promise<ReadonlyMap<string, string>>;
  /** Each wiki its person said holds one space with another, with the one it goes on as. */
  oneSpace(): Promise<ReadonlyMap<string, string>>;
  /** Each circle of people, one by its word or all of them; null where the book has not come. */
  people(word?: string): Promise<readonly CircleInBook[] | null>;
  /** The book's own layer, where the signed cards of my follows rest. */
  copies(): Promise<LarDoc | null>;
  /** Turn who stands in which circle (`followIn`, `unfollowIn`), each `proof` resting under its own title beside the pages where none stands yet. */
  turnPeople(act: (book: PlaceBook) => PeopleChange, proof?: Readonly<Record<string, StoredLarRecord>>): Promise<PeopleChange>;
  /** The person says every wiki of theirs under this word holds one space. */
  join(word: string): Promise<{ readonly into: string; readonly from: readonly string[] } | { readonly refusal: "no-such-name" | "already-one" | "not-here-yet" }>;
  /** Hand the book to a meeting of two devices, with no making beside it: each page it saves rests before the next. Null where the book has not come. */
  meeting<T>(run: (held: MeetingBook | null) => Promise<T>): Promise<T>;
  /**
   * Hear the words, and hear them afresh whenever a page of the book moves, here or on another device; `came` says whether the book
   * reached this device at all. Answers the act that stops it.
   */
  watch(hear: (words: ReadonlyMap<string, string>, came: boolean, stands: ReadonlyMap<string, readonly string[]>, homes: readonly string[]) => void): Promise<() => void>;
}

const turns = new WeakMap<object, Promise<unknown>>();
/** Run one act on a book after every act that asked before it. */
const inTurn = <T>(layer: object, act: () => Promise<T>): Promise<T> => {
  const turn = (turns.get(layer) ?? Promise.resolve()).then(act);
  turns.set(layer, turn.catch(() => undefined));
  return turn;
};
export function bookOfFace(home: Pick<FaceHome, "stand" | "flush">, privateName: () => Uint8Array): FaceBook {
  return {
    make: async (word, names = "wiki", realm) => {
      const layer = await layerOf(home, privateName);
      return inTurn(layer, async () => {
        const made = makeThing(bookOfLayer(layer), names, word, realm);
        if ("page" in made && made.page !== null) await rest(home, layer, made.page);
        return made;
      });
    },
    stand: async (id, realm) => {
      const layer = await layerOf(home, privateName);
      return inTurn(layer, async () => {
        const book = comeBook(bookOfLayer(layer), ownFace);
        if (book === null) return { refusal: "not-here-yet" as const };
        const links = linksOf(book), thing = livingLink(links, id), to = livingLink(links, realm);
        if (to?.names !== "realm" || (thing?.names !== "wiki" && thing?.names !== "bag")) return { refusal: "no-such-name" as const };
        const page = standIn(book, id, to.id);
        if (page !== null) await rest(home, layer, page);
        return { realm: to.id };
      });
    },
    turn: async (id, to, handed) => {
      const layer = await layerOf(home, privateName);
      return inTurn(layer, async () => {
        const book = comeBook(bookOfLayer(layer), ownFace);
        if (book === null) return { refusal: "not-here-yet" as const };
        const links = linksOf(book), thing = livingLink(links, id);
        if (to.realm !== undefined && livingLink(links, to.realm)?.names !== "realm") return { refusal: "no-such-name" as const };
        if (thing === null) {
          if (handed === undefined || to.word === undefined) return { refusal: "no-such-name" as const };
          await rest(home, layer, callHanded({ id, names: handed, word: to.word, ...(to.realm === undefined ? {} : { realm: to.realm }) }));
          return { id, moved: true };
        }
        const page = turnThing(book, id, to);
        if (page !== null) await rest(home, layer, page);
        return { id: thing.id, moved: page !== null };
      });
    },
    realms: async () => wordsOfWikis(bookOfLayer(await layerOf(home, privateName)), "realm"),
    standing: async () => {
      const links = linksOf(bookOfLayer(await layerOf(home, privateName)));
      return new Map(links.filter((link) => (link.names === "wiki" || link.names === "bag") && livingLink(links, link.id) === link).map((link) => [link.id, realmsWorn(link)]));
    },
    meeting: async (run) => {
      const layer = await layerOf(home, privateName);
      return inTurn(layer, () => {
        const book = comeBook(bookOfLayer(layer), ownFace);
        return run(book && { book, own: (id) => linksOf(book).some((link) => link.id === id && ownFace(link)), save: (page) => rest(home, layer, page) });
      });
    },
    words: async () => wordsOfWikis(bookOfLayer(await layerOf(home, privateName))),
    bags: async () => wordsOfWikis(bookOfLayer(await layerOf(home, privateName)), "bag"),
    joined: async () => {
      const book = bookOfLayer(await layerOf(home, privateName)), links = book === null ? [] : linksOf(book);
      return new Map(links.flatMap((link) => { const on = answersFor(link, "wiki") ? livingLink(links, link.id) : null; return on !== null && on.id !== link.id ? [[link.id, on.id] as const] : []; }));
    },
    oneSpace: async () => oneSpaceOf(linksOf(bookOfLayer(await layerOf(home, privateName)))),
    join: async (word) => {
      const layer = await layerOf(home, privateName);
      return inTurn(layer, async () => {
        const book = comeBook(bookOfLayer(layer), ownFace);
        if (book === null) return { refusal: "not-here-yet" as const };
        const joining = joinByWord(book, word, (id) => linksOf(book).some((link) => link.id === id && ownFace(link)));
        if ("refusal" in joining) return joining;
        for (const page of joining.pages) await rest(home, layer, page);
        return { into: joining.into, from: joining.from };
      });
    },
    people: async (word) => { const book = comeBook(bookOfLayer(await layerOf(home, privateName)), ownFace); return book && circlesIn(book, word); },
    copies: async () => (await layerOf(home, privateName)).doc() ?? null,
    turnPeople: async (act, proof = {}) => {
      const layer = await layerOf(home, privateName);
      return inTurn(layer, async () => {
        const book = comeBook(bookOfLayer(layer), ownFace);
        if (book === null) return { refusal: "not-here-yet" as const };
        const change = act(book);
        if ("refusal" in change) return change;
        const fresh = Object.fromEntries(Object.entries(proof).filter(([title]) => ownEntry(layer.doc()?.tiddlers, title) === undefined).map(([title, record]) => [title, storedRecord(record)]));
        if (Object.keys(fresh).length > 0) { await landRecords(layer, fresh); await home.flush([layer.documentId]); }
        for (const page of change.pages) await rest(home, layer, page);
        return change;
      });
    },
    watch: async (hear) => {
      const layer = await layerOf(home, privateName);
      let said = "";
      const say = (): void => {
        const book = bookOfLayer(layer), words = wordsOfWikis(book), came = comeBook(book, ownFace) !== null, stands = realmWordsOf(book), next = JSON.stringify([came, ...words, ...stands]);
        if (next !== said) { said = next; hear(words, came, stands, [...wordsOfWikis(book, "realm").keys()]); }
      };
      layer.on("change", say); say();
      return () => { layer.off("change", say); };
    },
  };
}
