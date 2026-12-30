/**
 * canon-standing — the canon this page stands on, and what waits beside it, as page-local tiddlers.
 *
 * A booted browser vessel stands as a node of its own: the seed its seeding peer hands it at boot arrives as an OFFER, and only
 * a person's act takes it (browser `browser-seed-follow`). This module shows both halves from the vessel's `status.canon`:
 *
 *   `$:/temp/lares/canon/standing`                 fields `floor`, `engine`, `peer`, `waiting`, `left`, `taken` (whole CIDs, empty
 *                                                  where none stands) and `back-said`, the last go-back's answer;
 *   `$:/temp/lares/alert/canon-waiting/<floor>`    ONE alert, tagged `$:/tags/Alert`, keyed by a floor's whole CID.
 *
 * ONE OFFER, ONE PRESS. The alert speaks for everything that waits: the waiting canon (floor and engine ride one manifest), the
 * plugin differences where a sibling record names them (`$:/temp/lares/canon/plugins-waiting/<floor>`), and another build of
 * the page's own code where the kept-code door offers one (`window.lares.build`, `$:/temp/lares/build/waiting`). Its button
 * sends `tm-lares-take-canon`; the press records the canon take at the vessel, takes the build, and boots the page again.
 *
 * A RELEASE OF THE PERSON'S OWN NEXUS COMES FIRST. Where the board their Nexus signs shows a release this vessel can accept, the one
 * notice speaks for it (`$:/temp/lares/alert/release-waiting/<release>`) and the serving device's offer waits behind it: the later act
 * decides what mounts (`browser-seed-follow`, `over`), so two notices at once would ask a person to order two acts. Its press sends
 * `tm-lares-accept-release`. An accept only moves forward along the releases, and the notice says so. The standing tiddler carries
 * `release` (the one that waits) and `release-stop` (why the board offers none this vessel can accept).
 *
 * NO ORDER BETWEEN FLOORS. A content address carries no age and no clock decides here, so the offer says "another canon", and
 * names the one floor it can tell apart: the floor this vessel's take left (`canon.left`).
 *
 * WHAT MOVES ALONE (`offerOf`):
 *   · canon and a verified build wait: one press takes both;
 *   · canon waits, and no build (or an unverified one): the press takes the canon, and an unverified build stays;
 *   · a build waits alone: it moves alone ONLY where the seeding peer stands on this vessel's own canon (`peer === floor`), since
 *     the peer cut that build beside the floor, and so the engine, this vessel already stands on. Where the peer's floor does not
 *     read, or names another floor that does not wait whole here, the build stays: nothing shows it fits the standing engine.
 * A person who presses nothing keeps engine, canon and code, offline included.
 *
 * WHO OFFERS. The alert names the seeding peer by its origin. A hash proves the bytes whole; it never proves whose they are, and
 * the alert says so.
 *
 * GO BACK. A take names the floor it left. While this vessel's take rests, the standing tiddler's `left` names that floor, and the
 * Herm window's Vessel tab draws the press from it (tw5 `glass/herm-vessel`, `tm-lares-canon-back`): the vessel undoes the take, and
 * the next boot stands on the floor it left, while that floor still rests. The page writes fields and plain words there, never
 * markup: the core draws every `$:/temp/` page as code.
 *
 * Neither title crosses the record port, so both stay in this tab. The plugins that ride with a waiting floor arrive over it: the
 * island's own watch rests that record, and the port lets it out to the page (`islandSays`, tw5 `record-port-projection`).
 */
import type { VesselBootEvent } from "./vessel-boot.js";

export const CANON_STANDING_TITLE = "$:/temp/lares/canon/standing";
export const CANON_WAITING_ALERT_PREFIX = "$:/temp/lares/alert/canon-waiting/";
export const CANON_PLUGINS_WAITING_PREFIX = "$:/temp/lares/canon/plugins-waiting/";
export const BUILD_WAITING_TITLE = "$:/temp/lares/build/waiting";
export const TAKE_CANON_MESSAGE = "tm-lares-take-canon";
export const CANON_BACK_MESSAGE = "tm-lares-canon-back";
export const RELEASE_WAITING_ALERT_PREFIX = "$:/temp/lares/alert/release-waiting/";
export const ACCEPT_RELEASE_MESSAGE = "tm-lares-accept-release";

export type Canon = NonNullable<Extract<VesselBootEvent, { kind: "status" }>["status"]["canon"]>;
/** A build that waits beside the vessel's own code, and the door that takes it (the caller boots the page again). */
export interface WaitingBuild { readonly build: string; readonly verified: boolean; readonly take: () => unknown }

/** The slice of the page's engine this module writes through. */
export interface CanonEngine {
  wiki: { addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
  rootWidget?: { addEventListener(type: string, listener: (event: { param?: string }) => boolean): void };
}

/** What one press would take: the alert's key (a floor's whole CID), and which of canon and build move. Null: nothing to offer. */
export interface CanonOffer { readonly key: string; readonly canon: string | null; readonly build: WaitingBuild | null; readonly heldBuild: "unverified" | "peer-floor-unread" | null }

/** What the person's Nexus offers this vessel: the release an accept would move to, and why none can be accepted where one can't. */
export interface ReleaseOffer { readonly nexus: string; readonly release: string | null; readonly stop: string }

/** Read the vessel's floor status as an offer. A vessel in no Nexus, or a board nobody could read, offers nothing. Pure. */
export function releaseOf(status: unknown): ReleaseOffer | null {
  const read = status as { ok?: unknown; nexus?: unknown; newest?: unknown; fastForward?: unknown; descends?: unknown; fork?: unknown } | null | undefined;
  if (read?.ok !== true || typeof read.nexus !== "string") return null;
  if (Array.isArray(read.fork)) return { nexus: read.nexus, release: null, stop: `Two releases stand side by side on the board (${read.fork.map((head) => short(String(head))).join(", ")}). The cabal settles that before anybody accepts either.` };
  if (typeof read.newest !== "string") return { nexus: read.nexus, release: null, stop: "" };
  if (read.fastForward === true) return { nexus: read.nexus, release: read.newest, stop: "" };
  return { nexus: read.nexus, release: null, stop: read.descends === false ? `Release ${short(read.newest)} follows another line than the one this browser accepted, so it takes no press here.` : "" };
}

/** Decide the one offer from the standing canon and the waiting build. Pure. */
export function offerOf(canon: Canon | null, build: WaitingBuild | null): CanonOffer | null {
  if (canon === null) return null;
  const sound = build !== null && build.verified ? build : null;
  if (canon.waiting !== null) return { key: canon.waiting, canon: canon.waiting, build: sound, heldBuild: build !== null && sound === null ? "unverified" : null };
  if (build === null || canon.floor === null) return null;
  // A LONE BUILD moves only beside a peer that stands on this vessel's own floor: the same floor names the same engine.
  if (sound !== null && canon.peer !== null && canon.peer === canon.floor) return { key: canon.floor, canon: null, build: sound, heldBuild: null };
  return null;
}

/**
 * THE FLOOR THIS BROWSER'S VESSEL MOUNTS AT ITS NEXT BOOT, kept for the page's keeper: the keeper gates each session by the floor
 * the page mounts, and it stands before the vessel reads its own documents. The vessel's word writes it (`status.canon`, and the
 * answer of a take or a go-back); a floor that merely waits never does.
 */
export const MOUNTED_FLOOR_KEY = "lares:mounted-floor";
const FLOOR_CID = /^[0-9a-f]{64}$/;
type FloorStorage = () => Pick<Storage, "getItem" | "setItem"> | undefined;

/** The floor the next boot mounts: a take pressed this boot (it left the floor that stands), else the floor that stands. Pure. */
export const nextMountOf = (canon: Pick<Canon, "floor" | "left" | "taken">): string | null =>
  canon.taken !== null && canon.left === canon.floor ? canon.taken : canon.floor;

/** Keep `floor`; a value of another shape, or a browser that withholds storage, keeps nothing. */
export function keepMountedFloor(storageOf: FloorStorage, floor: unknown): void {
  if (typeof floor !== "string" || !FLOOR_CID.test(floor)) return;
  try { storageOf()?.setItem(MOUNTED_FLOOR_KEY, floor); } catch { /* storage withheld: the keeper falls to the served floor */ }
}

/** Keep the floor a take or a go-back answered for the next boot; a refusal moves nothing. Answers the answer itself. */
export function keepAnsweredFloor<T>(storageOf: FloorStorage, answer: T): T {
  const said = answer as { ok?: unknown; floor?: unknown } | null | undefined;
  if (said?.ok === true) keepMountedFloor(storageOf, said.floor);
  return answer;
}

/** The kept floor, or null where none reads. */
export function readMountedFloor(storageOf: FloorStorage): string | null {
  try { const floor = storageOf()?.getItem(MOUNTED_FLOOR_KEY); return typeof floor === "string" && FLOOR_CID.test(floor) ? floor : null; } catch { return null; }
}

const short = (cid: string | null): string => cid ? `${cid.slice(0, 12)}…` : "none named";

/**
 * What a stopped act says: `The take stopped (code): detail`. The code comes from the refusal's own field, and its detail drops
 * each leading copy of that code: a refusal passed from the keeper through the console prefixes it once at each door.
 */
function stoppedWords(act: string, code: unknown, detail: string): string {
  if (typeof code !== "string" || code === "") return `The ${act} stopped: ${detail}`;
  let rest = detail;
  while (rest.startsWith(`${code}: `)) rest = rest.slice(code.length + 2);
  return rest === "" || rest === code ? `The ${act} stopped (${code}).` : `The ${act} stopped (${code}): ${rest}`;
}
const thrownWords = (act: string, error: unknown): string =>
  stoppedWords(act, (error as { refusal?: unknown } | null)?.refusal, error instanceof Error ? error.message : String(error));

/**
 * AN ASK OVER A STANDING PAGE WEARS THE ALERT'S DRESS: a take or a go-back may ask the passphrase, and `paintCeremonyAsk` lays a
 * bare notice at the top of the body. Here the notice joins a rail with the theme's own alert classes, one layer above the page's
 * alerts (`.tc-alerts`, 20000), so the ask covers the offer it answers. The rail stands apart from the engine's, whose nodes the
 * engine alone draws. A page with no theme shows the notice plain.
 */
export function dressAsk(doc: Document, askId: string): void {
  const notice = [...doc.querySelectorAll<HTMLElement>(".ceremony-ask")].find((n) => n.dataset["askId"] === askId);
  if (!notice) return;
  let rail = doc.querySelector<HTMLElement>(".lar-ask-rail");
  if (rail === null) {
    rail = doc.createElement("div");
    rail.className = "tc-alerts lar-ask-rail";
    rail.style.zIndex = "20001";
    doc.body.prepend(rail);
  }
  notice.className = "ceremony-ask tc-alert";
  rail.prepend(notice);
}

/** The alert's words while an offer waits untaken. */
export function canonWaitingText(canon: Canon, offer: CanonOffer, peer?: string): string {
  const who = peer ? `the seeding peer at <code>${peer}</code>` : "the seeding peer";
  const whose = `The hash proves these bytes whole; it never proves whose they are: take them where you trust ${peer ? `<code>${peer}</code>` : "that peer"}.\n\n`;
  const button = `<$button message="${TAKE_CANON_MESSAGE}" param="${offer.key}">Take it and boot this page again</$button>`;
  const buildLine = offer.build ? `Another build of this page's own code (<code>${short(offer.build.build)}</code>) waits beside it, verified whole, and the same press takes it.\n\n`
    : offer.heldBuild === "unverified" ? `Another build of this page's own code also waits, unverified: it stays where it rests.\n\n` : "";
  if (offer.canon === null) {
    return `''Another build of this page's own code waits'' (<code>${short(offer.build!.build)}</code>), verified whole, offered by ${who}, which stands on the canon this page stands on ` +
      `(floor <code>${short(canon.floor)}</code>), so the build moves alone: canon and engine stay.\n\n${whose}${button}`;
  }
  return `''${offer.canon === canon.left ? "The canon this page left waits." : "Another canon waits."}'' Floor <code>${short(offer.canon)}</code>, offered by ${who}, rests whole in this browser. ` +
    `This page stands on floor <code>${short(canon.floor)}</code> and keeps it until you take this one.\n\n` +
    `Taking it moves nothing under this page now: the next boot mounts its engine and its canon together.\n\n` +
    `{{${CANON_PLUGINS_WAITING_PREFIX}${offer.canon}}}\n\n${buildLine}${whose}${button}`;
}

/** The notice's words while a release waits. */
export const releaseWaitingText = (offer: ReleaseOffer): string =>
  `''The Nexus you follow released a newer house canon.'' Release <code>${short(offer.release)}</code>, signed at Nexus <code>${short(offer.nexus)}</code>, follows the one this browser stands on.\n\n` +
  `Accepting it asks for your password. Pages read it at once, and code that moved with it runs once this page boots again. ''An accept goes forward only:'' no button here returns to the release before it.\n\n` +
  `<$button message="${ACCEPT_RELEASE_MESSAGE}" param="${offer.release}">Accept this release</$button>`;

/**
 * `take` asks the vessel to record the waiting floor as taken (the page's `canon take` verb); it answers the vessel's outcome and
 * rejects by name where the door refuses. `seams.build` reads the waiting build at each use; `seams.reload` boots the page again.
 */
export function makeCanonStanding(take: () => Promise<unknown>, seams: { readonly build?: () => WaitingBuild | null; readonly reload?: () => void;
  /** Ask the vessel to undo its take (the page's `canon back` verb). */ readonly back?: () => Promise<unknown>;
  /** Read the vessel's floor status, asked once the vessel says its canon and again after an accept. */ readonly release?: () => Promise<unknown>;
  /** Accept the waiting release (the page's `floor accept` verb, behind the person's password). */ readonly accept?: () => Promise<unknown>;
  /** The seeding peer's origin, as the alert names it. */ readonly peer?: string } = {}) {
  let tw: CanonEngine | null = null;
  let canon: Canon | null = null;
  let release: ReleaseOffer | null = null;
  /** The release alert this module raised, and what the person's accept left to say under it. */
  let raisedRelease: string | null = null;
  let accepted: { readonly release: string; readonly text: string } | null = null;
  /** The alert this module raised, and what the person's press left to say under its key. */
  let raised: string | null = null;
  let outcome: { readonly key: string; readonly text: string } | null = null;
  /** What the last go-back answered, in plain words: the standing tiddler's `back-said`. */
  let backSaid = "";
  const alertTitle = (key: string): string => `${CANON_WAITING_ALERT_PREFIX}${key}`;
  const buildNow = (): WaitingBuild | null => { try { return seams.build?.() ?? null; } catch { return null; } };
  const write = (): void => {
    if (!tw || !canon) return;
    const lines = [`This page stands on floor ${short(canon.floor)}, engine ${short(canon.engine)}.`,
      canon.waiting ? `Floor ${short(canon.waiting)} waits${seams.peer ? `, offered by ${seams.peer}` : ""}.` : "No floor waits.",
      ...(canon.taken ? [`Floor ${short(canon.taken)} stands taken: the next boot mounts it.`] : []),
      ...(backSaid ? [backSaid] : [])];
    tw.wiki.addTiddler(new tw.Tiddler({ title: CANON_STANDING_TITLE, floor: canon.floor ?? "", engine: canon.engine ?? "", waiting: canon.waiting ?? "", peer: canon.peer ?? "",
      left: canon.left ?? "", taken: canon.taken ?? "", offers: seams.peer ?? "", "back-said": backSaid, release: release?.release ?? "", "release-stop": release?.stop ?? "", text: lines.join("\n\n") }));
    const said = accepted?.release ?? null, spoken = said ?? release?.release ?? null;
    const releaseTitle = spoken === null ? null : `${RELEASE_WAITING_ALERT_PREFIX}${spoken}`;
    if (raisedRelease !== null && raisedRelease !== releaseTitle) tw.wiki.deleteTiddler(raisedRelease);
    raisedRelease = releaseTitle;
    if (releaseTitle !== null) tw.wiki.addTiddler(new tw.Tiddler({ title: releaseTitle, tags: ["$:/tags/Alert"], component: "lararium", "alert-kind": "release-waiting", modified: new Date(), release: spoken, nexus: release?.nexus ?? "",
      text: accepted?.text ?? releaseWaitingText(release!) }));
    // ONE NOTICE AT A TIME: the serving device's offer waits behind a release of the person's own Nexus.
    const offer = releaseTitle !== null && outcome === null ? null : offerOf(canon, buildNow());
    const next = offer ? alertTitle(offer.key) : outcome ? alertTitle(outcome.key) : null;
    if (raised !== null && raised !== next) { tw.wiki.deleteTiddler(raised); raised = null; }
    if (next === null) return;
    raised = next;
    const key = next.slice(CANON_WAITING_ALERT_PREFIX.length);
    const text = outcome?.key === key ? outcome.text : canonWaitingText(canon, offer!, seams.peer);
    tw.wiki.addTiddler(new tw.Tiddler({ title: next, tags: ["$:/tags/Alert"], component: "lararium", "alert-kind": "canon-waiting", modified: new Date(), floor: key, standing: canon.floor ?? "",
      "takes-canon": offer?.canon ?? "", "takes-build": offer?.build?.build ?? "", offers: seams.peer ?? "", text }));
  };
  /** The latest ask alone writes: an answer that a later ask overtook says nothing. */
  let asked = 0;
  const readRelease = async (): Promise<void> => {
    if (!seams.release) return;
    const mine = ++asked;
    const read = await seams.release().then(releaseOf, () => null);
    if (mine !== asked) return;
    release = read;
    write();
  };
  const acceptPressed = async (param: string | undefined): Promise<void> => {
    const waiting = release?.release ?? null;
    if (waiting === null || !seams.accept || (param !== undefined && param !== "" && param !== waiting)) return;
    const say = (text: string): void => { accepted = { release: waiting, text }; write(); };
    const retry = `<$button message="${ACCEPT_RELEASE_MESSAGE}" param="${waiting}">Try the accept again</$button>`;
    try {
      const answer = await seams.accept() as { ok?: unknown; refusal?: unknown; detail?: unknown; pin?: { manifest?: unknown } } | null;
      if (answer?.ok !== true) { say(`${stoppedWords("accept", answer?.refusal, String(answer?.detail ?? "the vessel gave no answer"))}\n\n${retry}`); return; }
      const floor = typeof answer.pin?.manifest === "string" ? answer.pin.manifest : null;
      if (canon !== null && floor !== null) canon = { ...canon, floor, waiting: canon.waiting === floor ? null : canon.waiting };
      release = release === null ? null : { ...release, release: null };
      say(`''Accepted.'' This browser follows release <code>${short(waiting)}</code> now. Pages read it already; code that moved with it runs once this page boots again.\n\n<$button message="tm-browser-refresh">Boot this page again now</$button>`);
    } catch (error) { say(`${thrownWords("accept", error)}\n\n${retry}`); }
  };
  const again = (key: string): string => `<$button message="${TAKE_CANON_MESSAGE}" param="${key}">Try the take again</$button>`;
  const pressed = async (param: string | undefined): Promise<void> => {
    if (canon === null) return;
    const offer = offerOf(canon, buildNow());
    // A press for another offer than the one that waits now (an alert from an earlier status) takes nothing.
    if (offer === null || (param !== undefined && param !== "" && param !== offer.key)) return;
    const say = (text: string): void => { outcome = { key: offer.key, text }; write(); };
    try {
      // THE CANON FIRST: a build never moves past a canon take that refused, so code and canon move together or stay together.
      if (offer.canon !== null) {
        const answer = await take() as { ok?: unknown; refusal?: unknown; detail?: unknown } | null;
        // The vessel pushes no second status: the page's own reading moves as the take answered, so the standing tiddler says it.
        if (answer?.ok !== false) canon = { ...canon!, waiting: null, taken: offer.canon, left: canon!.floor };
        if (answer?.ok === false) { say(`${stoppedWords("take", answer.refusal, String(answer.detail))}${offer.build ? " The waiting build stays too." : ""}\n\n${again(offer.key)}`); return; }
      }
      if (offer.build !== null) await offer.build.take();
      say(`''Taken.'' ${offer.canon !== null ? `Floor <code>${short(offer.canon)}</code> mounts, engine and canon together, when this page boots again.` : "The standing canon and engine stay."}` +
        `${offer.build ? ` The build <code>${short(offer.build.build)}</code> runs from that boot on.` : ""}\n\n<$button message="tm-browser-refresh">Boot this page again now</$button>`);
      // THE ACT DOES WHAT ITS LABEL SAYS ("Take it and boot this page again"): the take rests, then the page boots again through
      // its own reload door, and that boot mounts what the take named (the floor, the build, or both).
      seams.reload?.();
    } catch (error) {
      say(`${thrownWords("take", error)}\n\n${again(offer.key)}`);
    }
  };
  const wentBack = async (): Promise<void> => {
    if (canon === null || canon.left === null || !seams.back) return;
    try {
      const answer = await seams.back() as { ok?: unknown; refusal?: unknown; detail?: unknown; floor?: unknown } | null;
      if (answer?.ok === false) { backSaid = stoppedWords("go-back", answer.refusal, String(answer.detail)); write(); return; }
      // A take pressed this boot and undone: this boot stands where it stood, and the offer waits again. A take an earlier boot
      // mounted: the next boot returns to the floor it left.
      const pending = canon.taken !== null;
      const left = canon.left;
      outcome = null;
      canon = pending ? { ...canon, taken: null, left: null, waiting: canon.peer !== null && canon.peer !== canon.floor ? canon.peer : null }
        : { ...canon, taken: left, left: null };
      backSaid = pending ? "The take stands undone: this page keeps the floor it stands on." : `Going back: floor ${short(left)} stands at the next boot.`;
      write();
    } catch (error) { backSaid = thrownWords("go-back", error); write(); }
  };
  return {
    /** Hear one boot event; seat this as a `boot.on` listener. A `build` event repaints the offer. */
    hear(event: VesselBootEvent): void {
      if (event.kind === "status" && event.status.canon !== undefined) canon = event.status.canon;
      else if ((event as { kind: string }).kind !== "build") return;
      write();
      if (event.kind === "status") void readRelease();
    },
    /** The engine stands: write now, on every change from here on, and hear the alert's button. */
    seat(engine: CanonEngine): void {
      tw = engine;
      engine.rootWidget?.addEventListener(TAKE_CANON_MESSAGE, (event) => { void pressed(event.param); return true; });
      engine.rootWidget?.addEventListener(ACCEPT_RELEASE_MESSAGE, (event) => { void acceptPressed(event.param); return true; });
      engine.rootWidget?.addEventListener(CANON_BACK_MESSAGE, () => { void wentBack(); return true; });
      write();
    },
    /** The press, for a caller that holds no root widget (a test, a console): settles once every take answered. */
    press: (key?: string): Promise<void> => pressed(key),
    /** The accept, for a caller that holds no root widget. */
    accept: (release?: string): Promise<void> => acceptPressed(release),
    /** The go-back, for a caller that holds no root widget. */
    back: (): Promise<void> => wentBack(),
    standing: (): Canon | null => canon,
  };
}
