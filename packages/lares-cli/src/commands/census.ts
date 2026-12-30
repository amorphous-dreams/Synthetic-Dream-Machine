/**
 * `lares vessel census` — WHAT A STOP WOULD DROP, read before it happens.
 *
 * EVERY SAVE RESTS BEFORE ITS WRITE ANSWERS, so no change waits in the vessel's memory. What a stop may still drop stands on
 * disk: carriers whose latest reconcile threw (`failed`: the file stands as the failure left it), and files a mirror root inside
 * a checkout holds that git never tracked (`untracked`: each an owed commit, named by path, since a re-found that takes its
 * record leaves it the only copy). The host shim asks this census at `down`, while the vessel still stands, and refuses a stop
 * over a non-empty answer, naming the act that lands each item. No word drops them: an item lands, or the vessel stands.
 *
 * A CARRIER THE PROJECTOR'S QUEUE STILL OWES HAS LANDED. Its record rests in the store; only its file write waits, and the
 * next boot's projector writes it from the records. The census names each (`owed`: carrier, bag, island) and never counts
 * it as an item, so a stop proceeds over it.
 *
 * Two lines carry it, both read-only and neither asking custody: the custody door's `census` frame (which
 * faces stand open, locked or dark) and the `census` act of the shore verb on every island that mounts a disk shore (the
 * carriers, by title). Each wait carries its own bound; a line that cannot answer lands in `unanswered`, by name,
 * and never reads as clean.
 *
 * Exit: 0 clean · 3 items stand (each printed, one per line) · 2 the census could not answer whole.
 *
 * Meme: lar:///ha.ka.ba/lares/cli/vessel-door
 */
import type { ParsedArgs } from "../parse-args.js";
import { sendCustodyFrame, type CustodyDoorAnswer } from "../custody-door.js";
import { askShoreCensus, type ShoreCensus } from "../shore-core.js";
import { udsSocketPresent } from "../local-connector.js";
import { vesselDid } from "../env.js";
import { emit } from "../render.js";
import { faceWho } from "@lararium/mesh/face-who";

/** One carrier whose file write the projector's queue still owes: its record rests in the store, so a stop drops nothing. */
export interface OwedCarrier { readonly uri: string; readonly bagId: string | null; readonly island: string; readonly why?: string }

/** One item a stop would drop. */
export type CensusItem =
  | { readonly kind: "carrier"; readonly state: "failed"; readonly uri: string; readonly bagId: string | null; readonly island: string }
  | { readonly kind: "untracked"; readonly path: string; readonly bagId: string | null; readonly island: string };

export interface CensusReading {
  /** The checkout cut or fallback standing at the vessel, including any cut refusal. */
  readonly floor?: string;
  readonly clean: boolean;
  readonly items: readonly CensusItem[];
  readonly unanswered: ReadonlyArray<{ readonly part: string; readonly why: string }>;
  /** THE OWED WRITES: carriers the projector's queue still owes a file, each record at rest in the store (absent where none). */
  readonly owed?: readonly OwedCarrier[];
  /** THE LIT SET: each face whose key stands open, each sealing its own memory under its own key (absent where none reads). */
  readonly facesLit?: readonly number[];
  /** THE WORN FACE beside the lit set (present where the lit set reads): the daemon mount, or null where none wears. */
  readonly worn?: number | null;
  /** THE VESSEL STOOD LOCKED SINCE IT BOOTED: no key ever opened in this life, so no act wrote and a stop drops nothing. */
  readonly lockedSinceBoot?: true;
  /** Each face its custody serves that stands dark here (its light refused), with its cause and clearing line. */
  readonly facesDark?: ReadonlyArray<{ readonly face: number; readonly cause: string; readonly note: string }>;
}

/** The line a census over faces lit and none worn adds: the wear that lets the house settle, in the order a person runs it. */
export const noFaceWornLine = (lit: readonly number[]): string =>
  `no face worn (${lit.map((n) => faceWho(n)).join(", ")} stand open): wear one (\`lares wear N\`), then down`;

/** The two lines the census reads, injectable so a test drives them without a vessel. */
export interface CensusLines {
  readonly custody: () => Promise<CustodyDoorAnswer | null>;
  readonly shore: () => Promise<ShoreCensus>;
  readonly socketPresent: () => boolean;
}

/** The custody frame: it waits for the vessel's own answer, and a holder that never answers leaves the wait to the caller to interrupt. */
function boundedCustodyCensus(): Promise<CustodyDoorAnswer | null> {
  // This process's own vessel: the root rides absent (the ambient answer). A `null` reads "looked for, not found" and refuses.
  return sendCustodyFrame({ op: "census" }, undefined);
}

const LIVE_LINES: CensusLines = {
  custody: boundedCustodyCensus,
  shore: async () => askShoreCensus(await vesselDid()),
  socketPresent: () => udsSocketPresent(),
};

/** The one line a locked hearth's census answers: the cure, in the order a person runs it. */
export const VESSEL_LOCKED_CENSUS = "vessel locked: run `lares wear`, then down";

/** The line a census prints over a vessel that stood locked since it booted: clean, and why nothing stood at risk. */
export const LOCKED_SINCE_BOOT_CENSUS = "census: clean — the vessel stood locked since it booted: no key opened in this life, so no act wrote and no carrier or shore owes a write";

/** Read both lines into one census. */
export async function readCensus(lines: CensusLines = LIVE_LINES): Promise<CensusReading> {
  const items: CensusItem[] = [];
  const unanswered: Array<{ part: string; why: string }> = [];
  if (!lines.socketPresent()) {
    return { clean: false, items, unanswered: [{ part: "the vessel", why: "no vessel answers on this store's socket" }] };
  }
  const custody = await lines.custody();
  const withFloor = typeof custody?.["floor"] === "string" ? { floor: custody["floor"] } : {};
  if (custody === null) {
    unanswered.push({ part: "the custody door", why: "it closed with no answer" });
  } else if (custody["op"] !== "census" || custody["status"] === "error") {
    unanswered.push({ part: "the custody door", why: typeof custody["errorMessage"] === "string" ? custody["errorMessage"] : "it answered no census (a vessel older than this door)" });
  }
  // A FACE STANDING LOCKED under a held key holds memory no census can read: each reads unanswered, by name, with its cure.
  const facesLocked = Array.isArray(custody?.["facesLocked"]) ? (custody!["facesLocked"] as unknown[]).filter((n): n is number => Number.isSafeInteger(n)) : [];
  for (const n of facesLocked) unanswered.push({ part: faceWho(n), why: `${faceWho(n)} stands locked; unlock it (\`lares pulama light ${n}\`), then down` });
  // LOCKED SINCE BOOT WROTE NOTHING. The custody door names whether its key ever stood open in this life (`everOpened`). A door
  // that names none, or a key that opened and shut again, stays unread, and the stop asks.
  if (custody?.["op"] === "census" && custody["status"] !== "error" && custody["standing"] !== "herm"
      && custody["locked"] === true && custody["everOpened"] === false && facesLocked.length === 0) {
    return { ...withFloor, clean: true, items: [], unanswered: [], lockedSinceBoot: true };
  }
  let shore: ShoreCensus;
  try { shore = await lines.shore(); }
  catch (e) { shore = { carriers: [], unanswered: [{ part: "the disk projector", why: e instanceof Error ? e.message : String(e) }] }; }
  // A FAILED RECONCILE STAYS AN ITEM; ANY OTHER STATE reads owed: `pending` (the queue owes a write over a record at rest) and
  // `refused` (a file keeps its older words, and `why` says so).
  const owed: OwedCarrier[] = [];
  for (const c of shore.carriers) {
    if (c.state === "failed") items.push({ kind: "carrier", state: "failed", uri: c.uri, bagId: c.bagId, island: c.island });
    else owed.push({ uri: c.uri, bagId: c.bagId, island: c.island, ...(c.why !== undefined ? { why: c.why } : {}) });
  }
  const withOwed = owed.length > 0 ? { owed } : {};
  for (const u of shore.untracked ?? []) items.push({ kind: "untracked", path: u.path, bagId: u.bagId, island: u.island });
  unanswered.push(...shore.unanswered);
  // A LOCKED HEARTH SAYS SO IN ONE LINE. Its key stands shut, so the islands refuse `vessel-locked` and nothing the census
  // asks can answer; the cure reads "unlock, then down", never "could not answer". A herm never unlocks, so it never hears it.
  const lockedHearth = (custody?.["locked"] === true && custody["standing"] !== "herm")
    || unanswered.some((u) => /\bvessel-locked\b/.test(u.why));
  if (lockedHearth && items.length === 0) {
    return { ...withFloor, clean: false, items, unanswered: [{ part: "the vessel", why: VESSEL_LOCKED_CENSUS }], ...withOwed };
  }
  const facesLit = Array.isArray(custody?.["facesLit"]) ? (custody!["facesLit"] as unknown[]).filter((n): n is number => Number.isSafeInteger(n)) : [];
  const worn = Number.isSafeInteger(custody?.["worn"]) ? (custody!["worn"] as number) : null;
  const facesDark = Array.isArray(custody?.["facesDark"]) ? (custody!["facesDark"] as unknown[]).flatMap((d) => {
    const r = d as { face?: unknown; cause?: unknown; note?: unknown };
    return Number.isSafeInteger(r.face) && typeof r.cause === "string" && typeof r.note === "string" ? [{ face: r.face as number, cause: r.cause, note: r.note }] : [];
  }) : [];
  return { ...withFloor, clean: items.length === 0 && unanswered.length === 0, items, unanswered, ...(facesLit.length > 0 ? { facesLit, worn } : {}), ...(facesDark.length > 0 ? { facesDark } : {}), ...withOwed };
}

/** One owed write as one printed line: its carrier and bag, and why a stop leaves it. */
export const owedLine = (o: OwedCarrier): string =>
  `census: owed  carrier ${o.uri}  bag ${o.bagId ?? "(none named)"}  island ${o.island}: ${o.why !== undefined
    ? `${o.why}; the newer words rest in the store, and the house writes them out once the file lets it`
    : "the projector's queue still owes its file, and its record rests in the store, so a stop drops nothing and the next boot writes it"}`;

/** One item as one printed line: kind, state, name, and where it belongs. Never a body. */
export function censusLine(item: CensusItem): string {
  if (item.kind === "untracked") return `untracked  ${item.path}  bag ${item.bagId ?? "(none named)"}  island ${item.island}  (an owed commit: commit it, or remove it by hand)`;
  return `carrier  ${item.state}  ${item.uri}  bag ${item.bagId ?? "(none named)"}  island ${item.island}`;
}

export async function cmdCensus(args: ParsedArgs, lines: CensusLines = LIVE_LINES): Promise<number> {
  const reading = await readCensus(lines);
  const code = reading.unanswered.length > 0 ? 2 : reading.items.length > 0 ? 3 : 0;
  emit(args, {
    ok: code === 0,
    data: { census: reading },
    ...(code === 2 && reading.unanswered[0]?.why === VESSEL_LOCKED_CENSUS ? { error: { code: "vessel-locked", message: VESSEL_LOCKED_CENSUS } } : {}),
    ...(code === 2 && reading.unanswered[0]?.why !== VESSEL_LOCKED_CENSUS ? { error: { code: "census-unanswered", message: reading.unanswered.map((u) => `${u.part}: ${u.why}`).join("; ") } } : {}),
    ...(code === 3 ? { error: { code: "census-items", message: `${reading.items.length} item(s) rest nowhere yet; a stop now drops them` } } : {}),
    human: () => {
      if (reading.floor) console.log(`census: floor — ${reading.floor}`);
      // A SERVED FACE DARK HERE drops no save, so it never turns the census red; its line names the cause and the clearing act.
      for (const d of reading.facesDark ?? []) console.error(`census: ${d.note}`);
      // AN OWED WRITE (a record at rest whose file the queue still owes) names itself and never turns the census red.
      for (const o of reading.owed ?? []) console.error(owedLine(o));
      if (code === 0 && reading.lockedSinceBoot === true) { console.log(LOCKED_SINCE_BOOT_CENSUS); return; }
      if (code === 0 && (reading.owed ?? []).some((o) => o.why !== undefined)) { console.log("census: every save rests in the store, and the files named above keep older words"); return; }
      if (code === 0) { console.log("census: clean — every save rests, and no carrier's reconcile failed"); return; }
      for (const item of reading.items) console.log(censusLine(item));
      for (const u of reading.unanswered) console.error(u.why === VESSEL_LOCKED_CENSUS ? `census: ${u.why}` : `census: unanswered — ${u.part}: ${u.why}`);
      if (reading.items.length > 0) console.error(`census: ${reading.items.length} item(s) rest nowhere yet; a stop now drops them`);
      if (reading.facesLit !== undefined && reading.worn === null) console.error(`census: ${noFaceWornLine(reading.facesLit)}`);
    },
  });
  return code;
}
