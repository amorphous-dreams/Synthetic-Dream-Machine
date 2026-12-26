/** Two whole hives over one gate's channel pair: the key each proves on the wire is the key its seats read, and no word rests readable. */
import { expect, test } from "vitest";
import { linkOverGate } from "@lararium/mesh/gate-link";
import type { GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import { wireKey } from "@lararium/mesh/proven-wire";
import { standVessel } from "./hive-acts.mjs";

type Said = Awaited<ReturnType<GateSessionChannel["recv"]>>;
/** The two ends of an open channel; the gate's own sealing has its suite. */
function channels(): [GateSessionChannel, GateSessionChannel] {
  const ends = [0, 1].map(() => ({ held: [] as Said[], waits: [] as ((said: Said) => void)[], shut: false }));
  const give = (at: number, said: Said): void => { const wait = ends[at]!.waits.shift(); if (wait) wait(said); else ends[at]!.held.push(said); };
  const close = (): void => { for (const at of [0, 1]) if (!ends[at]!.shut) { ends[at]!.shut = true; give(at, null); } };
  const end = (at: number): GateSessionChannel => ({
    get state() { return ends[at]!.shut ? "closed" as const : "open" as const; }, closedBy: null, close,
    send: (kind, bytes) => { give(1 - at, { kind, messageId: 0, bytes: Uint8Array.from(bytes) }); },
    recv: () => ends[at]!.held.length > 0 ? Promise.resolve(ends[at]!.held.shift()!) : new Promise((resolve) => { ends[at]!.waits.push(resolve); }),
  });
  return [end(0), end(1)];
}

function memoryRest() {
  let archive: Uint8Array | null = null, circle: string | undefined;
  const pieces = new Map<string, Map<string, Uint8Array>>(), folds = new Map<string, unknown[]>();
  const at = (store: string): Map<string, Uint8Array> => pieces.get(store) ?? pieces.set(store, new Map()).get(store)!;
  return {
    pieces, resting: () => [archive!, ...[...pieces.values()].flatMap((shelf) => [...shelf.values()])],
    archive: { read: async () => archive, swap: async (next: Uint8Array) => { archive = Uint8Array.from(next); } },
    pieces_: { names: async (s: string) => [...at(s).keys()], read: async (s: string, n: string) => at(s).get(n) ?? null, write: async (s: string, n: string, p: Uint8Array) => { at(s).set(n, p); }, drop: async (s: string) => { pieces.delete(s); } },
    folds: { read: async (s: string) => folds.get(s) ?? [], write: async (s: string, fold: unknown) => { folds.set(s, [...folds.get(s) ?? [], fold]); }, drop: async (s: string) => { folds.delete(s); } },
    locks: { all: async () => [] as [string, string][], add: async () => {} },
    circle: { read: async () => circle, write: async (named: string) => { circle = named; } },
    first: async () => [...pieces.keys()][0],
  };
}

test("two devices linked over a gate read each other's words, and nothing either rests shows one", async () => {
  const rests = [memoryRest(), memoryRest()], seeds = [71, 72];
  const vessels = await Promise.all(rests.map((rest, i) => standVessel(seeds[i], { ...rest, pieces: rest.pieces_ })));
  const [laptop, phone] = vessels as [typeof vessels[0], typeof vessels[0]];
  const cards = await Promise.all(vessels.map((v) => v.acts.card()));
  await laptop.acts.meet(cards[1]); await phone.acts.meet(cards[0]);

  const ends = channels(), faults: string[] = [], fault = (where: string, error: unknown): void => { faults.push(`${where} ${String(error)}`); };
  const link = (i: number, end: "caller" | "answerer") => new Promise<string>((stood) => {
    const home = { key: wireKey(new Uint8Array(32).fill(seeds[i]!)), backend: vessels[i]!.backend };
    if (end === "caller") linkOverGate(ends[i]!, end, { ...home, stood, fault });
    else linkOverGate(ends[i]!, end, { homes: () => [home], stood, fault });
  });
  expect(await Promise.all([link(0, "caller"), link(1, "answerer")])).toEqual([phone.id, laptop.id]);

  const { url, store } = await laptop.acts.create();
  await laptop.acts.seat(store, phone.id, "edit");
  await laptop.acts.write(url, 0, 3, 64);
  await phone.acts.until(url, 3);
  await phone.acts.write(url, 3, 3, 64);
  expect(await laptop.acts.until(url, 6)).toBe(6);

  const shown = "w".repeat(16);
  for (const rest of rests) {
    expect(rest.resting().length).toBeGreaterThan(3);
    for (const bytes of rest.resting()) expect(new TextDecoder("latin1").decode(bytes)).not.toContain(shown);
  }
  expect([...faults, ...await laptop.acts.faults(), ...await phone.acts.faults()]).toEqual([]);
});
