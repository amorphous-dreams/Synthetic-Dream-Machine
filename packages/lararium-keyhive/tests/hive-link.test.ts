/** Two whole hives over one gate's channel pair: the key each proves on the wire is the key its seats read, and no word rests readable. */
import { expect, test } from "vitest";
import { personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { linkOverGate } from "@lararium/mesh/gate-link";
import type { GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import { SEALED_MESSAGE_MAX_BYTES } from "@lararium/mesh/sealed-carriage";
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
    send: (kind, bytes) => { if (bytes.length > SEALED_MESSAGE_MAX_BYTES) throw new RangeError("a message outgrew its bound"); give(1 - at, { kind, messageId: 0, bytes: Uint8Array.from(bytes) }); },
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
  const vessels = await Promise.all(rests.map((rest, i) => standVessel(seeds[i]!, { ...rest, pieces: rest.pieces_ })));
  const [laptop, phone] = vessels as [typeof vessels[0], typeof vessels[0]];
  const cards = await Promise.all(vessels.map((v) => v.acts.card()));
  await laptop.acts.meet(cards[1]!); await phone.acts.meet(cards[0]!);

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

test("a device set aside draws no later word over a link that stands, and none of its own enters; its seat still stands", async () => {
  const rests = [memoryRest(), memoryRest()], seeds = [61, 62], gone = new Set<string>();
  const vessels = await Promise.all(rests.map((rest, i) => standVessel(seeds[i]!, { ...rest, pieces: rest.pieces_, ...(i === 0 ? { aside: (device: string) => gone.has(device) } : {}) })));
  const [laptop, phone] = vessels as [typeof vessels[0], typeof vessels[0]];
  const cards = await Promise.all(vessels.map((v) => v.acts.card()));
  await laptop.acts.meet(cards[1]!); await phone.acts.meet(cards[0]!);
  const ends = channels(), fault = (where: string, error: unknown): void => { throw new Error(`${where} ${String(error)}`); };
  linkOverGate(ends[0]!, "caller", { key: wireKey(new Uint8Array(32).fill(seeds[0]!)), backend: laptop.backend, fault });
  linkOverGate(ends[1]!, "answerer", { homes: () => [{ key: wireKey(new Uint8Array(32).fill(seeds[1]!)), backend: phone.backend }], fault });
  const { url, store } = await laptop.acts.create();
  await laptop.acts.seat(store, phone.id, "edit");
  await laptop.acts.write(url, 0, 3, 64);
  await phone.acts.until(url, 3);

  // An open board passes to a device set aside as it does to a stranger, so its word marks that every earlier message got heard.
  const board = personaKelBoardDocUrl("ab".repeat(32));
  await laptop.acts.begin(board); await phone.acts.begin(board);
  gone.add(phone.id);
  await laptop.acts.write(url, 3, 2, 64); await phone.acts.write(url, 5, 1, 64);
  await laptop.acts.write(board, 0, 1, 8); await phone.acts.until(board, 1);
  await phone.acts.write(board, 1, 1, 8); await laptop.acts.until(board, 2);
  expect([await laptop.acts.read(url), await phone.acts.read(url)], "each side reads its own later words alone").toEqual([5, 4]);
  // CONTROL: the seat never moved, so with the act lifted the next key news brings both sides level.
  gone.delete(phone.id);
  const stood = new Set(rests[0]!.pieces.keys()); await laptop.acts.create();
  await laptop.acts.seat([...rests[0]!.pieces.keys()].find((lock) => !stood.has(lock))!, phone.id, "read");
  expect([await laptop.acts.until(url, 6), await phone.acts.until(url, 6)]).toEqual([6, 6]);
});

test("a long history and a text larger than one message both reach a fresh device, and a small document beside them too", async () => {
  const rests = [memoryRest(), memoryRest()], seeds = [91, 92];
  const vessels = await Promise.all(rests.map((rest, i) => standVessel(seeds[i]!, { ...rest, pieces: rest.pieces_ })));
  const [laptop, phone] = vessels as [typeof vessels[0], typeof vessels[0]];
  const cards = await Promise.all(vessels.map((v) => v.acts.card()));
  await laptop.acts.meet(cards[1]!); await phone.acts.meet(cards[0]!);
  const made: { url: string; heads: string }[] = [];
  for (const [times, size] of [[50, 1_000_000], [1, 34_000_000], [3, 100]] as const) {
    const before = new Set(rests[0]!.pieces.keys()), { url } = await laptop.acts.create();
    await laptop.acts.seat([...rests[0]!.pieces.keys()].find((lock) => !before.has(lock))!, phone.id, "read");
    made.push({ url, heads: await laptop.acts.rewrite(url, times, size) });
  }
  // CONTROL: one history weighs more than a message holds, and so does one single piece.
  const weights = [...rests[0]!.pieces.values()].map((shelf) => [...shelf.values()].map((piece) => piece.length));
  expect(weights.map((shelf) => shelf.reduce((sum, n) => sum + n, 0) > SEALED_MESSAGE_MAX_BYTES)).toEqual([true, true, false]);
  expect(Math.max(...weights.flat())).toBeGreaterThan(SEALED_MESSAGE_MAX_BYTES);

  const ends = channels(), faults: string[] = [], fault = (where: string, error: unknown): void => { faults.push(`${where} ${String(error)}`); };
  linkOverGate(ends[0]!, "caller", { key: wireKey(new Uint8Array(32).fill(seeds[0]!)), backend: laptop.backend, fault });
  linkOverGate(ends[1]!, "answerer", { homes: () => [{ key: wireKey(new Uint8Array(32).fill(seeds[1]!)), backend: phone.backend }], fault });
  for (const { url, heads } of [...made].reverse()) expect((await phone.acts.text(url, heads)) === (await laptop.acts.text(url, heads))).toBe(true);
  expect([...faults, ...await laptop.acts.faults(), ...await phone.acts.faults()]).toEqual([]);
});

test("a guest with one seat overhears nothing of the rest: no other document's address, lock, piece or device crosses the link", async () => {
  const rests = [memoryRest(), memoryRest(), memoryRest()], seeds = [81, 82, 83];
  const vessels = await Promise.all(rests.map((rest, i) => standVessel(seeds[i]!, { ...rest, pieces: rest.pieces_ })));
  const [host, sibling, guest] = vessels as [typeof vessels[0], typeof vessels[0], typeof vessels[0]];
  const cards = await Promise.all(vessels.map((v) => v.acts.card()));
  await host.acts.meet(cards[1]!); await host.acts.meet(cards[2]!); await sibling.acts.meet(cards[0]!); await guest.acts.meet(cards[0]!);

  // The private document stands, with a sibling device seated on it, before the guest ever links.
  const secret = await host.acts.create(); await host.acts.seat(secret.store, sibling.id, "edit"); await host.acts.write(secret.url, 0, 4, 64);
  const secretLocks = [...rests[0]!.pieces.keys()];
  const { url } = await host.acts.create(), shared = { url, store: [...rests[0]!.pieces.keys()].find((lock) => !secretLocks.includes(lock))! };
  expect(shared.store).not.toBe(secret.store);
  await host.acts.seat(shared.store, guest.id, "edit"); await host.acts.write(shared.url, 0, 2, 64);

  const ends = channels(), crossed: Uint8Array[] = [], faults: string[] = [], fault = (where: string, error: unknown): void => { faults.push(`${where} ${String(error)}`); };
  /** The host's backend, its words to the guest kept as they leave, before the wire seals them. */
  const heard = (backend: typeof host.backend) => {
    const made = new Map<object, { peer: string; send(m: Uint8Array): void }>();
    const over = (link: { peer: string; send(m: Uint8Array): void }) => made.get(link) ?? made.set(link, { peer: link.peer, send: (m) => { crossed.push(Uint8Array.from(m)); link.send(m); } }).get(link)!;
    return { link: (l: Parameters<typeof backend.link>[0]) => backend.link(over(l)), unlink: (l: Parameters<typeof backend.unlink>[0]) => backend.unlink(over(l)), trade: { hear: (l: Parameters<typeof backend.link>[0], m: Uint8Array) => backend.trade.hear(over(l), m) } };
  };
  const link = (at: number, vessel: number, end: "caller" | "answerer") => new Promise<string>((stood) => {
    const backend = vessel === 0 ? heard(vessels[0]!.backend) : vessels[vessel]!.backend;
    const home = { key: wireKey(new Uint8Array(32).fill(seeds[vessel]!)), backend };
    if (end === "caller") linkOverGate(ends[at]!, end, { ...home, stood, fault }); else linkOverGate(ends[at]!, end, { homes: () => [home], stood, fault });
  });
  await Promise.all([link(0, 2, "caller"), link(1, 0, "answerer")]);
  await guest.acts.until(shared.url, 2);
  // And what happens to it while the guest listens stays as quiet.
  await host.acts.write(secret.url, 4, 3, 64); await host.acts.write(shared.url, 2, 1, 64);
  expect(await guest.acts.until(shared.url, 3)).toBe(3);

  const hexOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex"), text = crossed.map((m) => Buffer.from(m).toString("latin1")).join("\n"), raw = crossed.map(hexOf).join("|");
  const names = secretLocks.flatMap((lock) => [...rests[0]!.pieces.get(lock)!.keys()]);
  expect(crossed.length).toBeGreaterThan(2);
  expect(names.length).toBeGreaterThan(2);
  // The shared document's lock and pieces do cross in these same bytes, so the look below reads the right place.
  for (const word of [shared.store, ...rests[0]!.pieces.get(shared.store)!.keys()].slice(0, 2)) expect(text + raw).toContain(word);
  for (const word of [secret.store, sibling.id, ...secretLocks, ...names]) { expect(text, word).not.toContain(word); expect(raw, word).not.toContain(word); }
  expect(faults).toEqual([]);
});
