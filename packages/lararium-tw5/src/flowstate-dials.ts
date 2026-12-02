/**
 * flowstate-dials — THE OPERATOR'S THREE DIALS (lar:///ha.ka.ba/kahua/memory/work/seat-depth, move 2).
 *
 * `reach` (arms at once), `depth` (agents per arm) and `pace` (the mana target, percent of the plan per hour) each ride a row
 * tiddler under `$:/config/lares/flowstate/dials/` in the daemon-face wiki, its number in the `value` field. A row absent or
 * blank reads `auto`; `settleDials` turns `auto` into the house's default. The seat card reads `depth`; the herm reads all three.
 * A row that holds no valid number throws, naming its dial, so a mistyped row never passes for auto.
 */

export const DIALS_ROOT = "$:/config/lares/flowstate/dials";
export const DIAL_NAMES = ["reach", "depth", "pace"] as const;
export type DialName = (typeof DIAL_NAMES)[number];

/** The most arms at once, and the most agents per arm. */
export const REACH_CEILING = 16;
export const DEPTH_LIMIT = 16;
/** What `auto` settles to where the house names nothing better. */
export const AUTO_REACH = 2;
export const AUTO_DEPTH = 1;

export type Dial = number | "auto";
export type Dials = Readonly<Record<DialName, Dial>>;
export type SettledDials = Readonly<{ reach: number; depth: number; pace: number | null }>;

/** The wiki a dial row reads from: a TW5 wiki behind an adapter, or a record map in a test. */
export interface DialRows { get(title: string): Readonly<Record<string, string>> | undefined }

export const dialTitle = (name: DialName): string => `${DIALS_ROOT}/${name}`;

const COUNT: Readonly<Record<"reach" | "depth", number>> = { reach: REACH_CEILING, depth: DEPTH_LIMIT };

/** One dial's row read: `auto` where it stands absent or blank, else its checked number. */
function dialOf(rows: DialRows, name: DialName): Dial {
  const raw = (rows.get(dialTitle(name))?.["value"] ?? "").trim();
  if (raw === "" || raw === "auto") return "auto";
  const n = Number(raw);
  if (name === "pace") {
    if (!Number.isFinite(n) || n <= 0) throw new Error(`dial ${name} must read a positive number of percent per hour, or auto; got "${raw}"`);
    return n;
  }
  if (!Number.isInteger(n) || n < 1 || n > COUNT[name]) throw new Error(`dial ${name} must read a whole number from 1 to ${COUNT[name]}, or auto; got "${raw}"`);
  return n;
}

/** The three dials as the rows hold them. */
export function dialsOf(rows: DialRows): Dials {
  return { reach: dialOf(rows, "reach"), depth: dialOf(rows, "depth"), pace: dialOf(rows, "pace") };
}

/** `auto` settled: reach and depth to the house defaults, pace to the even-spend rate the ledger names (null where it names none). */
export function settleDials(dials: Dials, facts: { readonly evenPace?: number }): SettledDials {
  return {
    reach: dials.reach === "auto" ? AUTO_REACH : dials.reach,
    depth: dials.depth === "auto" ? AUTO_DEPTH : dials.depth,
    pace: dials.pace === "auto" ? facts.evenPace ?? null : dials.pace,
  };
}
