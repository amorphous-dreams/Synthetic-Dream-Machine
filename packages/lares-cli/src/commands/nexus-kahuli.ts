/**
 * nexus-kahuli — the OVERTURN door: advance the engine ratchet of this Nexus's genesis composition.
 *
 * One verb, the TIER is the argument (parity with `nexus seal <sub>` + `vessel rite <name>`). One ratchet rides the genesis
 * doc: ENGINE (engineCid = the engine CID) — SLOW. Advancing it re-binds the whole fleet; HELD until the graceful
 * forward-rebind (predecessor pointer + a both-epoch read span, ending by non-renewal) has its rulings.
 *
 * The grammar names no tier: it lives and drifts by use, and the corpus-kahu curate it (epoch-binding-surfaces), so the seed
 * bakes no grammar witness and this door reads none. An operator's OWN plugin collection (pluginsCid) names no kāhuli tier
 * either: it layers on the required base, overturns nobody else's reading, and reads and publishes at
 * `lares nexus publish plugins`. A Nexus MAY consult an offering-antigen (`@lararium/mesh` · offering-antigen): opt-in
 * governance that touches no ratchet.
 *
 * The epoch reads through the SAME composable genesis cap the vessel boots from (`LAR_GENESIS` →
 * `<root>/config/config.json` → repo-relative `<corpus>/genesis`), so it names the island the vessel boots.
 *
 * ── WHAT THIS DOOR OWES ITS PARENT ──────────────────────────────────────────────────────────────
 * Nothing. It holds no reference back into `nexus.ts` — the dependency runs one way, parent to child.
 */
import { readGenesisEngineCid } from "@lararium/node";
import { refuseUsage } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

const KAHULI_USAGE: readonly string[] = [
  "usage: lares nexus kahuli engine",
  "",
  "  the OVERTURN — advance the engine ratchet of this Nexus's genesis composition:",
  "    engine   the SLOW ratchet: the engine CID (engineCid). HELD: advancing re-binds the fleet mesh-wide;",
  "             the graceful forward-rebind span (predecessor + both-epoch reads) awaits its rulings.",
  "",
  "  the grammar names no tier: it drifts by use and holds no epoch.",
  "  an operator's own collection (pluginsCid) reads at `lares nexus publish plugins`, never here.",
];

/**
 * `lares nexus kahuli engine` — the SLOW ratchet, HELD. A deliberate not-yet, never an unknown verb: the
 * tier is real and its advance is withheld on purpose, because moving engineCid re-binds every device edge.
 */
function kahuliEngineHeld(): number {
  const engineCid = readGenesisEngineCid();
  console.error("nexus kahuli engine — HELD.");
  console.error(`  current engine epoch (engine CID): ${engineCid ?? "(no island baked in this root yet)"}`);
  console.error("  advancing the engine re-binds MEMBERSHIP mesh-wide — every device delegation edge signs it.");
  console.error("  the graceful forward-rebind (predecessor pointer + a both-epoch read span, ending by");
  console.error("  non-renewal — NOT a unilateral fleet reset) awaits its coexistence-span rulings. See");
  console.error("  memory: project_nexus_identity_kahuli_onboarding — engine-watch EW-7.");
  return 2;
}

/**
 * `lares nexus rite kahuli` — the composed OVERTURN, the deliberate build's home (so a read never builds).
 * Diff-gated + idempotent-by-intent: it runs whichever tier actually moved and skips an unchanged one. This
 * first version reports each tier's state and the holds; the bake+push payload lands as the zones settle.
 */
export async function runKahuliRite(_args: ParsedArgs): Promise<number> {
  console.log("nexus rite kahuli — the composed overturn (diff-gated, idempotent, skips-unchanged):");
  console.log("  engine:  HELD — the slow ratchet's forward-rebind span awaits its rulings (see `kahuli engine`).");
  return await Promise.resolve(0);
}

export async function cmdKahuli(args: ParsedArgs): Promise<number> {
  const tier = args.positional[1];
  switch (tier) {
    case "engine":  return kahuliEngineHeld();
    default:
      return refuseUsage(args, "nexus kahuli", KAHULI_USAGE, tier ? `unknown tier "${tier}"` : undefined);
  }
}
