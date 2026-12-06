// stage-root — the memory stage's root for the host tools, welded by `tools/stage-root.test.mjs` to
// `packages/lararium-mesh/src/stage-roots.ts` (the one place that names it). Writes and reads of every tool derive from it.
export const STAGE_ROOT = "lar:///ha.ka.ba/memory/";
export const FORGE_BRANCH = `${STAGE_ROOT}forge/`;
export const stageTitleOf = (path) => `${STAGE_ROOT}${path}`;
