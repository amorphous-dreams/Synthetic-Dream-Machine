/** One face's causal effect door over its shared intent plane. */
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import type { FaceAnchor } from "@lararium/mesh/face-anchor";
import type { IntentVerbRegistry } from "@lararium/mesh/intent-verbs";
import type { IntentView, IntentReadInput } from "@lararium/mesh/intent-read";
import type { IntentEntryBody, SignedIntentEntry } from "@lararium/mesh/intent-entry";
import type { IntentPaneModel } from "@lararium/mesh/intent-view";
import type { IntentRelayResult } from "@lararium/mesh/intent-relay-door";
import { buildIntent, buildOutcome, faceRosterForIntents } from "@lararium/mesh/intent-issue";
import { isShoreVotumVerb, readShoreVotum, vowShoreVotum, type ShoreVotumVerb } from "@lararium/mesh/shore-votum";
import { DAEMON_WIKI_SLUG, defaultWritableSlot, wikiSavingIn } from "@lararium/mesh/wiki-recipe";
import { isVerbRefusal, VerbRefusal } from "@lararium/mesh/verb-refusal";
import { choreReceiptMark, choreReceiptMarkOf } from "@lararium/mesh/chore-ask";
import { intentEntryCid, intentEntryRecordsOfGroup, intentId, landIntent } from "@lararium/mesh/intent-entry";
import { intentPaneModel, intentShowModel } from "@lararium/mesh/intent-view";
import { mayAct, readIntentPlane } from "@lararium/mesh/intent-read";
import { readFace } from "@lararium/mesh/face-reading";
import {
  intentAdmissionRecordsOfGroup,
  readIntentAdmission,
  signIntentAdmission,
  type RelaySigner,
  landIntentAdmission,
  localIntentHeads,
  decideAdmission,
} from "@lararium/mesh/intent-admission";
import type { ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import type { IntentSigner } from "@lararium/mesh/intent-issue";

type Standing = "stands" | "aside" | "unknown";

/**
 * THE ASYNCHRONOUS HALF of the authority a door decides on: every answer an async source gives (a device's standing off a
 * verified board fold, a held frontier) is fetched here, before any synchronous turn reads it, and kept with the WITNESS it
 * was read under. The commit turn never invokes it; it asks `holds()`, which reads the witness against the live documents.
 */
export interface AuthorityAcquisition {
  /** Fetch every async-sourced answer for these atoms, each under the version witness it was read at. */
  acquire(atoms: ReadonlySet<string>): Promise<void>;
  /** True while every answer the last acquisition took still stands under its witness, read synchronously and live. */
  holds(): boolean;
  /** Hear each change of the documents the witness covers (an attached door re-passes on it); returns the unsubscribe. */
  watch?(wake: () => void): () => void;
}

/** A watch over document handles: each one's change wakes, and the returned call drops every listener. */
export function watchHandles(handles: readonly { on(event: "change", listener: () => void): void; off(event: "change", listener: () => void): void }[]): (wake: () => void) => () => void {
  return (wake) => {
    const listener = (): void => wake();
    for (const h of handles) h.on("change", listener);
    return () => { for (const h of handles) h.off("change", listener); };
  };
}

export interface FaceIntentDoorPorts {
  readonly group: string;
  readonly atom: IntentSigner;
  readonly plane: DocHandle<LarDoc>;
  readonly personaRecords: () => readonly unknown[];
  /** The face's KEL chain as the local replica holds it NOW: a live synchronous reader, read at each decision, never a captured array. */
  readonly kelChain: () => readonly PersonaKelEvent[] | null;
  readonly anchor?: FaceAnchor | null;
  /** A device's standing as of NOW, synchronously. An answer an async source fetched stands only while its witness holds (`witnessedStandings`). */
  readonly standing: (atom: string) => Standing;
  /** The async acquisition behind `standing` and `heldFrontiers`: awaited before the commit turn, never invoked inside it. */
  readonly acquisition?: AuthorityAcquisition;
  readonly holdsCapability?: (atom: string, capability: string) => boolean;
  readonly verbs: IntentVerbRegistry;
  readonly heldFrontiers?: () => ReadonlySet<string>;
  readonly effects?: ReadonlyMap<string, (args: unknown, ctx: { intentId: string; intent: IntentEntryBody; pinnedAtom: string; agent: { key: string; delegation: string } | null }) => Promise<unknown>>;
  readonly runDeclaredEffect?: (verb: string, args: unknown, ctx: { intentId: string; intent: IntentEntryBody; pinnedAtom: string; agent: { key: string; delegation: string } | null }) => Promise<unknown>;
  /**
   * THE FACE'S TURN, its lifecycle actor's admission (`admitWork`, face-lifecycle): each answer (a votum, or the owed receipts)
   * runs on a ticket the actor admits and settles it when that answer lands, so a close waits out the votum in flight. Null:
   * the face stands dark, the pass answers nothing more, and the face's next lit pass heeds what waited. Absent, every answer runs.
   */
  readonly admitTurn?: () => { done(): void } | null;
  /** The face this door answers as (its handle index in this house): the house-local mark beside each outcome it lands. Null marks none. */
  readonly acting?: () => number | null;
  readonly log: (message: string) => void;
}

/** One outcome this door landed, with its house-local chore mark: the plane keeps the signed outcome, and the mark stays home. */
export interface AnsweredVotum { readonly outcome: string; readonly chore: ChoreReceiptMark }

/**
 * One authority input an async source answers, kept with its synchronous WITNESS: `version` names the heads of every document
 * the fetch reads. A fetch counts only when the version reads the same before and after it (a merge that lands DURING the
 * fetch voids it, and the fetch runs again, `tries` times at most), and its answer stands only while the live version still
 * reads that value, so a merge that lands AFTER it voids it in the very turn that would act on it. A fetch whose own writes
 * move the version (a ledger that keeps what it counted) settles on the next try, since those writes keep only what is new.
 */
export function witnessed<T>(fetch: () => Promise<T>, version: () => string, options: { readonly tries?: number; readonly watch?: (wake: () => void) => () => void } = {}): { readonly now: () => T | null; readonly acquisition: AuthorityAcquisition } {
  const tries = options.tries ?? 3;
  let held: { readonly version: string; readonly value: T } | null = null;
  return {
    now: () => (held !== null && held.version === version() ? held.value : null),
    acquisition: {
      async acquire() {
        for (let attempt = 0; attempt < tries; attempt++) {
          const before = version(), value = await fetch();
          if (version() === before) { held = { version: before, value }; return; }
        }
      },
      holds: () => held !== null && held.version === version(),
      ...(options.watch ? { watch: options.watch } : {}),
    },
  };
}

/** Each atom's standing off an async reader under one witness over every document the reader reads; an atom never fetched, or fetched under a moved witness, reads `unknown`. */
export function witnessedStandings(read: (atom: string) => Promise<Standing>, version: () => string, options: { readonly tries?: number; readonly watch?: (wake: () => void) => () => void } = {}): { readonly standing: (atom: string) => Standing; readonly acquisition: AuthorityAcquisition } {
  const tries = options.tries ?? 3;
  const held = new Map<string, { readonly version: string; readonly standing: Standing }>();
  let asked: readonly string[] = [];
  return {
    standing: (atom) => { const got = held.get(atom.toLowerCase()); return got !== undefined && got.version === version() ? got.standing : "unknown"; },
    acquisition: {
      async acquire(atoms) {
        asked = [...atoms].map((a) => a.toLowerCase());
        for (let attempt = 0; attempt < tries; attempt++) {
          const before = version(), answers: [string, Standing][] = [];
          for (const atom of asked) answers.push([atom, await read(atom)]);
          if (version() !== before) continue;
          for (const [atom, standing] of answers) held.set(atom, { version: before, standing });
          return;
        }
      },
      holds: () => { const now = version(); return asked.every((a) => held.get(a)?.version === now); },
      ...(options.watch ? { watch: options.watch } : {}),
    },
  };
}

/** What an outcome keeps of an effect's answer: names, counts, flags and short reasons, never a body (the rubric: content never rides an entry). */
export function receiptFields(result: unknown): Record<string, unknown> {
  if (typeof result !== "object" || result === null) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(result as Record<string, unknown>)) {
    if (typeof value === "boolean" || typeof value === "number") out[key] = value;
    else if (typeof value === "string" && value.length <= 512) out[key] = value;
    // A write that met a newer edit names whose words it met and the heads that hold them: a few short strings, carried back whole.
    else if (key === "covered" && typeof value === "object" && value !== null && JSON.stringify(value).length <= 2048) out[key] = value;
    else if (Array.isArray(value)) {
      if (value.length <= 16 && value.every((v) => typeof v === "string" && v.length <= 128)) out[key] = value;
      else out[`${key}Count`] = value.length;
    }
  }
  return out;
}

export type FaceIntentAdmissionPorts = Pick<FaceIntentDoorPorts, "group" | "plane" | "personaRecords" | "kelChain" | "anchor" | "standing" | "acquisition" | "holdsCapability" | "verbs" | "heldFrontiers"> & {
  /** The relay ring's durable entry, read asynchronously before the commit turn: a face switched off refuses `face-off`. */
  readonly relayAdmits?: () => boolean | Promise<boolean>;
  /**
   * The ring's synchronous mirror, read IN the commit turn: a PROCESS-LOCAL veto. It reads a switch this process threw in the
   * same turn; a switch another process throws reaches an admission only through the durable read above, so an admission
   * already past that read when it lands may still append.
   */
  readonly relayStands?: () => boolean;
};
const standingAtoms = (ports: FaceIntentAdmissionPorts, face: NonNullable<ReturnType<typeof readFace>>): Set<string> => {
  const projection = face.project(ports.personaRecords(), ports.group);
  return new Set([...projection.devices.map((d) => d.toLowerCase()), ...intentEntryRecordsOfGroup(ports.plane.doc(), ports.group).map((r) => String((r as { signer?: unknown })?.signer ?? "").toLowerCase())].filter(Boolean));
};
const faceNow = (ports: FaceIntentAdmissionPorts): NonNullable<ReturnType<typeof readFace>> => {
  const face = readFace(ports.kelChain() ?? undefined, ports.anchor);
  if (!face) throw new Error("face-intent-door: no verified face lineage");
  return face;
};
/** The asynchronous half of a read: every async-sourced authority answer, fetched under its witness before any synchronous turn reads it. */
export async function acquireAuthority(ports: FaceIntentAdmissionPorts): Promise<void> {
  if (ports.acquisition) await ports.acquisition.acquire(standingAtoms(ports, faceNow(ports)));
}
/**
 * The synchronous half: the lineage, the roster, the records, the admissions, the standings and the frontiers, each read from
 * its LIVE port in one turn, with no await between them and whatever acts on the result. No async port runs here: an answer an
 * async source fetched reads through its witness, and reads `unknown` once the documents behind it moved.
 */
export function readIntentNow(ports: FaceIntentAdmissionPorts): { view: IntentView; records: unknown[]; readInput: Omit<IntentReadInput, "records"> } {
  const face = faceNow(ports);
  const settled = face.project(ports.personaRecords(), ports.group);
  const records = intentEntryRecordsOfGroup(ports.plane.doc(), ports.group);
  const readInput: Omit<IntentReadInput, "records"> = { group: ports.group, admissions: intentAdmissionRecordsOfGroup(ports.plane.doc(), ports.group),
    face: faceRosterForIntents(settled, face.lineage), standing: (atom) => ports.standing(atom.toLowerCase()),
    ...(ports.holdsCapability ? { holdsCapability: ports.holdsCapability } : {}), verbs: ports.verbs, ...(ports.heldFrontiers ? { heldFrontiers: ports.heldFrontiers() } : {}) };
  return { view: readIntentPlane({ ...readInput, records }), records, readInput };
}
export function makeFaceIntentReader(ports: FaceIntentAdmissionPorts) {
  const read = async (): Promise<{ view: IntentView; records: unknown[]; readInput: Omit<IntentReadInput, "records"> }> => { await acquireAuthority(ports); return readIntentNow(ports); };
  return { read };
}

/** One plane's key across handles: its document id where the handle names one, so two handles over one document share one queue and one fence. */
const planeKey = (plane: DocHandle<LarDoc>): unknown => (plane as { readonly documentId?: unknown }).documentId ?? plane;
const admissionQueues = new Map<unknown, Promise<void>>();
export async function admitAgentEntry(ports: FaceIntentAdmissionPorts, raw: unknown, relay: RelaySigner): Promise<IntentRelayResult> {
  const key = planeKey(ports.plane);
  const prior = admissionQueues.get(key) ?? Promise.resolve();
  const task = prior.then(async (): Promise<IntentRelayResult> => {
    try {
      const priorReceipt = (doc: LarDoc | undefined, cid: string) => {
        for (const rawReceipt of intentAdmissionRecordsOfGroup(doc, ports.group)) {
          const found = readIntentAdmission(rawReceipt, { group: ports.group });
          if (found.ok && found.admission.body.relay === relay.key.toLowerCase() && found.admission.body.entry === cid) return found.admission;
        }
        return null;
      };
      const fingerprint = (read: Omit<IntentReadInput, "records">) => JSON.stringify({ roster: [...read.face.rosterCids].sort(), lineage: read.face.lineage.at(-1), frontiers: [...(read.heldFrontiers ?? [])].sort() });
      const witnessHolds = () => !ports.acquisition || ports.acquisition.holds();
      for (let attempt = 0; attempt < 3; attempt++) {
        await acquireAuthority(ports);
        if (!witnessHolds()) continue;
        const { records, readInput } = readIntentNow(ports);
        const decision = decideAdmission({ group: ports.group, raw, records, read: readInput });
        if (!decision.ok) return { status: "refused", refusal: decision.refusal };
        const receipt = await signIntentAdmission({ group: ports.group, entry: decision.cid, delegation: decision.delegation, heads: localIntentHeads(records) }, relay);
        if (!readIntentAdmission(receipt, { group: ports.group }).ok) return { status: "refused", refusal: "fault" };
        // Every async acquisition runs first: the async-sourced answers under their witnesses, then the ring's durable entry.
        await acquireAuthority(ports);
        if (ports.relayAdmits && (await ports.relayAdmits()) !== true) return { status: "refused", refusal: "face-off" };
        // THE COMMIT TURN: from here to the change itself nothing awaits. Every authority input reads live (the chain, the roster, the
        // records), or through a witness checked against the live documents (a moved witness re-acquires, never acts). After the
        // change, `admissionQueues` keeps one admission at a time per plane in this process, and the entry and its receipt sit under
        // keys made from their own contents, so a second landing writes the same words; an authority that moves between the last
        // read and the append opens the gap a merge from another device opens today, and the receipt carries the heads it judged by.
        if (ports.relayStands && !ports.relayStands()) return { status: "refused", refusal: "face-off" };
        if (!witnessHolds()) continue;
        const fresh = readIntentNow(ports);
        const doc = ports.plane.doc();
        const current = decideAdmission({ group: ports.group, raw: decision.entry, records: intentEntryRecordsOfGroup(doc, ports.group), read: { ...fresh.readInput, admissions: intentAdmissionRecordsOfGroup(doc, ports.group) } });
        if (!current.ok) return { status: "refused", refusal: current.refusal };
        if (fingerprint(readInput) !== fingerprint(fresh.readInput)) continue;
        const previous = priorReceipt(doc, current.cid);
        if (current.duplicate && previous) return { status: "duplicate", receipt: previous };
        await landIntentAdmission(ports.plane, receipt, current.duplicate ? undefined : current.entry);
        return { status: current.duplicate ? "duplicate" : "admitted", receipt };
      }
      return { status: "refused", refusal: "fault" };
    } catch { return { status: "refused", refusal: "fault" }; }
  });
  const tail = task.then(() => undefined); admissionQueues.set(key, tail);
  try { return await task; } finally { if (admissionQueues.get(key) === tail) admissionQueues.delete(key); }
}

/**
 * THE IN-FLIGHT FENCE: a single-effect run in flight on a plane fences every other executor of its id until it settles, and its
 * settling (an outcome or a fault) wakes each door it fenced. Its reach: the doors of ONE process over one document (any handle
 * naming that document). Another process, another device, or this one after a crash holds no part of it, so a re-pin that lands
 * while the effect runs elsewhere can still open a second run there; closing that wants a durable claim the effect checks.
 */
/** Per plane, each fenced id and the doors waiting on it; a plane's map stays once made, so no door ever fences into a map another dropped. */
const flights = new Map<unknown, Map<string, Set<() => void>>>();
/**
 * Per document, each single-effect id whose effect RAN TO COMPLETION in this process. The id stays fenced from the moment the
 * effect returns, whether or not its receipt lands (a failed receipt is owed and retried as a receipt, never as a run): an outcome
 * reaches the completing handle's replica first, and a door over another handle whose replica lacks it (two Repos in one process
 * hold two replicas of one document) still reads the intent open, a handle that starts late included. So an id stays for the
 * process's life, one string per completed single-effect run: that growth buys never running a completed effect twice here. A
 * restart clears it, and from then on the outcome on the plane fences the id itself.
 */
const settledRuns = new Map<unknown, Set<string>>();
/** The settled ids this process fences on a document: the retention `settledRuns` keeps. */
export function settledRunsOf(plane: DocHandle<LarDoc>): ReadonlySet<string> { return new Set(settledRuns.get(planeKey(plane)) ?? []); }
export function makeFaceIntentDoor(ports: FaceIntentDoorPorts) {
  // `detached`: this door's attach was dropped. A pass still in flight when it lands acts on nothing after its next await.
  let running: Promise<void> | null = null, dirty = false, detached = false;
  const read = async (): Promise<IntentView> => (await makeFaceIntentReader(ports).read()).view;
  const wake = (): void => { void heed(); };
  /** The fence-waiter sets this door joined, so its detach leaves none of them. */
  const waits = new Set<Set<() => void>>();
  /** Receipts this door owes: effects that ran to completion whose outcome never landed, each with the verb it answered. */
  const owed = new Map<string, { readonly verb: string; readonly fields: Record<string, unknown> }>();
  /**
   * THE CHORE MARK, HOUSE-LOCAL (K20): each outcome this door lands keeps, beside it and never on it, the face it answered as
   * and the hand that asked. Every votum rides the plane under a seat's signature (a device of the face, or the relay seat
   * that admitted a far agent's), so its asker reads `seat`, and no session of this house rode it. The signed outcome keeps
   * its cause, its signer and its result alone: no handle index (another house numbers its faces its own way), no hand, no
   * session crosses the plane.
   */
  const answered = new Map<string, AnsweredVotum>();
  /** The refusal a drain met for a votum, by id (house-local, like the chore mark): a drain that refuses pays nothing and lands no outcome, so the vower's wait reads it here. */
  const refused = new Map<string, string>();
  /** Why an open votum waits, by id, as its last pass read it (house-local). */
  const waiting = new Map<string, string>();
  /** Doors of other faces that wait on one votum's settling: each wakes when this door lands an outcome for it or meets its refusal. */
  const settling = new Map<string, Set<() => void>>();
  const notifySettled = (id: string): void => { const waiting = settling.get(id); if (waiting === undefined) return; settling.delete(id); for (const wake of waiting) queueMicrotask(wake); };
  /** Sign and land one outcome; a detached door lands none, before its signing or after it, and the receipt stays owed. */
  const publish = async (id: string, verb: string, fields: Record<string, unknown>): Promise<void> => {
    if (detached) throw new Error("the door detached; the receipt stays owed");
    const receipt = await buildOutcome({ group: ports.group, signer: ports.atom, cause: id, result: { status: "done", ...fields } });
    if (detached) throw new Error("the door detached; the receipt stays owed");
    await landIntent(ports.plane, receipt);
    const face = ports.acting?.() ?? null;
    waiting.delete(id); refused.delete(id);
    const chore = face === null ? null : choreReceiptMarkOf(choreReceiptMark({ chore: verb, face, asker: { hand: "seat", session: null, generation: null } }, face));
    if (chore) answered.set(id, { outcome: intentEntryCid(receipt), chore });
    notifySettled(id);
  };
  /** The face gate's ticket for one answer's pass: null while the face stands dark (no actor named: every answer passes). */
  const turn = (): { done(): void } | null => (ports.admitTurn ? ports.admitTurn() : { done: () => {} });
  /**
   * One pass; true when a standing it needed went stale under its witness, so another pass re-acquires. Each answer (an owed
   * receipt batch, then each votum) runs on the face's own turn, one at a time: a face that goes dark mid-pass answers nothing
   * more, and its next lit pass heeds what waited.
   */
  const pass = async (): Promise<boolean> => {
    // The async-sourced answers arrive first; everything after rebuilds from the LIVE ports in one turn.
    if (detached) return false;
    await acquireAuthority(ports);
    if (detached) return false;
    const key = planeKey(ports.plane);
    const flying = flights.get(key) ?? new Map<string, Set<() => void>>();
    flights.set(key, flying);
    const settled = settledRuns.get(key) ?? new Set<string>();
    settledRuns.set(key, settled);
    // An owed receipt lands before anything else runs: it settles an effect that already ran, and never runs it again.
    if (owed.size > 0) {
      const owing = turn();
      if (owing === null) return false;
      try {
        for (const [id, { verb, fields }] of [...owed]) {
          if (detached) return false;
          try { await publish(id, verb, fields); owed.delete(id); } catch (error) { ports.log(`face intent ${id} receipt still owed: ${String(error)}`); }
        }
      } finally { owing.done(); }
    }
    if (detached) return false;
    let view = readIntentNow(ports).view, stale = false, again = false;
    for (const first of view.intents) {
      // Each effect revalidates from the CURRENT documents in the turn that invokes it: a revocation, a cancel, a takeover, an
      // outcome an earlier effect merged, or a standing whose witness moved stops the later ones. Only a pass that has awaited
      // since its last build rebuilds.
      if (detached) return false;
      if (stale) { view = readIntentNow(ports).view; stale = false; }
      const state = view.intents.find((i) => i.id === first.id);
      if (!state) continue;
      const may = mayAct(view, state.id, ports.atom.key.toLowerCase());
      if (!may.act) { if (may.reason === "unknown-frontier" && ports.acquisition && !ports.acquisition.holds()) again = true; continue; }
      if (state.class === "single-effect" && settled.has(state.id)) continue;
      if (state.class === "single-effect" && flying.has(state.id)) { const joined = flying.get(state.id)!; joined.add(wake); waits.add(joined); continue; }
      const effect = ports.effects?.get(state.verb) ?? (ports.runDeclaredEffect && state.class === "idempotent" ? (args: unknown, ctx: { intentId: string; intent: IntentEntryBody; pinnedAtom: string; agent: { key: string; delegation: string } | null }) => ports.runDeclaredEffect!(state.verb, args, ctx) : undefined);
      if (!effect || !ports.verbs.classOfVerb(state.verb)) continue;
      const invocation = (intentEntryRecordsOfGroup(ports.plane.doc(), ports.group) as SignedIntentEntry[]).find((r) => r?.body?.entry === "intent" && r.body.issuer === state.issuer &&
        intentId(r.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string }) === state.id);
      if (!invocation) continue;
      const pinnedAtom = state.audience.mode === "pinned" ? state.audience.atom : state.audience.mode === "asks" && state.answer && state.answer !== "contested"
        ? (state.answer.entry.body.executor as string | undefined) : undefined;
      if (state.class === "single-effect" && !pinnedAtom) continue;
      const answering = turn();
      if (answering === null) return again;
      const fenced = state.class === "single-effect";
      if (fenced) flying.set(state.id, new Set());
      stale = true;
      try {
        const result = await effect(invocation.body.args, { intentId: state.id, intent: invocation.body, pinnedAtom: pinnedAtom ?? ports.atom.key, agent: state.agent ? { key: state.issuer, delegation: state.agent.delegation } : null });
        // The effect RAN: from here the id stays settled whatever its receipt does.
        if (fenced) settled.add(state.id);
        const fields = receiptFields(result);
        try { await publish(state.id, state.verb, fields); }
        catch (error) { owed.set(state.id, { verb: state.verb, fields }); ports.log(`face intent ${state.id} ran; its receipt is owed: ${String(error)}`); }
      } catch (error) {
        // A votum that waits (on a face not yet lit, or a leave met by any refusal `LEAVE_ENDS` does not name) stays open: it answers at a
        // later pass, and its reason rests in memory for the call that asks. A wait the door names itself stays silent; a refusal gets logged.
        const leave = isLeave(state.verb, invocation.body.args), said = error instanceof Error ? error.message : String(error);
        const waits = (error as { owed?: unknown } | null)?.owed === true;
        if (waits || (leave && !(isVerbRefusal(error) && endsLeave(error, invocation.body.args)))) {
          waiting.set(state.id, said);
          if (!waits) ports.log(`face intent ${state.id} waits: ${String(error)}`);
        } else {
          refused.set(state.id, said); ports.log(`face intent ${state.id} faulted: ${String(error)}`);
          // A REFUSED LEAVE ENDS WHERE IT REFUSED: its writer reads the refusal at the call, and one call names one leave, so an open one
          // would only try again at every start and could land old words over the writer's next. Any other votum stays open: its id
          // comes back on a retry, and a grant that arrives later may still pay it.
          if (leave && isVerbRefusal(error)) {
            const fields = receiptFields({ decision: "refused", refusal: error.reason, why: error.message.slice(0, 480) });
            try { await publish(state.id, state.verb, fields); }
            catch (fault) { owed.set(state.id, { verb: state.verb, fields }); ports.log(`face intent ${state.id} refused; its receipt is owed: ${String(fault)}`); }
          }
          notifySettled(state.id);
        }
      }
      finally {
        answering.done();
        if (fenced) {
          const joined = flying.get(state.id); flying.delete(state.id);
          for (const fencedDoor of joined ?? []) fencedDoor();
        }
      }
    }
    return again;
  };
  const heed = (): Promise<void> => {
    if (running) { dirty = true; return running; }
    running = (async () => {
      // A stale witness asks for another pass, three at most per heed: a source whose documents churn rests until the next change.
      let repasses = 0;
      do { dirty = false; try { if ((await pass()) && repasses++ < 3) dirty = true; } catch (error) { ports.log(`face intent read faulted: ${String(error)}`); } } while (dirty);
      running = null;
    })();
    return running;
  };
  /** Wake on the plane's changes and on the documents behind the acquisition's witness; the returned call drops both and every fence wait this door joined. */
  const attach = (): (() => void) => {
    const changed = () => { void heed(); };
    detached = false;
    ports.plane.on("change", changed);
    const unwatch = ports.acquisition?.watch?.(changed);
    void heed();
    return () => {
      detached = true;
      ports.plane.off("change", changed); unwatch?.();
      for (const waiting of waits) waiting.delete(wake);
      waits.clear();
    };
  };
  /** The view, its pane, and each outcome this door landed with its house-local chore mark. */
  const describe = async (): Promise<{ readonly view: IntentView; readonly pane: IntentPaneModel; readonly answered: ReadonlyMap<string, AnsweredVotum> }> => {
    const view = await read();
    return { view, pane: intentPaneModel(view), answered: new Map(answered) };
  };
  /** The whole `intent show` answer off the live plane (`intentShowModel`), the asking atom's standing acquired with the rest. */
  const show = async (target?: string): Promise<Record<string, unknown>> => {
    const atom = ports.atom.key.toLowerCase();
    if (ports.acquisition) await ports.acquisition.acquire(new Set([...standingAtoms(ports, faceNow(ports)), atom]));
    const { view, records } = readIntentNow(ports);
    const devices = faceNow(ports).project(ports.personaRecords(), ports.group).devices.length;
    return intentShowModel({ view, records, group: ports.group, standing: ports.standing(atom), devices, ...(target ? { target } : {}) });
  };
  /**
   * THE OUTCOME OF ONE VOTUM, read off the drain and never off a clock: the door drains the plane once, then answers by what its
   * pass left. `landed` where the plane holds the outcome the receiving face's own hand signed; `refused` with the refusal's words
   * where the drain met one (nothing paid); `owed` where a whole pass left the votum open with no refusal (the face stands dark to
   * its own gate, or its authority has not read yet), so it lands at the face's next lit pass.
   */
  const outcomeNow = async (id: string): Promise<VotumOutcome> => {
    const view = await read();
    const state = view.intents.find((i) => i.id === id);
    if (state?.status === "answered") {
      // A put that ran and moved nothing (its record already stood) answers refused: the vower reads what happened. A write lands at the heads it read, so no stale base refuses.
      const result = (state.outcomes[0] as { entry?: { body?: { result?: Record<string, unknown> } } } | undefined)?.entry?.body?.result;
      if (result?.["decision"] === "refused" && "tombstoned" in result) return { status: "refused", detail: String(result["why"] ?? "delete-refused: the delete refused; nothing left") };
      if (typeof result?.["refusal"] === "string") return { status: "refused", detail: String(result["why"] ?? `${result["refusal"]}: refused; nothing landed`) };
      // A rename moves the record or it does not: every other decision (refused, absent, a record that kept moving) reads refused by its name.
      if (state.verb === "tiddler-rename" && result?.["decision"] !== "renamed") {
        const named = String(result?.["refusal"] ?? `rename-${String(result?.["decision"] ?? "unanswered")}`);
        return { status: "refused", detail: String(result?.["why"] ?? (result?.["decision"] === "absent" ? "rename-absent: no record stands at the old title; nothing moved" : `${named}: the rename refused; nothing moved`)) };
      }
      if (result?.["decision"] === "exists") return { status: "refused", detail: "put-exists: a record already stands there; read it, then leave again with its base" };
      return { status: "landed", outcome: answered.get(id)?.outcome ?? null, ...(result?.["covered"] === undefined ? {} : { covered: result["covered"] }) };
    }
    const why = refused.get(id);
    return why !== undefined ? { status: "refused", detail: why, open: true } : { status: "owed", ...(waiting.has(id) ? { waits: waiting.get(id)! } : {}) };
  };
  /** `outcomeNow` after one pass of this door: a caller outside every door's pass may wait on it. A door's own effect never does (it reads `outcomeNow` and `onSettled`). */
  const outcomeOf = async (id: string): Promise<VotumOutcome> => { await heed(); return outcomeNow(id); };
  /** Wake `wake` once this door settles the votum `id` (an outcome landed, or a refusal met), at once where it stands settled already. A fault that left the votum open settles nothing. */
  const onSettled = (id: string, wake: () => void): void => {
    const waiting = settling.get(id) ?? new Set<() => void>(); waiting.add(wake); settling.set(id, waiting);
    void outcomeNow(id).then((now) => { if (now.status !== "owed" && !(now.status === "refused" && now.open)) { settling.get(id)?.delete(wake); queueMicrotask(wake); } });
  };
  return { heed, attach, describe, show, outcomeOf, outcomeNow, onSettled };
}

/**
 * THE REFUSALS THAT END A LEAVE, BY NAME. Each one judges what no light, restart or later pass changes: the vow itself, the seat that
 * was asked, or the words as they were written. EVERY OTHER REFUSAL WAITS: a house on its way up answers many ways (a face that reads
 * shut, a wiki that has not woken, a sender not lit yet), and a word this list never met must cost a wait and never a page.
 */
export const LEAVE_ENDS: ReadonlySet<string> = new Set([
  // The vow: forged, relayed, naming no layer, or naming one no other face writes.
  "votum-vower-missing", "votum-vower-forged", "votum-agent-relayed", "votum-bag-unnamed", "votum-layer-private", "votum-bag-unheld",
  // The seat: the receiving face holds none in that wiki, or one that only reads.
  "leave-seat-reads-only", "cross-face-wiki-unseated",
  // The words: what a put, a delete or a rename says of them, whenever they arrive.
  "base-outside-span", "fields-malformed", "carrier-speaks-whole", "cut-malformed", "cut-not-omitted",
  "pointer-digest-mismatch", "stage-path-shape", "family-carriage-derives", "family-gate-refused", "family-joins-by-text", "bench-marks-required",
  "wiki-card-derived", "tiddler-withheld", "ewer-key-malformed", "delete-mode-unknown", "delete-mode-unread", "rename-system-title",
  "bag-put-unreasoned", "bag-delete-unreasoned",
]);
/** A face always owns its daemon wiki, so that layer reading unheld means it does not stand yet, never that the face holds no seat. */
const OWN_LAYER = defaultWritableSlot(DAEMON_WIKI_SLUG);
function endsLeave(refusal: VerbRefusal, args: unknown): boolean {
  if (refusal.reason === "votum-bag-unheld" && (args as { readonly bag?: unknown } | null)?.bag === OWN_LAYER) return false;
  return LEAVE_ENDS.has(refusal.reason);
}

/** Whether a votum on a face's plane carries a leave: a door write another face's call left, its act named by `leaveAct` (`leave#<face>#<request>`). */
function isLeave(verb: string, args: unknown): boolean {
  const act = (args as { readonly act?: unknown } | null)?.act;
  return isShoreVotumVerb(verb) && typeof act === "string" && act.startsWith("leave#");
}

/** What a drain left of one votum (`outcomeOf`). */
export type VotumOutcome =
  | { readonly status: "landed"; readonly outcome: string | null; readonly covered?: unknown }
  /** `open`: the drain met a fault that rests nowhere, so the votum still stands open and a later pass may pay it. */
  | { readonly status: "refused"; readonly detail: string; readonly open?: true }
  | { readonly status: "owed"; readonly waits?: string };

/**
 * THE FACE-JOIN NONCE names the joinee's atom AND the hearth it pins: the intent id excludes the audience, so one nonce
 * over two pins named one intent and the fold kept whichever record sorted first. One pin over the same bytes keeps one
 * id across every replay (the join stays idempotent); a summons pinned to another hearth is its own intent.
 */
export function faceJoinNonce(atomKey: string, audience: { readonly mode: string; readonly atom?: string }): string {
  const atom = atomKey.toLowerCase();
  return audience.mode === "pinned" && audience.atom ? `${atom}:${audience.atom.toLowerCase()}` : atom;
}

/** One face's intent plane as the shore's vow reaches it: its group, its plane, and the atom on this vessel that signs and answers. */
export interface FaceVowSeat { readonly group: string; readonly plane: DocHandle<LarDoc>; readonly atom: IntentSigner }

/** A write the island shore hands the plane (`ShoreVotum` in @lararium/tw5): the holder, the vower, the door verb and its arguments. */
export interface ShoreVowInput {
  readonly holder: string; readonly vower: string | null;
  readonly verb: ShoreVotumVerb; readonly args: Readonly<Record<string, unknown>>; readonly act: string;
}

/**
 * CUSTODY FACE AGAINST FACE (comms-ux-enacts landing 13): the shore's vow, written as a votum on the HOLDER's own intent plane,
 * pinned to the holder's atom on this vessel, so the holder's own door drains it under mayAct and pays it through its declared
 * door verb (`tiddler-put` / `tiddler-delete` / `tiddler-rename`, idempotent: the base a write carries, or the votum's own mark in the change, makes a second answer converge). THE VOWER
 * SIGNS ITS OWN WORD: its atom signs the holder, the verb and the arguments (`vowShoreVotum`), and the drain checks that proof
 * and the vower's own grant on the bag before it pays (`readShoreVotum`), so the plane never reads a vow as the holder's own
 * assent. The act rides the arguments, so the outcome answers by which act. A holder or a vower no seat of this vessel reaches
 * refuses by name and lands nothing (the shore keeps the write owed on its alert rail).
 */
export function faceShoreVow(input: { readonly seatOf: (holder: string) => FaceVowSeat | null; readonly vowerOf: (vower: string | null) => IntentSigner | null; readonly verbs: IntentVerbRegistry }): (votum: ShoreVowInput) => Promise<string> {
  return async (votum) => {
    const seat = input.seatOf(votum.holder);
    if (seat === null) throw new Error(`votum-holder-unreached: no intent plane of face ${votum.holder.slice(0, 12)}… stands on this vessel, so the write into its layer waits owed; \`lares wear\` lights that face, then the write leaves again`);
    const signer = input.vowerOf(votum.vower);
    if (signer === null) throw new Error(`votum-vower-unseated: the face that wrote (${votum.vower === null ? "no face" : `${votum.vower.slice(0, 12)}…`}) holds no atom on this vessel to sign its vow, so the write into ${votum.holder.slice(0, 12)}…'s layer waits owed; \`lares wear\` lights that face, then the write leaves again`);
    const args = await vowShoreVotum(signer, votum.vower, votum.holder, votum.verb, { ...votum.args, act: votum.act });
    const atom = seat.atom.key.toLowerCase();
    const entry = await buildIntent({ group: seat.group, signer: seat.atom, verb: votum.verb, args, nonce: "", audience: { mode: "pinned", atom }, verbs: input.verbs });
    const id = intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
    await landIntent(seat.plane, entry);
    return id;
  };
}

/** A face's own layer of a wiki, where no other face leaves anything. */
const PRIVATE_LAYER = /^lar:\/\/\/ha\.ka\.ba\/wikis\/[^/]+\/(?:personal|draft)$/;

/**
 * THIS HOUSE'S ROSTER OF FACES, as the drain reads it: `siblingOf(key, face)` answers true where `key` stands as the atom of a face
 * this vessel holds (the roster the vessel keeps, never a claim the votum carries) and `face`, the group the proof names, matches the group
 * that atom serves. Another person's face, a key no roster holds and a face name moved after signing all answer false.
 */
export interface HouseRoster {
  /** True where this house's faces name the vower; `"waits"` where the proof names a face this house seated before but whose atom stands unread while it is locked (the votum waits for that face and never refuses); false otherwise. */
  siblingOf(key: string, face: string | null): boolean | "waits" | Promise<boolean | "waits">;
}

/** A votum that waits on a face that stands locked: the door leaves it open without a refusal, and the face's next light drains it. */
export class VotumWaits extends Error {
  readonly owed = true;
  constructor(readonly why: string) { super(`votum-waits: ${why}`); }
}

/** The vower's grant on a bag, as the house's capability verifier answers for the vower's own key. */
export type VowerGrant = (vowerKey: string, bag: string) => Promise<{ readonly ok: boolean; readonly reason?: string | undefined }>;

/**
 * THE DRAIN READS THE VOWER (landing 13): before the holder's door pays a `tiddler-put` / `tiddler-delete` votum, the vower's
 * proof must verify over the holder, the verb and the arguments as they stand, no agent may have relayed it, and the VOWER
 * must hold the write on the bag the votum names. Answers the arguments the door verb takes (the proof left out), or throws
 * the refusal by name; nothing pays.
 */
export async function admitShoreVotum(holder: string, verb: string, args: Readonly<Record<string, unknown>>, agent: unknown, grant: VowerGrant, holds: (bag: string) => boolean | Promise<boolean>,
  roster?: HouseRoster): Promise<Record<string, unknown>> {
  const read = readShoreVotum(holder, verb, args, agent);
  if (!read.ok) {
    const why = read.refusal === "votum-agent-relayed" ? "an agent's relayed intent carries no face's vow; the agent acts as itself under its own delegation"
      : read.refusal === "votum-vower-missing" ? "the votum carries no vower's proof, so no face stands behind the write"
      : "the vower's proof does not verify over this holder, verb and arguments";
    throw new VerbRefusal(read.refusal, `${read.refusal}: ${verb} on ${holder.slice(0, 12)}…'s plane — ${why}; nothing paid. \`lares intent show\` reads the plane.`);
  }
  const bag = typeof read.args["bag"] === "string" ? read.args["bag"] : "";
  if (bag === "") throw new VerbRefusal("votum-bag-unnamed", `votum-bag-unnamed: ${verb} names no bag, so no vower's grant reads for it; nothing paid. \`lares intent show\` reads the plane.`);
  // THE HOLDER'S ACTOR DECIDES ITS OWN LAYER ALONE: a plane pays a door write only into a bag its own face holds. A write naming a
  // bag another face holds rides the shore's votum route to THAT face's plane, never through this one.
  if (!(await holds(bag))) throw new VerbRefusal("votum-bag-unheld", `votum-bag-unheld: ${verb} names ${bag}, a layer face ${holder.slice(0, 12)}… holds no seat in, so its plane pays nothing; no seat in that wiki: the wiki's owner seats the face (\`lares wiki share\`) before a put can leave a record there.`);
  // A FACE LEAVES A THING FOR ANOTHER FACE OF THE SAME HOUSE (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once): the
  // vower's own key, read off this house's roster at the drain (never a claim the votum carries), names a sibling face, and a sibling's put
  // lands in the holder's working layer with no standing grant. A personal or draft layer refuses; a delete in the working layer lands the same way (the lock is the gate), and a delete elsewhere asks the grant.
  const sibling = roster !== undefined ? await roster.siblingOf(read.vower.key, read.vower.face) : false;
  if (sibling === "waits") throw new VotumWaits(`the vower's face stands locked, so its atom reads again when it lights; the put waits for it`);
  if (sibling) {
    // THE LAYER A WIKI SAVES IN takes what a sibling face leaves: the daemon wiki's personal layer among them.
    if (wikiSavingIn(bag) !== null) return read.args;
    if (PRIVATE_LAYER.test(bag)) throw new VerbRefusal("votum-layer-private", `votum-layer-private: ${bag} names a face's own personal or draft layer, which no other face leaves anything in; leave it in the face's own daemon wiki, under its pet name (\`<realm>:lar:///<path>\`), nothing paid.`);
  }
  const proof = await grant(read.vower.key, bag);
  if (!proof.ok) throw new VerbRefusal("votum-vower-ungranted", `votum-vower-ungranted: the vower ${read.vower.key.slice(0, 12)}… holds no write on ${bag} (${proof.reason ?? "no grant"}), so the holder pays nothing it asked; \`lares trust list\` names the grants.`);
  return read.args;
}

/** The joinee issues one invocation through the shared plane, keyed by its atom and the hearth it pins. */
export async function requestFaceJoin(input: { readonly group: string; readonly plane: DocHandle<LarDoc>; readonly atom: IntentSigner;
  readonly hearthAtom?: string; readonly projection?: { readonly admissions: readonly { readonly deviceKey: string }[] };
  readonly summons: unknown; readonly verbs: IntentVerbRegistry }): Promise<string> {
  const hearth = input.hearthAtom ?? input.projection?.admissions[0]?.deviceKey;
  if (!hearth) throw new Error("face-join: no founding hearth admission");
  const entry = await buildIntent({ group: input.group, signer: input.atom, verb: "face-join", args: { summons: input.summons },
    nonce: faceJoinNonce(input.atom.key, { mode: "pinned", atom: hearth }), audience: { mode: "pinned", atom: hearth.toLowerCase() }, verbs: input.verbs });
  const id = intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
  await landIntent(input.plane, entry);
  return id;
}
