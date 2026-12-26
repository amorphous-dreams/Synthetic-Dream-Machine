/**
 * hive-backend — the storage and the sync beneath automerge-repo 3: every record rests and travels as one sealed piece.
 *
 * Repo keeps the documents. It hands this module finished records (one change, or many folded into one) and reads records back.
 * Each record gets the writer's signature and the store's seal (`hive`), rests under the hash of its sealed bytes, and travels by
 * name (`piece-trade`). A member, a relay and a phone all run this one module over their own three ports.
 *
 * A DOCUMENT'S ADDRESS IS ITS KEY DOCUMENT'S ID, so no table joins the two.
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
 * A SEARCH ENDS WHEN THE LAST LINKED PEER HAS SPOKEN: it greeted this link with its key news, and then said it has
 * nothing more, or it holds no seat on the store and so never gets asked. A cut link ends its own part. No clock ends a search, and an
 * ended one means "not yet": a piece that comes later still enters the document.
 *
 * OPEN GROUND NAMES ITSELF. A key document's id fills 32 bytes; an address computed from a name fills 16, and the library writes
 * the other half as zeros. So the address alone says that no key guards a store, and no table can disagree with it. A public
 * board stands there: its pieces rest unsealed, every word counts, and the board's own reader judges each entry by its signature.
 * The vessel names the boards it serves (`serves`); any other open address refuses here, so a private document that still
 * computes its address fails out loud before it rests in the clear.
 *
 * A RELAY OPENS NOTHING. It `carry`s a store: rests its pieces, answers for them, and hands key news on.
 */
import { BackendError, copyRecord, isZeroSuffixed, readBundle, sedimentreeId, type RecordBatch, type DocumentBackend, type DocumentAddress, type DocumentRecord, type DocumentSession } from "@lararium/mesh/document-backend";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { hiveFramed, hiveUnframed } from "@lararium/mesh/hive-rest";
import { PieceTrade, type PieceLink, type PieceRest } from "@lararium/mesh/piece-trade";
import type { Hive, Opened, Sealed } from "./hive.js";
import { RecordSession as Session } from "@lararium/mesh/record-session";

/** One fold: the pieces it holds by name, and the changes it holds by hash, as this vessel read them out of it. */
export interface Fold { readonly name: string; readonly over: readonly string[]; readonly holds: readonly string[] }
/** This vessel's own notes on folds, one store at a time. */
export interface FoldNotes { read(store: string): Promise<readonly Fold[]>; write(store: string, fold: Fold): Promise<void>; drop(store: string): Promise<void> }

export interface HiveBackendPorts {
  readonly hive: Hive;
  readonly rest: PieceRest;
  readonly folds: FoldNotes;
  /** The circle a new document belongs to; without one it belongs to this hive alone. */
  readonly circle?: string;
  /** Does this vessel serve the public board at this open address? Without this port it serves none. */
  serves?(store: string): boolean;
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
/** One name per exact record, so the same record stored twice rests once. */
const markOf = (record: DocumentRecord): string => sha256HexBytesSync(packed(record));
const headOf = (record: DocumentRecord): string => record.kind === "commit" ? record.id : record.head;
const priorsOf = (record: DocumentRecord): readonly string[] => record.kind === "commit" ? record.parents : record.boundary;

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

/** No key guards this address: its second half stands empty. */
export const isOpenGround = (store: string): boolean => isZeroSuffixed(store as DocumentAddress);

interface Word { readonly ref: string; readonly name: string; readonly after: readonly string[]; readonly by: string; record: DocumentRecord | null }

/** A word whose record just came to count. */
interface Counted { readonly word: Word; readonly record: DocumentRecord }

/** What one open store holds in memory: which word stands for which record, never the bytes of a record already handed over. */
class Shelf {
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
  sequence = 0;
  /** A session still waits to hear whether any peer holds this store. */
  searching = false;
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
  #toldAt = -1;
  #closed = false;

  constructor(private readonly ports: HiveBackendPorts) {
    const { hive, rest } = ports;
    this.trade = new PieceTrade({
      self: hive.id, rest,
      may: (peer, store) => this.#shares(peer, store),
      heard: (store, pieces) => {
        // One wave enters as one change: each change copies the document's whole list of entries.
        if (this.#shelves.has(store)) void this.#turn(store, async () => {
          const shelf = await this.#shelf(store), counted: Counted[] = [];
          for (const { name, piece } of pieces) counted.push(...await this.#open(shelf, store, name, piece));
          await this.#emit(store, shelf, counted);
        }).catch((error: unknown) => { ports.fault(store, error); });
      },
      none: (peer, store) => { this.#hasSpoken(peer, store); },
      greet: async (peer) => { this.#told.set(peer, new Set()); this.#greeted.delete(peer); return await this.#newsFor(peer) ?? new Uint8Array(0); },
      told: (peer, news) => this.#hearNews(peer, eventsOf(news)),
      fault: ports.fault,
    });
  }

  /** A link to a peer opened, its other end already proven to hold that key. */
  link(link: PieceLink): Promise<void> { return this.trade.open(link); }
  /** The link fell. */
  async unlink(link: PieceLink): Promise<void> { this.trade.shut(link); await this.#endSearches(); }
  /** Hold a store's pieces and answer for them, opening none. */
  carry(store: string): Promise<void> { return this.trade.hold(store); }
  /** Whether this backend's own hive may read a store, or serves the public board at its address. */
  async holds(store: string): Promise<boolean> {
    if (isOpenGround(store)) return this.ports.serves?.(store) === true;
    const power = await this.ports.hive.power(store, this.ports.hive.id);
    return power !== null && power !== "relay";
  }
  /** Tell every linked peer what moved. A caller runs it after seating or unseating somebody. */
  async news(): Promise<void> {
    if (this.#toldAt === this.ports.hive.moves) return;
    this.#toldAt = this.ports.hive.moves;
    for (const peer of this.trade.peers) { const news = await this.#newsFor(peer); if (news) this.trade.tell(peer, news); }
  }

  async create(records: RecordBatch, options: { documentId?: DocumentAddress } = {}): Promise<DocumentAddress> {
    this.#standing("create");
    if (options.documentId !== undefined && !isOpenGround(options.documentId)) throw new BackendError("create", "unsupported", "a keyed document takes its key document's id as its address");
    if (records.length === 0) throw new BackendError("create", "invalid-record", "Initial history is empty");
    const own = records.map(copyRecord), id = options.documentId ?? sedimentreeId(await this.ports.hive.storeBorn(this.ports.circle));
    await this.news();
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
        if (!word || shelf.covered.has(word.name)) continue;
        const piece = await this.ports.rest.read(id, word.name), opened = piece && await this.#read(id, piece);
        if (opened) records.push(unpacked(opened.plain));
      }
      if (records.length > 0) session.push({ type: "records", phase: "initial", sequence: shelf.sequence, records });
      session.push({ type: "local-load-complete" });
      if (records.length === 0) { shelf.searching = true; session.push({ type: "lookup-progress", state: "searching" }); }
      shelf.sessions.add(session);
      await this.#endSearch(id, shelf);
    }).catch((cause: unknown) => { this.ports.fault(id, cause); session.push({ type: "failure", sequence: 0, error: new BackendError("open", "io", "The store did not open", false, { cause }) }); });
    return session;
  }

  store(id: DocumentAddress, batch: RecordBatch): Promise<void> {
    try { this.#standing("store"); this.#served("store", id); } catch (error) { return Promise.reject(error as Error); }
    const own = batch.map(copyRecord);
    return this.#turn(id, async () => {
      const shelf = await this.#shelf(id);
      for (const record of own) {
        if (shelf.marks.has(markOf(record))) continue;
        const after: Sealed[] = [];
        for (const prior of priorsOf(record)) for (const ref of shelf.byHead.get(prior) ?? []) {
          const bytes = shelf.counted.has(ref) ? await this.ports.rest.read(id, shelf.words.get(ref)!.name) : null;
          if (bytes) { after.push({ ref, bytes }); break; }
        }
        const sealed = isOpenGround(id) ? plainWord(record) : await this.ports.hive.seal(id, packed(record), after);
        await this.news();
        const name = await this.trade.add(id, sealed.bytes);
        await this.#emit(id, shelf, shelf.take({ ref: sealed.ref, name, after: after.map((prior) => prior.ref), by: this.ports.hive.id, record }, true));
      }
    });
  }

  async flush(ids?: readonly DocumentAddress[]): Promise<void> {
    this.#standing("flush");
    const ends = await Promise.allSettled(ids ? ids.map((id) => this.#turns.get(id)) : [...this.#turns.values()]);
    const failed = ends.flatMap((end) => end.status === "rejected" ? [end.reason as unknown] : []);
    if (failed.length > 0) throw new AggregateError(failed, "Accepted persistence attempts failed");
  }
  deleteLocal(id: DocumentAddress): Promise<void> {
    try { this.#standing("delete"); } catch (error) { return Promise.reject(error as Error); }
    return this.#turn(id, async () => {
      const shelf = await this.#shelves.get(id);
      this.#shelves.delete(id);
      await this.trade.drop(id); await this.ports.folds.drop(id);
      if (shelf) for (const session of [...shelf.sessions]) session.end({ type: "deleted", sequence: shelf.sequence + 1 });
    });
  }
  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    await Promise.allSettled([...this.#turns.values()]);
    for (const standing of this.#shelves.values()) for (const session of [...(await standing).sessions]) session.end();
    this.#shelves.clear();
  }

  #standing(operation: "create" | "open" | "store" | "flush" | "delete"): void { if (this.#closed) throw new BackendError(operation, "closed", "Backend is closed"); }
  /** An open address stands only where this vessel serves the board there. */
  #served(operation: "open" | "store", store: string): void {
    if (isOpenGround(store) && this.ports.serves?.(store) !== true) throw new BackendError(operation, "unsupported", `no key guards ${store}, and this vessel serves no public board there`);
  }
  async #shares(peer: string, store: string): Promise<boolean> {
    return isOpenGround(store) ? this.ports.serves?.(store) === true : await this.ports.hive.power(store, peer) !== null;
  }
  async #read(store: string, piece: Uint8Array): Promise<Opened | null> {
    return isOpenGround(store) ? { ref: sha256HexBytesSync(piece), after: [], by: "", plain: hiveUnframed(piece, "a public word"), seated: true } : this.ports.hive.open(store, piece);
  }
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
    const records = counted.map((one) => one.record);
    shelf.searching = false;
    shelf.sequence += 1;
    for (const session of shelf.sessions) session.push({ type: "records", phase: "live", sequence: shelf.sequence, records: records.map(copyRecord) });
    await this.#noteFolds(store, shelf, counted);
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
        const shelf = new Shelf();
        await this.trade.hold(store);
        const names = await this.trade.names(store), folds = (await this.ports.folds.read(store)).filter((fold) => names.has(fold.name));
        const read = async (name: string): Promise<void> => { const piece = await this.ports.rest.read(store, name); if (piece) first.push(...await this.#open(shelf, store, name, piece)); };
        for (const fold of folds) for (const name of fold.over) shelf.covered.add(name);
        for (const name of [...names]) if (!shelf.covered.has(name)) await read(name);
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
        return shelf;
      })();
      this.#shelves.set(store, standing);
      standing.catch(() => { this.#shelves.delete(store); });
    }
    return standing;
  }
  /** Open one piece onto its shelf; answers what counts because of it. A piece that refuses gets named and set by. */
  async #open(shelf: Shelf, store: string, name: string, piece: Uint8Array): Promise<Counted[]> {
    try {
      const opened = await this.#read(store, piece);
      if (opened === null) { shelf.closed.add(name); return []; }
      shelf.closed.delete(name);
      return shelf.take({ ref: opened.ref, name, after: opened.after, by: opened.by, record: unpacked(opened.plain) }, opened.seated);
    } catch (error) { shelf.closed.delete(name); this.ports.fault(`${store}/${name}`, error); return []; }
  }

  async #newsFor(peer: string): Promise<Uint8Array | null> {
    const told = this.#told.get(peer) ?? new Set<string>(); this.#told.set(peer, told);
    const fresh = (await this.ports.hive.eventsFor(peer)).filter((event) => { const mark = sha256HexBytesSync(event); return !told.has(mark) && told.add(mark); });
    return fresh.length > 0 ? newsOf(fresh) : null;
  }
  async #hearNews(peer: string, events: readonly Uint8Array[]): Promise<void> {
    const told = this.#told.get(peer) ?? new Set<string>(); this.#told.set(peer, told);
    for (const event of events) told.add(sha256HexBytesSync(event));
    await this.ports.hive.hear(events);
    await this.news();
    for (const store of this.#shelves.keys()) void this.#turn(store, () => this.#tryAgain(store)).catch((error: unknown) => { this.ports.fault(store, error); });
    this.#greeted.add(peer); this.#spoke.clear();
    await this.trade.again();
    await this.#endSearches();
  }
  #hasSpoken(peer: string, store: string): void {
    // In the store's own turn, so every piece the peer handed over first has already entered.
    void this.#turn(store, async () => {
      (this.#spoke.get(store) ?? this.#spoke.set(store, new Set()).get(store)!).add(peer);
      const shelf = await this.#shelves.get(store);
      if (shelf) await this.#endSearch(store, shelf);
    }).catch((error: unknown) => { this.ports.fault(store, error); });
  }
  async #endSearches(): Promise<void> { for (const [store, standing] of this.#shelves) await this.#endSearch(store, await standing); }
  async #endSearch(store: string, shelf: Shelf): Promise<void> {
    if (!shelf.searching) return;
    for (const peer of this.trade.peers) {
      if (!this.#greeted.has(peer)) return;
      if (!this.#spoke.get(store)?.has(peer) && await this.#shares(peer, store)) return;
    }
    if (!shelf.searching) return;
    shelf.searching = false;
    for (const session of shelf.sessions) session.push({ type: "lookup-progress", state: "idle" });
  }
  /** News came: closed pieces may open now, and a waiting writer may hold a seat. */
  async #tryAgain(store: string): Promise<void> {
    const shelf = await this.#shelf(store), counts: Counted[] = [];
    for (const name of [...shelf.closed]) { const piece = await this.ports.rest.read(store, name); if (piece) counts.push(...await this.#open(shelf, store, name, piece)); }
    const seated = new Map<string, boolean>();
    for (const word of [...shelf.words.values()]) {
      if (word.record === null || shelf.counted.has(word.ref)) continue;
      if (!seated.has(word.by)) { const power = await this.ports.hive.power(store, word.by); seated.set(word.by, power === "edit" || power === "admin"); }
      if (seated.get(word.by)) counts.push(...shelf.count(word.ref));
    }
    await this.#emit(store, shelf, counts);
  }
}
