/**
 * names-on-pages: each page draws the public names of the face it wears, as this vessel reads them off its Nexus's boards.
 *
 * A page's wiki opens its own layers alone, so the vessel hears the boards (`hearClaims`) once for each face and paints each reading onto
 * that face's pages. A page that arrives later hears the last reading again. A card names its owner in public: no key opens here.
 */
import type { Repo } from "@lararium/mesh/automerge";
import { FACE_NAMES_VERB, hearClaims, type NameActSaid } from "@lararium/tw5";

export function namesOnPages(ports: {
  readonly repo: Repo;
  readonly nexus: string;
  /** The id this face's key history grew from, off its sealed anchor; null where this browser holds none. */
  readonly prefixOf: (face: string) => Promise<string | null>;
  readonly paint: (face: string, verb: string, args: Record<string, unknown>, session?: string) => void;
}) {
  const hearing = new Map<string, { last: Record<string, unknown>; stop: () => void }>();
  let closed = false;
  return {
    /** Paint this face's names on the page that arrived, and hear the boards for the face from then on. */
    push(face: string, session?: string): void {
      const held = hearing.get(face);
      if (held) { ports.paint(face, FACE_NAMES_VERB, held.last, session); return; }
      const at = { last: { board: "unheard", claims: [] } as Record<string, unknown>, stop: (): void => {} };
      hearing.set(face, at);
      void ports.prefixOf(face).then((prefix) => {
        if (closed) return;
        at.stop = hearClaims(ports.repo, ports.nexus, (board, claims) => { at.last = { board, claims }; ports.paint(face, FACE_NAMES_VERB, at.last); }, () => prefix).stop;
      }).catch((err: unknown) => { hearing.delete(face); console.warn(`[vessel] the names of ${face.slice(0, 12)}… stay unread: ${err instanceof Error ? err.message : String(err)}`); });
    },
    stop(): void { closed = true; for (const at of hearing.values()) at.stop(); hearing.clear(); },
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
