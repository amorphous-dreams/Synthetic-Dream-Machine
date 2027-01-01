/**
 * names-reading — WHAT THIS VESSEL KNOWS OF A NAME THAT SEALED: the longest key history that proves itself on the boards it holds and in
 * the names book of each face here, where a follow rests its proof.
 *
 * Every realm plane reads a Handle steward's seal against it (`verifyStewardSeal`), at home and at another person's Nexus alike, so a seal
 * under a key somebody here saw retired counts nowhere on this vessel. It reads each document afresh at each asking and keeps none.
 *
 * A DOCUMENT THAT WILL NOT OPEN THROWS, and the verifier then counts no seal. One that has not come reads as absent.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-steward-signer
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import { personaKelBoardDocUrl, whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { chainHeard } from "@lararium/mesh/people-heard";
import type { SealReading } from "@lararium/mesh/realm-bag";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";

export interface NamesReadingPorts {
  /** Each Nexus whose boards may rest here, by the key its boards stand under. */
  readonly nexuses: () => readonly string[];
  /** A fresh copy of the private name of each face whose book may open here. Each call spends them. */
  readonly privateNames: () => Promise<readonly Uint8Array[]>;
  /** A document as it rests here, or null. */
  readonly read: (url: string) => Promise<LarDoc | null>;
}

export function namesReading(ports: NamesReadingPorts): SealReading {
  return {
    heldChain: async (nym) => {
      const books = (await ports.privateNames()).map((name) => wikiLayers(name, DAEMON_WIKI_SLUG).personal);
      const boards = ports.nexuses().flatMap((nexus) => [whoBoardDocUrl(nexus), personaKelBoardDocUrl(nexus)]);
      return chainHeard(nym, await Promise.all([...boards, ...books].map(ports.read)));
    },
  };
}
