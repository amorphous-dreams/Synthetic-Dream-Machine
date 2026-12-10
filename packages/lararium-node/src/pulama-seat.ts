/**
 * pulama-seat — how a Node vessel finds a pūlama and stands by it.
 *
 * ── TWO NAMES IN THE ENVIRONMENT ────────────────────────────────────────────────────────────────
 *   `LAR_PULAMA_SOCKET`  the unix socket a pūlama answers at. Set, the vessel seats a `PulamaHolder` over it and keeps no
 *                        key of its own. Unset or blank, the vessel builds the in-process holder, as every suite, the
 *                        offline CLI and a herm do.
 *   `LAR_KUKULU_OFFER`   a file holding what this kūkulu wears: `{ "lei": …, "vouch": … }`, the kūkulu lei the operator's
 *                        hand strung and the vouch the standing vessel signed. The host writes it before it raises the
 *                        image. Unset, or a file that does not read, offers nothing, and the pūlama refuses `kukulu-unvouched`.
 *
 * ── THE VESSEL DIALS ONCE AT BOOT, AND AGAIN ONLY WHEN ASKED ────────────────────────────────────
 * A vessel that names no offer still dials: the pūlama serves it where the image the host reports stands admitted (a kūkulu
 * that landed par, or the hand's `pulama admit`), and refuses `pulama-image-unadmitted` otherwise.
 *
 * THE DIAL COMES BEFORE ANY COMPOSITION (`standFirstByPulama`). The floor's claim on the store and the custody door stand
 * first; then the vessel dials the pūlama, and what the dial answers decides what composes FIRST. A session names the faces the
 * pūlama lights this vessel, and the vessel composes ONCE, with the sovereign rows over them: the composition names its own
 * daemon mount among the faces served (`daemonMountOrdinal`) and lights the rest beside it, and no session sets a vessel-wide
 * face. No floor composition stands first only to tear down: the Repo, the catalog, the Nexus island and the genesis open one
 * time. A dial that serves no session names its refusal once and the vessel composes at the floor; a composition the vessel
 * refuses over its session leaves the floor standing, as every refused sovereign composition does. An unlit pūlama answers
 * the hello at once with `pending` and holds it open: the floor composes on that frame, and the dial, once the hand lights the
 * pūlama, composes over it as a custody unlock does. No clock paces it: which composition the vessel ends on follows the
 * session's own frames. Nothing stored lifts a boot: with no session served, the floor stands.
 * A dropped session redials: the floor composes first, then a bounded redial (`REDIAL_DELAYS_MS`, a few minutes of backoff, one
 * dial per delay) runs this same dial until a session stands; where the pūlama serves none by the last delay, the vessel keeps the
 * floor and `lares vault
 * unlock` asks the custody door, which runs this same dial. A vessel that dials with no offer stands served again where the host
 * reports an admitted image (no lei spent), so the redial asks no human. The unlock gathers no credential and sends none: the door
 * names a pūlama in its `custody` reading, so the command asks nobody anything and answers what the pūlama waits on.
 *
 * ── THE FACE LAST WORN COMES BACK WITH THE SESSION ──────────────────────────────────────────────
 * The pūlama remembers, in memory alone, the face this vessel's wear door last wore, and the session's standing carries it.
 * A dial over a vessel that names no mount of its own (a fresh process: Docker restarted it, or it rose new) wears that face
 * again where the lit set holds it standing lit; otherwise the line names why and the composition names its own daemon mount
 * as a pūlama that heard no wear leaves it. A remembered face never refuses the boot.
 *
 * ONE COMPOSITION PER RAISE. A kūkulu that restands or relights the pūlama clears that memory, while the house still keeps
 * the face last worn: the host shim writes `config/last-worn-face` in the house's config home, which the vessel sees
 * through its config bind, and the dial reads that same file. Where the pūlama remembers none, the dial wears the house's face from the FIRST
 * composition, under the same lit set checks, so the shim's census reads it worn and sends no wear that would tear the
 * composition down and stand it again. The pūlama's own memory outranks the house's: it heard a later wear. The order rides
 * the events (the session's lit set, then the one composition); no clock decides it.
 *
 * When the session drops (the pūlama locked, its process ended, the socket went), the vessel composes at the floor.
 *
 * The stand-by keeps why its last dial stood no session (`waits()`): a composition the vessel refused over a session reads
 * `composition-refused` there, and the custody door names that reading before the pūlama's last hello reading.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mountedFaceOrdinal, setMountedFace } from "./node-vessel-identity.js";
import { makePulamaHolder, type PulamaHolder } from "./pulama-holder.js";
import { dialPulama } from "./pulama-socket.js";
import type { CustodyHomes } from "./vault-carriers.js";

export const PULAMA_SOCKET_ENV = "LAR_PULAMA_SOCKET";
export const KUKULU_OFFER_ENV = "LAR_KUKULU_OFFER";
/** The file in the house's config home where the host shim keeps the face last worn (one ordinal). */
export const HOUSE_WORN_FACE_FILE = "last-worn-face";

/** The face the house last wore, read from `<configHome>/last-worn-face`; an unreadable file, or one holding no ordinal, names none. */
export function readHouseWornFace(configHome: () => string): number | undefined {
  try {
    const raw = readFileSync(join(configHome(), HOUSE_WORN_FACE_FILE), "utf8").trim();
    return /^[0-9]+$/.test(raw) ? Number(raw) : undefined;
  } catch { return undefined; }
}

/** What the kūkulu wears, read from the offer file; an unset name or an unreadable file offers nothing. */
export function readKukuluOffer(path: string | undefined): unknown {
  if (!path || path.trim() === "") return {};
  try {
    const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
    return typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}

/** Whether this vessel's environment names a pūlama: its custody rests there, and a face's own route proves at that hand door. */
export const namesPulama = (env: Readonly<Record<string, string | undefined>> = process.env): boolean => Boolean(env[PULAMA_SOCKET_ENV]?.trim());

/** The holder a vessel seats when its environment names a pūlama, or null where it names none. `life` names the vessel life
 *  each hello dials for: the life id this vessel's store claim minted. */
export function vesselPulamaHolder(homes: CustodyHomes, env: Readonly<Record<string, string | undefined>> = process.env, life?: { readonly id: string }): PulamaHolder | null {
  // ONE READING: the custody door seats this holder exactly where `namesPulama` reads true, so the census and the session door agree.
  const socket = namesPulama(env) ? env[PULAMA_SOCKET_ENV]!.trim() : null;
  if (socket === null) return null;
  return makePulamaHolder({ homes, dial: () => dialPulama(socket), offer: () => readKukuluOffer(env[KUKULU_OFFER_ENV]), ...(life ? { life: () => life } : {}) });
}

/** The backoff of a dropped session's redial: one dial after each delay, then the vessel keeps the floor (about four minutes in all). */
export const REDIAL_DELAYS_MS: readonly number[] = [2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000, 60_000];

/** What a dial left standing: a session, or the reading the pūlama waits on. */
export interface PulamaStandingBy {
  readonly session: boolean; readonly waits: string | null;
  /** The composition's own fault, where the vessel refused to compose over the session it was served (`composition-refused`). */
  readonly refused?: string;
}

/** The redial's timer seat where none rides: it calls `fn` once after `ms` unless the returned stop runs first. */
const timerAfter = (fn: () => void, ms: number): (() => void) => {
  const handle = setTimeout(fn, ms);
  return () => clearTimeout(handle);
};

/**
 * Seat the listener that composes at the floor when the session drops, and answer the one `dial` both the boot and the
 * custody door's `unlock` run: ask the pūlama, compose on what it serves, rest the host half.
 */
export function pulamaStandBy(a: {
  readonly holder: PulamaHolder;
  /** Compose again: with the sovereign rows, or at the floor. */
  readonly recompose: (sovereign: boolean) => Promise<{ readonly standing: string; readonly refused?: string }>;
  readonly onLog: (line: string) => void;
  /** Remove the offer this vessel just spent; answers whether a file went. Absent, the offer stays where it rests. */
  readonly consumeOffer?: () => boolean;
  /** The face the house last wore (`readHouseWornFace` over the config home), read at each dial; absent, the house names none. */
  readonly houseWorn?: () => number | undefined;
  /** The redial's backoff, one delay per attempt; `REDIAL_DELAYS_MS` where none rides. An empty list redials never. */
  readonly redialDelaysMs?: readonly number[];
  /** The redial's timer seat (tests fire it by hand): it calls `fn` once after `ms` unless the returned stop runs first. */
  readonly after?: (fn: () => void, ms: number) => () => void;
}): { dial(held?: (reading: string) => void): Promise<PulamaStandingBy>; waits(): string | null; goodbye(): Promise<boolean> } {
  let leaving = false;
  /** Why the last dial stood no session (`composition-refused` among the pūlama's own readings); null while a session stands. */
  let lastWaits: string | null = null;
  const delays = a.redialDelaysMs ?? REDIAL_DELAYS_MS;
  const schedule = a.after ?? timerAfter;
  let stopRedial: (() => void) | null = null;
  /** One bounded redial: each attempt waits its delay, then dials through the one-dial guard; a session that stands, a leaving, or a
   *  fresh drop (which seats its own redial) ends it. */
  const redial = (attempt: number): void => {
    if (attempt >= delays.length) { a.onLog(`the pūlama served no session in ${delays.length} redials; this vessel keeps the floor until a dial asks again`); return; }
    stopRedial = schedule(() => {
      stopRedial = null;
      if (leaving || a.holder.isUnlocked()) return;
      dial().then((by) => {
        if (by.session) { a.onLog("the redial stood a session"); return; }
        if (!leaving) redial(attempt + 1);
      }, () => { if (!leaving) redial(attempt + 1); });
    }, delays[attempt]!);
  };
  a.holder.onClosed(() => {
    if (leaving) return;
    a.onLog("the pūlama session dropped; composing at the floor");
    a.recompose(false).catch((err: unknown) => a.onLog(`the floor did not compose after the session dropped: ${err instanceof Error ? err.message : String(err)}`));
    stopRedial?.();
    redial(0);
  });
  /** Wear the face the pūlama remembers (else the face the house remembers), where this vessel names no mount and the lit set
   *  holds that face lit; answers whether it did. */
  const rewearRemembered = (): boolean => {
    if (mountedFaceOrdinal() !== undefined) return false;
    const kept = a.holder.worn();
    const remembered = kept ?? a.houseWorn?.();
    if (remembered === undefined) return false;
    const who = kept !== undefined ? "the pūlama" : "the house";
    const litSet = a.holder.litSet(), waiting = a.holder.waiting();
    if (!litSet.includes(remembered) || waiting.includes(remembered)) {
      a.onLog(`${who} remembers h${remembered} worn, but ${litSet.includes(remembered) ? "the pūlama holds it dark" : `the pūlama serves this vessel no such face (it serves ${litSet.map((o) => `h${o}`).join(", ")})`}; the daemon mount falls to the lowest face served`);
      return false;
    }
    setMountedFace(remembered);
    a.onLog(kept !== undefined ? `the pūlama remembers h${remembered} worn; wearing it again` : `the house remembers h${remembered} worn and the pūlama none; wearing it from the first composition`);
    return true;
  };
  // ONE DIAL AT A TIME: a second caller waits on the dial in flight, so nobody reads a session the composition has yet to stand on.
  let inflight: Promise<PulamaStandingBy> | null = null;
  // A HELD DIAL SAYS SO AT ONCE: a caller that hears `held` learns the pūlama rests unlit and holds the hello open (the dial still
  // resolves once it lights, refuses, or the channel closes); a caller joining a dial already held hears it as it joins.
  const dial = (held?: (reading: string) => void): Promise<PulamaStandingBy> => {
    const stop = held === undefined ? () => {} : a.holder.onPending(held);
    const now = a.holder.pending();
    const by = inflight ??= dialOnce().then((by) => { lastWaits = by.waits; return by; }).finally(() => { inflight = null; });
    if (held !== undefined && now !== null) held(now);
    return by.finally(stop);
  };
  const dialOnce = async (): Promise<PulamaStandingBy> => {
  if (a.holder.isUnlocked()) return { session: true, waits: null };
  try {
    await a.holder.unlock([]);
  } catch (err) {
    const reading = (err as { reading?: unknown }).reading;
    a.onLog(`the pūlama serves no session: ${typeof reading === "string" ? reading : err instanceof Error ? err.message : String(err)}; this vessel keeps the floor`);
    return { session: false, waits: a.holder.waits() ?? "pulama-unreachable" };
  }
  const compose = async (): Promise<{ readonly standing: string; readonly refused?: string }> => {
    try { return await a.recompose(true); }
    catch (err) { return { standing: "unknown", refused: err instanceof Error ? err.message : String(err) }; }
  };
  const rewore = rewearRemembered();
  let stood = await compose();
  if (stood.refused !== undefined && rewore) {
    // A REMEMBERED FACE NEVER REFUSES THE BOOT: the composition that would not stand on it composes once more on the
    // daemon mount a pūlama that heard no wear leaves.
    setMountedFace(undefined);
    a.onLog(`the composition wearing the remembered face did not stand (${stood.refused}); composing on the lowest face served`);
    stood = await compose();
  }
  if (stood.refused !== undefined) {
    // A SESSION NEVER RESTS OVER A FLOOR: held and standing never disagree.
    // The refused composition already left the floor standing, so this leaving asks for no second one.
    leaving = true;
    try { await a.holder.lock(); } finally { leaving = false; }
    a.onLog("the sovereign composition did not stand on the pūlama's session; the session left");
    return { session: false, waits: "composition-refused", refused: stood.refused };
  }
  // ONE KŪKULU, ONE OFFER: the vessel composed over its session, so the offer that opened it goes. A restart after this wears nothing.
  if (a.consumeOffer?.()) a.onLog("the kūkulu offer served its one session and left the config home");
  // THE HOST HALF: the vessel composed, so the pūlama rests `rite-landed` beside the half it began under. A landing that
  // refuses leaves the guest half alone, which conferre reads red; the vessel keeps standing.
  let landed = "";
  try { landed = (await a.holder.landRite()).par ? "; the tessera reads par" : "; the tessera's halves differ"; }
  catch (err) {
    const reading = (err as { reading?: string }).reading;
    // A session the pūlama served on the admitted image began under no rite, so no tessera waits on a host half.
    landed = reading === "rite-not-begun" ? "; served again on its admitted image, no lei spent" : `; the host half did not land (${reading ?? (err instanceof Error ? err.message : String(err))})`;
  }
  // THE LIT SET, NEVER A WORN FACE: the composition names its own daemon mount among the faces served, and sessions wear inside them.
  const waiting = a.holder.waiting();
  const lit = a.holder.litSet().filter((o) => !waiting.includes(o));
  a.onLog(`standing by the pūlama; lit ${lit.length > 0 ? lit.map((o) => `h${o}`).join(", ") : "none"}${waiting.length > 0 ? ` (${waiting.map((o) => `h${o}`).join(", ")} dark)` : ""} (${stood.standing})${landed}`);
  return { session: true, waits: null };
  };
  return {
    dial, waits: () => (a.holder.isUnlocked() ? null : lastWaits),
    // THE CLEAN GOODBYE: the vessel drained every save and leaves; the session the goodbye ends composes no floor after it.
    goodbye: () => { leaving = true; stopRedial?.(); stopRedial = null; return a.holder.goodbye(); },
  };
}

/**
 * THE LIFE REMEMBERS A CLOSE THAT WAS NOT WHOLE: the pūlama holder and its stand-by outlive every composition of one vessel life,
 * so a recomposition whose teardown left a face's drain faulted still holds that face's unsealed save when a later, whole stand-down
 * exits. Every teardown and stand-down of the life notes its answer here; one close that was not whole latches the life, and its
 * goodbye stays unsent. An answer that names no `whole` (a composition that held no face) changes nothing.
 */
export function lifeCloses(): { note(closed: unknown): void; noteTeardown<T>(teardown: () => Promise<T>): Promise<T>; whole(): boolean } {
  let whole = true;
  const note = (closed: unknown): void => {
    if (typeof closed === "object" && closed !== null && (closed as { whole?: unknown }).whole === false) whole = false;
  };
  return {
    note,
    // A TEARDOWN THAT THROWS COUNTS NOT WHOLE: its close may have answered not whole before a later step threw, so the life
    // latches and the fault rises on.
    async noteTeardown(teardown) {
      try { const closed = await teardown(); note(closed); return closed; }
      catch (e) { whole = false; throw e; }
    },
    whole: () => whole,
  };
}

/**
 * THE CLEAN GOODBYE ON A WHOLE CLOSE ALONE (sealed-store#/the-lit-set): a stand-down that met a face whose drain faulted still
 * tears down, but that face may hold a save it never sealed, so the vessel says no goodbye and its leaving reads as a drop, which
 * holds the pūlama's close. Answers whether the goodbye was heard.
 */
export async function cleanGoodbye(closed: { readonly whole: boolean }, goodbye: () => Promise<boolean>, log: (line: string) => void): Promise<boolean> {
  if (!closed.whole) {
    log("no goodbye: a face did not close whole and may hold an unsealed save, so this leaving reads as a drop");
    return false;
  }
  try {
    const heard = await goodbye();
    log(heard ? "the pūlama heard this life's goodbye: every save drained" : "no goodbye stands: the pūlama did not hear one, so this leaving reads as a drop");
    return heard;
  } catch (e) {
    log(`goodbye unsent: ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
}

/**
 * A dial that answers a held hello at once: where the pūlama holds the dial open (it rests unlit), this answers no session with the
 * held reading, and the dial stays asked behind it, composing over the floor once the hand lights the pūlama. A wear reads this.
 */
export function dialOrHeld(standBy: Pick<ReturnType<typeof pulamaStandBy>, "dial">): Promise<PulamaStandingBy> {
  return new Promise<PulamaStandingBy>((resolve, reject) => {
    standBy.dial((reading) => resolve({ session: false, waits: reading })).then(resolve, reject);
  });
}

/** Seat the stand-by and dial once; answers whether a session stood. */
export async function standByPulama(a: Parameters<typeof pulamaStandBy>[0]): Promise<boolean> {
  return (await pulamaStandBy(a).dial()).session;
}

/** What the boot's first stand reads and asks of the vessel. */
export interface FirstStandPorts {
  /** The one dial (`pulamaStandBy().dial`): it composes over the session it is served, and composes nothing where none is served.
   *  `held` runs where the pūlama answers that it holds the hello open (it rests unlit), before the dial resolves. */
  readonly dial: (held: (reading: string) => void) => Promise<PulamaStandingBy>;
  /** Compose at the floor, on the vessel's one recomposition chain. A floor that refuses rejects, and the boot ends on it. */
  readonly floor: () => Promise<unknown>;
  /** The chain holds an ask for a composition: it stands, or it stands next. */
  readonly asked: () => boolean;
  /** A composition stands now. */
  readonly stands: () => boolean;
  readonly onLog: (line: string) => void;
}

/**
 * THE BOOT'S FIRST STAND, where the environment names a pūlama: dial before anything composes, so a served session composes
 * the vessel ONCE. The vessel ends this call with a composition standing, whatever the pūlama answered:
 *
 *   a session served          the dial composed over it; no floor composition stood first
 *   no session served         the dial composed nothing, so the floor composes here
 *   a composition refused     the refusal's own fallback left the floor standing; where it left none, the floor composes here
 *   a hello the pūlama holds  it answers `pending` at once (it rests unlit), so the floor composes meanwhile (unless the chain
 *                             already holds an ask), and the dial stays asked: once the hand lights the pūlama it composes over
 *                             that floor, as a custody unlock does. No clock decides when the floor composes.
 *
 * Every composition here runs on the vessel's one recomposition chain (`floor`, and the dial's own recompose), so none overlaps
 * another. A floor that refuses rejects this call, as a refused floor ends every boot.
 */
export async function standFirstByPulama(p: FirstStandPorts): Promise<PulamaStandingBy> {
  const held: { floor: Promise<unknown> | null } = { floor: null };
  let floorFell: (cause: unknown) => void = () => {};
  const fell = new Promise<never>((_resolve, reject) => { floorFell = reject; });
  // The race below hears it; this hold keeps a fall that lands after the dial from reading unhandled before the await under it.
  fell.catch(() => undefined);
  // THE BOOT GOES ON OVER A HELD DIAL: the floor stands, the first stand answers no session with the held reading, and the dial
  // stays asked behind it, so the hand's light composes over that floor whenever it lands.
  let heldBy: (by: PulamaStandingBy) => void = () => {};
  const floorStood = new Promise<PulamaStandingBy>((resolve) => { heldBy = resolve; });
  const heldHello = (reading: string): void => {
    // A dial that already asked for its composition holds the chain: a floor asked now would tear that composition down.
    if (held.floor !== null || p.asked()) return;
    p.onLog(`the pūlama holds the first dial (${reading}); the floor composes meanwhile, and the dial stays asked`);
    held.floor = p.floor();
    held.floor.then(() => heldBy({ session: false, waits: reading }), floorFell);
  };
  const by = await Promise.race([
    p.dial(heldHello).catch((err: unknown): PulamaStandingBy => {
      p.onLog(`the first dial did not settle (${err instanceof Error ? err.message : String(err)}); this vessel keeps the floor`);
      return { session: false, waits: "pulama-unreachable" };
    }),
    floorStood,
    fell,
  ]);
  // The interim floor settles before this reads what stands: a floor that refused rises here.
  if (held.floor !== null) await held.floor;
  if (!p.stands()) await p.floor();
  return by;
}
