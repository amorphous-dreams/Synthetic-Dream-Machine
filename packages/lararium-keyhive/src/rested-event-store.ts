/**
 * RestedEventStore — a face's Keyhive events at its island's rest, beside the archive that takes them in.
 *
 * ONE LANDING, ONE SEALED NOTE. The events that fire together land as one note (`restVeilEvents`), named by its own digest and
 * never written again. A put resolves once its own event rests, and an event already at rest writes nothing.
 *
 * A START REPLAYS ONLY THE REST. The archive's note names each landing its hive had taken before the export, so `list` opens the
 * landings that list leaves out. Where no archive opens, nothing reads as taken and every landing replays.
 *
 * WHAT THE HIVE NEVER READ STAYS UNTAKEN. A crossing Keyhive refused still rests, marked `unread`, and no archive names it: each
 * start offers it again to whatever Keyhive stands then.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/island-protocol#/the-veil-rest
 */
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import type { SealedStoreRest } from "@lararium/mesh/sealed-store-rest";
import { readVeilEvents, restVeilEvents, veilEventLandings, veilRestName } from "@lararium/mesh/veil-rest";
import { inIslandSlice, type EventRecord, type EventStore } from "./event-store.js";

/** The events a ceremony or an earlier house left in the secret home, and the names they stand under there. */
export interface HomeEvents { names(): Promise<readonly string[]>; list(): Promise<readonly EventRecord[]> }

export interface RestedEventStoreOptions {
  readonly rest: SealedStoreRest;
  /** The face's atom seed: the store keeps a copy of its own. */
  readonly seed: Uint8Array;
  /** The face's PersonaGroup. */
  readonly face: string;
  /** The landings the hive's archive already holds (`readVeilRest`); none where the hive stands from its seed. */
  readonly taken?: Iterable<string>;
  readonly home?: HomeEvents;
}

export class RestedEventStore implements EventStore {
  readonly #rest: SealedStoreRest;
  readonly #seed: Uint8Array;
  readonly #face: string;
  readonly #home: HomeEvents | undefined;
  /** Every landing this store's hive holds, by its archive, its replay or its own act. */
  readonly #taken: Set<string>;
  /** The landings the last whole `list` handed out, each with its events: the hive's once it says it took them. */
  #offered: ReadonlyMap<string, readonly EventRecord[]> = new Map();
  #held: Promise<Set<string>> | null = null;
  #carried: Promise<void> | null = null;
  #waiting: EventRecord[] = [];
  #landing: Promise<void> | null = null;

  constructor(opts: RestedEventStoreOptions) {
    this.#rest = opts.rest;
    this.#seed = opts.seed.slice();
    this.#face = opts.face;
    this.#home = opts.home;
    this.#taken = new Set(opts.taken ?? []);
  }

  /** The landings the hive holds now. Read it BEFORE an export: a landing that comes later replays, and loses nothing. */
  taken(): readonly string[] { return [...this.#taken]; }

  put(...records: readonly EventRecord[]): Promise<void> {
    if (records.length === 0) return Promise.resolve();
    this.#waiting.push(...records);
    return (this.#landing ??= this.#land());
  }

  async #land(): Promise<void> {
    try {
      await this.#carryHome();
      const held = await this.#hashes();
      while (this.#waiting.length > 0) for (const name of await this.#landFresh(this.#waiting.splice(0), held)) this.#taken.add(name);
    } catch (error) {
      this.#waiting = [];
      throw error;
    } finally { this.#landing = null; }
  }

  /** Land what the rest lacks, the events the hive read apart from those it never did; answers the landings it read. */
  async #landFresh(records: readonly EventRecord[], held: Set<string>): Promise<readonly string[]> {
    const landed: string[] = [];
    const fresh = new Map<string, EventRecord>();
    for (const record of records) {
      const hash = sha256HexBytesSync(record.bytes);
      if (!held.has(hash) && !fresh.has(hash)) fresh.set(hash, record);
    }
    for (const unread of [false, true]) {
      const batch = [...fresh].filter(([, record]) => (record.unread === true) === unread);
      if (batch.length === 0) continue;
      const name = await restVeilEvents(this.#rest, this.#seed, this.#face, batch.map(([, { bytes, variant, island }]) => ({ bytes, variant, ...(island !== undefined ? { island } : {}) })));
      if (!unread) landed.push(name);
      for (const [hash] of batch) held.add(hash);
    }
    return landed;
  }

  /** The hash of every event at rest, read once: a crossing hands hundreds, nearly all held. */
  #hashes(): Promise<Set<string>> {
    return this.#held ??= (async () => {
      const held = new Set<string>();
      for (const name of await veilEventLandings(this.#rest, this.#face)) for (const event of await this.#open(name)) held.add(sha256HexBytesSync(event.bytes));
      return held;
    })().catch((error: unknown) => { this.#held = null; throw error; });
  }

  async #open(name: string): Promise<readonly EventRecord[]> {
    const events = await readVeilEvents(this.#rest, this.#seed, this.#face, name);
    if (events === null) { console.warn(`[rested-event-store] the landing ${name} does not open whole under its face; its events stay out of this replay`); return []; }
    return events.map((event) => ({ ...event, hash: sha256HexBytesSync(event.bytes) }));
  }

  /**
   * THE SECRET HOME'S EVENTS COME TO THE REST. A ceremony writes a face's first events in the secret home; each start reads the
   * names standing there, and lands their events once for each set of names. The home keeps its own copy.
   */
  #carryHome(): Promise<void> {
    const home = this.#home;
    if (!home) return Promise.resolve();
    return this.#carried ??= (async () => {
      const names = await home.names();
      if (names.length === 0) return;
      const mark = `veil-home.${veilRestName(this.#face).split(".")[1]}`, digest = sha256HexBytesSync(utf8Bytes([...names].sort().join("\n")));
      const marked = await this.#rest.get("own", mark);
      if (marked !== null && new TextDecoder().decode(marked) === digest) return;
      // The hive took none of these yet, so they replay as any landing its archive does not name.
      await this.#landFresh(await home.list(), await this.#hashes());
      await this.#rest.put("own", mark, utf8Bytes(digest));
    })().catch((error: unknown) => { this.#carried = null; throw error; });
  }

  async list(islandId?: string): Promise<readonly EventRecord[]> {
    await this.#carryHome();
    const names = (await veilEventLandings(this.#rest, this.#face)).filter((name) => !this.#taken.has(name));
    const opened = new Map<string, readonly EventRecord[]>();
    for (const name of names) opened.set(name, await this.#open(name));
    if (islandId === undefined) this.#offered = opened;
    return [...opened.values()].flat().filter((record) => inIslandSlice(record, islandId));
  }

  /**
   * The hive took the last whole `list`, save the events in `refused`. A refused event moves to a landing of its own, which no
   * archive names, so one torn event never keeps a landing of thousands replaying; a landing the hive refused whole stands as is.
   */
  async tookList(refused: readonly Uint8Array[]): Promise<void> {
    const torn = new Set(refused.map((bytes) => sha256HexBytesSync(bytes)));
    const offered = this.#offered;
    this.#offered = new Map();
    for (const [name, events] of offered) {
      const left = events.filter((event) => torn.has(event.hash));
      if (left.length === events.length) continue;
      if (left.length > 0) await this.#landFresh(left.map((event) => ({ ...event, unread: true as const })), new Set());
      this.#taken.add(name);
    }
  }

  /**
   * THE EVENTS THIS FACE RESTS THAT `reader`'S HIVE LACKS, by landing: the reader's archive names each landing of this face it
   * took. `took` tells the reader's store they stand in its hive now; until that hive's next export they cross again.
   */
  async beyond(reader: RestedEventStore): Promise<{ readonly owed: readonly Uint8Array[]; readonly landings: number; readonly took: () => void }> {
    await this.#carryHome();
    const names = await veilEventLandings(this.#rest, this.#face), owing = names.filter((name) => !reader.#taken.has(name));
    const owed: Uint8Array[] = [];
    for (const name of owing) for (const event of await this.#open(name)) owed.push(event.bytes);
    return { owed, landings: names.length, took: () => { for (const name of owing) reader.#taken.add(name); } };
  }
}
