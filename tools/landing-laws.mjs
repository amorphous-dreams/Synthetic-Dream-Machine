/**
 * landing-laws — the laws a landing learned, held once for the wave's two merge doors (tools/bench-hand.mjs merges heads onto
 * the wave; tools/door.mjs merges develop into the proved head). Each law stands as one export; a door calls the ones its merge needs.
 */

/** The paths the build itself writes (every landing re-bakes them, so every later head conflicts on them): the only conflicts a merge may resolve. */
export const GENERATED = [
  /^genesis\//,
  /^packages\/lararium-tw5\/affordance-pack\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-lararium\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-memetic-wikitext\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.attestation\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.tid$/,
  /^packages\/lararium-tw5\/src\/plugin-tiddler\.generated\.ts$/,
  /^bags\/lararium\/ha\.ka\.ba\/lararium\/mesh\/.*\.mem$/,
];
export const isGenerated = (p) => GENERATED.some((re) => re.test(p));

/**
 * LAW 1, genesis whole: a conflict under genesis/ takes the target's tree whole (`side`: HEAD where develop stands as the merge's
 * ours, develop's sha where it stands as theirs) and the bake regenerates it. `git(args)` answers `{ status }`. Answers the
 * conflicted paths outside genesis/ (still owed a resolution), or null where the genesis checkout or its add refused.
 */
export function takeGenesisWhole(git, conflicted, side) {
  if (!conflicted.some((p) => p.startsWith("genesis/"))) return conflicted;
  if (git(["checkout", side, "--", "genesis"]).status !== 0) return null;
  if (git(["add", "-A", "genesis"]).status !== 0) return null;
  return conflicted.filter((p) => !p.startsWith("genesis/"));
}

/** LAW 2, no renames: content-addressed blobs (genesis/cas, the plugin packs) never rename, so a merge pairs no two of them; every landing merge carries this config. */
export const MERGE_CONFIG = Object.freeze(["-c", "merge.renames=false"]);

/**
 * LAW 5, resolve by stage: each conflicted build-written blob takes its stage (theirs where stage 3 stands, else ours where stage 2
 * stands, else the path leaves: both sides deleted it). `git(args)` answers `{ status }`. Answers null where every path resolved,
 * else the first refusal's words.
 */
export function resolveByStage(git, files) {
  for (const f of files) {
    const has = (stage) => git(["cat-file", "-e", `:${stage}:${f}`]).status === 0;
    const step = has(3) ? [["checkout", "--theirs", "--", f], ["add", "--", f]] : has(2) ? [["checkout", "--ours", "--", f], ["add", "--", f]] : [["rm", "-q", "--", f]];
    for (const args of step) if (git(args).status !== 0) return `git ${args.join(" ")} refused over ${f}`;
  }
  return null;
}
