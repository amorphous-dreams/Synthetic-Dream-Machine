/**
 * claims-board-cap: the crossroads wiki draws who claims which word, out of its Nexus's public boards, and each face's daemon wiki draws
 * that face's own names off the same boards, in the same shape, under `$:/temp/lares/face/names`. A card names its owner in public, so
 * neither reading asks for a key.
 *
 * `$:/status/lares/crossroads/claims` lists one tiddler for each claim, in order, and its `board` field says `heard` once the board of names
 * stands here, or `unheard` before. Each claim's tiddler names its `nym`, how it `stands`, its `word` (a standing claim) or `last-word`
 * (any other), and `why` in the fold's own words. They rest in the wiki's temp layer, so no document carries this vessel's reading.
 *
 * A face's daemon wiki also draws what the people in its own names book go by today (`hearPeople`), under `$:/status/lares/names/`, one tiddler
 * for each person, their lasting id at its end. The book travels to each of a person's devices, and this reading rests in none of them.
 *
 * Each reader judges for itself: the fold (`claimsOnBoard`) runs in this wiki's engine over the cards and the owners' key histories as they
 * rest here, and runs again as either board moves. An empty list says no claim has reached this house, and never that nobody made one.
 *
 * Meme: lar:///ha.ka.ba/lararium/docs/crossroads
 */
import type { AutomergeUrl, DocHandle, Repo } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { claimsOnBoard, ownerKeysFromBoard, type BoardClaim } from "@lararium/mesh/board-claims";
import { personaKelBoardDocUrl, whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { NAMES_BOOK } from "@lararium/mesh/place-book";
import { peopleHeard, type PersonHeard } from "@lararium/mesh/people-heard";
import { storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { crossroadsNexus } from "@lararium/mesh/who-face";
import { CROSSROADS_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import type { IslandCap } from "./island-caps.js";
import { CLAIMS_TITLE, FACE_NAMES_TITLE, PEOPLE_HEARD_TITLE } from "./record-port-projection.js";
import type { TW5Engine } from "./tw5-vm.js";

/** What an unheard board waits for: a catalog to be named to this island (`no-catalog`) or to arrive, a Nexus named in it, the board itself, or a worn face. */
export type BoardWaits = "no-catalog" | "catalog" | "nexus" | "board" | "face";
/** Lay every claim anew. One that left the board takes its tiddler with it, and one that stands as it stood gets no write. */
export function paintClaims(tw5: Pick<TW5Engine, "$tw" | "setTiddler">, board: "heard" | "unheard", claims: readonly (BoardClaim | PersonHeard)[], list = CLAIMS_TITLE, waits?: BoardWaits): void {
  const { wiki } = tw5.$tw, drawn = new Map<string, Record<string, string | string[]>>();
  for (const { nym, word, lastWord, stands, why } of claims as readonly (Partial<BoardClaim> & Pick<PersonHeard, "nym" | "stands">)[]) {
    drawn.set(`${list}/${nym}`, { nym, stands, ...(word === undefined ? {} : { word }), ...(lastWord === undefined ? {} : { "last-word": lastWord }), ...(why === undefined ? {} : { why }) });
  }
  for (const title of wiki.filterTiddlers(`[all[tiddlers]prefix[${list}/]]`)) if (!drawn.has(title) && title !== `${list}/said`) wiki.deleteTiddler(title);
  drawn.set(list, { board, ...(waits === undefined ? {} : { "waits-for": waits }), list: [...drawn.keys()] });
  for (const [title, fields] of drawn) {
    const held = wiki.getTiddler(title)?.fields as Record<string, unknown> | undefined;
    const names = Object.keys(held ?? {}).filter((name) => name !== "title");
    if (held === undefined || names.length !== Object.keys(fields).length || names.some((name) => JSON.stringify(held[name]) !== JSON.stringify(fields[name]))) tw5.setTiddler({ title, ...fields });
  }
}

/** Hear a document now or whenever it arrives, and each change of it after. Answers the hand that stops hearing. */
function hearDoc(repo: Repo, url: AutomergeUrl, hear: (handle: DocHandle<LarDoc>) => void): () => void {
  let held: DocHandle<LarDoc> | null = null;
  const changed = (): void => { if (held) hear(held); };
  const query = repo.findWithProgress<LarDoc>(url);
  const look = (state: ReturnType<typeof query.peek>): void => {
    if (state.state !== "ready" || held !== null) return;
    held = state.handle;
    held.on("change", changed);
    changed();
  };
  const stop = query.subscribe(look);
  look(query.peek());
  return () => { stop(); held?.off("change", changed); held = null; };
}

/** What one reading of the boards says: whether the board of names stands here, and every claim read off it. */
export type HearClaims = (board: "heard" | "unheard", claims: readonly BoardClaim[], waits?: BoardWaits) => void;

/**
 * HEAR ONE NEXUS'S BOARDS and say every claim anew as either moves. `of` names the one persona whose names to read, asked at each reading:
 * absent reads every claim, and null reads nothing, since nobody stands there. `again` reads once more; `stop` ends the hearing.
 */
export function hearClaims(repo: Repo, nexus: string, said: HearClaims, of?: () => string | null): { readonly again: () => void; readonly stop: () => void } {
  let closed = false, names: DocHandle<LarDoc> | null = null, keys: DocHandle<LarDoc> | null = null, reading = false, moved = false;
  const read = async (): Promise<void> => {
    if (reading) { moved = true; return; }
    reading = true;
    do {
      moved = false;
      const whose = of?.();
      if (names === null || whose === null) { said("unheard", [], names === null ? "board" : "face"); continue; }
      try {
        const claims = await claimsOnBoard(names.doc(), { nexus, ...(whose === undefined ? {} : { of: whose }), ...(keys === null ? {} : { owners: ownerKeysFromBoard(keys.doc()) }) });
        if (!closed && (of === undefined || of() === whose)) said("heard", claims); else moved = !closed;
      } catch (err) { console.warn(`[crossroads] the board of claims did not read: ${err instanceof Error ? err.message : String(err)}`); }
    } while (moved && !closed);
    reading = false;
  };
  said("unheard", [], "board");
  const boards = [hearDoc(repo, whoBoardDocUrl(nexus), (handle) => { names = handle; void read(); }),
    hearDoc(repo, personaKelBoardDocUrl(nexus), (handle) => { keys = handle; void read(); })];
  return { again: () => { if (!closed) void read(); }, stop: () => { closed = true; for (const off of boards) off(); } };
}

/** The mark a person's page wears at the head of its title, and their lasting id after it. */
const PERSON_PAGE = `${NAMES_BOOK}handle-`;
/** Each person a names book holds a page for: their lasting id, off the page's own title. */
const peopleIn = (book: LarDoc): string[] => Object.entries(book.tiddlers ?? {}).flatMap(([title, held]) =>
  title.startsWith(PERSON_PAGE) && !storedDeleted(held as StoredLarRecord) ? [title.slice(NAMES_BOOK.length)] : []).sort();

/**
 * HEAR WHAT THE PEOPLE IN ONE NAMES BOOK GO BY, and say it anew as the book or either board moves. `bookUrl` names the face's private layer,
 * which holds the book and the cards its follows stood on, so a house with no board in reach goes on reading those. Nothing gets written.
 */
export function hearPeople(repo: Repo, nexus: string | null, bookUrl: AutomergeUrl, said: (people: readonly PersonHeard[]) => void): () => void {
  let closed = false, reading = false, moved = false, last = "";
  const heard: (DocHandle<LarDoc> | null)[] = [null, null, null];
  const read = async (): Promise<void> => {
    if (reading) { moved = true; return; }
    reading = true;
    do {
      moved = false;
      const book = heard[0]?.doc();
      if (!book) continue;
      try {
        const people = await peopleHeard(peopleIn(book), heard.map((handle) => handle?.doc()));
        const now = JSON.stringify(people);
        if (!closed && !moved && now !== last) { last = now; said(people); }
      } catch (err) { console.warn(`[names] what the people in this book go by did not read: ${err instanceof Error ? err.message : String(err)}`); }
    } while (moved && !closed);
    reading = false;
  };
  const offs = [bookUrl, ...(nexus === null ? [] : [whoBoardDocUrl(nexus), personaKelBoardDocUrl(nexus)])].map((url, at) => hearDoc(repo, url, (handle) => { heard[at] = handle; void read(); }));
  return () => { closed = true; for (const off of offs) off(); };
}

/**
 * A WIKI READS THE BOARD OF NAMES, once the island has sent its ea: the crossroads wiki every claim, a face's daemon island (`own`) the
 * names of the face it wears and nobody else's. A page's wiki opens no board, so its vessel hears them and paints it (`FACE_NAMES_VERB`).
 */
export function hasClaimsBoard(own = false): IslandCap {
  return {
    name: own ? "face-names" : "claims-board",
    onEa(ctx) {
      const { catalogUrl, repo, tw5, nexus: named } = ctx;
      if (!own && ctx.recipe.wikiSlug !== CROSSROADS_WIKI_SLUG) return;
      const paint: HearClaims = (board, claims, waits) => { paintClaims(tw5, board, claims, own ? FACE_NAMES_TITLE : CLAIMS_TITLE, waits); };
      let closed = false, nexus: string | null | undefined, heard: ReturnType<typeof hearClaims> | null = null, people: (() => void) | null = null;
      const offs: Array<() => void> = [];
      paint("unheard", [], named === undefined && !catalogUrl ? "no-catalog" : "catalog");
      const stand = (key: string | null): void => {
        if (closed || key === nexus) return;
        nexus = key;
        heard?.stop();
        people?.();
        const layer = own ? ctx.composite?.storeForBag(wikiSlotUri(ctx.recipe.wikiSlug, "personal")) as { readonly documentId?: unknown } | null | undefined : null;
        people = typeof layer?.documentId === "string" ? hearPeople(repo, key, `automerge:${layer.documentId}` as AutomergeUrl, (all) => { paintPeople(tw5, all); }) : null;
        heard = key === null ? null : hearClaims(repo, key, paint, own ? () => ctx.wornFace?.()?.prefix ?? null : undefined);
        if (key === null) paint("unheard", [], "nexus");
      };
      if (named === undefined && !catalogUrl) return;
      if (own && ctx.wornFaceWatch) offs.push(ctx.wornFaceWatch(() => { heard?.again(); }));
      void (ctx.eaSent ?? Promise.resolve()).then(() => { if (closed) return; if (named !== undefined) stand(named); else offs.push(hearDoc(repo, catalogUrl as AutomergeUrl, (catalog) => { stand(crossroadsNexus(catalog.doc())); })); });
      return () => { closed = true; heard?.stop(); people?.(); for (const off of offs.splice(0)) off(); };
    },
  };
}

/** The verb a vessel paints the people a page's book holds by, and the hand that lays them there. */
export const PEOPLE_HEARD_VERB = "people-state";
export function paintPeople(tw5: Pick<TW5Engine, "$tw" | "setTiddler">, people: readonly PersonHeard[]): void {
  paintClaims(tw5, "heard", people, PEOPLE_HEARD_TITLE);
}

/** What the last act on a name came to, for the page that pressed it: `done`, `unmoved` where nothing needed doing, `refused` with why. */
export interface NameActSaid { readonly verb: string; readonly band: "done" | "unmoved" | "refused"; readonly text: string }
export const NAME_SAID_VERB = "name-said";
export function paintNameSaid(tw5: Pick<TW5Engine, "setTiddler">, args: Readonly<Record<string, unknown>>): void {
  tw5.setTiddler({ title: `${FACE_NAMES_TITLE}/said`, verb: String(args["verb"] ?? ""), band: String(args["band"] ?? ""), text: String(args["text"] ?? "") });
}

/** The verb a vessel paints a page's own names by, and the hand that lays them there. */
export const FACE_NAMES_VERB = "names-state";
export function paintFaceNames(tw5: Pick<TW5Engine, "$tw" | "setTiddler">, args: Readonly<Record<string, unknown>>): void {
  paintClaims(tw5, args["board"] === "heard" ? "heard" : "unheard", Array.isArray(args["claims"]) ? args["claims"] as BoardClaim[] : [], FACE_NAMES_TITLE);
}
