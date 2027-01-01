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
 * A CIRCLE HOLDS ITS STORES, AND NO DEVICE HOLDS ONE. A circle groups one face's devices. Keyhive seats whoever mints a key
 * document on it for good, past any circle, so a store born to a circle drops that seat at once: a device that leaves the circle
 * leaves every store with it.
 *
 * A COLD KEY FOUNDS EVERY CIRCLE AND THEN RESTS ON A CARD. It seats the first device with `edit` and closes. A device with
 * `edit` mints stores, seals, opens and invites the next device; Keyhive refuses it when it removes a member or gives `admin`.
 * So a stolen device takes nothing over. The cold key wakes from its seed alone to end a seat, and the guests of that seat fall
 * with it, except those it vouches for by name first.
 *
 * WHAT RESTS AND WHAT TRAVELS BOTH NAME THEIR FORMAT. The archive holds secrets, so it rests sealed under a key grown from the
 * hive's own seed. The archive and every sealed word open on one format byte; a hive that meets a byte it does not know refuses
 * it by name and changes nothing, so a later build can carry an older rest forward.
 *
 * THE SEAL HIDES A WORD AND PROVES NO WRITER. Anyone who may read a store can seal for it, and so can a member since removed. So
 * the writer signs each word inside its seal, over the store, the reference, the references it follows and the word itself.
 *
 * A WORD COUNTS WHERE ITS WRITER HOLDS `edit` NOW, OR WHERE A WORD THAT COUNTS FOLLOWS IT (`countedWords`). A removal so needs no
 * list of what stood: whoever still holds a seat writes on after the honest words and thereby keeps them, a removed writer's late
 * words find nobody to follow them, and a cold key woken from its seed alone can end a seat though it reads no store.
 *
 * A WORD'S REFERENCE SAYS NOTHING OF THE WORD. It stands in clear beside the ciphertext, so the hive draws it at random: a
 * reference hashed from the word would let a relay test its guesses.
 *
 * PEERS TRADE WHAT THEY SHARE. `eventsFor` answers what one peer may hold; `hear` takes such a bundle in any order, twice or
 * late, and answers how many events still wait on another.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/hive
 */
import { bareId as bare } from "./bare-id.js";
import * as KH from "@keyhive/keyhive/slim";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { HiveRefused, hiveFramed, hiveRestKey, hiveUnframed, openHiveArchive, sealHiveArchive } from "@lararium/mesh/hive-rest";
import { ensureKeyhiveWasm, ensurePanicHook } from "./keyhive-wasm.js";

/** Where the one archive rests, sealed. `swap` writes the new one whole, then points at it: a stop between leaves the prior one. It answers once durable. */
export interface HiveRest {
  read(): Promise<Uint8Array | null>;
  swap(archive: Uint8Array): Promise<void>;
}

/** A rest in memory, for a hive a ceremony wakes and closes: `held` answers the archive it closed on, sealed under that hive's seed. */
export function memoryRest(archive: Uint8Array | null = null): HiveRest & { held(): Uint8Array | null } {
  return { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); }, held: () => archive };
}

/**
 * Rest the sealed archive a ceremony closed on as a home's first, so the home opens on the key agreement the ceremony made. A rest
 * that already holds an archive keeps it: that one moved on since the ceremony.
 */
export async function seatHiveArchive(rest: HiveRest, archive: Uint8Array): Promise<void> {
  if (await rest.read() === null) await rest.swap(archive);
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

/** An opened word and who wrote it. `seated` says whether that writer holds `edit` now. */
export interface Opened {
  readonly plain: Uint8Array;
  readonly ref:   string;
  readonly after: readonly string[];
  readonly by:    string;
  readonly seated: boolean;
}

/** The references that count among `words`: a seated writer's own, and every word one of those follows, however far back. */
export function countedWords(words: Iterable<Pick<Opened, "ref" | "after" | "seated">>): Set<string> {
  const all = new Map([...words].map((word) => [word.ref, word])), counted = new Set<string>(), walk = [...all.values()].filter((word) => word.seated).map((word) => word.ref);
  while (walk.length > 0) {
    const ref = walk.pop()!;
    if (counted.has(ref)) continue;
    counted.add(ref);
    walk.push(...(all.get(ref)?.after ?? []));
  }
  return new Set([...counted].filter((ref) => all.has(ref)));
}

const REF = 32;
/** What the writer signs: the store, the word's reference, how many it follows, those references, the word. */
const written = (store: string, ref: Uint8Array, after: readonly string[], plain: Uint8Array): Uint8Array => {
  const head = 2 * REF + 4, out = new Uint8Array(head + after.length * REF + plain.length);
  out.set(hexToBytes(bare(store))); out.set(ref, REF); new DataView(out.buffer).setUint32(2 * REF, after.length);
  after.forEach((prior, i) => { out.set(hexToBytes(prior), head + i * REF); });
  out.set(plain, head + after.length * REF);
  return out;
};
const read = (store: string, payload: Uint8Array): Omit<Opened, "by" | "seated"> => {
  const refuse = (): never => { throw new HiveRefused("hive-word-malformed: the signed word reads as none of this store's"); };
  const head = 2 * REF + 4;
  if (payload.length < head || hex(payload.subarray(0, REF)) !== bare(store)) return refuse();
  const count = new DataView(payload.buffer, payload.byteOffset).getUint32(2 * REF), body = head + count * REF;
  if (body > payload.length) return refuse();
  return {
    ref: hex(payload.subarray(REF, 2 * REF)), plain: payload.slice(body),
    after: Array.from({ length: count }, (_, i) => hex(payload.subarray(head + i * REF, head + (i + 1) * REF))),
  };
};

const idOf = (id: { toString(): string }): string => bare(id.toString());

export class Hive {
  #gate: Promise<void> = Promise.resolve();
  #shut = false;
  #moves = 0;

  /** How often this hive's keys or seats moved since it opened. A caller compares two readings to learn whether peers need news. */
  get moves(): number { return this.#moves; }
  readonly #movedHearers = new Set<() => void>();
  /** Hear each act that moved a key or a seat, once it rested, whoever ran it: this device, or news a peer sent. Answers the stop. */
  onMoved(hear: () => void): () => void { this.#movedHearers.add(hear); return () => { this.#movedHearers.delete(hear); }; }

  private constructor(private readonly kh: KH.Keyhive, private readonly rest: HiveRest, private readonly key: Uint8Array, private readonly heard: { moved: boolean }) {}

  static async open(ports: HivePorts): Promise<Hive> {
    ensureKeyhiveWasm();
    ensurePanicHook();
    const seed = Uint8Array.from(await ports.seed());
    const heard = { moved: false };
    const key = hiveRestKey(seed), rested = await ports.rest.read();
    let kh: KH.Keyhive;
    try {
      const signer = KH.Signer.memorySignerFromBytes(seed), store = KH.CiphertextStore.newInMemory(), onEvent = (): void => { heard.moved = true; };
      kh = rested === null ? await KH.Keyhive.init(signer, store, onEvent) : await new KH.Archive(openHiveArchive(key, rested)).tryToKeyhive(store, signer, onEvent);
    } finally { seed.fill(0); }
    const hive = new Hive(kh, ports.rest, key, heard);
    // A first hive rests before it answers: the card it hands out holds a secret that lives in the archive alone.
    if (rested === null) await hive.#act(async () => { await kh.contactCard(); heard.moved = true; });
    return hive;
  }

  get id(): string { return idOf(this.kh.whoami); }

  /** Acts run one at a time, and an act that moved a key rests the archive before it answers. */
  #act<T>(run: () => Promise<T>): Promise<T> {
    const turn = this.#gate.then(async () => {
      if (this.#shut) throw new Error("hive-shut: this hive closed; open it again from its rest");
      const answer = await run();
      if (this.heard.moved) {
        this.#moves += 1; await this.rest.swap(sealHiveArchive(this.key, (await this.kh.toArchive()).toBytes())); this.heard.moved = false;
        for (const hear of [...this.#movedHearers]) { try { hear(); } catch { /* a hearer's fault never undoes a rested act */ } }
      }
      return answer;
    });
    this.#gate = turn.then(() => {}, () => {});
    return turn;
  }

  card(): Promise<Uint8Array> { return this.#act(async () => (await this.kh.getExistingContactCard()).toBytes()); }
  meet(card: Uint8Array): Promise<string> {
    return this.#act(async () => { const id = await this.kh.receiveContactCard(KH.ContactCard.fromBytes(card)); this.heard.moved = true; return idOf(id); });
  }

  /** Whether this hive ever heard of a person, a circle or a store by that id. */
  knows(who: string): Promise<boolean> { return this.#act(() => this.kh.hasAgent(this.#person(who))); }

  /** Found a circle: the cold key's own act, which seats the first device. */
  circleBorn(first: string): Promise<string> {
    return this.#act(async () => {
      const group = await this.kh.generateGroup([]), circle = idOf(group);
      await this.kh.addMember(this.#person(first), await this.#membered(circle), KH.Power.edit());
      return circle;
    });
  }
  /** Mint one store's key document: a circle's alone, or this hive's own where none is named. */
  storeBorn(circle?: string): Promise<string> {
    return this.#act(async () => {
      const doc = await this.kh.generateDocument(circle === undefined ? [] : [this.#person(circle)], new KH.ChangeId(crypto.getRandomValues(new Uint8Array(32))), []);
      if (circle !== undefined) await this.kh.revokeMember(this.kh.whoami.toIdentifier(), true, KH.MemberedId.document(doc));
      return idOf(doc);
    });
  }
  /** Seat a person, or a whole circle, on a store or in a circle. */
  seat(on: string, who: string, power: HivePower): Promise<void> {
    return this.#act(async () => { await this.kh.addMember(this.#person(who), await this.#membered(on), KH.Power.tryFromString(power)!); });
  }
  /** Whether this hive holds a place in a store's key tree, so it opens and seals words there. A seat alone gives none. */
  keyed(store: string): Promise<boolean> {
    return this.#act(async () => { const doc = await this.kh.getDocument(this.#doc(store)); return doc !== undefined && (await doc.cgkaMembers()).some((who) => idOf(who) === this.id); });
  }
  /**
   * Bring everybody a circle seats into the key tree of each store that circle opens; answers whether a tree moved. Two acts done apart
   * leave a gap there: one hand seats a person in the circle, another seats the circle on a store, and neither knew of the other's.
   * Any hive that holds the key closes the gap by one fresh key, which hands over the earlier words too. It tries each gap once, so
   * one that a fresh key leaves open never sets two hives answering each other.
   *
   * A WRITE MAY PICK A FRESH KEY AS WELL, and whoever got seated apart from that write stands in the tree without it. It shows here as
   * words under more than one key in a store whose tree holds no shared key now. One fresh key answers that too, once for each key.
   */
  mend(circle: string): Promise<boolean> {
    return this.#act(async () => {
      const seated = (await this.#members(circle)).filter((m) => m.can.toString().toLowerCase() !== "relay").map((m) => idOf(m.who));
      let mended = false;
      for (const { doc } of await this.kh.reachableDocs()) {
        const keyed = new Set((await doc.cgkaMembers()).map(idOf));
        if (!keyed.has(this.id)) continue;
        const gaps = seated.filter((who) => !keyed.has(who)).map((who) => `${idOf(doc.docId)}/${who}`).filter((gap) => !this.#tried.has(gap));
        for (const who of keyed) this.#tried.delete(`${idOf(doc.docId)}/${who}`);
        const keys = this.#wordKeys.get(idOf(doc.docId)) ?? new Set<string>();
        if (keys.size > 1 && await this.kh.tryPcsKeyHash(doc.docId) === undefined) gaps.push(...[...keys].map((key) => `${idOf(doc.docId)}/key/${key}`).filter((gap) => !this.#tried.has(gap)));
        if (gaps.length === 0 || (await this.#power(doc.docId, circle)) === null) continue;
        for (const gap of gaps) this.#tried.add(gap);
        await this.kh.forcePcsUpdate(doc.docId); this.heard.moved = mended = true;
      }
      return mended;
    });
  }
  readonly #tried = new Set<string>();
  /** The keys each store's words stand under, as this hive sealed and opened them. */
  readonly #wordKeys = new Map<string, Set<string>>();
  /** Note a word's key. A store's second key counts as a move, so whoever watches `moves` mends and tells. */
  #noteKey(store: string, word: KH.Encrypted): void {
    const keys = this.#wordKeys.get(bare(store)) ?? this.#wordKeys.set(bare(store), new Set()).get(bare(store))!, key = hex(word.pcsKeyHash);
    if (keys.has(key)) return;
    keys.add(key);
    if (keys.size > 1) this.heard.moved = true;
  }
  /** End `who`'s seat and the seats it gave. A guest named in `keeping` gets a seat from this hive first, so it stays. */
  unseat(on: string, who: string, keeping: readonly string[] = []): Promise<void> {
    return this.#act(async () => {
      const at = await this.#membered(on), held = new Map((await this.#members(on)).map((m) => [idOf(m.who), m.can]));
      for (const guest of keeping) { const power = held.get(bare(guest)); if (power) await this.kh.addMember(this.#person(guest), at, power); }
      try { await this.kh.revokeMember(this.#person(who), false, at); }
      catch (cause) {
        // A SEAT THIS DEVICE NEVER GAVE refuses by the one code every door reads: across a vessel's port the message travels, and no error's name.
        if ((cause as { name?: unknown } | null)?.name !== "RevokeMemberError" || !held.has(bare(who))) throw cause;
        throw new Error("seat-held-by-another: this device gave no word for that seat; end it on the device that did, or by the card", { cause });
      }
      // ONE HAND TAKES BACK ONE WORD: where another device seated them too, they sit on, and an ending that stayed quiet would mislead.
      if ((await this.#members(on)).some((m) => idOf(m.who) === bare(who))) throw new Error("seat-held-by-another: this device's word for that seat ended, and another device still holds it; end it there, or by the card");
    });
  }
  /** Every store this hive reaches, through a circle or alone. */
  stores(): Promise<string[]> { return this.#act(async () => (await this.kh.reachableDocs()).map(({ doc }) => idOf(doc.docId))); }
  /** What `who` holds on a store, through a circle or alone; null for nothing. */
  power(store: string, who: string): Promise<HivePower | null> { return this.#act(() => this.#power(this.#doc(store), who)); }
  async #power(doc: KH.DocumentId, who: string): Promise<HivePower | null> {
    // A relay knows a store's seats and holds no document for it, so the seats answer here and `hasDocument` never gets asked.
    return ((await this.kh.accessForDoc(this.#person(who), doc))?.toString().toLowerCase() ?? null) as HivePower | null;
  }
  /** Who holds a seat, each with its power. */
  seats(on: string): Promise<ReadonlyMap<string, HivePower>> {
    return this.#act(async () => new Map((await this.#members(on)).map((m) => [idOf(m.who), m.can.toString().toLowerCase() as HivePower])));
  }

  /**
   * Seal one word for a store. `after` hands over the sealed words it follows, so a reader of this one can walk back to them. A
   * hive stood again holds no key for a word sealed since its archive, so it opens that word first and learns the key anew.
   * keyhive writes a 32-byte digest of the words it follows into each one. A word that follows none carries `445b5030…88f`, the same in
   * every hive anywhere: two strangers' gates both see it, and it names nobody.
   * `beside` names words sealed under another store that this one follows too: the writer signs those names, and no key passes.
   */
  seal(store: string, plain: Uint8Array, after: readonly Sealed[] = [], beside: readonly string[] = []): Promise<Sealed> {
    return this.#act(async () => {
      const doc = this.#doc(store), at = (sealed: Sealed): KH.ChangeId => new KH.ChangeId(hexToBytes(sealed.ref));
      for (const prior of after) if (!(await this.kh.hasKeyFor(doc, at(prior)))) await this.kh.tryDecrypt(doc, KH.Encrypted.fromBytes(hiveUnframed(prior.bytes, "a sealed word")));
      const ref = crypto.getRandomValues(new Uint8Array(32));
      const signed = (await this.kh.trySign(written(store, ref, [...after.map((prior) => prior.ref), ...beside], plain))).toBytes();
      const out = await this.kh.tryEncrypt(doc, new KH.ChangeId(ref), after.map(at), signed);
      this.#noteKey(store, out.encryptedContent());
      return { ref: hex(ref), bytes: hiveFramed(out.encryptedContent().toBytes()) };
    });
  }
  /** The word and its writer, or null where this hive holds no key for it. */
  open(store: string, sealed: Uint8Array): Promise<Opened | null> {
    return this.#act(async () => {
      const word = hiveUnframed(sealed, "a sealed word"), doc = this.#doc(store);
      if (!(await this.kh.hasDocument(doc))) return null;
      const closed = KH.Encrypted.fromBytes(word), ref = hex(closed.contentRef());
      let signed: KH.SignedBytes;
      try { signed = KH.SignedBytes.fromBytes(await this.kh.tryDecrypt(doc, closed)); }
      catch (error) { if (/key not found/i.test(String((error as Error)?.message ?? error))) return null; throw error; }
      this.#noteKey(store, closed);
      if (!signed.verify()) throw new HiveRefused("hive-word-unsigned: the word's signature fails");
      const said = read(store, signed.payload()), by = hex(signed.verifyingKey);
      if (said.ref !== ref) throw new HiveRefused("hive-word-malformed: the word stands sealed under another reference than its writer signed");
      const power = await this.#power(doc, by);
      return { ...said, by, seated: power === "edit" || power === "admin" };
    });
  }

  /** What `who` may hold of what this hive knows; nothing for somebody it never met. */
  eventsFor(who: string): Promise<Uint8Array[]> {
    return this.#act(async () => !(await this.kh.hasAgent(this.#person(who))) ? [] : [...(await this.kh.eventsForAgent(await this.kh.getPrincipal(this.#person(who)))).values()] as Uint8Array[]);
  }
  /** Take in what another hive held. `stands` runs right before the change, after every act queued ahead, and its throw leaves nothing taken. */
  hear(events: readonly Uint8Array[], stands?: () => void | Promise<void>): Promise<number> {
    return this.#act(async () => { await stands?.(); const waiting = await this.kh.ingestEventsBytes([...events]); this.heard.moved ||= events.length > 0; return waiting.length; });
  }

  async close(): Promise<void> {
    await this.#gate;
    if (this.#shut) return;
    this.#shut = true;
    this.key.fill(0);
    this.kh.free();
  }

  #person(id: string): KH.Identifier { return new KH.Identifier(hexToBytes(bare(id))); }
  #doc(id: string): KH.DocumentId { return new KH.DocumentId(hexToBytes(bare(id))); }
  async #members(on: string): Promise<KH.Capability[]> {
    const at = await this.#membered(on);
    return at.isDocument ? (await this.kh.getDocument(this.#doc(on)))!.members() : (await this.kh.getGroup(new KH.GroupId(hexToBytes(bare(on)))))!.members();
  }
  async #membered(id: string): Promise<KH.MemberedId> {
    return await this.kh.hasDocument(this.#doc(id)) ? KH.MemberedId.document(this.#doc(id)) : KH.MemberedId.group(new KH.GroupId(hexToBytes(bare(id))));
  }
}
