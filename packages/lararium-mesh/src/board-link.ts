/**
 * board-link: a face's link carries the named public boards beside the face's own stores.
 *
 * A vessel keeps its public boards in the place's home, and a face dials under its own key. So one link feeds two homes: each
 * private store goes to the face's home, and each named board to the place's.
 *
 * THE PLACE STAYS UNNAMED. The boards ride under the face's own key, and the place says no news and no key on such a link.
 *
 * ONLY NAMED BOARDS RIDE. A vessel that stands alone keeps boards under its own key. One of those on a face's link would tell the
 * far end which machine the face lives on, and two faces that both named it would read as housemates. So a link speaks of the
 * boards its caller names, and of no other the place may hold.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/board-link
 */
import { addressOfDocument, parseAutomergeUrl, type AutomergeUrl } from "./automerge-repo.js";
import { canonOfferDocUrl, isOpenGround, nexusBoardUrls } from "./deterministic-doc.js";
import type { LinkBackend } from "./gate-link.js";
import { storeOfTalk, type PieceLink } from "./piece-trade.js";

const storeOf = (url: AutomergeUrl): string => addressOfDocument(parseAutomergeUrl(url).documentId);

/** The boards a face's link may carry: those of each Nexus named here. */
export function faceLinkBoards(nexuses: readonly string[]): ReadonlySet<string> {
  return new Set([...nexuses.flatMap((nexus) => [...nexusBoardUrls(nexus), canonOfferDocUrl(nexus)])].map(storeOf));
}

/** `own` as a link reads it, with the place's boards beside it. `self` names the key this end proves; `boards` answers at each act. */
export function withBoards(self: string, own: LinkBackend, place: LinkBackend, boards: () => ReadonlySet<string>): LinkBackend {
  const riders = new Map<PieceLink, PieceLink>();
  return {
    link: async (link) => {
      const rider: PieceLink = { peer: link.peer, send: (message) => { link.send(message); }, ...(link.room ? { room: () => link.room!() } : {}),
        rides: { self, carries: (store) => isOpenGround(store) && boards().has(store) } };
      riders.set(link, rider);
      // Both take their turn at once, so a message that follows finds each of them open.
      await Promise.all([own.link(link), place.link(rider)]);
    },
    unlink: async (link) => {
      const rider = riders.get(link);
      riders.delete(link);
      await Promise.all([own.unlink(link), ...(rider ? [place.unlink(rider)] : [])]);
    },
    trade: { hear: (link, message) => {
      const rider = riders.get(link);
      return rider && isOpenGround(storeOfTalk(message)) ? place.trade.hear(rider, message) : own.trade.hear(link, message);
    } },
  };
}
