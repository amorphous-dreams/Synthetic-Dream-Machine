/**
 * sealed-rest — the composer that sets the document store's sealed rest under a vessel's Repo, the book of which
 * session wrote each document's change, and the door between the vessel's thread and its daemon island.
 *
 * WHICH BAGS REST SEALED (sealed-store#/owed, R1). Every wiki content store rests sealed: a private bag under its bag's
 * content key. Cleartext rests only in the disk projection and in the live wiki in memory. The vessel's bag map names
 * each document's bag and that bag's face; a document the map names no bag for passes to the inner rest unchanged.
 *
 * WHO SIGNS A SAVE THE REPO MAKES ON ITS OWN TIMER (R2): "a session signs or nothing mints". Every change books the
 * session that wrote it (`SaveBook.book`), and the store's save signs under that booked session. A lock flushes the
 * Repo and the store (every pending save lands sealed) before it drops any booking, any signer or any key
 * (`SealedRest.lock`). A save no session booked refuses `save-unbooked` and stays in memory; the next session that
 * books its document seals it (`SealedRest.rebook`).
 *
 * THE DOOR CARRIES A BODY AND A SEALED VALUE, NEVER A KEY. The Repo stands on the vessel's thread and the content-key
 * holder in its daemon island. A seal crosses as `docstore:seal` (the values, and the ask the vessel booked in its
 * session sign book so the island signs through that session) and answers addresses; an open crosses as
 * `docstore:open` and answers the body and the face whose session signed its manifest. The island asks the vessel
 * for a bag's live document (`docstore:live`) to cut a from-now admission's fresh base. These messages answer on the
 * port alone: no outcome rests in any document.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import * as A from "@automerge/automerge";
import { withLoaded } from "./automerge-loaded.js";
import { isValidDocumentId, type Chunk, type DocumentId, type Repo, type StorageAdapterInterface } from "@automerge/automerge-repo";
import { sha256 } from "@noble/hashes/sha2.js";
import { PEER_WRITER_BOUND, type DocumentValue, type HolderRefusal, type OpenedValue } from "./content-key-holder.js";
import { hex, utf8Bytes } from "./crypto.js";
/** LIVENESS: how long an ask waits on an island that stands alive and says nothing, once no event can say never. */
const SEALED_ASK_LIVENESS_MS = 60_000;
import { readSealedAddress } from "./sealed-chunk.js";
import { HELD_MAX_SAVES_PER_DOCUMENT, SealedDocumentStore, type HeldNotice, type HeldRefusal, type HeldSaves, type SaveSession, type SealedValueAddresses } from "./sealed-doc-store.js";
import type { HeldRestKey } from "./held-rest-key.js";
import type { CompositeStore } from "./composite-store.js";
import type { LarTiddlerStore } from "./tiddler-store.js";
import type { LarDoc } from "./base-doc.js";
import { catalogRowHalf } from "./catalog-view.js";
import { isHouseCanonBag } from "./kahu-canon-reach.js";
import { isBagId } from "./lar-uris.js";
import { ownEntry } from "./stored-value.js";

// ── The book ────────────────────────────────────────────────────────────────────────────────────
/** What a booking reads: the session whose seal a document's next save signs under, and who wrote its latest change. */
export interface BookedSave<S extends SaveSession = SaveSession> {
  /** The session the next save signs under; null: none stands to seal it, and the save waits `save-unbooked`. */
  readonly session: S | null;
  /** The change's own writer: `session:<id>` for a change this vessel's session made, `peer:<actor>` for one that synced
   *  in from a peer's replica (the actor its own change carries). A peer's change never books to the local session. */
  readonly writer: string;
}

/** Which session wrote each document's latest change, and who wrote it. A booking lasts until its session drops. */
export class SaveBook<S extends SaveSession = SaveSession> {
  readonly #by = new Map<string, BookedSave<S>>();
  /** A session of this vessel wrote a change to `documentId`: its next save signs under that session. */
  book(documentId: string, session: S): void { this.#by.set(documentId, { session, writer: `session:${session.id}` }); }
  /** A peer's change synced in: it carries its writer, and its save rests as received under the session that holds the
   *  rest (`custodian`), never booked as that session's own change. */
  receive(documentId: string, actor: string, custodian: S | null): void {
    this.#by.set(documentId, { session: custodian, writer: `peer:${actor}` });
  }
  /** A waiting save's document takes `session` as the one that seals it; its writer stays as booked. */
  seal(documentId: string, session: S): void {
    const was = this.#by.get(documentId);
    this.#by.set(documentId, { session, writer: was?.writer ?? `session:${session.id}` });
  }
  of(documentId: string): S | null { return this.#by.get(documentId)?.session ?? null; }
  /** The booked session's signer dropped: the document keeps its writer and holds no session, so its save waits
   *  (`save-unbooked`) for the next session that books it, never signing under the dead one. */
  release(documentId: string): void {
    const was = this.#by.get(documentId);
    if (was !== undefined) this.#by.set(documentId, { session: null, writer: was.writer });
  }
  /** Who wrote a document's latest change, as booked; null: no booking stands. */
  writerOf(documentId: string): string | null { return this.#by.get(documentId)?.writer ?? null; }
  /** Drop one document's booking (its face left the lit set). */
  forget(documentId: string): void { this.#by.delete(documentId); }
  /** Drop every booking of one session (by id), or of every session. */
  drop(sessionId?: string): void {
    for (const [doc, b] of [...this.#by]) if (sessionId === undefined || b.session?.id === sessionId) this.#by.delete(doc);
  }
  get size(): number { return this.#by.size; }
}

/**
 * THE CHANGE'S OWN WRITER (sealed-store#/owed, T4). Every change the engine hands to storage carries the actor of the
 * replica that made it, inside its own bytes. An incremental save holds whole change chunks, and a snapshot one
 * document chunk over its whole history: this reads the actor of every change either holds.
 */
export function chunkActors(data: Uint8Array): readonly string[] | null {
  const actors = new Set<string>();
  let at = 0;
  while (at < data.length) {
    if (!MAGIC.every((b, i) => data[at + i] === b) || at + 9 >= data.length) return null;
    const type = data[at + 8]!;
    let len = 0, shift = 0, p = at + 9;
    for (;;) {
      if (p >= data.length || shift > 28) return null;
      const byte = data[p++]!;
      len |= (byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) break;
      shift += 7;
    }
    const end = p + len;
    if (end > data.length) return null;
    try {
      if (type === 0) withLoaded(data.subarray(at, end), (doc) => { for (const meta of A.getChangesMetaSince(doc, [])) actors.add(meta.actor); });
      else actors.add(A.decodeChange(data.subarray(at, end) as A.Change).actor);
    } catch { return null; }
    at = end;
  }
  return actors.size > 0 ? [...actors].sort() : null;
}
const MAGIC = [0x85, 0x6f, 0x4a, 0x83] as const;

/**
 * A PEER'S WRITER NAMES ITS WHOLE SET WITHIN THE SEAL'S BOUND. A snapshot carries every actor its document's history
 * holds, and a document each boot writes under a fresh actor (a face's catalog) gathers one more per boot; the listed
 * set outgrows the name a manifest's writer holds, and the holder refuses the batch whole (`values-malformed`). So a set
 * that lists within `PEER_WRITER_BOUND` names itself; a longer one names its count and the digest of the sorted list.
 */
export function peerWriterName(actors: readonly string[]): string {
  const sorted = [...new Set(actors)].sort();
  const listed = sorted.join(",");
  return listed.length <= PEER_WRITER_BOUND ? listed : `${sorted.length}-actors-sha256-${hex(sha256(utf8Bytes(listed)))}`;
}

// ── The door's messages ───────────────────────────────────────────────────────────────────────────
export interface DocStoreMsg_Seal {
  readonly type: "docstore:seal"; readonly requestId: string;
  /** The ask the vessel booked for this seal in its session sign book, under `verb`. */
  readonly ask: string; readonly verb: typeof DOCSTORE_SEAL_VERB;
  readonly bagId: string; readonly values: readonly DocumentValue[];
  /** The actor of a peer's change the batch rests as received (U3); absent: the booked session wrote it. */
  readonly peer?: string;
}
export interface DocStoreMsg_Sealed {
  readonly type: "docstore:sealed"; readonly requestId: string;
  readonly values?: SealedValueAddresses["values"]; readonly refusal?: string; readonly cause?: string;
}
export interface DocStoreMsg_Open {
  readonly type: "docstore:open"; readonly requestId: string;
  readonly bagId: string; readonly role: DocumentValue["role"]; readonly ref: string;
  /** The lit face whose holder opens it, by the key the island seats it under; absent, the worn face's. */
  readonly face?: string;
}
export interface DocStoreMsg_Opened {
  readonly type: "docstore:opened"; readonly requestId: string;
  readonly plaintext?: Uint8Array; readonly keyVersion?: string; readonly address?: string; readonly writer?: string; readonly changeWriter?: string;
  readonly refusal?: string; readonly cause?: string;
}
export interface DocStoreMsg_Live { readonly type: "docstore:live"; readonly requestId: string; readonly bagId: string }
/** The vessel locked (P2-2): the island's holder overwrites every content key at once, and seals and opens nothing more. */
export interface DocStoreMsg_Lock { readonly type: "docstore:lock" }
export interface DocStoreMsg_Lived { readonly type: "docstore:lived"; readonly requestId: string; readonly bytes: Uint8Array | null }

/** The verb a document store's seal books in the session sign book. */
export const DOCSTORE_SEAL_VERB = "docstore-seal";

/** A door's port. `gone`, where the port carries it, tells each listener once that the peer behind it went (its island
 *  exited, its cell detached it): every ask still waiting on that peer answers then, by name. */
interface Port { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void; gone?(cb: () => void): () => void }

/** The answer an ask reads when its island stood alive and said nothing within the door's LIVENESS bound. */
const ISLAND_SILENT = Symbol("island-silent");

/**
 * One request/answer pair over a port. The ask ends on its answer; on the peer's departure (`gone`) or a post the port
 * refuses, each answering `null`; or on the LIVENESS bound, answering `ISLAND_SILENT`. An island that exits or detaches
 * says so, but one wedged while alive says nothing and no event can say never, so the bound ends that ask by name (the
 * house shape of daemon-vm-core's ISLAND_ASK_LIVENESS_MS). A lapse is news about the island, not the ask: every ask
 * still waiting on it answers `ISLAND_SILENT` at once, and so does every later ask, until the island answers anything
 * again. So a queue of seals behind a wedged island spends one bound, never one per seal. An ask whose peer dies with
 * the asker (island → vessel) carries no bound: its peer's death ends the island too.
 */
function asker<A extends { requestId: string }>(port: Port, answerType: string, opts: { readonly idPrefix: string; readonly livenessMs?: number }) {
  const pending = new Map<string, (answer: A | null | typeof ISLAND_SILENT) => void>();
  let silent = false;
  const settleAll = (answer: null | typeof ISLAND_SILENT): void => { const settles = [...pending.values()]; pending.clear(); for (const settle of settles) settle(answer); };
  port.gone?.(() => { silent = false; settleAll(null); });
  port.listen((raw) => {
    const m = raw as { type?: unknown; requestId?: unknown } | null;
    // A FRESH DOOR MEANS A FRESH LATCH: the island's holder says it answers (a re-stood door on the same port, a fresh
    // holder standing where a wedged one stood), and that word lifts the lapse, so a rebook reaches the holder now standing.
    if (m?.type === "docstore:answering") { silent = false; return; }
    if (!m || m.type !== answerType || typeof m.requestId !== "string") return;
    silent = false;   // the island speaks again: a late answer to a lapsed ask still proves it answers
    const settle = pending.get(m.requestId);
    if (!settle) return;
    pending.delete(m.requestId);
    settle(m as unknown as A);
  });
  let seq = 0;
  return (msg: Record<string, unknown>): Promise<A | null | typeof ISLAND_SILENT> => new Promise((resolve) => {
    if (silent) { resolve(ISLAND_SILENT); return; }
    const requestId = `${opts.idPrefix}-${++seq}`;
    // LIVENESS: an island wedged while alive says nothing, and no event can say never; the lapse refuses by name.
    const timer = opts.livenessMs === undefined ? undefined : setTimeout(() => { if (pending.has(requestId)) { silent = true; settleAll(ISLAND_SILENT); } }, opts.livenessMs);
    pending.set(requestId, (answer) => { clearTimeout(timer); resolve(answer); });
    try { port.post({ ...msg, requestId }); } catch { pending.delete(requestId); clearTimeout(timer); resolve(null); }
  });
}

/**
 * The vessel's side of the door: the store's seal and open, each asking the daemon island across `port()` (read at
 * ask time, since an island may restart). `book` holds one ask in the vessel's session sign book under the session
 * that booked the change, and answers its release; the island signs through that ask and no other.
 */
export function vesselDocStoreDoor<S extends SaveSession>(port: () => Port | null, opts: {
  readonly book: (ask: string, verb: string, session: S) => () => void;
  readonly idPrefix: string;
  /** EACH HAT ITS OWN HOLDER: the key the island seats a lit face under, read off the face its bag wears (a proof
   *  subject); undefined for the worn face. Absent: every open reads through the worn face's holder. */
  readonly faceKeyOf?: (subject: string | null) => string | undefined;
  /** The LIVENESS bound an ask waits on an island that stands alive and says nothing (default SEALED_ASK_LIVENESS_MS). */
  readonly livenessMs?: number;
}): Pick<ConstructorParameters<typeof SealedDocumentStore>[0], "seal" | "open"> & { lock(): void } {
  const livenessMs = opts.livenessMs ?? SEALED_ASK_LIVENESS_MS;
  let bound: Port | null = null;
  let seal: ReturnType<typeof asker<DocStoreMsg_Sealed>> | null = null;
  let open: ReturnType<typeof asker<DocStoreMsg_Opened>> | null = null;
  const ready = (): boolean => {
    const p = port();
    if (p === null) return false;
    if (p !== bound) {
      bound = p;
      seal = asker<DocStoreMsg_Sealed>(p, "docstore:sealed", { idPrefix: `${opts.idPrefix}-seal`, livenessMs });
      open = asker<DocStoreMsg_Opened>(p, "docstore:opened", { idPrefix: `${opts.idPrefix}-open`, livenessMs });
    }
    return true;
  };
  let asks = 0;
  return {
    /** Tell the island's holder the vessel locked: it drops every content key it holds, at once. */
    lock() { try { port()?.post({ type: "docstore:lock" } satisfies DocStoreMsg_Lock); } catch { /* the island went away, and its keys with it */ } },
    async seal({ bagId, values, session, peer }): Promise<SealedValueAddresses | HolderRefusal> {
      if (!ready()) return { refusal: "signer-unavailable", cause: "no daemon island answers the document store's door" } as HolderRefusal;
      const ask = `${opts.idPrefix}-ask-${++asks}`;
      const release = opts.book(ask, DOCSTORE_SEAL_VERB, session as S);
      try {
        const answer = await seal!({ type: "docstore:seal", ask, verb: DOCSTORE_SEAL_VERB, bagId, values, ...(peer !== undefined ? { peer } : {}) });
        if (answer === null) return { refusal: "signer-unavailable", cause: "the daemon island went before it answered the seal" } as HolderRefusal;
        if (answer === ISLAND_SILENT) return { refusal: "signer-unavailable", cause: `LIVENESS: the daemon island stood alive and answered no seal within its ${livenessMs}ms liveness bound` } as HolderRefusal;
        if (typeof answer.refusal === "string") return { refusal: answer.refusal, ...(answer.cause ? { cause: answer.cause } : {}) } as HolderRefusal;
        const sealed = (answer.values ?? []).map((v) => ({ role: v.role, ref: v.ref, address: readSealedAddress(v.address) }));
        if (sealed.length !== values.length || sealed.some((v) => v.address === null)) return { refusal: "seal-refused", cause: "the island answered no address" } as HolderRefusal;
        return { values: sealed as SealedValueAddresses["values"] };
      } finally { release(); }
    },
    async open({ bagId, role, ref, face }): Promise<OpenedValue | HolderRefusal> {
      if (!ready()) return { refusal: "holder-locked", cause: "no daemon island answers the document store's door" } as HolderRefusal;
      const key = opts.faceKeyOf?.(face ?? null);
      const answer = await open!({ type: "docstore:open", bagId, role, ref, ...(key !== undefined ? { face: key } : {}) });
      if (answer === null) return { refusal: "holder-locked", cause: "the daemon island went before it answered the open" } as HolderRefusal;
      if (answer === ISLAND_SILENT) return { refusal: "holder-locked", cause: `LIVENESS: the daemon island stood alive and answered no open within its ${livenessMs}ms liveness bound` } as HolderRefusal;
      if (typeof answer.refusal === "string") return { refusal: answer.refusal, ...(answer.cause ? { cause: answer.cause } : {}) } as HolderRefusal;
      const address = readSealedAddress(answer.address);
      if (!(answer.plaintext instanceof Uint8Array) || address === null || typeof answer.writer !== "string" || typeof answer.changeWriter !== "string" || typeof answer.keyVersion !== "string") {
        return { refusal: "open-refused", cause: "the island answered no body" } as HolderRefusal;
      }
      return { plaintext: answer.plaintext, address, writer: answer.writer, changeWriter: answer.changeWriter, keyVersion: answer.keyVersion as OpenedValue["keyVersion"] };
    },
  };
}

/** Island → vessel: the island's holder answers the door (`docstore:answering`), or falls silent
 *  (`docstore:silent`). The vessel's cell asks only an island that answers: a door with none refuses at once by name. */
export interface DocStoreMsg_Answering { readonly type: "docstore:answering" }
export interface DocStoreMsg_Silent { readonly type: "docstore:silent" }

/** The island's side of the door: the holder's seal (signed through the booked ask) and open. It names that it answers
 *  as it installs and that it stops at its unsubscribe. Returns the unsubscribe. */
export function answerDocStoreAsks(port: Port, holder: {
  seal(args: { readonly bagId: string; readonly values: readonly DocumentValue[]; readonly ask: { readonly requestId: string; readonly verb: string }; readonly peer?: string }): Promise<SealedValueAddresses | HolderRefusal>;
  open(args: { readonly bagId: string; readonly role: DocumentValue["role"]; readonly ref: string; readonly face?: string }): Promise<OpenedValue | HolderRefusal>;
  /** The vessel locked: overwrite every content key now. */
  lock?(): void;
}): () => void {
  const reply = (msg: unknown): void => { try { port.post(msg); } catch { /* the vessel went away */ } };
  const refusal = (e: unknown): { refusal: string; cause?: string } => {
    const r = e as { reason?: unknown; refusal?: unknown; message?: unknown };
    const name = typeof r?.reason === "string" ? r.reason : typeof r?.refusal === "string" ? r.refusal : "seal-refused";
    return { refusal: name, ...(typeof r?.message === "string" ? { cause: r.message } : {}) };
  };
  const stop = port.listen((raw) => {
    const m = raw as { type?: unknown; requestId?: unknown; bagId?: unknown; ask?: unknown; verb?: unknown; values?: unknown; role?: unknown; ref?: unknown; peer?: unknown; face?: unknown } | null;
    if (m?.type === "docstore:lock") { holder.lock?.(); return; }
    if (!m || typeof m.requestId !== "string" || typeof m.bagId !== "string") return;
    const requestId = m.requestId;
    if (m.type === "docstore:seal") {
      if (typeof m.ask !== "string" || m.verb !== DOCSTORE_SEAL_VERB || !Array.isArray(m.values)) { reply({ type: "docstore:sealed", requestId, refusal: "values-malformed" }); return; }
      if (m.peer !== undefined && typeof m.peer !== "string") { reply({ type: "docstore:sealed", requestId, refusal: "values-malformed" }); return; }
      void holder.seal({ bagId: m.bagId, values: m.values as DocumentValue[], ask: { requestId: m.ask, verb: DOCSTORE_SEAL_VERB }, ...(typeof m.peer === "string" ? { peer: m.peer } : {}) }).then(
        (out) => reply("refusal" in out ? { type: "docstore:sealed", requestId, refusal: out.refusal, ...(out.cause ? { cause: out.cause } : {}) }
          : { type: "docstore:sealed", requestId, values: out.values.map((v) => ({ role: v.role, ref: v.ref, address: v.address })) } satisfies DocStoreMsg_Sealed),
        (e) => reply({ type: "docstore:sealed", requestId, ...refusal(e) }));
      return;
    }
    if (m.type === "docstore:open") {
      if (m.face !== undefined && typeof m.face !== "string") { reply({ type: "docstore:opened", requestId, refusal: "values-malformed" }); return; }
      void holder.open({ bagId: m.bagId, role: m.role as DocumentValue["role"], ref: typeof m.ref === "string" ? m.ref : "", ...(typeof m.face === "string" ? { face: m.face } : {}) }).then(
        (out) => reply("refusal" in out ? { type: "docstore:opened", requestId, refusal: out.refusal, ...(out.cause ? { cause: out.cause } : {}) }
          : { type: "docstore:opened", requestId, plaintext: out.plaintext, keyVersion: out.keyVersion, address: out.address, writer: out.writer, changeWriter: out.changeWriter } satisfies DocStoreMsg_Opened),
        (e) => reply({ type: "docstore:opened", requestId, ...refusal(e) }));
    }
  });
  // THE DOOR STANDS NOW: the island answers its first ask only once it listens, so it says so, and the vessel's cell
  // opens the port to the door on this word alone; at its unsubscribe it falls silent.
  reply({ type: "docstore:answering" } satisfies DocStoreMsg_Answering);
  return () => { stop(); reply({ type: "docstore:silent" } satisfies DocStoreMsg_Silent); };
}

/** The island asks the vessel for a bag's live document, as the vessel's Repo holds it in memory (the fresh base's cut). */
export function islandLiveDocDoor(port: Port, opts: { readonly idPrefix: string }): (bagId: string) => Promise<Uint8Array | null> {
  const ask = asker<DocStoreMsg_Lived>(port, "docstore:lived", opts);
  return async (bagId) => {
    const answer = await ask({ type: "docstore:live", bagId });
    return answer !== null && answer !== ISLAND_SILENT && answer.bytes instanceof Uint8Array ? answer.bytes : null;
  };
}

/** The vessel answers `docstore:live` from its Repo. Returns the unsubscribe. */
export function answerLiveDocAsks(port: Port, liveOf: (bagId: string) => Promise<Uint8Array | null>): () => void {
  return port.listen((raw) => {
    const m = raw as Partial<DocStoreMsg_Live> | null;
    if (!m || m.type !== "docstore:live" || typeof m.requestId !== "string" || typeof m.bagId !== "string") return;
    const requestId = m.requestId;
    const reply = (bytes: Uint8Array | null): void => { try { port.post({ type: "docstore:lived", requestId, bytes } satisfies DocStoreMsg_Lived); } catch { /* gone */ } };
    liveOf(m.bagId).then(reply, () => reply(null));
  });
}

/**
 * The vessel's cell for its daemon island's port: the record's `docStore` member attaches each daemon island's port as
 * it spawns (the latest stands; an island that goes leaves none), and the door reads the port at ask time. The port
 * stands for the door only once its island's holder names that it answers (`docstore:answering`): at the floor, before
 * a holder stands, every seal and open refuses at once by name and never waits on a holder that never stood. The vessel
 * answers the island's `docstore:live` over the same port.
 */
export function docStorePortCell(liveOf: (bagId: string) => Promise<Uint8Array | null>, opts: {
  /** V3: the island's slot resolver named `documentId` as `bagId`'s document (`announceSlotDoc`). */
  readonly onSlot?: (bagId: string, documentId: string, floor: boolean, lifted: boolean, sibling: boolean) => void;
  /** The attached island's door stood (`docstore:answering`): what waited on it (a hydration, a held save) asks again. */
  readonly onReady?: () => void;
} = {}): {
  readonly port: () => Port | null;
  readonly attach: (port: Port) => () => void;
} {
  let current: Port | null = null;
  return {
    port: () => current,
    attach(island) {
      // The island's departure is this port's `gone`: the detach (its worker exited, a new island took the door) tells
      // every ask still waiting on it, so none waits on a clock.
      const goneTo = new Set<() => void>();
      const port: Port = { post: (msg) => island.post(msg), listen: (cb) => island.listen(cb), gone: (cb) => { goneTo.add(cb); return () => { goneTo.delete(cb); }; } };
      // Each listener settles the asks waiting on this island; a holder that falls silent and answers again keeps them.
      const tell = (): void => { for (const cb of [...goneTo]) { try { cb(); } catch { /* one listener's fault never holds the rest */ } } };
      const stopAnswering = island.listen((raw) => {
        const type = (raw as { type?: unknown } | null)?.type;
        if (type === "docstore:answering") {
          if (current === port) return;
          current = port;
          try { opts.onReady?.(); } catch { /* a listener's fault never reaches the island */ }
        }
        else if (type === "docstore:silent" && current === port) { current = null; tell(); }
      });
      const stop = answerLiveDocAsks(island, liveOf);
      const stopSlots = opts.onSlot ? answerSlotNotices(island, opts.onSlot) : () => {};
      return () => {
        stop(); stopSlots(); stopAnswering();
        if (current === port) current = null;
        tell(); goneTo.clear();
      };
    },
  };
}

/** Island → vessel (V3): the slot resolver named `documentId` as the document of the wiki slot `bagId`. */
/** `floor`: the vessel itself owns the document (a veil floor's wiki slot); it files held and seals under the vessel's key. */
/** `lifted`: a face lifted a document the vessel owned (a veil floor wiki's canon) with the same id; it leaves the vessel's
 *  class, files under the face's bag, and its seal re-files from the vessel's key to the face's. */
/** `sibling`: the document answers for a SIBLING face of the lit set (open, not worn), never the worn face's own slot; the
 *  vessel maps it for its seal as any slot, and the host's own layers never follow it (a face's daemon layer stays its own). */
/** `requestId`: the island waits for the vessel's `docstore:slot-filed` before its caller writes (`announceSlotDocFiled`). */
export interface DocStoreMsg_Slot { readonly type: "docstore:slot"; readonly bagId: string; readonly documentId: string; readonly floor?: true; readonly lifted?: true; readonly sibling?: true; readonly requestId?: string }
/** Vessel → island: the slot notice `requestId` named stands filed in the vessel's map. */
export interface DocStoreMsg_SlotFiled { readonly type: "docstore:slot-filed"; readonly requestId: string }

let slotNoticeSeq = 0;
/** How long an island waits on the vessel's filing before its caller writes (the vessel's naming seals a write that outran it). */
const SLOT_FILED_BOUND_MS = 10_000;

/**
 * THE NAMING LANDS BEFORE THE FIRST WRITE: the notice and the document's bytes ride two channels (the door, the Repo's
 * sync), so the island waits for the vessel to answer that the notice stands filed in its map before its caller writes.
 * A vessel that never answers (its door gone) releases the wait at the bound, named in the log; the vessel's own naming then
 * seals what rested clear in the interval (`sealNowMapped`).
 */
export function announceSlotDocFiled(port: Pick<Port, "post" | "listen">, bagId: string, documentId: string): Promise<void> {
  const requestId = `slot-${++slotNoticeSeq}-${documentId.slice(0, 8)}`;
  return new Promise<void>((settle) => {
    let stop: () => void = () => {};
    const timer = setTimeout(() => { stop(); console.warn(`[slot] the vessel did not answer the naming of ${bagId} within its bound; the caller writes, and the vessel's naming seals what rested`); settle(); }, SLOT_FILED_BOUND_MS);
    (timer as { unref?: () => void }).unref?.();
    stop = port.listen((raw) => {
      const m = raw as Partial<DocStoreMsg_SlotFiled> | null;
      if (m?.type === "docstore:slot-filed" && m.requestId === requestId) { clearTimeout(timer); stop(); settle(); }
    });
    try { port.post({ type: "docstore:slot", bagId, documentId, requestId } satisfies DocStoreMsg_Slot); }
    catch { clearTimeout(timer); stop(); settle(); }
  });
}

/**
 * THE SLOT RESOLVER NAMES EACH DOCUMENT IT ANSWERS (V3). A wiki's working and draft documents resolve in the daemon
 * island (the face's derived address, a binding record), and the seat that lands moves a slot to a new document; no
 * catalog row names either. So the island tells the vessel each slot document it answers, before any write into it, and
 * the vessel's bag map names it sealed with its bag.
 */
export function announceSlotDoc(port: Pick<Port, "post">, bagId: string, documentId: string, floor = false): void {
  try { port.post({ type: "docstore:slot", bagId, documentId, ...(floor ? { floor: true as const } : {}) } satisfies DocStoreMsg_Slot); } catch { /* the vessel went away */ }
}

/** A SIBLING FACE'S SLOT NAMES ITSELF AS THE SIBLING'S: `documentId` stands as `bagId`'s document for a lit face the vessel
 *  does not wear (the face-named wave's target), so the vessel maps it and the host's working layer stays on its own face's. */
export function announceSiblingSlotDoc(port: Pick<Port, "post">, bagId: string, documentId: string): void {
  try { port.post({ type: "docstore:slot", bagId, documentId, sibling: true } satisfies DocStoreMsg_Slot); } catch { /* the vessel went away */ }
}

/** THE LIFT NAMES A DOCUMENT IT CARRIED IN PLACE: `documentId` now stands as the face's `bagId`, released from the vessel's class. */
export function announceLiftedDoc(port: Pick<Port, "post">, bagId: string, documentId: string): void {
  try { port.post({ type: "docstore:slot", bagId, documentId, lifted: true } satisfies DocStoreMsg_Slot); } catch { /* the vessel went away */ }
}

/** The vessel hears each slot notice. Returns the unsubscribe. */
export function answerSlotNotices(port: Port, onSlot: (bagId: string, documentId: string, floor: boolean, lifted: boolean, sibling: boolean) => void): () => void {
  return port.listen((raw) => {
    const m = raw as Partial<DocStoreMsg_Slot> | null;
    if (!m || m.type !== "docstore:slot" || typeof m.bagId !== "string" || typeof m.documentId !== "string") return;
    try { onSlot(m.bagId, m.documentId, m.floor === true, m.lifted === true, m.sibling === true); } catch { /* a listener's fault never reaches the island */ }
    if (typeof m.requestId === "string") { try { port.post({ type: "docstore:slot-filed", requestId: m.requestId } satisfies DocStoreMsg_SlotFiled); } catch { /* the island went away */ } }
  });
}

// ── The composer ──────────────────────────────────────────────────────────────────────────────────
/** A bag a document belongs to, and that bag's face (`faceProofSubjectRef`); a null face: the bag rests sealed and no face
 *  that could wear it has lit, so its document opens for no one and its save waits in memory. */
export interface SealedBag {
  readonly bagId: string; readonly face: string | null;
  /** The vessel's secret home: it rests sealed under this held key, with no session and no face (`held-rest-key`). */
  readonly held?: HeldRestKey;
  /** A vessel-held home whose key has not opened: a load refuses `holder-locked`, a save waits in memory. */
  readonly locked?: true;
}

export interface SealedRest<S extends SaveSession = SaveSession> {
  /** The storage adapter the Repo stands on. */
  readonly store: SealedDocumentStore;
  readonly book: SaveBook<S>;
  /** A session wrote a change to `documentId`: book it. */
  wrote(documentId: string, session: S): void;
  /** Book every save of a sealed bag's document in `repo` by its change's own writer (T4), read off the save's bytes: a
   *  change this replica made books the session standing FOR THAT DOCUMENT (`standing(documentId)`: the session whose subject
   *  wears the document's bag's face, THE LIT SET); a peer's change books its peer writer, its save resting under that session
   *  as the rest's custodian. A session that wears another face never books it: with none for its face, the save waits
   *  (`save-unbooked`), never sealed under another face's key. Returns the unsubscribe. */
  watch(repo: Repo, standing: (documentId: string) => S | null): () => void;
  /** A session stands (an unlock, a session's open): book every waiting save of its face and seal them. */
  rebook(session: S): Promise<number>;
  /** The lock ritual's first move: flush the Repo and the store, so every pending save lands sealed, then drop the
   *  bookings of one session (or all). The caller drops signers and overwrites keys only after this resolves. */
  lock(sessionId?: string): Promise<void>;
  /**
   * ONE FACE'S DRAIN: book every waiting save of `documentIds` that `session` wears, seal them, flush those documents and the
   * seals of their bags alone, then drop the session's bookings. It never waits behind another face's documents or seals; a
   * save that did not seal stays waiting, counted in the answer (the caller holds the face's close over it).
   */
  drain(session: S, documentIds: readonly string[]): Promise<number>;
  /** The stand-down's flush (T3), exactly as the lock's: every waiting save whose face `standing` still wears books it,
   *  the Repo and the store flush while the island still answers, each waiting save seals where a session signs it, and the
   *  bookings drop. Answers how many saves still wait. THE TEARDOWN TESTIFIES: `testify` hears one row per document that
   *  waited as the stand-down began its reseal, naming how many of its saves sealed, how many leave carried (at rest
   *  sealed-pending under the vessel's key: the next boot reads them back) and how many leave in memory alone (dropped with
   *  the process). */
  standDown(standing: readonly S[], testify?: (row: StandDownRow) => void): Promise<number>;
  /** DOES THIS SESSION STAND AND SIGN: its signer has not dropped, and the latest seal asked of it did not come back refused
   *  by its own signer? The vessel's standing reading passes over a session that answers false, so a save books another live
   *  session of the face, or waits `save-unbooked`, rather than ask a signer that signs nothing. */
  signs(session: S): boolean;
  /** A face left the lit set: its documents' waiting saves drop from memory, none lands clear, and their bookings leave with
   *  them. A save that rests sealed-pending under the vessel's key, bound to that face, stays at rest for its next light.
   *  Answers how many saves dropped. */
  forget(documentIds: readonly string[]): number;
  /**
   * A face went dark REFUSED (the island refused its seat, so no drain ran): its documents' waiting saves stay in memory
   * (`#waiting`, plain Automerge bytes behind the face gate, never written) for the seat its next light stands. Each
   * document's own actor is recorded here, before the document leaves the Repo's cache, so the save still books as this
   * vessel's own change (`session:<id>`) when `rebook` seals it, never as a peer's. Answers how many saves stay held.
   */
  keep(documentIds: readonly string[]): number;
  /** V2: does this rest hold `documentId` sealed (mapped now, mapped this process, or a sealed value at rest)? An island
   *  asks before its own store rests a byte of it (`islandRestGuard`). */
  restsSealed(documentId: string): Promise<boolean>;
  /** V3: a document's bag mapped sealed after its rest took clear chunks (a slot the map learned late): book it under
   *  `session` and seal those chunks now, so they leave rest; a save of it that waited `save-unmapped` on this naming
   *  seals too. Answers whether any clear chunk sealed. */
  sealMapped(documentId: string, session: S): Promise<boolean>;
}

/**
 * Compose the sealed rest under a vessel's Repo. `bagOf` names a document's sealed bag (null: the inner rest holds it
 * unchanged); `sessionFace` the face the vessel's standing session wears; `flushRepo` the Repo's own flush, read
 * late since the Repo stands on this store.
 */
export function composeSealedRest<S extends SaveSession>(input: {
  readonly inner: StorageAdapterInterface;
  readonly bagOf: (documentId: string) => SealedBag | null;
  /** The map before the bytes (`SealedDocumentPorts.bagRow`): the row a document of a bag maps to, read by the bag alone. */
  readonly bagRow?: (bagId: string) => SealedBag | null;
  /** THE CLEAR-NAME ROSTER (`SealedDocumentPorts.namesClear`): the vessel's registry names this document (`sealedBagMap.names`).
   *  Present, a document neither mapped, named here, nor opened by a local caller waits in memory (`save-unnamed`). */
  readonly namesClear?: (documentId: string) => boolean | Promise<boolean>;
  readonly sessionFace: () => string | null;
  /** THE LIT SET (`SealedDocumentPorts.openFaces`): every face open on this vessel now; absent, the worn face alone. */
  readonly openFaces?: () => readonly string[];
  /** The worn face's subject at another anchor of the vessel's own chain (`SealedDocumentPorts.wornAt`): true only for
   *  a bag of the face the vessel wears. */
  readonly wornAt?: (face: string, subject: string) => boolean;
  /** THE REALM WORKING LAYER (`SealedDocumentPorts.realm`): any face a realm seats saves into its working layer's bag. */
  readonly realm?: { keeps(bagId: string): boolean; wears(bagId: string, subject: string): boolean };
  readonly door: Pick<ConstructorParameters<typeof SealedDocumentStore>[0], "seal" | "open"> & { lock?(): void };
  /** The Repo's own flush: every document, or the named ones alone (a face's drain names its own). */
  readonly flushRepo: (documentIds?: readonly string[]) => Promise<void>;
  readonly onHeld?: (held: HeldNotice) => void;
  /** A save the store refused outright (`SealedDocumentPorts.onRefused`): it rests nowhere and waits nowhere. */
  readonly onRefused?: (refused: { readonly documentId: string; readonly refusal: string; readonly cause?: string }) => void;
  /** A hydrating load waits (`SealedDocumentPorts.onHydrationWait`): once per document and refusal, with the bag the map names. */
  readonly onHydrationWait?: (wait: { readonly documentId: string; readonly refusal: string; readonly bagId: string | null }) => void;
  /** A restart's hydration: a sealed document's load waits for its map (`SealedDocumentStore.mapMoved`) until the rest
   *  stands down (`standDown`, or the store's own `endHydration`). */
  readonly hydrates?: boolean;
  /** The vessel's own held key where it stands open (`SealedDocumentPorts.vesselKey`): a document the veil floor minted
   *  and a face lifted opens its floor values with it, and `sealMapped` re-files them under the face. */
  readonly vesselKey?: () => HeldRestKey | null;
  /** Does `session` still stand (its signer not dropped)? Absent: a session that carries a signer reads its `dropped`. */
  readonly stands?: (session: S) => boolean;
}): SealedRest<S> {
  const book = new SaveBook<S>();
  let watched: { readonly standing: (documentId: string) => S | null; readonly actorOf: (documentId: string) => string | null } | null = null;
  /** The actor of each document `keep` held through its face's dark: the handle that knew it left the Repo's cache. */
  const keptActors = new Map<string, string>();
  // A session wears a bag's face by its own subject, or by the worn face's subject at another anchor.
  const wears = (face: string | null | undefined, subject: string, bagId?: string): boolean =>
    typeof face === "string" && (subject === face || (input.wornAt?.(face, subject) ?? false) || (bagId !== undefined && (input.realm?.wears(bagId, subject) ?? false)));
  // THE LIT SET: the session standing for one document is the one that wears ITS bag's face; a session of another face never
  // stands for it, so its save waits rather than seal under the wrong key.
  const standingFor = (documentId: string): S | null => {
    const session = watched?.standing(documentId) ?? null;
    if (session === null) return null;
    const bag = store.bagOf(documentId);
    return bag === null || bag.held !== undefined || bag.face === null || wears(bag.face, session.subject, bag.bagId) ? session : null;
  };
  // A DROPPED SIGNER SIGNS NOTHING (session-sign-book's law): a lock, a close, a switch, a place session's re-mint or an
  // anchor move drops a signer, and only the lock unbooks it here. So every reading of a booking asks whether its session
  // still stands, by the port the vessel hands, else by the signer the session carries.
  const signerStands = (session: S): boolean => input.stands ? input.stands(session) : !(session as { signer?: { dropped?: unknown } }).signer?.dropped;
  // A SIGNER THAT STANDS AND SIGNS NOTHING STANDS FOR NO SAVE. A session the owner's table holds switching, revoked or
  // closing keeps its signer undropped, and a place signer whose anchor read fails keeps it too: each refuses every
  // signature (`signer-refused`) for as long as that state lasts. So a session whose seal came back refused by its own
  // signer leaves the standing reading, by its id, until an event says it acts again: its own next call or seat (`rebook`),
  // a seal it signs, or a count of saves that found no session to book (`REFUSING_SIGNER_REASK_SAVES`), after which the next
  // save asks it once more. No clock re-asks it. Each id maps to the saves that waited unbooked since its refusal.
  const refusing = new Map<string, number>();
  const stands = (session: S): boolean => signerStands(session) && !refusing.has(session.id);
  const sealThrough: typeof input.door.seal = async (args) => {
    const out = await input.door.seal(args);
    if ("refusal" in out) { if (namesSignerRefusal(out)) refusing.set(args.session.id, 0); }
    else refusing.delete(args.session.id);
    return out;
  };
  /** One fresh save found no session to book (the store held it `save-unbooked`; a reseal's pass and a save carried from an
   *  earlier boot count nothing): each refusing signer counts it, and re-enters the standing reading at its count. */
  const waitedUnbooked = (): void => {
    for (const [id, passed] of [...refusing]) {
      if (passed + 1 >= REFUSING_SIGNER_REASK_SAVES) refusing.delete(id); else refusing.set(id, passed + 1);
    }
  };
  // T4: the save reads its change's own writer off its bytes. A change this replica made books the session standing; a
  // peer's change books its peer writer, and its save rests as received under the session that holds the rest.
  const sessionOf = (documentId: string, data?: Uint8Array): S | null => {
    if (watched !== null && data !== undefined) {
      const actors = chunkActors(data);
      // THIS REPLICA'S OWN ACTORS FOR THE DOCUMENT: the live handle's, and the one `keep` recorded before a refused face's
      // document left the cache. A handle that came back since writes under a fresh actor; the held change still carries the kept one.
      const live = watched.actorOf(documentId), kept = keptActors.get(documentId) ?? null;
      const own = actors !== null && [live, kept].some((a) => a !== null && actors.includes(a));
      const session = standingFor(documentId);
      // A handle not ready yet holds no change of this replica's own: what it saves arrived from a peer.
      if (actors !== null && !own) book.receive(documentId, peerWriterName(actors), session ?? book.of(documentId));
      else if (actors !== null && session !== null) book.book(documentId, session);
      else if (session !== null && book.of(documentId) === null) book.seal(documentId, session);
    }
    const booked = book.of(documentId);
    if (booked === null || stands(booked)) return booked;
    // THE BOOKED SESSION'S SIGNER DROPPED: the session standing for the document now takes its save, else the save waits
    // `save-unbooked` (the next session's rebook seals it), never asked of the dead signer to refuse `signer-refused`.
    const standing = standingFor(documentId);
    if (standing !== null && stands(standing)) { book.seal(documentId, standing); return standing; }
    book.release(documentId);
    return null;
  };
  const store = new SealedDocumentStore({
    inner: input.inner, bagOf: input.bagOf, sessionFace: input.sessionFace,
    ...(input.bagRow ? { bagRow: input.bagRow } : {}),
    ...(input.namesClear ? { namesClear: input.namesClear } : {}),
    ...(input.openFaces ? { openFaces: input.openFaces } : {}),
    ...(input.wornAt ? { wornAt: input.wornAt } : {}),
    ...(input.realm ? { realm: input.realm } : {}),
    sessionOf,
    writerOf: (documentId) => book.writerOf(documentId),
    // P1: a vessel's rest keeps a document's sealed class across a map that drops; its save waits, never clear.
    waitOverSealed: true,
    seal: sealThrough, open: input.door.open,
    onHeld: (held) => {
      if (held.refusal === "save-unbooked" && held.carried !== true) waitedUnbooked();
      input.onHeld?.(held);
    },
    ...(input.onRefused ? { onRefused: input.onRefused } : {}),
    ...(input.onHydrationWait ? { onHydrationWait: input.onHydrationWait } : {}),
    ...(input.hydrates === true ? { hydrates: true } : {}),
    ...(input.vesselKey ? { vesselKey: input.vesselKey } : {}),
  });
  return {
    store, book,
    wrote(documentId, session) { if (store.bagOf(documentId) !== null) book.book(documentId, session); },
    watch(repo, standing) {
      // The Repo's handle table reads fresh at each ask: the getter answers a new record each time.
      const handleOf = (documentId: string) => (repo.handles as Record<string, { isReady(): boolean; doc(): unknown } | undefined>)[documentId];
      watched = {
        standing,
        actorOf: (documentId) => {
          const handle = handleOf(documentId);
          try { return handle?.isReady() ? A.getActorId(handle.doc() as A.Doc<unknown>) : null; } catch { return null; }
        },
      };
      return () => { watched = null; };
    },
    async rebook(session) {
      // THE SESSION ACTS AGAIN (its call booked, its seat stood, its door answered): the event its refused signer waited on.
      // It takes one more ask; a signer that refuses again leaves the standing reading again, at that first ask.
      refusing.delete(session.id);
      // A dropped signer books nothing: its rebook would only ask the dead signer to refuse.
      if (!stands(session)) return 0;
      for (const id of store.waitingDocuments()) {
        const bag = store.bagOf(id);
        if (bag !== null && wears(bag.face, session.subject, bag.bagId)) book.seal(id, session);
      }
      const sealed = await store.reseal();
      // A kept document whose saves all sealed needs its kept actor no more.
      for (const id of [...keptActors.keys()]) if (store.waiting(id) === 0) keptActors.delete(id);
      return sealed;
    },
    async drain(session, documentIds) {
      const ids = new Set(documentIds);
      for (const id of store.waitingDocuments()) {
        const bag = store.bagOf(id);
        if (ids.has(id) && bag !== null && stands(session) && wears(bag.face, session.subject, bag.bagId)) book.seal(id, session);
      }
      await store.reseal(documentIds);
      await input.flushRepo(documentIds);
      await store.flush(documentIds.flatMap((id) => { const bag = store.bagOf(id); return bag !== null ? [bag.bagId] : []; }));
      book.drop(session.id);
      refusing.delete(session.id);
      return documentIds.reduce((n, id) => n + store.waiting(id), 0);
    },
    async lock(sessionId) {
      try { await input.flushRepo(); } catch { /* a save that refused keeps its change in the store's memory */ }
      await store.flush();
      book.drop(sessionId);
      if (sessionId === undefined) refusing.clear(); else refusing.delete(sessionId);
    },
    async standDown(standing, testify) {
      const bookWaiting = (): void => {
        for (const id of store.waitingDocuments()) {
          const bag = store.bagOf(id);
          const session = standing.find((s) => stands(s) && wears(bag?.face, s.subject, bag?.bagId));
          if (session) book.seal(id, session);
        }
      };
      // THE STOP ASKS EACH SEATED SIGNER ONCE MORE: a session that refused earlier in the boot takes one last ask here.
      for (const s of standing) refusing.delete(s.id);
      bookWaiting();
      try { await input.flushRepo(); } catch { /* a save that refused keeps its change in the store's memory */ }
      await store.flush();
      // A SAVE THE FLUSH JUST HELD BOOKS TOO, so the reseal below asks for every save that waits as the stop begins.
      bookWaiting();
      const before = store.held();
      try { await store.reseal(); } catch { /* it keeps waiting */ }
      if (testify) for (const row of standDownRows(before, store.held())) { try { testify(row); } catch { /* a listener's fault never holds the stop */ } }
      book.drop();
      refusing.clear();
      store.endHydration();
      return store.waiting();
    },
    signs: (session) => stands(session),
    forget(documentIds) {
      const dropped = store.forget(documentIds);
      for (const id of documentIds) { book.forget(id); keptActors.delete(id); }
      return dropped;
    },
    keep(documentIds) {
      let held = 0;
      for (const id of documentIds) {
        const saves = store.waiting(id);
        if (saves === 0) continue;
        held += saves;
        const actor = watched?.actorOf(id) ?? null;
        if (actor !== null) keptActors.set(id, actor);
      }
      return held;
    },
    restsSealed: (documentId) => store.holdsSealed(documentId),
    async sealMapped(documentId, session) {
      const bag = store.bagOf(documentId);
      if (bag === null || !wears(bag.face, session.subject, bag.bagId)) return false;
      if (book.of(documentId) === null) book.seal(documentId, session);
      const sealed = await store.sealClearRest(documentId);
      // THE LIFT: a value still resting under the vessel's key re-files under the bag's face (`refileHeld`).
      const refiled = (await store.refileHeld(documentId)) > 0;
      // A SAVE THAT OUTRAN THE NAMING: a save of this document that landed while the map named no bag for it waits in
      // memory (`save-unmapped`); the naming is the event it waited on, so it seals now, never at a stand-down.
      if (store.waiting(documentId) > 0) await store.reseal();
      return refiled || sealed;
    },
  };
}

// ── A refusing signer, the stand-down's testimony, and each held save's own sentence ──────────────────────────────
/** How many saves wait unbooked before a signer that refused takes one more ask (a count, never a clock). */
export const REFUSING_SIGNER_REASK_SAVES = 16;

/** Does a seal's refusal name the session's own signer refusing its signature (`signer-refused`, bare or as the cause of a
 *  record that did not sign)? A door with no island, a holder with no key and a bag with no capability name other things. */
export function namesSignerRefusal(refusal: { readonly refusal: string; readonly cause?: string }): boolean {
  return refusal.refusal === "signer-refused" || (typeof refusal.cause === "string" && refusal.cause.split(/[:\s]/).includes("signer-refused"));
}

/** One document's fate at a stand-down: how many of its waiting saves sealed, leave carried (at rest sealed-pending under the
 *  vessel's key) and leave in memory alone (dropped with the process), with the refusal and bag its row named. */
export interface StandDownRow {
  readonly documentId: string;
  readonly refusal: HeldRefusal;
  readonly bagId: string | null;
  readonly sealed: number;
  readonly carried: number;
  readonly dropped: number;
}

/** Fold the held rows read before a stand-down's reseal against the rows read after it: one row per document and refusal. */
export function standDownRows(before: readonly HeldSaves[], after: readonly HeldSaves[]): StandDownRow[] {
  const left = new Map<string, HeldSaves>(after.map((row): [string, HeldSaves] => [`${row.documentId}\u0000${row.refusal}`, row]));
  return before.map((row) => {
    const still = left.get(`${row.documentId}\u0000${row.refusal}`);
    const waits = still?.saves ?? 0;
    const carried = Math.min(waits, still?.pending ?? 0);
    return { documentId: row.documentId, refusal: row.refusal, bagId: row.bagId, sealed: Math.max(0, row.saves - waits), carried, dropped: waits - carried };
  });
}

const shortDoc = (documentId: string): string => `${documentId.slice(0, 12)}…`;

/** One stand-down row as its printed sentence: the teardown's own testimony, never a body. */
export function standDownLine(row: StandDownRow): string {
  const parts = [
    ...(row.sealed > 0 ? [`${row.sealed} save(s) sealed`] : []),
    ...(row.carried > 0 ? [`${row.carried} carried at rest sealed-pending under the vessel's key (the next boot reads them back and the next session of the face seals them)`] : []),
    ...(row.dropped > 0 ? [`${row.dropped} leave in this process's memory alone and drop with it (the replica that holds each change hands it back by sync)`] : []),
  ];
  return `stand-down ${row.refusal}: ${shortDoc(row.documentId)} bag ${row.bagId ?? "(none mapped)"}: ${parts.length > 0 ? parts.join("; ") : "no save waits"}`;
}

/** The cure each held refusal names: the act that lets a session seal what waits. */
function heldCure(refusal: HeldRefusal): string {
  if (refusal === "save-unsealed") return "run any `lares` call under that face (a live session of it seals what waits), or `lares vault unlock` where its seat stands dark";
  if (refusal === "save-unbooked") return "run any `lares` call under that face, or `lares vault unlock`: the next live session of the face seals it";
  if (refusal === "save-unmapped") return "light the face that owns the bag (`lares vault unlock`), or open the wiki whose map names the document";
  return "read who carries the document with `lares vessel census docs=true`, then open the wiki or bag that owns it";
}

/**
 * EACH HELD SAVE'S OWN SENTENCE, by the fate its notice carries (five fates, five sentences; the sixth, a save refused
 * outright, reads `refusedFateLine`):
 *   - an unnamed document's content in the vessel's inbox: a stop keeps it, until the roster lands it clear or the map seals it;
 *   - an unnamed document's content in memory alone (the vessel's key out of reach): an unlock rests it in the inbox;
 *   - an unnamed document's sync state: memory, lands clear by the roster, drops once a sealed bag names its document;
 *   - a sealed-class save at rest sealed-pending: a stop keeps it, and the next session of its face seals it;
 *   - a sealed-class save in memory alone (the vessel's key out of reach): a stop drops it.
 */
export function heldFateLine(held: HeldNotice): string {
  const why = held.error ? ` (${held.error}${held.cause ? `: ${held.cause}` : ""})` : "";
  const where = held.bagId ? `, bag ${held.bagId}${held.face ? `, face ${held.face.slice(0, 16)}…` : ", no lit face"}` : "";
  const head = `${held.refusal}${why}: ${shortDoc(held.documentId)}${where}`;
  if (held.refusal === "save-unnamed") {
    if (held.syncState === true) return `${head} holds a peer's sync state alone (heads, no change): it waits in this process's memory, lands clear once the roster names its document, and drops once a sealed bag names it; a stop loses no content here. Cure: none owed; \`lares vessel census docs=true\` reads who carries the document`;
    if (held.rests === "sealed-pending") {
      return held.carried === true
        ? `${head} stood in the vessel's inbox from an earlier boot: it joins this boot's wait, never clear on a guess; the roster's naming lands it clear, and a sealed bag's naming seals it. Cure: none owed at a stop; ${heldCure(held.refusal)}`
        : `${head} carries content no map and no roster names: it rests in the vessel's inbox, sealed under the vessel's own key and never clear, so a stop or a crash keeps it; the roster's naming lands it clear, and a sealed bag's naming seals it. Cure: none owed at a stop; ${heldCure(held.refusal)}`;
    }
    return `${head} carries content no map and no roster names, and the vessel's key stands out of reach: it waits in this process's memory alone, never clear on a guess, until an unlock rests it in the vessel's inbox. Cure: \`lares vault unlock\`; or ${heldCure(held.refusal)}`;
  }
  if (held.rests === "sealed-pending") {
    return held.carried === true
      ? `${head} stood at rest sealed-pending from an earlier boot: it joins this boot's wait, never clear, and the next live session of its face seals it. Cure: ${heldCure(held.refusal)}`
      : `${head} rests sealed-pending under the vessel's own key, never clear: a stop or a crash keeps it, and the next live session of its face seals it. Cure: ${heldCure(held.refusal)}`;
  }
  return `${head} waits in this process's memory alone, never clear (no sealed-pending rest took it: the vessel's key stands out of reach, or no lit face owns the save yet): a stop drops it unless a live session of its face seals it first. Cure: ${heldCure(held.refusal)}`;
}

/** A save the store refused outright, as its printed sentence: it rests nowhere and waits nowhere; a document at its counted
 *  ceiling (`held-bound`) names the ceiling and the act that lets its waiting saves seal. */
export function refusedFateLine(refused: { readonly documentId: string; readonly refusal: string; readonly cause?: string }): string {
  const head = `save-refused (${refused.refusal}${refused.cause ? `: ${refused.cause}` : ""}): ${shortDoc(refused.documentId)}`;
  if (refused.refusal === "held-bound") {
    return `${head} stands at its ceiling of ${HELD_MAX_SAVES_PER_DOCUMENT} unsealed save(s): this save neither waits nor rests, the engine keeps its change and hands it again inside its next save, and the writer's door answers owed. Cure: run any \`lares\` call under the face that owns the document, or \`lares vault unlock\`, so a live session seals what waits; \`lares vessel census\` lists the row`;
  }
  return `${head} rests nowhere; its change lives in the engine's memory alone. Cure: \`lares vessel census\` lists what a stop would drop`;
}

// ── The bag map (V3) ──────────────────────────────────────────────────────────────────────────────
/**
 * THE MAP OF A VESSEL'S SEALED BAGS, read off every name a bag's document carries. A wiki's canon bag stands as a catalog
 * row, but its working and draft slots resolve through the slot-doc resolver (the face's derived address, a binding
 * record) and no catalog row names them: the map reads the document each bag's mounted layer holds first, then the
 * catalog's row. `docsOf` answers a bag's candidate document ids in that order; an absent one reads null.
 *
 * BEFORE A FACE LIGHTS (the sealing scope, stable-founding-road #/rulings, 2026-11-06): every wiki content store rests
 * sealed and the floor catalog names public bags alone, so with no face lit every bag row of `catalog` that rests on a
 * face's half (`catalogRowHalf`: a user bag, a wiki, a slot binding) names a sealed bag whose face has not lit
 * (`face: null`): its document neither loads nor rests clear. A public row (`cap-tier = public`) and the floor's own rows
 * map no bag, and read as the engine wrote them. A HOUSE CANON bag (`isHouseCanonBag`) maps no bag at the floor nor under a
 * lit face: its live document rests in the Kahu realm under the cabal's contract (the protected-doc guard keeps it), and
 * every other face reads its floor snapshot by CID.
 */
export function sealedBagMap(input: {
  readonly face: () => string | null;
  readonly bags: () => readonly string[];
  readonly docsOf: (bagId: string) => readonly (string | null | undefined)[];
  /** The catalog the vessel reads (the floor's, with a lit face's laid over it), or undefined before it stands. */
  readonly catalog?: () => LarDoc | undefined;
}): { bagOf(documentId: string): SealedBag | null; bagRow(bagId: string): SealedBag | null; docOf(bagId: string): string | null; names(documentId: string): boolean } {
  const ids = (bagId: string): string[] => input.docsOf(bagId).filter((id): id is string => typeof id === "string" && id.length > 0);
  return {
    bagOf(documentId) {
      const face = input.face();
      if (face !== null) {
        for (const bagId of input.bags()) {
          // HOUSE CANON seals under no face (cap-tier.mem, house canon): it rests in the Kahu realm, never on a face's half.
          if (isHouseCanonBag(bagId)) continue;
          if (ids(bagId).includes(documentId)) return { bagId, face };
        }
        return null;
      }
      for (const [title, row] of Object.entries(input.catalog?.()?.tiddlers ?? {})) {
        if (isBagId(title) && catalogRowHalf(title, row) === "face" && ids(title).includes(documentId)) return { bagId: title, face: null };
      }
      return null;
    },
    // THE MAP BEFORE THE BYTES: the row a document of `bagId` takes by the bag alone, by the same law `bagOf` reads, so a
    // document named for the bag ahead of its first byte (`nameDocument`) maps as the map would once it names it.
    bagRow(bagId) {
      const face = input.face();
      if (face !== null) return !isHouseCanonBag(bagId) && input.bags().includes(bagId) ? { bagId, face } : null;
      const row = ownEntry(input.catalog?.()?.tiddlers, bagId);
      return row !== undefined && isBagId(bagId) && catalogRowHalf(bagId, row) === "face" ? { bagId, face: null } : null;
    },
    docOf: (bagId) => ids(bagId)[0] ?? null,
    // THE CLEAR-NAME ROSTER, off the same registry `bagOf` reads: does any bag the vessel knows (the face's bags, every bag row
    // of the catalog, whatever half or tier) carry this document by one of its names? `bagOf` decides whether it seals; this
    // answers only whether the vessel knows it, so a document no bag carries (an unsolicited push) reads unknown.
    names(documentId) {
      const known = new Set(input.bags());
      for (const title of Object.keys(input.catalog?.()?.tiddlers ?? {})) if (isBagId(title)) known.add(title);
      for (const bagId of known) if (ids(bagId).includes(documentId)) return true;
      return false;
    },
  };
}

/**
 * THE CLEAR-NAME ROSTER A VESSEL READS, composed from registries that already stand, never a list of its own:
 *   - the bag registry (`sealedBagMap.names`): a document some bag the vessel knows carries;
 *   - the federatable shelf (`shelf`, the gate that admits a wire peer's ask on the public lane): a document any admitted peer
 *     may read by that lane is public by construction, so a push of it rests clear and survives a restart.
 * The shelf alone among the admission lanes names clear: a sibling's or a same-operator face's lane also admits that face's
 * sealed planes, so its verdict says nothing of a document's class. A shelf not yet stood, or one that faults, names nothing.
 */
export function clearRosterOf(input: {
  readonly names: (documentId: string) => boolean;
  readonly shelf?: () => { mayFederate(documentId: DocumentId): boolean | Promise<boolean> } | null;
}): (documentId: string) => Promise<boolean> {
  return async (documentId) => {
    if (input.names(documentId)) return true;
    const shelf = input.shelf?.() ?? null;
    if (shelf === null) return false;
    try { return (await shelf.mayFederate(documentId as DocumentId)) === true; } catch { return false; }
  };
}

/**
 * A CATALOG ROW NAMES A DOCUMENT AT ONCE. The bag map and the clear-name roster both read the catalog (`sealedBagMap`), so each
 * change of the catalog document moves the map (`moved`, the store's `mapMoved`): a save held `save-unnamed` that a new row
 * alone names lands clear then, and a load waiting on its map reads again. Answers the watch's own release.
 */
export function watchCatalogNames(catalog: { on(event: "change", listener: () => void): unknown; off(event: "change", listener: () => void): unknown }, moved: () => void): () => void {
  const listener = (): void => { try { moved(); } catch { /* a map that faults keeps its saves waiting by name */ } };
  catalog.on("change", listener);
  return () => { catalog.off("change", listener); };
}

/** The document a mounted layer's store stands on (an `AutomergeDocStore`), or null for a store that names none. */
export function mountedDocumentId(store: unknown): string | null {
  const id = (store as { documentId?: unknown } | null | undefined)?.documentId;
  return typeof id === "string" && id.length > 0 ? id : null;
}

/**
 * A WORKING SLOT'S DOCUMENT MOVES WHERE IT STANDS: swap `bagId`'s layer onto `store` at the same priority, writable and the
 * default writable, so the cascade above and beneath it reads as before. The anon-veil lift moves a working slot from the
 * floor's document to the face's derived one (`anon-lift`); every composite that mounts the slot follows, or one side
 * writes where the other never reads. False when no layer for `bagId` stands, or it stands on that document already.
 */
export function rebindWorkingLayer(composite: CompositeStore, bagId: string, store: LarTiddlerStore & { readonly documentId?: string }): boolean {
  const at = composite.layerIndexOf(bagId);
  if (at < 0) return false;
  const current = mountedDocumentId(composite.storeForBag(bagId));
  if (current !== null && current === mountedDocumentId(store)) return false;
  composite.removeLayer(bagId);
  composite.addLayer({ bagId, store, writable: true, defaultWritable: true }, at);
  return true;
}

/** A catalog row's document id (`automerge:<id>`), or null. */
export function documentIdOfUrl(url: string | null | undefined): string | null {
  return typeof url === "string" && url.startsWith("automerge:") ? url.slice("automerge:".length) : null;
}

// ── An island's own rest (V2) ─────────────────────────────────────────────────────────────────────
/**
 * AN ISLAND'S OWN STORE RESTS NO DOCUMENT THE VESSEL'S REST SEALS. The vessel's Repo holds one sealed rest per document,
 * under the session that booked each change; the daemon island's own store (its owned document's, or its Repo's where no
 * owned document stands) syncs with it, and every other island keeps no store at all. So the daemon island asks the vessel before it rests a byte of a document, and a document the vessel holds sealed rests in
 * the island's memory alone: its change reaches the vessel by sync and seals there, and a restarted island finds it by
 * sync. The first answer that names a document sealed sweeps every clear chunk the island's store held of it (a copy
 * that rested while the document's bag stood unmapped). A sealed answer holds for the island's life. An ask that refuses (the
 * vessel's rest faulted, the post failed) refuses the store's act by name: the save rests no byte and the load reads
 * none, and the next act asks again. Only a vessel's unsealed answer lets a byte rest. Acts on one document that overlap (a
 * load reads several ranges at once) share one ask, so a load costs the vessel's thread one round trip, never one per range.
 */
export function islandRestGuard(inner: StorageAdapterInterface, restsAtVessel: (documentId: string) => Promise<boolean>): StorageAdapterInterface {
  const sealed = new Set<string>();
  const sweeps = new Map<string, Promise<void>>();
  const asking = new Map<string, Promise<boolean>>();
  const ask = (documentId: string): Promise<boolean> => {
    let answer = asking.get(documentId);
    if (answer === undefined) {
      answer = restsAtVessel(documentId).finally(() => { asking.delete(documentId); });
      asking.set(documentId, answer);
    }
    return answer;
  };
  const isSealed = async (documentId: unknown): Promise<boolean> => {
    // A key that names no document (the store's own `storage-adapter-id`) holds no document's byte: it asks nothing.
    if (typeof documentId !== "string" || !isValidDocumentId(documentId)) return false;
    if (!sealed.has(documentId)) {
      if (!(await ask(documentId))) return false;
      sealed.add(documentId);
    }
    let sweep = sweeps.get(documentId);
    if (sweep === undefined) { sweep = Promise.resolve(inner.removeRange([documentId])); sweeps.set(documentId, sweep); }
    await sweep;
    return true;
  };
  return {
    async load(key) { return (await isSealed(key[0])) ? undefined : inner.load(key); },
    async save(key, data) { if (!(await isSealed(key[0]))) await inner.save(key, data); },
    async remove(key) { if (!(await isSealed(key[0]))) await inner.remove(key); },
    async loadRange(prefix): Promise<Chunk[]> {
      if (prefix.length >= 1) return (await isSealed(prefix[0])) ? [] : inner.loadRange(prefix);
      const out: Chunk[] = [];
      for (const chunk of await inner.loadRange(prefix)) if (!(await isSealed(chunk.key[0]))) out.push(chunk);
      return out;
    },
    async removeRange(prefix) { await inner.removeRange(prefix); },
  };
}

/** A rest ask that refused, by name: the vessel's own refusal (`REST_ASK_REFUSALS`), an answer that carries no reading
 *  (`answer-malformed`), or a post that never reached the vessel (`vessel-unreached`). */
export class RestAskRefusal extends Error {
  override readonly name = "RestAskRefusal";
  constructor(readonly refusal: string, readonly documentId: string) {
    super(`rest ask: ${refusal} for ${documentId}: no byte of it rests in the island's store`);
  }
}

/** The island's side of the rest ask: post `rest:ask` over the island's port to its vessel and read `rest:answer` on the
 *  same request id. The ask waits on the answer, and no clock reads silence as unsealed: the vessel answers every ask
 *  (`answerRestAsk`), and an island outlives no vessel. A refused or shapeless answer, or a failed post, rejects by name
 *  ({@link RestAskRefusal}); nothing but the vessel's own unsealed reading reads unsealed. */
export function vesselRestAsker(port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void }, opts: { readonly idPrefix: string }): (documentId: string) => Promise<boolean> {
  const pending = new Map<string, { readonly documentId: string; resolve(sealed: boolean): void; reject(refusal: RestAskRefusal): void }>();
  port.listen((raw) => {
    const m = raw as { type?: unknown; requestId?: unknown; sealed?: unknown; refused?: unknown } | null;
    if (!m || m.type !== "rest:answer" || typeof m.requestId !== "string") return;
    const ask = pending.get(m.requestId);
    if (!ask) return;
    pending.delete(m.requestId);
    if (typeof m.refused === "string") ask.reject(new RestAskRefusal(m.refused, ask.documentId));
    else if (typeof m.sealed === "boolean") ask.resolve(m.sealed);
    else ask.reject(new RestAskRefusal("answer-malformed", ask.documentId));
  });
  let seq = 0;
  return (documentId) => new Promise<boolean>((resolve, reject) => {
    const requestId = `${opts.idPrefix}-rest-${++seq}`;
    pending.set(requestId, { documentId, resolve, reject });
    try { port.post({ type: "rest:ask", requestId, documentId }); } catch { pending.delete(requestId); reject(new RestAskRefusal("vessel-unreached", documentId)); }
  });
}

/** A write door's honest band where a document its call wrote still waits unsealed, or refused outright, after the flush
 *  (sealed-store#/owed): the change stands in memory and rests nowhere until a session seals it, so the door answers
 *  `owed`, never a bare ok. */
export interface RestOwed {
  readonly band: "owed";
  readonly documents: ReadonlyArray<{ readonly documentId: string; readonly refusal: string; readonly error?: string; readonly cause?: string }>;
}

/** What the watch hears about one document's save: a hold (`onHeld`) or an outright refusal (`onRefused`, `save-refused`). */
export interface RestNotice { readonly documentId: string; readonly refusal: string; readonly error?: string; readonly cause?: string }

/**
 * THE REST-OWED WATCH, SCOPED TO THE CALL'S OWN CHANGES. A door marks the notice count as its call begins; when it
 * answers, it hands the documents that call changed (`call-touches`: tagged at the change, so a concurrent call's write, a
 * peer's sync or a document that waited long before never reads as this call's debt). After the vessel's flush of those
 * documents alone, each owes where it still waits, refused outright since the mark, failed its flush (`flushError`), or
 * never reached this vessel's replica within the bound (`unsynced`). Notices fold into one latest reading per document,
 * counted, never sampled. Null: the call changed nothing, or every change it made sealed.
 */
export function restOwedWatch(ports: { readonly waiting: (documentId: string) => number }): {
  notice(notice: RestNotice): void;
  mark(): number;
  owed(since: number, touched: readonly string[], opts?: { readonly flushError?: string; readonly unsynced?: readonly string[] }): RestOwed | null;
} {
  let seq = 0;
  const latest = new Map<string, { readonly seq: number; readonly notice: RestNotice }>();
  return {
    notice(notice) { latest.set(notice.documentId, { seq: ++seq, notice }); },
    mark: () => seq,
    owed(since, touched, opts = {}) {
      const unsynced = new Set(opts.unsynced ?? []);
      const documents: Array<RestOwed["documents"][number]> = [];
      for (const documentId of new Set(touched)) {
        const heard = latest.get(documentId);
        const fresh = heard !== undefined && heard.seq > since ? heard.notice : null;
        const waits = ports.waiting(documentId) > 0;
        if (unsynced.has(documentId)) { documents.push({ documentId, refusal: "save-unsynced", error: "the change never reached this vessel's replica within the bound" }); continue; }
        if (opts.flushError === undefined && !waits && fresh?.refusal !== "save-refused") continue;
        const named = fresh ?? (waits ? heard?.notice ?? null : null);
        documents.push({
          documentId,
          refusal: opts.flushError !== undefined && named === null ? "flush-refused" : named?.refusal ?? "save-waiting",
          ...(named?.error !== undefined ? { error: named.error } : opts.flushError !== undefined ? { error: opts.flushError } : {}),
          ...(named?.cause !== undefined ? { cause: named.cause } : {}),
        });
      }
      return documents.length > 0 ? { band: "owed", documents } : null;
    },
  };
}

// ── The heads-rest door (the base pins what sealed) ──────────────────────────────────────────────────
/** What the vessel reads of one document's heads at rest: they rest sealed (`rested`), they rest nowhere yet (`waiting`), or
 *  no rest answered the ask (`unread`: no sealed rest stands, the rest faulted, the ask arrived malformed or never crossed). */
export type HeadsRestReading = "rested" | "waiting" | "unread";
/** Island → vessel: do these heads of `documentId` rest in the vessel's sealed rest? */
export interface RestMsg_HeadsAsk { readonly type: "rest:heads"; readonly requestId: string; readonly documentId: string; readonly heads: readonly string[] }
/** Vessel → island: the vessel's reading of those heads. */
export interface RestMsg_HeadsAnswer { readonly type: "rest:heads-answer"; readonly requestId: string; readonly reading: HeadsRestReading }

/** Vessel → island: a save of `documentId` rested, and the document waits on nothing in memory. Each pending pin of that
 *  document asks again (the save book's rest names the moment, never a clock). */
export interface RestMsg_Rested { readonly type: "rest:rested"; readonly documentId: string }

const READINGS: readonly HeadsRestReading[] = ["rested", "waiting", "unread"];

/**
 * THE VESSEL'S READING OF ONE DOCUMENT'S HEADS AT REST. Heads rest where this vessel's replica holds them (an island's change
 * crosses its sync leg first, so a replica that lacks them reads `waiting`, at once, and never waits), the Repo's flush of that
 * one document lands, and the sealed store holds no save of it waiting in memory (`save-unbooked`, `save-unsealed`, ...).
 * A flush that throws reads `unread`: its change stands in memory, and the next ask reads again.
 */
export function headsRestAt(ports: {
  readonly holds: (documentId: string, heads: readonly string[]) => boolean;
  readonly flush: (documentId: string) => Promise<void>;
  readonly waiting: (documentId: string) => number;
}): (documentId: string, heads: readonly string[]) => Promise<HeadsRestReading> {
  return async (documentId, heads) => {
    if (heads.length === 0 || !ports.holds(documentId, heads)) return "waiting";
    try { await ports.flush(documentId); } catch { return "unread"; }
    return ports.waiting(documentId) === 0 ? "rested" : "waiting";
  };
}

/**
 * Answer one island's heads asks on its port. THE SAFE ANSWER STANDS AS THE DEFAULT: a vessel that stands no sealed rest
 * (`restsAt` absent), a rest that faults, and a malformed ask each answer `unread`, never `rested`, so no base pins what no
 * rest vouched for; the pin stays pending in memory and a crash costs nothing.
 */
export function answerHeadsAsks(port: Pick<Port, "post" | "listen">, restsAt: () => ((documentId: string, heads: readonly string[]) => Promise<HeadsRestReading>) | undefined): () => void {
  return port.listen((raw) => {
    const m = raw as Partial<RestMsg_HeadsAsk> | null;
    if (!m || m.type !== "rest:heads" || typeof m.requestId !== "string") return;
    const requestId = m.requestId;
    const reply = (reading: HeadsRestReading): void => { try { port.post({ type: "rest:heads-answer", requestId, reading } satisfies RestMsg_HeadsAnswer); } catch { /* the island went away */ } };
    const door = restsAt();
    if (door === undefined || typeof m.documentId !== "string" || m.documentId === "" || !Array.isArray(m.heads) || !m.heads.every((h) => typeof h === "string")) { reply("unread"); return; }
    void door(m.documentId, m.heads).then((reading) => reply(READINGS.includes(reading) ? reading : "unread"), () => reply("unread"));
  });
}

/**
 * The island's side of the heads ask: post `rest:heads` to its vessel and read `rest:heads-answer` on the same request id.
 * No clock reads silence: the vessel answers every ask (`answerHeadsAsks`), and an island outlives no vessel. A post the port
 * refuses, and an answer in any other shape, read `unread`.
 */
export function vesselHeadsAsker(port: Pick<Port, "post" | "listen">, opts: { readonly idPrefix: string }): (documentId: string, heads: readonly string[]) => Promise<HeadsRestReading> {
  const pending = new Map<string, (reading: HeadsRestReading) => void>();
  port.listen((raw) => {
    const m = raw as { type?: unknown; requestId?: unknown; reading?: unknown } | null;
    if (!m || m.type !== "rest:heads-answer" || typeof m.requestId !== "string") return;
    const settle = pending.get(m.requestId);
    if (!settle) return;
    pending.delete(m.requestId);
    settle(READINGS.includes(m.reading as HeadsRestReading) ? m.reading as HeadsRestReading : "unread");
  });
  let seq = 0;
  return (documentId, heads) => new Promise<HeadsRestReading>((resolve) => {
    const requestId = `${opts.idPrefix}-heads-${++seq}`;
    pending.set(requestId, resolve);
    try { port.post({ type: "rest:heads", requestId, documentId, heads: [...heads] } satisfies RestMsg_HeadsAsk); }
    catch { pending.delete(requestId); resolve("unread"); }
  });
}
