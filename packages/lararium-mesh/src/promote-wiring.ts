import type { AutomergeUrl, Repo } from "@automerge/automerge-repo";
import { promoteBoot, type PromoteBootReport } from "./promote-boot.js";
import { promoteBoardRecords, readPromoteBoard, writePromoteAct, type PromoteFace } from "./promote-board.js";
import { landPromoteDrops } from "./promote-board-door.js";
import { kahuaActRecords, readKahuaStage, type KahuaFoldFace } from "./kahua-stage.js";
import type { PromoteItem, PromotionPorts } from "./promote-door.js";
import type { LarDoc } from "./base-doc.js";
import { DAEMON_WIKI_SLUG } from "./wiki-recipe.js";

/** Connect promotion boot to the pinned board and stage through their record readers. */
export function promoteWiring(opts: {
  repo: Repo; group: string; boardUrl: string | null; stageUrl: string | null;
  /** The face the board reads under, its co-sign witness composed at each read (a vessel loads the face's plane for it). */
  foldFace: () => KahuaFoldFace; boardFace: () => PromoteFace | Promise<PromoteFace>;
  stores: { ledger: PromotionPorts["ledger"]; local: PromotionPorts["local"] };
  /** This device's atom: the ledger's owner the ward bytes bind, and the signer of the drops boot lands when a verb owed them (road `L23`). */
  atom: { readonly key: string; sign(bytes: Uint8Array): Promise<string> }; epoch: () => number;
  cas: PromotionPorts["cas"]; wikiItems: (wiki: string) => Promise<readonly PromoteItem[]>;
  restart: (wiki: string, hit?: readonly string[]) => Promise<void | { pending: Promise<void> }>; daemonWiki?: string;
  onArrive?: () => Promise<void>;
  onReport?: (wiki: string, report: PromoteBootReport) => void;
  onRestartFailed?: (wiki: string, error: unknown) => void;
  onItemsFault?: (wiki: string, error: unknown) => void;
  onSwallowed?: (wiki: string, error: unknown) => void;
  onPromoted?: (wiki: string, digests: readonly string[]) => void;
  onFault?: (reason: "ledger-unreadable" | "board-unreadable" | "board-unpinned") => void;
}) {
  const board: PromotionPorts["board"] = async () => {
    if (opts.boardUrl === null) throw new Error("board-unpinned");
    const handle = await opts.repo.find<LarDoc>(opts.boardUrl as AutomergeUrl);
    // The current map and every drop the board's history holds: a delete lifts no drop (road `L23`).
    return readPromoteBoard(promoteBoardRecords(handle.doc(), opts.group), await opts.boardFace());
  };
  const itemsOf = async (wiki: string) => {
    if (wiki !== (opts.daemonWiki ?? DAEMON_WIKI_SLUG)) return opts.wikiItems(wiki);
    if (opts.stageUrl === null) return [];
    const handle = await opts.repo.find<LarDoc>(opts.stageUrl as AutomergeUrl);
    return readKahuaStage(kahuaActRecords(handle.doc(), opts.group), opts.foldFace()).list()
      .flatMap(item => item.heads.map(head => ({ title: head.title, text: head.text, fields: head.fields, revision: head.cid, origin: head.origin })));
  };
  const core = promoteBoot({
    stores: opts.stores, cas: opts.cas, restart: opts.restart,
    ...(opts.onReport ? { onReport: opts.onReport } : {}), ...(opts.onFault ? { onFault: opts.onFault } : {}),
    ...(opts.onItemsFault ? { onItemsFault: opts.onItemsFault } : {}), ...(opts.onSwallowed ? { onSwallowed: opts.onSwallowed } : {}), ...(opts.onPromoted ? { onPromoted: opts.onPromoted } : {}), ...(opts.onRestartFailed ? { onRestartFailed: opts.onRestartFailed } : {}),
    board, itemsOf,
    // A bound record's ward signature reads against the face's CURRENT grant, as the stage and the board read theirs.
    face: { grant: (key: string) => opts.foldFace().grant(key) },
    owner: opts.atom.key,
    landDrops: async (tombstones) => {
      if (opts.boardUrl === null) throw new Error("board-unpinned");
      const handle = await opts.repo.find<LarDoc>(opts.boardUrl as AutomergeUrl);
      return landPromoteDrops({ group: opts.group, atom: opts.atom, epoch: opts.epoch, board: {
        records: async () => promoteBoardRecords(handle.doc(), opts.group),
        land: async (act) => { await handle.change((doc) => writePromoteAct(doc, act)); await opts.repo.flush(); },
      } }, tombstones);
    },
  });
  const boot = {
    promotedFor: (wiki: string): Promise<readonly string[]> => {
      if (opts.boardUrl === null) { opts.onFault?.("board-unpinned"); return Promise.resolve([]); }
      return core.promotedFor(wiki);
    },
    arrive: core.arrive,
  };
  let tail: Promise<void> = Promise.resolve();
  let attach: Promise<void> = Promise.resolve();
  return {
    boot, board, itemsOf, loadedFor: core.loadedFor, restart: opts.restart,
    /**
     * Follow the board. `early` names the wikis that booted before this wiring stood: the herm wakes ahead of every face, so no approval
     * read for it. Each reads its approvals here, and one that holds any restarts once to load them; one that holds none stands on.
     */
    watch(early: Iterable<string> = []): () => void {
      let stopped = false;
      let detach = () => {};
      if (opts.boardUrl !== null) {
        attach = opts.repo.find<LarDoc>(opts.boardUrl as AutomergeUrl).then(handle => {
          if (stopped) return;
          const onChange = () => {
            tail = tail.then(async () => { await boot.arrive(); await opts.onArrive?.(); }).catch(() => { opts.onFault?.("board-unreadable"); });
          };
          handle.on("change", onChange);
          // RECONCILE AT ATTACH: a raise that landed between the boot's preload and this listener changes nothing the listener sees, so one arrive
          // against the board as it stands now restarts what that raise shadowed.
          onChange();
          for (const wiki of early) tail = tail.then(async () => {
            if (stopped || (await boot.promotedFor(wiki)).length === 0) return;
            try { await opts.restart(wiki); } catch (error) { opts.onRestartFailed?.(wiki, error); }
          });
          detach = () => { handle.off("change", onChange); };
        }).catch(() => { opts.onFault?.("board-unreadable"); });
      }
      return () => { stopped = true; detach(); };
    },
    async settle(): Promise<void> { await attach; await tail; },
  };
}
