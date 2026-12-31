/**
 * piece-trade — peers trade a store's sealed pieces by name until both hold the same ones.
 *
 * A piece carries sealed bytes, and its name hashes those bytes. So a relay that opens nothing trades exactly as a member does,
 * and no peer needs the document to know what another lacks.
 *
 * THE TALK. When a link opens, each side sends a SUM for every store both may hold: how many pieces, and one digest over their
 * names in any order. Equal sums end it. Where they differ, the side whose id sorts first sends its NAMES; the other GIVES what
 * the first lacks and WANTS what it lacks itself. After that each new piece goes to every linked peer the moment it rests.
 * The caller may also `tell` a peer NEWS, whole and uninterpreted here. One link delivers in order, so news told before a piece
 * arrives before it, and what `greet` answers leads everything a fresh link carries.
 *
 * The invariants:
 *   · A PIECE RESTS BEFORE ANYONE HEARS OF IT. `add` answers once the rest holds it, and only then does it travel.
 *   · A PIECE THAT DOES NOT HASH TO ITS NAME NEVER RESTS. A peer may withhold; it cannot swap.
 *   · A CUT LINK LOSES NOTHING. The next link opens on a sum again. No timer decides anything here.
 *   · THE CALLER RULES WHO SHARES WHAT. `may` answers for each peer, store and direction, at the moment of each act.
 *
 * EVERY SUM GETS AN ANSWER. A peer with nothing more to hand over says NONE: after its last piece, or at once, in the same words
 * whether it lacks the store, may not share it, or holds no more than the asker. So an asker learns when each peer has spoken, and
 * a stranger learns nothing.
 *
 * WHAT A PEER LACKS TRAVELS IN WAVES. One GIVE carries as many pieces as fit in {@link WAVE_BYTES}; they rest side by side and the
 * caller hears them together, so a document can take a week's words as one change. A piece larger than that travels alone.
 *
 * A PIECE HAS NO SIZE LIMIT; A MESSAGE HAS ONE. A piece past {@link PART_BYTES} crosses in parts, end to end, and rests only once
 * its last part came and the whole hashes to its name. A cut link drops the parts it had; the next link's sum asks again.
 *
 * A PIECE WHOSE BYTES MISS ITS NAME COUNTS AS LOST. Its reader says so ({@link PieceTrade.lost}); the name leaves this
 * store's sum, so the next peer who holds the piece gives it again, and the true bytes rest over the spoiled ones.
 *
 * GIVING NEVER HOLDS UP HEARING. A store leaves one wave at a time, each as the link has room, beside the peer's own turn. So two
 * vessels that both give much go on hearing each other, and neither holds a whole store in memory.
 *
 * What a watcher of the link still reads: store names, how many pieces, their sizes and when they pass.
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, hexToBytes, utf8Bytes } from "./crypto.js";
import { hiveFramed, hiveUnframed } from "./hive-rest.js";

export interface PieceRest {
  /** The names a store holds. */
  names(store: string): Promise<readonly string[]>;
  read(store: string, name: string): Promise<Uint8Array | null>;
  /** Answers once the piece rests durably. Writing a held piece again changes nothing, unless the bytes there miss its name. */
  write(store: string, name: string, piece: Uint8Array): Promise<void>;
  /** Where a write answered though the disk refused it: tries again, then answers why these stores' files (every store's, unnamed) still wait
   *  in memory, or null once none does. A rest whose write always lands or refuses names none. */
  waits?(stores?: readonly string[]): Promise<string | null>;
  /** Let every piece of one store go. */
  drop(store: string): Promise<void>;
}

/** One open link to one peer. It delivers in order while it stands; what a cut loses, the next link's sum finds. */
export interface PieceLink {
  readonly peer: string;
  send(message: Uint8Array): void;
  /** Settles once what was sent has left: whoever gives a store waits here between waves. A link that never fills names none. */
  room?(): Promise<void>;
  /** Set where this link rides another's: it speaks under `self`, trades the stores it `carries` alone, and says and hears no news. */
  readonly rides?: { readonly self: string; carries(store: string): boolean };
}
/** Which link a peer's words belong to: the peer's own, or one that rides beside it. */
const seatOf = (link: PieceLink): string => link.rides ? `${link.rides.self}>${link.peer}` : link.peer;

export interface NamedPiece { readonly name: string; readonly piece: Uint8Array }

export interface PieceTradePorts {
  readonly self: string;
  readonly rest: PieceRest;
  /** May this vessel `give` the peer this store's pieces, or `take` pieces for it from the peer? */
  may(peer: string, store: string, act: "give" | "take"): boolean | Promise<boolean>;
  /** Pieces another peer gave in one wave now rest here. */
  heard(store: string, pieces: readonly NamedPiece[]): void;
  /** The news a link carries first. `again` where the peer's newer link fell and this vessel goes back to one that still stands. */
  greet?(peer: string, again: boolean): Promise<Uint8Array | null>;
  /** A peer told news. The link's next message waits until this settles. */
  told?(peer: string, news: Uint8Array): Promise<void>;
  /** A peer has nothing more to hand over for this store now. */
  none?(peer: string, store: string): void;
  /** A message or an act failed; the link stands on. */
  fault(peer: string, error: unknown): void;
}

type Talk =
  | { readonly t: "sum"; readonly store: string; readonly count: number; readonly sum: string }
  | { readonly t: "names" | "want"; readonly store: string; readonly names: readonly string[] }
  | { readonly t: "give"; readonly store: string; readonly sizes: readonly number[] }
  | { readonly t: "part"; readonly store: string; readonly name: string; readonly size: number; readonly at: number }
  | { readonly t: "none"; readonly store: string }
  | { readonly t: "news"; readonly store: "" };

const HEX64 = /^[0-9a-f]{64}$/;
/** A wave stops growing once it holds this much. */
const WAVE_BYTES = 256 * 1024;
/** The most of one piece that one message carries: well under the link's own bound on a message. */
export const PART_BYTES = 4 * 1024 * 1024;
export const pieceName = (piece: Uint8Array): string => hex(sha256(piece));

/** The form's mark, header length (four bytes), header, then the bytes of a wave's pieces, or of news, end to end. */
function spoken(talk: Talk, ...parts: readonly Uint8Array[]): Uint8Array {
  const head = utf8Bytes(JSON.stringify(talk)), body = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 4 + head.length));
  new DataView(body.buffer).setUint32(0, head.length); body.set(head, 4);
  let at = 4 + head.length;
  for (const part of parts) { body.set(part, at); at += part.length; }
  return hiveFramed("talk", body);
}
const given = (store: string, pieces: readonly Uint8Array[]): Uint8Array => spoken({ t: "give", store, sizes: pieces.map((piece) => piece.length) }, ...pieces);
/** One piece in as many messages as its size asks for. */
function* inParts(store: string, piece: Uint8Array): Iterable<Uint8Array> {
  const name = pieceName(piece), size = piece.length;
  for (let at = 0; at < size; at += PART_BYTES) yield spoken({ t: "part", store, name, size, at }, piece.subarray(at, at + PART_BYTES));
}
function read(message: Uint8Array): { readonly talk: Talk; readonly bytes: Uint8Array } {
  const body = hiveUnframed("talk", message), malformed = (): never => { throw new Error("piece-talk-malformed"); };
  if (body.length < 4) malformed();
  const end = 4 + new DataView(body.buffer, body.byteOffset, body.byteLength).getUint32(0);
  if (end > body.length) malformed();
  const talk = JSON.parse(new TextDecoder().decode(body.subarray(4, end))) as Talk;
  if (typeof talk?.store !== "string") malformed();
  if (talk.t === "names" || talk.t === "want") { if (!Array.isArray(talk.names) || !talk.names.every((n) => typeof n === "string" && HEX64.test(n))) malformed(); }
  else if (talk.t === "sum") { if (!Number.isSafeInteger(talk.count) || !HEX64.test(talk.sum)) malformed(); }
  else if (talk.t === "give") { if (!Array.isArray(talk.sizes) || !talk.sizes.every((n) => Number.isSafeInteger(n) && n > 0) || talk.sizes.reduce((sum, n) => sum + n, end) !== body.length) malformed(); }
  else if (talk.t === "part") { if (!HEX64.test(talk.name) || !Number.isSafeInteger(talk.size) || !Number.isSafeInteger(talk.at) || talk.at < 0 || end === body.length || talk.at + body.length - end > talk.size) malformed(); }
  else if (talk.t !== "none" && talk.t !== "news") malformed();
  return { talk, bytes: body.slice(end) };
}

/** The store a peer's message speaks of; news names none. */
export const storeOfTalk = (message: Uint8Array): string => read(message).talk.store;

/** One store's names, and their digest: the names folded together by XOR, so a new name costs one step and order never counts. */
class Shelf {
  readonly names = new Set<string>();
  readonly #sum = new Uint8Array(32);
  add(name: string, again = false): boolean {
    if (this.names.has(name) && !again) return false;
    this.names.add(name);
    hexToBytes(name).forEach((byte, i) => { this.#sum[i]! ^= byte; });
    return true;
  }
  /** Folding a name in twice takes it out. */
  drop(name: string): boolean { if (!this.names.has(name)) return false; this.add(name, true); return this.names.delete(name); }
  get sum(): string { return hex(this.#sum); }
}

export class PieceTrade {
  readonly #shelves = new Map<string, Promise<Shelf>>();
  /** The link this vessel speaks to each peer over: the newest that stands. */
  readonly #links = new Map<string, PieceLink>();
  /** Every link that stands to each peer, oldest first: two vessels that each called the other keep two. */
  readonly #standing = new Map<string, Set<PieceLink>>();
  readonly #turns = new Map<string, Promise<void>>();
  readonly #fallen = new WeakSet<PieceLink>();
  /** The stores whose sum a link heard and has not yet answered. */
  readonly #unanswered = new WeakMap<PieceLink, Set<string>>();
  /** The large piece each link has begun: its parts so far, which come in order. */
  readonly #begun = new WeakMap<PieceLink, { readonly name: string; readonly parts: Uint8Array[]; at: number }>();
  /** What each link still gives, one store after another. */
  readonly #giving = new WeakMap<PieceLink, Promise<void>>();
  constructor(private readonly ports: PieceTradePorts) {}

  /** Take a store up: it now answers peers, and every linked peer who may share it hears its sum. */
  async hold(store: string): Promise<void> {
    await this.#shelf(store);
    await Promise.all([...this.#links.values()].map((link) => this.#sayUnder(link, store)));
  }

  /** Rest a piece of this vessel's own, then hand it to every linked peer who may hold it. */
  async add(store: string, piece: Uint8Array): Promise<string> {
    const name = pieceName(piece);
    if (await this.#rest(store, name, piece)) await this.#pass(store, [piece], null);
    return name;
  }

  /**
   * A link opened. This vessel speaks to a peer over the newest one and hears it over each that stands, since the two ends of two
   * calls may take them up in either order. What the peer says meanwhile waits its turn behind this.
   */
  open(link: PieceLink): Promise<void> { return this.#take(link, false); }
  #take(link: PieceLink, again: boolean): Promise<void> {
    return this.#inTurn(link, async () => {
      if (this.#fallen.has(link)) return;
      const news = link.rides ? null : await this.ports.greet?.(link.peer, again) ?? null, seat = seatOf(link);
      if (this.#fallen.has(link)) return;
      this.#links.set(seat, link);
      this.#standing.set(seat, (this.#standing.get(seat) ?? new Set()).add(link));
      if (news !== null) this.#send(link, spoken({ t: "news", store: "" }, news));
      for (const store of this.#shelves.keys()) await this.#sayUnder(link, store);
    });
  }
  /** Say every sum to every link once more: who may share a store changed. */
  async again(): Promise<void> { for (const link of [...this.#links.values()]) for (const store of this.#shelves.keys()) await this.#sayUnder(link, store); }
  /** The peers a link of their own stands to now. */
  get peers(): readonly string[] { return [...this.#links.values()].filter((link) => !link.rides).map((link) => link.peer); }
  /** Hand one linked peer news. */
  tell(peer: string, news: Uint8Array): void { const link = this.#links.get(peer); if (link) this.#send(link, spoken({ t: "news", store: "" }, news)); }

  /** What rests under this name reads as something else: count it as not held, and ask every linked peer for it. */
  async lost(store: string, name: string): Promise<void> {
    if ((await this.#shelf(store)).drop(name)) for (const link of [...this.#links.values()]) await this.#sayUnder(link, store);
  }
  names(store: string): Promise<ReadonlySet<string>> { return this.#shelf(store).then((shelf) => shelf.names); }
  /** Let a store go from this vessel, pieces and all. A peer keeps its own. */
  async drop(store: string): Promise<void> { this.#shelves.delete(store); await this.ports.rest.drop(store); }

  /** A link fell. Where an older one to the same peer still stands, this vessel speaks over that from now on. */
  shut(link: PieceLink): void {
    const seat = seatOf(link), standing = this.#standing.get(seat);
    this.#fallen.add(link); standing?.delete(link);
    if (standing?.size === 0) this.#standing.delete(seat);
    if (this.#links.get(seat) !== link) return;
    this.#links.delete(seat);
    const older = [...standing ?? []].at(-1);
    if (older) void this.#take(older, true);
  }

  /** This vessel leaves: every link counts as fallen, and nothing goes back to an older one. */
  close(): void { for (const links of this.#standing.values()) for (const link of links) this.#fallen.add(link); this.#standing.clear(); this.#links.clear(); }

  /** A message came over `link`. One peer's messages take their turns; a message off a fallen link falls. */
  hear(link: PieceLink, message: Uint8Array): Promise<void> {
    return this.#inTurn(link, async () => { if (this.#standing.get(seatOf(link))?.has(link)) await this.#answer(link, message); });
  }
  #inTurn(link: PieceLink, run: () => Promise<void>): Promise<void> {
    const seat = seatOf(link), turn = (this.#turns.get(seat) ?? Promise.resolve()).then(run).catch((error: unknown) => { this.ports.fault(link.peer, error); });
    this.#turns.set(seat, turn);
    return turn;
  }
  /** May this link give or take a store? One that rides another carries its own stores alone. */
  async #may(link: PieceLink, store: string, act: "give" | "take"): Promise<boolean> { return (link.rides?.carries(store) ?? true) && await this.ports.may(link.peer, store, act); }

  async #answer(link: PieceLink, message: Uint8Array): Promise<void> {
    const { talk, bytes } = read(message), { store } = talk;
    if (talk.t === "news") { if (!link.rides) await this.ports.told?.(link.peer, bytes); return; }
    if (talk.t === "none" || talk.t === "names") this.#unanswered.get(link)?.delete(store);
    if (talk.t === "none") { this.ports.none?.(link.peer, store); return; }
    const held = this.#shelves.get(store), none = (): void => { if (talk.t === "sum") link.send(spoken({ t: "none", store })); };
    if (held === undefined) { none(); return; }
    const shelf = await held;
    if (talk.t === "give" || talk.t === "part") {
      if (!(await this.#may(link, store, "take"))) return;
      let given = bytes, at = 0;
      const sizes = talk.t === "give" ? talk.sizes : [talk.size];
      if (talk.t === "part") {
        const whole = this.#joined(link, talk, bytes);
        if (whole === null) return;
        given = whole;
      }
      const pieces = sizes.map((size) => { const piece = given.slice(at, at += size); return { name: pieceName(piece), piece }; });
      const rested = await Promise.allSettled(pieces.map(({ name, piece }) => this.#rest(store, name, piece)));
      const fresh = pieces.filter((_, i) => { const one = rested[i]!; if (one.status === "rejected") this.ports.fault(link.peer, one.reason); return one.status === "fulfilled" && one.value; });
      if (fresh.length === 0) return;
      this.ports.heard(store, fresh);
      await this.#pass(store, fresh.map(({ piece }) => piece), seatOf(link));
      return;
    }
    if (!(await this.#may(link, store, "give"))) { none(); return; }
    if (talk.t === "sum") {
      const alike = talk.count === shelf.names.size && talk.sum === shelf.sum;
      if (alike || shelf.names.size === 0) none();
      if (alike) return;
      // One of the two names its pieces, so each crosses once. The other says its sum where the peer holds none of it to answer:
      // a peer that takes a store up late never kept the sum it heard before.
      if ((link.rides?.self ?? this.ports.self) < link.peer) link.send(spoken({ t: "names", store, names: [...shelf.names] }));
      else if (this.#unanswered.get(link)?.has(store) !== true) await this.#sayUnder(link, store);
      return;
    }
    if (talk.t !== "names" && talk.t !== "want") return;
    const theirs = new Set(talk.names);
    if (talk.t === "names") {
      const lacking = [...theirs].filter((name) => !shelf.names.has(name));
      if (lacking.length > 0) link.send(spoken({ t: "want", store, names: lacking }));
      else this.ports.none?.(link.peer, store);
    }
    const names = [...shelf.names].filter((name) => theirs.has(name) === (talk.t === "want"));
    this.#giving.set(link, (this.#giving.get(link) ?? Promise.resolve()).then(() => this.#give(link, store, names)).catch((error: unknown) => { this.ports.fault(link.peer, error); }));
  }

  /** Hand these pieces over, a wave at a time, then say none stand left. A link that fell takes no more. */
  async #give(link: PieceLink, store: string, names: readonly string[]): Promise<void> {
    let wave: Uint8Array[] = [], weight = 0;
    const send = async (message: Uint8Array): Promise<void> => { link.send(message); await link.room?.(); };
    const sendWave = async (): Promise<void> => { const full = wave; wave = []; weight = 0; if (full.length > 0) await send(given(store, full)); };
    for (const name of names) {
      if (this.#fallen.has(link)) return;
      const own = await this.ports.rest.read(store, name);
      if (own === null) continue;
      if (own.length > PART_BYTES) { for (const part of inParts(store, own)) await send(part); continue; }
      if (weight + own.length > WAVE_BYTES) await sendWave();
      wave.push(own); weight += own.length;
    }
    await sendWave();
    link.send(spoken({ t: "none", store }));
  }

  /** Take one part of a large piece; answers the piece once whole and true to its name. */
  #joined(link: PieceLink, talk: { readonly name: string; readonly size: number; readonly at: number }, bytes: Uint8Array): Uint8Array | null {
    let begun = this.#begun.get(link);
    if (talk.at === 0) { begun = { name: talk.name, parts: [], at: 0 }; this.#begun.set(link, begun); }
    if (begun === undefined || begun.name !== talk.name || begun.at !== talk.at) { this.#begun.delete(link); throw new Error("piece-part-out-of-turn"); }
    begun.parts.push(bytes); begun.at += bytes.length;
    if (begun.at < talk.size) return null;
    this.#begun.delete(link);
    const whole = new Uint8Array(talk.size);
    let at = 0;
    for (const part of begun.parts) { whole.set(part, at); at += part.length; }
    if (pieceName(whole) !== talk.name) throw new Error("piece-part-untrue: the parts do not hash to the name they came under");
    return whole;
  }

  #shelf(store: string): Promise<Shelf> {
    let shelf = this.#shelves.get(store);
    if (shelf === undefined) {
      shelf = this.ports.rest.names(store).then((names) => { const at = new Shelf(); for (const name of names) at.add(name); return at; });
      this.#shelves.set(store, shelf);
      shelf.catch(() => { this.#shelves.delete(store); });
    }
    return shelf;
  }
  /** Answers whether the piece came new. */
  async #rest(store: string, name: string, piece: Uint8Array): Promise<boolean> {
    const shelf = await this.#shelf(store);
    if (shelf.names.has(name)) return false;
    await this.ports.rest.write(store, name, piece);
    return shelf.add(name);
  }
  async #pass(store: string, pieces: readonly Uint8Array[], from: string | null): Promise<void> {
    const small = pieces.filter((piece) => piece.length <= PART_BYTES), large = pieces.filter((piece) => piece.length > PART_BYTES);
    for (const link of [...this.#links.values()]) {
      if (seatOf(link) === from || !(await this.#may(link, store, "give"))) continue;
      if (small.length > 0) this.#send(link, given(store, small));
      for (const piece of large) for (const part of inParts(store, piece)) this.#send(link, part);
    }
  }
  async #sayUnder(link: PieceLink, store: string): Promise<void> {
    if (!(await this.#may(link, store, "give"))) return;
    const shelf = await this.#shelf(store), waiting = this.#unanswered.get(link) ?? new Set<string>();
    this.#unanswered.set(link, waiting.add(store));
    this.#send(link, spoken({ t: "sum", store, count: shelf.names.size, sum: shelf.sum }));
  }
  #send(link: PieceLink, message: Uint8Array): void {
    try { link.send(message); } catch (error) { this.ports.fault(link.peer, error); }
  }
}

