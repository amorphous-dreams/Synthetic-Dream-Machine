/**
 * heavy-roster-is-complete — the serial roster and its criteria both derive from the config.
 *
 * `vitest.config.ts` splits this package into a full-parallel project and a serial one, because a suite
 * standing a live resource starves the box under full parallelism. That split names its members in a
 * literal array (vitest needs one), and a literal array cannot notice a new member: a suite added
 * tomorrow that binds a listener joins the parallel project and re-opens the storm, surfacing later as
 * an intermittent red somewhere else that reads as flake and costs a day to trace back here.
 *
 * So the roster gets a reader. It imports {@link THRASHERS} — the config's OWN class list, not a copy —
 * walks every suite under `tests/` RECURSIVELY, and fails naming any file that matches a class while
 * sitting outside the array.
 *
 * BOTH OF THOSE WORDS CARRY WEIGHT, because an earlier shape lacked them and stayed green while wrong:
 *   · IMPORTS, never re-encodes. Re-stating the criteria here made this reader a second hand-written
 *     list of one fact. The config named three classes, this file encoded two, and four suites standing
 *     a python holder ran parallel under a green check. A reader that carries authority and misses a
 *     class is worse than no reader — a maintainer distrusts a bare array and believes a green test.
 *   · RECURSIVELY. A flat `readdirSync` cannot see `tests/e2e/`, so the reader was structurally blind to
 *     a whole directory it existed to police.
 *
 * A suite matching a class that belongs in the parallel project anyway earns a line in
 * {@link ALLOWED_LIGHT} with its reason — an exemption a reader can weigh, never a silent omission.
 */
import { describe, expect, test } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { THRASHERS, heavy as DECLARED_HEAVY, mainExclude } from "../vitest.config.js";
import { fileURLToPath } from "node:url";

const testsDir = path.dirname(fileURLToPath(import.meta.url));

/** Files that trip a heaviness pattern yet belong in the parallel project. Each needs its reason. */
const ALLOWED_LIGHT: Record<string, string> = {
  // This reader itself only READS the source of other suites; it binds and spawns nothing.
  "tests/heavy-roster-is-complete.test.ts": "reads source text; stands no live resource",
  "tests/worker-entry-census.test.ts": "reads worker source text and scans fixture strings that name listeners; binds and spawns nothing",
  // `.listen(` here names the island handle's own in-memory hearing door (`handle.listen`, `port.listen`) over a fake
  // worker object; no socket binds and no worker thread stands.
  "tests/dyad.test.ts": "calls the island handle's in-memory `listen` door over a fake worker; binds no socket and stands no worker",
  // EXCLUDED_BY_DESIGN already keeps this suite out of BOTH `main` and `heavy` (it lives under
  // `tests/e2e/`, which `mainExclude` drops entirely) — it never runs under THIS package's split at
  // all, so the "live resource → serial project" cure this roster exists to apply has nothing to
  // apply it to here. `vitest.e2e.config.ts` runs it alone (no sibling heavy suites to starve against).
  "tests/e2e/persona-ring-cross-operator-admit.test.ts":
    "binds a real WS listener + a nested daemon-island worker, but runs ONLY under the separate, " +
    "already-serial-by-being-alone `vitest.e2e.config.ts` — see EXCLUDED_BY_DESIGN below.",
  "tests/e2e/fleet-join-dial.test.ts":
    "binds a real HTTP listener for the hearth's sealed sync gate, but runs ONLY under the separate " +
    "`vitest.e2e.config.ts` (CI's `node` e2e shard) — see EXCLUDED_BY_DESIGN below.",
  "tests/e2e/carried-nexus-posture.test.ts":
    "binds a real HTTP listener for a carried Nexus's sealed sync gate, but runs ONLY under the separate " +
    "`vitest.e2e.config.ts` (CI's `node` e2e shard) — see EXCLUDED_BY_DESIGN below.",
  "tests/e2e/session-sign-two-vessels.e2e.test.ts":
    "binds two real HTTP listeners for a herm and a lifted vessel in one process, but runs ONLY under the separate " +
    "`vitest.e2e.config.ts` (CI's `node` e2e shard) — see EXCLUDED_BY_DESIGN below.",
};

/** The roster the config declares — read from the module, so the two cannot disagree. */
function declaredHeavy(): string[] {
  return [...DECLARED_HEAVY];
}

/** Every suite under `tests/`, at any depth, addressed the way the config addresses them. */
function allSuites(dir = testsDir, prefix = "tests"): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...allSuites(full, `${prefix}/${entry}`));
    else if (entry.endsWith(".test.ts")) out.push(`${prefix}/${entry}`);
  }
  return out.sort();
}


/** Why a suite reads heavy, or an empty list when it does not. */
function heavinessOf(suite: string): string[] {
  const src = readFileSync(path.resolve(testsDir, "..", suite), "utf8");
  return THRASHERS.filter((h) => h.rx.test(src)).map((h) => h.why);
}

/**
 * Suites deliberately outside every project's `include`, each with the reason. A suite reachable by NO
 * project runs nowhere and rots in silence — `tests/e2e/two-vessel-mesh.test.ts` sat unrun long enough to
 * fall behind `runInit`'s hearth-true-name requirement, and nothing said so. Listing it here keeps the
 * fact readable; deleting the entry without deleting the file makes this reader fail.
 */
const EXCLUDED_BY_DESIGN: Record<string, string> = {
  "tests/e2e/two-vessel-mesh.test.ts":
    "excluded from `main`, absent from `heavy` — the two-vessel founding ceremony. It fails against " +
    "current `runInit` (hearth true-name absent) and awaits an operator ruling: repair and roster, or retire.",
  "tests/e2e/persona-ring-cross-operator-admit.test.ts":
    "excluded from `main`, absent from `heavy` — a full `openNodeVessel` boot (a real sealed gate, " +
    "nested daemon-island worker, real WS crossing). Runs opt-in via `vitest.e2e.config.ts`, which this " +
    "package's own heavy/main split does not cover; every other suite under `tests/e2e/` reads the same way.",
  "tests/e2e/fleet-join-dial.test.ts":
    "excluded from `main`, absent from `heavy` — two vessel roots through offer, request, answer, land and the " +
    "joinee's boot dial over a live sealed gate. Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, " +
    "`tests/e2e/**/*.test.ts`; tools/e2e-shards.mjs tracks `tests/e2e/*.test.ts`).",
  "tests/e2e/nexus-rekey-full-boot.test.ts":
    "excluded from `main`, absent from `heavy` — a full `openNodeVessel` boot that calls the registered `nexus-rekey` verb through the " +
    "island. Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/carried-nexus-posture.test.ts":
    "excluded from `main`, absent from `heavy` — a full `openNodeVessel` boot carrying a second Nexus, a stranger seated at " +
    "its sealed gate (test-recut-road T19/T27). Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/session-sign-two-vessels.e2e.test.ts":
    "excluded from `main`, absent from `heavy` — a real `openNodeHerm` and a real `openNodeVessel` in one process: the herm's record " +
    "carries no `sessionSign`, the lift's reaches its own book, and a lift refused after its keel seats no door. Runs in CI's `node` e2e " +
    "shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/seat-settle-before-mount.test.ts":
    "excluded from `main`, absent from `heavy` — two full `openNodeVessel` boots: the fold's own `seat-duties` ask goes out before the " +
    "host working layer mounts and settles once it mounts; a vessel owing no raise asks nothing. Runs in CI's `node` e2e shard " +
    "(`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/composer-mounts-working-first.test.ts":
    "excluded from `main`, absent from `heavy` — full `openNodeVessel` boots: the composer mounts the host working layer itself " +
    "before any internal ask, the boot's settle reports by name with no caller mount, and no boot caller mounts it. Runs in CI's " +
    "`node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/place-session-seals.test.ts":
    "excluded from `main`, absent from `heavy` — two full `openNodeVessel` boots over one founded root with no dial: the face's save " +
    "seals under its place session, reaches rest, and the restart reads it back; a third boot locks and its place signer drops. Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, " +
    "`tests/e2e/**/*.test.ts`).",
  "tests/e2e/floor-user-wiki-refuses.test.ts":
    "excluded from `main`, absent from `heavy` — full `openNodeVessel` boots at the floor: a user wiki waits by name while the floor " +
    "stands on its floor wiki, and mounts after the unlock; a floor record's wiki boots. Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/session-sign-reach.test.ts":
    "excluded from `main`, absent from `heavy` — three full `openNodeVessel` boots (two at the floor, one sovereign): the floor's record " +
    "carries no session sign door and answers `signer-unavailable`; the sovereign one signs. Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",  "tests/e2e/workspace-sitting-seam.test.ts":
    "excluded from `main`, absent from `heavy` — full `openNodeVessel` boots with a shared wiki's workspace mirror: thirty puts into a realm " +
    "wiki commit in the sitting that made them, before close. Runs in CI's `node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/lit-face-home-wiki.test.ts":
    "excluded from `main`, absent from `heavy` — full `openNodeVessel` boots over a founded, unlocked root: a lit face reads its home " +
    "preference at light and the vessel stands on the wiki it names, or stays where a refused activation leaves it. Runs in CI's `node` e2e shard " +
    "(`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/one-ask.test.ts":
    "founds a vessel, mints four wikis and asks [all[wikis]] :visit[…] over its socket: each wiki answers in its own engine under " +
    "an address that reads back, and the run prints the cold and warm times.",
  "tests/e2e/noi-lands-the-far-record.test.ts":
    "excluded from `main`, absent from `heavy` — a full `openNodeVessel` boot over a founded, lit root with the `forge` and `default` " +
    "islands: a papalohe wire in `forge` lands its msg in `default` and the answer home lays `crossed` (Path M on a real vessel). Runs in " +
    "CI's `node` e2e shard (`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
  "tests/e2e/forge-runs-its-passes.test.ts":
    "excluded from `main`, absent from `heavy` — two full `openNodeVessel` boots over a founded, lit root with a minted `forge` wiki: " +
    "facts laid through the door land the raise page and a bench proposal in the forge's own engine, and its mount and a door list one plugin set. Runs in CI's `node` e2e shard " +
    "(`vitest.e2e.config.ts`, `tests/e2e/**/*.test.ts`).",
};

describe("the serial heavy roster detects its own staleness", () => {
  test("every suite is reachable by some project, or excluded on the record", () => {
    // Reachability derives from the config's OWN exclude list, never a restatement of it.
    const excludedDirs = mainExclude.filter((p) => p.endsWith("/**")).map((p) => p.slice(0, -3));
    const roster = new Set(declaredHeavy());
    const orphaned = allSuites().filter(
      (s) => !roster.has(s) && excludedDirs.some((d) => s.startsWith(`${d}/`)) && !(s in EXCLUDED_BY_DESIGN),
    );
    expect(
      orphaned,
      `These suites belong to no vitest project, so they never run and nothing reports their absence:\n  ` +
        orphaned.join("\n  "),
    ).toEqual([]);
  });

  test("every suite that stands a live resource sits in the roster", () => {
    const roster = new Set(declaredHeavy());
    const missing = allSuites()
      .filter((s) => !roster.has(s) && !(s in ALLOWED_LIGHT))
      .map((s) => ({ suite: s, why: heavinessOf(s) }))
      .filter((r) => r.why.length > 0);

    expect(
      missing,
      `These suites stand a live resource and run in the PARALLEL project, which is the condition ` +
        `that produced the intermittent reds the heavy roster exists to cure. Add each to \`const heavy\` ` +
        `in vitest.config.ts, or list it in ALLOWED_LIGHT with the reason it stays parallel:\n` +
        missing.map((m) => `  ${m.suite} — ${m.why.join(", ")}`).join("\n") +
        "\npono: add the file to its package vitest project, the serial roster when it stands a live resource",
    ).toEqual([]);
  });

  test("the roster names no suite that has been deleted or renamed", () => {
    const present = new Set(allSuites());
    const orphans = declaredHeavy().filter((s) => !present.has(s));
    expect(
      orphans,
      `The heavy roster names suites that no longer exist. A stale entry costs nothing at runtime and ` +
        `quietly teaches the next reader that the roster is approximate:\n  ${orphans.join("\n  ")}`,
    ).toEqual([]);
  });

  test("every ALLOWED_LIGHT exemption still applies to a suite that exists", () => {
    const present = new Set(allSuites());
    const dead = Object.keys(ALLOWED_LIGHT).filter((s) => !present.has(s));
    expect(dead, `Exemptions outliving their suite:\n  ${dead.join("\n  ")}`).toEqual([]);
  });
});
