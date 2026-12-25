/**
 * canon-standing — the canon this page stands on, and what waits beside it, as page-local tiddlers.
 *
 * A booted browser vessel stands as a node of its own: the seed its seeding peer hands it at boot arrives as an OFFER, and only
 * a person's act takes it (browser `browser-seed-follow`). This module shows both halves from the vessel's `status.canon`:
 *
 *   `$:/temp/lares/canon/standing`                 fields `floor`, `engine`, `peer` (whole CIDs) and `waiting` where a floor waits;
 *   `$:/temp/lares/alert/canon-waiting/<floor>`    ONE alert, tagged `$:/tags/Alert`, keyed by a floor's whole CID.
 *
 * ONE OFFER, ONE PRESS. The alert speaks for everything that waits: the newer canon (floor and engine ride one manifest), the
 * plugin differences where a sibling record names them (`$:/temp/lares/canon/plugins-waiting/<floor>`), and a newer build of
 * the page's own code where the kept-code door offers one (`window.lares.build`, `$:/temp/lares/build/waiting`). Its button
 * sends `tm-lares-take-canon`; the press records the canon take at the vessel, takes the build, and boots the page again.
 *
 * WHAT MOVES ALONE (`offerOf`):
 *   · canon and a verified build wait: one press takes both;
 *   · canon waits, and no build (or an unverified one): the press takes the canon, and an unverified build stays;
 *   · a build waits alone: it moves alone ONLY where the seeding peer stands on this vessel's own canon (`peer === floor`), since
 *     the peer cut that build beside the floor, and so the engine, this vessel already stands on. Where the peer's floor does not
 *     read, or names another floor that does not wait whole here, the build stays: nothing shows it fits the standing engine.
 * A person who presses nothing keeps engine, canon and code, offline included.
 *
 * A `$:/temp/` title never crosses the record port, so both stay in this tab.
 */
import type { VesselBootEvent } from "./vessel-boot.js";

export const CANON_STANDING_TITLE = "$:/temp/lares/canon/standing";
export const CANON_WAITING_ALERT_PREFIX = "$:/temp/lares/alert/canon-waiting/";
export const CANON_PLUGINS_WAITING_PREFIX = "$:/temp/lares/canon/plugins-waiting/";
export const BUILD_WAITING_TITLE = "$:/temp/lares/build/waiting";
export const TAKE_CANON_MESSAGE = "tm-lares-take-canon";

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

const short = (cid: string | null): string => cid ? `${cid.slice(0, 12)}…` : "none named";

/** The alert's words while an offer waits untaken. */
export function canonWaitingText(canon: Canon, offer: CanonOffer): string {
  const button = `<$button message="${TAKE_CANON_MESSAGE}" param="${offer.key}">Take it and boot this page again</$button>`;
  const buildLine = offer.build ? `A newer build of this page's own code (<code>${short(offer.build.build)}</code>) waits beside it, verified whole, and the same press takes it.\n\n`
    : offer.heldBuild === "unverified" ? `A newer build of this page's own code also waits, unverified: it stays where it rests.\n\n` : "";
  if (offer.canon === null) {
    return `''A newer build of this page's own code waits'' (<code>${short(offer.build!.build)}</code>), verified whole. The seeding peer stands on the canon this page stands on ` +
      `(floor <code>${short(canon.floor)}</code>), so the build moves alone: canon and engine stay.\n\n${button}`;
  }
  return `''A newer canon waits.'' The seeding peer offers floor <code>${short(offer.canon)}</code>, and its files rest whole in this browser. ` +
    `This page stands on floor <code>${short(canon.floor)}</code> and keeps it until you take the newer one.\n\n` +
    `Taking it moves nothing under this page now: the next boot mounts its engine and its canon together.\n\n` +
    `{{${CANON_PLUGINS_WAITING_PREFIX}${offer.canon}}}\n\n${buildLine}${button}`;
}

/**
 * `take` asks the vessel to record the waiting floor as taken (the page's `canon take` verb); it answers the vessel's outcome and
 * rejects by name where the door refuses. `seams.build` reads the waiting build at each use; `seams.reload` boots the page again.
 */
export function makeCanonStanding(take: () => Promise<unknown>, seams: { readonly build?: () => WaitingBuild | null; readonly reload?: () => void } = {}) {
  let tw: CanonEngine | null = null;
  let canon: Canon | null = null;
  /** The alert this module raised, and what the person's press left to say under its key. */
  let raised: string | null = null;
  let outcome: { readonly key: string; readonly text: string } | null = null;
  const alertTitle = (key: string): string => `${CANON_WAITING_ALERT_PREFIX}${key}`;
  const buildNow = (): WaitingBuild | null => { try { return seams.build?.() ?? null; } catch { return null; } };
  const write = (): void => {
    if (!tw || !canon) return;
    tw.wiki.addTiddler(new tw.Tiddler({ title: CANON_STANDING_TITLE, floor: canon.floor ?? "", engine: canon.engine ?? "", waiting: canon.waiting ?? "", peer: canon.peer ?? "",
      text: canon.waiting ? `stands on floor ${canon.floor ?? "(none named)"}; floor ${canon.waiting} waits` : `stands on floor ${canon.floor ?? "(none named)"}; no floor waits` }));
    const offer = offerOf(canon, buildNow());
    const next = offer ? alertTitle(offer.key) : outcome ? alertTitle(outcome.key) : null;
    if (raised !== null && raised !== next) { tw.wiki.deleteTiddler(raised); raised = null; }
    if (next === null) return;
    raised = next;
    const key = next.slice(CANON_WAITING_ALERT_PREFIX.length);
    const text = outcome?.key === key ? outcome.text : canonWaitingText(canon, offer!);
    tw.wiki.addTiddler(new tw.Tiddler({ title: next, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), floor: key, standing: canon.floor ?? "",
      "takes-canon": offer?.canon ?? "", "takes-build": offer?.build?.build ?? "", text }));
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
        if (answer?.ok === false) { say(`The newer canon stays untaken (${String(answer.refusal)}): ${String(answer.detail)}${offer.build ? " The waiting build stays too." : ""}\n\n${again(offer.key)}`); return; }
      }
      if (offer.build !== null) await offer.build.take();
      say(`''Taken.'' ${offer.canon !== null ? `Floor <code>${short(offer.canon)}</code> mounts, engine and canon together, when this page boots again.` : "The standing canon and engine stay."}` +
        `${offer.build ? ` The build <code>${short(offer.build.build)}</code> runs from that boot on.` : ""}\n\n<$button message="tm-browser-refresh">Boot this page again now</$button>`);
      // The build's take moved the page's own code pointer: the page boots again at once, as that door's contract asks.
      if (offer.build !== null) seams.reload?.();
    } catch (error) {
      say(`The take stopped: ${error instanceof Error ? error.message : String(error)}\n\n${again(offer.key)}`);
    }
  };
  return {
    /** Hear one boot event; seat this as a `boot.on` listener. A `build` event repaints the offer. */
    hear(event: VesselBootEvent): void {
      if (event.kind === "status" && event.status.canon !== undefined) canon = event.status.canon;
      else if ((event as { kind: string }).kind !== "build") return;
      write();
    },
    /** The engine stands: write now, on every change from here on, and hear the alert's button. */
    seat(engine: CanonEngine): void {
      tw = engine;
      engine.rootWidget?.addEventListener(TAKE_CANON_MESSAGE, (event) => { void pressed(event.param); return true; });
      write();
    },
    /** The press, for a caller that holds no root widget (a test, a console): settles once every take answered. */
    press: (key?: string): Promise<void> => pressed(key),
    standing: (): Canon | null => canon,
  };
}
