/**
 * landing-laws: THE LANDING LAWS' DECISION CORE LIVES IN THE WIKI VM (lar:///ha.ka.ba/kahua/memory/work/wave-laws).
 * A LEAF, pure over the facts a caller hands it: it names which paths the build writes, the merge config, and the git steps
 * a conflict owes. The host shore (tools/landing-laws.mjs) senses the conflicts and runs the steps; it decides nothing.
 */

/** The paths the build itself writes (every landing re-bakes them, so every later head conflicts on them): the only conflicts a merge may resolve. */
export const GENERATED: readonly RegExp[] = Object.freeze([
  /^genesis\//,
  /^packages\/lararium-tw5\/affordance-pack\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-lararium\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-memetic-wikitext\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.attestation\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.tid$/,
  /^packages\/lararium-tw5\/src\/plugin-tiddler\.generated\.ts$/,
  /^bags\/lararium\/ha\.ka\.ba\/lararium\/mesh\/.*\.mem$/,
]);
export const isGenerated = (p: string): boolean => GENERATED.some((re) => re.test(p));

/** LAW 2, no renames: content-addressed blobs (genesis/cas, the plugin packs) never rename, so a merge pairs no two of them; every landing merge carries this config. */
export const MERGE_CONFIG: readonly string[] = Object.freeze(["-c", "merge.renames=false"]);

/**
 * LAW 1, genesis whole: a conflict under genesis/ takes the target's tree whole (`side`: HEAD where develop stands as the merge's
 * ours, develop's sha where it stands as theirs) and the bake regenerates it. Answers the git steps owed and the conflicted
 * paths outside genesis/ (still owed a resolution).
 */
export function genesisPlanOf(conflicted: readonly string[], side: string): { readonly steps: string[][]; readonly rest: string[] } {
  const rest = conflicted.filter((p) => !p.startsWith("genesis/"));
  return { steps: rest.length === conflicted.length ? [] : [["checkout", side, "--", "genesis"], ["add", "-A", "genesis"]], rest };
}

/** LAW 5, resolve by stage: a build-written blob takes theirs where stage 3 stands, else ours where stage 2 stands, else leaves (both sides deleted it). */
export function stageStepsOf(file: string, stages: { readonly has3: boolean; readonly has2: boolean }): string[][] {
  if (stages.has3) return [["checkout", "--theirs", "--", file], ["add", "--", file]];
  if (stages.has2) return [["checkout", "--ours", "--", file], ["add", "--", file]];
  return [["rm", "-q", "--", file]];
}
