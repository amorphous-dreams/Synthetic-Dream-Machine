/**
 * kilo-pour: IRIS'S EWER, A PURE PASS BEHIND PORTS (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes `wire`;
 * lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture). The kilo table's `wire` pass, built first as the POUR pass: a
 * breathing body's om lays wires from listenable pins (its own stream's lines, its shrine's `#/intent` and `#/kulana`, each sibling
 * stream that stood at om) to one subscribable pin, `pour`, on its stream; the hum unlays them, so a wire lives exactly one breath.
 * Between the body's tool calls its ewer (the hook seated in the body) hands this pass what it heard change on those pins, and the
 * pass answers what the stream is owed, sized by the read door's aperture bands and batched per source:
 *
 *   pulse    the default: one has line per source, naming how many lines moved there (a drop)
 *   beat     a line addressed to THIS stream (its own stream, or a sibling's line naming it), or a moved `#/intent` / `#/kulana`
 *            line: the line itself, clipped to its head (a cup)
 *   measure  a line naming this arm that asks an answer: the line whole (a measure)
 *   arc, theme  never poured; the body reads the whole itself (`lares get aperture=arc`) when it chooses
 *
 * A quiet call answers dry, and the ewer injects nothing. NO RECORD LANDS FOR A POUR: the body pours from its own island, so the
 * change rides the nalu wave the reader already heard; the pass reads, sizes and answers, and writes nowhere. It reads no host and
 * no clock: the ewer keeps its own cursor (what it heard last) and hands the pass each pin's text before and after.
 *
 * The wires ride the stream itself, one field: `wires` holds the listenable titles the breath laid (a TW5 title list), `pour` its
 * subscribable. A stream whose `wires` reads blank or absent pours nothing: no breath laid them, or the hum unlaid them.
 */
import { parseTitleList, stringifyList } from "@lararium/mesh/field-form";
import { streamWordsOf } from "@lararium/mesh/spirit-stack";
import { apertureWords, APERTURE_BANDS, type ApertureRank } from "./modules/aperture.js";

/** Who answers a pour: kilo's pour pass (the msg shape's `msg-from`, where a reader names it). */
export const POUR_PASS = "lar:///ha.ka.ba/lararium/kilo/pour";
/** The subscribable every wire a breath lays names on its stream. */
export const POUR = "pour";
/** The stream field the breath's wires ride: the listenable titles, a TW5 title list. */
export const WIRES_FIELD = "wires";
export const INTENT_PIN = "#/intent";
export const KULANA_PIN = "#/kulana";
/** The ranks a pour may take; arc and theme never pour. */
export const POUR_RANKS: readonly ApertureRank[] = ["pulse", "beat", "measure"];
/** A beat line's head: the line clipped here, its tail left home. */
export const BEAT_CHARS = 160;

export type Fields = Readonly<Record<string, string>>;

/** One wire a breath lays: a listenable pin (`from`) to the stream's `pour` pin (`to`). */
export interface Wire {
  readonly from: string;
  readonly to: string;
  /** What fires at the source: `lines` on a stream, `slot` on a shrine pin. */
  readonly listenable: "lines" | "slot";
  readonly subscribable: typeof POUR;
}

/** THE WIRES OM LAYS for one stream: its own lines, its shrine's `#/intent` and `#/kulana`, each sibling stream standing at om. */
export function wiresOf(stream: string, shrine: string, siblings: readonly string[]): Wire[] {
  const wire = (from: string, listenable: Wire["listenable"]): Wire => ({ from, to: stream, listenable, subscribable: POUR });
  const sibs = [...new Set(siblings)].filter((s) => s !== stream && s.startsWith(`${shrine}/`)).sort();
  return [wire(stream, "lines"), wire(`${shrine}${INTENT_PIN}`, "slot"), wire(`${shrine}${KULANA_PIN}`, "slot"), ...sibs.map((s) => wire(s, "lines"))];
}

/** The `wires` field a breath lays on its stream; the hum lays it blank. */
export const wiresField = (wires: readonly Wire[]): string => stringifyList(wires.map((w) => w.from));

/** The wires a stream's fields carry: none where `wires` reads blank (no breath laid them, or the hum unlaid them). */
export function wiresOn(stream: string, fields: Fields | undefined): Wire[] {
  const listed = parseTitleList(fields?.[WIRES_FIELD] ?? "") ?? [];
  return listed.map((from) => ({ from, to: stream, listenable: from.includes("#/") ? "slot" : "lines", subscribable: POUR }));
}

/**
 * A STREAM'S WORDS AS THE EWER HEARS THEM (ah.lands.as-its-own-entry): its head's brief, then each entry `<stream>/ah/<h8>` in
 * the order it breathed, read off the records a shrine read answered (`{title: fields}`). An entry lands once, so a new breath
 * reads as a tail its stream's words gained, and the pass pours it once. Null where the stream stands absent. Pure.
 */
export function streamTextOf(stream: string, records: Readonly<Record<string, Readonly<Record<string, unknown>>>>): string | null {
  if (records[stream] === undefined) return null;
  const children = Object.entries(records).map(([title, fields]) => ({ title, fields }));
  return streamWordsOf(children).find((w) => w.title === stream)?.text ?? "";
}

/** One pin the ewer heard: its text when it last read and now (`before` absent where the pin stood absent). */
export interface Heard { readonly title: string; readonly before?: string; readonly after: string }

/** One source's share of a pour, batched: its rank, how many lines moved, and the lines it carries at that rank. */
export interface PourDrop {
  readonly from: string;
  readonly rank: ApertureRank;
  readonly moved: number;
  readonly lines: readonly string[];
}

export interface Pour {
  readonly stream: string;
  readonly dry: boolean;
  readonly drops: readonly PourDrop[];
  /** The words the ewer injects: one has line per drop, then the lines it carries; blank where dry. */
  readonly text: string;
}

/** The lines `after` holds past `before`: an appended tail where `after` extends it, else each line `before` lacked. Blanks drop. */
export function movedLines(before: string | undefined, after: string): string[] {
  const keep = (lines: string[]): string[] => lines.map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
  if (before === undefined) return keep(after.split("\n"));
  if (after === before) return [];
  if (after.startsWith(before)) return keep(after.slice(before.length).split("\n"));
  const had = new Map<string, number>();
  for (const l of before.split("\n")) had.set(l.trimEnd(), (had.get(l.trimEnd()) ?? 0) + 1);
  const out: string[] = [];
  for (const l of after.split("\n")) {
    const k = l.trimEnd(), n = had.get(k) ?? 0;
    if (n > 0) had.set(k, n - 1); else out.push(l);
  }
  return keep(out);
}

/** The words that name a stream in a line: its title, its bearing (the name past the shrine), and its `lar://<island>/…` spelling. */
export function namesOf(stream: string): string[] {
  const bearing = stream.split("/").pop() ?? "";
  const tail = stream.replace(/^lar:\/\/\//, "");
  return [stream, tail, ...(bearing.includes(".") ? [bearing] : [])].filter((w) => w !== "");
}

/** Does a line ask an answer: it ends on a question mark, or leads with an ask word. */
export const asks = (line: string): boolean => /\?\s*$/.test(line) || /^\W*(?:ask|asks|answer|q:)\b/i.test(line.trim());

const clip = (line: string): string => (line.length > BEAT_CHARS ? `${line.slice(0, BEAT_CHARS - 1)}…` : line);

/** The rank one moved line takes on one wire. */
function rankOfLine(line: string, wire: Wire, names: readonly string[]): ApertureRank {
  const own = wire.from === wire.to;
  const named = own || names.some((n) => line.includes(n));
  if (named && asks(line)) return "measure";
  if (named || wire.listenable === "slot") return "beat";
  return "pulse";
}

const RANK_ORDER: Readonly<Record<string, number>> = { pulse: 0, beat: 1, measure: 2 };

/** A source's short name for the has line: a stream's bearing, a shrine pin's slot. */
const shortOf = (from: string): string => (from.includes("#/") ? from.slice(from.indexOf("#/")) : from.split("/").pop() ?? from);

/** The has line one drop pours under (Iris's answer shape: what stands, its params; no speaker header). */
export const dropLine = (d: PourDrop): string =>
  `<<~ has name=\`${d.from}\` params=\`pour/${apertureWords({ n: APERTURE_BANDS[d.rank].seat, rank: d.rank })} moved/${d.moved} from/${shortOf(d.from)}\`>>`;

/**
 * THE POUR PASS. Reads each heard pin a wire names (pins no wire names stay silent), sizes each moved line by aperture, and
 * batches per source: one drop per source at the highest rank any of its lines reached; a pulse drop carries no lines, a beat
 * drop its addressed lines' heads, a measure drop its asking lines whole beside the beat heads. Pure: no write, no clock, no host.
 */
export function pourPass(stream: string, wires: readonly Wire[], heard: readonly Heard[]): Pour {
  const byFrom = new Map(wires.filter((w) => w.to === stream && w.subscribable === POUR).map((w) => [w.from, w]));
  const names = namesOf(stream);
  const drops: PourDrop[] = [];
  const seen = new Set<string>();
  for (const h of heard) {
    const wire = byFrom.get(h.title);
    if (wire === undefined || seen.has(h.title)) continue;
    seen.add(h.title);
    const moved = movedLines(h.before, h.after);
    if (moved.length === 0) continue;
    const ranked = moved.map((line) => ({ line, rank: rankOfLine(line, wire, names) }));
    const top = ranked.reduce<ApertureRank>((r, x) => (RANK_ORDER[x.rank]! > RANK_ORDER[r]! ? x.rank : r), "pulse");
    const lines = top === "pulse" ? [] : ranked.filter((x) => x.rank !== "pulse").map((x) => (x.rank === "measure" ? x.line : clip(x.line)));
    drops.push({ from: h.title, rank: top, moved: moved.length, lines });
  }
  const text = drops.map((d) => [dropLine(d), ...d.lines].join("\n")).join("\n\n");
  return { stream, dry: drops.length === 0, drops, text };
}

/** A shrine carrier's slot body (`<<~ ahu slot=\`#/intent\`>> … <<~/ahu>>`, the outermost close), or null where the slot stands absent. */
export function slotBodyOf(text: string, slot: string): string | null {
  const open = `<<~ ahu slot=\`${slot}\`>>`;
  const at = text.indexOf(open);
  if (at < 0) return null;
  let depth = 1, i = at + open.length;
  const re = /<<~ ahu slot=`[^`]*`>>|<<~\/ahu>>/g;
  re.lastIndex = i;
  for (let m = re.exec(text); m !== null; m = re.exec(text)) {
    depth += m[0] === "<<~/ahu>>" ? -1 : 1;
    if (depth === 0) return text.slice(i, m.index).trim();
  }
  return text.slice(i).trim();
}
