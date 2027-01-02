/**
 * Ana sends a guest away at one device, and every device of hers takes back the seat it gave. Each test lands two devices over one wiki, each
 * with its own line, memory and word on the locks; the acts stand as the mesh signs them.
 * Law: lar:///ha.ka.ba/lares/api/pono/kapae
 */
import { expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { bagUri } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import type { ShareEntry } from "@lararium/mesh/share-config";
import type { EdgeKapae } from "@lararium/mesh/edge-kapae";
import { countGuestActs, markGuest, readGuestMark } from "@lararium/mesh/guest-edge";
import { seatsToGive } from "../src/seats-to-give.js";
import { SeatNeedsCard } from "../src/share-seat.js";
import { applyShares, type LandedShare } from "../src/share-apply.js";

const NOTES = bagUri("notes"), KEYS = ["ana", "kai", "cy"], SHARE = "ana/notes", KAI = { slug: SHARE, grantee: 1 };
const half = (entries: Record<string, string> = {}) => {
  const doc = emptyLarDoc() as LarDoc;
  for (const [bag, url] of Object.entries(entries)) doc.tiddlers[bag] = storedLarRecord(bag, { text: url, kind: "registry" }, "test") as never;
  return { doc: () => doc, change: (fn: (d: LarDoc) => void) => fn(doc) };
};
const line = (read: string, write = ""): ShareEntry => ({ slug: "notes", kind: "wiki", owner: "ana", read, write });
/** Who holds whom on a lock: each guest by the devices that gave a word for them. */
type Words = Map<number, Map<string, "read" | "edit">>;
const locks = (): Record<"bag" | "layer", Words> => ({ bag: new Map(), layer: new Map() });
const sits = (at: Record<"bag" | "layer", Words>, guest = 1) => [at.bag.has(guest), at.layer.has(guest)];

/** Ana's two devices over the same locks. `meet` carries each one's acts to the other. */
async function household(first: readonly ShareEntry[], second: readonly ShareEntry[] = first) {
  const at = locks(), keys = await Promise.all([1, 2].map(async (fill) => { const seed = new Uint8Array(32).fill(fill); return { key: await ed25519VerifyingKeyFromSeed(seed), seed }; }));
  const device = (n: number, lines: readonly ShareEntry[]) => {
    const { key, seed } = keys[n]!, acts: EdgeKapae[] = [], acted = new Set<string>(), memory = new Map<string, LandedShare>(), halves = [half({ [NOTES]: "automerge:notesDoc" }), half(), half()], me = { lines: [...lines], shut: new Set<number>() };
    const give = (lock: "bag" | "layer", who: number, asked: "read" | "edit", landed?: ReadonlyMap<string, "read" | "edit">): boolean => {
      const held = new Map([...at[lock]].map(([guest, words]) => [String(guest), [...words.values()].includes("edit") ? "edit" as const : "read" as const])), seats = seatsToGive([{ lock, held }], String(who), asked, landed);
      if (seats && held.get(String(who)) !== seats.get(lock)) at[lock].set(who, new Map([...at[lock].get(who) ?? [], [key, seats.get(lock)!]]));
      return seats !== null;
    };
    /** The hive's rule: this device's word leaves, and another device's word keeps the guest seated. */
    const take = (lock: "bag" | "layer", who: number, stays?: "read"): boolean => {
      const words = at[lock].get(who);
      if (!words || (stays && ![...words.values()].includes("edit"))) return false;
      words.delete(key);
      if (words.size > 0) throw new SeatNeedsCard(`g${who}`, [lock], null);
      return at[lock].delete(who);
    };
    const counted = () => countGuestActs(acts, keys.map((one) => one.key));
    const land = (more: Partial<Parameters<typeof applyShares>[0]> = {}) => applyShares({
      entries: async () => me.lines, salt: "salt", flag: { set: async () => {}, clear: async () => {} },
      faces: KEYS.map((name, face) => ({ handleIndex: face, key: name, petname: name, group: me.shut.has(face) ? null : `g${face}`, catalog: async () => me.shut.has(face) ? null : halves[face]! })),
      grant: async (g) => give("bag", g.grantee, g.access, g.landed) ? { locks: ["bag"] } : { locks: ["bag"], gone: true as const },
      revoke: async (g) => take("bag", g.grantee, g.stays),
      workingLayer: async (entry, _owner, members, ends) => {
        const held = new Map<string, string[]>();
        for (const who of [...at.layer.keys()]) if (ends === "all" || ends.includes(`g${who}`)) { try { take("layer", who); } catch { held.set(`g${who}`, ["layer"]); } }
        const gone = members.filter((m) => !give("layer", m.handleIndex, m.access === "write" ? "edit" : "read", m.landed)).map((m) => m.group);
        return { slug: entry.slug, members: members.length, removed: [], locks: ["layer"], gone, held };
      },
      landed: { read: async () => new Map(memory), rest: async (share, one) => void memory.set(share, one), line: () => true, goesOn: () => false },
      guests: async () => {
        let heard = await counted();
        return {
          read: (wiki, guest) => readGuestMark(heard, { wiki, guest }), acted: (act) => acted.has(act), act: async (done) => { for (const act of done) acted.add(act); },
          say: async (wiki, guest, away) => {
            const before = readGuestMark(heard, { wiki, guest });
            if (before.heads.length !== 1 || before.away !== away) { acts.push(await markGuest({ wiki, guest, away, after: before.heads, by: { key, sign: ed25519SignerFromSeed(seed) } })); heard = await counted(); }
            return readGuestMark(heard, { wiki, guest });
          },
        };
      }, ...more,
    });
    return { me, land, acts };
  };
  const laptop = device(0, first), phone = device(1, second);
  const meet = (): void => { const all = new Map([...laptop.acts, ...phone.acts].map((act) => [act.actCid, act])); for (const one of [laptop, phone]) one.acts.splice(0, one.acts.length, ...all.values()); };
  return { at, laptop, phone, meet };
}

test("the laptop seats Kai and the phone sends him away: once they meet he sits nowhere, though the laptop's line names him still", async () => {
  const { at, laptop, phone, meet } = await household([line("kai")]);
  await laptop.land({ afresh: [KAI] }); meet(); expect(sits(at)).toEqual([true, true]);
  phone.me.lines = [line("")]; await phone.land({ retract: [KAI] });
  expect(sits(at), "the seat answers to the laptop's word, so it holds until the laptop hears").toEqual([true, true]);
  meet();
  const heard = await laptop.land();
  expect(sits(at)).toEqual([false, false]);
  expect(heard).toMatchObject({ endedElsewhere: [{ slug: SHARE, kind: "wiki", grantee: 1 }] }); expect(heard.cardEnds, "no card gets asked for").toBeUndefined();
  await laptop.land(); await phone.land(); expect(sits(at), "and no landing after brings him back").toEqual([false, false]);
});

test("Kai comes back once the person names him, at either device, after both heard", async () => {
  const { at, laptop, phone, meet } = await household([line("kai")]);
  await laptop.land({ afresh: [KAI] }); await laptop.land({ unshare: [SHARE] }); meet(); await phone.land(); expect(sits(at)).toEqual([false, false]);
  await phone.land({ afresh: [KAI] }); meet(); expect(sits(at)).toEqual([true, true]);
  await laptop.land(); expect(sits(at), "the laptop's own ending asks nothing of the phone's fresh seat").toEqual([true, true]);
});

test("sent away at the phone and asked back there as a reader, before the laptop heard either: the laptop's pen leaves with its seat", async () => {
  const { at, laptop, phone, meet } = await household([line("kai", "kai")]);
  await laptop.land({ afresh: [KAI] }); meet(); expect([...at.bag.get(1)!.values()]).toEqual(["edit"]);
  phone.me.lines = [line("")]; await phone.land({ retract: [KAI] }); phone.me.lines = [line("kai")]; await phone.land({ afresh: [KAI] }).catch(() => {});
  meet(); laptop.me.lines = [line("kai")]; await laptop.land();
  expect([...at.bag.get(1)!.values()].includes("edit"), "the earlier right ends once for the sending-away").toBe(false); expect(sits(at)).toEqual([true, true]);
});

test("asked in at the laptop while the phone sends him away, neither hearing the other: he stays away, and each device says so until a person chooses", async () => {
  const { at, laptop, phone, meet } = await household([line("kai")]);
  await laptop.land({ afresh: [KAI] }); await phone.land({ retract: [KAI], entries: async () => [line("")] }); meet();
  for (const one of [laptop, phone]) expect((await one.land()).saidApart).toEqual([{ slug: SHARE, kind: "wiki", grantee: 1 }]);
  expect(sits(at)).toEqual([false, false]);
  const settled = await laptop.land({ afresh: [KAI] }); meet(); expect(settled.saidApart).toBeUndefined(); expect(sits(at)).toEqual([true, true]);
});

test("a device that never heard the household's default hears only that Kai stands away, and seats the others alone", async () => {
  const { at, laptop, phone, meet } = await household([line("kai cy")], []);
  await laptop.land({ afresh: [KAI, { slug: SHARE, grantee: 2 }] }); await laptop.land({ retract: [KAI], entries: async () => [line("cy")] }); meet();
  phone.me.lines = [line("kai cy")]; await phone.land();
  expect([sits(at, 1), sits(at, 2)]).toEqual([[false, false], [true, true]]);
});

test("a line taken away whole leaves the household's wiki open to every face; a wiki of no household closes", async () => {
  for (const home of [true, false]) {
    const { laptop, phone, meet } = await household([line("cy")]);
    await laptop.land({ afresh: [{ slug: SHARE, grantee: 2 }] }); await laptop.land({ retract: [KAI] });
    await laptop.land({ unshare: [SHARE], openToHouse: () => home }); meet();
    phone.me.lines = [line("kai cy")];
    const landed = await phone.land();
    expect(landed.endedElsewhere?.map(({ grantee }) => grantee) ?? [], String(home)).toEqual(home ? [] : [1, 2]);
  }
});

test("a guest whose face stands shut keeps the ending owed, and the next light pays it", async () => {
  const { at, laptop, phone, meet } = await household([line("kai")]);
  await laptop.land({ afresh: [KAI] }); await phone.land({ retract: [KAI], entries: async () => [line("")] }).catch(() => {}); meet();
  laptop.me.shut.add(1); await laptop.land(); expect(sits(at)).toEqual([true, true]);
  laptop.me.shut.clear(); await laptop.land(); expect(sits(at)).toEqual([false, false]);
});

test("a writer turned reader stays a guest: nobody gets sent away", async () => {
  const { at, laptop, phone, meet } = await household([line("kai", "kai")]);
  await laptop.land({ afresh: [KAI] }); await phone.land(); laptop.me.lines = [line("kai")]; await laptop.land({ retract: [KAI] }); meet();
  expect((await phone.land()).endedElsewhere).toBeUndefined(); expect(sits(at)).toEqual([true, true]); expect([...at.bag.get(1)!.values()]).toEqual(["read"]);
});

test("each device narrows the household's pen to reading in its own line, and the second asks for no card", async () => {
  const { at, laptop, phone, meet } = await household([line("kai cy", "kai cy")]);
  await laptop.land(); await phone.land(); meet();
  laptop.me.lines = [line("kai")]; await laptop.land({ retract: [KAI], afresh: [KAI] }); meet();
  phone.me.lines = [line("kai")]; const landed = await phone.land({ retract: [KAI], afresh: [KAI] });
  expect(landed.cardEnds).toBeUndefined(); expect(landed.stillGranted ?? []).toEqual([]); expect([...at.bag.get(1)!.values()]).toEqual(["read"]);
});

test("a sending-away that finds no road to the other devices names the guest, by each of its causes", async () => {
  const nameless = KEYS.map((name, face) => ({ handleIndex: face, key: face === 1 ? null : name, petname: name, group: `g${face}`, catalog: async () => half(face === 0 ? { [NOTES]: "automerge:notesDoc" } : {}) }));
  const causes: Record<string, Partial<Parameters<typeof applyShares>[0]>> = {
    "no book of the face's words opens": { guests: async () => null },
    "the guest goes by no key here": { faces: nameless },
    "no line stands for the share": { entries: async () => [] },
  };
  for (const [cause, change] of Object.entries(causes)) {
    const { laptop, phone, meet } = await household([line("kai")]);
    await laptop.land({ afresh: [KAI] }); meet(); phone.me.lines = [line("")];
    const landed = await phone.land({ retract: [KAI], ...change });
    expect(landed.unsaid, cause).toEqual([{ slug: SHARE, kind: "wiki", grantee: 1 }]);
  }
  const { laptop, phone, meet } = await household([line("kai")]);
  await laptop.land({ afresh: [KAI] }); meet(); phone.me.lines = [line("")];
  expect((await phone.land({ retract: [KAI] })).unsaid, "a word that went speaks of nobody").toBeUndefined();
});
