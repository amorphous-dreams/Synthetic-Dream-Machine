/**
 * floor-ledger — THE FLOOR'S LEDGER MOVES, over any wiki that gets, puts and removes records. It runs as kilo's `floor` pass
 * (`modules/kilo`, lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes), waking where the wiki's kilo pointer names
 * `floor` AND the island holds the vessel's judge grant (`$tw.lares.floorJudge`, lent by `floor-judge-cap.ts`): every island
 * mounting herm reads one pointer, so the grant picks the one judge. Kilo hands it the changed titles; it judges asks through `floor-core`, writes holds, folds a finished run into
 * `last/<holder>`, sweeps the holds whose gate the facts name gone, and moves `readmit` on the waiting asks when a hold leaves
 * or moves. It owns no queue and no timer: one pass per change, and the wiki's own ordering keeps two asks from judging at once.
 *
 * The records (all under lar:///ha.ka.ba/herm/floor/):
 *   config         disk-min-c-gb · load-per-core · budget-gb · bench-gb · meter-step-gb · mem-min-gb · mem-pressure-max
 *   ask/<key>      the gate puts: holder command cwd ref budget-bytes c-free load cores mem-available mem-pressure ancestry gone asked
 *                  (and, at the end, done code verdict wrote-bytes c-drop-bytes); this ledger writes back: status reason
 *                  inside-of judged arrival readmit
 *   hold/<key>     this ledger writes on admission: holder command ref budget-bytes free0 gate; the gate moves c-free-now,
 *                  child, and a hand or a peer puts stop=asked
 *   last/<holder>  this ledger overwrites at each finish: verdict code wrote-bytes c-drop-bytes command ref
 */
import { floorConfigOf, judge, type FloorConfig, type Hold } from "./floor-core.js";

export const FLOOR_ROOT = "lar:///ha.ka.ba/herm/floor";
export const FLOOR_CONFIG = `${FLOOR_ROOT}/config`;
export const ASK_PREFIX = `${FLOOR_ROOT}/ask/`;
export const HOLD_PREFIX = `${FLOOR_ROOT}/hold/`;
export const LAST_PREFIX = `${FLOOR_ROOT}/last/`;
/** The counter a hand moves to ask one re-admission pass. */
export const READMIT_STATE = "$:/state/lares/floor/readmit";
/** The pass's name in a kilo pointer's `passes`. */
export const FLOOR_PASS = "floor";

/** A record's fields as the ledger reads them: strings, as a TW5 tiddler carries them. */
export type Fields = Readonly<Record<string, string>>;

/** The wiki the ledger moves: a TW5 wiki behind an adapter, or a Map in a test. */
export interface LedgerWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** A holder's `last/` title: the holder rides percent-encoded, so an address holder (`<pet>:<grant>/<bearing>`) stays one path segment. */
export const lastTitle = (holder: string): string => `${LAST_PREFIX}${encodeURIComponent(holder)}`;

const list = (raw: string | undefined): string[] => (raw ?? "").split(/\s+/).filter(Boolean);
const num = (raw: string | undefined): number | null => {
  if (raw === undefined || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

/** Put only the fields that moved, so a pass that changes nothing fires no change of its own. */
function merge(wiki: LedgerWiki, title: string, fields: Record<string, string>): void {
  const was = wiki.get(title);
  if (was && Object.entries(fields).every(([k, v]) => was[k] === v)) return;
  wiki.put({ ...(was ?? {}), ...fields, title });
}

/** The live holds, keyed by their gate. */
export function holdsOf(wiki: LedgerWiki): Hold[] {
  return wiki.titles(HOLD_PREFIX).flatMap((title) => {
    const f = wiki.get(title);
    if (!f) return [];
    return [{ key: title.slice(HOLD_PREFIX.length), free0: num(f["free0"]) ?? 0, budgetBytes: num(f["budget-bytes"]) ?? 0 }];
  });
}

/** The config record over the defaults. */
export const configOf = (wiki: LedgerWiki): FloorConfig => floorConfigOf(wiki.get(FLOOR_CONFIG) ?? {});

/** Close one run: drop its hold, write its holder's `last/`, drop its ask. */
function close(wiki: LedgerWiki, key: string, last: Record<string, string>): void {
  const hold = wiki.get(`${HOLD_PREFIX}${key}`);
  const ask = wiki.get(`${ASK_PREFIX}${key}`);
  const holder = hold?.["holder"] ?? ask?.["holder"] ?? "unnamed";
  wiki.put({
    title: lastTitle(holder), holder, key,
    command: hold?.["command"] ?? ask?.["command"] ?? "", ref: hold?.["ref"] ?? ask?.["ref"] ?? "", ...last,
  });
  wiki.remove(`${HOLD_PREFIX}${key}`);
  wiki.remove(`${ASK_PREFIX}${key}`);
}

/** Sweep the holds (and asks) whose gate the facts name gone; each holder's `last/` reads GONE. */
export function sweepGone(wiki: LedgerWiki, gone: readonly string[]): string[] {
  const swept: string[] = [];
  for (const key of gone) {
    if (!wiki.get(`${HOLD_PREFIX}${key}`) && !wiki.get(`${ASK_PREFIX}${key}`)) continue;
    close(wiki, key, { verdict: "GONE", code: "" });
    swept.push(key);
  }
  return swept;
}

/** The next arrival number: one past the highest an ask carries. */
function nextArrival(wiki: LedgerWiki): number {
  return wiki.titles(ASK_PREFIX).reduce((n, t) => Math.max(n, num(wiki.get(t)?.["arrival"]) ?? 0), 0) + 1;
}

/** Judge one ask whose facts moved (`asked` past `judged`); a finished ask (`done`) closes instead. Answers the status written. */
export function passAsk(wiki: LedgerWiki, title: string): string | null {
  const f = wiki.get(title);
  if (!f || !title.startsWith(ASK_PREFIX)) return null;
  const key = title.slice(ASK_PREFIX.length);
  if (f["done"] !== undefined && f["done"] !== "") {
    close(wiki, key, { verdict: f["verdict"] ?? "", code: f["code"] ?? "", "wrote-bytes": f["wrote-bytes"] ?? "", "c-drop-bytes": f["c-drop-bytes"] ?? "" });
    return "done";
  }
  const asked = f["asked"] ?? "1";
  if (f["judged"] === asked && f["status"]) return null;
  sweepGone(wiki, list(f["gone"]));
  const arrival = f["arrival"] ?? String(nextArrival(wiki));
  const budgetBytes = num(f["budget-bytes"]) ?? 0;
  let verdict;
  try {
    // the load band engages while any ask waits on the load (this one included), so a fresh ask never jumps a banded waiter
    const saturated = wiki.titles(ASK_PREFIX).some((t) => { const a = wiki.get(t); return a?.["status"] === "waiting" && a["waits-on"] === "load"; });
    verdict = judge({ key, ancestry: list(f["ancestry"]), cFree: num(f["c-free"]), load: num(f["load"]) ?? 0, cores: num(f["cores"]) ?? 1, budgetBytes, saturated, memAvailable: num(f["mem-available"]), memPressure: num(f["mem-pressure"]) }, holdsOf(wiki), configOf(wiki));
  } catch (err) {
    merge(wiki, title, { status: "refused", reason: err instanceof Error ? err.message : String(err), judged: asked, arrival });
    return "refused";
  }
  if (verdict.status === "inside") {
    merge(wiki, title, { status: "inside", "inside-of": verdict.insideOf, reason: "", judged: asked, arrival });
  } else if (verdict.status === "admitted") {
    wiki.put({
      title: `${HOLD_PREFIX}${key}`, holder: f["holder"] ?? "unnamed", command: f["command"] ?? "", ref: f["ref"] ?? "",
      "budget-bytes": String(budgetBytes), free0: f["c-free"] ?? "", gate: key,
    });
    merge(wiki, title, { status: "admitted", reason: "", "waits-on": "", judged: asked, arrival });
  } else {
    merge(wiki, title, { status: "waiting", reason: verdict.reason, "waits-on": verdict.on, judged: asked, arrival });
  }
  return verdict.status;
}

/** Wake every waiting ask, oldest arrival first, by moving its `readmit` counter; its gate re-reads its facts and re-asks. */
export function readmit(wiki: LedgerWiki): string[] {
  const waiting = wiki.titles(ASK_PREFIX)
    .map((title) => ({ title, f: wiki.get(title) }))
    .filter((a) => a.f?.["status"] === "waiting")
    .sort((a, b) => (num(a.f?.["arrival"]) ?? 0) - (num(b.f?.["arrival"]) ?? 0));
  for (const { title, f } of waiting) merge(wiki, title, { readmit: String((num(f?.["readmit"]) ?? 0) + 1) });
  return waiting.map((a) => a.title);
}

/** One pass over a change set: each changed ask judged or closed; a hold leaving or its meter moving wakes the waiters once. */
export function floorPass(wiki: LedgerWiki, changed: readonly string[]): void {
  let holdsMoved = false;
  for (const title of changed) {
    if (title.startsWith(ASK_PREFIX)) {
      if (passAsk(wiki, title) === "done") holdsMoved = true;
    } else if (title.startsWith(HOLD_PREFIX)) {
      // A hold entering frees nothing; a hold leaving, or its meter or stop moving, may.
      const hold = wiki.get(title);
      if (!hold || hold["c-free-now"] !== undefined || hold["stop"] !== undefined) holdsMoved = true;
    }
  }
  if (holdsMoved) readmit(wiki);
}

/** The titles of a change set the floor hears: a ledger record or the readmit counter. */
export const floorHears = (changed: readonly string[]): boolean => changed.some((t) => t.startsWith(`${FLOOR_ROOT}/`) || t === READMIT_STATE);

/** Kilo's `floor` pass over one change set: the ledger's changed records judged, and one re-admission where a hand moved the counter. */
export function floorHear(wiki: LedgerWiki, changed: readonly string[]): void {
  floorPass(wiki, changed.filter((t) => t.startsWith(`${FLOOR_ROOT}/`)));
  if (changed.includes(READMIT_STATE)) readmit(wiki);
}
