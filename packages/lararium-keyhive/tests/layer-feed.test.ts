/**
 * layer-feed on the house's own sealed store: two layers feed a third, and none of them opens as a document for it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { expect, test } from "vitest";
import { openRepo, parseAutomergeUrl, type AutomergeUrl, type DocHandle } from "@lararium/mesh/automerge-repo";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { beginLayer } from "@lararium/mesh/begin-layer";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { layerFeeds } from "@lararium/mesh/layer-feed";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { Hive } from "../src/hive.js";
import { standVesselHives, type HiveRests, type HomeLit } from "../src/vessel-hives.js";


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
  return { repo, faults, feeds: layerFeeds(hives.backend, (_out, _on, error) => { faults.push(error); }), rests: async () => { await hives.backend.flush(); return rest.pieces(place); }, close: async () => { await repo.shutdown(); await hives.close?.(); } };
};
const at = (name: string) => privateDocUrl(name) as AutomergeUrl, A = at("camp a"), B = at("camp b"), G = at("gathered");
const write = (doc: DocHandle<LarDoc>, title: string) => landRecords(doc, { [title]: storedLarRecord(title, { text: title }, "test") }), pages = (doc: DocHandle<LarDoc>) => Object.keys(doc.doc()!.tiddlers).sort();

test("two sealed camps feed a third while neither opens; late words follow, nothing goes back, and a second start writes nothing", async () => {
  const rest = disk(), made = await device(rest, 0x51);
  for (const [url, title] of [[A, "from a"], [B, "from b"]] as const) await write(await beginLayer(made.repo, url), title);
  await made.repo.flush(); await made.close();
  const here = await device(rest, 0x51); await here.feeds.feed(A, G); await here.feeds.feed(B, G); await here.rests();
  const gathered = await here.repo.find<LarDoc>(G); await expect.poll(() => pages(gathered)).toEqual(["from a", "from b"]);
  expect(Object.keys((here.repo as unknown as { handles?: object }).handles ?? {}), "the gathered camp alone stands open").toHaveLength(1);
  await write(gathered, "mine"); await here.repo.flush(); const a = await here.repo.find<LarDoc>(A); await write(a, "late"); await here.repo.flush();
  await expect.poll(() => pages(gathered)).toEqual(["from a", "from b", "late", "mine"]); expect(pages(a), "nothing of mine reaches the camp a guest reads").toEqual(["from a", "late"]);
  here.feeds.stop(A); await write(a, "after the stop"); await write(await here.repo.find<LarDoc>(B), "b goes on"); await here.repo.flush();
  await expect.poll(() => pages(gathered)).toContain("b goes on"); expect(pages(gathered)).not.toContain("after the stop");
  here.feeds.close(); await here.repo.flush(); const pieces = await here.rests(); await here.close();
  const again = await device(rest, 0x51); await again.feeds.feed(B, G); expect(await again.rests(), "the store knows each record it holds").toBe(pieces);
  expect([...here.faults, ...again.faults]).toEqual([]); again.feeds.close(); await again.close();
});
test("a camp that began by a change of its own feeds nothing, and says why", async () => {
  const rest = disk(), here = await device(rest, 0x52), stray = await here.repo.create<LarDoc>(emptyLarDoc()); await write(stray, "stray"); await here.repo.flush(); const before = await here.rests();
  await expect(here.feeds.feed(stray.url, G)).rejects.toMatchObject({ reason: "layer-begun-apart" }); expect(await here.rests()).toBe(before);
  here.feeds.close(); await here.close();
});
