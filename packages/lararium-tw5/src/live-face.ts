/**
 * live-face — the worn face a running island reads LIVE: its group and its current grant, re-read as its lineage moves.
 */
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { readFace } from "@lararium/mesh/face-reading";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type FaceAnchor } from "@lararium/mesh/face-anchor";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type PersonaKelEvent } from "@lararium/mesh/persona-kel";

/** A face as its verified lineage reads now: its group, who signs for it, and who signed for it at an epoch. */
export interface WornFace {
  readonly group: string;
  /** The id its key history grew from, which each card of its public names commits to. */
  readonly prefix?: string;
  readonly grant: (signer: string) => boolean;
  readonly signedAt?: (epoch: number, signer: string) => boolean;
}

/** The face a running island wears, read LIVE, and the watch that wakes each reader when its lineage moves. */
export interface LiveFace {
  readonly read: () => WornFace | null;
  readonly watch: (fn: () => void) => () => void;
}

/**
 * THE WORN FACE, READ LIVE. The manifest names the face's KEL chain as it stood at boot; a rotation merged into the
 * island's own replica of the KEL board after boot must reach the next read. So the face reads the board the manifest
 * names (`personaKel.board`) once its replica answers, the boot chain until then, and each board change wakes the
 * watchers; the reading folds once per board snapshot. With no board named, the boot chain decides for the island's life.
 */
export function liveFace(input: {
  readonly group: string;
  readonly prefix: string;
  readonly bootChain: readonly PersonaKelEvent[] | null | undefined;
  readonly anchor: FaceAnchor | null;
  /** The island's replica of the persona-KEL board, as its find resolves; null where the manifest names none. */
  readonly board: Promise<DocHandle<LarDoc>> | null;
}): LiveFace {
  let board: DocHandle<LarDoc> | null = null;
  const watchers = new Set<() => void>();
  const wake = (): void => { for (const fn of [...watchers]) fn(); };
  let memo: { readonly from: unknown; readonly face: WornFace | null } | null = null;
  const fold = (chain: readonly PersonaKelEvent[] | null | undefined): WornFace | null => {
    const reading = readFace(chain, input.anchor);
    return reading ? { group: input.group, prefix: input.prefix, grant: reading.currentSigner, signedAt: reading.signsAt } : null;
  };
  void input.board?.then((handle) => {
    board = handle;
    handle.on("change", wake);
    wake();
  }, () => { /* no replica answers: the boot chain stands */ });
  return {
    read() {
      const doc = board?.doc() ?? null;
      const from = doc ?? input.bootChain ?? null;
      if (memo && memo.from === from) return memo.face;
      const chain = doc ? personaKelChainForPrefix(doc, input.prefix) ?? input.bootChain : input.bootChain;
      memo = { from, face: fold(chain) };
      return memo.face;
    },
    watch(fn) { watchers.add(fn); return () => { watchers.delete(fn); }; },
  };
}
