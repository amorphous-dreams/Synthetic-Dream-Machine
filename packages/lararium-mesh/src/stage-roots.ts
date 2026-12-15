/**
 * stage-roots: the ONE place that names the memory stage's root (operator ruling 2026-12-05,
 * lar:///ha.ka.ba/memory/rulings/kahua-names-a-layer: `kahua` names a layer, never a title path; and "it's all tiddlywiki,
 * no back compat needed").
 *
 * Every stage write and every stage read derives from `STAGE_ROOT`. Tiddlers that stand under `lar:///ha.ka.ba/kahua/`
 * stay where they stand as plain tiddlers any filter reaches by title or prefix; no code path treats them as the live stage.
 *
 * Class words keep their names under the root (`stream/`, `seat/`, `state/`, `aftermath/`, `lane-head/`, `touch/`). The
 * operator's branches stand beside them: `forge/` (forge work's memories, `memory/forge/<slug>`; a Spirit's work itself rests in
 * its shrine's streams, `<shrine>/<stream>`, which `#/streams` views),
 * `rulings/` and `standing/`. The predicate reads the prefix alone and names no branch.
 *
 * Meme: lar:///ha.ka.ba/memory/rulings/kahua-names-a-layer
 */

/** Where every stage record stands: the memory stage's root. */
export const STAGE_ROOT = "lar:///ha.ka.ba/memory/";
/** The branch forge work's memories land under (a return among them); a Spirit's open acts rest in its shrine. */
export const FORGE_BRANCH = `${STAGE_ROOT}forge/`;

/** True where a title stands in the stage. */
export const isStageTitle = (title: string): boolean => title.startsWith(STAGE_ROOT);

/** A title's path past the stage root (`stream/x`), or null where it stands outside the stage. */
export const stagePathOf = (title: string): string | null => (isStageTitle(title) ? title.slice(STAGE_ROOT.length) : null);

/** The title a stage record stands at: the root and the path. */
export const stageTitleOf = (path: string): string => `${STAGE_ROOT}${path}`;
