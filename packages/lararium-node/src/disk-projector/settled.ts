/**
 * WHAT A SITTING SETTLED, AND WHAT THE NEXT ONE MAY SKIP. At a close, each bag whose every change reached its files names the
 * document's heads; the closing commit carries them (`settled-mark.ts`). At a start, a bag whose mark git still holds asks its
 * document what moved since, and those carriers alone get a look.
 */

import { resolve } from "node:path";
import type { ProjectorCore } from "./core.js";
import type { BagMirrorConfig } from "../bag-paths.js";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { isWorkingLayerBag } from "@lararium/mesh/override-base";
import { rootAddressOf } from "@lararium/mesh/family";
import { filesMovedSince, settledAt, settledDocName, type SettledMark } from "../settled-mark.js";
import { docOf } from "./bases.js";
import { refusedCarriers } from "./capture.js";

/**
 * The bags this projector holds settled now. A carrier that failed, a root still in the queue, or a look a stop let go leaves the
 * whole sitting unnamed, and so does a change the wiki has yet to tell its hearers. THE RENDER HELD ALL SITTING: a setting moved midway
 * leaves files drawn two ways side by side, so the next start looks at them all. A bag names the heads its wiki
 * A bag with a file that refused its write stays unnamed: that file holds older words, and only a look reaches it once it opens.
 * landed, for its files were drawn from the wiki: a document that stands ahead leaves the difference to the next start.
 */
export function settledMarks(core: ProjectorCore, looksShed: boolean): readonly SettledMark[] {
  const render = core.renderDigest?.() ?? null;
  if (render === null || render !== core.drawnBy) {
    console.log("[projector] close: the render's code or settings moved this sitting, or stand unread; the next start looks at every carrier");
    return [];
  }
  if ((core._tw5?.$tw.wiki as unknown as { getSizeOfTiddlerEventQueue?: () => number } | undefined)?.getSizeOfTiddlerEventQueue?.()) return [];
  if (looksShed || core.failedRoots.size > 0 || (core.gate?.pending().length ?? 0) > 0) return [];
  const refusing = new Set(refusedCarriers(core).map((r) => r.bagId));
  return core.mirrors.flatMap((mirror) => {
    if (refusing.has(mirror.bagId)) return [];
    const doc = docOf(core, mirror.bagId);
    const heads = core.viewHeads?.(mirror.bagId) ?? null;
    if (doc === undefined || heads === null || heads.length === 0) return [];
    const canon = isWorkingLayerBag(mirror.bagId) ? core.canonFloor?.() ?? null : null;
    return [{ bagId: mirror.bagId, root: mirror.mirrorRoot, doc: settledDocName(doc), heads, render, ...(canon ? { canon } : {}) }];
  });
}

/** The titles of `mirror`'s bag whose document or file moved since its files settled, or null: no commit vouches, so every carrier gets a look. */
export function movedSinceSettled(core: ProjectorCore, mirror: BagMirrorConfig): readonly string[] | null {
  const doc = docOf(core, mirror.bagId);
  const render = doc === undefined || !core.movedSince ? null : core.renderDigest?.() ?? null;
  if (doc === undefined || render === null) return null;
  const at = settledAt(mirror.mirrorRoot, { bagId: mirror.bagId, doc: settledDocName(doc), render });
  const moved = at === null ? null : core.movedSince!(mirror.bagId, at.heads);
  const files = at === null || moved === null ? null : filesMovedSince(mirror.mirrorRoot, at.commit);
  if (moved === null || files === null) return null;
  if (files.length === 0) return moved;
  core.syncedTree.reread();
  const carrierAt = new Map<string, string>();
  for (const { bagId, uri, base } of core.syncedTree.entries()) if (bagId === mirror.bagId) carrierAt.set(resolve(base.path), uri);
  const named = files.map((path) => carrierAt.get(path) ?? carrierAt.get(path.replace(/\.meta$/, "")));
  // A tracked file moved, and no base says whose: every carrier gets a look.
  return named.includes(undefined) ? null : [...new Set([...moved, ...named as string[]])];
}

/**
 * The carriers a bag holds only in part, the floor answering the rest: a release moves the floor's words with no edit in this bag,
 * so no mark covers them and each start looks. The bag's own store names its titles and the floor's store says which roots it holds.
 */
export async function overFloorRoots(core: ProjectorCore, bagId: string): Promise<string[]> {
  const [own, floor] = [core.bagStore?.(bagId), core.bagStore?.(FLOOR_BAG)];
  if (!own || !floor) return [];
  const roots = [...new Set((await own.listVisible()).map(rootAddressOf))];
  const held = await Promise.all(roots.map(async (root) => await floor.get(root) !== null));
  return roots.filter((_, i) => held[i]);
}
