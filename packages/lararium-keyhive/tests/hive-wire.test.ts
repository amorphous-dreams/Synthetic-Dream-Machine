/** Real vessels: each its own process over its own files, joined by a socket, killed without a word while pieces travel. */
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { Hive } from "../src/hive.js";

const room = mkdtempSync(join(tmpdir(), "hive-wire-")), standing = new Set<ChildProcess>();
const gone = (child: ChildProcess): Promise<void> => new Promise((r) => { if (child.exitCode !== null || child.signalCode !== null) r(); else child.once("close", () => { r(); }); });
afterEach(async () => { for (const child of standing) child.kill("SIGKILL"); await Promise.all([...standing].map(gone)); standing.clear(); rmSync(room, { recursive: true, force: true }); });

class Vessel {
  id = ""; #child!: ChildProcess; #n = 0;
  readonly #asks = new Map<number, { ok(v: unknown): void; no(e: Error): void }>();
  constructor(private readonly name: string, private readonly seed: number) {}
  async stand(): Promise<this> {
    const child = spawn(process.execPath, [fileURLToPath(new URL("hive-vessel.mjs", import.meta.url)), join(room, this.name), String(this.seed)], { stdio: ["pipe", "pipe", "inherit"] });
    this.#child = child; standing.add(child);
    child.once("close", () => { for (const ask of this.#asks.values()) ask.no(new Error(`${this.name} ended`)); this.#asks.clear(); });
    await new Promise<void>((up, no) => {
      child.once("close", () => { no(new Error(`${this.name} never stood`)); });
      createInterface({ input: child.stdout! }).on("line", (line) => {
        const said = JSON.parse(line) as { id?: string; n?: number; ok?: unknown; no?: string };
        if (said.id) { this.id = said.id; up(); return; }
        const ask = this.#asks.get(said.n!); this.#asks.delete(said.n!);
        if (said.no) ask?.no(new Error(said.no)); else ask?.ok(said.ok);
      });
    });
    return this;
  }
  ask<T = unknown>(act: string, ...args: unknown[]): Promise<T> {
    return new Promise<T>((ok, no) => { const n = this.#n += 1; this.#asks.set(n, { ok: ok as (v: unknown) => void, no }); this.#child.stdin!.write(`${JSON.stringify({ n, act, args })}\n`); });
  }
  async kill(): Promise<void> { this.#child.kill("SIGKILL"); await gone(this.#child); standing.delete(this.#child); }
}

test("two devices and a relay, each killed while words travel, end with every word that rested", async () => {
  const [laptop, phone, relay] = await Promise.all([new Vessel("laptop", 21).stand(), new Vessel("phone", 22).stand(), new Vessel("relay", 23).stand()]);
  const root = await Hive.open({ seed: async () => new Uint8Array(32).fill(20), rest: { read: async () => null, swap: async () => {} } });
  const hx = (b: Uint8Array): string => Buffer.from(b).toString("hex"), un = (h: string): Uint8Array => Uint8Array.from(Buffer.from(h, "hex"));
  const cards = await Promise.all([laptop, phone, relay].map((v) => v.ask<string>("card"))); cards.push(hx(await root.card()));
  for (const card of cards.slice(0, 3)) await root.meet(un(card));
  await Promise.all([laptop, phone, relay].map(async (v, i) => { for (const [k, card] of cards.entries()) if (k !== i) await v.ask("meet", card); }));
  const circle = await root.circleBorn(laptop.id);
  await laptop.ask("circle", circle); await phone.ask("circle", circle);
  await laptop.ask("hear", (await root.eventsFor(laptop.id)).map(hx));
  await laptop.ask("seat", circle, phone.id, "edit");
  const { url, store } = await laptop.ask<{ url: string; store: string }>("create");
  await laptop.ask("seat", store, relay.id, "relay"); await relay.ask("carry", store);

  const join3 = async (): Promise<void> => { const port = await relay.ask<number>("listen"); await laptop.ask("dial", port, relay.id); await phone.ask("dial", port, relay.id); };
  await join3();
  await laptop.ask("write", url, 0, 30, 100);
  await phone.ask("until", url, 30);

  // Each in turn dies in the middle of both sides writing; what `write` answered for has rested, the rest may or may not have.
  let sure = 30, next = 100;
  for (const victim of [relay, phone, laptop]) {
    const writes = [laptop, phone].map((v) => v.ask<number>("write", url, next, 40, 100).then((n) => n, () => 0));
    next += 100;
    await (victim === relay ? laptop : victim).ask("read", url);
    await victim.kill();
    sure += (await Promise.all(writes)).reduce((a, b) => a + b, 0);
    for (const v of [laptop, phone, relay]) if (v !== victim) await v.kill();
    await Promise.all([laptop, phone, relay].map((v) => v.stand()));
    await relay.ask("carry", store); await join3();
    await Promise.all([laptop, phone].map((v) => v.ask("until", url, sure)));
  }
  await laptop.ask("write", url, next, 1, 100); await phone.ask("write", url, next, 1, 100);
  const counts = async (): Promise<number[]> => Promise.all([laptop, phone].map((v) => v.ask<number>("read", url)));
  await expect.poll(async () => { const [a, b] = await counts(); return a === b && a! >= sure + 2; }, { interval: 20 }).toBe(true);
  for (const v of [laptop, phone, relay]) expect(await v.ask("faults")).toEqual([]);
});
