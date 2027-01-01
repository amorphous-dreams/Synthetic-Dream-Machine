/** A document several faces name, a realm's register say, which a vessel opened at its place while every face stood dark. */
import { expect, test } from "vitest";
import { openRepo, parseAutomergeUrl, type DocHandle } from "@lararium/mesh/automerge-repo";
import { automergeSave } from "@lararium/mesh/automerge";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import type { PieceLink } from "@lararium/mesh/piece-trade";
import { Hive } from "../src/hive.js";
import { standVesselHives, type HiveRests, type HomeLit } from "../src/vessel-hives.js";

type Note = { words: Record<string, string> };
const url = privateDocUrl("a realm's register"), docId = parseAutomergeUrl(url).documentId;
const blank = automergeSave(pinnedDoc<Note>({ words: {} }));

/** The circle each face's devices belong to, by the seed of their hive there. */
const circles = new Map<number, string>();
/** One device's disk: what each of its homes rests, by seed. */
function disk(): { lit(seed: number): HomeLit; pieces(seed: number): number } {
  const homes = new Map<number, { pieces: Map<string, Map<string, Uint8Array>>; rests(): HiveRests }>();
  const home = (seed: number) => homes.get(seed) ?? (() => {
    let archive: Uint8Array | null = null;
    const pieces = new Map<string, Map<string, Uint8Array>>(), locks: [string, string][] = [], of = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
    const made = { pieces, rests: (): HiveRests => ({
      archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
      pieces: { names: async (s) => [...of(s).keys()], read: async (s, n) => of(s).get(n) ?? null, write: async (s, n, p) => { of(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } },
      folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [...locks], add: async (s, l) => { locks.push([s, l]); } }, close: () => {},
    }) };
    homes.set(seed, made); return made;
  })();
  return { lit: (seed) => ({ seed: async () => new Uint8Array(32).fill(seed), rests: home(seed).rests(), ...(circles.has(seed) ? { circle: circles.get(seed)! } : {}) }), pieces: (seed) => [...homes.get(seed)?.pieces.values() ?? []].reduce((sum, held) => sum + held.size, 0) };
}
const device = async (rest: ReturnType<typeof disk>, place: number) => {
  const faults: unknown[] = [], hives = await standVesselHives(rest.lit(place), (_where, error) => { faults.push(error); }), repo = openRepo({ backend: hives.backend });
  return { hives, repo, faults, light: async (key: string, seed: number) => { await hives.begins(docId, key); return hives.light(key, rest.lit(seed)); }, open: () => repo.import<Note>(blank, { docId }), close: async () => { await repo.shutdown(); await hives.close(); } };
};
const write = (doc: DocHandle<Note>, key: string) => doc.change((d) => { d.words[key] = "stands"; });

/** A founder whose first face began the register, back up with every face dark and the register open at its place. */
async function founder() {
  const rest = disk(), root = await Hive.open({ seed: async () => new Uint8Array(32).fill(0x60), rest: { read: async () => null, swap: async () => {} } });
  circles.delete(0x62);
  const born = await device(rest, 0x61), { hive } = await born.light("one", 0x62);
  await hive.meet(await root.card()); await root.meet(await hive.card());
  circles.set(0x62, await root.circleBorn(hive.id));
  await hive.hear(await root.eventsFor(hive.id)); await born.close();
  const first = await device(rest, 0x61);
  await first.light("one", 0x62);
  await write(await first.open(), "founded"); await first.repo.flush(); await first.close();
  const again = await device(rest, 0x61), doc = await again.open();
  await again.repo.flush();
  return { rest, doc, ...again };
}

test("a face lit later names the register too, and every word still goes to the face that holds it", async () => {
  const { rest, doc, light, repo, faults, close } = await founder();
  await light("one", 0x62); await light("two", 0x63);
  await expect.poll(() => doc.doc()?.words).toEqual({ founded: "stands" });
  const before = [rest.pieces(0x61), rest.pieces(0x62), rest.pieces(0x63)];
  await write(doc, "second"); await repo.flush();
  // One change rests as one piece or two: an id that begins with a zero byte, one in 256, also closes a fragment.
  expect(rest.pieces(0x62), "the holder").toBeGreaterThan(before[1]!);
  expect([rest.pieces(0x61), rest.pieces(0x63)], "place, later face").toEqual([before[0], before[2]]);
  expect(faults).toEqual([]); await close();
});

test("a joined device that opened the register at its place reads its sibling's words once the lock arrives", async () => {
  const theirs = await founder(), rest = disk(), mine = await device(rest, 0x71), doc = await mine.open();
  await mine.repo.flush();
  circles.set(0x72, circles.get(0x62)!);
  const one = await theirs.light("one", 0x62), own = await mine.light("one", 0x72), id = await one.hive.meet(await own.hive.card());
  await own.hive.meet(await one.hive.card()); await one.hive.seat(circles.get(0x62)!, id, "edit");
  let toMine: PieceLink; const toTheirs: PieceLink = { peer: one.hive.id, send: (message) => { void one.backend.trade.hear(toMine, Uint8Array.from(message)); } };
  toMine = { peer: id, send: (message) => { void own.backend.trade.hear(toTheirs, Uint8Array.from(message)); } };
  await Promise.all([one.backend.link(toMine), own.backend.link(toTheirs)]);
  await expect.poll(() => doc.doc()?.words, { timeout: 4000 }).toEqual({ founded: "stands" });
  const place = rest.pieces(0x71);
  await write(doc, "answered"); await mine.repo.flush();
  expect(rest.pieces(0x71), "the joined device writes at its face's home from here on").toBe(place);
  await expect.poll(() => theirs.doc.doc()?.words, { timeout: 4000 }).toEqual({ founded: "stands", answered: "stands" });
  expect([...theirs.faults, ...mine.faults]).toEqual([]);
  await mine.close(); await theirs.close();
});

test("a word written while the holding face rests dark goes home with the document, and reads there after a restart", async () => {
  const { rest, doc, light, repo, faults, close } = await founder();
  await light("two", 0x63);
  await write(doc, "while-dark"); await repo.flush();
  await light("one", 0x62);
  await expect.poll(() => doc.doc()?.words).toEqual({ founded: "stands", "while-dark": "stands" });
  await repo.flush(); await close();
  const later = await device(rest, 0x61);
  await later.light("one", 0x62);
  expect((await later.repo.find<Note>(url)).doc()?.words).toEqual({ founded: "stands", "while-dark": "stands" });
  expect([...faults, ...later.faults]).toEqual([]); await later.close();
});
