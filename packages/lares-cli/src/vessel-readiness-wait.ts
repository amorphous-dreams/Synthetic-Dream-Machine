import type { IslandBreathRecord } from "@lararium/mesh/island-breath-verdict";

/** Read `lares vessel breath`'s answer (`{ breath }`); null where it names no breath. */
export function breathOf(output: Record<string, unknown> | null): IslandBreathRecord[] | null {
  const b = output?.["breath"];
  if (!Array.isArray(b)) return null;
  return b.filter((r): r is IslandBreathRecord => typeof r === "object" && r !== null && typeof (r as { wikiUri?: unknown }).wikiUri === "string"
    && ["mounting", "ready", "fault"].includes(String((r as { state?: unknown }).state)));
}
