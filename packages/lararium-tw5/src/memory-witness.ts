/**
 * memory-witness — THE STAGE'S STRUCTURAL WITNESS (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/doors, the Witness entry;
 * wave `memory-stage-profile-roots`).
 *
 * It checks what this wave declares: the schema and the profile (FAULT), the root inventory and every pointer a pinned record
 * carries (GAP), each record's tense under the reach (KIND, UNCLASSIFIED). Every entry names its runnable cure; an empty answer reads as structurally whole. It never certifies semantic
 * completeness: a whole structure can still hold a missed lesson. Source anchors of trails, snapshot provenance and archive
 * routes join as their waves land.
 *
 * A LEAF: pure over a read, a profile and an inventory the caller hands it.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { faultLine, type MemoryProfile, type MemorySchema } from "./memory-profile.js";
import { KIND_FIELD, kindCure, kindOf } from "./memory-kinds.js";
import type { PinInventory, PinRead } from "./memory-pins.js";

/** The entries a structural read answers: faults, gaps, kind failures, the unclassified count. */
export function witnessEntries(
  read: PinRead, profile: MemoryProfile, schema: MemorySchema,
  inventory: PinInventory | null, kinds: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const entries = profile.faults.map((fault) => faultLine(fault));
  if (inventory === null) return entries;
  entries.push(...inventory.gaps.map((fault) => faultLine(fault, "GAP")));
  const unclassified: string[] = [];
  for (const title of read.titles()) {
    if (!profile.reach.some((p) => title.startsWith(p))) continue;
    const fields = read.fields(title);
    const kind = kindOf(title, fields, schema, kinds);
    if (kind.source === "declared-invalid") {
      entries.push(`KIND ${title} declares ${KIND_FIELD}="${String(fields?.[KIND_FIELD] ?? "").trim()}", no schema KIND · cure: ${kindCure(title, schema)}`);
    } else if (kind.source === "ambiguous") {
      entries.push(`KIND ${title} claimed by ${[...(kinds.get(title) ?? [])].join(" and ")} · cure: lares get title=${profile.title} (one KINDOF line per stage), or ${kindCure(title, schema)}`);
    } else if (kind.source === "unclassified") {
      unclassified.push(title);
    }
  }
  if (unclassified.length > 0) {
    entries.push(`UNCLASSIFIED ${unclassified.length} under ${profile.reach.join(" ")} (first: ${unclassified.sort()[0]}) · cure: a KINDOF line in ${profile.title} for its stage, or ${kindCure(unclassified[0]!, schema)}; list them: lares get filter='[prefix[${profile.reach[0] ?? ""}]lares.kind[unknown],[${profile.title}]]'`);
  }
  return entries;
}
