/**
 * hand-refusal — the one sentence a hand act refuses with, written once for every door that reads a hand.
 *
 * The house reads the hand behind a hand act in one gate (`@lararium/node`'s `hand-act-gate`): `readHand` reads a socket's
 * peer, `readOwnHand` reads the branch of the process that runs a command, and the verb socket books the asker it read off the
 * same peer reading (`peerKindOf`) once per line or session, so a verb downstream (`ctx.asker`) carries the gate's CACHED
 * reading; a frame's own words only narrow it (a seat mark books the seat), never lift it. Each reading refuses one of two ways,
 * and this module words both:
 *
 *   hand-act-only    an AI harness stands on the branch (or a seat asked): the person runs the act at their own terminal or
 *                    their glass.
 *   hand-unattested  the branch or the peer reads nothing (no socket table, a gone peer, an unreadable link): attribution proves
 *                    nothing, so the act runs from a terminal whose processes the host can read, or at the glass.
 *
 * TWO ROADS, ONE GATE (rulings/2026-12-10-hand-acts-at-terminal-or-glass): a person's hand reaches a hand act at their terminal
 * (`cli`, the peer the host reads) or at their glass (`tab`): the vessel raises the ask, the ceremony window takes the person's
 * password, the keeper proves it against the custody slot trees and mints ONE pass bound to the act the window painted, and the
 * vessel books `tab` for that one act only once the keeper spent the pass. User-stack humans have no terminal; the glass carries
 * their door. The human password stays the only warrant at the glass: no frame's own word books `tab` (the node's session door
 * books no asker for a `tab` hand it read off a frame).
 *
 * `reads` names what the reading looked at, so the sentence names the right witness: a command's own process chain
 * (`branch`), or the line's peer the socket read (`peer`). `line`, where the door knows it, names the command the cure runs;
 * absent, the cure names the act itself. Every refusal names its cure.
 *
 * `askerRefusal` reads a booked asker as the gate's verdict: `cli` stands for a hand the socket read, `tab` for a hand whose
 * password the keeper proved for this one act, `seat` refuses `hand-act-only`, and anything else (no asker booked, a watcher)
 * refuses `hand-unattested`.
 *
 * `HAND_ADMITS` holds the one hand-code table (`custody.hand.admits`): every act a person's hand alone runs, keyed by verb, with
 * the code each door answers; every wing's table reads as a view of it (`handCodesOf`).
 *
 * Pure: no clock, no environment, no I/O; the floor every package composes on (`@lararium/tw5` reads it, below `@lararium/node`).
 */

/** The two codes a refused hand act answers with, everywhere the house reads a hand. */
export type HandRefusalCode = "hand-act-only" | "hand-unattested";

/** What the reading looked at: the process chain of the command that runs the act, or the peer of the socket's line. */
export type HandReads = "branch" | "peer";

/** A refused hand act: its code, and the one sentence that names why and the cure. */
export interface HandRefusal { readonly code: HandRefusalCode; readonly message: string }

/** The second road every refusal names: the glass, where the house raises the ask and the person's password confirms it. */
const GLASS_ROAD = "or at their glass, where the house raises the ask and their password confirms it";

/**
 * Word one refused hand act. `act` names what runs on a hand, as the door's own subject (`` `lares shore remove` ``,
 * `a release`); `line` names the command the person runs, where the door knows it. Each sentence names BOTH roads: the
 * person's own terminal, or their glass (the ceremony window over the keeper).
 */
export function handRefusalOf(code: HandRefusalCode, at: { readonly act: string; readonly reads: HandReads; readonly line?: string }): HandRefusal {
  const run = at.line !== undefined ? `run \`${at.line}\`` : "run it";
  if (code === "hand-act-only") {
    const who = at.reads === "branch" ? "an AI harness stands on this command's branch" : "a seat asked";
    return { code, message: `hand-act-only: ${at.act} runs on a person's hand at a real terminal or their glass, and ${who}. Ask the person to ${run} on their own terminal, ${GLASS_ROAD}.` };
  }
  const what = at.reads === "branch" ? "this command's process chain" : "this line's peer";
  return { code, message: `hand-unattested: ${at.act} runs on a person's hand at a real terminal or their glass, and ${what} reads nothing to attest one. ${run.charAt(0).toUpperCase()}${run.slice(1)} on a terminal whose processes the host can read, ${GLASS_ROAD}.` };
}

/**
 * The verdict a booked asker carries (the door's cached reading of the gate): null where a hand stands, else the refusal code.
 * `cli` names the hand a terminal's peer reading proved; `tab` names the hand a keeper pass proved at the glass, booked for
 * one act after the keeper spent that pass (a frame's own word never books it). Both admit everywhere, `terminal` acts too:
 * `terminal` names an act a person runs at their own hand alone (a retire, a share, a sense hand verb), and the glass's
 * password proof stands beside the terminal's peer reading there (the ruling's "terminal OR glass").
 */
export function askerRefusal(asker: string | undefined, _opts: { readonly terminal?: boolean } = {}): HandRefusalCode | null {
  if (asker === "cli" || asker === "tab") return null;
  return asker === "seat" ? "hand-act-only" : "hand-unattested";
}

/** The wing a hand act rides: the door family that answers it, each refusing by its own code. */
export type HandWing = "promote" | "kapae" | "lei" | "sense" | "shore" | "retire" | "share" | "floor" | "render-output";

/** One hand act's entry: the code every door answers a refused asker with, and the wing that act rides. */
export interface HandAdmitEntry { readonly code: string; readonly wing: HandWing }

const entry = (wing: HandWing, code: string): HandAdmitEntry => ({ code, wing });
const PROMOTE = entry("promote", "promote-needs-hand");
const KAPAE = entry("kapae", "kapae-needs-hand");
const LEI = entry("lei", "lei-needs-hand");
const SENSE = entry("sense", "sense-needs-hand");
const SHORE = entry("shore", "hand-act-only");
const SHARE = entry("share", "share-needs-hand");

/**
 * THE ONE HAND-CODE TABLE (`lar:///custody.hand.admits`): every act a person's hand alone runs, keyed by verb, with the code a
 * door refuses any other asker by and the wing it rides. Each wing's table reads as a view of this one (`handCodesOf`), so a
 * code moves in one entry and every door that answers it moves with it. The codes stay as every caller reads them; the gate's
 * own two (`hand-act-only`, `hand-unattested`) word the sentence (`handRefusalOf`), and a wing's code names the family.
 *
 * An act whose hand-only reach turns on its arguments names its verb and its turn (`shore remove`),
 * so no bare op word reaches a verb table. Keys stay disjoint by construction: an object literal refuses a duplicate key.
 *
 *   promote / kapae   the end of a lost device's seat (`edge-seat-end`) or a guest's (`guest-seat-end`), and the promote panel and the store door's settling entries (a stage's commit, drop or orphan; a kapae's raise, lower),
 *                     and a seat's signature on a promotion approval (`nexus approve open`, `sign`)
 *   lei               a lei (`lei-show` stays open to a seat)
 *   sense             the sense lifecycle verbs that move what the house keeps
 *   shore             the shore's answers to a pending removal (restore, remove); a seat lists, senses and flushes
 *   retire            the daemon island's unmint of a face's wiki shell
 *   share             who reads and writes a bag, and its landing (sealed-store#/the-share-config)
 *   floor             the vessel floor's accept (w26-floor-lane#/the-vessel-pin); a seat reads the status
 *   render-output     derived bytes landing in a bound workspace (a disk write grant)
 */
export const HAND_ADMITS: Readonly<Record<string, HandAdmitEntry>> = Object.freeze({
  "promote-commit": PROMOTE, "promote-drop": PROMOTE, "promote-orphan": PROMOTE, "promote-keep": PROMOTE, "promote-orphan-drop": PROMOTE,
  "nexus-approve-open": PROMOTE, "nexus-approve-sign": PROMOTE,
  "kapae-raise": KAPAE, "kapae-lower": KAPAE, "edge-seat-end": KAPAE, "guest-seat-end": KAPAE,
  "lei-kui": LEI, "lei-unstring": LEI, "lei-restring": LEI,
  promote: SENSE, retire: SENSE, "un-retire": SENSE, purge: SENSE,
  "shore restore": SHORE, "shore remove": SHORE, "shore settle-removal": SHORE,
  "retire-wiki": entry("retire", "retire-needs-hand"),
  "share-set": SHARE, "share-apply": SHARE,
  "floor-accept": entry("floor", "floor-needs-hand"),
  "wiki-render-out": entry("render-output", "render-output-needs-hand"),
});

/** The hand acts a face's own card stands behind, in place of a passphrase: the end of a lost device's seat, and of a guest's. */
export const CARD_ACTS: ReadonlySet<unknown> = new Set(["edge-seat-end", "guest-seat-end"]);

/** The acts on a face's public name, which its root signs: a passphrase opens that root where this vessel holds it, and the face's card grows it where
 *  the vessel joined the face and holds none. */
export const NAME_SIGNING_ACTS: ReadonlySet<unknown> = new Set(["handle-publish", "handle-take-down", "handle-put-back", "handle-rotate", "handle-burn", "handle-attest"]);

/** The code a hand act refuses by, or undefined where the act stands open (never a prototype key). */
export function handCodeOf(act: string): string | undefined {
  return Object.hasOwn(HAND_ADMITS, act) ? HAND_ADMITS[act]!.code : undefined;
}

/**
 * The hand act one invocation names, or null where it names none: the verb itself where the table keys it (`retire-wiki`),
 * else the verb and its `op` (`shore remove`), the way the table keys an act whose hand-only reach turns on its arguments.
 * Case folds, as the doors read a verb; a non-string op names no act.
 */
export function handActOf(verb: string, args: unknown): string | null {
  const v = verb.toLowerCase();
  if (Object.hasOwn(HAND_ADMITS, v)) return v;
  const op = args !== null && typeof args === "object" ? (args as Record<string, unknown>)["op"] : undefined;
  const act = typeof op === "string" ? `${v} ${op.toLowerCase()}` : null;
  return act !== null && Object.hasOwn(HAND_ADMITS, act) ? act : null;
}

/** A view of the one table: each act of the named wings with its code, in the table's own order. */
export function handCodesOf(...wings: readonly HandWing[]): ReadonlyMap<string, string> {
  return new Map(Object.entries(HAND_ADMITS).filter(([, r]) => wings.includes(r.wing)).map(([act, r]) => [act, r.code]));
}
