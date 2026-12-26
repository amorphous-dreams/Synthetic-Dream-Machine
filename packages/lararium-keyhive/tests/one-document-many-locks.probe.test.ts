/**
 * One layer keeps one document on every device of a face, even where two devices began it apart. The document's address and its
 * first change come from the name alone; only the lock that seals its pieces comes at random. Two locks then guard one document.
 */
import { afterEach, expect, test } from "vitest";
import { applyChanges, change, clone, decodeChange, from, getAllChanges, getChanges, getConflicts, getHeads, merge, type Doc } from "@automerge/automerge";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { Hive, type Sealed } from "../src/hive.js";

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
