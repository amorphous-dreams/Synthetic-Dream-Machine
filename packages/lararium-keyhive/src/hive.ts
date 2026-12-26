/**
 * hive — one person's keys on one vessel, the same on every vessel.
 *
 * A vessel hands in two ports and nothing else: the SEED (which may wait on a person's act) and the REST (one sealed archive,
 * swapped whole). The hive reads no disk, no clock and no platform.
 *
 * ONE STORE, ONE KEY DOCUMENT. A key document belongs to one store and takes its id at the store's birth; the caller keeps that
 * id beside the store. Two stores that share an address hold two key documents.
 *
 * AN ACT THAT MOVES A KEY ANSWERS ONLY ONCE ITS ARCHIVE RESTS. The events of a vessel's own key act carry no secret, so an
 * earlier archive and every event since open nothing sealed after it. A plain seal moves no key and saves nothing. What a peer
 * handed over, a peer can hand over again. So one archive holds the whole, and no event log stands beside it.
 *
 * PEERS TRADE WHAT THEY SHARE. `eventsFor` answers what one peer may hold; `hear` takes such a bundle in any order, twice or
 * late, and answers how many events still wait on another.
 */
import * as KH from "@keyhive/keyhive/slim";
import { hex, hexToBytes, utf8Bytes, webDigest } from "@lararium/mesh/crypto";
import { ensureKeyhiveWasm } from "./keyhive-wasm.js";

/** Where the one archive rests. `swap` writes the new one whole, then points at it: a stop between leaves the prior one. It answers once durable. */
export interface HiveRest {
  read(): Promise<Uint8Array | null>;
  swap(archive: Uint8Array): Promise<void>;
}

export interface HivePorts {
  /** The face's 32-byte seed. It may wait on a person's act. The hive wipes the copy it takes. */
  seed(): Promise<Uint8Array>;
  readonly rest: HiveRest;
}

/** `relay` carries a store's bytes and opens none; the others include what stands before them. */
export type HivePower = "relay" | "read" | "edit" | "admin";

/** A word sealed for a store: the ciphertext and the reference it sealed under. */
export interface Sealed { readonly ref: string; readonly bytes: Uint8Array }

const bare = (id: string): string => id.replace(/^0x/i, "").toLowerCase();
const idOf = (id: { toString(): string }): string => bare(id.toString());

export class Hive {
  #gate: Promise<void> = Promise.resolve();
  #shut = false;

  private constructor(private readonly kh: KH.Keyhive, private readonly rest: HiveRest, private readonly heard: { moved: boolean }) {}

  static async open(ports: HivePorts): Promise<Hive> {
    ensureKeyhiveWasm();
    const seed = Uint8Array.from(await ports.seed());
    const heard = { moved: false };
    let kh: KH.Keyhive;
    try {
      const signer = KH.Signer.memorySignerFromBytes(seed), store = KH.CiphertextStore.newInMemory(), onEvent = (): void => { heard.moved = true; };
      const archive = await ports.rest.read();
      kh = archive === null ? await KH.Keyhive.init(signer, store, onEvent) : await new KH.Archive(archive).tryToKeyhive(store, signer, onEvent);
    } finally { seed.fill(0); }
    const hive = new Hive(kh, ports.rest, heard);
    // A first hive rests before it answers: the card it hands out holds a secret that lives in the archive alone.
    if (await ports.rest.read() === null) await hive.#act(async () => { await kh.contactCard(); heard.moved = true; });
    return hive;
  }

  get id(): string { return idOf(this.kh.whoami); }

  /** Acts run one at a time, and an act that moved a key rests the archive before it answers. */
  #act<T>(run: () => Promise<T>): Promise<T> {
    const turn = this.#gate.then(async () => {
      if (this.#shut) throw new Error("hive-shut: this hive closed; open it again from its rest");
      const answer = await run();
      if (this.heard.moved) { await this.rest.swap((await this.kh.toArchive()).toBytes()); this.heard.moved = false; }
      return answer;
    });
    this.#gate = turn.then(() => {}, () => {});
    return turn;
  }

  card(): Promise<Uint8Array> { return this.#act(async () => (await this.kh.getExistingContactCard()).toBytes()); }
  meet(card: Uint8Array): Promise<string> {
    return this.#act(async () => { const id = await this.kh.receiveContactCard(KH.ContactCard.fromBytes(card)); this.heard.moved = true; return idOf(id); });
  }

  /** Mint one store's key document, held by this hive. */
  storeBorn(): Promise<string> {
    return this.#act(async () => idOf(await this.kh.generateDocument([], new KH.ChangeId(crypto.getRandomValues(new Uint8Array(32))), [])));
  }
  seat(store: string, who: string, power: HivePower): Promise<void> {
    return this.#act(async () => { await this.kh.addMember(this.#person(who), this.#membered(store), KH.Power.tryFromString(power)!); });
  }
  /** End `who`'s seat. Every other member keeps theirs. */
  unseat(store: string, who: string): Promise<void> {
    return this.#act(async () => { await this.kh.revokeMember(this.#person(who), true, this.#membered(store)); });
  }

  /**
   * Seal one word for a store. `after` hands over the sealed words it follows, so a reader of this one can walk back to them. A
   * hive stood again holds no key for a word sealed since its archive, so it opens that word first and learns the key anew.
   */
  seal(store: string, plain: Uint8Array, after: readonly Sealed[] = []): Promise<Sealed> {
    return this.#act(async () => {
      const doc = this.#doc(store), at = (sealed: Sealed): KH.ChangeId => new KH.ChangeId(hexToBytes(sealed.ref));
      for (const prior of after) if (!(await this.kh.hasKeyFor(doc, at(prior)))) await this.kh.tryDecrypt(doc, KH.Encrypted.fromBytes(prior.bytes));
      const ref = await webDigest("SHA-256", new Uint8Array([...utf8Bytes(`${store}\n${after.map((prior) => prior.ref).join("\n")}\n`), ...plain]));
      const out = await this.kh.tryEncrypt(doc, new KH.ChangeId(ref), after.map(at), plain);
      return { ref: hex(ref), bytes: out.encryptedContent().toBytes() };
    });
  }
  /** The word, or null where this hive holds no key for it. */
  open(store: string, sealed: Uint8Array): Promise<Uint8Array | null> {
    return this.#act(async () => {
      if (!(await this.kh.hasDocument(this.#doc(store)))) return null;
      try { return await this.kh.tryDecrypt(this.#doc(store), KH.Encrypted.fromBytes(sealed)); }
      catch (error) { if (/key not found/i.test(String((error as Error)?.message ?? error))) return null; throw error; }
    });
  }

  /** What `who` may hold of what this hive knows. */
  eventsFor(who: string): Promise<Uint8Array[]> {
    return this.#act(async () => [...(await this.kh.eventsForAgent(await this.kh.getPrincipal(this.#person(who)))).values()] as Uint8Array[]);
  }
  hear(events: readonly Uint8Array[]): Promise<number> {
    return this.#act(async () => { const waiting = await this.kh.ingestEventsBytes([...events]); this.heard.moved ||= events.length > 0; return waiting.length; });
  }

  async close(): Promise<void> {
    await this.#gate;
    if (this.#shut) return;
    this.#shut = true;
    this.kh.free();
  }

  #person(id: string): KH.Identifier { return new KH.Identifier(hexToBytes(bare(id))); }
  #doc(id: string): KH.DocumentId { return new KH.DocumentId(hexToBytes(bare(id))); }
  #membered(store: string): KH.MemberedId { return KH.MemberedId.document(this.#doc(store)); }
}
