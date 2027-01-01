/**
 * hive-backend — the storage and the sync beneath automerge-repo 3: every record rests and travels as one sealed piece.
 *
 * Repo keeps the documents. It hands this module finished records (one change, or many folded into one) and reads records back.
 * Each record gets the writer's signature and the store's seal (`hive`), rests under the hash of its sealed bytes, and travels by
 * name (`piece-trade`). A member, a relay and a phone all run this one module over their own three ports.
 *
 * ONE DOCUMENT, MANY LOCKS. A layer's address and its first change come from its name, so every device of a face holds the one
 * document, met or unmet. Its lock, a key document, comes at random, so two devices that began it apart make two locks. Pieces rest
 * and travel by lock; this module lays every lock's words over the one document. `locks` notes which locks somebody claims for an
 * address. A claim opens nothing by itself: each word carries the address under its writer's signature, and a lock counts where this face's own circle wrote
 * under it, where the address equals the lock's id, or where a share handed it over (`handed`). New words seal under the trusted lock
 * that sorts first, so devices that met agree without asking.
 *
 * KEY NEWS LEADS THE PIECE IT OPENS. A seal may move the key, so after each seal every linked peer hears what it may hold of the
 * keys before the piece goes out, and a fresh link opens on that news. A piece that still opens as nothing waits in `closed`, and
 * the next news tries it again. News travels on from peer to peer, each event once per link.
 *
 * ONLY A WORD THAT COUNTS REACHES THE DOCUMENT: one whose writer holds `edit`, or one that a counting word follows. The rest
 * waits, and enters the moment a counting word follows it or its writer gains a seat. What already entered an open document stays
 * until the next opening.
 *
 * AN OPENING SKIPS WHAT A FOLD HOLDS. Repo folds many changes into one record as a document grows. This vessel reads out of each
 * fold which changes it truly holds, notes the small pieces that stand for them (`folds`), and the next opening reads the fold and
 * passes those by. The note never travels and no peer's claim enters it; a lost note costs one slow opening. A fold that no
 * longer counts, its writer removed, covers nothing, and its small pieces open again. Every piece stays at rest.
 *
 * A WORD WAITS FOR THE ONE IT FOLLOWS. Repo calls a document ready once every record of its opening fits together, so one lost or
 * damaged piece would hold the whole document shut. A record therefore reaches Repo once each change it follows stands there; the
 * rest waits here (`loose`), named at the opening, and enters the moment the missing piece comes. A document whose first change
 * never came reads as not here yet.
 *
 * A SEARCH ENDS WHEN THE LAST LINKED PEER HAS SPOKEN: it greeted this link with its key news, and then said it has
 * nothing more, or it holds no seat on the store and so never gets asked. A cut link ends its own part. No clock ends a search, and an
 * ended one means "not yet": a piece that comes later still enters the document.
 *
 * OPEN GROUND NAMES ITSELF. A key document's id fills 32 bytes; an address computed from a name fills 16, and the library writes
 * the other half as zeros. So the address alone says that no key guards a store, and no claim can disagree with it. A public
 * board stands there: its pieces rest unsealed, every word counts, and the board's own reader judges each entry by its signature.
 * Such an address carries its own check (`isOpenGround`, mesh `deterministic-doc`). A private document computes all 32 bytes, from
 * words only its face holds; one that fills 16 by mistake fails that check, out loud, before it rests in the clear.
 *
 * A HOME KEEPS WHAT ITS CIRCLE OWNS. Each document under a lock this home's own circle bore rests here and gets handed on, opened or
 * not, so a face's words outlive any one of its devices. A document somebody else's circle bore waits for a reader: a seat on it
 * takes no room by itself. Letting one of the circle's own go here (`deleteLocal`) lasts until the next start.
 *
 * A RELAY OPENS NOTHING. It `carry`s a store: rests its pieces, answers for them, and hands key news on.
 */
import { bareId } from "./bare-id.js";
import { BackendError, WordsWait, copyRecord, isZeroSuffixed, readBundle, sedimentreeId, type RecordBatch, type DocumentBackend, type DocumentAddress, type DocumentRecord, type DocumentSession } from "@lararium/mesh/document-backend";
import { hex, hexToBytes, sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { isOpenGround } from "@lararium/mesh/deterministic-doc";
import { hiveFramed, hiveUnframed } from "@lararium/mesh/hive-rest";
import { PieceTrade, pieceName, type PieceLink, type PieceRest } from "@lararium/mesh/piece-trade";
import { EarlyLocks } from "./early-locks.js";
import type { Hive, HivePower, Opened, Sealed } from "./hive.js";
import { RecordSession as Session } from "@lararium/mesh/record-session";

/** One fold: the pieces it holds by name, and the changes it holds by hash, as this vessel read them out of it. */
export interface Fold { readonly name: string; readonly over: readonly string[]; readonly holds: readonly string[] }
/** This vessel's own notes on folds, one store at a time. */
export interface FoldNotes { read(store: string): Promise<readonly Fold[]>; write(store: string, fold: Fold): Promise<void>; drop(store: string): Promise<void> }

/** Which locks somebody claimed for a document. Few and small. */
export interface LockNotes { all(): Promise<readonly (readonly [store: string, lock: string])[]>; add(store: string, lock: string): Promise<void> }

export interface HiveBackendPorts {
  readonly hive: Hive;
  readonly rest: PieceRest;
  readonly folds: FoldNotes;
  readonly locks: LockNotes;
  /** The circle a new lock belongs to, and whose devices vouch for a lock by writing under it; without one this hive alone does. */
  readonly circle?: string;
  /** Other circles whose devices vouch for a lock as this home's own do: the circles seated beside it in one Nexus (`nexus-home`). */
  readonly kin?: () => Promise<readonly string[]>;
  /** Whether a device stands set aside from this home's fleet. It draws what a stranger draws: no word, no address, no key news. */
  readonly aside?: (device: string) => boolean;
  /** The open boards this home keeps, by address: it holds, trades and answers for no other. Unsaid, it keeps any. */
  readonly boards?: ReadonlySet<string>;
  /** This home may read a document from now on, by a lock a peer claimed or a share handed over. */
  held?(store: string): void;
  /** A piece or a peer's message failed. Everything else goes on. */
  fault(where: string, error: unknown): void;
}

/** A record as sealed: its header's length, the header, the blob. */
function packed(record: DocumentRecord): Uint8Array {
  const { blob, ...head } = record, said = utf8Bytes(JSON.stringify(head)), out = new Uint8Array(4 + said.length + blob.length);
  new DataView(out.buffer).setUint32(0, said.length); out.set(said, 4); out.set(blob, 4 + said.length);
  return out;
}
function unpacked(plain: Uint8Array): DocumentRecord {
  const end = 4 + new DataView(plain.buffer, plain.byteOffset, plain.byteLength).getUint32(0);
  return copyRecord({ ...JSON.parse(new TextDecoder().decode(plain.subarray(4, end))) as object, blob: plain.subarray(end) } as DocumentRecord);
}
/** A word on open ground: its record in the clear, named by its own bytes. */
function plainWord(record: DocumentRecord): Sealed { const bytes = hiveFramed(packed(record)); return { ref: sha256HexBytesSync(bytes), bytes }; }
/** A keyed word's plain bytes: the address it was written for, then its record. */
function addressed(store: string, record: DocumentRecord): Uint8Array { const plain = packed(record), out = new Uint8Array(32 + plain.length); out.set(hexToBytes(store)); out.set(plain, 32); return out; }
/** One name per exact record, so the same record stored twice rests once. */
const markOf = (record: DocumentRecord): string => sha256HexBytesSync(packed(record));
const headOf = (record: DocumentRecord): string => record.kind === "commit" ? record.id : record.head;
const priorsOf = (record: DocumentRecord): readonly string[] => record.kind === "commit" ? record.parents : record.boundary;

/** News carries key events and claims, each behind one byte that names its kind. */
const EVENT = 0, CLAIM = 1;
const kinded = (kind: number, bytes: Uint8Array): Uint8Array => { const out = new Uint8Array(1 + bytes.length); out[0] = kind; out.set(bytes, 1); return out; };
const newsOf = (events: readonly Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(events.reduce((sum, event) => sum + 4 + event.length, 0)), view = new DataView(out.buffer);
  let at = 0;
  for (const event of events) { view.setUint32(at, event.length); out.set(event, at + 4); at += 4 + event.length; }
  return out;
};
const eventsOf = (news: Uint8Array): Uint8Array[] => {
  const view = new DataView(news.buffer, news.byteOffset, news.byteLength), out: Uint8Array[] = [];
  for (let at = 0; at < news.length;) { const end = at + 4 + view.getUint32(at); if (end > news.length) throw new Error("hive-news-malformed"); out.push(news.slice(at + 4, end)); at = end; }
  return out;
};

const writes = (power: HivePower | null): boolean => power === "edit" || power === "admin";

/** No key guards this address: its second half stands empty. */

interface Word { readonly ref: string; readonly lock: string; readonly name: string; readonly after: readonly string[]; readonly by: string; record: DocumentRecord | null }

/** A word whose record just came to count. */
interface Counted { readonly word: Word; readonly record: DocumentRecord }

/** What one open store holds in memory: which word stands for which record, never the bytes of a record already handed over. */
class Shelf {
  /** The locks this shelf reads, and those whose writers count. */
  readonly locks = new Set<string>();
  readonly trusted = new Set<string>();
  /** The lock each piece rests under. */
  readonly under = new Map<string, string>();
  readonly words = new Map<string, Word>();
  readonly counted = new Set<string>();
  readonly closed = new Set<string>();
  /** The pieces a counting fold holds. */
  readonly covered = new Set<string>();
  /** Each fold no wider fold holds, with its changes and its pieces. */
  readonly folds = new Map<string, { readonly holds: ReadonlySet<string>; readonly over: Set<string> }>();
  /** Each change's own words, so a later record can name what it follows. */
  readonly byHead = new Map<string, string[]>();
  readonly marks = new Set<string>();
  readonly sessions = new Set<Session>();
  /** Words that count while a change they follow has not come. */
  readonly loose = new Map<string, Counted>();
  sequence = 0;
  /** A session still waits to hear whether any peer holds this store. */
  searching = false;
  /** What this shelf last said of words it holds and cannot count. */
  said = "";
  /** Does this change stand in the document: in a small piece's own word, or in a fold? */
  stands(change: string): boolean {
    if ((this.byHead.get(change) ?? []).some((ref) => this.counted.has(ref) && !this.loose.has(ref))) return true;
    const waiting = new Set([...this.loose.values()].map(({ word }) => word.name));
    for (const [name, fold] of this.folds) if (fold.holds.has(change) && !waiting.has(name)) return true;
    return false;
  }
  /** Of these and the waiting words, those whose every prior change stands. The rest waits on. */
  ground(counted: readonly Counted[]): Counted[] {
    for (const one of counted) this.loose.set(one.word.ref, one);
    const out: Counted[] = [];
    for (let moved = true; moved;) {
      moved = false;
      for (const [ref, one] of [...this.loose]) if (priorsOf(one.record).every((prior) => this.stands(prior))) { this.loose.delete(ref); out.push(one); moved = true; }
    }
    return out;
  }
  /** Take a word in; answers every record that counts because of it. */
  take(word: Word, seated: boolean): Counted[] {
    if (this.words.has(word.ref)) return [];
    this.words.set(word.ref, word);
    const head = headOf(word.record!);
    this.byHead.set(head, [...this.byHead.get(head) ?? [], word.ref]);
    this.marks.add(markOf(word.record!));
    const followed = this.counted.delete(word.ref);   // a word that came first already named this one
    return seated || followed ? this.count(word.ref) : [];
  }
  count(ref: string): Counted[] {
    const out: Counted[] = [], walk = [ref];
    while (walk.length > 0) {
      const at = walk.pop()!;
      if (this.counted.has(at)) continue;
      this.counted.add(at);   // a word named here and not yet arrived counts the moment it comes
      const word = this.words.get(at);
      if (!word) continue;
      if (word.record) out.push({ word, record: word.record });
      word.record = null;
      walk.push(...word.after);
    }
    return out.reverse();
  }
}

export class HiveBackend implements DocumentBackend {
  readonly trade: PieceTrade;
  readonly #shelves = new Map<string, Promise<Shelf>>();
  readonly #turns = new Map<string, Promise<unknown>>();
  /** Which events each linked peer already holds. */
  readonly #told = new Map<string, Set<string>>();
  readonly #greeted = new Set<string>();
  /** Which peers have spoken of a store since the last news. */
  readonly #spoke = new Map<string, Set<string>>();
  /** Each document's claimed locks, and each lock's documents. */
  readonly #locks = new Map<string, Set<string>>();
  readonly #guards = new Map<string, Set<string>>();
  readonly #carried = new Set<string>();
  readonly #noted: Promise<void>;
  readonly #early: EarlyLocks;
  #claims = 0;
  #toldAt = "";
  #closed = false;

  private readonly ports: HiveBackendPorts;
  constructor(given: HiveBackendPorts) {
    // A face's record may spell its circle `0x…`; a seat list never does. One spelling from here on, so the two always meet.
    const ports = this.ports = given.circle === undefined ? given : { ...given, circle: bareId(given.circle) }, { hive, rest } = ports;
    this.#early = new EarlyLocks(hive, () => ports.circle);
    this.#noted = ports.locks.all().then((all) => { for (const [store, lock] of all) this.#join(store, lock); });
    this.#noted.catch((error: unknown) => { ports.fault("locks", error); });
    this.trade = new PieceTrade({
      self: hive.id, rest,
      may: (peer, lock) => this.#shares(peer, lock),
      heard: (lock, pieces) => {
        // One wave enters as one change: each change copies the document's whole list of entries.
        for (const store of this.#guarded(lock)) void this.#turn(store, async () => {
          const shelf = await this.#shelf(store), counted: Counted[] = [];
          for (const { name, piece } of pieces) counted.push(...await this.#open(shelf, store, lock, name, piece));
          await this.#emit(store, shelf, counted);
          await this.news();   // a word under a key of its own may owe somebody that key
        }).catch((error: unknown) => { ports.fault(store, error); });
      },
      none: (peer, lock) => { this.#hasSpoken(peer, lock); },
      greet: async (peer, again) => { await this.#noted; await this.#keep(); this.#told.set(peer, new Set()); if (!again) this.#greeted.delete(peer); return await this.#newsFor(peer) ?? new Uint8Array(0); },
      told: (peer, news) => this.#hearNews(peer, eventsOf(news)),
      fault: ports.fault,
    });
  }

  /** A link to a peer opened, its other end already proven to hold that key. */
  link(link: PieceLink): Promise<void> { return this.trade.open(link); }
  /**
   * Another home of this same vessel stands beside this one. The two trade as any peers do, and each also holds every document both
   * may open while nobody has it open here, so a word one home takes rests at the other as well.
   */
  beside(link: PieceLink): Promise<void> { this.#beside.add(link.peer); return this.link(link); }
  readonly #beside = new Set<string>();
  /** The link fell. */
  async unlink(link: PieceLink): Promise<void> { this.trade.shut(link); await this.#endSearches(); }
  /** Hold a document's pieces under each of its locks, those known later too, and answer for them, opening none. */
  async carry(store: string): Promise<void> { this.#carried.add(store); for (const lock of await this.#locksOf(store)) await this.trade.hold(lock); }
  /**
   * Whether this backend's own hive may read a store, or a public board stands at its address. The locks a share handed over count
   * beside the claimed ones: the claim travels by news, and the seat already opens the document without it.
   */
  async holds(store: string): Promise<boolean> {
    if (isOpenGround(store)) return this.#boards(store);
    for (const lock of new Set([...await this.#locksOf(store), ...this.#handed.get(store) ?? []])) {
      const power = await this.ports.hive.power(lock, this.ports.hive.id);
      if (power !== null && power !== "relay") return true;
    }
    return false;
  }
  /**
   * A share handed these locks over for a document another face began, as this face's own catalog names them: this hive trusts
   * them there from now on, and an open shelf reads them at once. The saying lasts while this backend stands; whoever reads the
   * catalog says it again at each start.
   */
  async handed(store: DocumentAddress, locks: readonly string[]): Promise<void> {
    const held = this.#handed.get(store) ?? this.#handed.set(store, new Set()).get(store)!, fresh = locks.filter((lock) => !held.has(lock));
    for (const lock of fresh) held.add(lock);
    if (fresh.length > 0 && this.#shelves.has(store)) await this.#turn(store, () => this.#tryAgain(store));
    if (fresh.length > 0) this.ports.held?.(store);
  }
  readonly #handed = new Map<string, Set<string>>();
  /**
   * A Nexus register names these circles as the keepers of one document: their devices vouch for its locks by writing under them, as this
   * home's own do, and for no other document. A document this home already keeps under a lock of its own circle takes none of them. The saying lasts while this backend stands; whoever reads the register says it again.
   */
  async keptBy(store: DocumentAddress, circles: Iterable<string>): Promise<void> {
    const named = [...new Set(circles)].sort(), stood = this.#keepers.get(store) ?? [];
    if (named.join() === stood.join()) return;
    this.#keepers.set(store, named);
    if (this.#shelves.has(store)) await this.#turn(store, () => this.#tryAgain(store));
  }
  readonly #keepers = new Map<string, readonly string[]>();
  /** Tell every linked peer what moved. A caller runs it after seating or unseating somebody, and after hearing of a seat elsewhere. */
  async news(): Promise<void> {
    await this.#gather(); await this.#mend(); await this.#keep();
    const at = `${this.ports.hive.moves}/${this.#claims}`;
    if (this.#toldAt === at) return;
    this.#toldAt = at;
    for (const peer of this.trade.peers) { const news = await this.#newsFor(peer); if (news) this.trade.tell(peer, news); }
  }

  /** Each move of the hive may join a seat to a lock given apart from it: whoever sits in this home's circle gets a key to both (`Hive.mend`). */
  async #mend(): Promise<void> {
    const { hive, circle } = this.ports;
    if (circle === undefined || this.#mendedAt === hive.moves || !await this.#early.circleKnown()) return;
    this.#mendedAt = hive.moves;
    await hive.mend(circle);
  }
  #mendedAt = -1;

  /** Hold each lock this home's own circle bore, whether or not anybody opened a document under it. */
  async #keep(): Promise<void> {
    const { hive, circle } = this.ports, at = `${hive.moves}/${this.#claims}`;
    if (circle === undefined || this.#keptAt === at || !await this.#early.circleKnown()) return;
    this.#keptAt = at;
    for (const lock of [...this.#guards.keys()]) {
      if (this.#kept.has(lock) || isOpenGround(lock) || (await hive.seats(lock).catch(() => null))?.get(circle) !== "admin") continue;
      this.#kept.add(lock); await this.trade.hold(lock);
    }
  }
  #keptAt = "";
  readonly #kept = new Set<string>();

  async create(records: RecordBatch, options: { documentId?: DocumentAddress } = {}): Promise<DocumentAddress> {
    this.#standing("create");
    if (records.length === 0) throw new BackendError("create", "invalid-record", "Initial history is empty");
    const own = records.map(copyRecord), id = options.documentId ?? sedimentreeId(await this.#lockBorn());
    await this.store(id, own);
    return id;
  }

  open(id: DocumentAddress): DocumentSession {
    this.#standing("open"); this.#served("open", id);
    const session = new Session((ended) => { void this.#shelves.get(id)?.then((shelf) => shelf.sessions.delete(ended)); });
    void this.#turn(id, async () => {
      const first: Counted[] | null = this.#shelves.has(id) ? null : [], shelf = await this.#shelf(id, first ?? undefined);
      const records = first?.map((counted) => counted.record) ?? [];
      if (first === null) for (const ref of shelf.counted) {
        const word = shelf.words.get(ref);
        if (!word || shelf.covered.has(word.name) || shelf.loose.has(ref)) continue;
        const piece = await this.ports.rest.read(word.lock, word.name), opened = piece && await this.#read(id, word.lock, piece);
        if (opened && opened !== "other") records.push(opened.record);
      }
      if (records.length > 0) session.push({ type: "records", phase: "initial", sequence: shelf.sequence, records });
      session.push({ type: "local-load-complete" });
      if (records.length === 0) { shelf.searching = true; session.push({ type: "lookup-progress", state: "searching" }); }
      shelf.sessions.add(session);
      await this.#endSearch(id, shelf);
    }).catch((cause: unknown) => { this.ports.fault(id, cause); session.push({ type: "failure", sequence: 0, error: new BackendError("open", "io", "The store did not open", false, { cause }) }); });
    return session;
  }

  /**
   * The locks a document's readers need a seat on: every one this hive trusts there. A document nobody wrote yet gets its first
   * lock now, so a share may seat a face before the first word. A lock somebody only claimed never shows here.
   */
  locks(id: DocumentAddress): Promise<readonly string[]> {
    try { this.#standing("open"); this.#served("open", id); } catch (error) { return Promise.reject(error as Error); }
    if (isOpenGround(id)) return Promise.resolve([]);
    return this.#turn(id, async () => { const shelf = await this.#shelf(id); await this.#sealsUnder(id, shelf); return [...shelf.trusted].sort(); });
  }
  /** The locks this hive trusts on a document as it stands. It lays none, so whoever only looks at another hearth's book leaves it as it was. */
  trusts(id: DocumentAddress): Promise<readonly string[]> { return this.#turn(id, async () => [...(await this.#shelf(id)).trusted].sort()); }

  store(id: DocumentAddress, batch: RecordBatch): Promise<void> {
    try { this.#standing("store"); this.#served("store", id); } catch (error) { return Promise.reject(error as Error); }
    const own = batch.map(copyRecord);
    return this.#turn(id, async () => {
      const shelf = await this.#shelf(id);
      for (const record of own) {
        if (shelf.marks.has(markOf(record))) continue;
        await this.#emit(id, shelf, await this.#sealWord(id, shelf, await this.#sealsUnder(id, shelf), record));
      }
    });
  }
  /** Seal one record under a lock, after the words it follows, and rest it; answers what counts because of it. */
  async #sealWord(id: string, shelf: Shelf, lock: string, record: DocumentRecord): Promise<Counted[]> {
    const after: Sealed[] = [], beside: string[] = [];
    for (const prior of priorsOf(record)) {
      const refs = (shelf.byHead.get(prior) ?? []).filter((ref) => shelf.counted.has(ref)), ref = refs.find((one) => shelf.words.get(one)!.lock === lock);
      const bytes = ref === undefined ? null : await this.ports.rest.read(lock, shelf.words.get(ref)!.name);
      if (bytes) after.push({ ref: ref!, bytes }); else if (refs.length > 0) beside.push(refs[0]!);
    }
    const sealed = isOpenGround(id) ? plainWord(record) : await this.ports.hive.seal(lock, addressed(id, record), after, beside);
    await this.news();
    const name = await this.trade.add(lock, sealed.bytes);
    shelf.under.set(name, lock);
    return shelf.take({ ref: sealed.ref, lock, name, after: [...after.map((prior) => prior.ref), ...beside], by: this.ports.hive.id, record }, true);
  }

  async flush(ids?: readonly DocumentAddress[]): Promise<void> {
    this.#standing("flush");
    const ends = await Promise.allSettled(ids ? ids.map((id) => this.#turns.get(id)) : [...this.#turns.values()]);
    const failed = ends.flatMap((end) => end.status === "rejected" ? [end.reason as unknown] : []);
    await this.waits(ids).catch((error: unknown) => { failed.push(error); });
    if (failed.length > 0) throw new AggregateError(failed, "Accepted persistence attempts failed");
  }
  /** Rejects `WordsWait` while sealed files of these documents (all, unnamed) wait for room. A home that closed answers too, since they outlast it. */
  async waits(ids?: readonly DocumentAddress[]): Promise<void> {
    const { rest } = this.ports, stores = ids && rest.waits ? (await this.#noted, ids.flatMap((id) => [id, ...this.#locks.get(id) ?? []])) : undefined;
    const why = await rest.waits?.(stores) ?? null;
    if (why !== null) throw new WordsWait(why);
  }
  deleteLocal(id: DocumentAddress): Promise<void> {
    try { this.#standing("delete"); } catch (error) { return Promise.reject(error as Error); }
    return this.#turn(id, async () => {
      const shelf = await this.#shelves.get(id);
      this.#shelves.delete(id); this.#uncounted.delete(id);
      for (const lock of await this.#locksOf(id)) if (this.#guarded(lock, true).every((store) => store === id)) await this.trade.drop(lock);
      await this.ports.folds.drop(id);
      if (shelf) for (const session of [...shelf.sessions]) session.end({ type: "deleted", sequence: shelf.sequence + 1 });
    });
  }
  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    // The last acts rest first; one that failed gets named here, since no flush after this reaches this home.
    for (const [store, turn] of [...this.#turns]) await turn.catch((error: unknown) => { this.ports.fault(store, error); });
    for (const standing of this.#shelves.values()) for (const session of [...(await standing).sessions]) session.end();
    this.#shelves.clear();
    this.trade.close();
  }

  #boards(store: string): boolean { return this.ports.boards?.has(store) ?? true; }
  #standing(operation: "create" | "open" | "store" | "flush" | "delete"): void { if (this.#closed) throw new BackendError(operation, "closed", "the store stands closed"); }
  /** A 16-byte address that fails its own check belongs to a private document gone astray. */
  #served(operation: "open" | "store", store: string): void {
    if (isZeroSuffixed(store as DocumentAddress) && !isOpenGround(store)) throw new BackendError(operation, "unsupported", `no key guards ${store}, and its 16 bytes answer to no public board`);
  }
  async #shares(peer: string, lock: string): Promise<boolean> {
    return isOpenGround(lock) ? this.#boards(lock) : !this.ports.aside?.(peer) && await this.ports.hive.power(lock, peer) !== null;
  }
  /** A piece as this document's word; null where no key opens it, `other` where its writer wrote it for another document. */
  async #read(store: string, lock: string, piece: Uint8Array): Promise<(Omit<Opened, "plain"> & { record: DocumentRecord }) | "other" | null> {
    if (isOpenGround(store)) return { ref: sha256HexBytesSync(piece), after: [], by: "", seated: true, record: unpacked(hiveUnframed(piece, "a public word")) };
    const opened = await this.ports.hive.open(lock, piece);
    if (opened === null) return null;
    const { plain, ...word } = opened;
    return hex(plain.subarray(0, 32)) === store ? { ...word, record: unpacked(plain.subarray(32)) } : "other";
  }

  /** Every lock claimed for a document. An address that itself names a key document counts among its own. */
  async #locksOf(store: string): Promise<readonly string[]> {
    await this.#noted;
    if (isOpenGround(store)) return [store];
    const locks = new Set(this.#locks.get(store));
    if (!locks.has(store) && await this.ports.hive.power(store, this.ports.hive.id).catch(() => null) !== null) locks.add(store);
    return [...locks];
  }
  /** The documents a lock may guard: those with an open shelf, or `all`. */
  #guarded(lock: string, all = false): string[] { return [...new Set([lock, ...this.#guards.get(lock) ?? []])].filter((store) => all || this.#shelves.has(store)); }
  #join(store: string, lock: string): boolean {
    const locks = this.#locks.get(store) ?? this.#locks.set(store, new Set()).get(store)!;
    if (locks.has(lock)) return false;
    locks.add(lock); (this.#guards.get(lock) ?? this.#guards.set(lock, new Set()).get(lock)!).add(store);
    return true;
  }
  /**
   * Every private document this home may read, opened or not: `own` under a lock its circle or this hive alone bore, `lent` under
   * another keeper's. `guests` names each of its own that somebody outside its circle may read too.
   */
  async documents(): Promise<{ readonly own: readonly DocumentAddress[]; readonly lent: readonly DocumentAddress[]; readonly guests: readonly DocumentAddress[] }> {
    this.#standing("open"); await this.#noted;
    const { hive, circle } = this.ports, house = new Set([hive.id, ...circle !== undefined && await hive.knows(circle) ? [circle, ...(await hive.seats(circle)).keys()] : []]);
    const own: DocumentAddress[] = [], lent: DocumentAddress[] = [], guests: DocumentAddress[] = [];
    for (const store of [...new Set([...this.#locks.keys(), ...this.#handed.keys()])].sort() as DocumentAddress[]) {
      if (isOpenGround(store) || !await this.holds(store)) continue;
      const seats = (await Promise.all([...await this.#locksOf(store)].map((lock) => hive.seats(lock).catch(() => new Map<string, string>())))).filter((each) => each.get(hive.id) === "admin" || (circle !== undefined && each.get(circle) === "admin"));
      (seats.length > 0 ? own : lent).push(store);
      if (seats.some((each) => [...each].some(([who, power]) => power !== "relay" && !house.has(who)))) guests.push(store);
    }
    return { own, lent, guests };
  }

  /** Note a claim; an open shelf reads the new lock, and a carried document holds it. */
  async #claim(store: string, lock: string): Promise<void> {
    await this.#noted;
    if (!this.#join(store, lock)) return;
    await this.ports.locks.add(store, lock);
    this.#claims += 1;
    if (this.#carried.has(store)) await this.trade.hold(lock);
  }
  async #lockBorn(store?: string): Promise<string> {
    const lock = await this.#early.born();
    await this.#claim(store ?? lock, lock); await this.news();
    return lock;
  }
  /** Once the circle stands known, carry what this device wrote before into locks the circle bore. Read afresh at each start, so a stop part way loses nothing. */
  async #gather(): Promise<void> {
    if (this.#gathered || !await this.#early.circleKnown()) return;
    this.#gathered = true;
    await this.#noted;
    for (const [store, locks] of [...this.#locks]) for (const lock of locks) if (!isOpenGround(store) && await this.#early.early(lock)) {
      void this.#turn(store, () => this.#carryOver(store)).catch((error: unknown) => { this.ports.fault(store, error); });
      break;
    }
  }
  #gathered = false;
  async #carryOver(store: string): Promise<void> {
    const shelf = await this.#shelf(store), into = await this.#sealsUnder(store, shelf), stands = new Set<string>();
    if (await this.#early.early(into)) return;
    const read = async (lock: string, name: string): Promise<DocumentRecord | null> => { const piece = await this.ports.rest.read(lock, name), word = piece && await this.#read(store, lock, piece); return word && word !== "other" ? word.record : null; };
    for (const lock of shelf.trusted) if (!await this.#early.early(lock)) for (const name of await this.trade.names(lock)) { const record = await read(lock, name); if (record) stands.add(markOf(record)); }
    for (const lock of shelf.trusted) if (await this.#early.early(lock)) await this.#early.passSeats(lock, into);
    for (const ref of [...shelf.counted]) {
      const word = shelf.words.get(ref);
      if (!word || shelf.covered.has(word.name) || !await this.#early.early(word.lock)) continue;
      const record = await read(word.lock, word.name);
      if (record && !stands.has(markOf(record))) await this.#sealWord(store, shelf, into, record);
    }
  }
  /** The lock a new word seals under: the first trusted one this hive may write under, or a new one where nobody it knows began. */
  async #sealsUnder(store: string, shelf: Shelf): Promise<string> {
    if (isOpenGround(store)) return store;
    const trusted = [...shelf.trusted].sort();
    let held: string | undefined;
    for (const lock of trusted) if (!await this.#early.early(lock)) { held ??= lock; if (writes(await this.ports.hive.power(lock, this.ports.hive.id))) return lock; }
    if (held !== undefined) return held;
    const lock = await this.#lockBorn(store);
    shelf.trusted.add(lock); await this.#readLock(shelf, store, lock);
    return lock;
  }
  /** Does this writer vouch for a lock on this store: this hive, a device its circle seats today, or one of a keeper the register names? */
  async #vouches(store: string, by: string): Promise<boolean> {
    const { hive, circle, kin } = this.ports;
    if (by === hive.id || circle === undefined) return by === hive.id;
    if (this.#family?.at !== hive.moves) {
      const at = hive.moves, writers = new Set<string>();
      for (const one of [...await this.#early.circleKnown() ? [circle] : [], ...await kin?.() ?? []]) for (const [who, power] of await hive.seats(one)) if (writes(power)) writers.add(who);
      this.#family = { at, writers };
    }
    if (this.#family.writers.has(by)) return true;
    const keepers = this.#keepers.get(store) ?? [];
    // A document this home's own circle keeps a lock on takes no keeper from a register, whoever registered it there.
    if (keepers.length > 0) for (const lock of await this.#locksOf(store)) if (await hive.knows(lock) && (await hive.seats(lock)).get(circle) === "admin") return false;
    for (const keeper of keepers) if (writes((await hive.seats(keeper)).get(by) ?? null)) return true;
    return false;
  }
  #family: { readonly at: number; readonly writers: ReadonlySet<string> } | null = null;
  /** One store's acts run in turn. A failed act rejects its own caller and the next flush, and the acts behind it still run. */
  #turn<T>(store: string, run: () => Promise<T>): Promise<T> {
    const prior = this.#turns.get(store) ?? Promise.resolve(), turn = prior.then(run, run);
    this.#turns.set(store, turn);
    const clear = (): void => { if (this.#turns.get(store) === turn) this.#turns.delete(store); };
    turn.then(clear, clear);
    return turn;
  }
  async #emit(store: string, shelf: Shelf, counted: readonly Counted[]): Promise<void> {
    if (counted.length === 0) return;
    await this.#noteFolds(store, shelf, counted);
    const records = shelf.ground(counted).map((one) => one.record);
    if (records.length === 0) return;
    shelf.searching = false;
    shelf.sequence += 1;
    for (const session of shelf.sessions) session.push({ type: "records", phase: "live", sequence: shelf.sequence, records: records.map(copyRecord) });
  }
  /** Read out of each new fold which changes it holds, and note the pieces that stand for them. A small piece that came after its fold joins that fold's note at the next opening. */
  async #noteFolds(store: string, shelf: Shelf, counted: readonly Counted[], opening = false): Promise<void> {
    const grown = new Set<string>();
    for (const { word, record } of counted) {
      if (record.kind !== "fragment" || shelf.covered.has(word.name) || shelf.folds.has(word.name)) continue;
      const holds = new Set(readBundle(record.blob).changes.map((change) => change.hash)), over = new Set<string>();
      for (const id of holds) for (const ref of shelf.byHead.get(id) ?? []) { const { name } = shelf.words.get(ref)!; if (name !== word.name && !shelf.folds.has(name)) over.add(name); }
      for (const [name, fold] of shelf.folds) if ([...fold.holds].every((id) => holds.has(id))) { over.add(name); shelf.folds.delete(name); grown.delete(name); }
      shelf.folds.set(word.name, { holds, over }); grown.add(word.name);
    }
    if (opening) for (const { word, record } of counted) {
      if (record.kind === "fragment") continue;
      for (const [name, fold] of shelf.folds) if (fold.holds.has(record.id) && !fold.over.has(word.name)) { fold.over.add(word.name); grown.add(name); }
    }
    for (const name of grown) {
      const { holds, over } = shelf.folds.get(name)!;
      for (const piece of over) shelf.covered.add(piece);
      if (over.size > 0) await this.ports.folds.write(store, { name, over: [...over], holds: [...holds] });
    }
  }
  /** Stand a store's shelf. Where this call builds it, `first` takes every record that counts. */
  #shelf(store: string, first: Counted[] = []): Promise<Shelf> {
    let standing = this.#shelves.get(store);
    if (!standing) {
      standing = (async () => {
        const shelf = new Shelf(), locks = await this.#locksOf(store);
        for (const lock of [store, ...this.#handed.get(store) ?? []]) shelf.trusted.add(lock);
        if (!locks.includes(store)) shelf.trusted.delete(store);
        for (const lock of locks) { shelf.locks.add(lock); await this.trade.hold(lock); for (const name of await this.trade.names(lock)) shelf.under.set(name, lock); }
        const folds = (await this.ports.folds.read(store)).filter((fold) => shelf.under.has(fold.name));
        const read = async (name: string): Promise<void> => { const lock = shelf.under.get(name), piece = lock === undefined ? null : await this.ports.rest.read(lock, name); if (piece) first.push(...await this.#open(shelf, store, lock!, name, piece)); };
        for (const fold of folds) for (const name of fold.over) shelf.covered.add(name);
        for (const name of [...shelf.under.keys()]) if (!shelf.covered.has(name)) await read(name);
        // A fold that does not count covers nothing, so what it held opens after all; a fold among those gets the same look.
        const counting = new Set([...shelf.counted].map((ref) => shelf.words.get(ref)?.name)), left = new Set(folds);
        for (let looked = true; looked;) {
          looked = false;
          for (const fold of left) {
            if (shelf.covered.has(fold.name)) continue;
            left.delete(fold);
            if (counting.has(fold.name)) { shelf.folds.set(fold.name, { holds: new Set(fold.holds), over: new Set(fold.over) }); continue; }
            for (const name of fold.over) if (shelf.covered.delete(name)) { const from = first.length; await read(name); for (const { word } of first.slice(from)) counting.add(word.name); }
            looked = true;
          }
        }
        await this.#noteFolds(store, shelf, first, true);
        const stood = shelf.ground(first);
        first.length = 0; for (const one of stood) first.push(one);
        if (shelf.loose.size > 0) this.ports.fault(store, new Error(`words-wait: ${shelf.loose.size} here follow one that rests nowhere on this device`));
        return shelf;
      })();
      this.#shelves.set(store, standing);
      standing.catch(() => { this.#shelves.delete(store); });
    }
    return standing;
  }
  /** Open one piece onto its shelf; answers what counts because of it. A piece that refuses gets named and set by. */
  async #open(shelf: Shelf, store: string, lock: string, name: string, piece: Uint8Array): Promise<Counted[]> {
    shelf.under.set(name, lock);
    try {
      const word = await this.#read(store, lock, piece);
      if (word === null) { shelf.closed.add(name); return []; }
      shelf.closed.delete(name);
      if (word === "other") return [];
      const { seated, ...opened } = word, knew = isOpenGround(store) || shelf.trusted.has(lock);
      if (!knew && seated && await this.#vouches(store, word.by)) shelf.trusted.add(lock);
      const counted = shelf.take({ ...opened, lock, name }, seated && (knew || shelf.trusted.has(lock)));
      return !knew && shelf.trusted.has(lock) ? [...counted, ...await this.#recount(shelf)] : counted;
    } catch (error) {
      shelf.closed.delete(name); this.ports.fault(`${store}/${name}`, error);
      if (pieceName(piece) !== name) { shelf.under.delete(name); await this.trade.lost(lock, name); }
      return [];
    }
  }
  /** Read a lock's pieces onto a standing shelf. */
  async #readLock(shelf: Shelf, store: string, lock: string): Promise<Counted[]> {
    if (shelf.locks.has(lock)) return [];
    shelf.locks.add(lock); await this.trade.hold(lock);
    const counted: Counted[] = [];
    for (const name of await this.trade.names(lock)) { const piece = await this.ports.rest.read(lock, name); if (piece) counted.push(...await this.#open(shelf, store, lock, name, piece)); }
    return counted;
  }
  /** Count every waiting word whose lock counts and whose writer holds a seat there now. */
  async #recount(shelf: Shelf): Promise<Counted[]> {
    const counts: Counted[] = [], seated = new Map<string, boolean>();
    for (const word of [...shelf.words.values()]) {
      if (word.record === null || shelf.counted.has(word.ref) || !shelf.trusted.has(word.lock)) continue;
      const seat = `${word.lock}/${word.by}`;
      if (!seated.has(seat)) seated.set(seat, writes(await this.ports.hive.power(word.lock, word.by)));
      if (seated.get(seat)) counts.push(...shelf.count(word.ref));
    }
    return counts;
  }

  /**
   * What a peer has yet to hear: the key events, then the claims on the locks they prove. THE CLAIMS GET LISTED FIRST AND THE EVENTS READ
   * AFTER, so a lock born meanwhile waits whole for the next telling; a claim that came ahead of its events would find no seat and fall.
   * Nothing pauses between marking and answering, so two tellings to one peer leave in the order they marked.
   */
  async #newsFor(peer: string): Promise<Uint8Array | null> {
    if (this.ports.aside?.(peer)) return null;
    const claims: string[] = [];
    // A claim goes to whoever holds a seat on its lock, a relay too: the address says nothing to somebody without the words behind it.
    for (const [store, lock] of [...this.#locks].flatMap(([at, locks]) => [...locks].map((one) => [at, one] as const))) {
      if (this.#told.get(peer)?.has(`${store}/${lock}`) || !(await this.#shares(peer, lock))) continue;
      claims.push(`${store}/${lock}`);
      if (this.#beside.has(peer)) await this.carry(store);
    }
    const events = await this.ports.hive.eventsFor(peer), told = this.#told.get(peer) ?? new Set<string>(); this.#told.set(peer, told);
    const unheard = (mark: string): boolean => !told.has(mark) && !!told.add(mark);
    const fresh = [
      ...events.map((event) => kinded(EVENT, event)).filter((news) => unheard(sha256HexBytesSync(news))),
      ...claims.filter(unheard).map((claim) => kinded(CLAIM, hexToBytes(claim.replace("/", "")))),
    ];
    return fresh.length > 0 ? newsOf(fresh) : null;
  }
  async #hearNews(peer: string, news: readonly Uint8Array[]): Promise<void> {
    const told = this.#told.get(peer) ?? new Set<string>(); this.#told.set(peer, told);
    const events: Uint8Array[] = [], claims: [string, string][] = [];
    for (const one of news) {
      const bytes = one.subarray(1);
      if (one[0] === EVENT) { told.add(sha256HexBytesSync(one)); events.push(bytes); }
      else if (one[0] === CLAIM && bytes.length === 64) claims.push([hex(bytes.subarray(0, 32)), hex(bytes.subarray(32))]);
      else throw new Error("hive-news-malformed");
    }
    await this.ports.hive.hear(events);
    for (const [store, lock] of claims) {
      told.add(`${store}/${lock}`);
      if (!isOpenGround(store) && await this.ports.hive.power(lock, this.ports.hive.id) !== null) { await this.#claim(store, lock); if (this.#beside.has(peer)) await this.carry(store); this.ports.held?.(store); }
    }
    await this.news();
    for (const store of this.#shelves.keys()) void this.#turn(store, () => this.#tryAgain(store)).catch((error: unknown) => { this.ports.fault(store, error); });
    this.#greeted.add(peer); this.#spoke.clear();
    await this.trade.again();
    await this.#endSearches();
  }
  #hasSpoken(peer: string, lock: string): void {
    // In each document's own turn, so every piece the peer handed over first has already entered.
    for (const store of this.#guarded(lock)) void this.#turn(store, async () => {
      (this.#spoke.get(lock) ?? this.#spoke.set(lock, new Set()).get(lock)!).add(peer);
      const shelf = await this.#shelves.get(store);
      if (shelf) await this.#endSearch(store, shelf);
    }).catch((error: unknown) => { this.ports.fault(store, error); });
  }
  async #endSearches(): Promise<void> { for (const [store, standing] of this.#shelves) await this.#endSearch(store, await standing); }
  async #endSearch(store: string, shelf: Shelf): Promise<void> {
    if (!shelf.searching) return;
    for (const peer of this.trade.peers) {
      if (!this.#greeted.has(peer)) return;
      for (const lock of await this.#locksOf(store)) if (!this.#spoke.get(lock)?.has(peer) && await this.#shares(peer, lock)) return;
    }
    if (!shelf.searching) return;
    shelf.searching = false;
    this.#sayUncounted(store, shelf);
    for (const session of shelf.sessions) session.push({ type: "lookup-progress", state: "idle" });
  }
  /**
   * "NOTHING CAME" AND "IT CAME, AND NOBODY HERE SAID WHOSE LOCK IT RESTS UNDER" read alike to whoever waits for the document, so the
   * second gets said: how many words, and under which locks. One state speaks once.
   */
  #sayUncounted(store: string, shelf: Shelf): void {
    if (shelf.counted.size > 0 || shelf.words.size === 0) return;
    const words = [...shelf.words.values()], locks = [...new Set(words.map((word) => word.lock))].sort(), strange = locks.filter((lock) => !shelf.trusted.has(lock));
    const why = strange.length > 0 ? `nobody here said that ${strange.join(", ")} guards this document` : `whoever wrote them holds no seat on ${locks.join(", ")} here`;
    const said = `words-uncounted: ${words.length} rest here and none counts, since ${why}`;
    this.#uncounted.set(store, { shelf, why: strange.length > 0 ? "its words rest on this device, and nobody here has said whose lock guards them" : "its words rest on this device, and whoever wrote them holds no seat on its lock here" });
    if (shelf.said === said) return;
    shelf.said = said; this.ports.fault(store, new Error(said));
  }
  readonly #uncounted = new Map<string, { readonly shelf: Shelf; readonly why: string }>();
  /** Why none of the words resting here of a document count, for a person to read; null where one counts, or nothing rests here. */
  uncounted(store: string): string | null { const held = this.#uncounted.get(store); return held && held.shelf.counted.size === 0 ? held.why : null; }
  /** News came: a new lock may stand, closed pieces may open, and a waiting writer may hold a seat. */
  async #tryAgain(store: string): Promise<void> {
    const shelf = await this.#shelf(store), counts: Counted[] = [];
    for (const lock of this.#handed.get(store) ?? []) shelf.trusted.add(lock);
    for (const lock of await this.#locksOf(store)) { if (lock === store) shelf.trusted.add(lock); counts.push(...await this.#readLock(shelf, store, lock)); }
    for (const name of [...shelf.closed]) { const lock = shelf.under.get(name)!, piece = await this.ports.rest.read(lock, name); if (piece) counts.push(...await this.#open(shelf, store, lock, name, piece)); }
    for (const { record, lock, by } of shelf.words.values()) {
      if (record !== null && !shelf.trusted.has(lock) && writes(await this.ports.hive.power(lock, by)) && await this.#vouches(store, by)) shelf.trusted.add(lock);
    }
    counts.push(...await this.#recount(shelf));
    await this.#emit(store, shelf, counts);
  }
}
