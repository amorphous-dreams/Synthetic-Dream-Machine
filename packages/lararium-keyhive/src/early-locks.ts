/**
 * early-locks: the locks a device began before it heard of its circle.
 *
 * A device that joined may write before its circle's records reach it. Its first words then rest under a lock it holds alone. The key
 * package lets no sole founder leave a lock and keep the seats it gave, so such a lock never passes on: once the circle stands known,
 * each document gets a lock the circle bore, the early words get sealed again there, and nothing new goes under the early one.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/early-locks
 */
import type { Hive } from "./hive.js";

export class EarlyLocks {
  readonly #read = new Map<string, boolean>();
  #known = false;
  constructor(private readonly hive: Pick<Hive, "id" | "knows" | "seats" | "storeBorn">, private readonly circle?: string) {}
  /** Whether this hive has heard of its circle. */
  async circleKnown(): Promise<boolean> { return this.#known ||= this.circle !== undefined && await this.hive.knows(this.circle); }
  /** A new lock: the circle's where the circle stands known, else this hive's own. */
  async born(): Promise<string> { return this.hive.storeBorn(await this.circleKnown() ? this.circle : undefined); }
  /** Does this hive hold the lock alone, though its circle stands known by now? */
  async early(lock: string): Promise<boolean> {
    if (!await this.circleKnown()) return false;
    let early = this.#read.get(lock);
    if (early === undefined) { const seats = await this.hive.seats(lock).catch(() => null); early = seats !== null && seats.get(this.hive.id) === "admin" && !seats.has(this.circle!); this.#read.set(lock, early); }
    return early;
  }
}
