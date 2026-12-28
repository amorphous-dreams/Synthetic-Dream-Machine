/**
 * keeper-serve — THE KEEPER'S SESSION SERVER, on every vessel kind: the one core a node's pūlama and a browser's keeper worker
 * both run, so a vessel asks the same frames of either and hears the same answers.
 *
 * The keeper owns one custody holder, seen here through a port (`KeeperHolder`): the record doors, the face doors, the
 * derivations, and the four readings only the vessel kind can answer (which carrier record a `(home, file)` names, the custody id
 * at each face ordinal, the vessel life the hearth names now, and whether a value spells a life). The node seats its
 * `custody-holder` there (`pulama-server`); the browser seats its keystore holder. The operator lights the keeper by their
 * own hand; each rebuilt vessel (a kūkulu, a restarted vessel worker) then dials it and asks record operations and
 * derivations (`keeper-wire`). The keys stay in the holder's closure: no frame this server writes carries the vessel key,
 * the serving key, the custody root, a face's custody key or a ward key.
 *
 * ── A HELLO PASSES THE GATE BEFORE ANYTHING SERVES ──────────────────────────────────────────────
 * A channel's first frame carries its offer, and beside it the vessel life it dials for (`life: {id}`, `vessel-life`), which the
 * pūlama checks against the life its own hearth names; a hello naming no life, or another, seats a session with none. An unlit pūlama answers the hello at once with a `pending`
 * frame (`reading: pulama-locked`), asks the gate nothing and holds the hello open: once the hand lights it, the held hello passes
 * the gate as any other, and a channel that closes meanwhile leaves nothing held. Lit, the
 * gate (`KeeperGate`, the kūkulu gate in the product) reads the offer and answers the session's scope or a refusal by
 * reading. The gate claims the lei's return before it answers, so nothing serves ahead of the claim.
 *
 * ── THE SESSION SERVES A WORKING VESSEL AND NOTHING A HUMAN ROUTE GUARDS ────────────────────────
 *   hot records       read, write, update, move, remove, and the two claims (`withRecords`, `exclusive`); a records claim writes
 *                  too (`records.write`) where the holder's own claim writes
 *   face records      of the faces the pūlama lights this vessel (`LitFaces`, the lit set); a face outside the set refuses
 *                  `outside-the-lei`, naming the set. The standing a session carries names open only the lit faces that
 *                  stand lit and names the faces still dark as waiting, so a vessel walking its open faces asks no
 *                  record outside the lit set. A lit set always names its faces: a scope with no set refuses the hello by name.
 *   cold records      refuse `needs-the-human`, but for a READ of a record the scope's `coldReads` names (the records a boot to
 *                  composition reads unattended); a cold write, a cold removal and every other cold record refuse
 *   warded records    refuse `needs-the-human`: a ward opens only fresh from a human route
 *   derivations    the children under the domains `derives` names, carried in the session frame; no other domain derives
 *   `rite.land`    the vessel says it composed over its session; the pūlama rests the host half of the tessera the gate
 *                  began, once (the scope's `land`), and answers whether the pair reads par
 *   `face.worn`    the vessel's wear door names the face it now wears, by ordinal and nothing beside it: the pūlama keeps
 *                  that one ordinal in its own memory (never on disk) and hands it back in the standing of every session
 *                  it serves after, so a vessel that restarts wears the face again. An ordinal outside the session's lit set
 *                  refuses `outside-the-lei`. The lock forgets it, as a restart does: a fresh light remembers no wear,
 *                  unless a worn home stands beside it (`wornHome`: the browser keeper's device-local record), which
 *                  the wear writes and the standing reads where memory holds none.
 *   `face.recard`  THE VESSEL SPENDS A RECARD GRANT: it names a lit face by ordinal and nothing beside it, and the pūlama
 *                  answers true once, where the hand door's `recard` proved that face's own route (`grantRecard`) and the face
 *                  still stands lit here; the grant spends with the answer. A face outside the lit set refuses `outside-the-lei`;
 *                  a face with no grant answers false. The vessel's custody door then arms that face's next light as a recard.
 *                  No route rides it: the route proved at the hand door, on the person's terminal, where the face key rests.
 *   `face.backup-seal` THE VESSEL HANDS THE BODY IT CUT: by ordinal, the body (base64) with a placeholder where the root's seed
 *                  stands. The pūlama checks the body names the face's own root, writes the seed in, seals the body under the
 *                  grant's bundle key, and answers the whole bundle (base64) once; the grant spends with the answer. The
 *                  root, the bundle key and the route never cross: the hand door's `backup` proved the face's own route.
 *   `face.closed`  THE VESSEL'S HALF OF A TWO-PHASE CLOSE: it names the face (by custody id) and the opening the pūlama's
 *                  `closing` named, once its face actor stopped serving that face. The pūlama locks the key when every
 *                  session it told has answered. The answer names nothing: a face outside the lit set, an unknown id, a face
 *                  not closing and a stale opening all answer `null` alike.
 *   `face.enacts`  THE KEEPER SIGNS AS A LIT FACE, BY NAMED ACT (`keeper-acts`): the frame names the face by its PersonaGroup, the act
 *                  and its record as JSON text, and nothing beside them. The keeper reads the record at that act's own shape,
 *                  opens the face's seed for the one act, zeroes it, and answers as JSON text. The face's own atom record stands
 *                  under the same guard as any face record, so a face outside the lit set, closing or dark refuses by name.
 *   everything else (an unlock, a proof for a backup, an adoption, a founding, a ward act, a lock) holds no
 *                  operation here and refuses `needs-the-human`
 *
 * ── A FACE CLOSES IN TWO PHASES ─────────────────────────────────────────────────────────────────
 * No global now: a vessel cannot learn of a lock by sampling, since every sample arrives old. So the pūlama never locks a lit
 * face first. `closeFace` sends `{t:"closing", custodyId, opening}` to every session that holds it lit, keeps the key (its records still
 * serve the vessel's drain) and names the face closing in every standing; each vessel answers `face.closed` once its face actor
 * stopped admitting, refused its undelivered visits, drained its saves and told its island. Only then does the key lock. A
 * face no session holds lit, and no ended life it lit still holds, locks at once. A vessel that never answers leaves the face closing with no clock: `closing()` names it
 * ("the vessel has not answered its close") with its clearing line: a close asked again tells each unanswered session again (a
 * vessel whose drain faulted drains again) and every live session that holds the face lit, a late one included; a session that ends
 * unanswered drops, naming its vessel life, and the close waits on that drop until the hearth names another life (the dropped one
 * ended) or a session of the same life answers; a drop that named no life waits on the operator's hand, which confirms a forced
 * lock (`closeFace(face, {force})`). A first close with no live lit session holds the same way on a life this pūlama lit the face for, one that
 * ended before it, while the hearth still names that life. The
 * forced lock's window runs from the `closing` to the moment that vessel hears it: the causal-islands residue, named in
 * sealed-store#/the-lit-set. A whole-holder `lock` drops every session at once, and acts as the operator's hand.
 *
 * ── THE SESSION DROPS WITH ITS CHANNEL ──────────────────────────────────────────────────────────
 * A closed channel ends its session: every claim it held releases, and nothing it asked afterwards answers. `lock` drops
 * every session, then locks the holder, which waits out the work in flight and zero-fills every key. The process's exit
 * runs the same lock.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { faceWho } from "./face-who.js";
import { encodeFaceBundle, faceBundleBodyBytes, readFaceBundleBody, sealFaceBundleBody } from "./face-bundle.js";
import { hex } from "./crypto.js";
import { FaceAtomMissing } from "./face-atom-custody.js";
import { FACE_ENACTS } from "./keeper-acts.js";
import type { FaceActName, FaceActs } from "./named-act.js";
import type { SlotTree } from "./keyslot-door.js";
import {
  PulamaRefused, base64ToBytes, bytesToBase64, copyReading, keeperProtocolSkew, packRefusal, readingOf, sameBytes, sameReading,
  type KeeperChannel, type KeeperFrame, type RecordReading,
} from "./keeper-wire.js";
import { inLitSet, litFacesOf, litFacesWire, renderLitFaces, servedOf, type LitFaces } from "./lit-faces.js";

/** A face as a session names it: by its ordinal, its group, its custody id or its ask. */
export type KeeperFaceRef = { readonly ordinal: number } | { readonly group: string } | { readonly custodyId: string } | { readonly ask: string };

/** A face's standing as the holder reads it. */
export interface KeeperFaceStanding { readonly ordinal: number; readonly custodyId: string; readonly group: string | null; readonly ask: string | null; readonly unlocked: boolean }

/** What a holder's update door decides: the record's next plaintext (`null` writes nothing) and the caller's answer. */
export interface KeeperRecordUpdate<T> { readonly plaintext: Uint8Array | null; readonly value: T }

/** The records a records claim reads and removes, inside the holder's own claim. */
export interface KeeperRecordsAct {
  read(home: string, file: string): Promise<Uint8Array | null>;
  remove(home: string, file: string, when?: (bytes: Uint8Array) => boolean): Promise<boolean>;
  /** A write inside the claim, where the holder's own claim writes (the browser keystore's does; a node holder's claim reads
   *  and removes alone, and a session's `records.write` there refuses by name). */
  write?(home: string, file: string, plaintext: Uint8Array): Promise<void>;
}

/** Which carrier record a `(home, file)` names, as the vessel kind's own resolver reads its table. */
export type KeeperRecordClass =
  | { readonly kind: "node"; readonly cold: boolean; readonly record: string }
  | { readonly kind: "face"; readonly cold: boolean; readonly record: string; readonly selector: KeeperFaceRef }
  | { readonly kind: "warded" }
  | { readonly kind: "unknown" };

/**
 * THE HOLDER PORT the session server reads and writes through: the custody holder's own doors, plus the four readings the
 * vessel kind answers (`classify`, `faceIds`, `hearthLife`, `isLife`) and the homes its records rest in (`isHome`). A node seats its
 * custody holder over the hearth's homes; a browser seats its keystore holder over IndexedDB. No method hands out a key.
 */
export interface KeeperHolder {
  isUnlocked(): boolean;
  attemptsLeft(): number;
  openedSlot(): string | null;
  unlockedFaces(): readonly string[];
  faceOpening?(custodyId: string): string | null;
  onOpened?(listener: () => void): () => void;
  onClosed?(listener: () => void): () => void;
  derive(domain: string): Uint8Array;
  readRecord(home: string, file: string): Promise<RecordReading>;
  writeRecord(home: string, file: string, plaintext: Uint8Array): Promise<void>;
  updateRecord<T>(home: string, file: string, decide: (standing: RecordReading) => KeeperRecordUpdate<T>): Promise<T>;
  updateColdRecord<T>(home: string, file: string, decide: (standing: RecordReading) => KeeperRecordUpdate<T>): Promise<T>;
  removeRecord(home: string, file: string, when?: (plaintext: Uint8Array) => boolean): Promise<boolean>;
  removeColdRecord(home: string, file: string, when?: (plaintext: Uint8Array) => boolean): Promise<boolean>;
  openColdRecord<T>(home: string, file: string, act: (plaintext: Uint8Array) => Promise<T> | T): Promise<T>;
  moveRecord(home: string, source: string, destination: string, expected: Uint8Array): Promise<void>;
  withRecords<T>(act: (records: KeeperRecordsAct) => Promise<T>): Promise<T>;
  exclusive<T>(act: () => Promise<T>): Promise<T>;
  faceStanding(face: KeeperFaceRef): Promise<KeeperFaceStanding | null>;
  wardPublicKey(face: KeeperFaceRef): Promise<string | null>;
  lockFace(custodyId: string): Promise<void>;
  lock(): Promise<void>;
  /** Whether a home name names one this holder's records rest in. */
  isHome(home: string): boolean;
  /** Where the atom seed of the face `group` rests. */
  faceAtom(group: string): { readonly home: string; readonly file: string };
  /** Which carrier record a `(home, file)` names. */
  classify(home: string, file: string): KeeperRecordClass;
  /** The custody id the face index names at each ordinal, null where an ordinal names none (retired, unnamed). */
  faceIds(): ReadonlyArray<string | null>;
  /** The vessel life the hearth names as holding the store now, or null where it names none. */
  hearthLife(): string | null;
  /** Whether a value spells a vessel life id. */
  isLife(value: unknown): value is string;
}

/** What one session serves. */
export interface KeeperScope {
  /** The faces the pūlama lights this vessel: never empty, so no scope serves every face. A face named by custody id
   *  serves only while the face index names that id at its ordinal. */
  readonly faces: LitFaces;
  /** The faces the gate read and left out of the lit set, each with its reading (a face whose lei is missing waits by name). */
  readonly unlit?: ReadonlyArray<{ readonly ordinal: number; readonly reading: string }>;
  /** The carrier records (by record name) whose COLD plaintext the session may read; every other cold record refuses. */
  readonly coldReads: readonly string[];
  /** Rest the host half of the tessera this session began under, once the vessel composed; absent where the gate began no rite. */
  readonly land?: () => Promise<{ readonly par: boolean }>;
}

/** The gate a hello passes: it reads the offer, claims what the offer spends, and answers the scope or a refusal's reading. */
export interface KeeperGate {
  admit(offer: unknown): Promise<{ readonly ok: true; readonly scope: KeeperScope } | { readonly ok: false; readonly reading: string; readonly why?: string }>;
}

export interface KeeperServer {
  /** Take one channel: its hello, then its session. */
  accept(channel: KeeperChannel): void;
  /** Drop every session, then lock the holder: its keys zero-fill. */
  lock(): Promise<void>;
  /** Tell every session the holder's standing moved (a face opened or shut at the hand door). */
  refresh(): void;
  /**
   * THE FIRST PHASE OF A FACE'S CLOSE: tell every session that holds face `ordinal` lit it closes, and lock the key once each one
   * answered `face.closed`. `force` (the operator's hand) locks now, whoever has not answered.
   */
  closeFace(ordinal: number, options?: { readonly force?: boolean }): Promise<FaceCloseAnswer>;
  /** The faces closing now, each with how many sessions have not answered its close. */
  closing(): ReadonlyArray<{ readonly face: number; readonly unanswered: number; readonly note: string }>;
  sessions(): number;
  /** The face the vessel's wear door last named here (`face.worn`), else the face the worn home keeps; none past a lock with no home. */
  worn?(): number | undefined;
  /**
   * REST ONE RECARD GRANT for the face at `ordinal`, once the hand door proved that face's own route: a vessel holding it lit spends
   * it once (`face.recard`). Memory alone; the lock forgets every grant, and a second grant for one face stands as the one.
   * Answers the custody id the grant names, or null where no face stands at that ordinal.
   */
  grantRecard?(ordinal: number): string | null;
  /**
   * REST ONE BACKUP GRANT for the face at `ordinal`, once the hand door proved that face's own route and opened its root: the
   * bundle key, the slot tree bound over that same route, and the root's seed. A vessel holding the face lit spends it once
   * (`face.backup-seal`). Memory alone; the lock zero-fills and forgets every grant, and a second grant
   * for one face stands as the one. Answers the custody id the grant names, or null where no face stands at that ordinal.
   */
  grantBackup?(ordinal: number, grant: KeeperBackupGrant): string | null;
}

/** What a backup grant holds: the bundle key, the bundle's slot tree, the face root's seed and its public key (lower hex). */
export interface KeeperBackupGrant {
  readonly bundleKey: Uint8Array;
  readonly tree: SlotTree;
  readonly seed: Uint8Array;
  readonly verifyingKey: string;
}

/** What a face's close answers: locked now, closing (sessions still to answer), already shut, or no such face. */
export type FaceCloseAnswer =
  | { readonly reading: "locked"; readonly face: number; readonly forced?: true }
  | { readonly reading: "closing"; readonly face: number; readonly unanswered: number }
  | { readonly reading: "face-locked" | "face-absent"; readonly face: number };

interface Claim { records: KeeperRecordsAct | null; readonly end: () => void; done: Promise<unknown> }
/**
 * WHICH VESSEL LIFE a session serves (`vessel-life.ts`): the id the vessel's store claim minted, compared equal or not and
 * never ordered. Claims run one at a time on one state, so the id the hearth reads at rest names the one life that holds
 * the store now (or held it last); a dropped life the hearth names no more has ended, and its memory (any save it never
 * sealed) ended with it.
 */
type LifeName = string;
const lifeShown = (life: LifeName): string => `life ${life}`;

interface Session { readonly channel: KeeperChannel; readonly scope: KeeperScope; readonly claims: Map<number, Claim>; open: boolean; readonly life: LifeName | null }

/** One told or lit vessel life a close waits on: the life it named (null where its hello named none), and whether the close
 *  told it (`told`) or it ended before the close began. */
interface Drop { readonly life: LifeName | null; readonly told: boolean }

export function serveKeeper(a: {
  readonly holder: KeeperHolder;
  readonly gate: KeeperGate;
  /** The closed table of a lit face's acts over the seed this keeper holds (`face-acts`): `seed` opens a copy, and the act zeroes it. */
  readonly acts: (face: { readonly group: string; readonly seed: () => Promise<Uint8Array> }) => FaceActs;
  /** The registered domains a session's children derive under. */
  readonly derives: readonly string[];
  /** THE HOME OF THE FACE LAST WORN beside this keeper's memory (the browser keeper's device-local record; node keeps the same
   *  in the shim's config file, which the vessel reads itself): `read` names the face it keeps, `write` keeps the face a wear
   *  door names. Memory outranks it, since memory heard the later wear; the lock clears memory and leaves the home.
   *  A wear answers once `write` settles, so a reload after the answer keeps the face. */
  readonly wornHome?: { read(): number | undefined; write(ordinal: number): void | Promise<void> };
  readonly onLog?: (line: string) => void;
}): KeeperServer {
  const { holder } = a;
  const log = a.onLog ?? (() => {});
  const live = new Set<Session>();
  /** Hellos an unlit pūlama holds open: each one passes the gate once the hand lights the holder. */
  const held = new Set<() => void>();
  const releaseHeld = (): void => {
    if (!holder.isUnlocked()) return;
    for (const pass of [...held]) { held.delete(pass); pass(); }
  };
  let nextClaim = 1;
  /** The face a vessel's wear door last wore, by ordinal: memory alone, forgotten at the lock. */
  let worn: number | undefined;
  const wornNow = (): number | undefined => worn ?? a.wornHome?.read();
  /** THE RECARD GRANTS the hand door rested, by custody id: each spends once (`face.recard`); memory alone, forgotten at the lock. */
  const recardGrants = new Set<string>();
  /** THE BACKUP GRANTS the hand door rested, by custody id: each spends once (`face.backup-seal`); memory alone, zero-filled at the lock. */
  const backupGrants = new Map<string, KeeperBackupGrant>();
  const forgetBackup = (custodyId: string): void => {
    const g = backupGrants.get(custodyId);
    if (g === undefined) return;
    g.bundleKey.fill(0); g.seed.fill(0); backupGrants.delete(custodyId);
  };
  /**
   * THE FACES CLOSING, by custody id: the opening the close names, the sessions still to answer it, and the vessel lives it waits
   * on past them (`dropped`): each told session that ended unanswered, and each life this pūlama lit the face for that then ended before
   * a first close. Such a life may still hold a save it never sealed, so the others' answers never lock over it. A drop clears
   * when the hearth names another life holding the store (that life ended), or when a session of the same life answers the close
   * (it came back and drained); a drop whose hello named no life clears by the operator's hand (`force`) alone.
   */
  const closings = new Map<string, { readonly ordinal: number; readonly opening: string | null; awaiting: Set<Session>; dropped: Drop[]; locking: Promise<void> | null }>();
  /**
   * THE LIVES THIS PŪLAMA LIT EACH FACE FOR, by ordinal, since that face last locked: each named life a session's lit set covered, with
   * the custody id that lit set named where it named one. Keyed by the ordinal a lit set names, so a face lit before it stood (no
   * custody id at the hello) or one whose custody id the index names anew still finds its lives; a lit set that named ANOTHER custody
   * id at the ordinal never served this face's records and holds nothing of it.
   */
  const litLives = new Map<number, Array<{ readonly life: LifeName; readonly custodyId?: string }>>();
  /** The named lives the face at `ordinal` stood lit for, each whose lit set could serve custody id `custodyId`. */
  const livesLit = (ordinal: number, custodyId: string): LifeName[] =>
    [...new Set((litLives.get(ordinal) ?? []).filter((l) => l.custodyId === undefined || l.custodyId === custodyId).map((l) => l.life))];
  /** Record the named lives a session's lit set covers, each with the custody id the lit set names at that ordinal. */
  const recordLit = (s: Session): void => {
    if (s.life === null) return;
    for (const face of s.scope.faces) {
      const lives = litLives.get(face.ordinal) ?? [];
      if (!lives.some((l) => l.life === s.life && l.custodyId === face.custodyId)) lives.push({ life: s.life, ...(face.custodyId !== undefined ? { custodyId: face.custodyId } : {}) });
      litLives.set(face.ordinal, lives);
    }
  };
  /** The life the hearth names as holding the store now, or null where it names none (absent or torn). */
  const hearthLife = (): LifeName | null => { try { return holder.hearthLife(); } catch { return null; } };
  /** Whether a named life has ended: the hearth reads, and names another life. An unreadable hearth proves nothing. */
  const lifeEnded = (life: LifeName, now: LifeName | null): boolean => now !== null && now !== life;
  /** Clear each drop of a life the hearth does not name; a drop that named no life stays for the hand. */
  const settleDrops = (held: { dropped: Drop[] }): void => {
    const now = hearthLife();
    held.dropped = held.dropped.filter((d) => d.life === null || !lifeEnded(d.life, now));
  };

  /** Whether the session's lit set names this face: its ordinal in the set, and its custody id where the set names one. */
  /** Whether a face closes and `s` stands outside the sessions its close told: such a session reads the face shut. */
  const closedTo = (s: Session, custodyId: string): boolean => { const held = closings.get(custodyId); return held !== undefined && !held.awaiting.has(s); };
  const lights = (s: { readonly scope: KeeperScope }, face: { readonly ordinal: number; readonly custodyId: string }): boolean =>
    inLitSet(s.scope.faces, face.ordinal) && s.scope.faces.every((f) => f.ordinal !== face.ordinal || f.custodyId === undefined || f.custodyId === face.custodyId);
  /** The holder's standing as one session reads it: the faces that stand lit (by custody id) serve, the lit faces
   *  still dark wait (by ordinal), and a lit face outside the lit set never shows. */
  const standing = (s: Session) => {
    const open = new Set(holder.unlockedFaces());
    const index = holder.faceIds();
    const custodyIdAt = (ordinal: number): string | null => index[ordinal] ?? null;
    // A FACE CLOSING SERVES ONLY THE SESSIONS ITS CLOSE TOLD (they drain under it); any other session, one admitted after the
    // close among them, reads it shut, so it never lights the face and never stands outside the close's answer set.
    const lit = s.scope.faces.flatMap((f) => { const custodyId = custodyIdAt(f.ordinal); return custodyId !== null && open.has(custodyId) && !closedTo(s, custodyId) && lights(s, { ordinal: f.ordinal, custodyId }) ? [f.ordinal] : []; });
    const { served, waiting } = servedOf(s.scope.faces, lit);
    const faces = served.map((f) => custodyIdAt(f.ordinal)!);
    // EACH SERVED FACE'S OPENING, as this holder numbers it (`faceOpening`): a lock and re-light here carries a new number, so the
    // vessel reads the opening from its source and never infers it from the membership it happened to observe.
    const openings = Object.fromEntries(faces.flatMap((custodyId) => { const n = holder.faceOpening?.(custodyId); return typeof n === "string" ? [[custodyId, n]] : []; }));
    // A face closing still serves the told sessions' records (each vessel drains under it), and the standing names it closing.
    const closingNow = s.scope.faces.flatMap((f) => { const custodyId = custodyIdAt(f.ordinal); return custodyId !== null && closings.has(custodyId) ? [custodyId] : []; });
    return { slot: holder.openedSlot(), attemptsLeft: holder.attemptsLeft(), faces, openings, waiting: waiting.map((f) => f.ordinal),
      ...(closingNow.length ? { closing: closingNow } : {}), ...(wornNow() !== undefined ? { worn: wornNow() } : {}) };
  };
  /** The session's children, fresh; `send` encodes them before the copies zero-fill. A shut holder derives nothing: the standing
   *  told after a lock carries no child, so the lock's own listeners never refuse it. */
  const withDerived = (send: (derived: Record<string, Uint8Array>) => void): void => {
    const derived: Record<string, Uint8Array> = {};
    try {
      if (holder.isUnlocked()) for (const domain of a.derives) derived[domain] = holder.derive(domain);
      send(derived);
    } finally { for (const child of Object.values(derived)) child.fill(0); }
  };

  const end = (s: Session): void => {
    if (!s.open) return;
    s.open = false;
    live.delete(s);
    for (const claim of s.claims.values()) claim.end();
    s.claims.clear();
    // A SESSION THAT ENDS ANSWERS NO CLOSE: it leaves each close's unanswered set and drops there, naming its life, so the
    // others' answers never lock the key over a save its vessel may still hold.
    for (const held of closings.values()) if (held.awaiting.delete(s)) held.dropped.push({ life: s.life, told: true });
    try { s.channel.close(); } catch { /* already gone */ }
    log("session dropped");
  };

  /** THE SCOPE'S READING of one record, before the holder is asked: a refusal by name, or nothing. */
  const guard = async (s: Session, home: string, file: string, use: "hot" | "cold-read" | "cold-write"): Promise<void> => {
    const c = holder.classify(home, file);
    if (c.kind === "unknown") return;                      // the holder names what no record matches
    if (c.kind === "warded") throw new PulamaRefused("needs-the-human", "a warded record opens only fresh from the face's own route");
    if (c.cold) {
      if (use === "hot") return;                            // the holder refuses a cold record at a hot door by its own name
      if (use === "cold-write" || !s.scope.coldReads.includes(c.record)) {
        throw new PulamaRefused("needs-the-human", `a session ${use === "cold-write" ? "writes no cold record" : `reads no cold ${c.record} record`}`);
      }
    }
    if (c.kind === "face") {
      const found = await holder.faceStanding(c.selector);
      if (found !== null && closedTo(s, found.custodyId)) throw new PulamaRefused("face-closing", `face ${faceWho(found.ordinal)} closes now, and this session stands outside its close`);
      if (found !== null && !lights(s, found)) {
        throw new PulamaRefused("outside-the-lei", `the pūlama lights this vessel ${renderLitFaces(s.scope.faces)}; this ${c.record} record selects ${JSON.stringify(c.selector)}, face ${faceWho(found.ordinal)}`);
      }
    }
  };

  const recordOf = (args: Record<string, unknown>, key = "file"): { home: string; file: string } => {
    const home = args["home"], file = args[key];
    if (typeof home !== "string" || !holder.isHome(home) || typeof file !== "string" || file.length === 0) throw new PulamaRefused("pulama-frame-malformed", "an operation names a home and a file");
    return { home, file };
  };
  const bytesOf = (v: unknown): Uint8Array => {
    if (!(v instanceof Uint8Array)) throw new PulamaRefused("pulama-frame-malformed", "an operation's bytes ride as bytes");
    return v;
  };
  const faceOf = (v: unknown): KeeperFaceRef => {
    const f = v as Record<string, unknown> | null;
    if (typeof f === "object" && f !== null) {
      if (typeof f["ordinal"] === "number") return { ordinal: f["ordinal"] };
      if (typeof f["group"] === "string") return { group: f["group"] };
      if (typeof f["custodyId"] === "string") return { custodyId: f["custodyId"] };
      if (typeof f["ask"] === "string") return { ask: f["ask"] };
    }
    throw new PulamaRefused("pulama-frame-malformed", "a face rides by its ordinal, its group, its custody id or its ask");
  };
  const inScope = (s: Session, found: { readonly ordinal: number; readonly custodyId: string } | null): boolean => found === null || lights(s, found);

  /** A record's standing reading through the holder's update door, which reads under the holder's own claim and writes nothing. */
  const standingRecord = (home: string, file: string, cold: boolean): Promise<RecordReading> =>
    cold ? holder.updateColdRecord(home, file, (r) => ({ plaintext: null, value: copyReading(r) }))
      : holder.updateRecord(home, file, (r) => ({ plaintext: null, value: copyReading(r) }));

  const run = async (s: Session, op: string, args: Record<string, unknown>): Promise<unknown> => {
    switch (op) {
      case "record.read": { const { home, file } = recordOf(args); await guard(s, home, file, "hot"); return holder.readRecord(home, file); }
      case "record.write": { const { home, file } = recordOf(args); await guard(s, home, file, "cold-write"); return holder.writeRecord(home, file, bytesOf(args["plaintext"])); }
      case "record.standing": {
        const { home, file } = recordOf(args), cold = args["cold"] === true;
        await guard(s, home, file, cold ? "cold-read" : "hot");
        return standingRecord(home, file, cold);
      }
      case "record.swap": {
        const { home, file } = recordOf(args), cold = args["cold"] === true;
        await guard(s, home, file, cold ? "cold-write" : "hot");
        const expect = readingOf(args["expect"]), plaintext = bytesOf(args["plaintext"]);
        if (expect === null) throw new PulamaRefused("pulama-frame-malformed", "a swap names the reading it decided over");
        const decide = (r: RecordReading) => sameReading(r, expect) ? { plaintext, value: true } : { plaintext: null, value: false };
        return cold ? holder.updateColdRecord(home, file, decide) : holder.updateRecord(home, file, decide);
      }
      case "record.remove": {
        const { home, file } = recordOf(args), cold = args["cold"] === true;
        await guard(s, home, file, cold ? "cold-write" : "hot");
        if (args["expect"] === undefined) return cold ? holder.removeColdRecord(home, file) : holder.removeRecord(home, file);
        const expect = bytesOf(args["expect"]);
        let stood = false;
        const when = (bytes: Uint8Array): boolean => { stood = true; return sameBytes(bytes, expect); };
        const removed = cold ? await holder.removeColdRecord(home, file, when) : await holder.removeRecord(home, file, when);
        return { removed, stood };
      }
      case "record.cold-open": {
        const { home, file } = recordOf(args);
        await guard(s, home, file, "cold-read");
        return holder.openColdRecord(home, file, (plaintext) => Uint8Array.from(plaintext));
      }
      case "record.move": {
        const { home, file: source } = recordOf(args, "source"), { file: destination } = recordOf(args, "destination");
        await guard(s, home, source, "cold-write");
        await guard(s, home, destination, "cold-write");
        return holder.moveRecord(home, source, destination, bytesOf(args["expected"]));
      }
      case "claim.begin": {
        const kind = args["kind"], id = nextClaim++;
        if (kind !== "records" && kind !== "exclusive") throw new PulamaRefused("pulama-frame-malformed", "a claim names its kind");
        return new Promise((entered, refused) => {
          let release!: () => void;
          const until = new Promise<void>((resolve) => { release = resolve; });
          // The claim's record stands before the holder runs anything, so an act the holder ran at once finds it whole.
          const claim: Claim = { records: null, end: release, done: Promise.resolve() };
          const hold = async (records: Claim["records"]): Promise<void> => {
            if (!s.open) return;
            claim.records = records;
            s.claims.set(id, claim);
            entered({ claim: id });
            await until;
          };
          claim.done = (kind === "records" ? holder.withRecords((records) => hold(records)) : holder.exclusive(() => hold(null)))
            .catch((err: unknown) => { refused(err); });
        });
      }
      case "claim.end": {
        const claim = s.claims.get(args["claim"] as number);
        if (!claim) return false;
        s.claims.delete(args["claim"] as number);
        claim.end();
        await claim.done;
        return true;
      }
      case "records.read": case "records.remove": {
        const claim = s.claims.get(args["claim"] as number);
        if (!claim || claim.records === null) throw new PulamaRefused("pulama-claim-absent", "no records claim stands under that name");
        const { home, file } = recordOf(args);
        await guard(s, home, file, "hot");
        // The claim may have ended while the scope read: a record touched after it would move outside any claim.
        if (s.claims.get(args["claim"] as number) !== claim) throw new PulamaRefused("pulama-claim-absent", "that claim ended before the pūlama reached this record");
        return op === "records.read" ? claim.records.read(home, file) : claim.records.remove(home, file);
      }
      case "records.write": {
        const claim = s.claims.get(args["claim"] as number);
        if (!claim || claim.records === null) throw new PulamaRefused("pulama-claim-absent", "no records claim stands under that name");
        const { home, file } = recordOf(args);
        const plaintext = bytesOf(args["plaintext"]);
        await guard(s, home, file, "cold-write");
        if (s.claims.get(args["claim"] as number) !== claim) throw new PulamaRefused("pulama-claim-absent", "that claim ended before the pūlama reached this record");
        if (!claim.records.write) throw new PulamaRefused("claim-writes-none", "this keeper's records claim reads and removes; its writes ride record.swap");
        return claim.records.write(home, file, plaintext);
      }
      case "face.standing": {
        const found = await holder.faceStanding(faceOf(args["face"]));
        if (!inScope(s, found)) return null;
        // A session outside a closing face's close reads it locked: it never lights the face.
        return found !== null && closedTo(s, found.custodyId) ? { ...found, unlocked: false } : found;
      }
      case "face.closed": {
        if (typeof args["custodyId"] !== "string" || (args["opening"] !== null && typeof args["opening"] !== "string") || Object.keys(args).some((k) => k !== "custodyId" && k !== "opening")) {
          throw new PulamaRefused("pulama-frame-malformed", "a closed names one custody id and the opening its closing named, and nothing beside them");
        }
        const held = closings.get(args["custodyId"]);
        // NOTHING NAMED BACK: a face not closing, outside this session's lit set, or under another opening answers null alike.
        if (held === undefined || !held.awaiting.has(s) || held.opening !== args["opening"]) return null;
        held.awaiting.delete(s);
        // THE SAME LIFE ANSWERED: its face actor stopped and drained in the one process every session of that life rides, so
        // each drop of that life clears with this answer.
        if (s.life !== null) held.dropped = held.dropped.filter((d) => d.life !== s.life);
        settleDrops(held);
        if (held.awaiting.size === 0 && held.dropped.length === 0 && held.locking === null) await lockClosed(args["custodyId"]);
        return null;
      }
      case "face.ward-key": {
        const face = faceOf(args["face"]);
        const found = await holder.faceStanding(face);
        if (!inScope(s, found)) throw new PulamaRefused("outside-the-lei", `the pūlama lights this vessel ${renderLitFaces(s.scope.faces)}; this ward key belongs to face ${faceWho(found!.ordinal)}`);
        return holder.wardPublicKey(face);
      }
      case "faces": {
        const open = new Set(holder.unlockedFaces());
        const out: Array<{ ordinal: number; custodyId: string; unlocked: boolean }> = [];
        holder.faceIds().forEach((custodyId, ordinal) => {
          if (custodyId !== null && inScope(s, { ordinal, custodyId })) out.push({ ordinal, custodyId, unlocked: open.has(custodyId) && !closedTo(s, custodyId) });
        });
        return out;
      }
      case "face.recard": {
        const ordinal = args["ordinal"];
        if (Object.keys(args).some((k) => k !== "ordinal") || !Number.isSafeInteger(ordinal) || (ordinal as number) < 0) {
          throw new PulamaRefused("pulama-frame-malformed", "a recard names the face by its ordinal, a whole number from 0, and nothing beside it");
        }
        const found = await holder.faceStanding({ ordinal: ordinal as number });
        if (found === null) return false;
        if (!lights(s, found)) throw new PulamaRefused("outside-the-lei", `the pūlama lights this vessel ${renderLitFaces(s.scope.faces)}; ${faceWho(Number(ordinal))} stands outside it`);
        // THE GRANT SPENDS ONCE, and only while the face stands lit here and open to this session: a closing face reads shut.
        if (!recardGrants.has(found.custodyId) || !found.unlocked || closedTo(s, found.custodyId)) return false;
        recardGrants.delete(found.custodyId);
        log(`recard: ${faceWho(found.ordinal)}'s grant spent by a vessel; it arms that face's next light`);
        return true;
      }
      case "face.backup-seal": {
        const ordinal = args["ordinal"];
        if (Object.keys(args).some((k) => k !== "ordinal" && k !== "body") || !Number.isSafeInteger(ordinal) || (ordinal as number) < 0 || typeof args["body"] !== "string") {
          throw new PulamaRefused("pulama-frame-malformed", "a backup seal names the face by its ordinal and carries the cut body (base64), and nothing beside them");
        }
        const found = await holder.faceStanding({ ordinal: ordinal as number });
        if (found === null) return null;
        if (!lights(s, found)) throw new PulamaRefused("outside-the-lei", `the pūlama lights this vessel ${renderLitFaces(s.scope.faces)}; ${faceWho(Number(ordinal))} stands outside it`);
        const grant = backupGrants.get(found.custodyId);
        if (grant === undefined || !found.unlocked || closedTo(s, found.custodyId)) return null;
        // THE BODY NAMES THIS FACE'S OWN ROOT, with the placeholder where the seed stands: anything else seals nothing.
        const body = readFaceBundleBody(base64ToBytes(args["body"] as string));
        if (body === null || body.root.verifyingKey !== grant.verifyingKey || body.rosterLine.handleIndex !== found.ordinal || !/^0{64}$/.test(body.root.signingKey)) {
          throw new PulamaRefused("backup-body-foreign", `the body this vessel cut does not name face ${faceWho(found.ordinal)}'s own root; this act sealed nothing, and the grant stands`);
        }
        const whole = faceBundleBodyBytes({ ...body, root: { signingKey: hex(grant.seed), verifyingKey: body.root.verifyingKey } });
        try {
          const bundle = encodeFaceBundle(grant.tree, sealFaceBundleBody(whole, grant.bundleKey));
          log(`backup: ${faceWho(found.ordinal)}'s bundle sealed for a vessel; the grant spent`);
          return bytesToBase64(bundle);
        } finally { whole.fill(0); forgetBackup(found.custodyId); }
      }
      case FACE_ENACTS: {
        const { face, act, record } = args;
        if (Object.keys(args).some((k) => k !== "face" && k !== "act" && k !== "record") || typeof face !== "string" || face === "" || typeof act !== "string" || typeof record !== "string") {
          throw new PulamaRefused("pulama-frame-malformed", "a face's act names the face by its PersonaGroup, the act, and the record as JSON text, and nothing beside them");
        }
        let read: unknown;
        try { read = JSON.parse(record); } catch { throw new PulamaRefused("pulama-frame-malformed", "a face's act carries its record as JSON text"); }
        const { home, file } = holder.faceAtom(face);
        await guard(s, home, file, "hot");
        const seed = async (): Promise<Uint8Array> => {
          const held = await holder.readRecord(home, file);
          if (held.reading === "opens") return held.plaintext;
          if (held.reading === "absent") throw new FaceAtomMissing(face);
          throw new PulamaRefused(held.reading === "locked" ? "face-locked" : "face-atom-unread", held.reading === "locked" ? "that face rests locked here, so its key signs nothing" : held.why);
        };
        return JSON.stringify(await a.acts({ group: face, seed }).enacts({ act: act as FaceActName, record: read }) ?? null);
      }
      case "face.worn": {
        const ordinal = args["ordinal"];
        if (Object.keys(args).some((k) => k !== "ordinal") || !Number.isSafeInteger(ordinal) || (ordinal as number) < 0) {
          throw new PulamaRefused("pulama-frame-malformed", "a worn face rides by its ordinal, a whole number from 0, and nothing beside it");
        }
        if (!inLitSet(s.scope.faces, ordinal as number)) throw new PulamaRefused("outside-the-lei", `the pūlama lights this vessel ${renderLitFaces(s.scope.faces)}; ${faceWho(Number(ordinal))} stands outside it`);
        worn = ordinal as number;
        // The answer waits for the record to rest, so a keeper that reloads right after a wear still names the face.
        await a.wornHome?.write(worn);
        log(`worn: ${faceWho(worn)}`);
        return null;
      }
      case "vessel.goodbye": {
        // THE CLEAN GOODBYE (sealed-store#/the-lit-set): the vessel drained every save and leaves, saying so through its session
        // and naming its life. Only the life the hearth confirmed at this session's hello speaks: a session seated with no life,
        // or a goodbye naming another, changes nothing. The life answers every close it was told, clears every drop it left, and
        // leaves the lit set record, so a later first close need not wait for the next boot or a force. Its sessions end after the
        // answer (`serve`); a session of the same life that comes back lights again and counts again.
        const said = (args["life"] as { readonly id?: unknown } | null | undefined)?.id;
        if (Object.keys(args).some((k) => k !== "life") || !holder.isLife(said)) {
          throw new PulamaRefused("pulama-frame-malformed", "a goodbye names the life its hello named, as { life: { id } }, and nothing beside it");
        }
        if (s.life === null || said !== s.life) throw new PulamaRefused("goodbye-life-unread", "this session stands with no life the hearth confirmed, or its goodbye names another; nothing changes");
        const life = s.life;
        const leaving = [...live].filter((t) => t.life === life);
        for (const [ordinal, lives] of litLives) {
          const kept = lives.filter((l) => l.life !== life);
          if (kept.length > 0) litLives.set(ordinal, kept); else litLives.delete(ordinal);
        }
        const ready: string[] = [];
        for (const [custodyId, held] of closings) {
          for (const t of leaving) held.awaiting.delete(t);
          held.dropped = held.dropped.filter((d) => d.life !== life);
          settleDrops(held);
          if (held.awaiting.size === 0 && held.dropped.length === 0 && held.locking === null) ready.push(custodyId);
        }
        farewells.set(s, leaving);
        log(`${lifeShown(life)} said goodbye: every save drained; ${leaving.length} session(s) end`);
        // A lock that throws leaves its face closing (`lockClosed`), and the heard goodbye stands.
        for (const custodyId of ready) void lockClosed(custodyId).catch((e: unknown) => log(`face lock after a goodbye did not land: ${e instanceof Error ? e.message : String(e)}`));
        return null;
      }
      case "rite.land": {
        if (!s.scope.land) throw new PulamaRefused("rite-not-begun", "this session began under no rite, so no tessera waits on a host half");
        return s.scope.land();
      }
      default:
        throw new PulamaRefused("needs-the-human", `a pūlama session carries no ${JSON.stringify(op)}: that act asks the operator's own hand`);
    }
  };

  /** The sessions a heard goodbye ends, by the session that said it: each ends once the goodbye's answer left. */
  const farewells = new Map<Session, Session[]>();
  const serve = (s: Session, f: KeeperFrame): void => {
    if (f.t !== "req" || typeof f["id"] !== "number" || typeof f["op"] !== "string") { end(s); return; }
    const id = f["id"], op = f["op"], args = (typeof f["a"] === "object" && f["a"] !== null ? f["a"] : {}) as Record<string, unknown>;
    run(s, op, args).then(
      (v) => {
        const leaving = farewells.get(s);
        farewells.delete(s);
        try {
          if (!s.open) return;
          try { s.channel.send({ t: "res", id, ok: true, v: v === undefined ? null : v }); }
          finally { if (v instanceof Uint8Array) v.fill(0); else if (readingOf(v)?.reading === "opens") (v as { plaintext: Uint8Array }).plaintext.fill(0); }
        } finally { for (const t of leaving ?? []) end(t); }
      },
      (err: unknown) => {
        if (!s.open) return;
        // A refusal rides by its class name and its own fields; the holder's refusals name a record and a reading, never a key.
        s.channel.send({ t: "res", id, ok: false, err: packRefusal(err) });
      },
    );
  };

  /**
   * The second phase: every told session answered (or the operator's hand forced it), so the key locks. THE CLOSE STANDS UNTIL
   * THE KEY LOCKED: the holder's lock waits its turn (an unlock ahead of it, the records in flight), and through that wait the face
   * still reads closing and shut to every session (its answer set stands empty), so no standing sent meanwhile (an open, a
   * refresh, a new session) shows it lit and no vessel relights it to take a save the key then locks over. One lock runs per close:
   * a second answer, a re-close or a force joins it. A lock that throws leaves the face closing, its key open, and puts back the
   * sessions still owing an answer (a forced lock clears them): each live one owes it again, and each that ended meanwhile counts
   * dropped, so no later plain close locks over any of them.
   */
  const lockClosed = (custodyId: string): Promise<void> => {
    const held = closings.get(custodyId);
    if (held === undefined) return Promise.resolve();
    if (held.locking !== null) return held.locking;
    const owed = [...held.awaiting];
    held.awaiting = new Set();
    held.locking = (async () => {
      try {
        await holder.lockFace(custodyId);
      } catch (error) {
        held.locking = null;
        held.awaiting = new Set(owed.filter((s) => s.open));
        held.dropped.push(...owed.filter((s) => !s.open).map((s) => ({ life: s.life, told: true })));
        throw error;
      }
      if (closings.get(custodyId) === held) closings.delete(custodyId);
      // The key locked, so a life the face stood lit for before holds nothing of it now; the lives still holding it lit start the count over.
      litLives.delete(held.ordinal);
      for (const s of live) recordLit(s);
      // The close ends with the lock: every session's standing drops it from the closing set.
      for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived }));
      log(`face ${faceWho(held.ordinal)} closed and locked`);
    })();
    return held.locking;
  };

  holder.onOpened?.(() => { releaseHeld(); for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived })); });
  // A FACE THAT SHUTS HERE TELLS EVERY SESSION AT ONCE: the standing leaves the lit face's opening out the moment it locks, so a
  // vessel's window on a lock it has not heard stays the message's own latency, never a wait for a refresh.
  holder.onClosed?.(() => { for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived })); });

  /** The clearing line of a close that waits on vessel lives. */
  const dropNote = (ordinal: number, dropped: readonly Drop[]): string => {
    const named = dropped.flatMap((d) => (d.life === null ? [] : [d.life]));
    if (named.length < dropped.length) {
      return `face ${faceWho(ordinal)}: ${dropped.length} session(s) it told ended unanswered, and their vessel may still hold an unsealed save; close it again to tell every live vessel, and only a forced lock by hand locks it`;
    }
    const lives = [...new Set(named)].map(lifeShown).join(", ");
    const how = dropped.every((d) => d.told) ? "ended unanswered" : dropped.some((d) => d.told) ? "ended unanswered or before the close" : "ended its session before the close";
    return `face ${faceWho(ordinal)}: vessel ${lives} ${how} and may still hold an unsealed save; it clears when that vessel comes back and answers a close asked again, when the hearth names another life holding the store, or by a forced lock by hand`;
  };

  return {
    accept(channel) {
      let session: Session | null = null;
      let greeted = false;
      let gone = false;
      let pass: (() => void) | null = null;
      channel.onClose(() => { gone = true; if (pass !== null) held.delete(pass); if (session) end(session); });
      channel.onFrame((f) => {
        if (session) { serve(session, f); return; }
        // Anything but one hello, or a frame sent while the gate still reads, ends the channel (and, through `gone`, the admission).
        if (greeted || f.t !== "hello") { gone = true; channel.close(); return; }
        greeted = true;
        const refuse = (reading: string, why?: string): void => {
          log(`hello refused: ${reading}`);
          channel.send({ t: "refused", reading, ...(why ? { why } : {}) });
          channel.close();
        };
        // THE HELLO NAMES ITS PROTOCOL: a vessel of another build refuses here, by both names, before the gate reads its offer.
        const skew = keeperProtocolSkew(f["protocol"]);
        if (skew) { refuse(skew.reading, skew.why); return; }
        const admit = (): void => { a.gate.admit(f["offer"]).then((admitted) => {
          if (!admitted.ok) { refuse(admitted.reading, admitted.why); return; }
          // NO SET NEVER MEANS EVERY FACE: a scope that names no lit set refuses by the set's own reading.
          const set = litFacesOf((admitted.scope as { readonly faces?: unknown }).faces);
          if (!set.ok) { refuse(set.refusal, set.message.slice(`${set.refusal}: `.length)); return; }
          if (!holder.isUnlocked()) { refuse("pulama-locked"); return; }
          // A CHANNEL THAT LEFT WHILE THE GATE READ gets no session: whatever the gate claimed stays claimed, and nothing serves.
          if (gone) { log("the channel left before its hello passed; no session stands"); return; }
          // THE LIFE THE HELLO NAMES stands only where the hearth names the same life holding the store now; anything else (no
          // life named, a malformed one, another than the hearth's, a hearth that names none) seats the session with no life.
          const said = (f["life"] as { readonly id?: unknown } | undefined)?.id;
          const named = holder.isLife(said) ? said : null;
          const now = hearthLife();
          const life = named !== null && named === now ? named : null;
          if (named !== null && life === null) log(`the hello names ${lifeShown(named)}, the hearth ${now === null ? "names no life" : `names ${lifeShown(now)}`}: the session stands with no life`);
          const s: Session = { channel, scope: { ...admitted.scope, faces: set.faces }, claims: new Map(), open: true, life };
          session = s;
          live.add(s);
          recordLit(s);
          withDerived((derived) => channel.send({ t: "session", scope: { faces: litFacesWire(s.scope.faces), ...(s.scope.unlit?.length ? { unlit: s.scope.unlit } : {}) }, standing: standing(s), derived }));
          log(`session opened: lights ${renderLitFaces(s.scope.faces)}${s.scope.unlit?.length ? `; ${s.scope.unlit.map((u) => `${faceWho(u.ordinal)} waits (${u.reading})`).join(", ")}` : ""}`);
        }, () => refuse("pulama-gate-faulted")); };
        if (holder.isUnlocked()) { admit(); return; }
        // AN UNLIT PŪLAMA ANSWERS AT ONCE AND HOLDS THE HELLO: the vessel composes its floor on `pending`, and the hand's light
        // passes this hello through the gate (`releaseHeld`); no clock stands between them.
        log("hello held: the pūlama rests unlit until the operator lights it by their own hand");
        pass = () => { pass = null; if (!gone) admit(); };
        held.add(pass);
        channel.send({ t: "pending", reading: "pulama-locked", why: "the pūlama rests unlit: the operator lights it by their own hand (`lares pulama light`)" });
      });
    },
    async lock() {
      for (const s of [...live]) end(s);
      worn = undefined;
      recardGrants.clear();
      for (const custodyId of [...backupGrants.keys()]) forgetBackup(custodyId);
      closings.clear();
      litLives.clear();
      await holder.lock();
      log("locked: every key zero-filled");
    },
    refresh() { releaseHeld(); for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived })); },
    async closeFace(ordinal, options) {
      const custodyId = holder.faceIds()[ordinal] ?? null;
      if (custodyId === null) return { reading: "face-absent", face: ordinal };
      if (!holder.unlockedFaces().includes(custodyId)) return { reading: "face-locked", face: ordinal };
      if (options?.force === true) {
        // THE OPERATOR'S HAND: the lock lands now, whoever has not answered.
        if (!closings.has(custodyId)) closings.set(custodyId, { ordinal, opening: null, awaiting: new Set(), dropped: [], locking: null });
        await lockClosed(custodyId);
        log(`face ${faceWho(ordinal)}: a forced lock by the operator's hand`);
        return { reading: "locked", face: ordinal, forced: true };
      }
      const already = closings.get(custodyId);
      if (already !== undefined && already.locking !== null) {
        // A close whose key already locks: this ask joins that lock.
        await already.locking;
        return { reading: "locked", face: ordinal };
      }
      if (already !== undefined) {
        // THE CLOSE ASKED AGAIN tells every live session that holds the face lit, a late one included (a vessel that came back under a
        // new session): each joins the close's answer set, its records open to its drain, and a vessel whose drain faulted drains
        // again. With no live lit session it locks only where no drop still stands: a drop clears once the hearth names another life.
        settleDrops(already);
        const owed = [...live].filter((s) => lights(s, { ordinal, custodyId }));
        if (owed.length === 0 && already.dropped.length === 0) {
          await lockClosed(custodyId);
          log(`face ${faceWho(ordinal)} locked: no session holds it lit, and no drop stands`);
          return { reading: "locked", face: ordinal };
        }
        already.awaiting = new Set(owed);
        for (const s of owed) s.channel.send({ t: "closing", custodyId, opening: already.opening });
        for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived }));
        log(`face ${faceWho(ordinal)} closing again: ${owed.length} session(s) told${already.dropped.length > 0 ? `; ${already.dropped.length} vessel life(s) dropped, so the close waits on them` : ""}`);
        return { reading: "closing", face: ordinal, unanswered: owed.length };
      }
      const told = [...live].filter((s) => lights(s, { ordinal, custodyId }));
      const opening = holder.faceOpening?.(custodyId) ?? null;
      if (told.length === 0) {
        // A LIFE THE FACE STOOD LIT FOR ENDED BEFORE THIS CLOSE, while the hearth still names it (or reads nothing), may hold a save it
        // never sealed: the close holds on it as on a drop, and clears by the same line.
        const now = hearthLife();
        const before = livesLit(ordinal, custodyId).filter((life) => !lifeEnded(life, now));
        if (before.length > 0) {
          closings.set(custodyId, { ordinal, opening, awaiting: new Set(), dropped: before.map((life) => ({ life, told: false })), locking: null });
          for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived }));
          log(`face ${faceWho(ordinal)} closing: no session holds it lit, and ${before.map(lifeShown).join(", ")} held it lit and ended before the close`);
          return { reading: "closing", face: ordinal, unanswered: 0 };
        }
        // No session holds it lit: the close stands through the lock's wait, so a session admitted meanwhile reads it shut.
        closings.set(custodyId, { ordinal, opening, awaiting: new Set(), dropped: [], locking: null });
        await lockClosed(custodyId);
        log(`face ${faceWho(ordinal)} locked: no session holds it lit`);
        return { reading: "locked", face: ordinal };
      }
      // The close tells the live lit sessions. A life that held the face lit and ended before it, with no session of it live, stands
      // outside this close: a live lit session stands, so the vessel itself still stands under some life.
      closings.set(custodyId, { ordinal, opening, awaiting: new Set(told), dropped: [], locking: null });
      for (const s of told) s.channel.send({ t: "closing", custodyId, opening });
      for (const s of live) withDerived((derived) => s.channel.send({ t: "ev", standing: standing(s), derived }));
      log(`face ${faceWho(ordinal)} closing: ${told.length} session(s) to answer`);
      return { reading: "closing", face: ordinal, unanswered: told.length };
    },
    // THE CLEARING LINE, NAMED: close the face again (the hand's `close`) to tell every live lit session again, or to lock it once no
    // session holds it lit and no drop stands; a drop clears once the hearth names another life or that life answers, and a drop that
    // named no life clears by the operator's hand alone (`close` with `force`).
    closing: () => [...closings.values()].map((c) => { if (c.locking === null) settleDrops(c); return c; }).map((c) => ({ face: c.ordinal, unanswered: c.awaiting.size, ...(c.dropped.length > 0 ? { dropped: c.dropped.length } : {}),
      note: c.dropped.length > 0 ? dropNote(c.ordinal, c.dropped)
        : c.awaiting.size > 0
          ? `face ${faceWho(c.ordinal)}: the vessel has not answered its close; close it again to tell the vessel again, or force it by hand`
          : `face ${faceWho(c.ordinal)}: no session still owes its close; close it again to lock it, or force it by hand` })),
    sessions: () => live.size,
    worn: () => wornNow(),
    grantRecard(ordinal) {
      const custodyId = holder.faceIds()[ordinal] ?? null;
      if (custodyId === null) return null;
      recardGrants.add(custodyId);
      log(`recard: ${faceWho(ordinal)}'s own route proved at the hand; one grant stands for a vessel that holds it lit`);
      return custodyId;
    },
    grantBackup(ordinal, grant) {
      const custodyId = holder.faceIds()[ordinal] ?? null;
      if (custodyId === null) return null;
      forgetBackup(custodyId);
      backupGrants.set(custodyId, grant);
      log(`backup: ${faceWho(ordinal)}'s own route proved at the hand; one backup grant stands for a vessel that holds it lit`);
      return custodyId;
    },
  };
}
