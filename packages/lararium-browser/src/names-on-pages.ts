/**
 * names-on-pages: each page draws the public names of the face it wears, as this vessel reads them off its Nexus's boards.
 *
 * A page's wiki opens its own layers alone, so the vessel hears the boards (`hearClaims`) once for each face and paints each reading onto
 * that face's pages, beside what the people in the face's own names book go by today (`hearPeople`). A page that arrives later hears the last
 * readings again. A card names its owner in public: no key opens here.
 */
import type { AutomergeUrl, Repo } from "@lararium/mesh/automerge";
import { bookOfDoc } from "@lararium/mesh/doc-book";
import { comeBook, type PlaceBook } from "@lararium/mesh/place-book";
import { heldDocOf } from "@lararium/mesh/persona-act-board";
import { ownFace } from "@lararium/mesh/thing-id";
import { FACE_NAMES_VERB, hearClaims, hearPeople, PEOPLE_HEARD_VERB, type NameActSaid } from "@lararium/tw5";

export function namesOnPages(ports: {
  readonly repo: Repo;
  readonly nexus: string;
  /** The id this face's key history grew from, off its sealed anchor; null where this browser holds none. */
  readonly prefixOf: (face: string) => Promise<string | null>;
  /** The address of the private layer that holds this face's names book; null where this browser opens none for it. */
  readonly bookOf: (face: string) => Promise<string | null>;
  readonly paint: (face: string, verb: string, args: Record<string, unknown>, session?: string) => void;
}) {
  interface Heard { last: Record<string, unknown>; people: Record<string, unknown> | null; book: "unasked" | "asked" | "heard"; layer: AutomergeUrl | null; stops: (() => void)[] }
  const hearing = new Map<string, Heard>();
  let closed = false;
  /** Hear the face's own book. A book this browser could not open yet gets asked for again when a page of the face next draws. */
  const hearBook = (face: string, at: Heard): void => {
    if (at.book !== "unasked") return;
    at.book = "asked";
    void ports.bookOf(face).then((book) => {
      if (closed) return;
      if (book === null) { at.book = "unasked"; return; }
      at.stops.push(hearPeople(ports.repo, ports.nexus, book as AutomergeUrl, (people) => { at.people = { people }; ports.paint(face, PEOPLE_HEARD_VERB, at.people); }));
      at.layer = book as AutomergeUrl;
      at.book = "heard";
    }).catch((err: unknown) => { at.book = "unasked"; console.warn(`[vessel] the people ${face.slice(0, 12)}… knows stay unread: ${err instanceof Error ? err.message : String(err)}`); });
  };
  return {
    /** Paint this face's names on the page that arrived, and hear the boards for the face from then on. */
    push(face: string, session?: string): void {
      const held = hearing.get(face);
      if (held) { ports.paint(face, FACE_NAMES_VERB, held.last, session); if (held.people) ports.paint(face, PEOPLE_HEARD_VERB, held.people, session); hearBook(face, held); return; }
      const at: Heard = { last: { board: "unheard", claims: [] }, people: null, book: "unasked", layer: null, stops: [] };
      hearing.set(face, at);
      ports.paint(face, FACE_NAMES_VERB, at.last, session);
      void ports.prefixOf(face).then((prefix) => {
        if (closed) return;
        at.stops.push(hearClaims(ports.repo, ports.nexus, (board, claims) => { at.last = { board, claims }; ports.paint(face, FACE_NAMES_VERB, at.last); }, () => prefix).stop);
      }).catch((err: unknown) => { hearing.delete(face); console.warn(`[vessel] the names of ${face.slice(0, 12)}… stay unread: ${err instanceof Error ? err.message : String(err)}`); });
      hearBook(face, at);
    },
    /** The names book of this face as it rests here; null until a page of the face drew and the book came. */
    placeBook(face: string): PlaceBook | null {
      const layer = hearing.get(face)?.layer ?? null;
      return layer === null ? null : comeBook(bookOfDoc(() => heldDocOf(ports.repo, layer)), ownFace);
    },
    stop(): void { closed = true; for (const at of hearing.values()) for (const off of at.stops) off(); hearing.clear(); },
  };
}

/** The acts whose refusal the names page shows itself (`…/said`), so a press that refuses raises no second alert beside it. */
export const NAME_ACTS: ReadonlySet<string> = new Set(["face-publish", "face-burn", "face-take-down", "face-put-back", "face-rotate"]);

/**
 * RUN ONE ACT ON A NAME AND SAY WHAT CAME OF IT to the face whose page pressed it. An answer that moved nothing says so, and a refusal
 * keeps its own words; the refusal still reaches the caller.
 */
export async function sayNameAct<A extends Record<string, unknown>>(verb: string, run: () => Promise<A>, say: (said: NameActSaid) => void): Promise<A> {
  try {
    const answer = await run();
    say({ verb, band: answer["moved"] === false ? "unmoved" : "done", text: "" });
    return answer;
  } catch (err) {
    say({ verb, band: "refused", text: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}

/** The face an act on a name speaks for: the one the call names by its index, else the one whose page pressed, else the one worn here. */
export async function nameActIndex(args: Readonly<Record<string, unknown>>, pressed: number | undefined, worn: () => Promise<number>): Promise<number> {
  return args["persona"] !== undefined ? Number(args["persona"]) : pressed ?? worn();
}
