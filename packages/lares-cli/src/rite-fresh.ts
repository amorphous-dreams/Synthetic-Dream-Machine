/**
 * rite-fresh — THE RITE READS THE HEAD IT RAISES (vulcan.runs.the-fresh-rite).
 *
 * `lares rite kukulu` fast-forwards the checkout (phase 1), and only the stage after it (phase 3, the shim's `build_host`) cuts the
 * CLI release built from that head. So a rite ran the code of the release cut at the PRIOR raise: a rite cure reached the hand one
 * raise late (live, 2026-12-17: the lei set-down and the digest hold each governed the raise after the one that landed them, and
 * three self-raises stalled begun-stale before the cure that clears them could run).
 *
 * The cure rides the rite itself, so the operator's terminal and the hand walk ONE road: right after the sync, the rite reads
 * whether the code it runs was built from the source the checkout now holds (the build stamp its own tree carries, against the
 * checkout's source digest: the very pair the fresh-build gate reads). Where they differ it builds the host CLI from the checkout
 * (`pnpm run build:host`: build, stamp, and the release cut where the checkout may cut one), then runs THE SAME rite line again
 * from the tree stamped for the head (the release `cli/current` names, else the checkout's own build), in a fresh process, and
 * answers that run's exit. The fresh run carries `LARES_RITE_FRESH=<head>` and never hands over again: one hand-over per head.
 *
 * Node caches modules at import, so no in-process reload could stand the head's rite code; build-then-re-exec is the one sound cure
 * (build-freshness.ts says the same of the daemon verbs). A build that fails stops the rite before anything spends or moves.
 */

/** The env word the fresh run carries: the head it already stands built for (it hands over no more). */
export const FRESH_ENV = "LARES_RITE_FRESH";

/** The refusal a rite stops on where the host CLI built from the head failed, or no tree stands stamped for it. */
export const RELEASE_UNBUILT = "kukulu-release-unbuilt";

/** What the fresh step answers: run on here (`null`), the fresh run's exit (`handed`), or a stop with its line. */
export type FreshAnswer =
  | { readonly act: "handed"; readonly code: number; readonly line: string; readonly root: string }
  | { readonly act: "stop"; readonly line: string };

export interface FreshDeps {
  /** The head the fresh run already stands for (`LARES_RITE_FRESH`); empty where this run is the first. */
  readonly handedFor: string;
  /** The tree this process loaded its code from (`builtRoot`: a release, or the checkout). */
  readonly running: string;
  /** The checkout the rite raises (`repoRoot`). */
  readonly checkout: string;
  /** The checkout's source digest now (`stamp-build.mjs#sourceDigest` over its packages); null where it reads nowhere. Read twice:
   *  before the build (does the running code stand for the head?) and after it (which tree the build stamped). */
  digest(): Promise<string | null>;
  /** The build stamp a tree carries (`<tree>/node_modules/.lares-build/source-digest`); null where none stands. */
  stampOf(tree: string): string | null;
  /** The host build in the checkout (`buildHost`: install to the lockfile, then `pnpm run build:host`), its words on stderr; the exit status. */
  build(): Promise<number>;
  /** The release `cli/current` names now (its real path); null where none stands. */
  release(): string | null;
  /** The same rite line from `tree`'s bin, carrying `LARES_RITE_FRESH=<head>`; the child's exit status. */
  reexec(tree: string, head: string): Promise<number>;
  /** One line to the rite's own stream (stderr). */
  say(line: string): void;
}

const short = (s: string): string => s.slice(0, 12);

/**
 * THE HOST BUILD'S TWO STEPS, in order: the checkout's packages come level with the lockfile, then the host CLI builds. The sync
 * moves the lockfile and never `node_modules`, so a build straight after it runs the tools of the last install: another bundler writes other bytes
 * into the tracked plugin files, the checkout reads dirty, and the next raise refuses there. A level tree passes the first step
 * within seconds, so it runs every time. The first step that fails ends the build.
 */
export const hostBuildSteps = (checkout: string): readonly (readonly string[])[] => [
  ["--dir", checkout, "install", "--frozen-lockfile", "--silent"],
  ["--dir", checkout, "run", "--silent", "build:host"],
];

/** Runs the steps through `pnpm`, one after another; the first failing exit, else 0. */
export async function buildHost(checkout: string, pnpm: (args: readonly string[]) => Promise<number>): Promise<number> {
  for (const step of hostBuildSteps(checkout)) {
    const code = await pnpm(step);
    if (code !== 0) return code;
  }
  return 0;
}

/**
 * THE FRESH STEP, after the sync and before the stage. Answers null where this run already stands for the head (the fresh run
 * itself, or code built from the bytes the checkout holds), or where no digest reads (an unknown never ends a rite that could run).
 */
export async function freshRite(head: string, d: FreshDeps): Promise<FreshAnswer | null> {
  if (d.handedFor !== "" && d.handedFor === head) return null;
  const digest = await d.digest().catch(() => null);
  if (digest === null) return null;
  if (d.stampOf(d.running) === digest) return null;
  d.say(`kūkulu: the code this rite runs (${d.running}) came from other source than ${short(head)} holds, so the host CLI builds from the head (\`pnpm run build:host\`) and the rite runs again from it`);
  const code = await d.build().catch(() => 1);
  if (code !== 0) return { act: "stop", line: `the host CLI built from ${short(head)} failed (exit ${code}; above), so the rite stops before anything spends or moves: the rite never raises ${short(head)} on the code of an older release` };
  // THE DIGEST THE BUILD LEFT. The walk reads source alone (it skips every path the checkout's ignore file names, the build's own
  // outputs among them), so a build leaves it unmoved; the second read holds the stamp to the bytes the build left all the same. A
  // walk that hashed the gitignored outputs once moved across every build: the first rite after a landing found no tree stamped
  // for it (live, 2026-12-18, 0822c013f5 and 4841db167f: `kukulu-release-unbuilt`), and each new head handed over once.
  const built = await d.digest().catch(() => null);
  if (built === null) return { act: "stop", line: `the host CLI built from ${short(head)}, yet the checkout's source digest reads nowhere after the build, so the rite stops before anything spends or moves` };
  // THE TREE STAMPED FOR THE HEAD: the release just cut (the hand's and the operator's `lares`), else the checkout's own build (a
  // checkout that cuts no release: a linked worktree, or no LARES_HOUSE named).
  const release = d.release();
  const root = [release, d.checkout].find((t): t is string => t !== null && d.stampOf(t) === built);
  if (root === undefined) return { act: "stop", line: `the host CLI built from ${short(head)}, yet no tree stands stamped for it (source ${short(built)}; release ${release ?? "none"} stamped ${short(release === null ? "none" : d.stampOf(release) ?? "none")}, checkout ${d.checkout} stamped ${short(d.stampOf(d.checkout) ?? "none")}), so the rite stops before anything spends or moves` };
  const ran = await d.reexec(root, head).catch(() => 1);
  return { act: "handed", code: ran, root, line: `the rite ran from code built before ${short(head)}, so it built the host CLI from the head and ran again from ${root}; that run's answer stands (exit ${ran})` };
}
