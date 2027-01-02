/**
 * face-votums — EACH LIT FACE'S OWN DOOR FOR WHAT IT VOWED, with no engine of its own.
 *
 * A votum rests on a face's intent plane. That face's door reads its authority live (the face's lineage, each device's standing), answers
 * on the face's own turn, and pays it as that face: `run` lands the verb in the wiki it names, wherever that wiki's engine stands. A thing
 * one face leaves for another crosses the same doors (`leave`).
 *
 * One shore per vessel answers them: a node's daemon island, a browser's vessel worker. So no votum pays twice.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-votums
 */
import { coveredMsgOf, findOrThrow, type LeaveAnswer, type LeaveInput } from "@lararium/tw5";
import type { DocHandle } from "@lararium/mesh/automerge";
import type { Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { edgeLedgerDocUrl, fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { FaceAnchor } from "@lararium/mesh/face-anchor";
import { faceRecordsOf, readFace } from "@lararium/mesh/face-reading";
import { faceWho } from "@lararium/mesh/face-who";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { intentPlaneSelf } from "@lararium/mesh/intent-entry";
import type { IntentSigner } from "@lararium/mesh/intent-issue";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { SHORE_VOTUM_VERBS, type ShoreVotumVerb } from "@lararium/mesh/shore-votum";
import { readSiblingFacePlanes, recheckSiblingPlanes } from "@lararium/mesh/sibling-plane-mount";
import { isVerbRefusal, VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import { waitHandle } from "@lararium/mesh/wait-handle";
import { DAEMON_WIKI_SLUG, defaultWritableSlot } from "@lararium/mesh/wiki-recipe";
import { bareId as bareKey } from "./bare-id.js";
import { intentDoorStandings } from "./board-dyad-reader.js";
import { requireDyadReader, type DyadReader } from "./dyad-reader.js";
import type { FaceBindings, SeatStand } from "./face-bindings.js";
import { facesOpening, faceDoors, type FaceDoors } from "./face-doors.js";
import { admitShoreVotum, faceShoreVow, makeFaceIntentDoor, VotumWaits, type FaceIntentDoorPorts, type FaceVowSeat, type VotumOutcome } from "./face-intent-door.js";
import { crossLeave, doorArgsOfVotum, faceLeaveEffect, leaveAct, restLeave, type CrossAnswer, type PlaneRests } from "./face-leave.js";
import { makeSeatSummons, standingOfReading } from "./face-seat-summons.js";
import { kairosActEffect } from "./kairos-act.js";

type DaemonAuth = NonNullable<IslandMsg_Manifest["daemonAuth"]>;
type Effects = ReadonlyMap<string, (args: unknown, at: { readonly intentId: string; readonly pinnedAtom: string }) => Promise<unknown>>;

/** The word a line speaks for a joined face; one that carries no handle reads as such. */
const litWho = (face: { readonly handleIndex?: number }): string => (typeof face.handleIndex === "number" ? faceWho(face.handleIndex) : "a face with no handle");

/** One lit face as its names are read: its handle index in this house, its relation and its key-id. */
export interface FaceOrdinal { readonly handleIndex: number; readonly relation: string | null; readonly keyId?: string }

/** The worn face's door as it stands, with what a shore beside it writes by. */
export interface WornVota { readonly group: string; readonly door: ReturnType<typeof makeFaceIntentDoor>; readonly atom: IntentSigner; readonly plane: DocHandle<LarDoc> }

export interface FaceVotumPorts<C> {
  readonly auth: DaemonAuth;
  readonly siblings: () => ReadonlyMap<string, JoinedFaceAuth>;
  readonly callingFace: FaceBindings["callingFace"];
  /** Whom the face that asks signs as in a wiki, off its proven presenter. */
  readonly signsAs: (ctx: C, at: { readonly presenter?: string }, slug: string) => Promise<string | null>;
  readonly doorOf: FaceBindings["doorOf"];
  readonly dyadReading: DyadReader | undefined;
  readonly handOf: (key: string) => IntentSigner;
  /** The effects a lit face's own door pays beside its verbs: a device that asks to join it. */
  readonly effectsOf?: (ctx: C, face: JoinedFaceAuth) => Effects;
  /** The pet name this house keeps for a face. */
  readonly petOf: (face: FaceOrdinal) => string | null;
  /** Whether the face of that bare key stands lit here. */
  readonly stands: (key: string) => boolean;
  /** Whether a verb has somewhere to run yet; a votum waits until it does. */
  readonly runs: (verb: string) => boolean;
  /** Run one verb as the face of `atomKey`, in the wiki it names. */
  readonly run: (ctx: C, invocation: Verb, atomKey: string) => Promise<Record<string, unknown>>;
  /** Whether the holder of a key may write a bag. */
  readonly edits: (presenter: string, bag: string) => Promise<{ readonly ok: boolean }>;
  /** Whether the worn face writes a bag as its own. */
  readonly wornWrites: (ctx: C, bag: string) => Promise<boolean>;
  /** The layer a bag names for one lit face, and the face that owns it; null where none stands. */
  readonly laneOf: (ctx: C, handleIndex: number, bag: string) => Promise<{ readonly owner: number | null } | null>;
  /** Hold a face's hive while its verb runs. */
  readonly hold: <T>(key: string, pending: Promise<T>) => Promise<T>;
  /** Let go of the documents a sibling's door opened. Absent where the house holds them for more than the door. */
  readonly evict?: (ctx: C, ids: readonly string[]) => void;
  readonly onStop: (stop: () => void) => void;
  readonly log: (line: string) => void;
}

export interface FaceVotums<C> {
  readonly doors: FaceDoors;
  /** The faces whose doors and names stand here, the worn one first. */
  readonly litFaces: () => FaceOrdinal[];
  /** Leave a thing for another face (`LeaveInput`). */
  readonly leave: (ctx: C) => (input: LeaveInput) => Promise<LeaveAnswer>;
  readonly standSibling: (face: JoinedFaceAuth, ctx: C) => Promise<void>;
  /** A face begins to open here; the returned call ends it. A leave waits for every opening before it reads a face as locked. */
  readonly opens: (group: string) => () => void;
  readonly standWorn: (ctx: C, seat: SeatStand, effects: Effects, onSeated?: (at: WornVota) => () => void) => Promise<void>;
  /** The worn face's door heeds again, and its seat summons with it. */
  readonly heedWorn: () => void;
  /** Every door heeds again: a leave that waited on a face's light waits on a door's next pass. */
  readonly flush: () => Promise<void>;
  /** What that face's own door shows of its plane (`intentShowModel`), or null while no door of it stands. */
  readonly shows: (group: string) => ((target?: string) => Promise<Record<string, unknown>>) | null;
  /** A face went dark: nothing here vows or pays for it. */
  readonly left: (group: string) => void;
}

export function faceVotums<C extends { readonly repo: Repo }>(ports: FaceVotumPorts<C>): FaceVotums<C> {
  const { auth, siblings, callingFace } = ports;
  let heedWorn: () => void = () => {};
  /**
   * EACH LIT FACE ANSWERS ITS OWN VOTA ON ITS OWN TURN (`face-doors`): one door per face, by bare atom key. A face's light
   * reaching this house heeds
   * that face's door; its door answers only while it stands; its close waits out the votum in flight and detaches it. The
   * mounted face stands its door over its catalog's entries; a lit sibling stands its own over the plane pair its own signed log
   * names, re-checked here (`sibling-plane-mount`), and never turns the worn slot.
   */
  const intentDoors = faceDoors(ports.log);
  /** The faces still opening, by PersonaGroup: a leave waits for them before it reads who stands lit. */
  const opening = facesOpening();
  /**
   * CUSTODY FACE AGAINST FACE AT THE SHORE (comms-ux-enacts landing 13): each lit face's intent plane and its atom on this vessel,
   * by PersonaGroup, kept while its door stands. The daemon engine's shore reads them: a write that routes into a layer another
   * lit face holds rides as a votum onto THAT face's plane, signed by the vower's own atom, and the holder's door drains it.
   */
  const vowSeats = new Map<string, FaceVowSeat>();
  /** Each lit face's own door by PersonaGroup, kept while that door stands: a vower reads the outcome of a votum it left off the receiving face's own drain. */
  const leaveDoors = new Map<string, { readonly show: (target?: string) => Promise<Record<string, unknown>>; readonly outcomeOf: (id: string) => Promise<VotumOutcome>; readonly outcomeNow: (id: string) => Promise<VotumOutcome>; readonly onSettled: (id: string, wake: () => void) => void; readonly heed: () => Promise<void> }>();
  /** The groups of faces this island has seated: a vower whose face stands among them yet locked now WAITS at the drain, never refuses (its atom reads again when it lights). */
  const seenGroups = new Set<string>();
  /** The vow a writer lays on another lit face's plane, under its own atom. */
  const shoreVow = () => faceShoreVow({ seatOf: (holder) => vowSeats.get(holder) ?? null, vowerOf: (vower) => (vower === null ? null : vowSeats.get(vower)?.atom ?? null), verbs: faceIntentVerbs() });
  /**
   * A FACE LEAVES A THING FOR ANOTHER AT ONCE (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once): a put naming
   * another face's realm becomes a votum the caller's own face vows (`faceShoreVow`: its atom signs holder, verb and arguments) onto the
   * receiving face's intent plane, and that face's own door pays it into its own working layer. Where the face stands lit the call
   * waits for the drain (`outcomeOf`: landed, refused with the drain's words, or owed where a whole pass left it open); where the face
   * stands locked the put rests signed on the sender's own plane (`face-leave`, `restLeave`) and answers owed with its id, and the sender's own door crosses it once both stand lit. No clock decides either.
   */
  const vowLeave = async (entry: { readonly vowerGroup: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string; readonly verb?: ShoreVotumVerb }, holderGroup: string): Promise<LeaveAnswer> => {
    const vow = shoreVow();
    let crossed: CrossAnswer;
    try { crossed = await crossLeave({ vow, outcomeOf: async (holder, id) => {
      // A door that began again while its pass ran answered nothing: the one that stands now answers.
      for (;;) {
        await opening.ended((group) => group === holder);
        const door = leaveDoors.get(holder), read: VotumOutcome = await door?.outcomeOf(id) ?? { status: "owed" };
        if (read.status !== "owed" || leaveDoors.get(holder) === door) return read;
      }
    } }, holderGroup, entry); }
    catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      return { status: "refused", reason: /^([a-z][a-z0-9-]*):/.exec(detail)?.[1] ?? "votum-refused", detail };
    }
    if (crossed.status === "refused") return { status: "refused", reason: /^([a-z][a-z0-9-]*):/.exec(crossed.detail)?.[1] ?? "votum-refused", detail: crossed.detail };
    return crossed.status === "landed" ? { status: "landed", id: crossed.id, outcome: crossed.outcome, ...(crossed.covered === undefined ? {} : { covered: crossed.covered }) } : { status: "owed", id: crossed.id, ...(crossed.waits === undefined ? {} : { waits: crossed.waits }) };
  };
  const petOfLit = ports.petOf;
  const groupOfLit = (handleIndex: number): string | null =>
    (auth.handleIndex === handleIndex ? auth.personaGroupId : [...siblings().values()].find((f) => f.handleIndex === handleIndex)?.personaGroupId) ?? null;
  /** A face lit: every door heeds again, so a put resting on a sender's plane for a face that stood locked crosses now that both stand lit. */
  const flushOwedLeaves = async (): Promise<void> => { await Promise.all([...leaveDoors.values()].map((door) => door.heed().catch(() => {}))); };
  const litFaces = (): FaceOrdinal[] => [
    ...(typeof auth.handleIndex === "number" ? [{ handleIndex: auth.handleIndex, relation: auth.faceRelation ?? null, ...(auth.atom ? { keyId: hearthName(auth.atom.key) } : {}) }] : []),
    ...[...siblings()].flatMap(([key, f]) => typeof f.handleIndex === "number" ? [{ handleIndex: f.handleIndex, relation: f.faceRelation ?? null, keyId: hearthName(key) }] : []),
  ];
  /** The pet name of the lit face a persona group stands for (null where no lit face holds it). */
  const petOfGroup = (group: string): string | null => {
    const face = litFaces().find((f) => groupOfLit(f.handleIndex) === group);
    return face === undefined ? null : petOfLit(face);
  };
  const holderOfPet = (pet: string): string | null => {
    const lit = litFaces();
    const face = lit.find((f) => petOfLit(f) === pet);
    const group = face === undefined ? null : groupOfLit(face.handleIndex);
    return group !== null && vowSeats.has(group) && leaveDoors.has(group) ? group : null;
  };
  /** A face's plane at rest: this island's flush ends once the vessel holds it. */
  const planeRestsOf = (ctx: C): PlaneRests => (plane) => ctx.repo.flush([plane.documentId]);
  const leaveOver = (ctx: C) => async (input: LeaveInput): Promise<LeaveAnswer> => {
    const vowerGroup = callingFace(input.ctx as { presenter?: string })?.personaGroupId;
    if (vowerGroup && !vowSeats.has(vowerGroup)) await opening.ended((group) => group === vowerGroup);
    if (vowerGroup === undefined || vowerGroup === null || !vowSeats.has(vowerGroup)) {
      return { status: "refused", reason: "votum-vower-unseated", detail: "votum-vower-unseated: this call wears no face of this house that holds an atom to sign the leave, so nothing left; `lares wear` names the face to leave it as" };
    }
    // A RENAME RUNS IN THE RECEIVING FACE'S OWN ENGINE, which composes its daemon wiki alone: any other wiki refuses by name, before anything leaves.
    if (input.verb === "tiddler-rename" && input.wiki !== null && input.wiki !== DAEMON_WIKI_SLUG) {
      return { status: "refused", reason: "cross-face-write-refused", detail: `cross-face-write-refused: ${input.address} stands in the wiki ${input.wiki} of the face ${input.face}; a rename left for another face runs in that face's own daemon wiki, so nothing left. \`lares wear\` that face, then rename it there` };
    }
    // WHO LEFT IT, for two readers: a page keeps the id the sender signs by in their own daemon wiki (`leftAs`), and a line a person reads
    // speaks their pet name (`leftBy`). Both come from the calling face; an id the caller's own args bring in drops.
    const { leftAs: _claimed, ...asked } = input.args as Record<string, unknown>;
    const leftAs = await ports.signsAs(ctx, input.ctx as { presenter?: string }, DAEMON_WIKI_SLUG);
    const base: Record<string, unknown> = { ...asked, because: "sibling-lane", ...(leftAs === null ? {} : { leftAs }), ...(input.vower !== null ? { leftBy: input.vower } : {}) };
    // A leave lands where the wiki's own saves land: its working layer.
    const bag = defaultWritableSlot(input.wiki ?? DAEMON_WIKI_SLUG);
    // ONE CALL NAMES ONE LEAVE: the act carries the call's own request id, so the same words left on another day are another votum.
    const act = leaveAct(input.face, input.ctx);
    const entry = { vowerGroup, bag, args: base, act, verb: input.verb };
    // THE LEAVE READS WHO STANDS LIT WHEN IT ACTS. The call that asks counted the lit faces as it began (`input.dark`), and a face beside the
    // worn one may have lit since: a face with no seat here gets looked up again once every face still opening has ended. The sender's own
    // opening stays out of that wait, since a leave its own door pays would hold the very pass its next door waits out.
    const holderNow = (): string | null => input.dark || input.ordinal === null ? holderOfPet(input.face) : groupOfLit(input.ordinal);
    let holderGroup = holderNow();
    if (holderGroup === null || !vowSeats.has(holderGroup)) { await opening.ended((group) => group !== vowerGroup); holderGroup = holderNow(); }
    if (holderGroup === null || !vowSeats.has(holderGroup)) {
      // THE RECEIVING FACE STANDS LOCKED: the put rests, signed, on the sender's own plane and crosses when both stand lit.
      // `owed` answers only once the vessel's store holds the leave; a store that does not take it refuses, and nothing got left.
      try { return { status: "owed", id: await restLeave(vowSeats.get(vowerGroup)!, { face: input.face, bag, args: base, act, verb: input.verb }, faceIntentVerbs(), planeRestsOf(ctx)) }; }
      catch (cause) {
        if (!isVerbRefusal(cause)) throw cause;
        return { status: "refused", reason: cause.reason, detail: cause.message };
      }
    }
    const answer = await vowLeave(entry, holderGroup);
    if (answer.status !== "owed") return answer;
    // The receiving door left the vow open, so it waits on that face's plane: it rests there before the call answers.
    try { await planeRestsOf(ctx)(vowSeats.get(holderGroup)!.plane); return answer; }
    catch (cause) {
      return { status: "refused", reason: "leave-unrested", detail: `leave-unrested: the house's store has not confirmed the words for ${input.face}; they may still land, so read ${input.address} before you leave them again (${cause instanceof Error ? cause.message : String(cause)})` };
    }
  };
  /**
   * ONE DOOR SHAPE FOR EVERY FACE: the door reads live authority (the face's lineage off this island's own replica of the
   * persona-KEL board, and each device's standing off the board fold over the island's OWN replicas of the face's fleet edge
   * board and edge ledger, under a witness over those documents and the KEL board), answers on the face's own turn, and pays a
   * declared votum as that face: the verb presents as the face's own atom, so a lit sibling's cast lands in its own engine.
   */
  const faceIntentDoorOver = async (ctx: C, face: {
    readonly group: string; readonly atom: IntentSigner;
    readonly ownKey: string; readonly plane: DocHandle<LarDoc>; readonly personaPlane: DocHandle<LarDoc>; readonly kelBoard: DocHandle<LarDoc>;
    readonly kelPrefix: string; readonly anchor: FaceAnchor | null; readonly fleetRoot: string; readonly ledger: DocHandle<LarDoc>;
    readonly acting: number | null;
    readonly effects?: ReadonlyMap<string, (args: unknown, at: { readonly intentId: string; readonly pinnedAtom: string }) => Promise<unknown>>;
    readonly hold?: <T>(pending: Promise<T>) => Promise<T>;
  }) => {
    const chainNow = () => personaKelChainForPrefix(face.kelBoard.doc(), face.kelPrefix);
    const fleetBoard = await materializeSharedLarDoc(ctx.repo, fleetEdgeBoardDocUrl(face.fleetRoot), "board:edge-kapae");
    const standings = intentDoorStandings({ repo: ctx.repo, fleetRoot: face.fleetRoot, ownKey: face.ownKey, board: fleetBoard, ledger: face.ledger,
      lineage: () => readFace(chainNow() ?? undefined)?.lineage ?? null, lineageDocs: [face.kelBoard] });
    const key = bareKey(face.atom.key);
    const invocationOf = (id: string, verb: string, args: Record<string, unknown>): Verb => ({
      requestId: id, title: `lar:///lararium.local.vm/verbs/intent-${id}`, action: verb, args, targets: [], batchMode: "atomic", status: "pending", requestedBy: face.atom.key, requestedAt: "",
    });
    /** Every verb a votum runs rides the face's own lane, held under its hive. */
    const runAs = async (id: string, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
      // A SIBLING'S PAID VOTUM RUNS ON ITS OWN LANE: the verb names the face it runs as, so the content fence passes it to the face lane
      // (the mount needs no name; a lane verb with no face named meets the fence as a stranger and refuses).
      if (!ports.runs(verb)) throw new VotumWaits(`${verb} has no handler or verifier here yet`);
      const beside = face.acting !== null && face.group !== auth.personaGroupId;
      const run = ports.run(ctx, { ...invocationOf(id, verb, args), ...(beside ? { face: face.acting } : {}) } as Verb, face.atom.key);
      return face.hold ? face.hold(run) : run;
    };
    const effects = new Map<string, NonNullable<FaceIntentDoorPorts["effects"]> extends ReadonlyMap<string, infer F> ? F : never>(face.effects ?? []);
    effects.set("kairos-act", kairosActEffect((verb, args, id) => runAs(id, verb, args)));
    effects.set("face-leave", faceLeaveEffect({ vowerGroup: face.group, holderOf: holderOfPet,
      vow: shoreVow(),
      outcomeNow: (holder, id) => leaveDoors.get(holder)?.outcomeNow(id) ?? Promise.resolve<VotumOutcome>({ status: "owed" }),
      onSettled: (holder, id, wake) => { leaveDoors.get(holder)?.onSettled(id, wake); },
      wake: () => { void leaveDoors.get(face.group)?.heed(); } }));
    const door = makeFaceIntentDoor({
      group: face.group, atom: face.atom, plane: face.plane, personaRecords: () => faceRecordsOf([face.personaPlane.doc()], face.group),
      kelChain: () => chainNow(), anchor: face.anchor,
      standing: standings.standing, acquisition: standings.acquisition,
      verbs: faceIntentVerbs(), effects,
      // The face gate stands while its door does and its hive stands here; its close or the island's stop ends it.
      admitTurn: () => (intentDoors.open(key) && ports.stands(key) ? { done: () => {} } : null),
      acting: () => face.acting,
      runDeclaredEffect: async (verb, args, at) => {
        if (!ports.runs(verb)) throw new VotumWaits(`${verb} has no handler or verifier here yet`);
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error(`intent effect ${verb}: arguments must be a record`);
        // A SHORE VOTUM PAYS ONLY ON THE VOWER'S WORD (landing 13): its proof verifies, no agent relayed it, and the VOWER holds
        // the write on the bag it names; the holder's door then lands it in the holder's own layer, the proof left out.
        const paid = SHORE_VOTUM_VERBS.has(verb)
          ? await admitShoreVotum(face.group, verb, args as Record<string, unknown>, at.agent,
            ports.edits,
            // THIS PLANE'S FACE MUST HOLD THE BAG: the mounted face's own writable layers, or a lit sibling's own lane by the lit set's owner.
            async (bag) => {
              if (face.group === auth.personaGroupId) return ports.wornWrites(ctx, bag);
              if (face.acting === null) return false;
              // A REFUSAL THE RESOLVER NAMES (a shut face, no seat, a reader's seat, an unreadable roster) passes whole; anything else reads as unheld.
              const lane = await ports.laneOf(ctx, face.acting, bag).catch((cause) => { if (cause instanceof VerbRefusal) throw cause; return null; });
              return lane !== null && lane.owner === face.acting;
            },
            // THIS HOUSE'S ROSTER NAMES THE SIBLINGS: a vower whose atom a face of this vessel holds (never a claim the votum carries).
            { siblingOf: (vowerKey, vowerFace) => {
              if (vowerFace === null) return false;
              const seat = vowSeats.get(vowerFace);
              if (seat !== undefined) return bareKey(seat.atom.key) === bareKey(vowerKey);
              return seenGroups.has(vowerFace) ? "waits" : false;
            } })
          : args as Record<string, unknown>;
        const leftArgs = doorArgsOfVotum(verb, paid, at.intentId);
        const done = await runAs(at.intentId, verb, leftArgs);
        // A DELETE OR A SAVE LEFT OVER THIS FACE'S NEWER WORDS TELLS THIS FACE: the covering lands one msg from the vower at this face's stream (the
        // papalohe road: the entry lands here, kilo's `wire` pass lands the msg at the shrine), naming the title and the heads that hold the words.
        const covered = (done as { covered?: Parameters<typeof coveredMsgOf>[3] } | null)?.covered;
        const by = leftArgs["leftBy"], pet = petOfGroup(face.group);
        const told = covered !== undefined && typeof by === "string" && pet !== null ? coveredMsgOf(by, pet, String(leftArgs["title"]), covered) : null;
        if (told !== null) {
          await runAs(`${at.intentId}-covered`, "msg", told as unknown as Record<string, unknown>)
            .catch((cause) => ports.log(`the covered face ${pet} heard no msg: ${String(cause)}`));
        }
        return done;
      },
      log: ports.log,
    });
    return door;
  };
  /**
   * A LIT SIBLING'S OWN DOOR, stood at its light: the pair its own signed log named when the vessel proved it (`facePlanes`)
   * re-reads here against that log and the verified KEL before either plane is read for a votum; the plane must name itself
   * for this face; the door signs through the face's own door at the vessel and pays under its own hive. A pair that does not prove, or names
   * any other slot kind, mounts nothing, and the face stands no door.
   */
  const standSiblingDoor = async (face: JoinedFaceAuth, ctx: C): Promise<void> => {
    const key = bareKey(face.atom.key), group = face.personaGroupId;
    if (face.facePlanes === undefined) return;
    // WHAT THIS STAND OPENS LEAVES WITH IT: the sibling's two planes, never the shared KEL board. A refusal after opening evicts
    // them (except what the face's standing door still holds), and the door it stands evicts them at its drop.
    const openedIds: string[] = [];
    const evict = (ids: readonly string[]): void => { ports.evict?.(ctx, ids); };
    const refuse = (why: string): void => {
      intentDoors.evictUnheld(key, openedIds, evict);
      ports.log(`face ${key.slice(0, 12)}… stands no intent door: ${why}`);
    };
    const read = readSiblingFacePlanes(face.facePlanes);
    if (!read.ok) return refuse(`${read.refusal}: ${read.detail}`);
    const board = face.personaKel.board ?? auth.personaKel?.board;
    if (!board) return refuse("the manifest names no persona-KEL board to read its lineage from");
    const find = (url: string, what: string) => findOrThrow(ctx.repo, url, `${what} (${litWho(face)})`) as unknown as Promise<DocHandle<LarDoc>>;
    const own = async (url: string, what: string): Promise<DocHandle<LarDoc>> => { const handle = await find(url, what); openedIds.push(handle.documentId); return handle; };
    try {
      const [personaPlane, kelBoard] = await Promise.all([own(read.planes.persona, "the sibling's persona plane"), find(board, "the persona-KEL board")]);
      const recheck = recheckSiblingPlanes({ planes: read.planes, records: faceRecordsOf([personaPlane.doc()], group),
        chain: personaKelChainForPrefix(kelBoard.doc(), face.personaKel.prefix), anchor: face.faceAnchor, group });
      if (!recheck.ok) return refuse(`${recheck.refusal}: ${recheck.detail}`);
      const plane = await own(read.planes.intents, "the sibling's intents plane");
      const self = intentPlaneSelf(plane.doc()), ownBag = personaSiblingBagIds(personaBagIdFor(group))?.intents ?? null;
      if (self !== null && self !== ownBag) return refuse(`intent-plane-misfiled: the plane names itself ${self}`);
      const atom = ports.handOf(face.atom.key);
      if (!ports.stands(key)) return refuse("its hive no longer stands here");
      const ledger = await materializeSharedLarDoc(ctx.repo, edgeLedgerDocUrl(atom.key), "ledger:edge");
      const door = await faceIntentDoorOver(ctx, { group, atom: { key: atom.key, sign: atom.sign }, ownKey: atom.key, plane, personaPlane, kelBoard,
        kelPrefix: face.personaKel.prefix, anchor: face.faceAnchor, fleetRoot: face.deviceEdge.personaRootDid, ledger,
        acting: typeof face.handleIndex === "number" ? face.handleIndex : null, ...(ports.effectsOf ? { effects: ports.effectsOf(ctx, face) } : {}), hold: (pending) => ports.hold(key, pending) });
      if (!siblings().has(key)) return refuse("it closed while its door stood");
      // Its plane and atom seat its vows (a write the worn face makes into its lane rides here), until its drop.
      vowSeats.set(group, { group, plane, atom: { key: atom.key, sign: atom.sign } });
      leaveDoors.set(group, door);
      seenGroups.add(group);
      void flushOwedLeaves();
      // THE LIT LIFE BOUNDS WHAT THE DOOR OPENED: at the face's drop both planes leave this island's Repo cache, so nothing of
      // the sibling's plane pair stays decrypted here or keeps replicating while the face stands dark; a repeat light keeps
      // what the new door holds.
      await intentDoors.stand(key, () => ({ heed: () => door.heed(), attach: () => {
        const wake = (): void => { void door.heed(); };
        personaPlane.on("change", wake);
        const detach = door.attach();
        return () => { detach(); personaPlane.off("change", wake); };
      } }), { opened: [...openedIds], evict });
    } catch (error) {
      intentDoors.evictUnheld(key, openedIds, evict);
      throw error;
    }
  };
  /**
   * THE WORN FACE'S OWN DOOR, over its catalog's entries: it attaches once the intents plane and the persona plane resolve there, and wakes on
   * their own changes alone. `onSeated` hears it stand, with what a shore beside it writes by.
   */
  const standWorn = async (ctx: C, seat: SeatStand, effects: Effects, onSeated: (at: WornVota) => () => void = () => () => {}): Promise<void> => {
    const { group, edge, catalog, onDaemonChange } = seat, intentsBag = personaSiblingBagIds(personaBagIdFor(group))!.intents;
    let stopped = false;
    let doorStop: (() => void) | null = null, doorAttaching = false, doorShutSaid = false;
    const attachDoor = async (): Promise<void> => {
      if (doorStop || doorAttaching || stopped || !auth.atom) return;
      doorAttaching = true;
      const stood = opening.begin(group);
      try {
        const [intentsUrl, personaUrl] = [await catalog.urlOf(intentsBag), await catalog.urlOf(personaBagIdFor(group))];
        if (!intentsUrl || !personaUrl) return;
        // THE DOOR READS LIVE AUTHORITY: the face's lineage off this island's own replica of the persona-KEL board (the boot's
        // chain names the face as it stood at boot, and a rotation merged since then must reach the next effect), and each
        // device's standing off the board fold over the island's OWN replicas of the fleet's edge board and the face's edge
        // ledger (the same ledger the vessel's ring keeps), under a witness over those documents and the KEL board. A dyad
        // reader on another shore (the vessel's answer across the port) carries no witness the island can check, so the door
        // never reads through one; the witnessed documents' changes wake it. The fold stands on every shore by intent: it reads
        // only documents this island replicates from the vessel, so no composed reader gates it.
        const kel = auth.personaKel!;
        if (!kel.board) {
          if (!doorShutSaid) ports.log("the intent door holds shut: the manifest names no persona-KEL board to read the face's lineage from");
          doorShutSaid = true; return;
        }
        const plane = await waitHandle<LarDoc>(ctx.repo, intentsUrl);
        const personaPlane = await waitHandle<LarDoc>(ctx.repo, personaUrl);
        const kelBoard = await waitHandle<LarDoc>(ctx.repo, kel.board);
        const atom = ports.handOf(auth.atom!.key);
        const ownKey = auth.atom?.key ?? atom.key;
        const ledger = await materializeSharedLarDoc(ctx.repo, edgeLedgerDocUrl(ownKey), "ledger:edge");
        const door = await faceIntentDoorOver(ctx, { group, atom: { key: atom.key, sign: atom.sign }, ownKey, plane, personaPlane, kelBoard,
          kelPrefix: kel.prefix, anchor: auth.faceAnchor ?? null, fleetRoot: edge.personaRootDid, ledger,
          effects,
          acting: typeof auth.handleIndex === "number" ? auth.handleIndex : null });
        // THE SHORE KNOWS ITS FACE AND ITS CUSTODY (landing 13): the mounted face's plane and atom seat its vows, and the daemon
        // engine's receipts name it as the worn face.
        vowSeats.set(group, { group, plane, atom: { key: atom.key, sign: atom.sign } });
        leaveDoors.set(group, door);
        seenGroups.add(group);
        void flushOwedLeaves();
        const stopSeated = onSeated({ door, atom, plane, group });
        // THE JOINEE'S HALF: a joined, unseated leaf summons its own seat on this plane, once, pinned to the founding
        // hearth the persona log admitted first ("join = intent; idempotent": the person's fleet join IS the intent). It
        // asks again on every change of the two planes until the seat lands; each answer that is not an issue names itself.
        const summons = makeSeatSummons({
          group, atom: { key: atom.key, sign: atom.sign }, plane, verbs: faceIntentVerbs(),
          seated: async () => (await ports.doorOf(atom.key)).knows(bareKey(group)),
          contactCard: async () => { try { return await (await ports.doorOf(atom.key)).card(); } catch { return null; } },
          deviceEdge: edge,
          standing: async (device) => standingOfReading(await requireDyadReader(ports.dyadReading, "the seat summons")(edge.personaRootDid, device)),
          // THE VERIFIED PROJECTION names the founding hearth: the face's lineage reads the log, never a raw plane record.
          projection: () => readFace(auth.personaKel!.chain, auth.faceAnchor ?? null)?.project(faceRecordsOf([personaPlane.doc()], group) as never, group) ?? null,
          view: async () => (await door.describe()).view,
          log: ports.log,
        });
        let summonsSaid: string | null = null;
        const summon = (): void => {
          void summons.summon().then((answer) => {
            if (answer === "issued" || answer === "seated" || answer === summonsSaid) return;
            summonsSaid = answer;
            ports.log(`the seat summons waits: ${answer}`);
          }, (error) => ports.log(`the seat summons faulted: ${String(error)}`));
        };
        heedWorn = () => { void door.heed(); summon(); };
        const wake = (): void => { void door.heed(); summon(); };
        personaPlane.on("change", wake);
        const turnKey = bareKey(atom.key);
        await intentDoors.stand(turnKey, () => door);
        plane.on("change", summon);
        summon();
        doorStop = () => { stopSeated(); void intentDoors.drop(turnKey); personaPlane.off("change", wake); plane.off("change", summon); };
      } catch (error) { ports.log(`the face intent door waits: ${String(error)}`); }
      finally { doorAttaching = false; stood(); }
    };
    const doorCatalog = await catalog.handle();
    const doorCatalogWake = (): void => { if (!doorStop) void attachDoor(); };
    doorCatalog.on("change", doorCatalogWake);
    onDaemonChange(doorCatalogWake);
    ports.onStop(() => { stopped = true; doorCatalog.off("change", doorCatalogWake); doorStop?.(); });
    void attachDoor();
  };
  return {
    doors: intentDoors, opens: opening.begin, litFaces, leave: leaveOver, standSibling: async (face, ctx) => {
      const stood = opening.begin(face.personaGroupId);
      try { await standSiblingDoor(face, ctx); } finally { stood(); }
    }, standWorn, heedWorn: () => heedWorn(), flush: flushOwedLeaves,
    shows: (group) => leaveDoors.get(group)?.show ?? null,
    left: (group) => { vowSeats.delete(group); leaveDoors.delete(group); },
  };
}
