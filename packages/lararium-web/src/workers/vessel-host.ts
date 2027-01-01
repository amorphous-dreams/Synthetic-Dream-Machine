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
 * budget) runs the lock and the vessel returns to its floor. Surface traffic (phases and coherence) reaches every
 * admitted session wearing the lit vessel's face over its own port. Port traffic rides its binding
 * to its opening session alone; another session's place refuses `binding-not-owned`. Session loss closes only its own bindings.
 * INBOUND SURFACE ACTS WEAR THEIR SESSION'S FACE: a surface switch, a port and an address read each reach the
 * surface of the face its session wears (`FaceSurface`), and a session of a dark face refuses `face-dark`.
 *
 * A PAGE SAYS WHICH TAB ASKED (lar:///ha.ka.ba/course/a-page-says-which-tab-asked): the wiki a daemon surface button presses in
 * names its session with the ask, and the vessel holds that connection until its callback for the ask (rekey, wear, hand
 * act) takes it. That tab alone hears the answer. An ask no session named, one whose tab left, or one two tabs hold at once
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
import { askForBackup } from "./backup-ask.js";
import { askToEndDevice } from "./lost-device-ask.js";
import { deviceNamed, endLostDevice, listedDevices, nameDevice, type CardKeys, type DevicesHere } from "@lararium/keyhive/lost-device";
import { CarriedSeatRefused } from "@lararium/keyhive";
import {
  openBrowserVessel, readBrowserCustody, readBrowserSeedWrap,
  readBrowserCustodyPasskeys, readFaceCustodyPasskeys, browserWardSign,
  backUpBrowserFace, browserFaceDevices, returnBrowserFace, browserFleetRootDoor, openBrowserSecretHome, browserSeatGrant, browserSeatRequest, browserSeatGrantLand, browserJoinedFaces,
  browserFleetJoinRequest, browserFleetJoinLand, browserFleetJoinKept, browserFleetJoinName, browserFleetJoinsWaiting, browserFleetJoinAbandon, BrowserFleetJoinRefused,
  DAEMON_SURFACE_ID, standVesselHouse, sessionLifetimeLock, VesselSessionRefused, keptOverlays, readBrowserVesselFaces, readFaceIndexEntries, faceGroupDigest, wardAskWords, makeBrowserPersonaPetnameStore, dialBrowserKeeper, isKeeperRoute, keeperSeatOf, buildTakeAct, floorAdmitAct, FLOOR_ACCEPT_ACT, VAULT_REKEY_ACT, type WardRoute, type HandPass, type KeeperSeat, type KeeperRoute, type BrowserKeeperClient,
  type BrowserVesselResult, type FaceSurface, type SessionFace, type CustodyAnswer, type CustodyAsk, type HouseAsk, type PageLife, type VesselHouse, type VesselSession, type LockHost, type WardAskKind,
} from "@lararium/browser";
import type { FaceStandingHere } from "@lararium/mesh/face-card";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { slugFromUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { protocolSkew, VESSEL_PROTOCOL } from "../vessel-protocol.js";
import type { FaceDevicesReply, PageToVessel, SeedRest, VesselBoot, VesselError, VesselStatus, VesselToPage } from "../vessel-protocol.js";
import { CeremonyRefused, standCeremonyDoor } from "./ceremony-door.js";
import { ceremonyFaceCard } from "./face-card.js";
import { ceremonyPlaceCard, PlaceCardRefused } from "./place-card.js";
import { ConsoleRefused, standConsoleVerbs } from "../console-verbs.js";
import { waitingImage } from "../kept-build.js";
import { vesselConsoleLines } from "./console-lines.js";
import { waitBoard } from "@lararium/mesh/nalu";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { handRefusalCodeOf, handStatePainter, runGlassHand, type GlassHandAsk, type GlassHandDeps } from "./glass-hand.js";
import { dialRoad, seatGrantRoad, teardownRoad, type TeardownWait } from "./vessel-waits.js";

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
const BOOT_READING = { unlock: "opens", "bind-first": "bound", clear: "clear", held: "held" } as const;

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
  /** The faces whose landed join waits here on their own boot, off the store at each telling (`tellJoins`): a session that wears one
   *  stands the vessel on the kept answer. */
  let joinsLanded: ReadonlySet<string> = new Set();
  let idbName = "lares:vessel";
  let lighting: Conn | null = null;
  /** The face the light in flight wears; null where none runs, and where it lights faceless. */
  let lightingFace: string | null = null;
  /** THE TEARDOWN WAIT A PERSON MAY END: the step a failed boot's (or a closing vessel's) teardown waits on, named with its
   *  blocker; the board's `teardown`. Null while no teardown waits. */
  let teardownWait: TeardownWait | null = null;
  /** THE DAEMON ISLAND A PERSON MAY END (sol-deep B-H4/H5): the board's `island` while it waits. Null before a boot opens one. */
  /** The seat grants waiting on the intent door, by the host's own name for each (every connection's): the board's `seat/<n>`. */
  const seatGrants = new Map<string, AbortController>();
  let seatSeq = 0;
  /** THE ONE WAIT BOARD (`@lararium/mesh/nalu` waits.ts): every wait a person may end stands here, read by the console's
   *  `vessel end <wait>` and `vessel read`, and told to every connection's glass (`waits`) each time the standing moves. */
  const waits = waitBoard((err) => console.error("[vessel] a wait road failed", err));
  waits.stand(teardownRoad(() => teardownWait));
  waits.stand(() => litVessel?.pool.waitRoad() ?? []);
  // A face plane no source has synced yet stands as `plane/<bag>` until a peer's sync lands it (`open-vessel-core` `mountUnsynced`).
  waits.stand(() => [...(litVessel?.planeWaits() ?? [])]);
  waits.stand(seatGrantRoad(() => seatGrants));
  waits.stand(dialRoad(() => litVessel ? { connecting: litVessel.connectionState.getSnapshot().status === "connecting", redial: () => litVessel?.reconnect() } : null));
  waits.onMoved((standing) => { for (const conn of conns.values()) conn.post({ t: "waits", waits: standing }); });
  /** The lit vessel's pool, heard by the board while it stands. */
  let offPoolWaits: (() => void) | null = null;
  const bindings = new Map<string, string>();
  /** The last placement each binding still waits on (`port:place`). */
  const placing = new Map<string, Promise<void>>();
  /** THE PRESSES THAT WAIT: each ask that named a tab's session, until the callback for that ask takes it.
   *  A closed tab's press stays, so its own ask takes it and reaches nobody. */
  let presses: Array<{ readonly key: string; readonly conn: Conn; readonly face: SessionFace }> = [];
  /** One ask's name: its verb and args, as the summon writes them and the vessel's callback hands them back. */
  const askKey = (verb: string, args: Record<string, unknown> = {}): string =>
    JSON.stringify([verb, Object.entries(args).map(([k, v]) => [k, String(v)]).sort()]);
  /** Remember whose tab pressed. A tab's later press of the same ask takes the place of its earlier one. */
  const pressedBy = (conn: Conn, face: SessionFace, key: string): void => { presses = [...presses.filter((p) => p.conn !== conn || p.key !== key), { key, conn, face }]; };
  /** THE TAB THAT ASKED, taken once: the one connection holding a press of this ask whose session wears `pressed`, the face whose
   *  own surface raised it, while that face stands lit. Two connections holding one name it for neither, and both presses leave.
   *  Another face's press of the same ask stays with its own. */
  const askingTab = (key: string, pressed: SessionFace): Conn | null => {
    const held = presses.filter((p) => p.key === key && p.face === pressed);
    const first = held[0];
    if (!first) return null;
    const alone = held.every((p) => p.conn === first.conn);
    presses = presses.filter((p) => (alone ? p !== first : !held.includes(p)));
    return alone && servesLitFace(first.conn) ? first.conn : null;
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
    lightNow = null; litVessel = null; presses = [];
    offPoolWaits?.(); offPoolWaits = null; waits.moved();
    const end = endConnection;
    endConnection = null;
    end?.();
  };

  /** A session of the face the vessel booted, whose island holds the place's own acts (the floor accept, the fleet root's door). */
  const wearsLitFace = (conn: Conn): boolean =>
    litVessel !== null && conn.session?.admission === "admitted" && conn.session.face === litVessel.face;
  // A SESSION OF ANY LIT FACE stands on that face's own surface (`FaceSurface`): its daemon wiki, its ports, its frames. A vessel that
  // wears no face lists none lit, and its own faceless session stands its glass on the floor all the same.
  const servesLitFace = (conn: Conn): boolean =>
    wearsLitFace(conn) || (litVessel !== null && conn.session?.admission === "admitted" && typeof conn.session.face === "string" && litVessel.litFaces().includes(conn.session.face));
  /** The boot's own words: the tab that lights hears them, then the booted face's sessions. */
  const surfaceFanout = (msg: VesselToPage): void => {
    if (!litVessel) { lighting?.post(msg); return; }
    for (const conn of conns.values()) if (wearsLitFace(conn)) conn.post(msg);
  };
  /** One surface's words reach the sessions of the faces it speaks to, and no other face's tab. */
  const faceFanout = (faces: readonly SessionFace[], msg: VesselToPage): void => {
    if (!litVessel) { lighting?.post(msg); return; }
    for (const conn of conns.values()) if (servesLitFace(conn) && faces.includes(conn.session!.face)) conn.post(msg);
  };
  const statusTo = (conn: Conn | undefined, s: VesselStatus): void => conn?.post({ t: "status", status: s });
  /** The sessions told their face stands dark here: each hears it once. */
  const dark = new WeakSet<Conn>();
  /** WHERE A FACE STANDS FOR ITS SESSIONS, read once that face's provider settles: lit, its tabs stand on their own surface, whichever
   *  face the vessel booted; dark, its tabs end by `face-not-worn`. */
  const tellStanding = (face: string): void => {
    const lit = litVessel;
    if (!lit || typeof lit.face !== "string") return;
    const stands = face === lit.face || lit.litFaces().includes(face);
    for (const conn of conns.values()) {
      if (conn.session?.admission !== "admitted" || conn.session.face !== face) continue;
      if (stands) { dark.delete(conn); continue; }
      if (dark.has(conn)) continue;
      dark.add(conn);
      conn.post({ t: "ended", why: "this tab's face stands dark in this browser's vessel", stage: "open", refusal: "face-not-worn" });
    }
  };

  const wordsOf = (question: CustodyAsk | HouseAsk | { readonly kind: "clear" }): string =>
    question.kind === "unlock" ? `attempt ${String(question.attempt)} of ${String(question.of)}${question.notes.length ? ` — ${question.notes.join("; ")}` : ""}${question.warning ? ` — ${question.warning}` : ""}` : "";
  /** One ask through a session's ceremony door. Where it names a face the index holds, the window calls that face by its pet name
   *  once the session stands admitted and the face lit, and by its short form (`face h<N>`, its ordinal here) until then: a boot
   *  window tells nobody at the glass whose faces rest locked here. No ask paints the PersonaGroup. */
  const askNamed = async (conn: Conn, spec: Parameters<Conn["door"]["ask"]>[0]) => {
    if (!spec.face) return conn.door.ask(spec);
    const at = (await indexDigests()).indexOf(await faceGroupDigest(spec.face));
    if (at < 0) return conn.door.ask(spec);
    const open = conn.session?.admission === "admitted" && litVessel?.litFaces().includes(spec.face) === true;
    const name = open ? await (await makeBrowserPersonaPetnameStore(idbName)).get(at) : undefined;
    return conn.door.ask({ ...spec, called: name ?? `face h${String(at)}` });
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
  const handPassOf = (conn: Conn) => async (act: string, words?: string): Promise<HandPass> => {
    const keeper = keeperSeatOf(idbName);
    if (!keeper) throw new ConsoleRefused("hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here");
    const route = await askNamed(conn, { kind: "hand", act, face: conn.session?.face ?? null,
      words: words ?? `Enter your passphrase to run one hand act: ${act}. It runs this act alone. A browser that binds no passphrase yet confirms by typing the act's words: ${act}` });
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

  /** `build take` AT THE GLASS: the pass names the one build that waits, and the keeper spends it by reading and admitting that build. */
  const buildTakeOf = (conn: Conn) => async (): Promise<unknown> => {
    const image = await waitingImage();
    if (image === null) throw new ConsoleRefused("no-build-waits", "no whole build waits in this browser");
    const pass = await handPassOf(conn)(buildTakeAct(image), `Newer code for this page waits. Enter your passphrase to let it hold your keys: build ${image.slice(0, 16)}. It admits this one build alone.`);
    return keeperAct<unknown>(keeperSeatOf(idbName)!, "bundle.admit", [pass.pass, image]);
  };

  /** `pulama admit` AT THE GLASS: the keeper names the build and the floor it read for this page, the pass names that one root whole,
   *  and the keeper spends it. A page whose hello refused runs this, then loads again. */
  const pulamaAdmitOf = (conn: Conn) => async (root: "build" | "floor"): Promise<unknown> => {
    const keeper = keeperSeatOf(idbName)!;
    const served = await keeperAct<{ image: string | null; floor: string | null }>(keeper, "roots.served", []);
    const named = root === "build" ? served.image : served.floor;
    if (named === null) throw new ConsoleRefused(root === "build" ? "pulama-image-unverified" : "pulama-floor-unverified", `the keeper read no ${root} for this page, so nothing stands here to admit`);
    const pass = await handPassOf(conn)(root === "build" ? buildTakeAct(named) : floorAdmitAct(named),
      `${root === "build" ? "This page runs code your keys do not know yet" : "This page mounts base pages your keys do not know yet; they take the place of the base pages this browser admitted for itself before"}. Enter your passphrase to admit ${root} ${named}. It admits this one alone.`);
    return keeperAct<unknown>(keeper, root === "build" ? "bundle.admit" : "floor.take", [pass.pass, named]);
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
  const glassRekey = async (pressed: SessionFace): Promise<unknown> => {
    const lit = litVessel;
    if (!lit) throw new ConsoleRefused("floor-vessel-unlit", "this tab lit no vessel");
    const { state, refused } = handStatePainter((args) => lit.paintPanel(pressed, "hand-state", args), VAULT_REKEY_ACT);
    const conn = askingTab(askKey("custody-rekey"), pressed);
    try {
      if (!conn) throw new ConsoleRefused("hand-no-glass", `no one tab wearing this face asked ${VAULT_REKEY_ACT}, so no ceremony window can take the password`);
      state("asking", `${VAULT_REKEY_ACT} waits on your current and new passphrase in the ceremony window`);
      const out = await rekeyOf(conn)();
      state("landed", `${VAULT_REKEY_ACT} landed: the new passphrase opens what the old one opened`);
      return out;
    } catch (err) { refused(err); return { refused: handRefusalCodeOf(err) }; }
  };

  /** The wear a daemon surface `<$button>` raised: the pressing tab alone loads again under the face, since it alone knows its waiting writes. */
  const glassWear = async (face: string, pressed: SessionFace): Promise<void> => {
    const conn = askingTab(askKey("persona-wear", { face }), pressed);
    if (conn) await turnTab(conn, face);
    else console.warn("[vessel] a wear reached no tab: no one tab wearing this face asked it");
  };

  const glassHand = async (ask: GlassHandAsk, pressed: SessionFace): Promise<void> => {
    const lit = litVessel;
    if (!lit) return;
    const conn = askingTab(askKey(ask.verb, ask.args), pressed);
    const surface = lit.surfaceOf(pressed);
    if (!surface) return;
    await runGlassHand(ask, {
      glass: conn !== null ? { pass: (act) => handPassOf(conn)(act) } : null,
      spend: (pass, act) => keeperAct(keeperSeatOf(idbName)!, "hand.spend", [pass, act]),
      run: (verb, args) => surface.proven(verb, args),
      paint: (args) => lit.paintPanel(pressed, "hand-state", args),
    });
  };

  const seedRestOf = async (idbName: string, face: string | null): Promise<{ seedRest: SeedRest; seedWrapClass?: string }> => {
    const custody = await readBrowserCustody(idbName);
    if (custody.reading === "sealed") return { seedRest: "wrapped-passphrase" };
    // THE UNBOUND VEIL SAYS SO: no face worn and no slot bound, so the vessel's key rests open.
    if (face === null) return { seedRest: "open-veil" };
    const wrap = await readBrowserSeedWrap(idbName, face);
    return wrap ? { seedRest: "wrapped-prf", seedWrapClass: wrap.keyClass } : { seedRest: "open" };
  };

  // WHAT THE PAGE DRAWS: a vessel that wears a face opens its page at home, on that face's daemon wiki; a faceless one opens it on
  // the wiki the vessel mounted. The session's face decides, never the surface a later summon moves, so a second tab opens at home too.
  const vesselStatus = (result: BrowserVesselResult, face: SessionFace): VesselStatus => ({
    vessel: { verifyingKey: result.identity.verifyingKey, did: didFromVerifyingKey(result.identity.verifyingKey), activeWikiId: result.face !== null ? DAEMON_SURFACE_ID : result.activeWikiId, ...(result.wikiAwaitsFace ? { wikiAwaits: result.wikiAwaitsFace.message } : {}), wikiDocUrl: result.wikiDocUrl, floorDocUrl: result.floorDocUrl },
    connection: result.connectionState.getSnapshot(),
  });

  /** Tell every page which fleet joins wait in this browser (`joins`), or `conn` alone at its hello. */
  const tellJoins = async (conn?: Conn): Promise<void> => {
    const joins = await browserFleetJoinsWaiting(idbName);
    joinsLanded = new Set(joins.filter((join) => join.waitsOn === "boot").map((join) => join.face));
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
    let admit: Awaited<ReturnType<typeof browserFleetJoinKept>> = null;
    let result: BrowserVesselResult;
    // The faces that stand before a founding beside them: the one this light adds is the one its tab turns to.
    const stood = typeof b.foundFace === "object" || (b.foundFace && founder) ? await readBrowserVesselFaces(b.idbName) : null;
    try {
    // A LANDED JOIN lights on the answer this browser kept under the face's own tree, which this session just opened.
    if (first.face !== null && joinsLanded.has(first.face)) admit = await browserFleetJoinKept(b.idbName, first.face);
    const joinName = admit ? await browserFleetJoinName(b.idbName, admit.personaGroupId) : null;
    if (admit) console.log("[vessel] the kept fleet-join answer lights this vessel: it JOINS an existing PersonaGroup.");
    result = await (env.openVessel ?? openBrowserVessel)({
      face: first.face,
      askCustody: askCustodyOf(conn, "vessel"),
      askWardRoute: askWardOf(conn),
      hostId: b.hostId,
      wikiId: b.wikiId,
      idbName: b.idbName,
      ...(b.genesisSeed ? { genesisSeed: b.genesisSeed, ...(b.genesisCasBaseUrl ? { genesisCasBaseUrl: b.genesisCasBaseUrl } : {}) } : {}),
      workerScriptUrl: new URL(b.workerScriptUrl),
      pageLife: (listener) => { lifeListeners.add(listener); return () => { lifeListeners.delete(listener); }; },
      onPhase: ofThisLight((phase) => surfaceFanout({ t: "phase", phase })),
      onTeardownWait: (wait) => { teardownWait = wait; waits.moved(); },
      onHome: ofThisLight((face) => faceFanout([face], { t: "home" })),
      onCoherence: ofThisLight((frame, faces) => faceFanout(faces, { t: "coherence", frame })),
      onPortMessage: ofThisLight((binding, islandKey, msg) => {
        const owner = bindings.get(binding);
        const target = owner ? conns.get(owner) : undefined;
        if (target && servesLitFace(target)) target.post({ t: "port-msg", binding, islandKey, msg });
      }),
      // THE FOUNDING'S PLACE CARD rides this session's ceremony door: the card shows in the ceremony document alone, and the
      // place KEL arms only once the person types it back.
      placeFoundingCard: ceremonyPlaceCard(conn.door),
      // THE FACE CARD rides the same door: a founding face grows its root and recovery key from it.
      faceCard: ceremonyFaceCard(conn.door, standingFaces),
      onPagePress: ofThisLight((session: string, verb: string, args: Record<string, unknown>) => {
        const conn = conns.get(session);
        if (conn) pressedBy(conn, conn.session?.face ?? null, askKey(verb, args));
      }),
      glassWear: ofThisLight((face: string, pressed: SessionFace) => { void glassWear(face, pressed); }),
      ...(keeperSeatOf(b.idbName) ? { glassHand: ofThisLight((ask: GlassHandAsk, pressed: SessionFace) => { void glassHand(ask, pressed); }), glassRekey } : {}),
      ...(b.relayUrl ? { relayUrl: b.relayUrl } : {}),
      ...(b.floorCard ? { floorCard: b.floorCard } : {}),
      ...(b.floorAnchor ? { floorAnchor: b.floorAnchor } : {}),
      ...(admit ? { admit, ...(joinName !== null ? { faceName: joinName } : {}) } : {}),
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
    // THE CONNECTION BELONGS TO THE VESSEL: every lit face's sessions hear it, while this light stands.
    const end = result.connectionState.subscribe(ofThisLight((connection) => { waits.moved(); for (const c of conns.values()) if (servesLitFace(c)) statusTo(c, { connection }); }));
    if (lightNow === mine) endConnection = end;
    else end();
    // A FOUNDING ASK RIDES ONE LIGHT: a later light (a wear's recompose) composes on the faces the store now holds and founds nothing again.
    foundings.delete(conn);
    if (turnTo === first.face) turnTo = null;
    // THE FOUNDING TAB HEARS WHICH FACE IT MADE: its session wears a face it kept, so it reloads under the new one. The founding
    // rests in the store first, since that load may end this worker.
    if (stood) {
      const made = (await readBrowserVesselFaces(b.idbName)).filter((face) => !stood.includes(face));
      if (made.length === 1 && made[0] !== first.face) { turnTo = made[0]!; await result.flush(); await turnTab(conn, made[0]!); }
    }
    return result;
  };

  /** The faces this browser's index holds, by ordinal (its join order here): each entry's group digest, null for a gap. */
  const indexDigests = async (): Promise<ReadonlyArray<string | null>> => (await readFaceIndexEntries(idbName)).map((entry) => entry?.group ?? null);
  /**
   * EVERY HELD FACE BY ORDINAL, for the faces pane (`vessel faces`), with no id: `mine` marks the face this connection's session
   * wears. `lit`, `worn` (the face the vessel booted) and `name` (each held face's pet name from this browser's own store) reach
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
  /** Each face this browser's boot record holds: a later face's card proves itself against them. */
  const standingFaces = async (): Promise<readonly FaceStandingHere[]> => Object.values(await keptOverlays(idbName));
  /** The keeper this host dialed for its store; null where the page seats none. */
  let keeperClient: BrowserKeeperClient | null = null;
  /** The face a person last chose through this host; null until a choice lands here. */
  let chosen: string | null = null;
  /** The faces whose light this vessel refused: a tab that names none passes them by, so letting a dark face go never lands back on it. */
  const refusedLight = new Set<string>();
  /**
   * THE FACE A HELLO WEARS where its tab names none and the store holds several (node's dial, `pulama-seat.ts`): the face a person
   * last chose on this device, which this host heard or the keeper's open answered (`KeeperMirror.worn`, the keeper's device-local
   * worn home), where the store still holds that face; else the face the vessel stands lit (or lights) wearing; else the lowest
   * face the index holds. A remembered face never refuses the hello, and one whose
   * light this vessel refused stands aside while another may open.
   */
  const rememberedFace = async (held: readonly string[]): Promise<string | null> => {
    const open = held.filter((f) => !refusedLight.has(f)), faces = open.length > 0 ? open : held;
    if (chosen !== null && faces.includes(chosen)) return chosen;
    const digests = await indexDigests();
    const byDigest = new Map(await Promise.all(faces.map(async (f) => [await faceGroupDigest(f), f] as const)));
    if (keeperClient) await keeperClient.opened;
    const worn = keeperClient?.mirror().worn;
    const at = worn !== undefined ? digests[worn] : undefined;
    const kept = at ? byDigest.get(at) : undefined;
    if (kept !== undefined) { console.log(`[vessel] the keeper remembers h${String(worn)} worn on this device; the hello wears it`); return kept; }
    const standing = litVessel?.face ?? lightingFace;
    if (standing !== null) return standing;
    for (const d of digests) { const f = d !== null ? byDigest.get(d) : undefined; if (f !== undefined) return f; }
    return faces[0] ?? null;
  };
  /**
   * A PERSON'S CHOICE OF FACE TURNS ONE TAB. The device remembers it first (`face.worn`, which the keeper's worn home writes), so a tab
   * that names no face opens under it; then the asking tab alone hears `wearNext` and loads again, where that face's own unlock admits
   * it, or its open keeper does. The vessel composes nothing, and no other tab hears.
   */
  const turnTab = async (conn: Conn, face: string): Promise<void> => {
    chosen = face;
    // THE TURN NEVER WAITS ON THE MEMORY OF IT: a face that stands turns its tab, and a device that could not note the choice says so.
    const forgets = (at: string, why: unknown): void => console.warn(`[vessel] this device keeps no memory of ${at} worn:`, why);
    const remember = async (): Promise<void> => {
      const ordinal = (await indexDigests()).indexOf(await faceGroupDigest(face)), keeper = keeperSeatOf(idbName);
      if (!keeper || ordinal < 0) return;
      const door = await keeper.session();
      if (door) await door.ask("face.worn", { ordinal }); else forgets(`h${ordinal}`, keeper.refusal() ?? "the keeper serves no session while this place's custody rests locked");
    };
    await remember().catch((why: unknown) => { forgets("this face", why); });
    statusTo(conn, { wearNext: face });
  };
  /** `vessel choose h<N>`: the asking tab turns to a face this browser holds, lit or dark. */
  const chooseFace = async (conn: Conn, ordinal: number): Promise<{ readonly op: "choose"; readonly h: number }> => {
    const digest = (await indexDigests())[ordinal];
    for (const face of await readBrowserVesselFaces(idbName)) {
      if (await faceGroupDigest(face) !== digest) continue;
      await turnTab(conn, face);
      return { op: "choose", h: ordinal };
    }
    throw new ConsoleRefused("face-not-held", `this browser holds no face at h${String(ordinal)}`);
  };
  /** `vessel wear h<N>` makes the same choice, and a face the tab already wears moves nothing. */
  const wearOf = async (conn: Conn, ordinal: number): Promise<{ readonly op: "wear"; readonly face: number; readonly already?: true }> => {
    const mine = conn.session?.face;
    if (typeof mine === "string" && (await indexDigests())[ordinal] === await faceGroupDigest(mine)) return { op: "wear", face: ordinal, already: true };
    await chooseFace(conn, ordinal);
    return { op: "wear", face: ordinal };
  };

  const houseFor = (b: VesselBoot): Promise<VesselHouse<BrowserVesselResult>> => {
    if (house) return house;
    firstBoot = b;
    idbName = b.idbName;
    // THE KEEPER SEATS FIRST: this worker's life mints here, where it stands its house, and the keeper names it as holding the
    // store; every custody door on this thread then reaches the keeper's keys.
    // No house stands before the keeper said what it holds: until then a face that stands open there reads as shut here.
    house = (env.keeper ? env.keeper.then((port) => { keeperClient = dialBrowserKeeper({ idbName: b.idbName, port }); return keeperClient.opened; }) : Promise.resolve()).then(() => standVesselHouse<BrowserVesselResult>({
      idbName: b.idbName,
      ...(env.locks !== undefined ? { locks: env.locks } : {}),
      light,
      // The face a landed join opens, or a founding made, restands the vessel wearing it, where another face or the floor
      // lit it first.
      relightsFor: (face) => joinsLanded.has(face) || turnTo === face,
      recordNames: async (face) => (await readBrowserVesselFaces(b.idbName)).includes(face),
      // THE PROVIDER DOOR: one Keyhive provider per face, through the lit vessel (K19).
      providers: {
        lit: async (face) => {
          if (!litVessel) throw new VesselSessionRefused("signer-unavailable");
          try { const stands = await litVessel.faceProviders.lit(face); refusedLight.delete(face); return stands; }
          catch (err) { refusedLight.add(face); throw err; }
          finally { tellStanding(face); }
        },
        drop: async (face, why) => litVessel?.faceProviders.drop(face, why),
      },
      // The vessel holds every unlocked face lit (`a-tab-wears-the-vessel-lights`): its own daemon and the herm read under the face it booted.
      standsOn: (face) => litVessel?.face === face,
      // The lock retires the lit vessel and its fold itself: its last session's close leaves no session to hear the floor.
      onLocked: () => retire(),
      onFloor: (s, floor) => statusTo(conns.get(s.sessionId), { floor }),
      onStoodAgain: (s) => statusTo(conns.get(s.sessionId), { stoodAgain: true }),
      ...(env.onAdmissionWaits ? { onAdmissionWaits: env.onAdmissionWaits } : {}),
      onDrop: (s, why) => {
        const conn = conns.get(s.sessionId);
        if (conn) conn.session = null;
        void litVessel?.endPageWiki(s.sessionId, why).catch((err: unknown) => console.warn("[vessel] a page's wiki closed badly:", err));
        // A HAND ASK ENDS WITH ITS TAB: no ceremony window stands to answer it, so its act refuses and the vessel moves on.
        // A FACE'S MAKING ENDS WITH ITS TAB too: its card and its bind wait on nobody now, and the next tab may make one.
        for (const ask of conn?.door.pending() ?? []) if (ask.kind === "hand" || conn === founder) conn!.door.refused(ask.askId, "glass-closed");
        for (const [binding, owner] of bindings) {
          if (owner !== s.sessionId) continue;
          bindings.delete(binding);
          try {
            litVessel?.closePort(binding);
          } catch (err) { console.warn("[vessel] binding close on session loss failed:", err); }
        }
        console.log(`[vessel] session ${s.sessionId.slice(0, 8)} closed (${why})`);
      },
    }));
    return house;
  };

  /**
   * A FOUNDING ASKED OVER A STANDING VESSEL makes the face inside it (`makeFace`), through the asking tab's doors: no wiki closes, and
   * the asking tab alone turns to the new face. A vessel at its floor wears no face to stand beside, so it restands and that light founds
   * (`light`). An ask that names another roster than the store's moves nothing, and a refusal leaves the vessel as it wore. Each refusal
   * carries a code to the asking tab.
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
      if (worn !== null && litVessel && typeof asked === "object") {
        const made = await litVessel.makeFace(foundings.get(conn)?.faceName, { faceCard: ceremonyFaceCard(conn.door, standingFaces), askCustody: askCustodyOf(conn, "vessel"), askWardRoute: askWardOf(conn) });
        await turnTab(conn, made);
        return litVessel;
      }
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
    statusTo(conn, vesselStatus(result, session.face));
    // THE CANON THIS VESSEL STANDS ON, and the floor that waits where its seeding peer offers another: the page shows both.
    void result.canonStanding?.().then((canon) => statusTo(conn, { canon }), () => { /* a standing that does not read says nothing; the boot's own line names the offer */ });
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
    offer: async (conn: Conn, h: VesselHouse<BrowserVesselResult>, s: VesselSession, text: string, name?: string): Promise<unknown> => {
      const offer = JSON.parse(text) as unknown;
      const group = (offer as { personaGroup?: unknown } | null)?.personaGroup;
      if (typeof group !== "string" || group.length === 0) throw new Error("the offer names no face; a fleet join joins one PersonaGroup");
      await h.joinFace(s.sessionId, group, askCustodyOf(conn, "fleet-join"));
      const request = await h.faceAct(s.sessionId, group, () => browserFleetJoinRequest({ offer, idbName, ...(name !== undefined ? { name } : {}), ward: { route: askWardOf(conn) } }));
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
      // THE LANDED ANSWER TURNS THE ASKING TAB, as a founding does: it loads again wearing the joined face, whose own unlock lights it.
      if (joinsLanded.has(group)) await turnTab(conn, group);
      return { kind: "landed", signerDid: admit.signerDid, face: admit.personaGroupId };
    },
    /** THE PAPER ANSWERS THIS JOIN: the file and the card bring the face back, and no ask for a new passphrase comes before both read true. */
    paper: async (conn: Conn, h: VesselHouse<BrowserVesselResult>, s: VesselSession, file: Uint8Array, name?: string): Promise<unknown> => {
      const { repo, kelIsland } = h.require(s.sessionId), { body, card } = await askForBackup(conn.door, file);
      try {
        const { personaGroup, signerDid } = await returnBrowserFace({
          idbName, repo, kelIsland, body, card, ...(name !== undefined ? { name } : {}), ward: { route: askWardOf(conn) },
          within: async (group, act) => { await h.joinFace(s.sessionId, group, askCustodyOf(conn, "fleet-join")); return h.faceAct(s.sessionId, group, act); },
        });
        await tellJoins();
        if (joinsLanded.has(personaGroup)) await turnTab(conn, personaGroup);
        return { kind: "landed", signerDid, face: personaGroup };
      } finally { card.circle.fill(0); }
    },
    /** Leaving asks no secret. It waits for a standing vessel, so no light finishes the same join beneath it, and a later light finds no act to finish. */
    abandon: async (h: VesselHouse<BrowserVesselResult>, s: VesselSession, face: string): Promise<unknown> => {
      h.require(s.sessionId);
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
      /** The lit vessel for an act the booted face's own island holds: a session of another face reaches none of it (`face-not-worn`). */
      const litFaceVessel = async (): Promise<BrowserVesselResult> => {
        const v = await vessel();
        if (!wearsLitFace(conn)) throw new VesselSessionRefused("face-not-worn");
        return v;
      };
      /** One act over the devices of the face this tab wears, then the list as it stands after. */
      const devicesOf = async (group: string, act: (at: { readonly prefix: string; readonly devices: DevicesHere }) => Promise<FaceDevicesReply["ended"]>): Promise<FaceDevicesReply> => {
        const { h, s } = await own(), v = await litFaceVessel(), overlay = (await keptOverlays(idbName))[group];
        if (!overlay) throw new VesselSessionRefused("face-not-worn");
        const read = () => browserFaceDevices({ idbName, repo: v.repo, group, overlay, kelIsland: v.kelIsland });
        return h.faceAct(s.sessionId, group, async () => {
          const ended = await act(await read());
          return { kind: "devices", devices: listedDevices((await read()).devices), ...(ended ? { ended } : {}) };
        });
      };
      /** THIS SESSION'S OWN SURFACE over the lit vessel: its face's daemon wiki and the wikis every face shares. A face the vessel
       *  serves dark refuses `face-dark`. */
      const ownSurface = async (): Promise<FaceSurface> => {
        const v = await vessel();
        const surface = servesLitFace(conn) ? v.surfaceOf(conn.session!.face) : null;
        if (!surface) throw new VesselSessionRefused("face-dark");
        return surface;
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
        // THE FACE THE TAB SELECTED; where it names none, the face a person last chose here, else the one the vessel stands lit (or
        // lights) wearing, else the one the store names: a hint, which the face's own unlock decides.
        let face: string | null = typeof msg.face === "string" && msg.face.length > 0 ? msg.face : null;
        if (face === null) {
          const faces = await readBrowserVesselFaces(idbName);
          face = faces.length > 1 ? await rememberedFace(faces) : litVessel?.face ?? lightingFace ?? faces[0] ?? null;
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
        // The admission waits on this reading: a session whose face a landed join waits for stands the vessel on that answer.
        const joinsRead = tellJoins(conn).catch(refusedQuietly("the reading of waiting joins"));
        // A tab arriving while waits stand reads them at once; each later move reaches it with every other connection.
        const standing = waits.standing();
        if (standing.length) post({ t: "waits", waits: standing });
        admitted = joinsRead.then(() => admitSession(conn, h, s)).then(() => ({ h, s }));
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
            case "relay-connect": void ownSurface().then(vessel).then((v) => v.reconnect()).catch(refusedQuietly("a relay connect")); return;
            case "port:place": {
              const sessionId = conn.session?.sessionId;
              const refuse = (reason: string): void => {
                const m = msg.msg as { type?: unknown; portId?: unknown } | null;
                post({ t: "port:refused", binding: msg.binding, reason, opening: m?.type === "port:open",
                  ...(typeof m?.portId === "string" ? { portId: m.portId } : {}) });
              };
              if (bindings.has(msg.binding) && bindings.get(msg.binding) !== sessionId) { refuse("binding-not-owned"); return; }
              // ONE BINDING'S PLACEMENTS KEEP THEIR ORDER: an open first wakes its wiki, and a write sent behind it waits for that open.
              const turn: Promise<void> = (placing.get(msg.binding) ?? Promise.resolve()).then(ownSurface).then(async (v) => {
                const admitted = (): void => { if (!sessionId || conn.session?.sessionId !== sessionId) throw new VesselSessionRefused("session-unadmitted"); };
                admitted();
                // EACH FACE'S PAGE REACHES ITS OWN LAYERS of every wiki, and a `call` from any surface runs under the asking session's own
                // face (`FaceSurface.place`), so a write lands under the name of the face whose tab made it.
                if ((msg.msg as { type?: unknown } | null)?.type === "port:open") {
                  const cold = await v.wake(msg.surface, msg.binding);
                  if (cold !== null) { refuse(cold); return; }
                  admitted();
                }
                const owner = bindings.get(msg.binding);
                if (owner && owner !== sessionId) { refuse("binding-not-owned"); return; }
                const recorded = !owner;
                if (recorded) bindings.set(msg.binding, sessionId!);
                try {
                  const placed = v.place(msg.surface, msg.binding, msg.msg);
                  if (!placed.ok) { if (recorded) bindings.delete(msg.binding); refuse(placed.reason); }
                } catch (err) { if (recorded) bindings.delete(msg.binding); throw err; }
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
                v.closePort(msg.binding);
                bindings.delete(msg.binding);
              }).catch(refusedQuietly("a port close"));
              return;
            }
            case "wiki:stand": reply(msg.callId, async () => {
              try { await (await ownSurface()).standWiki(conn.session!.sessionId, msg.surface, msg.port); }
              catch (err) { msg.port.close(); throw err; }
            }); return;
            case "wiki:call": reply(msg.callId, async () => (await ownSurface()).call(msg.surface, msg.subject, msg.args)); return;
            case "open-wiki": reply(msg.callId, async () => (await ownSurface()).openWiki(msg.surface)); return;
            case "read:address": reply(msg.callId, async () => (await ownSurface()).readAddress(msg.address)); return;
            case "read:floor": reply(msg.callId, async () => (await vessel()).readFloor(msg.baseUrl)); return;
            case "join:offer": reply(msg.callId, async () => { const { h, s } = await own(); return join.offer(conn, h, s, msg.text, msg.name); }); return;
            case "join:answer": reply(msg.callId, async () => { const { h, s } = await own(); return join.answer(conn, h, s, msg.text); }); return;
            case "face:return": reply(msg.callId, async () => { const { h, s } = await own(); return join.paper(conn, h, s, msg.file, msg.name); }); return;
            case "join:abandon": reply(msg.callId, async () => { const { h, s } = await own(); return join.abandon(h, s, msg.face); }); return;
            // ── leaf-fleet (Leaf-Wright): the root holder's half. The ward ask rides this connection's ceremony door, once per answer. ──
            case "fleet-root:faces": reply(msg.callId, async () => ({ kind: "faces", faces: await (await fleetRoot(conn)).faces() })); return;
            case "fleet-root:offer": reply(msg.callId, async () => ({ kind: "offer", text: JSON.stringify(await (await fleetRoot(conn)).offer(msg.personaGroup), null, 2) })); return;
            case "fleet-root:answer": reply(msg.callId, async () => {
              const { h, s } = await own();
              const answer = await h.faceAct(s.sessionId, msg.personaGroup, async () => (await fleetRoot(conn)).answer(msg.personaGroup, JSON.parse(msg.text) as unknown));
              return { kind: "answer", text: JSON.stringify(answer) };
            }); return;
            case "face:backup": reply(msg.callId, async () => {
              const { h, s } = await own(), v = await litFaceVessel(), group = msg.personaGroup, overlay = (await keptOverlays(idbName))[group];
              if (!overlay) throw new VesselSessionRefused("face-not-worn");
              const { file, carries } = await h.faceAct(s.sessionId, group, () => backUpBrowserFace({
                idbName, repo: v.repo, group, overlay, kelIsland: v.kelIsland, standing: v.edgeStanding, askWard: askWardOf(conn),
                carried: async () => ((await openBrowserSecretHome(idbName, v.repo).catch(() => null))?.handle.doc() as LarDoc | undefined) ?? null,
              }));
              return { kind: "backup", file, people: carries.people };
            }); return;
            case "face:devices": reply(msg.callId, () => devicesOf(msg.personaGroup, async () => undefined)); return;
            case "face:name-device": reply(msg.callId, () => devicesOf(msg.personaGroup, async ({ devices }) => { await nameDevice(devices, msg.name, msg.device); return undefined; })); return;
            case "face:end-device": reply(msg.callId, () => devicesOf(msg.personaGroup, async ({ prefix, devices }) => {
              let keys: CardKeys | null = null;
              try {
                // The card gets asked after every refusal the device alone can answer.
                const ended = await endLostDevice(devices, msg.device, async () => (keys = await askToEndDevice(conn.door, prefix, deviceNamed(devices, msg.device).name ?? "the device you picked")));
                return { did: ended.did, went: ended.went.length };
              } finally { const held = keys as CardKeys | null; held?.rootSeed.fill(0); held?.circleSeed.fill(0); }
            })); return;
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
              const documentId = (v.store.storeForBag(bagId) as { readonly documentId?: string } | null)?.documentId ?? null;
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
                  ...(keeperSeatOf(idbName) ? { floorAccept: floorAcceptOf(conn, typeof msg.readFace === "string" ? msg.readFace : ""), rekey: rekeyOf(conn), buildTake: buildTakeOf(conn), pulamaAdmit: pulamaAdmitOf(conn) } : {}),
                  faceOrdinals,
                  ...(firstBoot ? { faces: () => facesFor(conn), choose: (ordinal: number) => chooseFace(conn, ordinal), wear: (ordinal: number) => wearOf(conn, ordinal) } : {}),
                })).run(msg.argv);
              });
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
