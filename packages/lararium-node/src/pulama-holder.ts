/**
 * pulama-holder — THE VESSEL'S SIDE of a custody a pūlama holds: a `CustodyHolder` that keeps no key.
 *
 * A vessel that finds a pūlama seats this holder where the in-process one would sit (`custody-seat`), so every sealed-record
 * caller reads and writes as before. Each operation crosses the channel (`pulama-wire`); the pūlama opens and seals under
 * the keys it holds and answers plaintext records and derived children. This side holds a session, a copy of the holder's
 * standing, and the children the session derives. It holds no vessel key, no custody root, no face key and no ward key.
 *
 * ── THE SESSION STANDS IN FOR THE KEY ───────────────────────────────────────────────────────────
 * `isUnlocked` reads true while a session stands. `unlock` dials the pūlama and offers what this kūkulu wears (its lei and
 * its vouch); it sends no credential, and the credentials handed to it reach no frame. A hello the pūlama refuses raises
 * `PulamaRefused` by its reading. The session drops with the channel: every record then refuses `CustodyLocked`, and the
 * listeners `onClosed` seats hear it, so the vessel stands back at the floor.
 *
 * ── ONLY THE OPERATOR'S HAND LIGHTS THE PŪLAMA ──────────────────────────────────────────────────
 * No door here opens a key. A face's unlock answers what already stands open at the pūlama; a proof, an adoption, a
 * founding and a ward act refuse `needs-the-human`: each asks a human route, and that route belongs at the
 * pūlama's own hand door. `lock` leaves the session and never dims the pūlama.
 *
 * ── A DECISION RUNS HERE, THE WRITE LANDS THERE ─────────────────────────────────────────────────
 * `updateRecord` reads the record's standing, decides on this side, and asks the pūlama to write only where the record still
 * stands as decided over; a record that moved meanwhile decides again. So no writer lands between the reading a decision
 * saw and its write, as one holder's claim gives the in-process holder. `withRecords` and `exclusive` hold the pūlama's
 * claim across the act and release it when the act settles or the channel drops.
 *
 * ── THE SESSION NAMES ITS LIT SET────────────────────────────────────────────────────────────────
 * The session frame carries the faces the pūlama lights this vessel (`scope.faces`); the standing names the lit faces that
 * stand lit as open and the faces still dark as waiting. A session frame whose lit set reads empty, malformed or
 * doubled refuses by the set's own reading (`lit-faces-empty`, `lit-faces-malformed`, `lit-faces-duplicate`) and no
 * session stands: no set never reads as a lit set of every face.
 *
 * ── THE PŪLAMA REMEMBERS THE WORN FACE ──────────────────────────────────────────────────────────
 * `tellWorn` sends the pūlama the one ordinal the wear door just wore (`face.worn`), and `worn` reads back the ordinal the
 * session's standing carried at the hello. Nothing else rides that op: no route, no key, no record.
 *
 * ── A RECARD SPENDS THE PŪLAMA'S GRANT ──────────────────────────────────────────────────────────
 * `takeRecard` asks the pūlama for the one recard grant its hand door rested for a lit face (`face.recard`), by ordinal and
 * nothing beside it; true spends it. The route proved at the hand door, never here.
 *
 * `derive` answers synchronously from the children the session carried, under the domains the pūlama serves a session.
 * The holder names no host: `dial` hands it a channel.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { keeperActs } from "@lararium/mesh/keeper-acts";
import type { FaceActs } from "@lararium/mesh/named-act";
import { litFacesOf, type LitFaces } from "@lararium/mesh/lit-faces";
import {
  CustodyLocked, CustodyRecordUnavailable, UNLOCK_ATTEMPTS_PER_BOOT,
  type CustodyHolder, type FaceRef, type FaceUnlock, type HolderUnlock, type RecordReading, type RecordUpdate,
} from "./custody-holder.js";
import { KEEPER_PROTOCOL, PulamaRefused, copyReading, readingOf, unpackRefusal, type PulamaChannel, type PulamaFrame } from "./pulama-wire.js";
import type { CustodyHome, CustodyHomes } from "./vault-carriers.js";

/** The holder's standing as a session carries it. */
export interface PulamaStanding {
  readonly slot: string | null; readonly attemptsLeft: number;
  /** The faces that stand lit, by custody id. */
  readonly faces: readonly string[];
  /** Each lit face's opening as the pūlama's own holder numbers it: a lock and re-light there carries a new number. */
  readonly openings: Readonly<Record<string, string>>;
  /** The lit faces still dark at the pūlama, by ordinal. */
  readonly waiting: readonly number[];
  /** The lit faces the pūlama names closing (two-phase close), by custody id: their key stays until this vessel answers. */
  readonly closing: readonly string[];
  /** The face a wear door last wore, as the pūlama remembers it; absent where it heard no wear since it was lit. */
  readonly worn?: number;
}

/** What a session serves: the faces the pūlama lights this vessel. */
export interface PulamaSessionScope { readonly faces: LitFaces }

export interface PulamaHolder extends CustodyHolder {
  /** A lit face's named acts, signed at the pūlama (`face.enacts`). */
  faceActs(group: string): FaceActs;
  /** Hear the session drop (the channel closed, the pūlama locked, this side left). Returns the unsubscribe. */
  onClosed(listener: () => void): () => void;
  /** The ordinals the standing session's lit set names, lit or waiting; empty with no session. */
  litSet(): readonly number[];
  /** The lit faces still dark at the pūlama, by ordinal; empty with no session. */
  waiting(): readonly number[];
  /** Tell the pūlama this vessel composed over its session: it rests the host half of the tessera the session began under. */
  landRite(): Promise<{ readonly par: boolean }>;
  /** What the pūlama answered this side's last hello, where it refused one and no session stood since; null otherwise. */
  waits(): string | null;
  /** The reading a held hello carries (`pending`: the pūlama rests unlit and holds the dial open); null while no dial waits held. */
  pending(): string | null;
  /** Hear a dial the pūlama holds: the listener runs once per held hello, with its reading. Returns the unsubscribe. */
  onPending(listener: (reading: string) => void): () => void;
  /** The face the pūlama remembers a wear door last wore, by ordinal, as the session's standing carries it; undefined
   *  with no session or no wear heard. The ordinal may name a face outside this session's lit set: the reader checks. */
  worn(): number | undefined;
  /** Tell the pūlama the face this vessel now wears: one ordinal, nothing beside it. Only the wear door calls it. */
  tellWorn(ordinal: number): Promise<void>;
  /** Spend the recard grant the pūlama's hand door rested for the lit face at `ordinal`: true once, false where none stands.
   *  The custody door's recard alone calls it, with the ordinal alone. */
  takeRecard(ordinal: number): Promise<boolean>;
  /** The acts the pūlama has not answered yet, by name (`keeper-unanswered: …`); null where none waits. */
  awaited(): string | null;
  /** Hand the pūlama the body this vessel cut for the face at `ordinal` (base64, the root's seed a placeholder): it answers the
   *  whole bundle (base64) once and spends the grant, or null where none stands. The custody door's backup alone calls it. */
  backupSeal(ordinal: number, body: string): Promise<string | null>;
  /**
   * THE CLEAN GOODBYE: the vessel drained every save and leaves. It tells the pūlama so through its session, naming the life
   * its hello named, and the session ends. Answers whether the pūlama heard it: with no session, no life to name, or a refusal,
   * no goodbye stands, and the leaving reads as any dropped session does. Only a vessel's clean exit calls it.
   */
  goodbye(): Promise<boolean>;
}

interface Session {
  readonly channel: PulamaChannel;
  standing: PulamaStanding;
  derived: Readonly<Record<string, Uint8Array>>;
  readonly scope: PulamaSessionScope;
  readonly pending: Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>;
}

const needsHuman = (what: string): Promise<never> =>
  Promise.reject(new PulamaRefused("needs-the-human", `${what} asks a human route, and a pūlama session carries none: ask it at the pūlama's own hand door`));

const standingOf = (raw: unknown): PulamaStanding => {
  const s = (raw ?? {}) as { slot?: unknown; attemptsLeft?: unknown; faces?: unknown; openings?: unknown; waiting?: unknown; closing?: unknown; worn?: unknown };
  return {
    slot: typeof s.slot === "string" ? s.slot : null,
    attemptsLeft: typeof s.attemptsLeft === "number" ? s.attemptsLeft : 0,
    faces: Array.isArray(s.faces) ? s.faces.filter((f): f is string => typeof f === "string") : [],
    openings: typeof s.openings === "object" && s.openings !== null
      ? Object.fromEntries(Object.entries(s.openings).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].length > 0)) : {},
    waiting: Array.isArray(s.waiting) ? s.waiting.filter((o): o is number => Number.isSafeInteger(o) && o >= 0) : [],
    closing: Array.isArray(s.closing) ? s.closing.filter((f): f is string => typeof f === "string") : [],
    ...(Number.isSafeInteger(s.worn) && (s.worn as number) >= 0 ? { worn: s.worn as number } : {}),
  };
};
const derivedOf = (raw: unknown): Record<string, Uint8Array> => {
  const out: Record<string, Uint8Array> = {};
  if (typeof raw === "object" && raw !== null) for (const [k, v] of Object.entries(raw)) if (v instanceof Uint8Array) out[k] = v;
  return out;
};

export function makePulamaHolder(a: {
  readonly homes: CustodyHomes;
  /** Open one channel to the pūlama. A pūlama that does not answer rejects. */
  readonly dial: () => Promise<PulamaChannel>;
  /** What this kūkulu wears into the hello: its lei and its vouch, as the pūlama's gate reads them. */
  readonly offer: () => unknown | Promise<unknown>;
  /**
   * The vessel life this holder dials for, beside the offer: `{ id }`, the life id the vessel's store claim minted
   * (`StoreClaim.life`). The pūlama checks it against the life its own hearth names and ties every session of one life
   * together by it; absent, the hello names no life and its session stands with none.
   */
  readonly life?: () => unknown;
}): PulamaHolder {
  let session: Session | null = null;
  let nextId = 1;
  let dialing: Promise<HolderUnlock> | null = null;
  /** Counts this side's leavings: a dial that began before a `lock` seats no session after it. */
  let left = 0;
  /** The reading of the last hello the pūlama refused; a session clears it. */
  let refused: string | null = null;
  const openedListeners = new Set<() => void>();
  const closedListeners = new Set<() => void>();
  const closingListeners = new Set<(custodyId: string, opening: string | null) => void>();
  const fire = (set: Set<() => void>): void => { for (const l of [...set]) { try { l(); } catch { /* a listener's fault never reaches the holder */ } } };

  const drop = (s: Session): void => {
    if (session !== s) return;
    session = null;
    for (const p of s.pending.values()) p.reject(new CustodyLocked("the pūlama session dropped, so this vessel's sealed records stay shut"));
    s.pending.clear();
    for (const child of Object.values(s.derived)) child.fill(0);
    fire(closedListeners);
  };

  const call = (op: string, args: Readonly<Record<string, unknown>> = {}): Promise<unknown> => {
    const s = session;
    if (s === null) return Promise.reject(new CustodyLocked());
    const id = nextId++;
    return new Promise((resolve, reject) => {
      s.pending.set(id, { resolve, reject });
      s.channel.send({ t: "req", id, op, a: args });
    });
  };

  const signing = keeperActs(call);

  const onFrame = (s: Session, f: PulamaFrame): void => {
    if (f.t === "res" && typeof f["id"] === "number") {
      const p = s.pending.get(f["id"]);
      if (!p) return;
      s.pending.delete(f["id"]);
      if (f["ok"] === true) p.resolve(f["v"]); else p.reject(unpackRefusal(f["err"]));
    } else if (f.t === "ev") {
      for (const child of Object.values(s.derived)) child.fill(0);
      s.standing = standingOf(f["standing"]);
      s.derived = derivedOf(f["derived"]);
      fire(openedListeners);
    } else if (f.t === "closing" && typeof f["custodyId"] === "string" && (f["opening"] === null || typeof f["opening"] === "string")) {
      // THE FIRST PHASE: the pūlama asks this vessel to stop serving a lit face; it keeps the key until `faceClosed` answers.
      const custodyId = f["custodyId"], opening = f["opening"] as string | null;
      for (const l of [...closingListeners]) { try { l(custodyId, opening); } catch { /* a listener's fault never reaches the holder */ } }
    }
  };

  /** The reading of the hello the pūlama holds open (`pending`), while the dial waits on it; null otherwise. */
  let heldReading: string | null = null;
  /** The channel of the dial in flight: a leaving closes it where the pūlama holds that hello open, so nothing stays held. */
  let dialChannel: PulamaChannel | null = null;
  const pendingListeners = new Set<(reading: string) => void>();
  const doDial = async (): Promise<HolderUnlock> => {
    const began = left;
    const channel = await a.dial();
    dialChannel = channel;
    const offer = await a.offer();
    const life = a.life?.();
    const answered = await new Promise<PulamaFrame | null>((resolve) => {
      channel.onClose(() => resolve(null));
      channel.onFrame((f) => {
        const s = session;
        if (s !== null && s.channel === channel) { onFrame(s, f); return; }
        // A HELD HELLO: the pūlama answered at once that it rests unlit, and holds this dial open until the hand lights it.
        if (f.t === "pending") {
          heldReading = typeof f["reading"] === "string" ? f["reading"] : "pulama-locked";
          for (const l of [...pendingListeners]) { try { l(heldReading); } catch { /* a listener's fault never reaches the holder */ } }
          return;
        }
        resolve(f);
      });
      channel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer, ...(life !== undefined ? { life } : {}) });
    }).finally(() => { heldReading = null; dialChannel = null; });
    if (answered === null) throw new PulamaRefused("pulama-unreachable", "the pūlama closed the channel before it answered the hello");
    if (answered.t !== "session") {
      channel.close();
      throw new PulamaRefused(typeof answered["reading"] === "string" ? answered["reading"] : "pulama-refused", typeof answered["why"] === "string" ? answered["why"] : "");
    }
    if (left !== began) {
      channel.close();
      throw new CustodyLocked("this vessel left the pūlama while its dial ran, so no session stands");
    }
    const set = litFacesOf(((answered["scope"] ?? {}) as { faces?: unknown }).faces);
    if (!set.ok) {
      channel.close();
      throw new PulamaRefused(set.refusal, `the pūlama's session frame names no lit set this vessel reads (${set.message})`);
    }
    const stood: Session = {
      channel, standing: standingOf(answered["standing"]), derived: derivedOf(answered["derived"]),
      scope: { faces: set.faces }, pending: new Map(),
    };
    session = stood;
    refused = null;
    channel.onClose(() => drop(stood));
    fire(openedListeners);
    return { reading: "opens", slot: stood.standing.slot ?? "pulama", opener: [] };
  };

  const reading = async (op: string, args: Readonly<Record<string, unknown>>): Promise<RecordReading> => {
    const r = readingOf(await call(op, args));
    if (r === null) throw new PulamaRefused("pulama-frame-malformed", "the pūlama answered no record reading");
    return r;
  };

  /** Read, decide here, write there only where the record still stands as decided over. */
  const update = async <T>(home: CustodyHome, file: string, cold: boolean, decide: (standing: RecordReading) => RecordUpdate<T>): Promise<T> => {
    for (;;) {
      const standing = await reading("record.standing", { home, file, cold });
      // The swap compares against what the pūlama read, held apart: a decision that writes into the bytes it was handed never moves it.
      const expect = copyReading(standing);
      const spent = (): void => {
        if (!cold) return;
        if (standing.reading === "opens") standing.plaintext.fill(0);
        if (expect.reading === "opens") expect.plaintext.fill(0);
      };
      let next: RecordUpdate<T>;
      let write: Uint8Array | null;
      try {
        next = decide(standing);
        write = next.plaintext === null ? null : Uint8Array.from(next.plaintext);
      } catch (err) { spent(); throw err; }
      if (write === null) { spent(); return next.value; }
      try {
        if (await call("record.swap", { home, file, cold, expect, plaintext: write }) === true) return next.value;
      } finally { if (cold) write.fill(0); spent(); }
    }
  };

  const remove = async (home: CustodyHome, file: string, cold: boolean, when?: (plaintext: Uint8Array) => boolean): Promise<boolean> => {
    if (!when) return await call("record.remove", { home, file, cold }) === true;
    for (;;) {
      const standing = await reading("record.standing", { home, file, cold });
      if (standing.reading === "absent") return false;
      if (standing.reading === "locked") throw new CustodyLocked();
      if (standing.reading === "unavailable") throw new CustodyRecordUnavailable(home, file, standing.why);
      const expect = Uint8Array.from(standing.plaintext);
      try {
        if (!when(standing.plaintext)) return false;
        const out = await call("record.remove", { home, file, cold, expect }) as { removed?: unknown; stood?: unknown };
        if (out.removed === true) return true;
        if (out.stood === false) return false;
      } finally { if (cold) { standing.plaintext.fill(0); expect.fill(0); } }
    }
  };

  /** Hold the pūlama's custody claim across `act`; the claim releases when the act settles or the channel drops. */
  const claimed = async <T>(kind: "records" | "exclusive", act: (claim: number) => Promise<T>): Promise<T> => {
    const claim = (await call("claim.begin", { kind }) as { claim: number }).claim;
    try { return await act(claim); }
    finally { await call("claim.end", { claim }).catch(() => undefined); }
  };

  const faceOf = async (face: FaceRef) => await call("face.standing", { face }) as Awaited<ReturnType<CustodyHolder["faceStanding"]>>;
  const faceUnlock = (f: { readonly ordinal: number; readonly custodyId: string; readonly unlocked: boolean }): FaceUnlock =>
    f.unlocked ? { reading: "already-unlocked", custodyId: f.custodyId, ordinal: f.ordinal } : { reading: "attempts-spent", custodyId: f.custodyId, attemptsLeft: 0 };

  return {
    homes: a.homes,
    unlock() {
      if (session !== null) return Promise.resolve({ reading: "already-unlocked" });
      return dialing ??= doDial().catch((err: unknown) => {
        const reading = (err as { reading?: unknown }).reading;
        refused = typeof reading === "string" ? reading : "pulama-unreachable";
        throw err;
      }).finally(() => { dialing = null; });
    },
    proves: () => needsHuman("a proof of the vessel's route"),
    adopt: () => needsHuman("an adoption"),
    async lock() { left += 1; if (heldReading !== null) dialChannel?.close(); const s = session; if (s !== null) { s.channel.close(); drop(s); } },
    isUnlocked: () => session !== null,
    onOpened(listener) { openedListeners.add(listener); return () => { openedListeners.delete(listener); }; },
    onClosed(listener) { closedListeners.add(listener); return () => { closedListeners.delete(listener); }; },
    litSet: () => session?.scope.faces.map((f) => f.ordinal) ?? [],
    waiting: () => session?.standing.waiting ?? [],
    waits: () => (session === null ? refused : null),
    pending: () => heldReading,
    onPending(listener) { pendingListeners.add(listener); return () => { pendingListeners.delete(listener); }; },
    worn: () => session?.standing.worn,
    async tellWorn(ordinal) { await call("face.worn", { ordinal }); },
    faceActs: (group) => signing.of(group),
    awaited: () => signing.awaited(),
    async takeRecard(ordinal) { return (await call("face.recard", { ordinal })) === true; },
    async backupSeal(ordinal, body) { const b = await call("face.backup-seal", { ordinal, body }); return typeof b === "string" ? b : null; },
    async goodbye() {
      const s = session, life = a.life?.();
      // A GOODBYE WHILE A DIAL RUNS COUNTS AS LEAVING: the dial in flight seats no session after it.
      if (s === null) { left += 1; return false; }
      // THE GOODBYE IS THE SESSION'S LAST WORD: this side leaves too, heard or not. With no life to name, none is said, and the
      // leaving reads as any dropped session does. A SILENT PŪLAMA ANSWERS WHEN ITS CHANNEL CLOSES OR THE OPERATOR INTERRUPTS: the goodbye waits on the answer or the channel's close, and no timer decides the pūlama gone.
      try {
        if (life === undefined) return false;
        return await call("vessel.goodbye", { life }).then(() => true as const);
      } catch { return false; } finally {
        left += 1;
        if (session === s) { s.channel.close(); drop(s); }
      }
    },
    async landRite() { return { par: (await call("rite.land") as { par?: unknown }).par === true }; },
    // NO SESSION, NO SPEND READ: the budget rides the keeper, and a keeper that served no session (dark, absent, refusing) told this
    // side no count. The whole budget answers, since no route presented here ever spends one; `0` would name five spends that never ran.
    attemptsLeft: () => session?.standing.attemptsLeft ?? UNLOCK_ATTEMPTS_PER_BOOT,
    openedSlot: () => session?.standing.slot ?? null,
    async readRecord(home, file) {
      if (session === null) return { reading: "locked" };
      return reading("record.read", { home, file });
    },
    async writeRecord(home, file, plaintext) { await call("record.write", { home, file, plaintext }); },
    updateRecord: (home, file, decide) => update(home, file, false, decide),
    async moveRecord(home, source, destination, expected) { await call("record.move", { home, source, destination, expected }); },
    withRecords(act) {
      return claimed("records", (claim) => act({
        async read(home, file) { return await call("records.read", { claim, home, file }) as Uint8Array | null; },
        async remove(home, file, when) {
          if (when) {
            const bytes = await call("records.read", { claim, home, file }) as Uint8Array | null;
            if (bytes === null || !when(bytes)) return false;
          }
          return await call("records.remove", { claim, home, file }) === true;
        },
      }));
    },
    removeRecord: (home, file, when) => remove(home, file, false, when),
    removeColdRecord: (home, file, when) => remove(home, file, true, when),
    async openColdRecord(home, file, act) {
      const plaintext = await call("record.cold-open", { home, file }) as Uint8Array;
      try { return await act(plaintext); } finally { plaintext.fill(0); }
    },
    updateColdRecord: (home, file, decide) => update(home, file, true, decide),
    exclusive: (act) => claimed("exclusive", () => act()),
    derive(domain) {
      if (session === null) throw new CustodyLocked();
      const child = session.derived[domain];
      if (!child) throw new PulamaRefused("derive-outside-session", `a pūlama session derives no child under ${JSON.stringify(domain)}`);
      return Uint8Array.from(child);
    },
    foundFace: () => needsHuman("a face's founding"),
    bindFace: () => needsHuman("a face's binding"),
    async unlockFace(face) {
      const found = await faceOf(face);
      return found === null ? { reading: "face-absent" } : faceUnlock(found);
    },
    async unlockFaces() {
      return (await call("faces") as Array<{ ordinal: number; custodyId: string; unlocked: boolean }>).map(faceUnlock);
    },
    bindFaceAsk: () => needsHuman("a face's founding ask"),
    retireFaceAsk: () => needsHuman("a face's founding ask"),
    faceStanding: (face) => faceOf(face),
    lockFace: () => needsHuman("a face's lock"),
    unlockedFaces: () => session?.standing.faces ?? [],
    // THE OPENING COMES FROM ITS SOURCE: the pūlama's own number, verbatim; a face it names no opening for reads none (fail closed).
    faceOpening: (custodyId) => (session?.standing.faces.includes(custodyId) ? session.standing.openings[custodyId] ?? null : null),
    onClosing(listener) { closingListeners.add(listener); return () => { closingListeners.delete(listener); }; },
    closingFaces: () => session?.standing.closing ?? [],
    // THE SECOND PHASE: this vessel's face actor reached closed; the pūlama locks once every session it told answered.
    async faceClosed(custodyId, opening) { await call("face.closed", { custodyId, opening }); },
    withWardKey: () => needsHuman("a ward act"),
    async wardPublicKey(face) { return await call("face.ward-key", { face }) as string | null; },
    watchWardKeys() { /* this side opens no ward key */ },
    async isFaceUnlocked(face) {
      if (session === null) return false;
      return (await faceOf(face))?.unlocked === true;
    },
  };
}
