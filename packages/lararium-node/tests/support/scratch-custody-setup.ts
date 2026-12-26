/**
 * scratch-custody-setup — the node suites' custody, seated when a record first needs it (a vitest setup file).
 *
 * A vessel's private records rest sealed under its vessel key, and a vessel key mints only inside a held custody. A
 * suite that drives a node function in its own process stands where a `lares` command stands with no vessel
 * running: a when-needed seat (`seatCustodyWhenNeeded`) opens custody at the first sealed record. A suite holds no
 * terminal, so this file names that seat with a scratch route: at the
 * first sealed record under a root, it founds that root's custody under a synthetic passphrase, or opens the custody
 * a fixture already founded there under that same passphrase.
 *
 * ── SCRATCH ROOTS ALONE ─────────────────────────────────────────────────────────────────────────
 * The opener refuses unless all three custody homes (identity, storage, seal) resolve under the operating system's
 * temp directory, so no suite ever founds or opens a custody in a home a person keeps. The passphrases guard
 * nothing: a tree a suite founded here answers the first, and a root a harness tool staged
 * (`tools/seed-test-custody.mjs`) answers the published test route.
 *
 * A suite that proves the FLOOR seats its own holder and locks it (`custody-seat-fixture`), or clears every seat
 * with `seatCustody(null)`; an explicit seat for a home always answers ahead of this one.
 */
import { mkdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { beforeEach } from "vitest";
import { FsCustodyIo } from "../../src/custody-io.js";
import { custodyTreeStands, foundCustody } from "../../src/custody-session.js";
import { makeCustodyHolder, seatFaceAutoFounder, type CustodyHolder } from "../../src/custody-holder.js";
import { seatCustodyWhenNeeded } from "../../src/custody-seat.js";
import { seatWardGatherer } from "../../src/ward-credential.js";
import { seatFaceCard } from "../../src/face-route.js";
import { houseFaceCard } from "./test-face-card.js";
import { vesselCustodyHomes } from "../../src/vault-carriers.js";

// The suites read no person's git config: the vessel's display name reads the global user.name, and a person's own
// config would move what a suite sees. The null device gives every suite, and every child it spawns, the same empty
// global.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";

/** The synthetic route (the seat fixture founds under the same string, so either opens the other's tree). */
export const SCRATCH_PASSPHRASE = "fixture-custody-passphrase";

// A write to a face the floor index does not name founds that face under the scratch route, in every suite: the product
// founds each face by its own act and seats no such policy.
seatFaceAutoFounder(() => [{ t: 1, pins: [{ kind: "passphrase", passphrase: SCRATCH_PASSPHRASE }] }]);

// Every face a suite founds grows from its scratch house's own card.
seatFaceCard(houseFaceCard);

/** The route the faces of a standing custody open by: the scratch route, or the one a harness seated for its own face foundings. */
let faceRoute = SCRATCH_PASSPHRASE;
/** A harness that founds faces under its own route seats that route here, beside its `seatFaceRoute`; the faces open by it. */
export function seatScratchFaceRoute(passphrase: string): void { faceRoute = passphrase; }

/**
 * OPT IN, PER SUITE: seat a "person" who answers a root act that carries no ward route with the routes the suite's faces were
 * founded under (seat-harness#/the-ward), as a CLI seats its terminal reader. No suite has one unless it asks, so a source caller
 * that forgets to hand its ward on reads RED wherever the suite did not ask for a person (`ward-callers-witness` reads src too).
 */
export function seatSuiteWard(): void {
  seatWardGatherer(async () => [...new Set([faceRoute, SCRATCH_PASSPHRASE])].map((passphrase) => ({ kind: "passphrase" as const, passphrase })));
}

/** Thrown when a suite reaches a sealed record outside a scratch root. */
export class ScratchCustodyRefused extends Error {
  override readonly name = "ScratchCustodyRefused";
}

/**
 * Whether `dir` resolves under the temp directory once every link on its path resolves. A home that does not stand
 * yet resolves through its nearest standing parent, so a link above it that points out of temp reads as outside.
 */
function underTemp(dir: string): boolean {
  const real = (p: string): string => {
    let at = resolve(p);
    const rest: string[] = [];
    for (;;) {
      try { return rest.length ? join(realpathSync(at), ...rest) : realpathSync(at); } catch { /* not standing: climb */ }
      const parent = dirname(at);
      if (parent === at) return resolve(p);
      rest.unshift(basename(at));
      at = parent;
    }
  };
  const temp = real(tmpdir());
  const at = real(dir);
  return at !== temp && at.startsWith(temp + sep);
}

export async function openScratch(holder: CustodyHolder): Promise<void> {
  const { identity, storage, seal } = holder.homes;
  if (![identity, storage, seal].every(underTemp)) {
    throw new ScratchCustodyRefused(
      `a suite reached a sealed record whose custody homes stand at ${identity}, ${storage} and ${seal}: the scratch custody founds and opens only under ${tmpdir()}`,
    );
  }
  const io = new FsCustodyIo(holder.homes);
  const slots = [{ t: 1, pins: [{ kind: "passphrase" as const, passphrase: SCRATCH_PASSPHRASE }] }];
  if (!(await custodyTreeStands(io, holder.homes))) {
    mkdirSync(holder.homes.identity, { recursive: true, mode: 0o700 });
    const founded = await foundCustody({ io, homes: holder.homes, slots });
    await holder.adopt(founded.treeKey);
    founded.treeKey.fill(0);
    return;
  }
  // The node tree opens by the scratch route alone, and each face by its own route in one call: the route a harness
  // seated beside its face founding (`seatScratchFaceRoute`), the scratch route otherwise. Nothing offers one route's
  // passphrase to a tree another route founded, so a face founded under an unexpected route stays shut and reads red.
  const u = await holder.unlock([{ kind: "passphrase", passphrase: SCRATCH_PASSPHRASE }]);
  if (u.reading !== "opens" && u.reading !== "already-unlocked") {
    throw new ScratchCustodyRefused(`the custody standing at ${identity} reads ${u.reading} under the scratch route`);
  }
  await holder.unlockFaces([{ kind: "passphrase", passphrase: faceRoute }]);
}

function arm(): void {
  seatCustodyWhenNeeded(() => {
    const homes = vesselCustodyHomes();
    return makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  }, openScratch);
}

arm();
beforeEach(arm);
