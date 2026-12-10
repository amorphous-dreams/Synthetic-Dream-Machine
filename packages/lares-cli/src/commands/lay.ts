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
 * THE LAG (`readHouseLag`): each checkout workspace folder's titles new or moved against its wiki's working layer, with whether the
 * worn face mounts that working layer. Canon carries no lag: the floor cut reads the checkout itself.
 */

import type { ParsedArgs } from "../parse-args.js";
import { emit, exitFor } from "../render.js";
import { LIVE_MIRROR_DOORS, readBenchLag, type MirrorDoors } from "../seed-mirrors.js";
import { runMirrors } from "../seed-mirror-leg.js";

// THE LAG rests with the verb that answers it (the kūkulu reads none since the floor landed).
/**
 * One workspace's lag: the titles the checkout's `wikis/<slug>` holds new or moved against that wiki's working layer, and whether the
 * worn face mounts the working layer (a writer's seat there); `why` names what keeps it from mounting, `mounts` null where the seat read nowhere.
 */
export interface BenchLag { readonly slug: string; readonly toBag: string; readonly planned: readonly string[]; readonly mounts: boolean | null; readonly why?: string }
/** The house's lag as the vessel reads it: the checkout's `wikis/` dir (null where none stands), each workspace's lag and its total. */
export interface HouseLag { readonly wikis: string | null; readonly benches: readonly BenchLag[]; readonly benchLag: number }

/** Run the mirror leg off the lay's own flags: `apply=true`, `lift-kahua=<N>`, `json=true`. */
export function runMirrorLeg(args: ParsedArgs, doors: MirrorDoors, opts: { kahuaOnly?: boolean } = {}): Promise<number> {
  return runMirrors({ apply: args.flags["apply"] === true, liftKahua: args.options["lift-kahua"], json: args.flags["json"] === true, ...(opts.kahuaOnly ? { kahuaOnly: true } : {}) }, doors);
}

/** THE HOUSE'S LAG, read and never written: each checkout workspace's lag and seat (`readBenchLag`). */
export async function readHouseLag(doors: MirrorDoors = LIVE_MIRROR_DOORS): Promise<HouseLag> {
  const benches = await readBenchLag(doors);
  return { wikis: benches.dir, benches: benches.benches, benchLag: benches.benches.reduce((n, b) => n + b.planned.length, 0) };
}

export async function cmdLay(args: ParsedArgs, mirrorDoors: MirrorDoors = LIVE_MIRROR_DOORS): Promise<number> {
  if (args.flags["lag"]) {
    const lag = await readHouseLag(mirrorDoors);
    emit(args, {
      ok: true,
      data: lag as unknown as Record<string, unknown>,
      human: () => {
        for (const b of lag.benches) console.log(`working layer ${b.slug}: ${b.planned.length} new or moved${b.mounts === true ? "" : ` · does not mount (${b.why ?? "unread"})`}`);
        console.log(lag.wikis === null ? "lay: no checkout workspace stands" : `lay: the working layers lag ${lag.wikis} by ${lag.benchLag} carrier(s)`);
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
