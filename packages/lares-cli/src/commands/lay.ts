/**
 * `lares vessel lay` — lay every disk mirror back into the layer it mirrors.
 *
 * THE WORD: `lay` runs the MIRRORS leg (`seed-mirrors.ts`): every mirror under the house's `faces/` and `realms/` lays back into
 * its one layer (face working and canon from each face root `faces/<pet name>/`, which a re-founding keeps where it stands; realm
 * bags; other wikis' working), and it previews the kahua items it would lift and lifts them on the operator's confirmed count
 * alone. Import carries a bundle onto this hearth's faces by pet-name.
 *
 * NO LAY CARRIES CANON (floor-design §1): the vessel cuts the checkout's canon into the house floor at each boot and on each hint,
 * every wiki reads it beneath its live layers by content address, and the live canon documents hold only later edits.
 *
 * IDEMPOTENT (causal-island law): each run converges from whatever state it finds — a virgin Synced tree reads
 * everything NEW; a converged tree no-ops per mirror.
 *
 *   lares vessel lay [apply=true] [yes=true] [lift-kahua=<N>]   — preview per mirror by default (the ingest posture);
 *                                          a bare yes=true lifts nothing in kahua: a typed count on a TTY, or lift-kahua=N
 *   lares vessel lay lag=true                                  — the house's lag; writes nothing
 *
 * THE LAG (`readHouseLag`): each disk-sourced holding's titles its canon lacks (NEW) or holds in other bytes (CHANGED), scanned
 * against the Synced tree the INGEST gate keeps; each checkout workspace folder's titles new or moved against its wiki's working
 * layer, with whether the worn face mounts that working layer; and whether the canon source stands in a checkout (an SDM repo:
 * `pnpm-workspace.yaml` beside its `bags/`).
 */

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { type FloorDriftReading } from "@lararium/mesh/floor-drift";
import type { ParsedArgs } from "../parse-args.js";
import { emit, exitFor } from "../render.js";
import { larBagsDir, larProjectionsDirOrNone, larRoot, larWikisDir } from "../env.js";
import { fileToUriForSource, openSyncedTree, scanSource } from "../ingest-core.js";
import { LIVE_MIRROR_DOORS, readBenchLag, type MirrorDoors } from "../seed-mirrors.js";
import { runMirrors } from "../seed-mirror-leg.js";

import { canonIsDisk, discoverHoldings } from "../holdings.js";
import { storeVerb } from "../store-door.js";
import { udsAlive } from "../local-connector.js";
import { floorDriftNames, floorDriftTally } from "./floor.js";

// THE LAG rests with the verb that answers it (the kūkulu reads none since the floor landed).
/** One holding's lag: the titles its canon source holds that its canon bag lacks (`new`) or holds in other bytes (`changed`). */
export interface LagHolding { readonly holding: string; readonly toBag: string; readonly new: readonly string[]; readonly changed: readonly string[] }
/**
 * One workspace's lag: the titles the checkout's `wikis/<slug>` holds new or moved against that wiki's working layer, and whether the
 * worn face mounts the working layer (a writer's seat there); `why` names what keeps it from mounting, `mounts` null where the seat read nowhere.
 */
export interface BenchLag { readonly slug: string; readonly toBag: string; readonly planned: readonly string[]; readonly mounts: boolean | null; readonly why?: string }
/**
 * The house's lag as the vessel reads it: the canon source dir and whether it stands in a checkout (an SDM repo, read by the
 * `pnpm-workspace.yaml` beside its `bags/`), each disk-sourced holding's canon lag and its total, the `wikis/` dir beside the source
 * (null where none stands), and each workspace's lag and its total.
 */
export interface HouseLag {
  readonly source: string; readonly checkout: boolean; readonly holdings: readonly LagHolding[]; readonly lag: number;
  readonly wikis: string | null; readonly benches: readonly BenchLag[]; readonly benchLag: number;
}

/** Run the mirror leg off the lay's own flags: `apply=true`, `lift-kahua=<N>`, `json=true`. */
export function runMirrorLeg(args: ParsedArgs, doors: MirrorDoors, opts: { kahuaOnly?: boolean } = {}): Promise<number> {
  return runMirrors({ apply: args.flags["apply"] === true, liftKahua: args.options["lift-kahua"], json: args.flags["json"] === true, ...(opts.kahuaOnly ? { kahuaOnly: true } : {}) }, doors);
}

/** Whether a canon source dir stands in a checkout of this repo: the `pnpm-workspace.yaml` the repo root carries beside `bags/`. */
export const canonSourceIsCheckout = (bagsDir: string): boolean => existsSync(join(dirname(bagsDir), "pnpm-workspace.yaml"));

/**
 * THE HOUSE'S LAG, read and never written: every disk-sourced holding scanned against the Synced tree (the INGEST gate's own two
 * cheap legs, no daemon). A title the tree never synced reads NEW; one whose bytes moved (or that moved home) reads CHANGED. A
 * holding whose canon stands off disk takes no lay, so it counts no lag. Beside it, each checkout workspace's lag and seat
 * (`readBenchLag`).
 */
export async function readHouseLag(doors: MirrorDoors = LIVE_MIRROR_DOORS, bagsDir: string = larBagsDir()): Promise<HouseLag> {
  const root = larRoot();
  const tree = openSyncedTree();
  const projections = larProjectionsDirOrNone();
  const dirs = { bags: bagsDir, wikis: larWikisDir(), ...(projections !== undefined ? { projections } : {}) };
  const holdings: LagHolding[] = [];
  for (const h of discoverHoldings(bagsDir)) {
    if (!canonIsDisk(h)) continue;
    const scan = scanSource(root, h.source, h.toBag, tree, fileToUriForSource(root, h.source, dirs, tree));
    const rows = scan?.rows ?? [];
    holdings.push({
      holding: h.holding, toBag: h.toBag,
      new: rows.filter((r) => r.status === "new").map((r) => r.uri),
      changed: rows.filter((r) => r.status === "changed" || r.status === "renamed").map((r) => r.uri),
    });
  }
  const benches = await readBenchLag(doors);
  return {
    source: bagsDir, checkout: canonSourceIsCheckout(bagsDir), holdings, lag: holdings.reduce((n, h) => n + h.new.length + h.changed.length, 0),
    wikis: benches.dir, benches: benches.benches, benchLag: benches.benches.reduce((n, b) => n + b.planned.length, 0),
  };
}

/**
 * THE FLOOR'S DRIFT, as the standing vessel reads it (`floor-status`'s `floorDrift`): each live public-canon carrier the floor it
 * serves misses or serves with older bytes. Asked of a standing vessel alone, since the lag reads off disk and opens no store. Where
 * it does not read, it answers null with the reason by name: no vessel stands, the vessel answers no drift field (its build carries no
 * drift reading), or the vessel's own reason. Never a zero it did not count.
 */
export async function liveFloorDrift(): Promise<FloorDriftReading> {
  if (!(await udsAlive())) return { drift: null, why: "no standing vessel answers the floor read" };
  const { output } = await storeVerb("floor-status", {});
  if (typeof output["refused"] === "string") return { drift: null, why: `the floor read refused: ${output["refused"]}` };
  const drift = output["floorDrift"];
  if (drift !== null && typeof drift === "object") return { drift: drift as NonNullable<FloorDriftReading["drift"]> };
  if (!("floorDrift" in output)) return { drift: null, why: "the standing vessel answers no drift reading (its build carries none; a refresh brings it)" };
  return { drift: null, why: typeof output["floorDriftWhy"] === "string" ? output["floorDriftWhy"] : "the standing vessel reads the drift null and names no reason" };
}

export async function cmdLay(args: ParsedArgs, mirrorDoors: MirrorDoors = LIVE_MIRROR_DOORS, floorDrift: () => Promise<FloorDriftReading> = liveFloorDrift): Promise<number> {
  const bagsDir = larBagsDir();
  if (args.flags["lag"]) {
    const lag = await readHouseLag(mirrorDoors, bagsDir);
    // THE FLOOR'S DRIFT RIDES BESIDE THE LAG, never inside it: lag counts disk against live canon, the drift live canon against
    // the floor every recipe outside the cabal's `lares` stack reads.
    const reading = await floorDrift().catch((e: unknown): FloorDriftReading => ({ drift: null, why: `the floor read faulted: ${(e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, " ").trim()}` }));
    const drift = reading.drift;
    emit(args, {
      ok: true,
      data: { ...lag, floorDrift: drift, ...(reading.why !== undefined ? { floorDriftWhy: reading.why } : {}) } as unknown as Record<string, unknown>,
      human: () => {
        for (const h of lag.holdings) console.log(`canon ${h.holding}: ${h.new.length} new, ${h.changed.length} changed`);
        for (const b of lag.benches) console.log(`working layer ${b.slug}: ${b.planned.length} new or moved${b.mounts === true ? "" : ` · does not mount (${b.why ?? "unread"})`}`);
        console.log(`lay: canon lags ${lag.source} by ${lag.lag} carrier(s)${lag.wikis === null ? "" : ` · the workspacees lag ${lag.wikis} by ${lag.benchLag}`}${lag.checkout ? "" : " · the source stands in no checkout"}`);
        if (drift === null) console.log(`floor: drift unread (${reading.why ?? "no reason named"})`);
        else {
          console.log(`floor: the floor this vessel serves trails live canon by ${drift.count} carrier(s) · ${floorDriftTally(drift)}`);
          for (const line of floorDriftNames(drift, "  ")) console.log(line);
        }
      },
    });
    return 0;
  }
  // AN APPLY THAT NO HAND CONFIRMS REFUSES OUT LOUD: without `yes=true` the lay asks at a terminal, and with none (a pipe, a seat, a
  // harness) no one can answer, so it names the cure instead of standing silent.
  if (args.flags["apply"] === true && args.flags["yes"] !== true && !(process.stdin.isTTY && process.stdout.isTTY)) {
    const cure = "lares vessel lay apply=true yes=true";
    emit(args, {
      ok: false,
      error: { code: "usage", message: "confirmation required", hint: `no terminal answers the lay's confirmation; pass yes=true (the operator's relayed approval): ${cure}` },
      human: () => { /* the line below speaks for the prose route and rides stderr beside a JSON envelope too */ },
    });
    console.error(`lares vessel lay: apply=true needs a confirmation and no terminal stands to give it; run \`${cure}\` to confirm (add lift-kahua=<N> to lift kahua items).`);
    return exitFor("usage");
  }
  return runMirrorLeg(args, mirrorDoors);
}
