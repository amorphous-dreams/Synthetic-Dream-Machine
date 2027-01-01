/**
 * claims-board-cap: the crossroads wiki draws who claims which word, out of its Nexus's public boards.
 *
 * `$:/temp/lares/crossroads/claims` lists one tiddler for each claim, in order, and its `board` field says `heard` once the board of names
 * stands here, or `unheard` before. Each claim's tiddler names its `nym`, how it `stands`, its `word` (a standing claim) or `last-word`
 * (any other), and `why` in the fold's own words. They rest in the wiki's temp layer, so no document carries this vessel's reading.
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
import { crossroadsNexus } from "@lararium/mesh/who-face";
import { CROSSROADS_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import type { IslandCap } from "./island-caps.js";
import { CLAIMS_TITLE } from "./record-port-projection.js";
import type { TW5Engine } from "./tw5-vm.js";

/** Lay every claim anew. One that left the board takes its tiddler with it, and one that stands as it stood gets no write. */
export function paintClaims(tw5: Pick<TW5Engine, "$tw" | "setTiddler">, board: "heard" | "unheard", claims: readonly BoardClaim[]): void {
  const { wiki } = tw5.$tw, drawn = new Map<string, Record<string, string | string[]>>();
  for (const { nym, word, lastWord, stands, why } of claims) {
    drawn.set(`${CLAIMS_TITLE}/${nym}`, { nym, stands, ...(word === undefined ? {} : { word }), ...(lastWord === undefined ? {} : { "last-word": lastWord }), ...(why === undefined ? {} : { why }) });
  }
  for (const title of wiki.filterTiddlers(`[all[tiddlers]prefix[${CLAIMS_TITLE}/]]`)) if (!drawn.has(title)) wiki.deleteTiddler(title);
  drawn.set(CLAIMS_TITLE, { board, list: [...drawn.keys()] });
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

/** THE CROSSROADS READS ITS BOARD: this cap stands in the crossroads wiki alone, and starts once the island has sent its ea. */
export function hasClaimsBoard(): IslandCap {
  return {
    name: "claims-board",
    onEa(ctx) {
      const { catalogUrl, repo, tw5 } = ctx;
      if (ctx.recipe.wikiSlug !== CROSSROADS_WIKI_SLUG) return;
      let closed = false, nexus: string | null = null, names: DocHandle<LarDoc> | null = null, keys: DocHandle<LarDoc> | null = null;
      let reading = false, moved = false;
      const offs: Array<() => void> = [], boards: Array<() => void> = [];
      paintClaims(tw5, "unheard", []);
      if (!catalogUrl) return;
      const read = async (): Promise<void> => {
        if (reading) { moved = true; return; }
        reading = true;
        do {
          moved = false;
          const at = names;
          if (at === null) break;
          try {
            const claims = await claimsOnBoard(at.doc(), { ...(nexus === null ? {} : { nexus }), ...(keys === null ? {} : { owners: ownerKeysFromBoard(keys.doc()) }) });
            if (!closed && at === names) paintClaims(tw5, "heard", claims);
          } catch (err) { console.warn(`[crossroads] the board of claims did not read: ${err instanceof Error ? err.message : String(err)}`); }
        } while (moved && !closed);
        reading = false;
      };
      const stand = (catalog: DocHandle<LarDoc>): void => {
        const key = crossroadsNexus(catalog.doc());
        if (closed || key === nexus) return;
        nexus = key; names = keys = null;
        for (const off of boards.splice(0)) off();
        paintClaims(tw5, "unheard", []);
        if (key === null) return;
        boards.push(hearDoc(repo, whoBoardDocUrl(key), (handle) => { names = handle; void read(); }),
          hearDoc(repo, personaKelBoardDocUrl(key), (handle) => { keys = handle; void read(); }));
      };
      void (ctx.eaSent ?? Promise.resolve()).then(() => { if (!closed) offs.push(hearDoc(repo, catalogUrl as AutomergeUrl, stand)); });
      return () => { closed = true; for (const off of [...boards.splice(0), ...offs.splice(0)]) off(); };
    },
  };
}
