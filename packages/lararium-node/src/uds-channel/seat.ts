/**
 * THE VERB DOOR'S SEAT (`makeUdsSeat`): one composition's hold on the verb socket. It reads each line or session frame,
 * gates it (the engine's fall, a locked or faceless vessel, the hand and seat walls, the chore face, the
 * face's actor), arbitrates its request id in memory (`AskBook`, beside the answer ring and a write's verdict entry), hands
 * the invocation to the daemon island over the direct channel, and answers once the outcome lands. No receipt rests: a
 * same-id re-ask reads the ring or the entry, joins a running ask, or runs again where neither names it.
 * Heleuma ha: see lararium/mesh/uds-channel-seat.
 */

import type { Socket } from "node:net";
import { faceRefOrdinal, namedFaceOf, seatFaceRefusal, seatKindOf, seatRefusalClass } from "../seat-hand.js";
import { peerKindOf, peerSeatOf, type PeerKind } from "../uds-peer.js";
import { handRefusalOf } from "../hand-act-gate.js";
import { HEARTH_CLOSING, HEARTH_ROSTER_VERB, hearthRosterOf } from "../hearth-roster-read.js";
import { choreAtDoor, entersADrain, FACE_LANE_CHORES, isChore } from "../chore-face.js";
import { pourRefusal } from "../pour-mount.js";
import { litFacesOf, wearInside } from "@lararium/mesh/lit-faces";
import { bindsAlone, readsByName, runsAsHouse } from "../worn-reach.js";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import type { ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { FLOOR_VERBS } from "../floor-verbs.js";
import { newRequestId, verbInputDigest } from "@lararium/mesh/verb-tiddler";
import { ANSWER_HOME_ID } from "@lararium/mesh/lar-uris";
import { VesselUnavailable, AnswerTitleForeign, answerRingOf } from "@lararium/mesh/answer-home";
import { SessionTable, sessionBinding, type SessionBinding, type Hand } from "@lararium/mesh/session-contract";
import { faceScopedId } from "@lararium/mesh/face-scoped-id";
import { switchSession, type SwitchIntent, type SwitchOutcome } from "@lararium/mesh/session-switch";
import { ingestWaveRefusal } from "@lararium/mesh/ingest-wave-budget";
import { inCallScope, ridesAnswerRing, takeCallSteps, READ_VERBS, type CallStep } from "@lararium/mesh/call-touches";
import type { WorkTicket } from "@lararium/mesh/face-lifecycle";
import { ENGINE_TERMINATED, engineTerminatedRefusal } from "../engine-watch.js";
import { AskBook } from "./ask-book.js";
import { serveUdsFront } from "./front.js";
import { makeOutcomeReads } from "./outcome-reads.js";
import { heldAsk, inputDigestOf, isCancelQuery, isReceiptQuery, isVisitOutcome, reusedWithChangedInput, toldOutcome, visitedFaceOf, withheldVisit } from "./outcome.js";
import { makeDoorReceipts } from "./receipts.js";
import { sameAnchor, SLOW_DOOR_CALL_MS, type DoorGate, type Invocation, type SessionAnchor, type UdsChannel, type UdsChannelOptions, type UdsSeat, type UdsSessionSigner, type UdsSessionSupply } from "./shapes.js";

export function makeUdsSeat(opts: UdsChannelOptions): UdsSeat {
  const { standing, claim } = opts;
  const floorVerbs = opts.floorVerbs ?? FLOOR_VERBS;
  const log = opts.onLog ?? (() => { /* quiet */ });
  /**
   * A DOOR CALL THAT RAN LONG SAYS WHERE ITS TIME WENT, one line: the span from this seat's read of the line to its admitted
   * arbitration (the peer reading, the target, the digest, the ring and entry reads), and the span on the island until the
   * outcome landed. A `call` names the word it carries, so the log says which act fills a queue. Monotonic readings (`performance.now()`), an annotation alone: no reading here admits, refuses or ends
   * anything, and a call under {@link SLOW_DOOR_CALL_MS} says nothing.
   */
  const noteSlowCall = (inv: Invocation, requestId: string, readAt: number, admittedAt: number): void => {
    const landedAt = performance.now();
    if (landedAt - readAt < SLOW_DOOR_CALL_MS) return;
    const carried = inv.verb === "call" ? inv.args?.["verb"] : undefined;
    const word = typeof carried === "string" ? `${inv.verb} ${carried.trim().replace(/\s+/g, " ").slice(0, 60)}` : inv.verb;
    log(`slow door call "${word}" (request ${requestId}): ${Math.round(admittedAt - readAt)} ms from the read to the dispatch, ${Math.round(landedAt - admittedAt)} ms on the island until its outcome landed`);
  };
  /**
   * A SESSION ACT THAT RAN LONG SAYS WHERE ITS TIME WENT, the same annotation as a door call's: its whole span, and each step it
   * noted (`noteCallStep`) with the span that step held, so the log names the holder of a long act (a gate on the island, a face's
   * load, a wiki walk). The trail always leaves its table here; an act under {@link SLOW_DOOR_CALL_MS} says nothing.
   */
  const noteSlowAct = (act: string, requestId: string, scoped: string, startedAt: number): void => {
    const trail = takeCallSteps(scoped);
    const endedAt = performance.now();
    if (endedAt - startedAt < SLOW_DOOR_CALL_MS) return;
    log(`slow session act "${act}" (request ${requestId}): ${Math.round(endedAt - startedAt)} ms from its admission to its answer${stepSpans(trail, startedAt, endedAt)}`);
  };

  // The verdict entries a write leaves wait in the vessel's answer store (`answer-home`), memory alone.
  const composite = opts.answers;
  if (composite.defaultWritableBagId() !== ANSWER_HOME_ID) {
    throw new AnswerTitleForeign(`${String(composite.defaultWritableBagId())} (the UDS channel opens over the vessel's answer store, \`answerStore\`)`);
  }

  // THE OWNER'S EPOCH IS THE VESSEL'S LIFE (session-contract): one name for one relation, minted by the store claim.
  const ownerEpoch = claim.life;
  // THE ANSWER RING (`answer-home` `answerRingOf`): the whole outcomes of the verbs this vessel ran, in memory alone. The
  // island hands each across as it concludes; the answer store holds a write's verdict entry and no body.
  const reads = makeOutcomeReads({ composite, ring: answerRingOf(composite) });
  const { heldFieldsOf, entryFieldsOf, retrievedOutcome, awaitOutcome } = reads;
  // THE ASK BOOK: what this door holds in memory about each request id it met in this life (running, abandoned, an act's
  // verdict). An answer that lands in the ring marks the running entry landed: the ring answers from then on.
  const book = new AskBook();
  const unsubLanded = reads.onAnswer((requestId) => book.landed(requestId));
  const { readReceipt, settledReceipt, sessionReceipt } = makeDoorReceipts({ reads, book, ownerEpoch, log });

  // Hand the invocation (verb + args CONTENT) to the daemon worker over the DIRECT
  // MessageChannel (placeVerb → the worker's volatile invocation), then await the
  // outcome via the answer ring and the answer store's change events. The carriers NEVER enter
  // the daemon's documents. A co-located CLI shares the worker's process, so the CRDT summons
  // (the remote-peer transport) would be a pointless content-bloating round-trip.
  const runVerb = async (inv: Invocation, requestId: string, needsEntry = false): Promise<Record<string, unknown>> => {
    reads.owe(requestId);
    opts.placeVerb({
      origin: "channel",
      verb:        inv.verb,
      args:        inv.args ?? {},
      requestedBy: inv.requestedBy,
      requestId,
      ...(inv.face !== undefined && { face: inv.face }),
      ...(inv.face !== undefined && inv.ordinal !== undefined && { ordinal: inv.ordinal }),
      ...(inv.asker !== undefined && { asker: inv.asker }),
      ...(inv.chore !== undefined && { chore: inv.chore }),
      ...(inv.effectKey !== undefined && { effectKey: inv.effectKey }),
    });
    try { return await awaitOutcome(requestId, needsEntry); }
    finally { opts.retireAsk?.(requestId); }
  };

  /** The held asks (`heldAsk`) dispatched here and still holding, by their scoped request id: a withdrawal reaches these alone. */
  const heldInFlight = new Set<string>();

  /**
   * A CANCEL ASKS; IT NEVER COMMANDS (lar:///ha.ka.ba/lararium/mesh/receipt-ledger#/three-receipts). Where nothing this
   * vessel holds names the id (no answer in the ring, no verdict entry, no entry in the book), the book marks it abandoned,
   * so a later dispatch under it in this life refuses. A cancel that meets a running ask or a landed outcome changes nothing.
   */
  const cancelAsk = async (requestId: string): Promise<void> => {
    const entry = await entryFieldsOf(requestId);
    // One turn from here: the ring read and the book's own check, so an answer that landed during the entry read wins.
    if (entry === null && heldFieldsOf(requestId) === null) book.abandon(requestId);
  };

  // EVERY FRAME THIS SEAT HOLDS, until its answer leaves or its caller goes. A seat that closes waits these out:
  // a request mid-arbitration or mid-wait finishes against the book and worker it started on.
  // `arbitrating` counts the frames still inside their own digest / arbitration turn, so a caller that hangs up early
  // never lets the seat read as drained while its arbitration still reads.
  const inFlight = new Set<Socket>();
  const table = new SessionTable(ownerEpoch);
  let closing = false;
  /** The event that ends every hearth-roster plane read still open: the seat's close fires it (`HEARTH_CLOSING`). */
  let interruptRosters: (reason: string) => void = () => {};
  const rosterInterrupt = new Promise<string>((resolve) => { interruptRosters = resolve; });
  /** Flush, then drop: a session's signer leaves only after every save it booked rested sealed. */
  const flushThenDrop = async (signer: UdsSessionSigner | undefined): Promise<void> => {
    if (!signer) return;
    try { await opts.beforeSignerDrops?.(signer); } catch { /* a refused flush keeps its changes in memory; the drop still lands */ }
    opts.signers?.unseat(signer);
    signer.drop();
  };
  const sessionSockets = new Map<Socket, { binding: SessionBinding; sessionId?: string; hand?: Hand; unattested?: boolean; anchor?: SessionAnchor; supply?: UdsSessionSupply; signer?: UdsSessionSigner }>();
  // THE HAND GATE'S READER (`hand-act-gate` reads the same `peerKindOf`): each line or session reads its peer once here and books
  // the reading (the seat's hand, the `cli` asker, or none and unattested), the gate's cached reading for every verb downstream.
  const kindOfPeer = opts.peerKind ?? peerKindOf;
  const sessionTurns = new Map<Socket, Promise<void>>();
  const sessionReply = (sock: Socket, answer: Record<string, unknown>): void => {
    try { sock.write(JSON.stringify(answer) + "\n"); } catch { /* gone */ }
  };
  // The lit set, or null where none reads (no reader, or custody shut): the seat then falls to the worn rule.
  const litOf = async (): Promise<readonly number[] | null> => {
    if (!opts.litOrdinals) return null;
    try { return await opts.litOrdinals(); } catch { return null; }
  };
  const sessionRefuse = (sock: Socket, refusal: string, requestId?: string, message?: string): void =>
    sessionReply(sock, { kind: "session:refused", ...(requestId !== undefined && { requestId }), refusal, ...(message !== undefined && { message }) });
  /** The daemon mount's ordinal, or null where no mount reads (no reader, or the floor): the chore gate then stands aside. */
  const mountOf = (): number | null => opts.mountOrdinal?.() ?? null;
  /** The worn face's ordinal: the one an ask that names none acts as. It may stand lit beside the seated face. */
  const wornOf = (): number | null => opts.wornOrdinal?.() ?? mountOf();
  /** WHICH FACE ANSWERS AN ASK: the one picker (`wearInside`) over the faces lit here. Where no set reads, the face asked stands as the set. */
  const answering = async (named: number | null): Promise<{ readonly ok: true; readonly face: number } | { readonly ok: false; readonly refusal: string; readonly message: string }> => {
    const asked = named ?? wornOf(), lit = await litOf(), set = litFacesOf(lit ?? (asked === null ? [] : [asked]));
    const pick = set.ok ? wearInside(set.faces, named, wornOf()) : null;
    if (pick?.ok) return { ok: true, face: pick.face.ordinal };
    if (pick?.refusal === "face-dark") return pick;
    return { ok: false, refusal: "face-not-worn", message: "face-not-worn: no face wears here, so nobody answers this ask; nothing ran. Wear one: lares wear" };
  };
  /**
   * THE FACE A ONE-SHOT ASK RUNS AS (`worn-reach`): the one it names, else the worn one. Answers the presenter the door writes into the
   * ask, read fresh for that ask; null where the house runs it, or where that face sits at the mount, which answers as itself. A face
   * that stands dark refuses by name, and so does a write where no face wears, so no word falls to another face.
   */
  const faceRoad = async (named: number | null, verb: string, args: Readonly<Record<string, unknown>> | undefined): Promise<{ readonly presenter: string; readonly ordinal: number } | null> => {
    if (runsAsHouse(verb, args)) return null;
    for (;;) {
      const asked = named ?? wornOf();
      if (asked !== null && asked === mountOf()) return null;
      if (asked !== null) await lightSettled(asked);
      const pick = await answering(named);
      if (!pick.ok) {
        // A read with nobody to answer it keeps the herm's own road; a write refuses.
        if (asked === null && (opts.composedOrdinals === undefined || !entersADrain(callInnerVerbOf(verb, args)) || bindsAlone(verb, args))) return null;
        throw new Error(asked === null ? pick.message : shutRefusal(asked, "verb").message);
      }
      const face = pick.face;
      if (asked !== (named ?? wornOf()) || face === mountOf()) continue;
      const key = opts.faceKey?.(face) ?? null;
      if (key === null) throw new Error(shutRefusal(face, "verb").message);
      return { presenter: `0x${key}`, ordinal: face };
    }
  };
  /** Whether `face=` names WHO ASKS: on every read, and on each chore a face's own engine carries. On any other chore it names the face
   *  the act works on (a store record, a folder to list), and the handler reads it. */
  const asksAsNamed = (inner: string): boolean => !isChore(inner) || FACE_LANE_CHORES.has(inner);
  /** The opening a face stands lit under now, or null. */
  const openingOf = (face: number): string | null => { const at = opts.faceLife?.state(face); return at?.kind === "lit" ? at.opening : null; };
  /** The refusal a face the actor will not admit reads: composing while the whole composition gives way to the next (every face closes
   *  then and lights again, so the caller asks again and an outbox keeps the write), closing while its close runs, dark by name where its light refused, shut otherwise. */
  const shutRefusal = (face: number, what: string): { readonly ok: false; readonly refusal: string; readonly message: string } => {
    if (opts.faceLife?.stopped() === true) return { ok: false, refusal: "vessel-composing", message: `vessel-composing: the vessel recomposes, and no ${what} ran; run it again` };
    let line: string | null = null;
    try { line = opts.faceDark?.(face) ?? null; } catch { line = null; }
    if (opts.faceLife?.state(face).kind === "closing") {
      // A CLOSE THE ISLAND'S REFUSAL BEGAN THAT HOLDS OVER UNSEALED SAVES names itself and the line that drives it again.
      return { ok: false, refusal: "face-closing", message: line !== null ? `face-closing: ${line}; no ${what} ran` : `face-closing: face h${face} is closing on this vessel; its saves drain and it takes no new ${what}` };
    }
    return { ok: false, refusal: "face-not-open", message: line !== null ? `face-not-open: ${line}; no ${what} ran` : `face-not-open: face h${face} stands shut on this vessel, and no ${what} ran` };
  };
  /** A FACE STILL LIGHTING HOLDS ITS OWN CALLER, AND NO OTHER: a call naming it joins that light, then meets the gate as the light left
   *  the face (lit, or dark by the name of its refusal). A face named by no ordinal may name any face lighting now, so it joins each. */
  const lightSettled = async (face: number | null): Promise<void> => {
    const life = opts.faceLife;
    if (!life) return;
    const named = face !== null ? [face] : await litOf() ?? [];
    await Promise.all(named.filter((o) => life.known(o) && life.state(o).kind === "lighting").map((o) => life.light(o)));
  };
  /**
   * WORK ON A FACE HOLDS ITS CLOSE, whichever door it came by: a session's verb on the face it wears, or a one-shot line's verb
   * on the face it acts as (the face it names, or the mount). It admits on that face's actor at dispatch, so no write enters a
   * drain, and a held ask hears the close and ends; a face closing refuses `face-closing`, a shut one `face-not-open`. A face the vessel never knew passes ungated.
   */
  const workGate = (face: number): DoorGate | null => {
    const life = opts.faceLife;
    if (!life?.known(face)) return null;
    return { admit: (closing) => {
      const work = life.admitWork(face, closing);
      return work !== null ? { ok: true, work } : shutRefusal(face, "verb");
    } };
  };
  const sessionState = (sock: Socket) => {
    let state = sessionSockets.get(sock);
    if (!state) {
      state = { binding: sessionBinding("socket") };
      sessionSockets.set(sock, state);
      sock.once("close", () => {
        if (state?.sessionId) table.close(state.sessionId);
        void flushThenDrop(state?.signer);
        sessionSockets.delete(sock);
        sessionTurns.delete(sock);
      });
    }
    return state;
  };
  /**
   * THE ANCHOR HOLDS OR THE SESSION ENDS: a vessel that left a bound session's anchor (a dial pin stood, moved or fell)
   * serves it nothing more. The session closes, its signer drops, and the caller opens afresh at the anchor the vessel
   * stands at now. Answers whether it ended the session.
   */
  const anchorLeft = async (sock: Socket, state: NonNullable<ReturnType<typeof sessionSockets.get>>, requestId: string | undefined): Promise<boolean> => {
    if (!opts.sessions || !state.sessionId || !state.supply) return false;
    // A READ THAT FAILS IS NO MOVE: the frame refuses `anchor-unread` and the session stands for the next frame.
    const now = await opts.sessions.anchorNow(state.supply.face.personaGroup).catch((error: unknown) => {
      log(`session anchor read failed: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    });
    if (now === null) {
      if (!closing && !sock.destroyed) sessionRefuse(sock, "anchor-unread", requestId);
      return true;
    }
    if (sameAnchor(state.anchor, now)) return false;
    state.signer?.drop();
    delete state.signer;
    delete state.supply;
    table.close(state.sessionId);
    delete state.sessionId;
    if (closing || sock.destroyed) return true;
    sessionReply(sock, { kind: "session:refused", ...(requestId !== undefined && { requestId }), refusal: "anchor-moved", closed: true });
    sock.end();
    return true;
  };
  const processSession = async (parsed: unknown, sock: Socket): Promise<void> => {
    const frame = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
    const state = sessionState(sock);
    const requestId = typeof frame["requestId"] === "string" ? frame["requestId"] : undefined;
    if (frame["op"] === "session:open") {
      if (state.sessionId) return sessionRefuse(sock, "binding-already-bound", requestId);
      if (typeof frame["faceRef"] !== "string" || !frame["faceRef"] ||
          !["tab", "cli", "watcher", "seat"].includes(String(frame["hand"])) || !requestId) {
        return sessionRefuse(sock, "malformed-message", requestId);
      }
      if (!opts.sessions) return sessionRefuse(sock, "no-session-door", requestId);
      if (frame["faceRef"] === "worn") {
        const worn = await answering(null);
        if (!worn.ok) return sessionRefuse(sock, worn.refusal, requestId, worn.message);
        frame["faceRef"] = `h${worn.face}`;
      }
      // THE PEER BINDS THE HAND (`uds-peer`): ANY session opened from a harness's branch (`cli`, `tab`, `watcher` alike) wears
      // the seat's hand and profile, so no hand a client names lifts a harness's line past the seat's gates.
      // A PEER NOTHING READS BOOKS NO HAND: the session keeps the hand it names for its profile, but a hand-only act refuses
      // `hand-unattested` and no call it places carries an asker (hitl-reads-a-hand).
      const peer: PeerKind = frame["hand"] !== "seat" ? await kindOfPeer(sock) : "hand";
      // A FRAME MARKED BY A SEAT OPENS THE SEAT'S PROFILE, as its one-shot line reads it: the mark never rides a `cli` hand.
      if (peer === "ai" || seatKindOf(frame) !== null) frame["hand"] = "seat";
      if (closing || sock.destroyed) return;
      // THE AI SEAT OPENS A FACE INSIDE THE LIT SET: a `seat` hand (or a frame marked `seat: "ai"`) naming a face outside it refuses.
      // The set reads only where a seat names a face, so no other opening touches custody.
      const seatAsks = (frame["hand"] === "seat" || seatKindOf(frame) !== null) && faceRefOrdinal(frame["faceRef"]) !== null;
      const seatRefused = !seatAsks ? null : seatFaceRefusal({ seat: frame["hand"] === "seat" ? "ai" : seatKindOf(frame), named: faceRefOrdinal(frame["faceRef"]), worn: wornOf(), lit: await litOf() });
      if (seatRefused !== null) return sessionRefuse(sock, seatRefusalClass(seatRefused), requestId);
      if (frame["faceRef"] !== undefined) await lightSettled(faceRefOrdinal(frame["faceRef"]));
      const supplied = await opts.sessions.open({ faceRef: frame["faceRef"] as string, hand: frame["hand"] as Hand })
        .catch((error: unknown) => {
          log(`session door failed: ${error instanceof Error ? error.message : String(error)}`);
          return { ok: false as const, refusal: "door-failed" };
        });
      if (closing || sock.destroyed || sock.writableEnded) return;
      if (!supplied.ok) return sessionRefuse(sock, supplied.refusal, requestId);
      const opened = table.open(state.binding, supplied.supply.face, supplied.supply.profile, supplied.supply.caps ?? []);
      if (!opened.ok) return sessionRefuse(sock, opened.refusal, requestId);
      // NO MESSAGE ROUTES TO A SESSION THAT HOLDS A FACE AND NO SIGNER: a mint that refuses closes the session it opened.
      const minted = await supplied.supply.mint({ table, binding: state.binding, session: opened.session })
        .catch((error: unknown) => {
          log(`session mint failed: ${error instanceof Error ? error.message : String(error)}`);
          return { ok: false as const, refusal: "mint-failed" };
        });
      if (!minted.ok || closing || sock.destroyed) {
        table.close(opened.session.sessionId);
        if (minted.ok) minted.signer.drop();
        return minted.ok ? undefined : sessionRefuse(sock, minted.refusal, requestId);
      }
      state.sessionId = opened.session.sessionId;
      state.hand = frame["hand"] as Hand;
      // A `tab` HAND BOOKS NOTHING ON ITS OWN WORD (rulings/2026-12-10-hand-acts-at-terminal-or-glass): the glass earns `tab`
      // only by a keeper pass its person's password proved for one act, and no frame carries that pass here; so a session that
      // names `tab` keeps the hand for its profile and reads unattested, as a peer nothing reads does: a hand-only act refuses
      // `hand-unattested` and no call it places carries an asker.
      state.unattested = peer === "unknown" || frame["hand"] === "tab";
      state.anchor = supplied.supply.anchor;
      state.supply = supplied.supply;
      state.signer = minted.signer;
      // P2-4: the session stands seated while its signer stands, so a change written with no call in flight books it.
      const seatFace = opts.siblingFaceOf?.(supplied.supply.presenter);
      opts.signers?.seat({ signer: minted.signer, anchor: supplied.supply.anchor, subject: opened.session.face.proofSubject, ...(seatFace !== undefined ? { face: seatFace } : {}) });
      sessionReply(sock, { kind: "session:opened", requestId, ownerEpoch: opened.session.ownerEpoch,
        sessionId: opened.session.sessionId, generation: opened.session.generation,
        faceRef: opened.session.face.proofSubject, face: `h${supplied.supply.ordinal}`, caps: opened.session.caps });
      return;
    }
    if (frame["op"] === "session:switch") {
      if (table.checkBound(frame, state.binding).ok && await anchorLeft(sock, state, requestId)) return;
      return switchOn(sock, state, frame, requestId);
    }
    if (frame["op"] !== "session:call" && frame["op"] !== "session:close" && frame["op"] !== "session:act" &&
        frame["op"] !== "session:receipt" && frame["op"] !== "session:cancel") return sessionRefuse(sock, "unknown-op", requestId);
    const checked = table.checkBound(frame, state.binding);
    if (!checked.ok) return sessionRefuse(sock, checked.refusal, requestId);
    // A DEAD ENGINE REFUSES BY NAME before any session verb, act, receipt or cancel reads the answer store; a close still closes.
    const sessionFall = opts.engine?.fallen();
    if (sessionFall && frame["op"] !== "session:close") return sessionRefuse(sock, ENGINE_TERMINATED, requestId, engineTerminatedRefusal(sessionFall).message);
    if (frame["op"] !== "session:close" && await anchorLeft(sock, state, requestId)) return;
    if (frame["op"] === "session:close") {
      table.close(checked.session.sessionId);
      const leaving = state.signer;
      delete state.signer;
      delete state.sessionId;
      await flushThenDrop(leaving);
      sessionReply(sock, { kind: "session:closed" });
      sock.end();
      return;
    }
    if (frame["op"] === "session:act") return actOn(sock, state, checked.session.face.proofSubject, frame, requestId);
    if (frame["op"] === "session:receipt" || frame["op"] === "session:cancel") {
      if (!requestId) return sessionRefuse(sock, "malformed-message", requestId);
      const face = checked.session.face.proofSubject;
      if (frame["op"] === "session:cancel") {
        await cancelAsk(faceScopedId(face, requestId));
        // Only a HELD ask this face placed withdraws: the id is scoped to the session's verified face.
        if (heldInFlight.has(faceScopedId(face, requestId))) opts.withdrawAsk?.(faceScopedId(face, requestId));
      }
      sessionReply(sock, { kind: "session:receipt", requestId, receipt: await sessionReceipt(requestId, face) });
      return;
    }
    if (!requestId || typeof frame["verb"] !== "string" || !frame["verb"] ||
        !frame["args"] || typeof frame["args"] !== "object" || Array.isArray(frame["args"]) ||
        !state.supply || typeof state.supply.presenter !== "string" || !state.supply.presenter) {
      return sessionRefuse(sock, "malformed-message", requestId);
    }
    // A FACE ENTRY'S ANSWER RIDES THE SOCKET ALONE (`session:act`), as does a realm verb's that names a face's key: a call's
    // outcome body waits in the vessel's answer ring beside the session's face, so neither rides one.
    if (opts.sessionVerbs?.has(frame["verb"]) || opts.socketVerbs?.has(frame["verb"])) return sessionRefuse(sock, "answers-on-the-socket", requestId);
    // A SPIRIT'S HAND PROPOSES on a call too: a hand-only island verb (`retire-wiki`) refuses a seat session by its code.
    if (state.supply.profile === "seat" && opts.handOnlyActs?.has(frame["verb"])) return sessionRefuse(sock, opts.handOnlyCodes?.get(frame["verb"]) ?? "beyond-profile", requestId);
    if (state.unattested && opts.handOnlyActs?.has(frame["verb"])) return sessionRefuse(sock, "hand-unattested", requestId);
    const opCode = opts.handOnlyOp?.(frame["verb"], frame["args"]) ?? null;
    if (opCode !== null && state.supply.profile === "seat") return sessionRefuse(sock, opCode, requestId);
    if (opCode !== null && state.unattested) return sessionRefuse(sock, "hand-unattested", requestId);
    if (opts.unattendedIngest && (state.supply.profile === "seat" || state.unattested)) frame["args"] = opts.unattendedIngest(frame["verb"], frame["args"]) as Record<string, unknown>;
    // NO SILENT STEWARD (`chore-face`): the daemon runs a chore on its mount's authority, so the session's face meets
    // `actingFaceOf` before any signer books or anything places; one wearing another lit face refuses by name, naming both.
    const mount = mountOf();
    const pours = state.supply.ordinal === mount ? pourRefusal(frame["verb"], frame["args"] as Record<string, unknown>, opts.pourReturns?.() ?? null) : null;
    if (pours !== null) return sessionRefuse(sock, "mount-pours", requestId, pours);
    // THE LANE READS THE INNER VERB: a `call` meets the gate as the verb its word names (`callInnerVerbOf`), never as its envelope.
    const chore = choreAtDoor({ verb: frame["verb"], args: frame["args"] as Record<string, unknown>, face: state.supply.ordinal, mount,
      lit: isChore(callInnerVerbOf(frame["verb"], frame["args"] as Record<string, unknown>)) ? await litOf() : null,
      composed: opts.composedOrdinals?.(),
      hand: state.hand ?? "cli", session: checked.session.sessionId, generation: checked.session.generation });
    if (chore !== null && !chore.ok) return sessionRefuse(sock, chore.refusal, requestId, chore.message);
    if (closing || sock.destroyed || !state.supply) return;
    const args = (frame["args"] ?? {}) as Record<string, unknown>;
    const face = checked.session.face.proofSubject;
    // EACH FACE LIVES ONE LIFE: the call admits as work on the face the session wears, at its dispatch, after arbitration.
    const gate = workGate(state.supply.ordinal);
    // THE SIGN DOOR'S BOOKING: the daemon island signs a sealed record through the session that placed this call, for
    // the call's life and under its verb alone; the booking drops when the call concludes or its socket goes.
    const release = opts.signers && state.signer && state.supply
      ? opts.signers.hold(faceScopedId(face, requestId), frame["verb"], { signer: state.signer, anchor: state.supply.anchor, subject: face,
        ...((): { face?: string } => { const key = opts.siblingFaceOf?.(state.supply!.presenter); return key !== undefined ? { face: key } : {}; })() })
      : () => {};
    await new Promise<void>((resolve) => {
      const closed = () => resolve();
      sock.once("close", closed);
      handle({ verb: frame["verb"], args, requestId: faceScopedId(face, requestId),
        requestedBy: state.supply!.presenter, face: checked.session.face.proofSubject, ordinal: state.supply!.ordinal, ...(state.unattested ? {} : { asker: state.hand ?? "cli" }),
        ...(typeof frame["effectKey"] === "string" && { effectKey: faceScopedId(face, frame["effectKey"]) }) }, sock, requestId,
        () => { sock.off("close", closed); resolve(); }, chore?.ok ? chore.mark : undefined, gate ?? undefined);
    }).finally(release);
  };
  /**
   * `session:switch`: the five-step fence over THIS socket's session (`switchSession`). The frame rides the bound
   * envelope (`faceRef` names the face worn now), `expectedGeneration` (the generation it leaves, equal to the
   * envelope's) and `target`, the target face's hint, which the door verifies afresh as the preflight. The intent and
   * the outcome rest in the vessel's sealed switch-act entry and land before the step after them.
   * The new signer lands on the socket's state the moment it mints, so a socket that goes mid-switch drops it with
   * the rest; a switch that cannot commit, or whose socket went, closes this session, and the caller opens afresh.
   * A refusal names a code; the detail stays in this vessel's log.
   */
  /**
   * `session:act`: one sealed act that acts as a face, run on the custody door's chain as the session's face. The act's
   * `face` or `handleIndex` names the session's face or refuses `face-record-other-face`. An act keyed by `face` that names
   * none takes the session's as `face`; an act keyed by `handleIndex` alone (crossing.sign and .witness, carriage.accept,
   * persona.recovery-contact.enrol, persona.confirm, selves.carry and .clear) names it by that key, and naming none refuses
   * `bad-args` at the act's own reading, which takes no `face`. Its arguments
   * and its answer ride this socket alone, as a custody frame's do: the receipt it leaves names the act and the face
   * (its digest covers those two, never an argument), and no outcome body rests anywhere.
   * A RETRY UNDER ONE requestId READS THE RECEIPT OF THE ACT THAT RAN under it, whatever arguments it carries: an act
   * runs once per id, and its answer, which rode the first socket alone, never survives a hang-up.
   * The ask book holds the act's verdict in memory for this life, so a retry reads it there.
   * The act counts as work the seat waits out on close. An act that throws once running answers its own error,
   * `act-faulted`, and its receipt reads error.
   */
  const actOn = async (sock: Socket, state: NonNullable<ReturnType<typeof sessionSockets.get>>, face: string,
    frame: Record<string, unknown>, requestId: string | undefined): Promise<void> => {
    const name = frame["act"];
    const given = frame["args"] ?? {};
    if (!requestId || typeof name !== "string" || !name || !given || typeof given !== "object" || Array.isArray(given) || !state.supply) {
      return sessionRefuse(sock, "malformed-message", requestId);
    }
    if (!opts.sessionActs) return sessionRefuse(sock, "no-session-acts", requestId);
    if (!opts.sessionActs.names.has(name)) return sessionRefuse(sock, "act-rides-the-custody-door", requestId);
    // A SPIRIT'S HAND PROPOSES: the seat profile never runs an act the operator's hand alone runs.
    if (state.supply.profile === "seat" && opts.handOnlyActs?.has(name)) return sessionRefuse(sock, opts.handOnlyCodes?.get(name) ?? "beyond-profile", requestId);
    if (state.unattested && opts.handOnlyActs?.has(name)) return sessionRefuse(sock, "hand-unattested", requestId);
    const args = given as Record<string, unknown>;
    // An act names its face by `face` or by `handleIndex`; either naming another face refuses. An act that names none
    // gets the session's face as `face`, which an act keyed by `handleIndex` alone refuses `bad-args`; one that names it
    // keeps the key it named, and no other (an act takes only its keys).
    for (const key of ["face", "handleIndex"] as const) {
      if (args[key] !== undefined && args[key] !== state.supply.ordinal) return sessionRefuse(sock, "face-record-other-face", requestId);
    }
    const bound = args["handleIndex"] !== undefined ? args : { ...args, face: state.supply.ordinal };
    const scoped = faceScopedId(face, requestId);
    const action = `act:${name}`;
    const run = opts.sessionActs.run;
    const worn = { ordinal: state.supply.ordinal, presenter: state.supply.presenter };
    // EACH FACE LIVES ONE LIFE: the act admits as work on its face's actor before its arbitration, and holds that face's close
    // until it settles; a face closing refuses `face-closing`, a shut one `face-not-open`.
    const life = opts.faceLife;
    let work: WorkTicket | null = null;
    if (life?.known(worn.ordinal)) {
      work = life.admitWork(worn.ordinal);
      if (work === null) { const shut = shutRefusal(worn.ordinal, "act"); return sessionRefuse(sock, shut.refusal, requestId, shut.message); }
    }
    arbitrating += 1;
    let ran = false;
    try {
      const digest = await verbInputDigest({ verb: action, args: {}, face });
      const verdict = book.begin(scoped, digest, action);
      if (verdict.verdict === "standing") {
        return sessionReply(sock, { kind: "session:receipt", requestId, receipt: await sessionReceipt(requestId, face) });
      }
      if (verdict.verdict === "refuse") return sessionRefuse(sock, verdict.reason, requestId);
      let answer: Record<string, unknown>;
      ran = true;
      const startedAt = performance.now();
      try {
        // AN ACT RUNS IN ITS OWN SCOPE (`call-touches`), so the wait lines name its steps.
        answer = await inCallScope(scoped, () => run(name, bound, worn));
      } catch (error) {
        log(`session act ${name} faulted for ${requestId}: ${error instanceof Error ? error.message : String(error)}`);
        answer = { status: "error", reason: "act-faulted" };
      } finally { noteSlowAct(name, requestId, scoped, startedAt); }
      const status = answer["status"] === "error" ? "error" : "done";
      book.settle(scoped, status, digest, action);
      sessionReply(sock, { kind: "session:act-result", requestId, answer });
    } finally {
      if (ran) { try { opts.sessionActs?.settled?.(name, bound); } catch (error) { log(`session act ${name} settle hook failed: ${error instanceof Error ? error.message : String(error)}`); } }
      work?.done();
      arbitrating -= 1;
      if (idle()) drained?.();
    }
  };
  // The acts rest in the vessel's own sealed entry, never in a document the face's fleet syncs (`switch-act-log`).
  const writeSwitchAct = async (act: SwitchIntent | SwitchOutcome): Promise<void> => {
    if (!opts.switchActs) throw new Error("no switch-act log stands on this seat");
    await opts.switchActs.write(act);
  };
  const switchOn = async (sock: Socket, state: NonNullable<ReturnType<typeof sessionSockets.get>>,
    frame: Record<string, unknown>, requestId: string | undefined): Promise<void> => {
    const hint = frame["target"];
    if (!requestId || typeof hint !== "string" || !hint || frame["expectedGeneration"] !== frame["generation"]) {
      return sessionRefuse(sock, "malformed-message", requestId);
    }
    if (!opts.sessions || !state.hand) return sessionRefuse(sock, state.hand ? "no-session-door" : "unknown-session", requestId);
    if (!opts.switchActs) return sessionRefuse(sock, "no-switch-act-log", requestId);
    const door = opts.sessions;
    const hand = state.hand;
    const gone = (): boolean => closing || sock.destroyed || sessionSockets.get(sock) !== state;
    const result = await switchSession({
      table, binding: state.binding,
      envelope: { ownerEpoch: frame["ownerEpoch"] as string, sessionId: frame["sessionId"] as string,
        generation: frame["generation"] as number, faceRef: frame["faceRef"] as string },
      preflight: async () => {
        const supplied = await door.open({ faceRef: hint, hand });
        if (!supplied.ok) return supplied;
        // ONE SESSION BINDS ONE (face, anchor): a proof made at another anchor than the session's own moves nothing.
        if (!sameAnchor(state.anchor, supplied.supply.anchor)) return { ok: false, refusal: "anchor-moved" };
        return { ok: true, target: { face: supplied.supply.face, profile: supplied.supply.profile, supply: supplied.supply } };
      },
      writeIntent: writeSwitchAct,
      fence: async () => { const leaving = state.signer; delete state.signer; delete state.supply; await flushThenDrop(leaving); },
      commit: async (session, target) => {
        if (gone()) return { ok: false, refusal: "session-closed" };
        const minted = await target.supply.mint({ table, binding: state.binding, session });
        if (!minted.ok) return minted;
        // The socket's state owns the signer from here: its close handler drops it.
        state.signer = minted.signer;
        state.supply = target.supply;
        if (gone()) { minted.signer.drop(); return { ok: false, refusal: "session-closed" }; }
        opts.signers?.seat({ signer: minted.signer, anchor: target.supply.anchor, subject: session.face.proofSubject });
        return { ok: true };
      },
      writeOutcome: writeSwitchAct,
      log: (line) => log(line),
    });
    const bound = table.bound(state.binding);
    if (!result.ok || gone() || bound === null) {
      if (result.ok || result.closed || bound === null) {
        state.signer?.drop();
        delete state.signer;
        delete state.supply;
        if (state.sessionId) table.close(state.sessionId);
        delete state.sessionId;
        if (gone()) return;
        sessionReply(sock, { kind: "session:refused", requestId, refusal: result.ok ? "session-closed" : result.refusal, closed: true });
        sock.end();
        return;
      }
      return sessionRefuse(sock, result.refusal, requestId);
    }
    sessionReply(sock, { kind: "session:switch-result", requestId, outcome: result.switched ? "switched" : "unchanged",
      ownerEpoch: result.session.ownerEpoch, sessionId: result.session.sessionId, generation: result.session.generation,
      faceRef: result.session.face.proofSubject });
  };
  const queueSession = (parsed: unknown, sock: Socket): void => {
    sessionState(sock);
    if (closing) { sock.end(); return; }
    const prior = sessionTurns.get(sock) ?? Promise.resolve();
    const next = prior.then(() => processSession(parsed, sock));
    // A fault answers a fixed code under the frame's own requestId, so the caller's waiter matches it; the detail is logged.
    const requestId = parsed && typeof parsed === "object" && typeof (parsed as Record<string, unknown>)["requestId"] === "string"
      ? (parsed as Record<string, unknown>)["requestId"] as string : undefined;
    sessionTurns.set(sock, next.catch((error) => {
      log(`session frame failed: ${error instanceof Error ? error.message : String(error)}`);
      sessionRefuse(sock, error instanceof VesselUnavailable ? error.refusal : "session-fault", requestId);
    }));
  };
  let arbitrating = 0;
  let drained: (() => void) | null = null;
  const idle = (): boolean => inFlight.size === 0 && arbitrating === 0;
  const settleOne = (sock: Socket): void => {
    if (inFlight.delete(sock) && idle()) drained?.();
  };
  /** EVERY CALL RUNS IN ITS OWN SCOPE (`call-touches`). */
  const handle = (parsed: unknown, sock: Socket, sessionRequestId?: string, onSessionReply?: () => void, mark?: ChoreReceiptMark, gate?: DoorGate): void => {
    const callId = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>)["requestId"] : undefined;
    if (typeof callId !== "string" || callId.length === 0) return handleCall(parsed, sock, sessionRequestId, onSessionReply, mark, gate);
    return inCallScope(callId, () => handleCall(parsed, sock, sessionRequestId, onSessionReply, mark, gate));
  };
  const handleCall = (parsed: unknown, sock: Socket, sessionRequestId?: string, onSessionReply?: () => void, mark?: ChoreReceiptMark, gate?: DoorGate): void => {
    // The receipt mark of a dispatched chore (`ChoreReceiptMark`: the acting face, the asker's hand, its session), carried on
    // its answer as `chore`; unset for a read or a refusal. A session's door hands it in; a one-shot's deferred tick reads it.
    let choreMark: ChoreReceiptMark | undefined = mark;
    /** The opening each lit face stands under as this call begins: a face that closed since answers nothing it read, even lit again. */
    const openings = new Map([mountOf(), ...(opts.composedOrdinals?.() ?? [])].flatMap((o) => { const at = o === null ? null : openingOf(o); return at === null ? [] : [[o, at] as const]; }));
    /** A session line written as its own frame (a refusal the actor answered first, or the reply itself). */
    const writeLine = (payload: Record<string, unknown>): void => {
      try {
        const line = JSON.stringify(payload) + "\n";
        if (sessionRequestId === undefined) sock.end(line);
        else sock.write(line);
      } catch { /* gone */ }
    };
    /**
     * A LIT FACE RECEIVES VISITS, AND ITS ACTOR HANDS THE ANSWER OVER. The island reads whose place an address names and answers with
     * that face (`visitedFaceOf`), so the door reads no name of its own: the answer leaves through the visited face's one delivery turn,
     * and a face that shut, or began to close, answers its own refusal and no body. A visit that names no face this vessel holds refuses.
     */
    const answerLine = (payload: Record<string, unknown>): void => {
      if (!isVisitOutcome(payload)) return writeLine(payload);
      const face = visitedFaceOf(payload), life = opts.faceLife;
      const refused = (refusal: string, message: string): void => writeLine({
        ...(sessionRequestId !== undefined ? { kind: "session:result", requestId: sessionRequestId } : {}), status: "error", errorMessage: message, refusal: { reason: refusal } });
      if (face === null || !life?.known(face)) return refused("visit-face-unknown", "visit-face-unknown: the answer read another face and names none this vessel holds, so nothing it carried crossed; ask again");
      const closed = (why: string): void => refused("face-not-open", why);
      const stood = openings.get(face);
      const visit = stood === undefined || openingOf(face) === stood ? life.admitVisit(face, closed) : null;
      if (visit !== null) return visit.deliver(() => writeLine(payload), closed);
      if (stood !== undefined) return closed(`face-not-open: face h${face} closed before its answer left, so nothing it holds crossed`);
      const shut = shutRefusal(face, "visit");
      refused(shut.refusal, shut.message);
    };
    /** A session refusal by its code. */
    const refuseSession = (refusal: string): void => sessionRefuse(sock, refusal, sessionRequestId);
    /** The admitted work's release: the face's close waits out every admitted dispatch until it settles. */
    let settled = (): void => {};
    /** Release the work when the verb itself settles: a caller that left withdraws its ask. */
    const releaseWhenSettled = (run: Promise<unknown>): void => {
      run.then(() => settled(), () => settled());
    };
    /** The held ask's withdrawal, once it runs; a face that closed before that leaves `faceClosed`, and the ask withdraws as it starts. */
    let withdrawHeld: (() => void) | null = null;
    let faceClosed = false;
    /**
     * A DROPPED LINE WITHDRAWS ITS HELD ASK: a socket that closes while a held ask (`heldAsk`) still holds tells the island, once.
     * Any other ask runs on past its caller's hang-up, its outcome owed to a later read, as its dispatch promised.
     */
    const withdrawOnHangUp = (run: Promise<unknown>, inv: Invocation, requestId: string): void => {
      const withdraw = opts.withdrawAsk;
      if (withdraw === undefined || !heldAsk(inv.verb, inv.args)) return;
      heldInFlight.add(requestId);
      const gone = (): void => withdraw(requestId);
      withdrawHeld = gone;
      if (faceClosed) gone();
      sock.once("close", gone);
      const off = (): void => { sock.off("close", gone); heldInFlight.delete(requestId); withdrawHeld = null; };
      run.then(off, off);
    };
    /**
     * THE CALL ADMITS ON THE FACE'S ACTOR before its arbitration, with no await between the actor's yes and the book's turn: a
     * refusal answers and nothing runs. Admitted work holds the face's close (its drain waits) until it settles, so no
     * write enters a drain.
     */
    const admit = (holds: boolean): boolean => {
      if (!gate) return true;
      const ticket = gate.admit(holds ? () => { faceClosed = true; log("a listening call ends with its face; its caller may ask again"); withdrawHeld?.(); } : undefined);
      if (!ticket.ok) { fail(ticket.message, ticket.refusal); return false; }
      settled = () => ticket.work.done();
      return true;
    };
    const respond = (answer: Record<string, unknown>): void => {
      void (async () => {
        const named = choreMark !== undefined ? { ...answer, chore: choreMark } : answer;
        const payload = sessionRequestId === undefined ? named : {
          kind: "session:result", ...named, requestId: sessionRequestId,
        };
        const visited = visitedFaceOf(payload);
        if (visited !== null) await lightSettled(visited);
        // THE CHECK AND THE WRITE IN ONE TURN: past every await, the visited face's actor reads its opening and writes, or refuses.
        answerLine(payload);
      })().catch((error) => {
        log(`session reply failed: ${error instanceof Error ? error.message : String(error)}`);
        refuseSession("session-fault");
      })
        .finally(() => onSessionReply?.());
    };
    if (!inFlight.has(sock)) {
      inFlight.add(sock);
      sock.once("finish", () => settleOne(sock));   // this side wrote its answer
      sock.once("close",  () => settleOne(sock));   // or the caller went away
      if (sock.destroyed || sock.writableFinished) settleOne(sock);
    }
    const fail = (msg: string, reason?: string) => {
      // NOTHING RAN, SO THE NEXT COMPOSITION ANSWERS: the ask leaves this seat's count, or its close would wait on it.
      if (reason === "vessel-composing" && sessionRequestId === undefined && opts.askAgain && !sock.destroyed) { settleOne(sock); opts.askAgain(parsed, sock); return; }
      respond({ status: "error", errorMessage: msg, ...(reason !== undefined && { refusal: { reason } }) });
    };
      if (parsed && typeof parsed === "object" && (parsed as { op?: unknown }).op === "session:open") {
        queueSession(parsed, sock);
        return;
      }
      // A DEAD ENGINE REFUSES BY NAME, BEFORE ANY HANDLER RUNS (`engine-watch`). A receipt answers from the door's memory
      // alone; every other line (a verb, a cancel, the roster's plane reads) refuses `engine-terminated` and nothing runs.
      const fall = opts.engine?.fallen();
      if (fall) {
        if (isReceiptQuery(parsed)) { respond(settledReceipt(parsed.requestId, fall) as unknown as Record<string, unknown>); return; }
        const refused = engineTerminatedRefusal(fall);
        if (sessionRequestId !== undefined) { refuseSession(refused.refusal); onSessionReply?.(); return; }
        return fail(refused.message, refused.refusal);
      }
      // THE HEARTH ROSTER READS WHAT THIS CHANNEL HOLDS (`hearth-roster-read`): the sessions bound on this socket, the worn slot
      // and the worn faces' intent planes. A read, so it never reaches `placeVerb` and marks nothing, and it answers a locked
      // vessel too: the sessions stand whatever custody holds, and a plane that cannot read says why.
      // A READ NEVER HOLDS THE DRAIN: the roster's socket leaves the frames this seat waits out and counts in no arbitration,
      // so a plane read that hangs (an Automerge or board read) never keeps the vessel from closing. The close interrupts it
      // instead (`rosterInterrupt`, an event and never a timer), and every face still unread answers `vessel-closing`.
      if (sessionRequestId === undefined && (parsed as { verb?: unknown } | null)?.verb === HEARTH_ROSTER_VERB) {
        settleOne(sock);
        const asked = (parsed as { requestId?: unknown }).requestId;
        // The id echoes back only as a short token; any other id the caller sent is replaced, never repeated.
        const requestId = typeof asked === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(asked) ? asked : newRequestId();
        void (async () => {
          const asker = seatKindOf(parsed) !== null || await peerSeatOf(sock) === "ai" ? "seat" as const : "hand" as const;
          const local = [...sessionSockets.values()].flatMap((state) => state.sessionId && state.supply && state.hand && state.anchor
            ? [{ session: state.sessionId, face: state.supply.ordinal, hand: state.hand, anchor: state.anchor.kind }] : []);
          const output = await hearthRosterOf({ worn: wornOf(), composed: opts.composedOrdinals?.() ?? [], lit: await litOf(), local, asker,
            interrupt: rosterInterrupt, ...(opts.hearthPlanes ? { planes: opts.hearthPlanes } : {}) });
          if (!sock.destroyed) respond({ status: "done", requestId, results: { summary: { ok: true, output } } });
        })().catch((err: unknown) => { if (!sock.destroyed) fail(err instanceof Error ? err.message : String(err)); });
        return;
      }
      // A LOCKED VESSEL FAILS CLOSED, AND A FACELESS PLACE HOLDS NO FACE: with the vessel standing refused (the
      // key shut, or no face founded here), a session's frame and a cancel refuse by that name.
      // THE FLOOR STILL ANSWERS: a one-shot floor verb runs on the floor (below), and every other act refuses by the same
      // name; a floor answer waits in the answer store's memory and rests nowhere.
      const standingRefused = standing;
      if (standingRefused && (sessionRequestId !== undefined || isCancelQuery(parsed))) return fail(standingRefused.message, standingRefused.refusal);
      if (standingRefused && isReceiptQuery(parsed)) {
        // The floor answers from its memory alone: an answer it still holds reads back; any other refuses by name.
        void retrievedOutcome(parsed.requestId).then((held) => held
          ? respond({ requestId: parsed.requestId, state: held["status"], ...(held["results"] !== undefined ? { results: held["results"] } : {}),
            ...(held["body"] !== undefined ? { body: held["body"] } : {}), ...(held["visit"] !== undefined ? { visit: held["visit"] } : {}),
            ...(held["errorMessage"] !== undefined ? { errorMessage: held["errorMessage"] } : {}), ...(held["refusal"] !== undefined ? { refusal: held["refusal"] } : {}) })
          : fail(standingRefused.message, standingRefused.refusal), (err) => fail(err instanceof Error ? err.message : String(err)));
        return;
      }
      // READ-ONLY QUERIES NEVER REACH `placeVerb`.
      // BOTH DOORS BELOW COUNT AS WORK THE SEAT WAITS OUT: a caller that hangs up while its cancel or its read still reads
      // the answer store never lets the seat read as drained under them.
      const tended = (work: Promise<void>): void => {
        arbitrating += 1;
        void work.finally(() => { arbitrating -= 1; if (idle()) drained?.(); });
      };
      if (isReceiptQuery(parsed)) {
        tended(readReceipt(parsed.requestId).then(
          (answer) => { respond(answer as unknown as Record<string, unknown>); },
          (err)    => fail(err instanceof Error ? err.message : String(err)),
        ));
        return;
      }
      if (isCancelQuery(parsed)) {
        // THE ANSWER CARRIES THE VESSEL'S OUTCOME, NEVER THE CALLER'S ABANDONMENT RETOLD
        // (lar:///ha.ka.ba/lararium/mesh/receipt-ledger#/three-receipts). The cancel line already states that its
        // caller withdrew. What it asks back: what this vessel holds for the id after the cancel took its turn. A
        // cancel that met nothing reads `abandoned`; one that met a dispatch reads what the vessel holds for that act,
        // which runs on.
        tended(cancelAsk(parsed.requestId).then(() => readReceipt(parsed.requestId)).then(
          (answer) => { respond(answer as unknown as Record<string, unknown>); },
          (err) => fail(err instanceof Error ? err.message : String(err)),
        ));
        return;
      }

      const oneShot = { ...(parsed as Invocation) };
      delete oneShot.face;
      delete oneShot.ordinal;
      delete oneShot.asker;
      delete oneShot.chore;
      const inv: Invocation = sessionRequestId === undefined ? oneShot : { ...(parsed as Invocation), ...(mark ? { chore: mark } : {}) };
      if (!inv.verb || !inv.requestedBy) return fail("verb + requestedBy required");
      // THE DAEMON BOUNDS THE WAVE IT HANDS ITS ENGINE (`ingest-wave-budget`): an INGEST past one document's wave budget
      // refuses by name before arbitration, so a direct client that skips the gestures' paging meets the bound too.
      const overweight = ingestWaveRefusal(inv.verb, inv.args);
      if (overweight) return fail(overweight.message, overweight.reason);
      // A ENTRY THAT ACTS AS A FACE RIDES THAT FACE'S SESSION: the maintenance frame carries no face, so it serves none.
      if (sessionRequestId === undefined && opts.sessionVerbs?.has(inv.verb)) {
        return fail(`"${inv.verb}" acts as a face, and rides a session of that face`, "face-record-rides-a-session");
      }
      const requestId = inv.requestId ?? newRequestId();
      // H1′: DEFER DISPATCH, NOT SYNCHRONOUSLY. A vessel frozen between the caller's write and this
      // read can thaw well after the caller gave up and destroyed its own end — its FIN/RST sits
      // queued right behind this very `data` event, undelivered only because this process could not
      // run at all. A dispatch made SYNCHRONOUSLY inside this handler runs the verb before that
      // notification ever gets its own turn. ONE `setImmediate` is not enough: `data` and the
      // underlying EOF can land in two separate libuv poll passes (the data chunk resolves this read,
      // the FIN surfaces only on the NEXT one) — measured live, a single deferred tick still saw
      // `readableEnded: false` for an already-half-closed peer. Nesting a second `setImmediate` lets
      // that extra poll pass run first. A live caller never half-closes before its own answer, so an
      // end seen here always means abandonment.
      arbitrating += 1;
      const readAt = performance.now();
      setImmediate(() => setImmediate(() => { void (async () => {
        // A READ WHOSE CALLER LEFT DROPS FIRST, AND MARKS NOTHING. A read verb (`READ_VERBS`: it writes no document) under a
        // caller already gone has nothing to protect: no effect could land twice, so a later line under the same id simply
        // reads. So the hang-up check leads this tick for a read, ahead of the peer reading, the lit set, the target and the
        // digest, and the drop marks nothing: a vessel answering slowly pays nothing for each reader whose budget ran out.
        // Every other verb keeps the drop below (`AskBook.abandon`): an act that could land answers `abandoned` to a retry.
        if (sessionRequestId === undefined && READ_VERBS.has(inv.verb) && (sock.destroyed || sock.readableEnded)) {
          log(`dropped a hung-up "${inv.verb}" read (request ${requestId}): its caller's socket ended before this vessel read it, so it never ran; the caller reads again under any id`);
          return;
        }
        // THE AI SEAT ACTS INSIDE THE LIT SET, read off the seat kind its request line carries (`seat-hand`): a marked call
        // naming a face outside the set refuses by name before any dispatch; the operator's hand (no seat kind) names any open
        // face. The set reads async, so the check rides this deferred tick, and only where a seat names a face.
        // THE PEER BINDS THE SEAT (`uds-peer`): a line with no mark whose peer descends from a harness reads `seat` all the same.
        const peer: PeerKind | null = sessionRequestId === undefined && seatKindOf(parsed) === null ? await kindOfPeer(sock) : null;
        const seat = seatKindOf(parsed) ?? (peer === "ai" ? "ai" : null);
        // THE ASKER THE DOOR READ rides the placed ask (`ctx.asker`): the one-shot line's seat kind, `cli` where the peer reads a
        // hand, and none where the peer reads nothing (hitl-reads-a-hand): a hand-only verb from it refuses `hand-unattested`.
        if (sessionRequestId === undefined) {
          if (seat !== null) inv.asker = "seat";
          else if (peer === "unknown") {
            delete inv.asker;
            if (opts.handOnlyActs?.has(inv.verb) || opts.handOnlyOp?.(inv.verb, inv.args) != null) return fail(handRefusalOf("hand-unattested", { act: `"${inv.verb}"`, reads: "peer" }).message, "hand-unattested");
          } else inv.asker = "cli";
        }
        const named = namedFaceOf(inv.args);
        // THE AI SEAT PROPOSES on a one-shot line as on a session: a hand-only verb refuses the seat by its code before it places.
        if (sessionRequestId === undefined && seat !== null && opts.handOnlyActs?.has(inv.verb)) return fail(`"${inv.verb}" runs on a person's hand; a seat proposes`, opts.handOnlyCodes?.get(inv.verb) ?? "beyond-profile");
        const opCode = sessionRequestId === undefined && seat !== null ? opts.handOnlyOp?.(inv.verb, inv.args) ?? null : null;
        if (opCode === "hand-act-only") return fail(handRefusalOf(opCode, { act: `"${inv.verb}" (it answers a pending removal; a seat lists, senses, flushes and settles its bases)`, reads: "peer", line: "lares shore <restore|remove> <uri>" }).message, opCode);
        if (opCode !== null) return fail(`"${inv.verb}" names a routing field of the wrong shape`, opCode);
        // A malformed routing field refuses whoever asks: the handler would refuse it too, and no shape slips the gate.
        if (sessionRequestId === undefined && opts.handOnlyOp?.(inv.verb, inv.args) === "routing-arg-malformed") return fail(`"${inv.verb}" names a routing field of the wrong shape`, "routing-arg-malformed");
        if (sessionRequestId === undefined && opts.unattendedIngest && (seat !== null || peer === "unknown")) inv.args = opts.unattendedIngest(inv.verb, inv.args) as Record<string, unknown>;
        // AN ASK THAT NAMES NO FACE ACTS AS THE WORN ONE, and a chore that names a lit face acts as that one, each in its own engine.
        // The digest keeps the line as its caller wrote it.
        const unaddressed = sessionRequestId === undefined && named === null;
        // The island alone folds a name to its face, so a read under any name joins each light still running.
        if (readsByName(inv.verb, inv.args)) await lightSettled(null);
        let road: Awaited<ReturnType<typeof faceRoad>> = null;
        try {
          if (unaddressed && standing === null) road = await faceRoad(null, inv.verb, inv.args);
          else if (sessionRequestId === undefined && standing === null && named !== null && opts.composedOrdinals !== undefined && asksAsNamed(callInnerVerbOf(inv.verb, inv.args))) road = await faceRoad(named, inv.verb, inv.args);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return fail(message, message.slice(0, Math.max(0, message.indexOf(":"))) || "face-not-open");
        }
        const mount = mountOf();
        const pours = sessionRequestId === undefined && named === null ? pourRefusal(inv.verb, inv.args, opts.pourReturns?.() ?? null) : null;
        if (pours !== null) return fail(pours, "mount-pours");
        // NO SILENT STEWARD (`chore-face`): a one-shot chore designates its face (the face it names, or with none named the
        // mount, as `face.resolve` answers a seat) and meets `actingFaceOf` on the lit set the seat wall reads, one read for
        // both. The seat naming a lit face other than the mount refuses `chore-face-not-mounted`, naming both. The operator's own
        // hand naming another open face (a seed, an import) keeps its path and carries no mark.
        const oneShotChore = sessionRequestId === undefined && standing === null && (mount !== null || road !== null) && isChore(inv.verb) && !bindsAlone(inv.verb, inv.args) && (seat !== null || named === null || named === mount || road !== null);
        const lit = (seat !== null && named !== null) || oneShotChore ? await litOf() : null;
        const seatRefused = seat === null || named === null ? null : seatFaceRefusal({ seat, named, worn: wornOf(), lit });
        if (seatRefused !== null) return fail(seatRefused, seatRefusalClass(seatRefused));
        if (sessionRequestId === undefined) {
          // THE ONE-SHOT LINE PRESENTS THE WORN FACE ALONE: a line whose `requestedBy` names a lit sibling would present as that
          // face and reach its own lane; a lit sibling acts through a session of its own, which the door binds under this life.
          if (opts.siblingFaceOf?.(inv.requestedBy) !== undefined) {
            return fail("presenter-rides-a-session: this one-shot line names a lit sibling face as its presenter; the line presents the worn face alone, and a sibling acts on a session of its own (`face=N`)", "presenter-rides-a-session");
          }
          // ONLY A WRITE ENTERS A DRAIN: a write (a chore, or a chore-free write into the daemon layer such as realm-feed:
          // `entersADrain`) admits as work on the face it acts as (the face it names, or the mount), as a session's verb does on the
          // face it wears, so no one-shot write enters that face's drain. A read, or an entry of the place, keeps its path.
          const acts = named ?? road?.ordinal ?? mount;
          if (named !== null) await lightSettled(named);
          gate = acts !== null && entersADrain(inv.verb) ? workGate(acts) ?? undefined : undefined;
        }
        if (oneShotChore) {
          const chore = choreAtDoor({ verb: inv.verb, args: inv.args ?? {}, face: (named ?? road?.ordinal ?? mount)!, mount, lit, composed: opts.composedOrdinals?.(), hand: seat !== null ? "seat" : "cli", session: null, generation: null });
          if (chore !== null && !chore.ok) return fail(chore.message, chore.refusal);
          if (chore?.ok) { choreMark = chore.mark; inv.chore = chore.mark; }
        }
        // The worker's own digest formula (`verbInputDigest`, mesh) — async, so computed inside
        // this deferred tick rather than synchronously in the `data` handler above.
        const inputDigest = await inputDigestOf(inv);
        const floorRefused = standing;
        // THE FLOOR'S ONE-SHOT: a floor verb alone runs while the vessel stands refused; its answer waits in the answer
        // store's memory and rests nowhere.
        if (floorRefused && !floorVerbs.has(inv.verb)) {
          const read = await (opts.refusedReads?.(parsed) ?? Promise.resolve(null)).catch(() => null);
          return read !== null ? respond(read) : fail(floorRefused.message, floorRefused.refusal);
        }
        // A READ RIDES THE ANSWER RING AND LEAVES NO ENTRY (`ridesAnswerRing`: a READ verb, no effect key). A write leaves its
        // verdict entry (the act record), and its answer leaves only once that entry stands (`awaitOutcome` `needsEntry`).
        const read = ridesAnswerRing(inv.verb, inv.effectKey);
        const needsEntry = !read && floorRefused === null;
        const waitFailed = (err: unknown): void => {
          fail(err instanceof Error ? err.message : String(err));
        };
        if (sock.destroyed || sock.readableEnded) {
          // A READ, OR A FLOOR VERB, WHOSE CALLER LEFT never runs and marks nothing: the caller asks again under any id.
          if (read || floorRefused !== null) {
            log(`dropped a hung-up "${inv.verb}" ${read ? "read" : "floor invocation"} (request ${requestId}): its caller's socket ended before this vessel dispatched it, so it never ran`);
            return;
          }
          // A WRITE WHOSE CALLER LEFT before this vessel read it never runs, and the book marks it abandoned: a later line
          // under the same id in this life meets the refusal instead of a dispatch that would run it unannounced.
          book.abandon(requestId, inputDigest, inv.verb);
          log(`dropped a hung-up "${inv.verb}" invocation (request ${requestId}) — the caller's own socket had already ended before this vessel could read it; refusing rather than running it unannounced, and marking the id abandoned for this life`);
          return;
        }
        // THE WINNER AT THE INSTANT OF GIVING UP: this causal EOF check, plus the book's own turn just below, are the ONLY
        // abandonment this vessel arbitrates before dispatch — no wall-clock deadline competes with either. Past a "run"
        // verdict `runVerb` calls `placeVerb` unconditionally, and nothing after may un-dispatch it. A caller's own
        // later-expiring wait never reaches back here to cancel; it reads the receipt back by the same request id.
        if (floorRefused === null && !admit(heldAsk(inv.verb, inv.args))) return;
        const entry = await entryFieldsOf(requestId);
        // ONE TURN FROM HERE: the ring, the entry read just above, and the book decide together, so an answer that lands
        // during the entry's read marks the book's entry landed only once the ring already holds it.
        // THE HELD ANSWER: the same id with the same input reads it back and places nothing (a visit's body withheld); the
        // same id with changed input refuses by name. An answer that names no digest compares against the input the book
        // kept for the ask, and reads back where the book kept none.
        const held = heldFieldsOf(requestId) ?? entry;
        if (held !== null) {
          settled();
          const heldDigest = typeof held["input-digest"] === "string" ? held["input-digest"] : book.get(requestId)?.digest;
          if (typeof heldDigest === "string" && heldDigest !== inputDigest) return fail(reusedWithChangedInput(requestId), "request-id-reused-with-changed-input");
          return respond(withheldVisit(toldOutcome(held, requestId)));
        }
        // THE FACE THE ASK WAS READ FOR STILL ANSWERS, checked in the turn that dispatches: a seat that turned meanwhile would run it as another.
        if (road === null ? unaddressed && mount !== mountOf() : road.ordinal === mountOf()) {
          settled();
          return fail("face-turning: the vessel turned to another face before this ask ran, and nothing ran; ask again", "face-turning");
        }
        if (road !== null) Object.assign(inv, { requestedBy: road.presenter, face: `lit:h${road.ordinal}`, ordinal: road.ordinal });
        const verdict = book.begin(requestId, inputDigest, inv.verb);
        if (verdict.verdict === "refuse") {
          settled();
          const why = verdict.reason === "abandoned"
            ? `request-abandoned: this vessel already refused request ${requestId} before dispatch — mint a fresh request id`
            : reusedWithChangedInput(requestId);
          return fail(why, verdict.reason);
        }
        if (verdict.verdict === "standing") {
          // THE SAME ID WHILE THE FIRST RUNS joins its wait, and never a second `placeVerb`. A RE-ASK READS BACK, never
          // the live answer: a visit's body stays withheld under a reused id.
          const awaited = awaitOutcome(requestId, needsEntry);
          releaseWhenSettled(awaited);
          awaited.then((outcome) => { respond(withheldVisit(outcome)); }, waitFailed);
          return;
        }
        // The work releases when the verb itself settles, never when this caller's wait gives up.
        const admittedAt = performance.now();
        const running = runVerb(inv, requestId, needsEntry);
        withdrawOnHangUp(running, inv, requestId);
        releaseWhenSettled(running);
        running.then((outcome) => {
          noteSlowCall(inv, requestId, readAt, admittedAt);
          if (!read && needsEntry) {
            // A WRITE'S VERDICT ENTRY STOOD BESIDE ITS ANSWER: the last settled wave a fall names.
            opts.engine?.settled([]);
          }
          const waits = sessionRequestId === undefined ? opts.waits?.() ?? [] : [];
          respond(waits.length > 0 ? { ...outcome, waits } : outcome);
        }, waitFailed);
      })().catch((error: unknown) => {
        // A fault before the dispatch (the digest, or the entry's read) dispatched nothing; the caller hears a fixed code
        // under its own requestId, and the detail stays in this vessel's log.
        log(`invocation ${requestId} faulted before dispatch: ${error instanceof Error ? error.message : String(error)}`);
        settled();
        if (opts.engine?.note(error, "ledger")) {
          const refused = engineTerminatedRefusal(opts.engine.fallen()!);
          if (sessionRequestId !== undefined) { refuseSession(refused.refusal); onSessionReply?.(); }
          else fail(refused.message, refused.refusal);
          return;
        }
        const named = error instanceof VesselUnavailable ? error.refusal : null;
        if (sessionRequestId !== undefined) { refuseSession(named ?? "session-fault"); onSessionReply?.(); }
        else fail(named ? (error as Error).message : "this vessel faulted before dispatch; nothing ran", named ?? "door-fault");
      }).finally(() => { arbitrating -= 1; if (idle()) drained?.(); }); }));
  };

  return {
    handle,
    handleSessionFrame: queueSession,
    close: async () => {
      closing = true;
      interruptRosters(HEARTH_CLOSING);
      for (const [sock, state] of sessionSockets) {
        if (state.sessionId) table.close(state.sessionId);
        await flushThenDrop(state.signer);
        sock.end();
      }
      if (!idle()) await new Promise<void>((resolve) => { drained = resolve; });
      unsubLanded();
      reads.close();
    },
  };
}

export function startUdsChannel(opts: UdsChannelOptions): UdsChannel {
  const front = serveUdsFront({ claim: opts.claim, ...(opts.onLog ? { onLog: opts.onLog } : {}) });
  front.attach(makeUdsSeat(opts));
  return { close: () => front.close() };
}

/** Each step of a trail with the span it held (to the next step, or to the act's end), joined for one log line; none, nothing. */
export function stepSpans(trail: readonly CallStep[], startedAt: number, endedAt: number): string {
  if (trail.length === 0) return "";
  const first = Math.round(trail[0]!.at - startedAt);
  const spans = trail.map((s, i) => `${s.step} ${Math.round((trail[i + 1]?.at ?? endedAt) - s.at)} ms`);
  return `; ${first > 0 ? `${first} ms before its first step, then ` : ""}${spans.join(" -> ")}`;
}
