/**
 * vessel-host — the vessel worker's body: `openBrowserVessel`, unchanged, on this worker's own thread, served to one page
 * over its port (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices). The messages read in
 * `../vessel-protocol.ts`; the store, the Repo, the island pool and the ceremony door stand on this thread, and the page receives
 * public readings, frames and port traffic alone.
 *
 * THE KEYS REST AT THE KEEPER (`keeper.worker.ts`, `@lararium/browser` browser-keeper-client): the page builds a keeper worker
 * beside this one and hands both ends of an act door; the host seats the keeper for its store before its house stands, so the
 * custody doors here ride the keeper's session (lines) and its act door (unlocks, binds, locks), and a rebuilt vessel worker
 * finds every key where it rested.
 *
 * The islands (daemon, wiki) spawn nested from this worker.
 *
 * Every custody and ward ask rides the ceremony door (`ceremony-door.ts`): the page hears the ask's public words and opens
 * the ceremony document, and the answer arrives on the ceremony's own brokered port, never on the page's.
 *
 * EACH PORT OPENS A SESSION (`@lararium/browser` vessel-sessions.ts). The host stands one house per store: it takes
 * the store's owner lock (a second worker refuses `store-owned`), opens a session at each port's `hello`, and admits that
 * session by its own unlock through the ceremony. The face's first admitted session lights the vessel; every request waits
 * on its own session's admission and answers by name where none stands (`session-unadmitted`) or where the vessel rests at
 * its floor (`signer-unavailable`). The face's last admitted session closing (`pagehide`, a lost port, the house's liveness
 * budget) runs the lock and the vessel returns to its floor. Surface traffic (frames, phases, rest, coherence and control
 * results without a known sender) reaches every admitted session wearing the lit vessel's face over its own port. Control
 * results with a known sender return to that session alone. A session admitted after the light hears the shown surface
 * whole from the frames already sent, folded (`foldLarFrame`), over its own port alone: one tab's arrival moves no epoch,
 * so no other tab's act answers stale-target. The fold ends with the lit vessel: the lock and each new light
 * retire both. Port traffic rides its binding
 * to its opening session alone; another session's place refuses `binding-not-owned`. Session loss closes only its own bindings.
 * INBOUND SURFACE ACTS WEAR THE LIT FACE: a control event, a surface switch, a place on the daemon surface, a `call` on any
 * port, a write on any wiki and a mirror read from a session admitted for another face refuse `face-not-worn` (a session of a lit sibling face
 * still opens and reads its ports on the other surfaces; one of a dark face refuses `face-dark`); a control event under an eventId
 * still pending refuses.
 * Owed: the active surface (`set-surface`) stays vessel-wide, one per vessel, not per session.
 *
 * A PAGE SAYS WHICH TAB ASKED (lar:///ha.ka.ba/course/a-page-says-which-tab-asked): a daemon surface button writes its summon
 * over the pressing tab's own port, and the vessel holds that connection until its callback for the ask (rekey, wear, hand
 * act) takes it. That tab alone hears the answer. An ask no port carried, one whose tab left, or one two tabs hold at once
 * reaches no tab: the vessel never guesses.
 *
 * EVERY ASK NAMES ITS FACE: each custody and ward ask carries the face its session wears to the ceremony
 * (the PersonaGroup; null names this browser itself, the place custody a fresh browser binds at its founding), and the door
 * refuses an ask that names none.
 *
 * EACH SESSION WEARS THE FACE ITS HELLO NAMES: the tab's own selection (a PersonaGroup), or, with none named, the one face the
 * store names (none on a fresh browser, whose founding session then wears the face it founds). A hint grants nothing: the
 * session admits by that face's own unlock, and the place opens by its own route when the light needs it. The face's first
 * admitted session lights its provider through the lit vessel's provider door, and its last drops it. A fleet join acts as the session's own
 * face alone, or binds a new face's first slot by the session's own route, under the session's fence; its keys drop with the
 * session, and the landed answer names the face the tab selects next.
 *
 * THE CONSOLE DOOR ANSWERS BEFORE ANY UNLOCK (`verb`, `console-lines.ts`): its lines read public standing alone, so the host
 * answers them for a session still asking, and for a connection that holds none. Every other request keeps its wait on admission.
 */
declare const __LAR_WALK_DOOR__: boolean;
import { CarriedSeatRefused } from "@lararium/keyhive";
import {
  openBrowserVessel, readBrowserCustody, readBrowserSeedWrap,
  readBrowserCustodyPasskeys, readFaceCustodyPasskeys, browserWardSign,
  browserFleetRootDoor, openBrowserSecretHome, browserSeatGrant, browserSeatRequest, browserSeatGrantLand, browserJoinedFaces,
  browserFleetJoinRequest, browserFleetJoinLand, browserFleetJoinKept, browserFleetJoinsWaiting, browserFleetJoinAbandon, BrowserFleetJoinRefused,
  DAEMON_SURFACE_ID, standVesselHouse, sessionLifetimeLock, VesselSessionRefused, readBrowserVesselFaces, readFaceIndexEntries, faceGroupDigest, wardAskWords, makeBrowserPersonaPetnameStore, dialBrowserKeeper, isKeeperRoute, keeperSeatOf, FLOOR_ACCEPT_ACT, VAULT_REKEY_ACT, type WardRoute, type HandPass, type KeeperSeat, type KeeperRoute, type BrowserKeeperClient,
  type BrowserVesselResult, type ProjectionSurfaceFrame, type CustodyAnswer, type CustodyAsk, type HouseAsk, type PageLife, type VesselHouse, type VesselSession, type LockHost, type WardAskKind,
} from "@lararium/browser";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { foldLarFrame, readLarFrame } from "@lararium/mesh/lar-camera";
import { mountedDocumentId } from "@lararium/mesh/sealed-rest";
import { LARES_DISPATCH_FIELD, LARES_VERB_ARG_PREFIX } from "@lararium/mesh/lar-uris";
import { mkPortAnswer, mkPortWritten, readPortVesselMsg, type PortVesselToIslandMsg } from "@lararium/mesh/record-port";
import { slugFromUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { protocolSkew, VESSEL_PROTOCOL } from "../vessel-protocol.js";
import type { PageToVessel, SeedRest, VesselBoot, VesselError, VesselStatus, VesselToPage } from "../vessel-protocol.js";
import { CeremonyRefused, standCeremonyDoor } from "./ceremony-door.js";
import { ceremonyPlaceCard, PlaceCardRefused } from "./place-card.js";
import { ConsoleRefused, standConsoleVerbs } from "../console-verbs.js";
import { vesselConsoleLines } from "./console-lines.js";
import { waitBoard } from "@lararium/mesh/nalu";
import { handRefusalCodeOf, handStatePainter, runGlassHand, type GlassHandAsk } from "./glass-hand.js";
import { daemonIslandRoad, dialRoad, seatGrantRoad, teardownRoad, wearRoad, type DaemonIslandWaits, type TeardownWait, type WearWait } from "./vessel-waits.js";
import { faceTurnLadder, type FaceTurnAnswer } from "@lararium/mesh/face-turn";

export interface VesselScope {
  postMessage(msg: VesselToPage, transfer?: Transferable[]): void;
}

const errorOf = (err: unknown): VesselError => ({
  name: err instanceof Error ? err.name : "Error",
  message: err instanceof Error ? err.message : String(err),
  ...(err instanceof BrowserFleetJoinRefused || err instanceof CeremonyRefused || err instanceof VesselSessionRefused || err instanceof PlaceCardRefused || err instanceof ConsoleRefused || err instanceof CarriedSeatRefused ? { refusal: err.refusal } : {}),
});

export interface VesselHostEnv {
  /** `navigator.locks` by default. */
  readonly locks?: LockHost | null;
  /** The vessel the house lights (`openBrowserVessel` by default; a host witness hands a stand-in). */
  readonly openVessel?: typeof openBrowserVessel;
  /** Hear a session's admission begin its wait on the house's lock in flight (the house's own event). */
  readonly onAdmissionWaits?: (session: VesselSession) => void;
  /** The keeper worker's act door, as the page hands it: the host seats the keeper on it for its store before its house stands,
   *  so every key rests on the keeper's thread. Absent, this thread holds its own custody (a host witness). */
  readonly keeper?: Promise<MessagePort>;
}

/** What a founding beside standing faces asks: the new face's own passphrase, and which one the browser keeps. */
const NEW_FACE_WORDS = "Choose a passphrase for your new face. It opens this face alone. This browser keeps the passphrase it already has, and asks for that one too where the two differ. Nothing here recovers either.";
const BOOT_READING = { unlock: "opens", "bind-first": "bound", clear: "clear" } as const;

/** What a canon move answers, as the lit vessel words it. */
type CanonMove = Awaited<ReturnType<BrowserVesselResult["takeCanon"]>> | Awaited<ReturnType<BrowserVesselResult["leaveCanon"]>>;

/** Stand the vessel host: one house per store, one session per connected port. */
export function standVesselHost(env: VesselHostEnv = {}) {
  type Conn = { readonly post: (msg: VesselToPage, transfer?: Transferable[]) => void; readonly door: ReturnType<typeof standCeremonyDoor>; session: VesselSession | null };
  const conns = new Map<string, Conn>();
  const lifeListeners = new Set<(life: PageLife) => void>();
  let house: Promise<VesselHouse<BrowserVesselResult>> | null = null;
  /** The lit vessel, for its provider door. */
  let litVessel: BrowserVesselResult | null = null;
  let firstBoot: VesselBoot | null = null;
  /** THE FOUNDING EACH TAB ASKED, held by its own connection: it rides that tab's light alone, never the shared boot. */
  const foundings = new WeakMap<Conn, Pick<VesselBoot, "foundFace" | "faceName">>();
  /** The tab whose founding lights a standing vessel: that light asks at its door, whichever session wears the vessel. */
  let founder: Conn | null = null;
  /** The face a founding made, until a light wears it: its tab's hello restands the vessel wearing it. */
  let turnTo: string | null = null;
  let idbName = "lares:vessel";
  let lighting: Conn | null = null;
  /** The face the light in flight wears; null where none runs, and where it lights faceless. */
  let lightingFace: string | null = null;
  /** THE TEARDOWN WAIT A PERSON MAY END: the step a failed boot's (or a closing vessel's) teardown waits on, named with its
   *  blocker; the board's `teardown`. Null while no teardown waits. */
  let teardownWait: TeardownWait | null = null;
  /** THE DAEMON ISLAND A PERSON MAY END (sol-deep B-H4/H5): the board's `island` while it waits. Null before a boot opens one. */
  let daemonIsland: DaemonIslandWaits | null = null;
  let offIslandWaits: (() => void) | null = null;
  /** The seat grants waiting on the intent door, by the host's own name for each (every connection's): the board's `seat/<n>`. */
  const seatGrants = new Map<string, AbortController>();
  let seatSeq = 0;
  /** THE ONE WAIT BOARD (`@lararium/mesh/nalu` waits.ts): every wait a person may end stands here, read by the console's
   *  `vessel end <wait>` and `vessel read`, and told to every connection's glass (`waits`) each time the standing moves. */
  const waits = waitBoard((err) => console.error("[vessel] a wait road failed", err));
  waits.stand(teardownRoad(() => teardownWait));
  waits.stand(daemonIslandRoad(() => daemonIsland));
  waits.stand(() => litVessel?.pool.waitRoad() ?? []);
  // A face plane no source has synced yet stands as `plane/<bag>` until a peer's sync lands it (`open-vessel-core` `mountUnsynced`).
  waits.stand(() => [...(litVessel?.planeWaits() ?? [])]);
  waits.stand(seatGrantRoad(() => seatGrants));
  /** THE WEAR IN FLIGHT (B4): the board's `wear` while a wear's recompose lights the vessel under another face. */
  let wearWait: WearWait | null = null;
  waits.stand(wearRoad(() => wearWait));
  waits.stand(dialRoad(() => litVessel ? { connecting: litVessel.connectionState.getSnapshot().status === "connecting", redial: () => litVessel?.reconnect() } : null));
  waits.onMoved((standing) => { for (const conn of conns.values()) conn.post({ t: "waits", waits: standing }); });
  /** The lit vessel's pool, heard by the board while it stands. */
  let offPoolWaits: (() => void) | null = null;
  /** The session whose admission lit the vessel: it heard every frame live. A later session of the face missed them. */
  let litBy: string | null = null;
  const bindings = new Map<string, string>();
  /** The last placement each binding still waits on (`port:place`). */
  const placing = new Map<string, Promise<void>>();
  /** Per surface and camera, the frames already sent folded to one (`foldLarFrame`): a late session's catch-up. */
  const shownFrames = new Map<string, ProjectionSurfaceFrame>();
  const holdFrame = (frame: ProjectionSurfaceFrame): void => {
    if (readLarFrame(frame) === null || typeof frame.surface !== "string") return;
    const at = `${frame.surface}\u0000${frame.cameraId}`;
    shownFrames.set(at, foldLarFrame(shownFrames.get(at), frame));
  };
  const controlSenders = new Map<string, Conn>();
  /** THE PRESSES THAT WAIT: each summon a tab's port carried to the daemon surface, until the callback for that ask takes it.
   *  A closed tab's press stays, so its own ask takes it and reaches nobody. */
  let presses: Array<{ readonly key: string; readonly conn: Conn }> = [];
  /** One ask's name: its verb and args, as the summon writes them and the vessel's callback hands them back. */
  const askKey = (verb: string, args: Record<string, unknown> = {}): string =>
    JSON.stringify([verb, Object.entries(args).map(([k, v]) => [k, String(v)]).sort()]);
  /** The asks one port message presses: each written record that carries a verb and the dispatch marker. */
  const asksPressed = (msg: PortVesselToIslandMsg | null): string[] => (msg?.type !== "port:write" ? [] : msg.records.flatMap(({ fields, tombstone }) => {
    if (tombstone || !fields[LARES_DISPATCH_FIELD] || !fields["verb"]) return [];
    const args = Object.entries(fields).filter(([name]) => name.startsWith(LARES_VERB_ARG_PREFIX)).map(([name, value]) => [name.slice(LARES_VERB_ARG_PREFIX.length), value] as const);
    return [askKey(fields["verb"], Object.fromEntries(args))];
  }));
  /** THE TAB THAT ASKED, taken once: the one connection holding a press of this ask, while its session wears the lit face.
   *  Two connections holding one name it for neither, and both presses leave. */
  const askingTab = (key: string): Conn | null => {
    const held = presses.filter((p) => p.key === key);
    const first = held[0];
    if (!first) return null;
    const alone = held.every((p) => p.conn === first.conn);
    presses = presses.filter((p) => (alone ? p !== first : p.key !== key));
    return alone && wearsLitFace(first.conn) ? first.conn : null;
  };
  /** The light the vessel's surface callbacks belong to: a vessel the lock closed calls back under none, so it reaches no
   *  session and no fold. */
  let lightNow: object | null = null;
  /** The lit vessel's connection listener: it ends with its light. */
  let endConnection: (() => void) | null = null;
  /** THE FOLD ENDS WITH THE LIT VESSEL: the lock and every new light retire the lit vessel, its lighter, its connection
   *  listener and its fold together, so a relight (another face on the same surface slug) hands no late session what the last
   *  vessel showed. */
  const retire = (): void => {
    lightNow = null; litVessel = null; litBy = null; shownFrames.clear(); presses = [];
    offPoolWaits?.(); offPoolWaits = null; waits.moved();
    const end = endConnection;
    endConnection = null;
    end?.();
  };

  // A session never sees a surface its face does not wear.
  const wearsLitFace = (conn: Conn): boolean =>
    litVessel !== null && conn.session?.admission === "admitted" && conn.session.face === litVessel.face;
  // A SESSION OF ANY LIT FACE reaches its ports and providers (B3); the surface stays the worn face's (`wearsLitFace`). A vessel that
  // wears no face lists none lit, and its own faceless session stands its glass on the floor all the same.
  const servesLitFace = (conn: Conn): boolean =>
    wearsLitFace(conn) || (litVessel !== null && conn.session?.admission === "admitted" && typeof conn.session.face === "string" && litVessel.litFaces().includes(conn.session.face));
  const surfaceFanout = (msg: VesselToPage): void => {
    if (!litVessel) { lighting?.post(msg); return; }
    for (const conn of conns.values()) if (wearsLitFace(conn)) conn.post(msg);
  };
  const statusTo = (conn: Conn | undefined, s: VesselStatus): void => conn?.post({ t: "status", status: s });
  /** What a session outside the worn seat last heard of its face. */
  const stale = new WeakMap<Conn, "unworn" | "dark">();
  /** WHERE A FACE STANDS FOR ITS SESSIONS, read once that face's provider settles (a sibling lights after the light returns):
   *  worn, the tabs told `unworn` hear `unworn: false`; lit beside the worn face, its tabs stand and hear `unworn: true`; dark,
   *  its tabs end by `face-not-worn`. No tab hears the worn face's name here. */
  const tellStanding = (face: string): void => {
    const lit = litVessel;
    if (!lit || typeof lit.face !== "string") return;
    for (const conn of conns.values()) {
      if (conn.session?.admission !== "admitted" || conn.session.face !== face) continue;
      const heard = stale.get(conn);
      if (face === lit.face) {
        stale.delete(conn);
        if (heard === "unworn") statusTo(conn, { unworn: false });
      } else if (lit.litFaces().includes(face)) {
        stale.set(conn, "unworn");
        if (heard !== "unworn") statusTo(conn, { unworn: true });
      } else if (heard !== "dark") {
        stale.set(conn, "dark");
        conn.post({ t: "ended", why: "this browser's vessel wears another face, and this tab's face stands dark in it", stage: "open", refusal: "face-not-worn" });
      }
    }
  };

  const wordsOf = (question: CustodyAsk | HouseAsk | { readonly kind: "clear" }): string =>
    question.kind === "unlock" ? `attempt ${String(question.attempt)} of ${String(question.of)}${question.notes.length ? ` — ${question.notes.join("; ")}` : ""}${question.warning ? ` — ${question.warning}` : ""}` : "";
  /** One unlock, ward or hand ask through a session's ceremony door. Where it names a face the index holds, its words lead with
   *  that face's short form (`face h<N>`, its ordinal here): the ceremony paints that and never the PersonaGroup. A first bind
   *  and a clear keep their words. */
  const askNamed = async (conn: Conn, spec: Parameters<Conn["door"]["ask"]>[0]) => {
    if (!spec.face || (spec.kind !== "unlock" && spec.kind !== "ward" && spec.kind !== "hand")) return conn.door.ask(spec);
    const at = (await indexDigests()).indexOf(await faceGroupDigest(spec.face));
    return conn.door.ask(at < 0 ? spec : { ...spec, words: spec.words ? `face h${String(at)} — ${spec.words}` : `face h${String(at)}` });
  };
  /** A custody ask through one session's ceremony door: the ceremony offers a passkey route beside the passphrase wherever a passkey pin stands. */
  const askCustodyOf = (conn: Conn, act: string) => async (question: HouseAsk | CustodyAsk | { readonly kind: "clear" }): Promise<CustodyAnswer> => {
    // A house ask names its face; the vessel's own custody asks (its boot, the fleet join) speak for the session's face.
    // A founding beside standing faces binds a face no store names yet, so its ask speaks for none of them.
    const newFace = question.kind === "bind-first" && !("face" in question) && typeof foundings.get(conn)?.foundFace === "object";
    const face = "face" in question ? question.face : newFace ? null : conn.session?.face ?? null;
    const passkeys = question.kind === "bind-first" ? [] : face === null ? await readBrowserCustodyPasskeys(idbName) : await readFaceCustodyPasskeys(idbName, face);
    return askNamed(conn, { kind: question.kind, act, words: newFace ? NEW_FACE_WORDS : wordsOf(question), face, passkeys });
  };
  /** A ward ask: a passphrase alone, for one act, its words named by the ask's kind (`open`, `bind`, `retype`). A declined ask
   *  answers empty, and the ward then refuses `ward-needs-fresh-unlock`. */
  const askWardOf = (conn: Conn) => async (act: string, wardKind: WardAskKind = "open"): Promise<WardRoute> => {
    const route = await askNamed(conn, { kind: "ward", act, words: wardAskWords(act, wardKind), face: conn.session?.face ?? null });
    // A keeper's ticket rides as the route; it opens at the keeper alone.
    return route === null ? "" : isKeeperRoute(route) ? route : route.kind === "passphrase" ? route.passphrase : "";
  };

  /**
   * THE GLASS'S HAND (rulings/2026-12-10-hand-acts-at-terminal-or-glass): raise one `hand` ask for `act` through this session's
   * ceremony door; the ceremony's port crosses unread to the keeper, which reads the person's answer behind a ticket; the keeper
   * proves that ticket's route against the custody slot trees (`hand.prove`) and answers ONE pass bound to the act the window
   * painted. No route byte touches this thread, and no frame's own word mints a pass. A declined ask runs nothing.
   */
  const handPassOf = (conn: Conn) => async (act: string): Promise<HandPass> => {
    const keeper = keeperSeatOf(idbName);
    if (!keeper) throw new ConsoleRefused("hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here");
    const route = await askNamed(conn, { kind: "hand", act, face: conn.session?.face ?? null,
      words: `Enter your passphrase to run one hand act: ${act}. It runs this act alone. A browser that binds no passphrase yet confirms by typing the act's words: ${act}` });
    if (route === null) throw new ConsoleRefused("hand-declined", `the person declined ${act}; nothing ran`);
    if (!isKeeperRoute(route)) throw new ConsoleRefused("hand-needs-keeper", "the ceremony's answer decoded on this thread: a hand act proves its password at the keeper alone");
    return keeperAct<HandPass>(keeper, "hand.prove", [route]);
  };
  /** One keeper act whose refusal reads by its own name at the console. */
  const keeperAct = async <T>(keeper: KeeperSeat, name: string, args: readonly unknown[]): Promise<T> => {
    try { return await keeper.act<T>(name, args); } catch (err) {
      const reading = (err as { reading?: unknown } | null)?.reading;
      throw typeof reading === "string" ? new ConsoleRefused(reading, err instanceof Error ? err.message : reading) : err;
    }
  };
  /**
   * `floor accept` AT THE GLASS: the person's pass first, then the accept the node's `lares vessel floor accept` runs (the same mesh
   * decision); a landed move spends the pass by admitting its floor pin at the keeper (`floor.admit`), in this one act. An accept
   * that moved nothing, or refused, spends the pass unused, so it proves nothing later.
   */
  const floorAcceptOf = (conn: Conn, readFace: string) => async (): Promise<unknown> => {
    const lit = litVessel;
    if (!lit || !wearsLitFace(conn)) throw new ConsoleRefused("floor-vessel-unlit", "this tab lit no vessel: the accept rests in the place's daemon document, which the lit vessel writes");
    const pass = await handPassOf(conn)(FLOOR_ACCEPT_ACT);
    const keeper = keeperSeatOf(idbName)!;
    const outcome = await lit.acceptFloor(readFace).catch(async (err: unknown) => { await keeperAct(keeper, "hand.spend", [pass.pass, pass.act]).catch(() => null); throw err; });
    if (outcome.ok && outcome.moved) {
      const admitted = await keeperAct<unknown>(keeper, "floor.admit", [pass.pass, outcome.pin.nexus, outcome.pin.manifest]);
      return { ...outcome, admitted, hand: { act: pass.act, digest: pass.digest } };
    }
    await keeperAct(keeper, "hand.spend", [pass.pass, pass.act]);
    return { ...outcome, hand: { act: pass.act, digest: pass.digest } };
  };

  /**
   * A CANON MOVE UNDER A WORN FACE (`canon take`, `canon back`): the next boot mounts `floor`, and the keeper serves a face's keys
   * only over an admitted floor, so the move rides the same password act a floor accept does (`FLOOR_ACCEPT_ACT`): the pass first,
   * then the move, then `floor.admit` spends the pass on the surface's own pin. It asks nothing where no face stands worn, where the
   * keeper already admits `floor`, and where nothing would move. A take whose admission refuses gets undone (`undo`), so no boot
   * mounts a floor the keeper refuses.
   */
  const canonMoveOf = async (conn: Conn, lit: BrowserVesselResult, floor: string | null, move: () => Promise<CanonMove>, undo?: () => Promise<unknown>): Promise<unknown> => {
    const keeper = keeperSeatOf(idbName);
    if (!keeper || lit.face === null || floor === null || keeper.mirror().floors?.some((f) => f.manifest === floor)) return move();
    const pass = await handPassOf(conn)(FLOOR_ACCEPT_ACT);
    const spend = (): Promise<unknown> => keeperAct(keeper, "hand.spend", [pass.pass, pass.act]).catch(() => null);
    const outcome = await move().catch(async (err: unknown) => { await spend(); throw err; });
    if (!outcome.ok || outcome.floor === null) { await spend(); return outcome; }
    const admitted = await keeperAct<unknown>(keeper, "floor.admit", [pass.pass, null, outcome.floor]).catch(async (err: unknown) => { await undo?.(); throw err; });
    return { ...outcome, admitted, hand: { act: pass.act, digest: pass.digest } };
  };

  /**
   * THE GLASS'S HAND ACT FROM A TIDDLER (rulings/2026-12-10-hand-acts-at-terminal-or-glass): a daemon surface `<$button>` wrote a
   * `lares-dispatch` summon naming a hand act. The ask rises on the tab that pressed: its ceremony window takes the password
   * (no tiddler and no wiki store ever holds it), the keeper proves it and mints one pass, the pass spends on this act, and only
   * then does the act cross to the island with `asker: "tab"` booked for it alone. Each step lands as the act's
   * `$:/temp/lares/hand/<act>` tiddler (`hand-state`), which the glass pane paints as an alert.
   */
  /**
   * THE GLASS'S REKEY (the pūlama's `rekey`): three `hand` asks painted `vault rekey` through this session's ceremony door (the
   * current passphrase, the new one, the new one again), each crossing unread to the keeper behind a ticket; the keeper proves
   * the current one and moves every custody tree it opens to the new one (`hand.rekey`). No route byte touches this thread.
   */
  const rekeyOf = (conn: Conn) => async (): Promise<unknown> => {
    const keeper = keeperSeatOf(idbName);
    if (!keeper) throw new ConsoleRefused("hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here");
    const ask = async (words: string): Promise<KeeperRoute> => {
      const route = await askNamed(conn, { kind: "hand", act: VAULT_REKEY_ACT, face: conn.session?.face ?? null, words });
      if (route === null) throw new ConsoleRefused("hand-declined", `the person declined ${VAULT_REKEY_ACT}; nothing moved`);
      if (!isKeeperRoute(route)) throw new ConsoleRefused("hand-needs-keeper", "the ceremony's answer decoded on this thread: a rekey proves its passwords at the keeper alone");
      return route;
    };
    const current = await ask("Enter your current passphrase. The rekey moves every custody tree it opens in this browser to a new one.");
    const next = await ask("Enter the new passphrase.");
    const again = await ask("Type the new passphrase again, so the rekey binds only the one you meant.");
    return keeperAct<unknown>(keeper, "hand.rekey", [current, next, again]);
  };
  /** The rekey a daemon surface `<$button>` raised: it rises on the tab that pressed, and its states land as tiddlers. */
  const glassRekey = async (): Promise<unknown> => {
    const lit = litVessel;
    if (!lit) throw new ConsoleRefused("floor-vessel-unlit", "this tab lit no vessel");
    const { state, refused } = handStatePainter(lit.daemon, VAULT_REKEY_ACT);
    const conn = askingTab(askKey("custody-rekey"));
    try {
      if (!conn) throw new ConsoleRefused("hand-no-glass", `no one tab wearing this face asked ${VAULT_REKEY_ACT}, so no ceremony window can take the password`);
      state("asking", `${VAULT_REKEY_ACT} waits on your current and new passphrase in the ceremony window`);
      const out = await rekeyOf(conn)();
      state("landed", `${VAULT_REKEY_ACT} landed: the new passphrase opens what the old one opened`);
      return out;
    } catch (err) { refused(err); return { refused: handRefusalCodeOf(err) }; }
  };

  /** The wear a daemon surface `<$button>` raised: the pressing tab alone loads again under the face, since it alone knows its waiting writes. */
  const glassWear = (face: string): void => {
    const conn = askingTab(askKey("persona-wear", { face }));
    if (conn) statusTo(conn, { wearNext: face });
    else console.warn("[vessel] a wear reached no tab: no one tab wearing this face asked it");
  };

  const glassHand = async (ask: GlassHandAsk): Promise<void> => {
    const lit = litVessel;
    if (!lit) return;
    const conn = askingTab(askKey(ask.verb, ask.args));
    await runGlassHand(ask, {
      glass: conn !== null ? { pass: (act) => handPassOf(conn)(act) } : null,
      spend: (pass, act) => keeperAct(keeperSeatOf(idbName)!, "hand.spend", [pass, act]),
      daemon: lit.daemon,
    });
  };

  const seedRestOf = async (idbName: string, face: string | null): Promise<{ seedRest: SeedRest; seedWrapClass?: string }> => {
    const custody = await readBrowserCustody(idbName);
    if (custody.reading === "sealed") return { seedRest: "wrapped-passphrase" };
    // THE UNBOUND VEIL SAYS SO: no face worn and no slot bound, so the key and the floor's own key rest open (the pre-bind window).
    if (face === null) return { seedRest: "open-veil" };
    const wrap = await readBrowserSeedWrap(idbName, face);
    return wrap ? { seedRest: "wrapped-prf", seedWrapClass: wrap.keyClass } : { seedRest: "open" };
  };

  // WHAT THE PAGE DRAWS: a vessel that wears a face opens its page at home, on that face's daemon wiki; a faceless one opens it on
  // the wiki the vessel mounted. The worn face decides, never the surface a later summon moves, so a second tab opens at home too.
  const vesselStatus = (result: BrowserVesselResult): VesselStatus => ({
    vessel: { verifyingKey: result.identity.verifyingKey, did: didFromVerifyingKey(result.identity.verifyingKey), activeWikiId: result.face !== null ? DAEMON_SURFACE_ID : result.activeWikiId, ...(result.wikiAwaitsFace ? { wikiAwaits: result.wikiAwaitsFace.message } : {}), trailKey: result.trailKey(), wikiDocUrl: result.wikiDocUrl, floorDocUrl: result.floorDocUrl },
    connection: result.connectionState.getSnapshot(),
  });

  /** Tell every page which fleet joins wait in this browser (`joins`), or `conn` alone at its hello. */
  const tellJoins = async (conn?: Conn): Promise<void> => {
    const joins = await browserFleetJoinsWaiting(idbName);
    for (const c of conn ? [conn] : conns.values()) statusTo(c, { joins });
  };

  /** Light the vessel for the face's first admitted session, on the first hello's public inputs. */
  const light = async (first: VesselSession): Promise<BrowserVesselResult> => {
    const conn = founder ?? conns.get(first.sessionId);
    if (!conn || !firstBoot) throw new VesselSessionRefused("unknown-session");
    const b: VesselBoot = { ...firstBoot, ...foundings.get(conn) };
    retire();
    const mine = {};
    lightNow = mine;
    const ofThisLight = <A extends unknown[]>(f: (...args: A) => void) => (...args: A): void => { if (lightNow === mine) f(...args); };
    lighting = conn;
    lightingFace = first.face;
    litBy = first.sessionId;
    let admit: Awaited<ReturnType<typeof browserFleetJoinKept>> = null;
    let result: BrowserVesselResult;
    // The faces that stand before a founding beside them: the one this light adds is the one its tab turns to.
    const stood = typeof b.foundFace === "object" || (b.foundFace && founder) ? await readBrowserVesselFaces(b.idbName) : null;
    try {
    // A JOIN THE PERSON FINISHES lights on the answer this browser kept under the face's own tree, which this session just opened.
    if (b.finishJoin !== undefined && b.finishJoin === first.face) admit = await browserFleetJoinKept(b.idbName, first.face);
    if (admit) console.log("[vessel] the kept fleet-join answer lights this vessel: it JOINS an existing PersonaGroup.");
    result = await (env.openVessel ?? openBrowserVessel)({
      face: first.face,
      askCustody: askCustodyOf(conn, "vessel"),
      askWardRoute: askWardOf(conn),
      hostId: b.hostId,
      wikiId: b.wikiId,
      idbName: b.idbName,
      ...(b.genesisSeed ? { genesisSeed: b.genesisSeed, ...(b.genesisCasBaseUrl ? { genesisCasBaseUrl: b.genesisCasBaseUrl } : {}) } : {}),
      daemonWorkerUrl: new URL(b.daemonWorkerUrl),
      workerScriptUrl: new URL(b.workerScriptUrl),
      pageLife: (listener) => { lifeListeners.add(listener); return () => { lifeListeners.delete(listener); }; },
      onRest: ofThisLight((rest) => surfaceFanout({ t: "status", status: { rest } })),
      onPhase: ofThisLight((phase) => surfaceFanout({ t: "phase", phase })),
      onDaemonIsland: (island) => {
        offIslandWaits?.();
        daemonIsland = island;
        offIslandWaits = island.onWaits(() => waits.moved());
        waits.moved();
      },
      onTeardownWait: (wait) => { teardownWait = wait; waits.moved(); },
      onFrame: ofThisLight((frame) => { holdFrame(frame); surfaceFanout({ t: "frame", frame }); }),
      onHome: ofThisLight(() => surfaceFanout({ t: "home" })),
      onControlResult: ofThisLight((surfaceId, result) => {
        const sender = controlSenders.get(result.eventId);
        controlSenders.delete(result.eventId);
        const msg = { t: "control-result", surface: surfaceId, result } as const;
        if (sender) sender.post(msg);
        else surfaceFanout(msg);
      }),
      onCoherence: ofThisLight((frame) => surfaceFanout({ t: "coherence", frame })),
      onPortMessage: ofThisLight((binding, islandKey, msg) => {
        const owner = bindings.get(binding);
        const target = owner ? conns.get(owner) : undefined;
        if (target && servesLitFace(target)) target.post({ t: "port-msg", binding, islandKey, msg });
      }),
      // THE FOUNDING'S PLACE CARD rides this session's ceremony door: the card shows in the ceremony document alone, and the
      // place KEL arms only once the person types it back.
      placeFoundingCard: ceremonyPlaceCard(conn.door),
      glassWear,
      ...(keeperSeatOf(b.idbName) ? { glassHand: ofThisLight((ask: GlassHandAsk) => { void glassHand(ask); }), glassRekey } : {}),
      ...(b.relayUrl ? { relayUrl: b.relayUrl } : {}),
      ...(b.floorCard ? { floorCard: b.floorCard } : {}),
      ...(b.floorAnchor ? { floorAnchor: b.floorAnchor } : {}),
      ...(admit ? { admit } : {}),
      ...(b.foundFace ? { foundFace: b.foundFace, ...(b.faceName ? { faceName: b.faceName } : {}) } : {}),
    });
    litVessel = result;
    offPoolWaits?.();
    const offPool = result.pool.onWaitsMoved(() => waits.moved()), offPlanes = result.onPlaneWaitsMoved(() => waits.moved());
    offPoolWaits = () => { offPool(); offPlanes(); };
    waits.moved();
    } catch (err) {
      if (lightNow === mine) retire();
      throw err;
    } finally {
      lighting = null;
      lightingFace = null;
      // The face's record ends its join in the write that lands it, so a boot that stops past that write leaves nothing waiting. The
      // pages hear which side of it this boot reached before they hear whether the vessel stood.
      if (admit) await tellJoins().catch((err: unknown) => console.warn("[vessel] the waiting joins did not read:", err));
    }
    // The connection reads as surface traffic: the sessions wearing this light's face hear it, while this light stands.
    const end = result.connectionState.subscribe(ofThisLight((connection) => { waits.moved(); for (const c of conns.values()) if (wearsLitFace(c)) statusTo(c, { connection }); }));
    if (lightNow === mine) endConnection = end;
    else end();
    // THE BOOT'S ONE-SHOT ASKS RIDE ONE LIGHT: a finished join and a founding ask each act once, so a later light (a wear's
    // recompose) composes on the faces the store now holds and joins or founds nothing again.
    if (firstBoot) { const { finishJoin, ...rest } = firstBoot; firstBoot = { ...rest, ...(finishJoin !== undefined && finishJoin !== first.face ? { finishJoin } : {}) }; }
    foundings.delete(conn);
    if (turnTo === first.face) turnTo = null;
    // THE FOUNDING TAB HEARS WHICH FACE IT MADE: its session wears a face it kept, so it reloads under the new one. The founding
    // rests in the store first, since that load may end this worker.
    if (stood) {
      const made = (await readBrowserVesselFaces(b.idbName)).filter((face) => !stood.includes(face));
      if (made.length === 1 && made[0] !== first.face) { turnTo = made[0]!; await result.flush(); statusTo(conn, { wearNext: made[0]! }); }
    }
    return result;
  };

  /** The faces this browser's index holds, by ordinal (its join order here): each entry's group digest, null for a gap. */
  const indexDigests = async (): Promise<ReadonlyArray<string | null>> => (await readFaceIndexEntries(idbName)).map((entry) => entry?.group ?? null);
  /**
   * EVERY HELD FACE BY ORDINAL, for the faces pane (`vessel faces`), with no id: `mine` marks the face this connection's session
   * wears. `lit`, `worn` (the face the vessel paints) and `name` (each held face's pet name from this browser's own store) reach
   * an admitted session alone: an unlocked face reads its person's pet names, and a session that has unlocked nothing reads
   * ordinals. No name rides beside an id.
   */
  const facesFor = async (conn: Conn): Promise<{ readonly faces: ReadonlyArray<Record<string, unknown>> }> => {
    const digests = await indexDigests();
    const ordinalOf = async (face: string | null | undefined): Promise<number> => typeof face === "string" ? digests.indexOf(await faceGroupDigest(face)) : -1;
    const mine = await ordinalOf(conn.session?.face);
    const admitted = conn.session?.admission === "admitted";
    const lit = new Set(admitted ? await Promise.all((litVessel?.litFaces() ?? []).map(ordinalOf)) : []);
    const worn = admitted ? await ordinalOf(litVessel?.face) : -1;
    const names = new Map(admitted ? await (await makeBrowserPersonaPetnameStore(idbName)).entries() : []);
    return {
      faces: digests.flatMap((digest, h) => digest === null ? [] : [{
        h, mine: h === mine,
        ...(admitted ? { lit: lit.has(h), worn: h === worn } : {}),
        ...(names.has(h) ? { name: names.get(h) } : {}),
      }]),
    };
  };
  /** THE TAB'S CHOICE OF FACE (`vessel choose h<N>`): the asking tab alone hears `wearNext` and loads again under it, where that
   *  face's own unlock admits it. The vessel composes nothing and no other tab hears. */
  const chooseFace = async (conn: Conn, ordinal: number): Promise<{ readonly op: "choose"; readonly h: number }> => {
    const digest = (await indexDigests())[ordinal];
    for (const face of await readBrowserVesselFaces(idbName)) {
      if (await faceGroupDigest(face) !== digest) continue;
      // `face-switch-needs-lone-tab`: the vessel wears ONE face for every tab, so beside another open tab a turned tab would
      // load under a face the vessel does not wear, and fall. The tab hears the refusal before anything turns. This refusal
      // stands only while the vessel wears one face for every tab: once each lit face stands as a hat of its own (the forges
      // arm's one-hat-per-face cut inside the founding), it leaves with its reason.
      if (litVessel !== null && face !== litVessel.face && [...conns.values()].some((c) => c !== conn && c.session !== undefined && c.session !== null && c.session.admission !== "closed")) {
        throw new ConsoleRefused("face-switch-needs-lone-tab", "Another tab of this browser stands open. Close the other tabs first, then switch.");
      }
      statusTo(conn, { wearNext: face });
      return { op: "choose", h: ordinal };
    }
    throw new ConsoleRefused("face-not-held", `this browser holds no face at h${String(ordinal)}`);
  };
  /**
   * THE WEAR (B4): the mesh wear ladder (`@lararium/mesh/face-turn`), seated on this host. A face wears only where the lit set
   * serves it (the worn face and each lit sibling): a face this browser holds dark refuses `face-dark` with the lit list. The
   * mount is the lit vessel's face; the recompose is the house's (`recompose`: no lock, every key held, every session admitted),
   * standing as `wear` on the board while it lights; a person's end rolls it back once the light settles. A wear asks no
   * ceremony: it opens no key. No shore flush stands in the browser yet, and no saves stay held in memory past a recompose here.
   */
  let wearing: Promise<unknown> | null = null;
  /** The keeper this host dialed for its store; null where the page seats none. */
  let keeperClient: BrowserKeeperClient | null = null;
  /**
   * THE FACE A HELLO WEARS where its tab names none and the store holds several (node's dial, `pulama-seat.ts`): the face last
   * worn on this device, as the keeper's open answered it (`KeeperMirror.worn`, the keeper's device-local worn home), where the
   * store still holds that face; else the lowest face the index holds. A remembered face never refuses the hello.
   */
  const rememberedFace = async (faces: readonly string[]): Promise<string | null> => {
    const digests = await indexDigests();
    const byDigest = new Map(await Promise.all(faces.map(async (f) => [await faceGroupDigest(f), f] as const)));
    if (keeperClient) await keeperClient.opened;
    const worn = keeperClient?.mirror().worn;
    const at = worn !== undefined ? digests[worn] : undefined;
    const kept = at ? byDigest.get(at) : undefined;
    if (kept !== undefined) { console.log(`[vessel] the keeper remembers h${String(worn)} worn on this device; the hello wears it`); return kept; }
    for (const d of digests) { const f = d !== null ? byDigest.get(d) : undefined; if (f !== undefined) return f; }
    return faces[0] ?? null;
  };
  const wearOf = async (ordinal: number, yes: boolean): Promise<FaceTurnAnswer<never>> => {
    if (wearing) throw new ConsoleRefused("wear-in-flight", "a wear lights the vessel already: end it with `vessel end wear`, or wait for its answer");
    const h = house ? await house.catch(() => null) : null;
    const digests = await indexDigests();
    /** Each lit face by its ordinal here (the worn face and the lit siblings), its PersonaGroup the lit set names. */
    const litAt = new Map<number, string>();
    for (const group of litVessel?.litFaces() ?? []) { const at = digests.indexOf(await faceGroupDigest(group)); if (at >= 0) litAt.set(at, group); }
    let mounted: string | null = litVessel?.face ?? null;
    let byOpening = false;
    const ladder = faceTurnLadder<never, string | null>({
      isUnlocked: () => litVessel !== null && h !== null,
      faceStanding: async (o) => (o >= 0 && o < digests.length && digests[o] !== null ? { unlocked: litAt.has(o) } : null),
      litSet: () => [...litAt.keys()],
      mount: {
        worn: () => { for (const [o, g] of litAt) if (g === mounted) return o; return undefined; },
        read: () => mounted,
        set: (o) => { mounted = litAt.get(o) ?? null; },
        restore: (m) => { mounted = m; },
        clear: () => { mounted = null; },
        byOpening: () => byOpening,
        setByOpening: (v) => { byOpening = v; },
      },
      recompose: async () => {
        const from = litVessel?.face ?? null;
        let ended: string | null = null;
        wearWait = { to: mounted ?? "no face", from, end: (why) => { ended = why; } };
        waits.moved();
        try {
          await h!.recompose(mounted);
          return ended !== null ? { standing: h!.floor(), refused: `a person ended the wear (${String(ended)})` } : { standing: h!.floor() };
        } catch (err) {
          return { standing: h!.floor(), refused: err instanceof Error ? err.message : String(err) };
        } finally { wearWait = null; waits.moved(); }
      },
      // THE KEEPER KEEPS THE WORN FACE (`face.worn`, which its device-local worn home writes), so a fresh tab or a restarted
      // keeper wears it. A tab keeps its own selection (per-tab state): the word reaches the sessions wearing that face alone.
      tellWorn: async (o) => {
        const group = litAt.get(o);
        if (group !== undefined) for (const conn of conns.values()) if (conn.session?.admission === "admitted" && conn.session.face === group) statusTo(conn, { face: group });
        const door = await keeperSeatOf(idbName)?.session();
        if (!door) throw Object.assign(new Error("no keeper session stands to keep the worn face"), { reading: "pulama-session-dropped" });
        return door.ask("face.worn", { ordinal: o });
      },
      heldSaves: () => null,
      standing: () => h?.floor() ?? "floor",
      onLog: (line) => console.log(`[vessel] ${line}`),
    });
    const turn = ladder(ordinal, yes);
    wearing = turn;
    try { return await turn; } finally { wearing = null; }
  };

  const houseFor = (b: VesselBoot): Promise<VesselHouse<BrowserVesselResult>> => {
    // THE ACT TO FINISH A JOIN RIDES THE HELLO OF THE TAB THAT TOOK IT, and that tab may come back a follower (another tab led
    // the store while it reloaded): the act joins the boot this house lights from, so that session's light lands the kept answer.
    if (house) { if (b.finishJoin && firstBoot) firstBoot = { ...firstBoot, finishJoin: b.finishJoin }; return house; }
    firstBoot = b;
    idbName = b.idbName;
    // THE KEEPER SEATS FIRST: this worker's life mints here, where it stands its house, and the keeper names it as holding the
    // store; every custody door on this thread then reaches the keeper's keys.
    house = (env.keeper ? env.keeper.then((port) => { keeperClient = dialBrowserKeeper({ idbName: b.idbName, port }); }) : Promise.resolve()).then(() => standVesselHouse<BrowserVesselResult>({
      idbName: b.idbName,
      ...(env.locks !== undefined ? { locks: env.locks } : {}),
      light,
      // The face a finished join opens, or a founding made, restands the vessel wearing it, where another face or the floor
      // lit it first.
      relightsFor: (face) => firstBoot?.finishJoin === face || turnTo === face,
      recordNames: async (face) => (await readBrowserVesselFaces(b.idbName)).includes(face),
      // THE PROVIDER DOOR: one Keyhive provider per face, through the lit vessel (K19).
      providers: {
        lit: async (face) => {
          if (!litVessel) throw new VesselSessionRefused("signer-unavailable");
          try { return await litVessel.faceProviders.lit(face); } finally { tellStanding(face); }
        },
        drop: async (face, why) => litVessel?.faceProviders.drop(face, why),
      },
      // The lock retires the lit vessel and its fold itself: its last session's close leaves no session to hear the floor.
      onLocked: () => retire(),
      onFloor: (s, floor) => statusTo(conns.get(s.sessionId), { floor }),
      ...(env.onAdmissionWaits ? { onAdmissionWaits: env.onAdmissionWaits } : {}),
      onDrop: (s, why) => {
        const conn = conns.get(s.sessionId);
        if (conn) conn.session = null;
        for (const [eventId, sender] of controlSenders) if (sender === conn) controlSenders.delete(eventId);
        // A HAND ASK ENDS WITH ITS TAB: no ceremony window stands to answer it, so its act refuses and the vessel moves on.
        for (const ask of conn?.door.pending() ?? []) if (ask.kind === "hand") conn!.door.refused(ask.askId, "glass-closed");
        for (const [binding, owner] of bindings) {
          if (owner !== s.sessionId) continue;
          bindings.delete(binding);
          try {
            if (litVessel && !litVessel.ports) console.warn("[vessel] binding close on session loss: vessel has no ports");
            else litVessel?.ports.close(binding);
          } catch (err) { console.warn("[vessel] binding close on session loss failed:", err); }
        }
        console.log(`[vessel] session ${s.sessionId.slice(0, 8)} closed (${why})`);
      },
    }));
    return house;
  };

  /**
   * A FOUNDING ASKED OVER A STANDING VESSEL: the vessel restands wearing the face it wore, under the asking tab's door, and
   * that light founds (`light`). An ask that names another roster than the store's moves nothing. A founding that refuses
   * leaves the vessel standing as it wore. Each refusal carries a code to the asking tab.
   */
  const foundStanding = async (conn: Conn, h: VesselHouse<BrowserVesselResult>): Promise<BrowserVesselResult> => {
    const asked = foundings.get(conn)?.foundFace;
    const beside = typeof asked === "object" ? asked.beside : [];
    let recomposed = false;
    const worn = litVessel?.face ?? null;
    try {
      if (founder) throw new ConsoleRefused("face-founding-in-flight", "another tab's founding lights this vessel now: ask again once it stands");
      founder = conn;
      const standing = await readBrowserVesselFaces(idbName);
      if (beside.length !== standing.length || !beside.every((face) => standing.includes(face))) throw new ConsoleRefused("face-not-founded", "the faces standing in this browser moved since this ask: ask again");
      recomposed = true;
      const result = await h.recompose(worn);
      if ((await readBrowserVesselFaces(idbName)).length === standing.length) throw new ConsoleRefused("face-not-founded", "the vessel stood again and made no face");
      return result;
    } catch (err) {
      // The failed light left the house at its floor with every key held: the vessel restands as it wore.
      if (recomposed && h.floor() === "floor") {
        foundings.delete(conn);
        await h.recompose(worn).catch((again: unknown) => console.warn("[vessel] the vessel did not stand again after a refused founding:", again));
      }
      throw err;
    } finally {
      foundings.delete(conn);
      if (founder === conn) founder = null;
    }
  };

  /** One session's admission: its own unlock through its own ceremony door, then the lit vessel's public readings. */
  const admitSession = async (conn: Conn, h: VesselHouse<BrowserVesselResult>, session: VesselSession): Promise<BrowserVesselResult> => {
    let result: BrowserVesselResult;
    try {
      result = await h.admit(session.sessionId, { ask: askCustodyOf(conn, "boot") });
    } catch (err) {
      const refusal = err instanceof VesselSessionRefused ? err.refusal : null;
      const reading = refusal === "admission-declined" ? "declined" : refusal === "no-slot-opens" ? "no-slot-opens" : refusal === "custody-unreadable" ? "unreadable" : null;
      if (reading) {
        statusTo(conn, { custody: reading });
        conn.post({ t: "ended", why: `this browser's vessel stays locked (${reading})`, stage: "custody" });
      } else {
        conn.post({ t: "ended", why: `boot failed: ${err instanceof Error ? err.message : String(err)}`, stage: "open", ...(refusal ? { refusal } : {}) });
      }
      throw err;
    }
    // A FOUNDING THIS TAB ASKED THAT ITS OWN ADMISSION LIT NOTHING FOR: the house stood already, so it lands here.
    if (foundings.has(conn)) {
      try { result = await foundStanding(conn, h); } catch (err) {
        const refusal = (err as { refusal?: unknown } | null)?.refusal;
        conn.post({ t: "ended", why: `no face was founded: ${err instanceof Error ? err.message : String(err)}`, stage: "open", refusal: typeof refusal === "string" ? refusal : "face-not-founded" });
        throw err;
      }
    }
    statusTo(conn, { custody: session.admittedBy ? BOOT_READING[session.admittedBy] : "held", ...(session.face ? { face: session.face } : {}) });
    statusTo(conn, vesselStatus(result));
    // THE CANON THIS VESSEL STANDS ON, and the floor that waits where its seeding peer offers another: the page shows both.
    void result.canonStanding?.().then((canon) => statusTo(conn, { canon }), () => { /* a standing that does not read says nothing; the boot's own line names the offer */ });
    // A LATE SESSION MISSED THE FRAMES ALREADY SENT: the shown surface's folded frame reaches it over its own port alone,
    // under the epoch the other sessions act under. The vessel repaints nothing, so no other session's act goes stale.
    if (litVessel && litBy !== session.sessionId && wearsLitFace(conn)) {
      const shown = litVessel.activeSurface();
      for (const frame of shownFrames.values()) if (frame.surface === shown) conn.post({ t: "frame", frame });
    }
    // A SESSION ADMITTED BESIDE THE WORN FACE, its face's provider already standing, hears where it stands.
    if (session.face && litVessel?.litFaces().includes(session.face)) tellStanding(session.face);
    void seedRestOf(idbName, session.face).then((s) => statusTo(conn, s), () => { /* an unreadable slot reads its own refusal elsewhere */ });
    return result;
  };

  /** The tree an earlier request bound for `face` opens by this session's own unlock; no tree means no join waits here. */
  const openJoinee = async (conn: Conn, h: VesselHouse<BrowserVesselResult>, s: VesselSession, face: string): Promise<void> => {
    if (!(await h.openJoinee(s.sessionId, face, askCustodyOf(conn, "fleet-join")))) throw new BrowserFleetJoinRefused("join-absent", "no fleet join waits for that face in this browser; carry an offer here first.");
  };

  /**
   * THE FLEET JOIN ACTS AS THE SESSION'S OWN FACE, under its fence: the house stands the joinee face (the face the session
   * wears, a new one whose first slot binds by this session's own route, or one an unfinished join bound here, by this session's
   * own unlock; any other face refuses `face-not-worn` before an ask or a write), then every custody act of the join runs as that
   * face under the session's fence, and the keys it seats drop with the session. Abandoning opens no face. Each act tells every page what waits.
   */
  const join = {
    offer: async (conn: Conn, h: VesselHouse<BrowserVesselResult>, s: VesselSession, text: string): Promise<unknown> => {
      const offer = JSON.parse(text) as unknown;
      const group = (offer as { personaGroup?: unknown } | null)?.personaGroup;
      if (typeof group !== "string" || group.length === 0) throw new Error("the offer names no face; a fleet join joins one PersonaGroup");
      await h.joinFace(s.sessionId, group, askCustodyOf(conn, "fleet-join"));
      const request = await h.faceAct(s.sessionId, group, () => browserFleetJoinRequest({ offer, idbName, ward: { route: askWardOf(conn) } }));
      await tellJoins();
      return { kind: "request", text: JSON.stringify(request, null, 2) };
    },
    answer: async (conn: Conn, h: VesselHouse<BrowserVesselResult>, s: VesselSession, text: string): Promise<unknown> => {
      const answer = JSON.parse(text) as unknown;
      const group = (answer as { personaGroup?: unknown } | null)?.personaGroup;
      if (typeof group !== "string" || group.length === 0) throw new Error("the answer names no face; a fleet join lands one PersonaGroup");
      await openJoinee(conn, h, s, group);
      const { admit } = await h.faceAct(s.sessionId, group, () => browserFleetJoinLand({ answer, idbName }));
      await tellJoins();
      return { kind: "landed", signerDid: admit.signerDid, face: admit.personaGroupId };
    },
    /** Leaving asks no secret. It waits for a standing vessel, so no light finishes the same join beneath it, and a later light finds no act to finish. */
    abandon: async (h: VesselHouse<BrowserVesselResult>, s: VesselSession, face: string): Promise<unknown> => {
      h.require(s.sessionId);
      if (firstBoot?.finishJoin === face) { const { finishJoin: _left, ...rest } = firstBoot; firstBoot = rest; }
      const stands = (await readBrowserVesselFaces(idbName)).includes(face);
      if (!(await browserFleetJoinAbandon(idbName, face, { stands }))) throw new BrowserFleetJoinRefused("join-absent", "no fleet join waits for that face in this browser.");
      await tellJoins();
      return { kind: "abandoned", face };
    },
  };

  /** Connect one page port: its `hello` opens a session; the caller feeds every page message, in order, to `receive`. */
  const connect = (scope: VesselScope): { receive(msg: PageToVessel): void; lost(why: string): void } => {
      const post = (msg: VesselToPage, transfer: Transferable[] = []): void => scope.postMessage(msg, transfer);
      const conn: Conn = { post, door: standCeremonyDoor(post, () => keeperSeatOf(idbName)), session: null };
      let admitted: Promise<{ h: VesselHouse<BrowserVesselResult>; s: VesselSession }> | null = null;
      let helloed = false;
      /** The seat grants this connection waits on, by call, each under its board name: the person's end (the board's
       *  `vessel end seat <n>`, or the fleet door's `fleet-root:seat-end`) or the connection's loss aborts each. */
      const seatWaits = new Map<string, { readonly name: string; readonly abandon: AbortController }>();

      /** This session's lit vessel, once its own admission stands; refused by name otherwise. */
      const vessel = async (): Promise<BrowserVesselResult> => {
        if (!admitted) throw new VesselSessionRefused("session-unadmitted");
        const { h, s } = await admitted.catch(() => { throw new VesselSessionRefused("session-unadmitted"); });
        return h.require(s.sessionId);
      };
      /** The lit vessel for an act on its surface: a session admitted for another face reaches none of it (`face-not-worn`). */
      const litFaceVessel = async (): Promise<BrowserVesselResult> => {
        const v = await vessel();
        if (!wearsLitFace(conn)) throw new VesselSessionRefused("face-not-worn");
        return v;
      };
      /** The lit vessel for this session's ports: a session of any face the vessel serves lit reaches them; a dark face's refuses `face-dark`. */
      const litSetVessel = async (): Promise<BrowserVesselResult> => {
        const v = await vessel();
        if (!servesLitFace(conn)) throw new VesselSessionRefused("face-dark");
        return v;
      };
      /** This session's house and record, once its own admission stands and its vessel stands lit. */
      const own = async (): Promise<{ h: VesselHouse<BrowserVesselResult>; s: VesselSession }> => {
        await vessel();
        return admitted!.catch(() => { throw new VesselSessionRefused("session-unadmitted"); });
      };
      // ── leaf-fleet (Leaf-Wright): the root holder's door over the lit vessel (`browser-fleet-root`) ──
      const fleetRoot = async (asker: Conn) => {
        const v = await litFaceVessel();
        return browserFleetRootDoor({
          idbName, repo: v.repo, kelIsland: v.kelIsland, askWard: (act) => askWardOf(asker)(act),
          extraDocs: async () => [(await openBrowserSecretHome(idbName, v.repo).catch(() => null))?.handle.doc()],
        });
      };
      // ── /leaf-fleet ──
      const reply = (callId: string, work: () => Promise<unknown>): void => {
        void work().then((value) => post({ t: "reply", callId, ok: true, value }), (err: unknown) => post({ t: "reply", callId, ok: false, error: errorOf(err) }));
      };
      const refusedQuietly = (what: string) => (err: unknown): void => { console.warn(`[vessel] ${what} refused:`, err instanceof Error ? err.message : err); };

      const hello = async (msg: Extract<PageToVessel, { t: "hello" }>): Promise<void> => {
        // TWO BUILDS, ONE STORE (a deploy left this tab's page on another message table): the hello refuses by name before any
        // house stands or any session opens, and its words carry the cure.
        const skew = protocolSkew(msg.protocol);
        if (skew) { post({ t: "ended", why: skew.why, stage: "open", refusal: skew.refusal }); return; }
        // EVERY FACE WEARS A PET NAME A PERSON GAVE IT: a founding ask that carries none refuses here, before any house stands.
        if (msg.boot.foundFace && !(typeof msg.boot.faceName === "string" && msg.boot.faceName.trim() !== "")) {
          post({ t: "ended", why: "no face was founded: a face needs a pet name, and this ask carried none", stage: "open", refusal: "face-needs-a-pet-name" });
          return;
        }
        const { foundFace, faceName, ...shared } = msg.boot;
        if (foundFace) foundings.set(conn, { foundFace, ...(faceName ? { faceName } : {}) });
        let h: VesselHouse<BrowserVesselResult>;
        try { h = await houseFor(shared); } catch (err) {
          const refusal = err instanceof VesselSessionRefused ? err.refusal : undefined;
          post({ t: "ended", why: `this vessel worker cannot own the store: ${err instanceof Error ? err.message : String(err)}`, stage: "open", ...(refusal ? { refusal } : {}) });
          return;
        }
        let refused: string | undefined;
        let s: VesselSession;
        // THE FACE THE TAB SELECTED; where it names none, the face the vessel stands lit (or lights) wearing, else the one the store
        // names: a hint, which the face's own unlock decides.
        let face: string | null = typeof msg.face === "string" && msg.face.length > 0 ? msg.face : litVessel?.face ?? lightingFace;
        if (face === null) {
          const faces = await readBrowserVesselFaces(idbName);
          face = faces.length > 1 ? await rememberedFace(faces) : faces[0] ?? null;
        }
        try { s = h.open({ tabId: msg.tabSession, face, ...(msg.resume ? { resume: msg.resume } : {}) }); } catch (err) {
          if (err instanceof VesselSessionRefused && err.refusal !== "stale-owner-epoch" && err.refusal !== "unknown-session") {
            post({ t: "ended", why: `this session's face refuses: ${err.message}`, stage: "open", refusal: err.refusal });
            return;
          }
          // NO TAB TRUSTS AN EARLIER GREETING: the stale one refuses by name, and the tab opens afresh and asks again.
          refused = err instanceof VesselSessionRefused ? err.refusal : String(err);
          s = h.open({ tabId: msg.tabSession, face });
        }
        conn.session = s;
        conns.set(s.sessionId, conn);
        post({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: s.ownerEpoch, sessionId: s.sessionId, lifetimeLock: sessionLifetimeLock(s.sessionId), ...(refused ? { refused } : {}) });
        statusTo(conn, { floor: h.floor() });
        void tellJoins(conn).catch(refusedQuietly("the reading of waiting joins"));
        // A tab arriving while waits stand reads them at once; each later move reaches it with every other connection.
        const standing = waits.standing();
        if (standing.length) post({ t: "waits", waits: standing });
        admitted = admitSession(conn, h, s).then(() => ({ h, s }));
        admitted.catch(() => { /* named to the page already */ });
      };

      const close = (why: string): void => {
        for (const { abandon } of seatWaits.values()) abandon.abort();
        const s = conn.session;
        if (!s) return;
        void (house ?? Promise.reject(new Error("no house"))).then((h) => h.close(s.sessionId, why)).catch(refusedQuietly("the session's close"));
      };

      return {
        lost: close,
        receive(msg: PageToVessel): void {
          switch (msg.t) {
            case "hello":
              if (helloed) return;
              helloed = true;
              void hello(msg).catch((err: unknown) => post({ t: "ended", why: `boot failed: ${err instanceof Error ? err.message : String(err)}`, stage: "open" }));
              return;
            case "session:armed": {
              const s = conn.session;
              if (s && s.sessionId === msg.sessionId) void house?.then((h) => h.watch(s.sessionId, sessionLifetimeLock(s.sessionId)));
              return;
            }
            case "pong": return;
            case "port:want": {
              if (!conn.session) { post({ t: "port:minted", wantId: msg.wantId, refused: "session-unadmitted" }); return; }
              const { port1, port2 } = new MessageChannel();
              const c = connect({ postMessage: (m, t = []) => port1.postMessage(m, t) });
              port1.onmessage = (e: MessageEvent<PageToVessel>) => c.receive(e.data);
              // The minted connection hears its tab go by its port close where fired, its page:life pagehide, and its lifetime lock.
              port1.addEventListener("close", () => c.lost("port-closed"));
              post({ t: "port:minted", wantId: msg.wantId, port: port2 }, [port2]);
              return;
            }
            case "ceremony:port": conn.door.port(msg.askId, msg.port); return;
            case "ceremony:refused": conn.door.refused(msg.askId, msg.refusal); return;
            case "page:life":
              for (const listener of lifeListeners) listener(msg.life);
              // A LEAVING PAGE CLOSES ITS SESSION; the face's last one runs the lock. A hidden page keeps its session.
              if (msg.life === "pagehide") close("pagehide");
              return;
            case "control-event": {
              const sessionId = conn.session?.sessionId;
              const eventId = msg.ev.eventId;
              // AN EVENTID NAMES ONE PENDING ACT: a second event under it would take the first one's result. The resend draws a
              // named, causal reply instead (dreamdom-port-contract #/retry-law): the act still waits here, so the page's retry
              // bound counts that send as acknowledged. The act holds its id from the moment it arrives, before the lit vessel
              // answers, so a resend that lands while the first send still waits on the light reads it pending too.
              if (controlSenders.has(eventId)) { conn.post({ t: "control-pending", surface: msg.surface, eventId }); return; }
              controlSenders.set(eventId, conn);
              const release = (): void => { if (controlSenders.get(eventId) === conn) controlSenders.delete(eventId); };
              void litFaceVessel().then((v) => {
                if (!sessionId || conn.session?.sessionId !== sessionId) throw new VesselSessionRefused("session-unadmitted");
                v.sendControlEvent(msg.surface, msg.ev);
              }).catch((err: unknown) => { release(); refusedQuietly("a control event")(err); });
              return;
            }
            case "relay-connect": void litFaceVessel().then(v => v.reconnect()).catch(refusedQuietly("a relay connect")); return;
            case "set-surface": void litFaceVessel().then((v) => v.setActiveSurface(msg.surface)).catch(refusedQuietly("a surface switch")); return;
            case "port:place": {
              const sessionId = conn.session?.sessionId;
              const refuse = (reason: string): void => {
                const m = msg.msg as { type?: unknown; portId?: unknown } | null;
                post({ t: "port:refused", binding: msg.binding, reason, opening: m?.type === "port:open",
                  ...(typeof m?.portId === "string" ? { portId: m.portId } : {}) });
              };
              if (bindings.has(msg.binding) && bindings.get(msg.binding) !== sessionId) { refuse("binding-not-owned"); return; }
              // ONE BINDING'S PLACEMENTS KEEP THEIR ORDER: an open first wakes its wiki, and a write sent behind it waits for that open.
              const turn: Promise<void> = (placing.get(msg.binding) ?? Promise.resolve()).then(litSetVessel).then(async (v) => {
                const admitted = (): void => { if (!sessionId || conn.session?.sessionId !== sessionId) throw new VesselSessionRefused("session-unadmitted"); };
                admitted();
                // THE DAEMON WIKI AND THE CALL BELONG TO THE WORN FACE: the daemon surface reaches the worn face's daemon wiki, and a
                // `call` from any surface runs in that daemon under the booted face. A call answers its own ask, so its page hears
                // the code on the call; every other placement on the daemon surface refuses on the port. A WRITE ON A NAMED WIKI would
                // land under the worn face's name, so it answers `port:written` with each title refused: the page keeps it owed and
                // opens its port no second time, and the answer names no title gone, so a refused delete stays owed too.
                const asked = readPortVesselMsg(msg.msg);
                const called = asked?.type === "port:ask" && asked.kind === "call" ? asked : null;
                const fenced = (): boolean => {
                  if (wearsLitFace(conn)) return false;
                  if (msg.surface !== DAEMON_SURFACE_ID && asked?.type === "port:write") {
                    const records = asked.records.map(({ title }) => ({ title, fields: { title }, refused: "face-not-worn" }));
                    post({ t: "port-msg", binding: msg.binding, islandKey: msg.surface, msg: mkPortWritten({ portId: asked.portId, records }) });
                    return true;
                  }
                  if (msg.surface !== DAEMON_SURFACE_ID && called === null) return false;
                  if (called === null) refuse("face-not-worn");
                  else post({ t: "port-msg", binding: msg.binding, islandKey: msg.surface, msg: mkPortAnswer({ portId: called.portId, askId: called.askId, status: "refused", reason: "face-not-worn" }) });
                  return true;
                };
                if (fenced()) return;
                if ((msg.msg as { type?: unknown } | null)?.type === "port:open") {
                  const cold = await v.ports.wake(msg.surface, msg.binding);
                  if (cold !== null) { refuse(cold); return; }
                  admitted();
                  if (fenced()) return;
                }
                const owner = bindings.get(msg.binding);
                if (owner && owner !== sessionId) { refuse("binding-not-owned"); return; }
                const recorded = !owner;
                if (recorded) bindings.set(msg.binding, sessionId!);
                // THE PRESS STANDS BEFORE ITS PLACEMENT, so the callback its write raises always finds it; a refused placement takes it back.
                const pressed = msg.surface === DAEMON_SURFACE_ID ? asksPressed(asked).map((key) => ({ key, conn })) : [];
                presses.push(...pressed);
                const unpress = (): void => { presses = presses.filter((p) => !pressed.includes(p)); };
                try {
                  const placed = v.ports.place(msg.surface, msg.binding, msg.msg);
                  if (!placed.ok) { if (recorded) bindings.delete(msg.binding); unpress(); refuse(placed.reason); }
                } catch (err) { if (recorded) bindings.delete(msg.binding); unpress(); throw err; }
              }).catch((err: unknown) => refuse(err instanceof VesselSessionRefused ? err.refusal : String(err)))
                .finally(() => { if (placing.get(msg.binding) === turn) placing.delete(msg.binding); });
              placing.set(msg.binding, turn);
              return;
            }
            case "port:close": {
              const sessionId = conn.session?.sessionId;
              if (!sessionId || bindings.get(msg.binding) !== sessionId) return;
              void vessel().then((v) => {
                if (bindings.get(msg.binding) !== sessionId) return;
                v.ports.close(msg.binding);
                bindings.delete(msg.binding);
              }).catch(refusedQuietly("a port close"));
              return;
            }
            case "read:mirror-inputs": reply(msg.callId, async () => (await litFaceVessel()).mirrorInputs(msg.surface)); return;
            case "open-wiki": reply(msg.callId, async () => (await litFaceVessel()).openWiki(msg.surface)); return;
            case "read:address": reply(msg.callId, async () => (await litFaceVessel()).readAddress(msg.address)); return;
            case "read:floor": reply(msg.callId, async () => (await vessel()).readFloor(msg.baseUrl)); return;
            case "join:offer": reply(msg.callId, async () => { const { h, s } = await own(); return join.offer(conn, h, s, msg.text); }); return;
            case "join:answer": reply(msg.callId, async () => { const { h, s } = await own(); return join.answer(conn, h, s, msg.text); }); return;
            case "join:abandon": reply(msg.callId, async () => { const { h, s } = await own(); return join.abandon(h, s, msg.face); }); return;
            // ── leaf-fleet (Leaf-Wright): the root holder's half. The ward ask rides this connection's ceremony door, once per answer. ──
            case "fleet-root:faces": reply(msg.callId, async () => ({ kind: "faces", faces: await (await fleetRoot(conn)).faces() })); return;
            case "fleet-root:offer": reply(msg.callId, async () => ({ kind: "offer", text: JSON.stringify(await (await fleetRoot(conn)).offer(msg.personaGroup), null, 2) })); return;
            case "fleet-root:answer": reply(msg.callId, async () => {
              const { h, s } = await own();
              const answer = await h.faceAct(s.sessionId, msg.personaGroup, async () => (await fleetRoot(conn)).answer(msg.personaGroup, JSON.parse(msg.text) as unknown));
              return { kind: "answer", text: JSON.stringify(answer) };
            }); return;
            case "fleet-root:seat": {
              // THE GRANT WAITS ON THE INTENT DOOR, and a person may end that wait (clockless pattern P): the page's end, or this
              // connection's loss, aborts it and the call answers `seat-grant-abandoned` by name. No clock ends it.
              const abandon = new AbortController();
              const name = String(++seatSeq);
              seatWaits.set(msg.callId, { name, abandon });
              seatGrants.set(name, abandon);
              waits.moved();
              reply(msg.callId, async () => {
                try { const v = await litFaceVessel(); return { kind: "seat-grant", text: JSON.stringify(await browserSeatGrant({ idbName, repo: v.repo, request: JSON.parse(msg.text) as unknown, signal: abandon.signal })) }; }
                finally { seatWaits.delete(msg.callId); seatGrants.delete(name); waits.moved(); }
              });
              return;
            }
            case "fleet-root:seat-end": seatWaits.get(msg.callId)?.abandon.abort(); return;
            case "fleet-seat:faces": reply(msg.callId, async () => ({ kind: "faces", faces: await browserJoinedFaces(idbName) })); return;
            case "fleet-seat:request": reply(msg.callId, async () => { const v = await vessel(); return { kind: "seat-request", text: JSON.stringify(await browserSeatRequest({ idbName, repo: v.repo, personaGroup: msg.personaGroup })) }; }); return;
            case "fleet-seat:land": reply(msg.callId, async () => { const v = await vessel(); const face = (await browserSeatGrantLand({ idbName, repo: v.repo, grant: JSON.parse(msg.text) as unknown, ground: v.seatGround() })).personaGroup;
              // THE SEAT READS ITS GRANT AT THE NEXT BOOT: the kept grant lifts the face at this browser's place (its session stands only at
              // boot, so the page re-enters it), and the daemon island's seat finds the grant at its first pass.
              return { kind: "seat-kept", face }; }); return;
            case "fleet-seat:working-layer": reply(msg.callId, async () => {
              const v = await vessel();
              const slug = slugFromUri(v.activeWikiId);
              const bagId = wikiSlotUri(slug, "working");
              const documentId = v.store.hasBag(bagId) ? mountedDocumentId(v.store.storeForBag(bagId)) : null;
              return { kind: "working-layer", slug, bagId, documentUrl: documentId ? `automerge:${documentId}` : null };
            }); return;
            // ── /leaf-fleet ──
            case "verb":
              // THE CONSOLE DOOR: the vessel's own table, read as the house stands at this call. It waits on no admission.
              reply(msg.callId, async () => {
                if (!Array.isArray(msg.argv) || !msg.argv.every((word) => typeof word === "string")) throw new ConsoleRefused("usage", "a verb crosses as its argv path, one word per string");
                const faceOrdinals = firstBoot ? (await indexDigests()).flatMap((d, i) => (d === null ? [] : [i])) : [];
                return standConsoleVerbs(() => vesselConsoleLines({
                  idbName: () => firstBoot ? idbName : null,
                  house: async () => house ? house.catch(() => null) : null,
                  session: () => conn.session,
                  lit: () => litVessel,
                  wearsLit: () => wearsLitFace(conn),
                  asks: () => conn.door.pending(),
                  relayUrl: () => firstBoot?.relayUrl ?? null,
                  waits,
                  seedRest: (face) => seedRestOf(idbName, face),
                  readFace: typeof msg.readFace === "string" ? msg.readFace : "",
                  canonTake: async () => {
                    const lit = litVessel;
                    if (!lit) throw new ConsoleRefused("floor-vessel-unlit", "this tab lit no vessel: the take rests in the place's daemon document, which the lit vessel writes");
                    const standing = await lit.canonStanding();
                    return canonMoveOf(conn, lit, standing.waiting ?? standing.taken, () => lit.takeCanon(), () => lit.leaveCanon());
                  },
                  canonBack: async () => {
                    const lit = litVessel;
                    if (!lit) throw new ConsoleRefused("floor-vessel-unlit", "this tab lit no vessel: the take rests in the place's daemon document, which the lit vessel writes");
                    return canonMoveOf(conn, lit, (await lit.canonStanding()).left, () => lit.leaveCanon());
                  },
                  ...(keeperSeatOf(idbName) ? { floorAccept: floorAcceptOf(conn, typeof msg.readFace === "string" ? msg.readFace : ""), rekey: rekeyOf(conn) } : {}),
                  faceOrdinals,
                  ...(firstBoot ? { faces: () => facesFor(conn), choose: (ordinal: number) => chooseFace(conn, ordinal) } : {}),
                  wear: (ordinal, yes) => (wearsLitFace(conn) || servesLitFace(conn) ? wearOf(ordinal, yes) : Promise.reject(new ConsoleRefused("floor-vessel-unlit", "this tab's session serves no lit face, so it turns none"))),
                })).run(msg.argv);
              });
              return;
            case "walk:restart":
              // A harness-only door, compiled out of every default build.
              if (!(typeof __LAR_WALK_DOOR__ !== "undefined" && __LAR_WALK_DOOR__)) { post({ t: "reply", callId: msg.callId, ok: false, error: { name: "Error", message: "walk-door-absent" } }); return; }
              reply(msg.callId, async () => { const v = await vessel(); return { ...(await v.restartDaemonIsland(msg.reason)), leg: await v.daemon.syncLegReady() }; });
              return;
            case "walk:end":
              // A harness-only door, compiled out of every default build: the vessel's own `ended` word leaves by its own post, so
              // a walk reads what the page does when its vessel ends.
              if (!(typeof __LAR_WALK_DOOR__ !== "undefined" && __LAR_WALK_DOOR__)) return;
              post({ t: "ended", why: msg.why, stage: "open" });
              return;
            case "walk:ward":
              // A harness-only door, compiled out of every default build: one ward act over the founding face's root, its
              // passphrase asked through the ceremony exactly as the promote board's acts ask it.
              if (!(typeof __LAR_WALK_DOOR__ !== "undefined" && __LAR_WALK_DOOR__)) { post({ t: "reply", callId: msg.callId, ok: false, error: { name: "Error", message: "walk-door-absent" } }); return; }
              reply(msg.callId, async () => {
                await vessel();
                // A ward act signs as the face this session wears by its own unlock, never the vessel's by inheritance.
                const face = conn.session?.face ?? null;
                if (face === null) throw new VesselSessionRefused("session-faceless");
                // The face's root rests under its ward at the founding handle (h0), the one face a founding wears.
                return browserWardSign(idbName, 0, await askWardOf(conn)("a walk ward act"), msg.bytes);
              });
              return;
          }
        },
      };
  };
  return { connect };
}

/** Serve one page: the caller feeds every page message, in order, to the returned `receive`. */
export function serveVessel(scope: VesselScope, env: VesselHostEnv = {}): { receive(msg: PageToVessel): void } {
  return standVesselHost(env).connect(scope);
}
