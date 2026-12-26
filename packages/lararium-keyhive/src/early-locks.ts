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
  #known: string | null = null;
  constructor(private readonly hive: Pick<Hive, "id" | "knows" | "seats" | "seat" | "storeBorn">, private readonly circle: () => string | undefined) {}
  /** Whether this hive has heard of its circle. */
  async circleKnown(): Promise<boolean> {
    const circle = this.circle();
    if (circle === undefined) return false;
    if (this.#known !== circle && await this.hive.knows(circle)) this.#known = circle;
    return this.#known === circle;
  }
  /** A new lock: the circle's where the circle stands known, else this hive's own. */
  async born(): Promise<string> { return this.hive.storeBorn(await this.circleKnown() ? this.circle() : undefined); }
  /** Does this hive hold the lock alone, though its circle stands known by now? */
  async early(lock: string): Promise<boolean> {
    if (!await this.circleKnown()) return false;
    let early = this.#read.get(lock);
    if (early === undefined) { const seats = await this.hive.seats(lock).catch(() => null); early = seats !== null && seats.get(this.hive.id) === "admin" && !seats.has(this.circle()!); this.#read.set(lock, early); }
    return early;
  }
  /** Seat everybody else the early lock seats on the lock that follows it, so a relay or a guest goes on reading. */
  async passSeats(from: string, into: string): Promise<void> {
    const stands = await this.hive.seats(into);
    for (const [who, power] of await this.hive.seats(from)) if (who !== this.hive.id && !stands.has(who)) await this.hive.seat(into, who, power);
  }
}
