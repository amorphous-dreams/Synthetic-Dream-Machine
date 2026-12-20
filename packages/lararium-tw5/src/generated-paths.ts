/**
 * generated-paths: THE PATHS THE BUILD WRITES. A leaf, pure over a path: the forge reaper reads a change under one of them as the
 * build's own output, never as work (tools/forge-reap.mjs).
 */

/** The paths the build itself writes (every landing re-bakes them, so every later head conflicts on them): the only conflicts a merge may resolve. */
export const GENERATED: readonly RegExp[] = Object.freeze([
  /^genesis\//,
  /^packages\/lararium-tw5\/plugins\/lares-lararium\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-memetic-wikitext\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.attestation\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.tid$/,
  /^packages\/lararium-tw5\/src\/plugin-tiddler\.generated\.ts$/,
  /^bags\/lararium\/ha\.ka\.ba\/lararium\/mesh\/.*\.mem$/,
  /^\.forge-owner$/, // the forge's own bench mark (tools/forge-launch.mjs markOwned): its pid record, never work
]);
export const isGenerated = (p: string): boolean => GENERATED.some((re) => re.test(p));
