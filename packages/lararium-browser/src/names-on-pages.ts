/**
 * names-on-pages: each page draws the public names of the face it wears, as this vessel reads them off its Nexus's boards.
 *
 * A page's wiki opens its own layers alone, so the vessel hears the boards (`hearClaims`) once for each face and paints each reading onto
 * that face's pages. A page that arrives later hears the last reading again. A card names its owner in public: no key opens here.
 */
import type { Repo } from "@lararium/mesh/automerge";
import { FACE_NAMES_VERB, hearClaims } from "@lararium/tw5";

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
