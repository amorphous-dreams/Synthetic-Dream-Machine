/**
 * face-surfaces — each lit face's own surface over one vessel: what a page of that face reads, opens, writes and hears.
 *
 * A TAB WEARS A FACE, AND THE VESSEL LIGHTS IT (lar:///ha.ka.ba/memory/rulings/a-tab-wears-the-vessel-lights). A page says
 * `daemon` for its own face's daemon wiki, and `notes` for its own face's layers of that wiki, whichever face it wears. The booted
 * face's wikis run under their bare names; each face lit beside it runs islands of its own (`hatWikiId`), over its own layers, so what
 * it writes lands under its own name. The wikis the place holds (`isPlaceWiki`) stand once for every face. This module holds that one
 * mapping, both ways:
 *
 *   · `islandOf(face, word)` names the island a page's word reaches, and null where none answers it. An island id never crosses
 *     from a page: a word spelling another face's island names nothing.
 *   · `wordOf(island)` names it back to the page, so no page reads a face's key.
 *   · `hearersOf(island)` names the faces whose sessions hear an island: a face's island speaks to that face alone, and a wiki
 *     the place holds speaks to the faces showing it.
 *
 * Every read asks the lit hats as it runs, so a face that closes answers nothing from then on, and a face that lights answers at once.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { hearthName } from "@lararium/mesh/hearth-roster";
import type { LitHat, LitHats } from "@lararium/mesh/lit-hat";
import { hatOfWikiId, hatSlugOf, hatWikiId, isPlaceWiki } from "@lararium/mesh/wiki-recipe";

/** The face a session wears; null for a session of a vessel that wears none. */
export type SessionFace = string | null;

export interface FaceIslands {
  /** Whether this vessel answers a session of `face` now: the worn face, a face lit beside it, or no face on a vessel that wears none. */
  stands(face: SessionFace): boolean;
  /** The hat a session's face names, or null at the floor. */
  hatOf(face: SessionFace): LitHat | null;
  islandOf(face: SessionFace, word: string): string | null;
  wordOf(island: string): string;
  /** The face whose own island this names; undefined for a wiki the place holds. */
  ownerOf(island: string): SessionFace | undefined;
  /** The word a face's page shows now. */
  shownBy(face: SessionFace): string;
  /** Show a word to one face; answers whether it moved. No other face's page turns. */
  show(face: SessionFace, word: string): boolean;
  hearersOf(island: string): SessionFace[];
  /** Bind a port to the face whose page opens it, so its grant reads that face at every message. */
  bind(binding: string, face: SessionFace): void;
  unbind(binding: string): void;
  /** The face a port's grant stands under on this island; undefined where that island belongs to another face. */
  boundFace(binding: string, island: string): SessionFace | undefined;
}

export function faceIslands(o: { readonly hats: LitHats; readonly daemon: string }): FaceIslands {
  const shown = new Map<SessionFace, string>();
  const bound = new Map<string, SessionFace>();
  const wornGroup = (): SessionFace => o.hats.worn()?.group ?? null;
  const beside = (face: SessionFace): LitHat | null => {
    const hat = face === null || face === wornGroup() ? null : o.hats.of(face);
    return hat?.atom ? hat : null;
  };
  const stands = (face: SessionFace): boolean => face === wornGroup() || beside(face) !== null;
  const islandOf = (face: SessionFace, word: string): string | null => {
    if (!stands(face) || word === "" || hatOfWikiId(word) !== null) return null;
    const hat = isPlaceWiki(word) ? null : beside(face);
    return hat ? hatWikiId(hearthName(hat.atom!.key), word) : word;
  };
  const ownerOf = (island: string): SessionFace | undefined => {
    if (isPlaceWiki(island)) return undefined;
    const key = hatOfWikiId(island);
    // A hat's island whose face went dark belongs to nobody standing: the empty name matches no session.
    return key === null ? wornGroup() : o.hats.all().find((hat) => hat.atom !== null && hearthName(hat.atom.key) === key)?.group ?? "";
  };
  const shownBy = (face: SessionFace): string => shown.get(face) ?? o.daemon;
  return {
    stands, islandOf, ownerOf, shownBy,
    hatOf: (face) => (face === null ? null : o.hats.of(face)),
    wordOf: (island) => hatSlugOf(island) ?? island,
    show: (face, word) => { const moved = shownBy(face) !== word; shown.set(face, word); return moved; },
    hearersOf: (island) => [...new Set<SessionFace>([wornGroup(), ...o.hats.all().map((hat) => hat.group)])]
      .filter((face) => islandOf(face, shownBy(face)) === island),
    bind: (binding, face) => { bound.set(binding, face); },
    unbind: (binding) => { bound.delete(binding); },
    boundFace: (binding, island) => {
      const face = bound.has(binding) ? bound.get(binding)! : wornGroup();
      const owner = ownerOf(island);
      return stands(face) && (owner === undefined || owner === face) ? face : undefined;
    },
  };
}
