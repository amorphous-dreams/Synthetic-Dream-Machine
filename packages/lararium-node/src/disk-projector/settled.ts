/**
 * WHAT A SITTING SETTLED, AND WHAT THE NEXT ONE MAY SKIP. At a close, each bag whose every change reached its files names the
 * document's heads; the closing commit carries them (`settled-mark.ts`). At a start, a bag whose mark git still holds asks its
 * document what moved since, and those carriers alone get a look.
 */

import type { ProjectorCore } from "./core.js";
import type { BagMirrorConfig } from "../bag-paths.js";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { rootAddressOf } from "@lararium/mesh/family";
import { settledDocName, settledHeadsAt, type SettledMark } from "../settled-mark.js";
import { docOf } from "./bases.js";

/**
 * The bags this projector holds settled now. A carrier that failed, a root still in the queue, or a look a stop let go leaves the
 * whole sitting unnamed. A bag whose document moved past what the view landed names nothing: its files lag those heads.
 */
export function settledMarks(core: ProjectorCore, looksShed: boolean): readonly SettledMark[] {
  const render = core.renderDigest?.() ?? null;
  if (render === null || looksShed || core.failedRoots.size > 0 || (core.gate?.pending().length ?? 0) > 0) return [];
  return core.mirrors.flatMap((mirror) => {
    const doc = docOf(core, mirror.bagId);
    const heads = core.lineageOf?.(mirror.bagId)?.heads ?? null;
    if (doc === undefined || heads === null || heads.length === 0 || core.viewHolds?.(mirror.bagId, "", heads) !== true) return [];
    return [{ bagId: mirror.bagId, root: mirror.mirrorRoot, doc: settledDocName(doc), heads, render }];
  });
}

/** The titles of `mirror`'s bag that moved since its files settled, or null: no commit vouches, so every carrier gets a look. */
export function movedSinceSettled(core: ProjectorCore, mirror: BagMirrorConfig): readonly string[] | null {
  const doc = docOf(core, mirror.bagId);
  const render = doc === undefined || !core.movedSince ? null : core.renderDigest?.() ?? null;
  if (doc === undefined || render === null) return null;
  const heads = settledHeadsAt(mirror.mirrorRoot, { bagId: mirror.bagId, doc: settledDocName(doc), render });
  return heads === null ? null : core.movedSince!(mirror.bagId, heads);
}

/**
 * The carriers a bag holds only in part, the floor answering the rest: a release moves the floor's words with no edit in this bag,
 * so no mark covers them and each start looks.
 */
export function overFloorRoots(core: ProjectorCore, bagId: string): string[] {
  const wiki = core._tw5?.$tw.wiki as unknown as { allTitles?: () => string[]; getTiddler?: (t: string) => { fields: Record<string, unknown> } | undefined } | undefined;
  const originOf = (title: string): unknown => wiki?.getTiddler?.(title)?.fields["$origin-bag"];
  const roots = new Set<string>();
  for (const title of wiki?.allTitles?.() ?? []) {
    if (!title.includes("#")) continue;
    const root = rootAddressOf(title);
    const [own, above] = [originOf(title), originOf(root)];
    if ((own === bagId && above === FLOOR_BAG) || (own === FLOOR_BAG && above === bagId)) roots.add(root);
  }
  return [...roots];
}
