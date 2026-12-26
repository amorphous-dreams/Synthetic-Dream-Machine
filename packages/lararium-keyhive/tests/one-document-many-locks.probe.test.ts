/**
 * One layer keeps one document on every device of a face, even where two devices began it apart. The document's address and its
 * first change come from the name alone; only the lock that seals its pieces comes at random. Two locks then guard one document.
 */
import { afterEach, expect, test } from "vitest";
import { applyChanges, change, clone, decodeChange, from, getAllChanges, getChanges, getConflicts, getHeads, merge, type Doc } from "@automerge/automerge";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { Hive, countedWords, type Opened, type Sealed } from "../src/hive.js";

type Layer = { tiddlers: Record<string, { text: string; tags?: string }> };
const hives: Hive[] = [];
afterEach(async () => { for (const hive of hives.splice(0)) await hive.close(); });
const open = async (seed: number): Promise<Hive> => { const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: { read: async () => null, swap: async () => {} } }); hives.push(hive); return hive; };
const acquaint = async (...all: Hive[]): Promise<void> => { for (const a of all) for (const b of all) if (a !== b) await a.meet(await b.card()); };
const tell = async (from: Hive, to: Hive): Promise<void> => { await to.hear(await from.eventsFor(to.id)); };

/** One device's copy: the layer's one document, and every sealed piece it holds beside the lock that sealed it. */
class Device {
  doc: Doc<Layer> = clone(pinnedDoc<Layer>({ tiddlers: {} }));
  readonly pieces = new Map<string, { lock: string; sealed: Sealed }>();
  constructor(readonly hive: Hive, public lock: string) {}
  async write(fn: (d: Layer) => void): Promise<void> {
    const before = this.doc;
    this.doc = change(before, fn);
    for (const bytes of getChanges(before, this.doc)) this.pieces.set(decodeChange(bytes).hash, { lock: this.lock, sealed: await this.hive.seal(this.lock, bytes) });
  }
  /** Take a peer's pieces: open each with the lock it names, and hand what opened to Automerge as it stands. */
  async take(from: Device): Promise<number> {
    let shut = 0;
    for (const [hash, piece] of from.pieces) {
      if (this.pieces.has(hash)) continue;
      const word = await this.hive.open(piece.lock, piece.sealed.bytes);
      if (word === null || !word.seated) { shut += 1; continue; }
      this.pieces.set(hash, piece);
      [this.doc] = applyChanges(this.doc, [word.plain]);
    }
    return shut;
  }
}

async function family(seed: number): Promise<{ circle: string; laptop: Device; phone: Device }> {
  const [cold, one, two] = [await open(seed), await open(seed + 1), await open(seed + 2)];
  await acquaint(cold, one, two);
  const circle = await cold.circleBorn(one.id);
  await tell(cold, one);
  await one.seat(circle, two.id, "edit");
  await tell(one, two);
  // Apart from here on: each device begins the layer alone, under a lock of its own making.
  return { circle, laptop: new Device(one, await one.storeBorn(circle)), phone: new Device(two, await two.storeBorn(circle)) };
}
const meet = async (a: Device, b: Device): Promise<void> => { await tell(a.hive, b.hive); await tell(b.hive, a.hive); expect([await a.take(b), await b.take(a)]).toEqual([0, 0]); };

test("two devices that began one layer apart hold one document once they meet, and both go on writing in it", async () => {
  const { laptop, phone } = await family(0x11);
  expect(laptop.lock).not.toBe(phone.lock);
  expect(getHeads(laptop.doc), "one beginning on both").toEqual(getHeads(phone.doc));
  await laptop.write((d) => { d.tiddlers["Bread"] = { text: "flour" }; });
  await phone.write((d) => { d.tiddlers["Soup"] = { text: "leeks" }; });
  await meet(laptop, phone);
  expect(getHeads(laptop.doc)).toEqual(getHeads(phone.doc));
  expect(JSON.parse(JSON.stringify(laptop.doc))).toEqual({ tiddlers: { Bread: { text: "flour" }, Soup: { text: "leeks" } } });
  // Two fields of one tiddler, each changed on another device: Automerge joins them, and nobody gets asked.
  await laptop.write((d) => { d.tiddlers["Soup"]!.tags = "winter"; });
  await phone.write((d) => { d.tiddlers["Soup"]!.text = "leeks and potatoes"; });
  await meet(laptop, phone);
  for (const { doc } of [laptop, phone]) expect(JSON.parse(JSON.stringify(doc.tiddlers["Soup"]))).toEqual({ text: "leeks and potatoes", tags: "winter" });
  // Once met, both seal under the lock that sorts first; the other goes on opening what it sealed.
  laptop.lock = phone.lock = [laptop.lock, phone.lock].sort()[0]!;
  await phone.write((d) => { d.tiddlers["Bread"]!.text = "rye"; });
  await meet(laptop, phone);
  expect(laptop.doc.tiddlers["Bread"]!.text).toBe("rye");
  expect(getAllChanges(laptop.doc)).toHaveLength(getAllChanges(phone.doc).length);
});

test("one title begun on both devices keeps both words as Automerge's own conflict; neither gets lost", async () => {
  const { laptop, phone } = await family(0x21);
  await laptop.write((d) => { d.tiddlers["Bread"] = { text: "flour" }; });
  await phone.write((d) => { d.tiddlers["Bread"] = { text: "rye" }; });
  await meet(laptop, phone);
  expect(laptop.doc.tiddlers["Bread"]!.text).toBe(phone.doc.tiddlers["Bread"]!.text);
  expect(Object.values(getConflicts(laptop.doc.tiddlers, "Bread")!).map((t) => (t as unknown as { text: string }).text).sort()).toEqual(["flour", "rye"]);
});

test("a guest seated on both locks reads the one document; seated on one, it reads that half and says how much stays shut", async () => {
  const { laptop, phone } = await family(0x31), guest = new Device(await open(0x3a), "");
  await laptop.write((d) => { d.tiddlers["Bread"] = { text: "flour" }; });
  await phone.write((d) => { d.tiddlers["Soup"] = { text: "leeks" }; });
  await meet(laptop, phone);
  await acquaint(laptop.hive, guest.hive);
  await laptop.hive.seat(laptop.lock, guest.hive.id, "read");
  await tell(laptop.hive, guest.hive);
  expect([await guest.take(laptop), Object.keys(guest.doc.tiddlers)]).toEqual([1, ["Bread"]]);
  await laptop.hive.seat(phone.lock, guest.hive.id, "read");
  await tell(laptop.hive, guest.hive);
  expect([await guest.take(laptop), Object.keys(guest.doc.tiddlers).sort()]).toEqual([0, ["Bread", "Soup"]]);
  expect(getHeads(guest.doc)).toEqual(getHeads(phone.doc));
});

test("CONTROL: without the shared first change, one device's whole list covers the other's", () => {
  const begun = (title: string): Doc<Layer> => from<Layer>({ tiddlers: { [title]: { text: "x" } } });
  const joined = merge(begun("Bread"), begun("Soup"));
  expect(Object.keys(joined.tiddlers)).toHaveLength(1);
});

/** A lock counts where a device of the circle wrote under it: that device's own signed word names the lock. */
const familyLock = async (at: Device, circle: string, from: Device, lock: string): Promise<boolean> => {
  const family = await at.hive.seats(circle);
  for (const piece of from.pieces.values()) if (piece.lock === lock) { const word = await at.hive.open(lock, piece.sealed.bytes); if (word && family.has(word.by)) return true; }
  return false;
};

test("a guest's own lock that seats our circle opens, and still counts for nothing; a sibling device's lock counts at its first word", async () => {
  const { circle, laptop, phone } = await family(0x41), stranger = new Device(await open(0x4a), "");
  await phone.write((d) => { d.tiddlers["Soup"] = { text: "leeks" }; });
  await tell(phone.hive, laptop.hive);
  expect(await familyLock(laptop, circle, phone, phone.lock)).toBe(true);
  await acquaint(laptop.hive, stranger.hive);
  // A stranger who never met the circle cannot seat it at all; a guest on one wiki has met it.
  await laptop.hive.seat(laptop.lock, stranger.hive.id, "read");
  await tell(laptop.hive, stranger.hive);
  stranger.lock = await stranger.hive.storeBorn();
  await stranger.hive.seat(stranger.lock, circle, "edit");
  await stranger.write((d) => { d.tiddlers["Soup"] = { text: "poison" }; });
  await tell(stranger.hive, laptop.hive);
  const [piece] = [...stranger.pieces.values()], word = await laptop.hive.open(stranger.lock, piece!.sealed.bytes);
  expect(word?.seated, "its writer does hold a seat, on its own lock").toBe(true);
  expect(await familyLock(laptop, circle, stranger, stranger.lock)).toBe(false);
});

test("a lost phone's lock and its honest words stay once the laptop follows them; what the thief writes later counts for nothing", async () => {
  const { circle, laptop, phone } = await family(0x51), cold = hives[0]!, B = phone.lock, sealed: { lock: string; word: Sealed }[] = [];
  const say = async (by: Hive, lock: string, text: string, after: Sealed[] = [], beside: string[] = []): Promise<Sealed> => {
    const word = await by.seal(lock, new TextEncoder().encode(text), after, beside); sealed.push({ lock, word }); return word;
  };
  const counts = async (hive: Hive): Promise<string[]> => {
    const open = (await Promise.all(sealed.map(({ lock, word }) => hive.open(lock, word.bytes)))).filter((w): w is Opened => w !== null), counted = countedWords(open);
    return open.filter((w) => counted.has(w.ref)).map((w) => new TextDecoder().decode(w.plain));
  };
  const round = async (): Promise<void> => { const all = [cold, laptop.hive, phone.hive]; for (let n = 0; n < 2; n += 1) for (const a of all) for (const b of all) if (a !== b) await tell(a, b); };
  const first = await say(phone.hive, B, "soup"), second = await say(phone.hive, B, "salt", [first]);
  await round();
  expect(await counts(laptop.hive)).toEqual(["soup", "salt"]);
  // The keeping word: sealed under the laptop's own lock, it follows the newest word under the phone's.
  await say(laptop.hive, laptop.lock, "kept", [], [second.ref]);
  await cold.unseat(circle, phone.hive.id);
  await round();
  expect([await laptop.hive.power(B, phone.hive.id), await laptop.hive.power(B, laptop.hive.id)], "the phone made this lock, and still loses it").toEqual([null, "edit"]);
  await say(phone.hive, B, "thief", [second]).catch(() => null);
  await round();
  expect(await counts(laptop.hive)).toEqual(["soup", "salt", "kept"]);
});
