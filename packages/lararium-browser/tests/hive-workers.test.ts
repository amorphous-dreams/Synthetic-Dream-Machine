/** Three vessels in a real browser, each its own worker over its own database, ended without a word while pieces travel. */
import { afterEach, expect, test } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { hex, hexToBytes } from "@lararium/mesh/crypto";

const standing = new Set<Worker>();
afterEach(() => { for (const worker of standing) worker.terminate(); standing.clear(); });

class Vessel {
  id = ""; #worker!: Worker; #n = 0;
  readonly #asks = new Map<number, { ok(v: unknown): void; no(e: Error): void }>();
  constructor(private readonly name: string, private readonly seed: number) {}
  async stand(): Promise<this> {
    const worker = new Worker(new URL("./fixtures/hive-worker.ts", import.meta.url), { type: "module", name: `${this.name}|${this.seed}` });
    this.#worker = worker; standing.add(worker);
    await new Promise<void>((up, no) => {
      worker.onerror = (event) => { no(new Error(`${this.name} never stood: ${event.message}`)); };
      worker.onmessage = ({ data }: MessageEvent<{ id?: string; n?: number; ok?: unknown; no?: string }>) => {
        if (data.id) { this.id = data.id; up(); return; }
        const ask = this.#asks.get(data.n!); this.#asks.delete(data.n!);
        if (data.no) ask?.no(new Error(data.no)); else ask?.ok(data.ok);
      };
    });
    return this;
  }
  ask<T = unknown>(act: string, ...args: unknown[]): Promise<T> { return this.#post(act, args); }
  /** Hand this vessel its end of a wire; the caller names whom it calls. */
  wire(port: MessagePort, called?: string): Promise<unknown> { return this.#post("wire", [called], port); }
  #post<T>(act: string, args: unknown[], port?: MessagePort): Promise<T> {
    return new Promise<T>((ok, no) => { const n = this.#n += 1; this.#asks.set(n, { ok: ok as (v: unknown) => void, no }); this.#worker.postMessage({ n, act, args, port }, port ? [port] : []); });
  }
  end(): void { this.#worker.terminate(); standing.delete(this.#worker); for (const ask of this.#asks.values()) ask.no(new Error(`${this.name} ended`)); this.#asks.clear(); }
}

test("two devices and a relay in workers, each ended while words travel, end with every word that rested", async () => {
  const [laptop, phone, relay] = await Promise.all([new Vessel("laptop", 21).stand(), new Vessel("phone", 22).stand(), new Vessel("relay", 23).stand()]);
  const root = await Hive.open({ seed: async () => new Uint8Array(32).fill(20), rest: { read: async () => null, swap: async () => {} } });
  const cards = await Promise.all([laptop, phone, relay].map((v) => v.ask<string>("card"))); cards.push(hex(await root.card()));
  for (const card of cards.slice(0, 3)) await root.meet(hexToBytes(card));
  await Promise.all([laptop, phone, relay].map(async (v, i) => { for (const [k, card] of cards.entries()) if (k !== i) await v.ask("meet", card); }));
  const circle = await root.circleBorn(laptop.id);
  await laptop.ask("circle", circle); await phone.ask("circle", circle);
  await laptop.ask("hear", (await root.eventsFor(laptop.id)).map(hex));
  await laptop.ask("seat", circle, phone.id, "edit");
  const { url, store } = await laptop.ask<{ url: string; store: string }>("create");
  await laptop.ask("seat", store, relay.id, "relay"); await relay.ask("carry", store);

  const join = async (): Promise<void> => { for (const v of [laptop, phone]) { const { port1, port2 } = new MessageChannel(); await relay.wire(port1); await v.wire(port2, relay.id); } };
  await join();
  await laptop.ask("write", url, 0, 30, 100);
  await phone.ask("until", url, 30);

  let sure = 30, next = 100;
  for (const victim of [relay, phone, laptop]) {
    const writes = [laptop, phone].map((v) => v.ask<number>("write", url, next, 40, 100).then((n) => n, () => 0));
    next += 100;
    await (victim === relay ? laptop : victim).ask("read", url);
    victim.end();
    sure += (await Promise.all(writes)).reduce((a, b) => a + b, 0);
    for (const v of [laptop, phone, relay]) if (v !== victim) v.end();
    await Promise.all([laptop, phone, relay].map((v) => v.stand()));
    await relay.ask("carry", store); await join();
    await Promise.all([laptop, phone].map((v) => v.ask("until", url, sure)));
  }
  for (const v of [laptop, phone, relay]) expect(await v.ask("faults")).toEqual([]);
  expect(await phone.ask<number>("read", url)).toBeGreaterThanOrEqual(sure);
});

test("a second holder of one database waits, and takes up every rested word when the first ends mid-write", async () => {
  const first = await new Vessel("tabs", 31).stand(), second = new Vessel("tabs", 31);
  let stood = false;
  const waiting = second.stand().then(() => { stood = true; });
  const { url } = await first.ask<{ url: string }>("create");
  await first.ask("write", url, 0, 20, 100);
  const late = first.ask<number>("write", url, 100, 40, 100).then((n) => n, () => 0);
  await first.ask("read", url);
  expect(stood).toBe(false);
  first.end();
  await waiting;
  expect(await second.ask<number>("read", url)).toBeGreaterThanOrEqual(20 + await late);
  await second.ask("write", url, 200, 5, 100);
  expect(await second.ask("faults")).toEqual([]);
});
