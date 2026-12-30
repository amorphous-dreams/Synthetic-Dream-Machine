import { mutate, promotions, type PromoteItem, type PromotionPorts, type Store } from "./promote-door.js";
import { isWardBoundWiki, promoteDigest, promoteEdgeKey, promoteRuns } from "./promote.js";
import { EMPTY_KAPAE_LOCAL, encodeKapaeLocal, kapaeNoteArrival, kapaeStanding } from "./promote-kapae.js";

export interface PromoteBootReport {
  orphans: string[];
  updateWaits: string[];
  voided: { digest: string; reason: string }[];
  shadowed: string[];
}

export function promoteBoot(opts: {
  stores: { ledger: PromotionPorts["ledger"]; local: PromotionPorts["local"] };
  cas: PromotionPorts["cas"];
  board: PromotionPorts["board"];
  itemsOf: (wiki: string) => Promise<readonly PromoteItem[]>;
  /** The face whose grant a bound record's ward signature answers to (seat-harness#/the-ward); absent, every herm record voids. */
  face?: PromotionPorts["face"];
  /** This device's atom key (the ledger's owner) and the door that lands an owed drop floor at boot (road `L23`). */
  owner?: string;
  landDrops?: PromotionPorts["landDrops"];
  /** Resolves when the wiki restarted, or answers `{ pending }` when the restart follows a later completion (a raise in flight here): pending until it reports. */
  restart: (wiki: string, hit: readonly string[]) => Promise<void | { pending: Promise<void> }>;
  onReport?: (wiki: string, report: PromoteBootReport) => void;
  onRestartFailed?: (wiki: string, error: unknown) => void;
  /** The stage enumeration rejected at boot: reconciliation reporting is blind, the promoted code still stands. */
  onItemsFault?: (wiki: string, error: unknown) => void;
  /** A boot failure emptied this wiki's promoted code: the error rides out by name, never silent. */
  onSwallowed?: (wiki: string, error: unknown) => void;
  /** The digests this wiki boots with (empty included), for the boot log. */
  onPromoted?: (wiki: string, digests: readonly string[]) => void;
  onFault?: (reason: "ledger-unreadable" | "board-unreadable" | "board-unpinned") => void;
}) {
  const loaded = new Map<string, Set<string>>();
  const pendingRestart = new Map<string, Set<string>>();
  /** What each wiki's own boot held back, by edge: a set-aside its engine already keeps still asks for no restart. */
  const held = new Map<string, Set<string>>();
  const ownEdges = (wiki: string, edges: ReadonlySet<string>): string[] => [...edges].filter((edge) => edge.startsWith(`${wiki}\n`));
  return {
    loadedFor: (wiki: string): ReadonlySet<string> => loaded.get(wiki) ?? new Set(),
    async promotedFor(wiki: string): Promise<readonly string[]> {
      let storeFailed = false;
      // The wrapper keeps the store's atomic `update` (or the serial queue on the UNDERLYING store), so a boot's writes serialize with the verbs'.
      const wrap = <T>(store: Store<T>) => ({
        read: async () => { try { return await store.read(); } catch (error) { storeFailed = true; throw error; } },
        write: async (value: T) => { try { await store.write(value); } catch (error) { storeFailed = true; throw error; } },
        update: async (fn: (standing: T) => T) => { try { return await mutate(store, fn); } catch (error) { storeFailed = true; throw error; } },
      });
      try {
        const result = await promotions({ wiki, ledger: wrap(opts.stores.ledger), local: wrap(opts.stores.local),
          items: () => opts.itemsOf(wiki), board: opts.board, cas: opts.cas, ...(opts.face ? { face: opts.face } : {}), ...(opts.owner ? { owner: opts.owner } : {}), ...(opts.landDrops ? { landDrops: opts.landDrops } : {}),
          who: { kind: "seat", id: "boot" } }).boot();
        loaded.set(wiki, new Set(result.pluginCids.map(digest => promoteEdgeKey(wiki, digest))));
        opts.onReport?.(wiki, { orphans: result.orphans, updateWaits: result.updateWaits, voided: result.voided, shadowed: result.shadowed });
        if (result.itemsError !== null) opts.onItemsFault?.(wiki, result.itemsError);
        opts.onPromoted?.(wiki, result.pluginCids);
        return result.pluginCids;
      } catch (error) {
        loaded.delete(wiki);
        opts.onSwallowed?.(wiki, error);
        opts.onPromoted?.(wiki, []);
        if (storeFailed) opts.onFault?.("ledger-unreadable");
        return [];
      }
    },
    /**
     * THE DIGESTS SET ASIDE FOR ONE WIKI, for its boot to hold back among its own tiddlers. The board's reading joins the device's cache; an
     * unread board leaves the cache alone to answer, and an unread cache the board, so one torn read never lets a set-aside module run.
     */
    async asideFor(wiki: string): Promise<readonly string[]> {
      const [local, board] = await Promise.all([
        opts.stores.local.read().catch(() => { opts.onFault?.("ledger-unreadable"); return EMPTY_KAPAE_LOCAL; }),
        opts.board().catch(() => null),
      ]);
      const edges = ownEdges(wiki, board ? kapaeStanding(local, board) : new Set(local.shadowed));
      held.set(wiki, new Set(edges));
      return edges.map((edge) => edge.slice(wiki.length + 1)).sort();
    },
    async arrive(): Promise<readonly string[]> {
      // An unreadable board never skips the brake: the cached shadow stands alone (an offline boot honors it the same way).
      let board: Awaited<ReturnType<typeof opts.board>> | null = null;
      try { board = await opts.board(); } catch { opts.onFault?.("board-unreadable"); }
      // THE BRAKE RUNS FIRST. A torn cache read never stops it (the board's own reading stands alone), and the cache is persisted AFTER the
      // restarts: a failed write is named and tried again by the next arrive, never thrown into the brake.
      let local: Awaited<ReturnType<typeof opts.stores.local.read>> = EMPTY_KAPAE_LOCAL;
      let localRead = true;
      try { local = await opts.stores.local.read(); } catch { localRead = false; opts.onFault?.("ledger-unreadable"); }
      const edges = board ? kapaeStanding(local, board) : new Set(local.shadowed);
      const allLoaded = new Set([...loaded.values()].flatMap(set => [...set]));
      const restarted: string[] = [];
      /**
       * The edges of code resting in the wiki itself whose running this arrival changes: a set-aside its engine runs past now, and one its
       * boot held still that a hand let run again. A torn board frees nothing. The herm's own code runs by approval alone.
       */
      const turnsHere = async (wiki: string): Promise<string[]> => {
        const still = held.get(wiki);
        const fresh = isWardBoundWiki(wiki) ? [] : [...ownEdges(wiki, edges).filter((edge) => !still?.has(edge)), ...board ? [...still ?? []].filter((edge) => !edges.has(edge)) : []];
        if (fresh.length === 0) return [];
        const items = await opts.itemsOf(wiki).catch((error: unknown) => { opts.onItemsFault?.(wiki, error); return []; });
        const running = new Set(items.filter(promoteRuns).map((item) => promoteEdgeKey(wiki, promoteDigest(item))));
        return fresh.filter((edge) => running.has(edge));
      };
      for (const [wiki, approved] of [...loaded]) {
        const pending = pendingRestart.get(wiki);
        // A pending restart suppresses only the edges it already carries: the restart passes the edges NO pending restart carries.
        const hit = [...new Set([...[...approved].filter(edge => edges.has(edge)), ...await turnsHere(wiki)])].filter(edge => !pending?.has(edge));
        const settled = (): void => { const kept = held.get(wiki) ?? new Set<string>(); for (const edge of hit) { approved.delete(edge); if (edges.has(edge)) kept.add(edge); else kept.delete(edge); } held.set(wiki, kept); };
        if (hit.length === 0) continue;
        let outcome: void | { pending: Promise<void> };
        try { outcome = await opts.restart(wiki, hit); } catch (error) { opts.onRestartFailed?.(wiki, error); continue; }
        if (outcome && "pending" in outcome) {
          // The restart waits on a later completion: the loaded edges stay held, so a failure there converges on the next arrive.
          const carried = pending ?? new Set<string>();
          for (const edge of hit) carried.add(edge);
          pendingRestart.set(wiki, carried);
          const settle = () => { const now = pendingRestart.get(wiki); if (now) { for (const edge of hit) now.delete(edge); if (!now.size) pendingRestart.delete(wiki); } };
          outcome.pending.then(
            () => { settle(); settled(); },
            (error) => { settle(); opts.onRestartFailed?.(wiki, error); },
          );
          continue;
        }
        settled();
        restarted.push(wiki);
      }
      // An UNREAD cache is never replaced: the board-only reading would erase an older shadow the board does not show. The cache is written
      // only where this arrive's reading CHANGES its encoding (an unchanged board costs no custody write), and then recomputed from its
      // STANDING value under the store's hold, so a concurrent arrival never overwrites a newer shadow.
      if (board && localRead) {
        const next = kapaeNoteArrival(local, edges, allLoaded).local;
        const changed = new TextDecoder().decode(encodeKapaeLocal(local)) !== new TextDecoder().decode(encodeKapaeLocal(next));
        if (changed) {
          try { await mutate(opts.stores.local, (standing) => kapaeNoteArrival(standing, kapaeStanding(standing, board!), allLoaded).local); }
          catch { opts.onFault?.("ledger-unreadable"); }
        }
      }
      return restarted.sort();
    },
  };
}
