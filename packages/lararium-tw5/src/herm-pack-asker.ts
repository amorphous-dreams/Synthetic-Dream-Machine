/**
 * herm-pack-asker — A PAGE FINDS ITS COMMAND IN THE HERM (lar:///ha.ka.ba/course/the-herm-stands-first). The island behind a page asks
 * the vessel for the herm's pack at each press, by the hash it holds, and runs the press at its own door. `kept-packs` holds the last
 * one, so a herm that does not stand costs no page its commands.
 */
import { HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import type { WikiMsg_PackAnswer, WikiMsg_PackAsk } from "@lararium/mesh/island-protocol";
import { keepPacks } from "./kept-packs.js";
import type { CallPack, CallReader } from "./modules/call.js";

export interface HermPackAsker {
  reader(): Promise<CallReader>;
  answer(msg: WikiMsg_PackAnswer): void;
  /** The island goes: every ask still waiting ends. */
  close(): void;
}

export function makeHermPackAsker(post: (msg: WikiMsg_PackAsk) => void): HermPackAsker {
  const waiting = new Map<string, { resolve: (said: { pack?: CallPack }) => void; reject: (why: Error) => void }>();
  const read = keepPacks();
  let seq = 0, closed = false;
  return {
    reader: () => read(HERM_WIKI_SLUG, (_slug, as) => new Promise((resolve, reject) => {
      if (closed) { reject(new Error("herm-unreached: this wiki's island is closing")); return; }
      const requestId = `pack-${++seq}`;
      waiting.set(requestId, { resolve, reject });
      post({ type: "wiki:pack-ask", requestId, ...(as === undefined ? {} : { as }) });
    })),
    answer: ({ requestId, pack, error }) => {
      const ask = waiting.get(requestId);
      waiting.delete(requestId);
      if (error !== undefined) ask?.reject(new Error(`herm-unreached: ${error}`));
      else ask?.resolve(pack === undefined ? {} : { pack: pack as CallPack });
    },
    close: () => { closed = true; for (const { reject } of waiting.values()) reject(new Error("herm-unreached: this wiki's island is closing")); waiting.clear(); },
  };
}
