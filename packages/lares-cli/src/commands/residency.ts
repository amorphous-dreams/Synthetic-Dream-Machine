/**
 * `lares wiki status` surveys vessel residency.
 * The internal `residency` wire verb carries the stowage snapshot.
 *
 * The collector derives what stays warm: a lit face holds the grains it needs for its lit life, and a face's hold list
 * holds the wikis it names over the vessel's one hold budget. `residency` prints the current held / wela / anu snapshot.
 *
 * The collector sweeps on causal edges (a realm roll, a touch, a hold or lit life ending: bag-residency.ts's
 * requestSweep/sweepOnce) and evicts an over-cap grain no hold covers as the edge lands.
 */

import { vesselDid } from "../env.js";
import { summaryOutput } from "../verb-result.js";
import { runVerb, verbFailure } from "../verb-call.js";
import { exitFor } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

/**
 * The stowage measures its own idleness and answers a duration with its clock's kind; this process shares
 * no instant with it, so it reads no timestamp and calls no clock. Rolls print as rolls, the stowage's own touch
 * count as touches, and anything else as unknown.
 */
function idleText(idleFor: unknown, clockKind: unknown): string {
  if (typeof idleFor !== "number" || !Number.isFinite(idleFor)) return "unknown";
  if (clockKind === "realm") return `${idleFor} rolls`;
  if (clockKind === "touches") return `${idleFor} touches`;
  return "unknown";
}

export async function cmdResidency(_args: ParsedArgs): Promise<number> {
  // UDS fast path, WS fallback (the lares↔lararium binding).
  let r;
  try {
    r = await runVerb("residency", {}, await vesselDid());
  } catch (err) {
    // M3′: a LOCAL WAIT ENDING is not an absent daemon — told apart by the error's own TYPE.
    const f = verbFailure(err);
    console.error(`lares: ${f.message}`);
    if (f.hint !== undefined) console.error(`  ${f.hint}`);
    return exitFor(f.code);
  }
  if (r.status === "error") {
    console.error(`residency query failed: ${r.errorMessage ?? "unknown"}`);
    return 4;
  }
  const stats = summaryOutput(r) ?? {};
  const pinned = (stats["pinned"] ?? []) as string[];
  const wela   = (stats["wela"]   ?? []) as Array<{ url: string; idleFor?: unknown }>;
  const clockKind = stats["clockKind"];
  const anuCount = stats["anuCount"] as number;
  const hotCap   = stats["hotCap"]   as number;

  console.log("");
  console.log(`held (${pinned.length}):`);
  for (const u of pinned) console.log(`  ${u}`);
  console.log("");
  console.log(`wela (${wela.length}/${hotCap}):`);
  for (const e of wela) {
    console.log(`  ${e.url}  — idle ${idleText(e.idleFor, clockKind)}`);
  }
  console.log("");
  console.log(`anu count: ${anuCount}`);
  console.log("");
  return 0;
}
