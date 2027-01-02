/** Two devices and a relay under automerge-repo 3: what each one's documents read after dropped links, restarts and a removal. */
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { expect, test } from "vitest";
import { addressOfDocument, openRepo, parseAutomergeUrl, stringifyAutomergeUrl, type AutomergeUrl, type BinaryDocumentId, type DocHandle, type Repo } from "@lararium/mesh/automerge-repo";
import type { PieceLink, PieceRest } from "@lararium/mesh/piece-trade";
import { Encrypted } from "@keyhive/keyhive/slim";
import { hiveUnframed } from "@lararium/mesh/hive-rest";
import { Hive, type HiveRest } from "../src/hive.js";
import { HiveBackend, type Fold, type FoldNotes } from "../src/hive-backend.js";
import { hex, sha256BytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { automergeSave } from "@lararium/mesh/automerge";
import { decodeChange, getAllChanges } from "@automerge/automerge";
import { portBackend, serveBackend } from "@lararium/mesh/backend-port";

type Note = { words: Record<string, string> };

/** One vessel over its own two rests; `stand` opens it anew from them alone. */
class Vessel {
  hive!: Hive; backend!: HiveBackend; repo!: Repo;
  readonly pieces = new Map<string, Map<string, Uint8Array>>();
  readonly faults: string[] = [];
  /** Where each fault arose, whole. */
  readonly wheres: string[] = [];
  readonly folds = new Map<string, Fold[]>();
  readonly locks: [string, string][] = [];
  readsSince = 0;
  #archive: Uint8Array | null = null;
  constructor(private readonly seed: number, private readonly circle?: () => string) {}
  get circleNow(): string | undefined { return this.circle?.(); }
  async stand(): Promise<this> {
    const rest: HiveRest = { read: async () => this.#archive, swap: async (next) => { this.#archive = Uint8Array.from(next); } };
    const at = (store: string): Map<string, Uint8Array> => this.pieces.get(store) ?? this.pieces.set(store, new Map()).get(store)!;
    const pieces: PieceRest = { names: async (s) => [...at(s).keys()], read: async (s, n) => { this.readsSince += 1; return at(s).get(n) ?? null; }, write: async (s, n, p) => { at(s).set(n, p); }, drop: async (s) => { this.pieces.delete(s); } };
    const folds: FoldNotes = { read: async (s) => this.folds.get(s) ?? [], write: async (s, fold) => { this.folds.set(s, [...(this.folds.get(s) ?? []).filter((one) => one.name !== fold.name), fold]); }, drop: async (s) => { this.folds.delete(s); } };
    this.readsSince = 0;
    this.hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(this.seed), rest });
    const circle = this.circle?.();
    this.backend = new HiveBackend({ hive: this.hive, rest: pieces, folds, locks: { all: async () => [...this.locks], add: async (store, lock) => { this.locks.push([store, lock]); } }, ...(circle ? { circle } : {}), fault: (where, error) => { this.wheres.push(where); this.faults.push(`${where.slice(0, 8)}: ${String(error)}`); } });
    this.repo = openRepo({ backend: this.backend });
    return this;
  }
}

/** A wire between two vessels. It drops everything past `last` messages; `settle` waits until nothing travels. */
function wire(a: Vessel, b: Vessel, last = Infinity): { open(): Promise<void>; settle(): Promise<void>; cut(): void } {
  let up = true, passed = 0, busy = 0;
  const end = (to: Vessel, back: () => PieceLink): PieceLink => ({ peer: to.hive.id, send: (message) => {
    if (!up || ++passed > last) { up = false; return; }
    busy += 1; void to.backend.trade.hear(back(), Uint8Array.from(message)).finally(() => { busy -= 1; });
  } });
  const toB: PieceLink = end(b, () => toA), toA: PieceLink = end(a, () => toB);
  return {
    open: async () => { await Promise.all([a.backend.link(toB), b.backend.link(toA)]); },
    settle: async () => { for (let quiet = 0; quiet < 5;) { await new Promise((r) => setImmediate(r)); quiet = busy === 0 ? quiet + 1 : 0; } },
    cut: () => { up = false; void a.backend.unlink(toB); void b.backend.unlink(toA); },
  };
}
/** A peer's message that hands one piece over. */
const given = (store: string, piece: Uint8Array): Uint8Array => { const head = new TextEncoder().encode(JSON.stringify({ t: "give", store, sizes: [piece.length] })), out = new Uint8Array(5 + head.length + piece.length); out[0] = 1; new DataView(out.buffer).setUint32(1, head.length); out.set(head, 5); out.set(piece, 5 + head.length); return out; };
const write = async (at: Vessel, doc: DocHandle<Note>, key: string, word: string): Promise<void> => { await doc.change((d) => { d.words[key] = word; }); await at.repo.flush(); };
const words = (doc: DocHandle<Note>): Record<string, string> => ({ ...doc.doc()?.words });
const reads = async (doc: DocHandle<Note>, wanted: Record<string, string>): Promise<void> => { await expect.poll(() => words(doc), { timeout: 5000, interval: 10 }).toEqual(wanted); };


async function household(): Promise<{ laptop: Vessel; phone: Vessel; relay: Vessel; root: Hive; circle: string }> {
  let circle = "";
  // A face's record spells its circle `0x…`; a seat list never does.
  const spelled = (): string => circle && `0x${circle}`;
  const root = await Hive.open({ seed: async () => new Uint8Array(32).fill(90), rest: { read: async () => null, swap: async () => {} } });
  const [laptop, phone, relay] = await Promise.all([new Vessel(91, spelled).stand(), new Vessel(92, spelled).stand(), new Vessel(93).stand()]);
  const all = [root, laptop!.hive, phone!.hive, relay!.hive];
  for (const x of all) for (const y of all) if (x !== y) await x.meet(await y.card());
  circle = await root.circleBorn(laptop!.hive.id);
  await laptop!.hive.hear(await root.eventsFor(laptop!.hive.id));
  await laptop!.hive.seat(circle, phone!.hive.id, "edit");
  await phone!.hive.hear(await laptop!.hive.eventsFor(phone!.hive.id));
  await laptop!.stand(); await phone!.stand();
  return { laptop: laptop!, phone: phone!, relay: relay!, root, circle };
}

test("two devices that never meet read alike through a relay that opens nothing, over links cut at any message, across restarts", async () => {
  const { laptop, phone, relay } = await household();
  let mine = await laptop.repo.create<Note>({ words: {} });
  await write(laptop, mine, "a", "from the laptop");
  const url: AutomergeUrl = mine.url, store = [...laptop.pieces.keys()][0]!;
  await laptop.hive.seat(store, relay.hive.id, "relay");
  await relay.backend.carry(store);
  for (let last = 1; last <= 6; last += 1) { const cut = wire(laptop, relay, last); await cut.open(); await cut.settle(); cut.cut(); }
  let up = wire(laptop, relay); await up.open(); await up.settle();
  const down = wire(relay, phone); await down.open(); await down.settle();
  let theirs = await phone.repo.find<Note>(url);
  await reads(theirs, { a: "from the laptop" });
  await write(phone, theirs, "b", "from the phone"); await reads(mine, { a: "from the laptop", b: "from the phone" });

  up.cut(); down.cut();
  await write(laptop, mine, "c", "apart"); await write(phone, theirs, "d", "apart too");
  await laptop.stand(); await phone.stand(); await relay.stand(); await relay.backend.carry(store);
  mine = await laptop.repo.find<Note>(url); theirs = await phone.repo.find<Note>(url);
  await reads(mine, { a: "from the laptop", b: "from the phone", c: "apart" });
  up = wire(laptop, relay); await up.open(); const last = wire(relay, phone); await last.open(); await up.settle(); await last.settle();
  const all = { a: "from the laptop", b: "from the phone", c: "apart", d: "apart too" };
  await reads(mine, all); await reads(theirs, all);
  expect(await relay.hive.open(store, [...relay.pieces.get(store)!.values()][0]!)).toBeNull();
  expect([...laptop.faults, ...phone.faults, ...relay.faults]).toEqual([]);
});

test("a removed device's honest words stay, its late ones never enter a document", async () => {
  const { laptop, phone, root, circle } = await household();
  const mine = await laptop.repo.create<Note>({ words: {} }), url = mine.url, store = [...laptop.pieces.keys()][0]!;
  const link = wire(laptop, phone); await link.open(); await link.settle();
  const theirs = await phone.repo.find<Note>(url);
  await write(phone, theirs, "honest", "yes"); await reads(mine, { honest: "yes" });
  await write(laptop, mine, "onward", "yes"); link.cut();

  for (const at of [laptop, phone]) await root.hear(await at.hive.eventsFor(root.id));
  await root.unseat(circle, phone.hive.id);
  await write(phone, theirs, "late", "no");
  await laptop.hive.hear(await root.eventsFor(laptop.hive.id));
  // The thief hands its piece over by a friend's hand: the bytes simply rest on the laptop.
  for (const [name, piece] of phone.pieces.get(store)!) laptop.pieces.get(store)!.set(name, piece);
  await laptop.stand();
  const again = await laptop.repo.find<Note>(url);
  await reads(again, { honest: "yes", onward: "yes" });
  await write(laptop, again, "after", "yes");
  expect(words(again)).toEqual({ honest: "yes", onward: "yes", after: "yes" });
});

test("a search ends once every linked peer has spoken, and a document that comes later still opens", async () => {
  const { laptop, phone, relay } = await household();
  const mine = await laptop.repo.create<Note>({ words: { a: "late" } }), store = [...laptop.pieces.keys()][0]!;
  await laptop.repo.flush();
  // A peer whose link stands and which says nothing yet: the phone goes on asking.
  let answer: (() => void) | null = null;
  const toPhone: PieceLink = { peer: phone.hive.id, send: (message) => { void phone.backend.trade.hear(toRelay, message); } };
  const toRelay: PieceLink = { peer: relay.hive.id, send: (message) => { const prior = answer; answer = () => { prior?.(); void relay.backend.trade.hear(toPhone, message); }; } };
  await phone.backend.link(toRelay);
  const query = phone.repo.query<Note>(mine.url), at = (): string => query.state().status;
  await phone.backend.flush();
  expect(at()).toBe("loading");
  await relay.backend.link(toPhone); answer!();
  await expect.poll(at, { interval: 10 }).toBe("unavailable");
  expect(phone.pieces.get(store)?.size ?? 0).toBe(0);

  const direct = wire(laptop, phone); await direct.open(); await direct.settle();
  await expect.poll(at, { interval: 10 }).toBe("ready");
  expect([...laptop.faults, ...phone.faults, ...relay.faults]).toEqual([]);
});

test("words that arrive newest first all enter the document", async () => {
  const { laptop, phone } = await household();
  const mine = await laptop.repo.create<Note>({ words: {} }), store = [...laptop.pieces.keys()][0]!;
  const start = wire(laptop, phone); await start.open(); await start.settle();
  const theirs = await phone.repo.find<Note>(mine.url), before = laptop.pieces.get(store)!.size;
  start.cut();
  for (const key of ["a", "b", "c"]) await write(laptop, mine, key, key);
  const link: PieceLink = { peer: laptop.hive.id, send: () => {} };
  await phone.backend.link(link);
  for (const piece of [...laptop.pieces.get(store)!.values()].slice(before).reverse()) await phone.backend.trade.hear(link, given(store, piece));
  await reads(theirs, { a: "a", b: "b", c: "c" });
});

test("an opening reads the folds and passes by what they hold; a fold whose writer left covers nothing", async () => {
  const { laptop, phone, root, circle } = await household();
  const mine = await laptop.repo.create<Note>({ words: {} }), url = mine.url, store = [...laptop.pieces.keys()][0]!;
  const link = wire(laptop, phone); await link.open(); await link.settle();
  const theirs = await phone.repo.find<Note>(url);
  let n = 0;
  while ((phone.folds.get(store) ?? []).length < 2) { for (let k = 0; k < 20; k += 1) await theirs.change((d) => { d.words[`${n += 1}`] = "w"; }); await phone.repo.flush(); }
  await expect.poll(() => Object.keys(words(mine)).length, { interval: 20 }).toBe(n);
  await write(laptop, mine, "onward", "yes"); await link.settle();
  const held = laptop.pieces.get(store)!.size, all = words(mine);
  expect(laptop.folds.get(store)!.length, "each vessel notes a peer's folds for itself").toBeGreaterThan(0);
  link.cut();

  await laptop.stand();
  await reads(await laptop.repo.find<Note>(url), all);
  const over = new Set(laptop.folds.get(store)!.flatMap((fold) => fold.over));
  expect(over.size).toBeGreaterThan(20);
  expect(laptop.readsSince).toBe(held - over.size);

  // The phone leaves, and its late words come beside a fold of its own that no seated word follows.
  for (const at of [laptop, phone]) await root.hear(await at.hive.eventsFor(root.id));
  await root.unseat(circle, phone.hive.id);
  await laptop.hive.hear(await root.eventsFor(laptop.hive.id));
  await laptop.stand();
  await reads(await laptop.repo.find<Note>(url), all);
  expect(laptop.readsSince).toBeGreaterThan(held - over.size);
});

test("small pieces that came after their fold join its note at the next opening", async () => {
  const { laptop, phone } = await household();
  const mine = await laptop.repo.create<Note>({ words: {} }), store = [...laptop.pieces.keys()][0]!;
  let n = 0;
  while ((laptop.folds.get(store) ?? []).length < 1) { for (let k = 0; k < 20; k += 1) await mine.change((d) => { d.words[`${n += 1}`] = "w"; }); await laptop.repo.flush(); }
  // The phone takes the pieces in, widest first, as a newcomer may.
  const link: PieceLink = { peer: laptop.hive.id, send: () => {} };
  await phone.hive.hear(await laptop.hive.eventsFor(phone.hive.id)); await phone.backend.link(link);
  const theirs = phone.repo.query<Note>(mine.url);
  await phone.backend.flush();
  for (const piece of [...laptop.pieces.get(store)!.values()].sort((a, b) => b.length - a.length)) await phone.backend.trade.hear(link, given(store, piece));
  await expect.poll(() => theirs.state().status).toBe("ready");
  const held = phone.pieces.get(store)!.size, stood: number[] = [];
  for (let k = 0; k < 2; k += 1) { await phone.stand(); await reads(await phone.repo.find<Note>(mine.url), words(mine)); stood.push(phone.readsSince); }
  // The changes' own hashes decide where folds fall, so one or two may stand here.
  expect(stood[1]).toBe(held - new Set(phone.folds.get(store)!.flatMap((fold) => fold.over)).size);
  expect(stood[1]).toBeLessThan(stood[0]!);
});

test("two workers write one document through ports over the vessel's one backend; a port reaches only what the vessel allows, and one that falls stops nobody else", async () => {
  const { laptop } = await household();
  const reach = new Set<string>();
  const worker = (): { repo: Repo; fall(): void } => {
    const { port1, port2 } = new MessageChannel();
    serveBackend(laptop.backend, port1, (act, id) => act === "create" || act !== "delete" && reach.has(id!));
    return { repo: openRepo({ backend: portBackend(port2) }), fall: () => { port1.close(); } };
  };
  const daemon = worker(), wiki = worker();
  const made = await daemon.repo.create<Note>({ words: {} }), store = [...laptop.pieces.keys()][0]!;
  await expect(wiki.repo.find<Note>(made.url)).rejects.toThrow();
  await expect(wiki.repo.delete(made.url)).rejects.toThrow(/deletion failed/);

  reach.add(store);
  const wiki2 = worker(), seen = await wiki2.repo.find<Note>(made.url);
  await made.change((d) => { d.words["a"] = "from the daemon"; });
  await seen.change((d) => { d.words["b"] = "from the wiki"; });
  await Promise.all([daemon.repo.flush(), wiki2.repo.flush()]);
  await reads(made, { a: "from the daemon", b: "from the wiki" });
  await reads(seen, { a: "from the daemon", b: "from the wiki" });

  daemon.fall();
  await expect.poll(async () => daemon.repo.create<Note>({ words: {} }).then(() => "stood", () => "refused")).toBe("refused");
  await seen.change((d) => { d.words["c"] = "after the fall"; });
  await wiki2.repo.flush();
  await laptop.stand();
  await reads(await laptop.repo.find<Note>(made.url), { a: "from the daemon", b: "from the wiki", c: "after the fall" });
  expect(laptop.faults).toEqual([]);
});

test("two strangers find one public board at its computed address, and a private document sixteen bytes long refuses", async () => {
  const [one, two] = await Promise.all([new Vessel(41).stand(), new Vessel(42).stand()]), astray = sha256BytesSync(utf8Bytes("board:nexus")).slice(0, 16);
  const url = deterministicDocUrl("board:nexus");
  const blank = automergeSave(pinnedDoc<Note>({ words: {} }));
  await expect(one.repo.import<Note>(blank, { docId: parseAutomergeUrl(stringifyAutomergeUrl({ documentId: astray as BinaryDocumentId })).documentId })).rejects.toThrow();
  expect(one.pieces.size, "the refusal came before any byte rested").toBe(0);

  const [mine, theirs] = await Promise.all([one, two].map(async (at) => await at.repo.import<Note>(blank, { docId: parseAutomergeUrl(url).documentId })));
  await write(one, mine!, "a", "from one"); await write(two, theirs!, "b", "from two");
  for (const vessel of [one, two]) for (const other of [one, two]) if (vessel !== other) await vessel.hive.meet(await other.hive.card());
  const between = wire(one, two); await between.open(); await between.settle();
  for (const doc of [mine!, theirs!]) await reads(doc, { a: "from one", b: "from two" });
  await one.stand();
  await reads(await one.repo.find<Note>(url), { a: "from one", b: "from two" });
  expect([...one.faults, ...two.faults]).toEqual([]);
});

test("two workers that write the same two documents leave an author name of their own in each, and none comes twice", async () => {
  const { laptop } = await household(), ids = new Set<string>(), authors: string[] = [];
  const worker = (): Repo => { const { port1, port2 } = new MessageChannel(); serveBackend(laptop.backend, port1, (_act, id) => ids.has(id!)); return openRepo({ backend: portBackend(port2) }); };
  const made = await Promise.all([1, 2].map(async () => await laptop.repo.create<Note>({ words: {} })));
  await laptop.repo.flush();
  for (const store of laptop.pieces.keys()) ids.add(store);
  for (const [n, repo] of [worker(), worker()].entries()) for (const doc of made) { const held = await repo.find<Note>(doc.url); await held.change((d) => { d.words[`w${n}`] = "mine"; }); await repo.flush(); }
  for (const doc of made) { await reads(doc, { w0: "mine", w1: "mine" }); authors.push(...new Set(getAllChanges(doc.doc()!).map((c) => decodeChange(c).actor))); }
  expect(authors).toHaveLength(6);
  expect(new Set(authors).size).toBe(6);
});

/** A layer's address as each device of a face computes it: all 32 bytes, from words the face alone holds. */
const layer = (name: string): { url: AutomergeUrl; store: string; blank: Uint8Array } => {
  const id = sha256BytesSync(utf8Bytes(`secret of the face/${name}`));
  return { url: stringifyAutomergeUrl({ documentId: id as BinaryDocumentId }), store: hex(id), blank: automergeSave(pinnedDoc<Note>({ words: {} })) };
};
const begins = async (at: Vessel, one: ReturnType<typeof layer>): Promise<DocHandle<Note>> => { const doc = await at.repo.import<Note>(one.blank, { docId: parseAutomergeUrl(one.url).documentId }); await at.repo.flush(); return doc; };

test("two devices begin one layer apart, and a relay that opens nothing joins them in one document under two locks", async () => {
  const { laptop, phone, relay } = await household(), wiki = layer("recipes/working");
  let mine = await begins(laptop, wiki), theirs = await begins(phone, wiki);
  await write(laptop, mine, "a", "from the laptop"); await write(phone, theirs, "b", "from the phone");
  const [A] = laptop.pieces.keys(), [B] = phone.pieces.keys();
  expect(new Set([A, B, wiki.store]).size, "each made a lock of its own, and neither names the document").toBe(3);
  await laptop.hive.seat(A!, relay.hive.id, "relay"); await phone.hive.seat(B!, relay.hive.id, "relay");
  await relay.backend.carry(wiki.store);
  const one = wire(laptop, relay), two = wire(relay, phone);
  await one.open(); await two.open(); await one.settle(); await two.settle(); await one.settle();
  const both = { a: "from the laptop", b: "from the phone" };
  await reads(mine, both); await reads(theirs, both);
  expect(mine.heads()).toEqual(theirs.heads());
  for (const [lock, pieces] of relay.pieces) for (const piece of pieces.values()) expect(await relay.hive.open(lock, piece)).toBeNull();

  // Met, both seal under the lock that sorts first; a restart reads both.
  const first = [A!, B!].sort()[0]!, at = { mine: laptop.pieces.get(first)!.size };
  await write(phone, theirs, "c", "on"); await write(laptop, mine, "d", "on"); await one.settle(); await two.settle();
  const all = { ...both, c: "on", d: "on" };
  await reads(mine, all); await reads(theirs, all);
  await expect.poll(() => laptop.pieces.get(first)!.size - at.mine, { interval: 10 }).toBeGreaterThanOrEqual(2);
  one.cut(); two.cut();
  await laptop.stand(); await phone.stand();
  mine = await laptop.repo.find<Note>(wiki.url); theirs = await phone.repo.find<Note>(wiki.url);
  await reads(mine, all); await reads(theirs, all);
  expect([...laptop.pieces.keys()].sort()).toEqual([A!, B!].sort());
  expect([...laptop.faults, ...phone.faults, ...relay.faults]).toEqual([]);
});

test("RED a home that holds words under a lock nobody told it of says so, once, and falls silent when somebody does", async () => {
  const { laptop } = await household(), wiki = layer("recipes/untold"), guest = new Vessel(98);
  await guest.stand();
  await laptop.hive.meet(await guest.hive.card()); await guest.hive.meet(await laptop.hive.card());
  const mine = await begins(laptop, wiki); await write(laptop, mine, "a", "ours");
  const lock = [...laptop.pieces.keys()][0]!;
  await laptop.hive.seat(lock, guest.hive.id, "edit"); await guest.hive.hear(await laptop.hive.eventsFor(guest.hive.id));
  // CONTROL: an address where nothing rests stays quiet.
  const nothing = guest.backend.open(layer("recipes/empty").store as never); await guest.backend.trusts(layer("recipes/empty").store as never); await nothing.close();
  expect(guest.faults).toEqual([]);
  const shared = wire(laptop, guest); await shared.open(); await shared.settle();
  const waiting = guest.backend.open(wiki.store as never); await guest.backend.trusts(wiki.store as never); await shared.settle();
  const again = guest.backend.open(wiki.store as never); await guest.backend.trusts(wiki.store as never);
  expect(guest.faults.filter((said) => said.includes("words-uncounted"))).toHaveLength(1);
  expect(guest.faults.join()).toContain(lock);
  expect(guest.backend.uncounted(wiki.store), "whoever asks reads why, with no key in the sentence").toBe("its words rest on this device, and nobody here has said whose lock guards them");
  await guest.backend.handed(wiki.store as never, [lock]);
  await reads(await guest.repo.find<Note>(wiki.url), { a: "ours" });
  expect(guest.faults.filter((said) => said.includes("words-uncounted"))).toHaveLength(1);
  expect(guest.backend.uncounted(wiki.store)).toBeNull();
  await waiting.close(); await again.close(); shared.cut();
});

test("a guest's own lock over our layer opens and enters nothing, and a guest reads each lock the share hands over", async () => {
  const { laptop, phone } = await household(), wiki = layer("recipes/shared"), guest = new Vessel(97);
  await guest.stand();
  await laptop.hive.meet(await guest.hive.card()); await guest.hive.meet(await laptop.hive.card());
  const mine = await begins(laptop, wiki), theirs = await begins(phone, wiki);
  await write(laptop, mine, "a", "ours"); await write(phone, theirs, "b", "ours too");
  const home = wire(laptop, phone); await home.open(); await home.settle(); await reads(mine, { a: "ours", b: "ours too" });
  const locks = [...laptop.pieces.keys()];
  for (const lock of locks) await laptop.hive.seat(lock, guest.hive.id, "edit");
  await guest.hive.hear(await laptop.hive.eventsFor(guest.hive.id));
  // No link stands yet, so no claim named a lock here: the hand-over alone says which locks guard the layer.
  expect(await guest.backend.holds(wiki.store), "before the hand-over").toBe(false);
  await guest.backend.handed(wiki.store as never, locks);
  expect(await guest.backend.holds(wiki.store), "a seat on a handed lock reads the layer").toBe(true);
  await guest.backend.handed("ab".repeat(16) as never, ["cd".repeat(32)]);
  expect(await guest.backend.holds("ab".repeat(16)), "CONTROL: a handed lock with no seat on it reads nothing").toBe(false);
  const shared = wire(laptop, guest); await shared.open(); await shared.settle();
  await reads(await guest.repo.find<Note>(wiki.url), { a: "ours", b: "ours too" });
  shared.cut();

  // The guest begins the same address under a lock of its own and seats our circle on it.
  guest.locks.length = 0; guest.pieces.clear();
  const circle = laptop.circleNow!; await guest.hive.hear(await laptop.hive.eventsFor(guest.hive.id)); await guest.stand();
  const own = await begins(guest, wiki); await write(guest, own, "c", "poison");
  const lock = guest.locks.map(([, one]) => one).find((one) => !locks.includes(one))!;
  await guest.hive.seat(lock, circle, "edit");
  const again = wire(laptop, guest); await again.open(); await again.settle();
  await expect.poll(() => laptop.pieces.get(lock)?.size ?? 0, { interval: 10 }).toBeGreaterThan(0);
  await write(laptop, mine, "d", "onward");
  expect(words(mine)).toEqual({ a: "ours", b: "ours too", d: "onward" });
});

test("a device that begins a document before it hears of its circle carries its words into the circle's own lock once the circle arrives", async () => {
  let circle = "";
  const root = await Hive.open({ seed: async () => new Uint8Array(32).fill(80), rest: { read: async () => null, swap: async () => {} } });
  const laptop = await new Vessel(81, () => circle).stand(), phone = new Vessel(82, () => circle);
  await laptop.hive.meet(await root.card()); await root.meet(await laptop.hive.card());
  circle = await root.circleBorn(laptop.hive.id);
  await laptop.hive.hear(await root.eventsFor(laptop.hive.id));
  await laptop.stand(); await phone.stand();
  expect(await phone.hive.knows(circle), "control: the phone heard nothing of its circle yet").toBe(false);
  const one = layer("begun-early"), early = await begins(phone, one);
  await write(phone, early, "phone", "before the grant");
  const [[, lock]] = phone.locks as [[string, string]];
  expect([...await phone.hive.seats(lock)], "its own lock, until the circle comes").toEqual([[phone.hive.id, "admin"]]);
  const relay = await new Vessel(83).stand();
  await phone.hive.meet(await relay.hive.card()); await phone.hive.seat(lock, relay.hive.id, "relay");
  const card = await phone.hive.card();
  await laptop.hive.meet(card); await phone.hive.meet(await laptop.hive.card());
  await laptop.hive.seat(circle, phone.hive.id, "edit");
  await phone.hive.hear(await laptop.hive.eventsFor(phone.hive.id));
  const pieces = (): number[] => [...phone.pieces.values()].map((held) => held.size);
  await phone.stand();   // a stop falls between the circle's arrival and the carrying: the next start finds it
  await phone.backend.news(); await phone.backend.flush();
  const now = await phone.backend.locks([...phone.locks][0]![0] as never), born = now.find((one) => one !== lock)!;
  expect([...await phone.hive.seats(born)], "the circle bore the new lock, and the phone writes there through the circle").toEqual(expect.arrayContaining([[circle, "admin"], [relay.hive.id, "relay"]]));
  expect((await phone.hive.seats(born)).has(phone.hive.id), "the phone holds no seat of its own there").toBe(false);
  const carried = pieces();
  await phone.stand(); await phone.backend.news(); await phone.backend.flush();
  expect(pieces(), "a second start carries nothing twice").toEqual(carried);
  const again = await phone.repo.find<Note>(one.url as AutomergeUrl);
  expect(words(again)).toEqual({ phone: "before the grant" });
  const link = wire(phone, laptop);
  await link.open(); await link.settle();
  const read = await laptop.repo.find<Note>(one.url as AutomergeUrl);
  await reads(read, { phone: "before the grant" });
  await write(laptop, read, "laptop", "after it"); await link.settle();
  await reads(again, { phone: "before the grant", laptop: "after it" });
  await write(phone, again, "later", "both"); await link.settle();
  await reads(read, { phone: "before the grant", laptop: "after it", later: "both" });
  expect([...laptop.faults, ...phone.faults]).toEqual([]);
});

/**
 * A document of five changes, each resting as its own small piece, and the store that holds them. Repo folds older changes
 * into one more piece at a change whose hash begins with a zero byte (one in 256), and a spoiled small piece then costs no
 * word, so a document that met one gives way to the next.
 */
async function fiveSmallPieces(at: Vessel): Promise<{ made: DocHandle<Note>; store: string; pieces: Map<string, Uint8Array> }> {
  for (;;) {
    const made = await at.repo.create<Note>({ words: {} });
    await at.repo.flush();
    for (const key of ["a", "b", "c", "d"]) await write(at, made, key, key);
    if (getAllChanges(made.doc()!).some((change) => decodeChange(change).hash.startsWith("00"))) continue;
    const [store, pieces] = [...at.pieces].at(-1)!;
    expect(pieces.size, "control: each change rests as its own piece").toBe(5);
    return { made, store, pieces };
  }
}

/** One document of five small pieces over one vessel, then one byte of one resting piece altered and the vessel stood again. */
async function damaged(at: number): Promise<{ laptop: Vessel; url: AutomergeUrl; store: string; name: string; before: Map<string, Uint8Array> }> {
  const laptop = await new Vessel(95).stand();
  const { made, store: lock, pieces } = await fiveSmallPieces(laptop);
  await laptop.repo.shutdown(); await laptop.backend.close(); await laptop.hive.close();
  const [name, piece] = [...pieces][at]!, torn = Uint8Array.from(piece);
  torn[torn.length >> 1]! ^= 1;
  pieces.set(name, torn);
  const before = new Map(pieces);
  await laptop.stand();
  return { laptop, url: made.url, store: lock, name, before };
}

const DOC = (url: AutomergeUrl): string => addressOfDocument(parseAutomergeUrl(url).documentId);
test("one altered byte in a later piece spoils that piece alone: the document opens, the earlier changes read, the fault names the piece, and every piece stays", async () => {
  const { laptop, url, store, name, before } = await damaged(3);
  const query = laptop.repo.query<Note>(url);
  await expect.poll(() => laptop.wheres, { timeout: 5000, interval: 10 }).toEqual([`${store}/${name}`, DOC(url)]);
  expect(laptop.pieces.get(store)).toEqual(before);
  await expect.poll(() => query.state().status, { timeout: 5000, interval: 10 }).toBe("ready");
  const doc = await laptop.repo.find<Note>(url);
  await reads(doc, { a: "a", b: "b" });
  await write(laptop, doc, "e", "written meanwhile"); await reads(doc, { a: "a", b: "b", e: "written meanwhile" });
});

test("a spoiled piece comes back whole from another device, and the words behind it enter with it", async () => {
  const { laptop, phone } = await household();
  const { made, store, pieces } = await fiveSmallPieces(laptop), url = made.url;
  const first = wire(laptop, phone); await first.open(); await first.settle();
  await reads(await phone.repo.find<Note>(url), { a: "a", b: "b", c: "c", d: "d" }); first.cut();
  const [name, whole] = [...pieces][3]!, torn = Uint8Array.from(whole);
  torn[torn.length >> 1]! ^= 1; pieces.set(name, torn);
  await laptop.stand();
  const doc = await laptop.repo.find<Note>(url);
  await reads(doc, { a: "a", b: "b" });
  const again = wire(laptop, phone); await again.open(); await again.settle();
  await reads(doc, { a: "a", b: "b", c: "c", d: "d" });
  expect(laptop.pieces.get(store)!.get(name), "the true bytes rest over the spoiled ones").toEqual(whole);
  expect(phone.faults).toEqual([]);
});

test("one altered byte in the first change's piece: the open settles, the fault names the piece, nothing new rests at the address", async () => {
  const { laptop, url, store, name, before } = await damaged(0);
  const query = laptop.repo.query<Note>(url);
  await expect.poll(() => laptop.wheres, { timeout: 5000, interval: 10 }).toEqual([`${store}/${name}`, DOC(url)]);
  expect(laptop.pieces.get(store)).toEqual(before);
  await expect.poll(() => query.state().status, { timeout: 5000, interval: 10 }).toBe("unavailable");
  expect(laptop.pieces.get(store)).toEqual(before);
});

test("a device seated by one sibling opens and writes the document another sibling began meanwhile, once all three meet", async () => {
  const { laptop, phone, circle } = await household(), tablet = await new Vessel(94, () => circle).stand();
  const mine = await laptop.repo.create<Note>({ words: { early: "before both" } }); await laptop.repo.flush();
  let near = wire(laptop, phone); await near.open(); await near.settle(); near.cut();
  // Apart: the phone begins a document, and the laptop seats the tablet. Neither hears of the other's act.
  const garden = await phone.repo.create<Note>({ words: { salt: "from the phone" } }); await phone.repo.flush();
  await laptop.hive.meet(await tablet.hive.card()); await tablet.hive.meet(await laptop.hive.card());
  await laptop.hive.seat(circle, tablet.hive.id, "edit"); await tablet.hive.hear(await laptop.hive.eventsFor(tablet.hive.id));
  near = wire(laptop, phone); await near.open(); await near.settle();
  await reads(await laptop.repo.find<Note>(garden.url), { salt: "from the phone" });   // the laptop holds it, so it can pass it on
  const far = wire(laptop, tablet); await far.open(); await far.settle(); await near.settle();
  expect(words(await tablet.repo.find<Note>(mine.url)), "CONTROL: what stood at the seating opens").toEqual({ early: "before both" });
  const theirs = await tablet.repo.find<Note>(garden.url).catch((error: unknown) => { throw new Error(`the tablet opens nothing: ${String(error)}; ${tablet.faults.join(" | ")}`); });
  await reads(theirs, { salt: "from the phone" });
  await write(tablet, theirs, "rope", "from the tablet");
  await reads(garden, { salt: "from the phone", rope: "from the tablet" });
  await tablet.stand();
  await reads(await tablet.repo.find<Note>(garden.url), { salt: "from the phone", rope: "from the tablet" });
  expect([...laptop.faults, ...phone.faults, ...tablet.faults]).toEqual([]);
});

test("one device goes for good: another that never opened its document, and restarted since, hands every word to a third", async () => {
  const { laptop, phone, circle } = await household();
  const garden = await laptop.repo.create<Note>({ words: { seed: "from the laptop" } }); await laptop.repo.flush();
  const near = wire(laptop, phone); await near.open(); await near.settle();
  await write(laptop, garden, "leaf", "later still"); await near.settle(); near.cut();
  await phone.stand();   // the laptop never comes back, and nobody on the phone ever opened the garden
  const tablet = await new Vessel(95, () => circle).stand();
  await phone.hive.meet(await tablet.hive.card()); await tablet.hive.meet(await phone.hive.card());
  await phone.hive.seat(circle, tablet.hive.id, "edit"); await tablet.hive.hear(await phone.hive.eventsFor(tablet.hive.id)); await tablet.stand();
  const far = wire(phone, tablet); await far.open(); await far.settle(); far.cut();
  await reads(await tablet.repo.find<Note>(garden.url), { seed: "from the laptop", leaf: "later still" });
  expect([...laptop.faults, ...phone.faults, ...tablet.faults]).toEqual([]);
});

test("a document born while a telling gathers its key events reaches the peer all the same", async () => {
  const { laptop, phone } = await household(), near = wire(laptop, phone); await near.open(); await near.settle();
  const eventsFor = laptop.hive.eventsFor.bind(laptop.hive), noted = laptop.locks.length;
  let late: Promise<unknown> | null = null;
  laptop.hive.eventsFor = async (who) => {
    const read = await eventsFor(who);
    if (late === null) { late = laptop.repo.create<Note>({ words: { n: "born late" } }); while (laptop.locks.length < noted + 2) await new Promise((r) => setImmediate(r)); }
    return read;
  };
  const first = await laptop.repo.create<Note>({ words: { n: "first" } }); await late; await laptop.repo.flush(); await near.settle();
  expect(first.url).toBeTruthy();
  expect(new Set(phone.locks.map(([, lock]) => lock))).toEqual(new Set(laptop.locks.map(([, lock]) => lock)));
  for (const [, lock] of laptop.locks) expect(phone.pieces.get(lock)?.size).toBe(laptop.pieces.get(lock)?.size);
});

test("a stranger's document takes no room here until somebody opens it, though a seat on it arrived", async () => {
  const { laptop } = await household(), ben = await new Vessel(97).stand();
  const book = await ben.repo.create<Note>({ words: { long: "ben's own" } }); await ben.repo.flush();
  const store = [...ben.pieces.keys()][0]!;
  await ben.hive.meet(await laptop.hive.card()); await laptop.hive.meet(await ben.hive.card());
  await ben.hive.seat(store, laptop.hive.id, "read"); await laptop.hive.hear(await ben.hive.eventsFor(laptop.hive.id));
  const road = wire(ben, laptop); await road.open(); await road.settle();
  expect(laptop.locks.map(([at]) => at), "the laptop heard of the book").toContain(store);
  expect(laptop.pieces.get(store)?.size ?? 0).toBe(0);
  await reads(await laptop.repo.find<Note>(book.url), { long: "ben's own" });
});

test("a word sealed under a fresh key while a sibling seats a newcomer opens there too, whoever meets whom first", async () => {
  const keyOf = (piece: Uint8Array): string => hex(Encrypted.fromBytes(hiveUnframed(piece, "a sealed word")).pcsKeyHash);
  /** Two devices in step on one document, then apart, the phone's word sealed under a key of its own. A first write picks a fresh key in some households only. */
  const apart = async (): Promise<{ laptop: Vessel; phone: Vessel; circle: string; mine: DocHandle<Note> }> => {
    for (let n = 0; n < 200; n++) {
      const { laptop, phone, circle } = await household();
      const mine = await laptop.repo.create<Note>({ words: { early: "before both" } }); await laptop.repo.flush();
      const near = wire(laptop, phone); await near.open(); await near.settle();
      const theirs = await phone.repo.find<Note>(mine.url); await reads(theirs, { early: "before both" }); await phone.repo.flush(); near.cut();
      await write(phone, theirs, "salt", "from the phone");
      if (new Set([...phone.pieces.get(laptop.locks[0]![1])!.values()].map(keyOf)).size > 1) return { laptop, phone, circle, mine };
    }
    throw new Error("no write picked a fresh key in 200 households");
  };
  for (const newcomerFirst of [true, false]) {
    const { laptop, phone, circle, mine } = await apart(), tablet = await new Vessel(94, () => circle).stand(), all = { early: "before both", salt: "from the phone" };
    await laptop.hive.meet(await tablet.hive.card()); await tablet.hive.meet(await laptop.hive.card());
    await laptop.hive.seat(circle, tablet.hive.id, "edit"); await tablet.hive.hear(await laptop.hive.eventsFor(tablet.hive.id));
    const near = wire(laptop, phone), far = wire(laptop, tablet);
    for (const link of newcomerFirst ? [far, near] : [near, far]) { await link.open(); await link.settle(); }
    await reads(await tablet.repo.find<Note>(mine.url), all);
    // One fresh key answers the gap, and nobody answers that key with another.
    await near.settle(); await far.settle();
    const moves = [laptop, phone, tablet].map(({ hive }) => hive.moves);
    for (const { backend } of [laptop, phone, tablet]) await backend.news();
    await near.settle(); await far.settle();
    expect([laptop, phone, tablet].map(({ hive }) => hive.moves)).toEqual(moves);
    expect([...laptop.faults, ...phone.faults, ...tablet.faults]).toEqual([]);
  }
});
