/**
 * house-reading — DOES THE HOUSE SLEEP? The one reader every door asks, over what a fault already carries: its class (by name)
 * and its refusal code, never its prose. Three answers stay apart: `asleep` (nothing ran, and the house may take it later),
 * `refused` (the house judged the line), `unknown` (nobody can tell, so nothing burns on it). Imports nothing: the outbox loads it
 * with node alone.
 */
export type HouseReading = "asleep" | "refused" | "unknown";

/** The names a vessel between two compositions, or still waking, gives a line it never ran (`uds-channel` front and seat). */
export const VESSEL_RISING: ReadonlySet<string> = new Set(["recomposing", "vessel-composing", "vessel-waking"]);

const ASLEEP: ReadonlySet<string> = new Set([
  ...VESSEL_RISING, "mount-pours", "vessel-stops", "vessel-closing", "face-closing", "request-abandoned", "anchor-moved", "anchor-unread",
  "session-closed", "engine-terminated", "watch-withdrawn",
]);
/** Nobody judged the line: a house still seating its wikis answers `wiki-unreached`, and so does one that holds no such wiki; a locked house ran nothing. */
const UNTOLD: ReadonlySet<string> = new Set(["wiki-unreached", "vessel-locked"]);
/** The classes that say no vessel answered this process. */
const SILENT: ReadonlySet<string> = new Set(["DaemonUnreachable", "UdsUnreachable", "VesselKeyAbsent", "HouseRootUnnamed"]);

/** Read the house's own answer: its refusal's name, else the code that leads its words. An answer with no listed code is a refusal. */
export function readRefusal(words: string, named?: string | null): HouseReading {
  const code = named ?? /^([a-z]+(?:-[a-z]+)*):/.exec(words)?.[1] ?? "";
  return ASLEEP.has(code) ? "asleep" : UNTOLD.has(code) ? "unknown" : "refused";
}

/** Read a thrown fault. A session's refusal carries the house's code; a fault this reader cannot place reads `unknown`. */
export function readFault(fault: unknown): HouseReading {
  if (!(fault instanceof Error)) return "unknown";
  const { refusal, code } = fault as { refusal?: unknown; code?: unknown };
  if (fault.name === "SessionRefused") return readRefusal("", String(refusal));
  return SILENT.has(fault.name) || code === "ECONNREFUSED" ? "asleep" : "unknown";
}

/**
 * NO SILENT LOSS: a write whose answer says `rested: false` landed in the vessel's memory and nowhere else, and reads as this refusal
 * line; null where its words rest. A title no layer keeps (`restCode: "unrouted"`) owes nothing.
 */
export function owedLine(output: Readonly<Record<string, unknown>>): string | null {
  if (output["rested"] !== false || output["restCode"] === "unrouted") return null;
  const why = typeof output["restWhy"] === "string" ? output["restWhy"] : "the vessel named no reason";
  if (output["restCode"] === "waits") return `waits: ${why}. Keep your words until then.`;
  return `owed: the write stands in the house's memory and rests on no disk: ${why}. A stop before it rests loses it; keep your words and send them again.`;
}
