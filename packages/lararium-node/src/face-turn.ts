/**
 * face-turn — seats the mesh wear ladder (`@lararium/mesh/face-turn`) on the node's custody holder, pūlama and mount doors.
 * heleuma="ha" module-ref="lar:///ha.ka.ba/lararium/node/source/face-turn" role="code-meme: turns and restores the worn face" source-file="packages/lararium-node/src/face-turn.ts"
 */
import { faceTurnLadder } from "@lararium/mesh/face-turn";
import { clearDaemonMount, daemonMountState, mountedFaceOrdinal, restoreDaemonMount, setMountedFace } from "./node-vessel-identity.js";
import { shoreFlushLines, shoreStuckFaces } from "./shore-verb.js";
import type { CustodyAnswer, CustodyFrameDeps } from "./custody-frames.js";
import { turnFace } from "./custody-frames.js";

export function faceTurn(deps: CustodyFrameDeps, getMountByOpening: () => boolean, setMountByOpening: (value: boolean) => void): (face: number, yes?: boolean) => Promise<CustodyAnswer> {
  const { holder, pulama } = deps;
  return faceTurnLadder({
    isUnlocked: () => holder.isUnlocked(),
    faceStanding: (ordinal) => holder.faceStanding({ ordinal }),
    ...(pulama ? { litSet: () => pulama.litSet(), tellWorn: (face: number) => pulama.tellWorn(face) } : {}),
    mount: {
      worn: mountedFaceOrdinal, read: daemonMountState, set: setMountedFace, restore: restoreDaemonMount, clear: clearDaemonMount,
      byOpening: getMountByOpening, setByOpening: setMountByOpening,
    },
    recompose: () => turnFace(deps),
    shoreFlush: async (face) => {
      // A pointer that moves among lit faces closes no shore, so nothing owes a flush before it.
      if (await deps.wearsInPlace?.(face)) return undefined;
      const shore = (await deps.shoreFlush?.()) ?? undefined;
      if (shore === undefined) return undefined;
      const lines = shoreFlushLines(shore);
      return { reading: shore, whole: shore.whole, lines,
        strands: lines.filter((_, i) => { const part = shore.islands[i]!; return !part.answered || part.unwrittenCount > 0; }),
        stuck: (worn) => shoreStuckFaces(shore, worn) };
    },
    standing: () => deps.standing(),
    onLog: (line) => deps.onLog(line),
  });
}
