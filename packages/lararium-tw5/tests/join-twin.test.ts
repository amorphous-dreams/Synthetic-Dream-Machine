/**
 * join-twin: one person's "camp" made on two devices apart goes on as one, in a third camp that
 * gathers both, so a share nobody had heard of opens one camp alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { afterEach, expect, test } from "vitest";
import { openRepo, type AutomergeUrl, type DocHandle, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { beginLayer, joinLayer } from "@lararium/mesh/begin-layer";
import { getHeads, hasHeads } from "@lararium/mesh/automerge";
import { layerFeeds } from "@lararium/mesh/layer-feed";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { gatheredThing, joinByWord, oneSpaceOf } from "@lararium/mesh/gather-twins";
import { retiredCanonEntry } from "../src/canon-home.js";
import { joinAtMeeting, type TwinPorts } from "../src/join-twin.js";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { linksOf, nameThing, renameThing, walk, type PageToSave } from "@lararium/mesh/place-book";
import { mintFace, mintThing } from "@lararium/mesh/thing-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { landRecords, movedFields, storedLarRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainRecordOrNull, storedDeleted } from "@lararium/mesh/stored-value";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { makeCatalogAccessor } from "../src/catalog-accessor.js";
import { makeRotateRecipeReactor } from "../src/rotate-recipe.js";
import { carriedFromMaking, expandRecipe, recipeFromRecord, recipeRecordFields, wikiSlotUri } from "@lararium/mesh/wiki-recipe";

type TwinLayer = "canon" | "working" | "personal";
const KINDS = ["canon", "working", "personal"] as const;
const repos: Repo[] = [], name = () => new Uint8Array(32).fill(7), PEARS = "lar:///ha.ka.ba/bags/pears";
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); });
/** One device of the holder: its own store, catalog and layers, at the addresses the holder's name computes. */
async function device() {
  const backend = new MemoryBackend(), feeds = layerFeeds(backend, () => {}), fed = new Map<string, string>(), repo = openRepo({ backend }), held = new Map<string, DocHandle<LarDoc>>(); repos.push(repo);
  const open = async (url: string) => held.get(url) ?? (held.set(url, await beginLayer(repo, url as AutomergeUrl)), held.get(url)!);
  const catalog = await open(faceCatalogDocUrl(name())), url = (id: string, kind: TwinLayer) => wikiLayers(name(), id)[kind];
  const ports: TwinPorts = { catalog, shared: () => false, address: url, feed: async (out, on) => { await repo.flush(); await feeds.feed(out, on); fed.set(out, on); await open(on); }, stop: (out) => { feeds.stop(out); fed.delete(out); } };
  /** Until every word of a feeding layer shows in the layer it feeds. */
  const arrive = async () => { await repo.flush(); await expect.poll(() => [...fed].every(([out, on]) => !held.has(out) || hasHeads(held.get(on)!.doc()!, getHeads(held.get(out)!.doc()!)))).toBe(true); };
  const write = async (id: string, kind: TwinLayer, title: string, text = title) => landRecords(await open(url(id, kind)), { [title]: storedLarRecord(title, { text }, "test") });
  const make = async (id: string, ...bags: string[]) => {
    const fields = recipeRecordFields({ wikiSlug: id });
    await landRecords(catalog, { [bagUri(id)]: storedLarRecord(bagUri(id), { text: url(id, "canon") }, "test"), [recipeUri("catalog", id)]: storedLarRecord(recipeUri("catalog", id), { ...fields, "bag-stack": [...bags, fields["bag-stack"]].join(" ") }, "test") });
  };
  const where = (id: string, kind: TwinLayer) => { const entry = kind === "canon" ? ownEntry(catalog.doc()?.tiddlers, bagUri(id)) : undefined; return entry ? String(plainRecordOrNull(entry as never)!.tiddler["text"]) : url(id, kind); };
  const pages = async (id: string, kind: TwinLayer) => Object.keys(held.get(where(id, kind))?.doc()?.tiddlers ?? {}).sort();
  const stack = (id: string) => String(plainRecordOrNull(ownEntry(catalog.doc()!.tiddlers, recipeUri("catalog", id)) as never)!.tiddler["bag-stack"]).split(" ");
  /** The canon a wiki leaves goes beneath a fresh one, as `wiki rotate-recipe` turns it. */
  const rotate = async (id: string) => (await makeRotateRecipeReactor({ repo, catalog: makeCatalogAccessor(repo, (await open(faceCatalogDocUrl(new Uint8Array(32).fill(9)))).url, catalog.url), post: () => {},
    canonHome: { addressOf: (_bag, followed) => wikiLayers(name(), id, followed).canon, stand: async (at) => { if (!documentIdOfUrl(at)) throw new Error("no address"); return open(at); } } })({ slug: id }, { asker: "cli", daemon: new CompositeStore(), cap: async () => ({ ok: true }), invocation: { action: "rotate-recipe", args: {}, requestId: "r", requestedBy: "test" } } as never))["newCanonDocUrl"] as string;
  /** What a person reads in a wiki: every page its recipe shows, the topmost bag's words first, as a mount lays them. */
  const reads = (id: string) => {
    const entry = (title: string) => { const held = ownEntry(catalog.doc()!.tiddlers, title); return held ? plainRecordOrNull(held as never) : null; }, shown = new Map<string, string>();
    for (const bag of expandRecipe(recipeFromRecord(entry(recipeUri("catalog", id))!, id))) {
      const own = (["working", "personal"] as const).find((kind) => wikiSlotUri(id, kind) === bag), at = own ? url(id, own) : String(entry(bag)?.tiddler["text"] ?? "");
      for (const [title, page] of Object.entries(held.get(at)?.doc()?.tiddlers ?? {})) if (!shown.has(title)) shown.set(title, String(plainRecordOrNull(page as never)!.tiddler["text"]));
    }
    return shown;
  };
  return { repo, arrive, feeds, reads, rotate, held, open, catalog, ports, write, make, pages, stack };
}
type Device = Awaited<ReturnType<typeof device>>;
const meet = async (a: Device, b: Device) => { for (const url of new Set([...a.held.keys(), ...b.held.keys()])) { await joinLayer(await a.open(url), await b.open(url)); await joinLayer(await b.open(url), await a.open(url)); } };
/** One person's devices and their book: each made "camp" alone with words in every layer, and a meeting of two brings their catalogs, layers and books together. */
const camps = async (...who: string[]) => {
  const home = mintFace(), at: Device[] = [], ids: string[] = [], shelves: Map<string, PageToSave>[] = [];
  for (const one of who) {
    const thing = mintThing(home.id), device_ = await device(), page = nameThing({ ...thing, word: "camp", names: "wiki" });
    await device_.make(thing.id, ...(one === "phone" ? [PEARS] : [])); for (const kind of KINDS) await device_.write(thing.id, kind, `${one} ${kind}`);
    at.push(device_); ids.push(thing.id); shelves.push(new Map([[page.title, page]]));
  }
  const bookOf = (n: number) => ({ titles: () => shelves[n]!.keys(), page: (title: string) => shelves[n]!.get(title) }), save = (n: number) => (page: PageToSave) => void shelves[n]!.set(page.title, page);
  const met = async (a = 0, b = 1) => { await meet(at[a]!, at[b]!); await at[a]!.arrive(); await at[b]!.arrive(); await meet(at[a]!, at[b]!); for (const [x, y] of [[a, b], [b, a]] as const) for (const page of [...shelves[x]!.values()]) { const held = shelves[y]!.get(page.title); if (!held || (page["joined-to"] !== undefined && held["joined-to"] === undefined) || (page["joined-by"] !== undefined && held["joined-by"] === undefined)) save(y)(page); } };
  const ports = (n: number, heard: readonly string[] = []): TwinPorts => ({ ...at[n]!.ports, shared: (id) => heard.includes(id) }), held = (n: number) => ({ book: bookOf(n), own: (finder: string) => finder === home.id, save: save(n) });
  const tend = async (n: number, heard: readonly string[] = []) => { await joinAtMeeting(ports(n, heard), held(n)); await at[n]!.arrive(); }, opens = (n: number) => walk(() => bookOf(n), "daemon", [{ names: "wiki", word: "camp" }]);
  return { at, ids, home: home.id, met, tend, opens, save, bookOf, ports, held, both: async () => { await met(); await tend(0); await tend(1); await met(); } };
};
const TWO = ["phone", "laptop"], of = (...who: string[]) => who.flatMap((one) => KINDS.map((kind) => `${one} ${kind}`)).sort(), titles = (at: Device, id: string) => [...at.reads(id).keys()].sort();

/** One person's two devices, each with a "satchel" of its own making, stacked by the wiki `reader` on the phone. */
const satchels = async () => {
  const c = await camps(...TWO), made = [mintThing(c.home), mintThing(c.home)], ids = made.map(({ id }) => id) as [string, string], entry = (n: number, id: string) => String(plainRecordOrNull(ownEntry(c.at[n]!.catalog.doc()!.tiddlers, bagUri(id)) as never)!.tiddler["text"]);
  for (const n of [0, 1]) {
    const id = ids[n]!;
    await landRecords(c.at[n]!.catalog, { [bagUri(id)]: storedLarRecord(bagUri(id), { text: c.at[n]!.ports.address(id, "canon") }, "test") });
    await c.at[n]!.write(id, "canon", `${TWO[n]} bread`); c.save(n)(nameThing({ ...made[n]!, word: "satchel", names: "bag" }));
  }
  const holds = (n: number, at: string) => Object.keys(c.at[n]!.held.get(at)?.doc()?.tiddlers ?? {}).sort();
  return { ...c, ids, third: gatheredThing(ids, c.home).id, entry, holds, leads: (n: number) => walk(() => c.bookOf(n), "daemon", [{ names: "bag", word: "satchel" }]) };
};
const BREAD = ["laptop bread", "phone bread"];
test("RED: one satchel made on two devices apart goes on as one bag, and a wiki that stacks either one reads every page of both", async () => {
  const s = await satchels(); await s.both();
  for (const n of [0, 1]) {
    const on = s.at[n]!.ports.address(s.third, "canon");
    expect(s.leads(n)).toEqual({ route: ["daemon", s.third] });
    for (const id of [s.third, ...s.ids]) expect(s.entry(n, id), "every address of the satchel leads to the one document").toBe(on);
    expect(s.holds(n, on)).toEqual(BREAD);
    expect(ownEntry(s.at[n]!.catalog.doc()!.tiddlers, recipeUri("catalog", s.third)), "a bag begins no wiki").toBeUndefined();
  }
  const before = s.at[0]!.catalog.doc(); await s.tend(0); expect(s.at[0]!.catalog.doc(), "one more run writes nothing").toBe(before);
});
test("a page a sleeping device writes late in its own satchel arrives, and a page taken out of the joined one stays out", async () => {
  const s = await satchels(); await s.both();
  const on = s.at[0]!.ports.address(s.third, "canon"), held = s.at[0]!.held.get(on)!;
  await landRecords(held, {}, ["phone bread"]); await s.at[1]!.write(s.ids[1], "canon", "laptop jam"); await s.both();
  for (const n of [0, 1]) { const doc = s.at[n]!.held.get(on)!.doc()!; expect(doc.tiddlers["laptop jam"]).toBeDefined(); expect(storedDeleted(ownEntry(doc.tiddlers, "phone bread") as never) || ownEntry(doc.tiddlers, "phone bread") === undefined).toBe(true); }
});
test("a satchel somebody else reads joins nothing, and one heard of late goes back to its own document", async () => {
  const early = await satchels(); await early.met(); for (const n of [0, 1]) await early.tend(n, [early.ids[0]]); await early.met();
  for (const n of [0, 1]) { expect(early.leads(n)).toMatchObject({ stopped: "several" }); expect(early.entry(n, early.ids[1])).toBe(early.at[n]!.ports.address(early.ids[1], "canon")); }
  const late = await satchels(); await late.both(); for (const n of [0, 1]) await late.tend(n, [late.ids[0]]); await late.met();
  for (const n of [0, 1]) { expect(late.entry(n, late.ids[0]), "the guest's satchel reads its own pages alone").toBe(late.at[n]!.ports.address(late.ids[0], "canon")); expect(late.entry(n, late.ids[1])).toBe(late.at[n]!.ports.address(late.third, "canon")); }
});

test("the word opens one camp on both devices, which holds every page and every bag of both, one document for each layer", async () => {
  const { at, ids, home, tend, opens, both } = await camps(...TWO), third = gatheredThing(ids, home).id; await both();
  for (const n of [0, 1]) { expect(opens(n)).toEqual({ route: ["daemon", third] }); expect(titles(at[n]!, third)).toEqual(of(...TWO)); expect(at[n]!.stack(third).filter((bag) => bag === PEARS)).toHaveLength(1); for (const kind of KINDS) expect(await at[n]!.pages(third, kind)).toEqual([`laptop ${kind}`, `phone ${kind}`]); }
  const before = at[0]!.catalog.doc(); await tend(0); expect(at[0]!.catalog.doc(), "one more run writes nothing").toBe(before);
});
test("what one camp carries from its making goes along to the camp begun from both", async () => {
  const { at, ids, home, both } = await camps(...TWO), third = gatheredThing(ids, home).id, made = carriedFromMaking("forge");
  for (const device of at) {
    const title = recipeUri("catalog", ids[0]!), held = ownEntry(device.catalog.doc()!.tiddlers, title);
    if (held) await landRecords(device.catalog, { [title]: storedLarRecord(title, { ...plainRecordOrNull(held as never)!.tiddler, "floor-plugins": recipeRecordFields({ wikiSlug: ids[0]!, ...made })["floor-plugins"]! } as Record<string, string>, "test") });
  }
  await both();
  for (const device of at) expect(recipeFromRecord(plainRecordOrNull(ownEntry(device.catalog.doc()!.tiddlers, recipeUri("catalog", third)) as never)!, third).floorPlugins).toEqual(made.floorPlugins);
});
test("a guest in either camp reads that camp alone, though the other device gathered before it heard of them", async () => {
  const { at, ids, both } = await camps(...TWO); await both();
  for (const device of at) for (const [n, one] of TWO.entries()) expect(titles(device, ids[n]!)).toEqual(of(one));
});
test("a share heard late stops the feed: the word names the shared camp and the gathered one, and a guest's delete reaches nothing of mine", async () => {
  for (const n of [0, 1]) {
    const { at, ids, home, met, tend, opens, both } = await camps(...TWO), third = gatheredThing(ids, home).id, guest = [ids[n]!]; await both();
    await tend(0, guest); await tend(1, guest); await landRecords(await at[n]!.open(wikiLayers(name(), ids[n]!).working), {}, [`${TWO[n]} working`]); await at[n]!.repo.flush();
    // The camp nobody shares goes on feeding, so its later word says the guest's delete had its time to cross.
    await at[n]!.write(ids[1 - n]!, "working", "a later word"); await met(); await tend(0, guest); await tend(1, guest);
    for (const m of [0, 1]) { expect(opens(m)).toMatchObject({ stopped: "several", ids: [third, ids[n]!].sort() }); expect(titles(at[m]!, third)).toEqual(["a later word", ...of(...TWO)].sort()); }
  }
});
test("a camp already known to be shared gathers with nothing", async () => {
  const { ids, met, tend, opens, bookOf } = await camps(...TWO); await met(); await tend(0, [ids[1]!]); expect(opens(0)).toMatchObject({ stopped: "several", ids: [...ids].sort() }); expect(linksOf(bookOf(0)).some((link) => link.joinedTo)).toBe(false);
});
test("a word a device writes late in its first camp arrives, and a page deleted from the gathered camp stays deleted", async () => {
  const { at, ids, home, met, tend, both } = await camps(...TWO), third = gatheredThing(ids, home).id; await both();
  await landRecords(await at[1]!.open(wikiLayers(name(), third).working), {}, ["phone working"]); await at[0]!.write(ids[0]!, "working", "a late word"); await met(); await tend(0); await tend(1); await met();
  for (const device of at) { expect(titles(device, third)).toContain("a late word"); expect(titles(device, third)).not.toContain("phone working"); }
});
test("either camp may turn its canon, before the two meet or after: every canon's pages show", async () => {
  for (const when of ["before", "after"]) for (const n of [0, 1]) {
    const { at, ids, home, met, tend, both } = await camps(...TWO), third = gatheredThing(ids, home).id; if (when === "after") await both();
    const fresh = await at[n]!.rotate(ids[n]!); await landRecords(await at[n]!.open(fresh), { "after the turn": storedLarRecord("after the turn", { text: "x" }, "test") });
    for (let round = 0; round < 2; round++) await both(); await met(); await tend(0); await tend(1);
    for (const device of at) { expect(titles(device, third), `${TWO[n]} turned ${when}`).toEqual(["after the turn", ...of(...TWO)].sort()); expect(new Set(device.stack(third)).size).toBe(device.stack(third).length); }
  }
});
test("three devices that meet in different pairs come to one camp that holds all three", async () => {
  const who = ["phone", "laptop", "tablet"], { at, met, tend, opens } = await camps(...who);
  for (let round = 0; round < 4; round++) for (const [a, b] of [[0, 1], [1, 2], [0, 2]] as const) { await met(a, b); await tend(a); await tend(b); await met(a, b); }
  const one = opens(0); if (!("route" in one)) throw new Error(JSON.stringify(one));
  for (const n of [0, 1, 2]) { expect(opens(n)).toEqual(one); expect(titles(at[n]!, one.route.at(-1)!)).toEqual(of(...who)); }
});
test("a meeting cut short ends at the next one, and a gathered camp somebody put away stays away", async () => {
  const { at, ids, home, met, tend, ports, held, both } = await camps(...TWO), third = gatheredThing(ids, home).id; await met();
  await expect(joinAtMeeting({ ...ports(0), feed: async () => { throw new Error("the lights went out"); } }, held(0))).rejects.toThrow("lights");
  await tend(0); expect(titles(at[0]!, third)).toEqual(of(...TWO)); await both();
  await landRecords(at[0]!.catalog, retiredCanonEntry(at[0]!.catalog.doc(), bagUri(third), wikiLayers(name(), third).canon, null, "test"), [bagUri(third), recipeUri("catalog", third)]); await tend(0);
  expect(ownEntry(at[0]!.catalog.doc()!.tiddlers, bagUri(third))).toBeUndefined();
});
test("a bag the person takes out of the gathered camp stays out", async () => {
  const { at, ids, home, tend, both } = await camps(...TWO), third = gatheredThing(ids, home).id, device = at[0]!, title = recipeUri("catalog", third); await both(); expect(device.stack(third)).toContain(PEARS);
  const standing = plainRecordOrNull(ownEntry(device.catalog.doc()!.tiddlers, title) as never)!;
  await landRecords(device.catalog, { [title]: storedLarRecord(title, { ...standing.tiddler, "bag-stack": device.stack(third).filter((bag) => bag !== PEARS).join(" ") } as Record<string, string>, "test") }); await tend(0); expect(device.stack(third)).not.toContain(PEARS);
});
test("while the other camp's entries have not come, or a person renamed one, nothing gathers", async () => {
  const { ids, met, tend, bookOf, save } = await camps(...TWO); save(1)({ ...bookOf(0).page([...bookOf(0).titles()][0]!)! } as PageToSave); await tend(1); expect(linksOf(bookOf(1)).some((link) => link.joinedTo)).toBe(false);
  await met(); save(1)(renameThing(bookOf(1), ids[0]!, "summer camp")!); await tend(1); expect(linksOf(bookOf(1)).some((link) => link.joinedTo)).toBe(false);
});
test("once the gathered camp turns its canon, a page taken out before the turn stays out, and a late canon word still shows", async () => {
  const { at, ids, home, met, tend, both } = await camps(...TWO), third = gatheredThing(ids, home).id, device = at[0]!, first = wikiLayers(name(), third).canon; await both();
  await landRecords(await device.open(first), {}, ["laptop canon"]); const fresh = await device.rotate(third); await at[1]!.write(ids[1]!, "canon", "a late canon word"); await met(); await tend(0); await tend(1); await met();
  for (const one of at) { expect(titles(one, third)).toContain("a late canon word"); expect(titles(one, third)).not.toContain("laptop canon"); }
  expect(Object.keys(device.held.get(fresh)!.doc()!.tiddlers), "the fresh canon stands as the turn left it").toEqual([]);
});
test("one gathered wiki that cannot be fed holds back no other, and the next meeting brings its words", async () => {
  for (const word of ["camp", "songs"] as const) {
    const { at, ids, home, met, save, ports, held, tend } = await camps(...TWO), songs = [mintThing(home), mintThing(home)];
    for (const [n, thing] of songs.entries()) { await at[n]!.make(thing.id); await at[n]!.write(thing.id, "working", `song ${n}`); save(n)(nameThing({ ...thing, word: "songs", names: "wiki" })); }
    await met(); const gathered = { camp: gatheredThing(ids, home).id, songs: gatheredThing(songs.map(({ id }) => id), home).id }, dark = Object.values(wikiLayers(name(), gathered[word])), other = word === "camp" ? "songs" : "camp";
    await expect(joinAtMeeting({ ...ports(0), feed: async (out, on) => { if (dark.includes(on as never)) throw new Error("the face went dark"); await ports(0).feed(out, on); } }, held(0))).rejects.toThrow("went dark");
    expect(titles(at[0]!, gathered[other]), `${word} waits alone`).toEqual(other === "camp" ? of(...TWO) : ["song 0", "song 1"]);
    await tend(0); expect(titles(at[0]!, gathered[word])).toEqual(word === "camp" ? of(...TWO) : ["song 0", "song 1"]);
  }
});

/** The holder says "one space" at one device, and the page saying so reaches the other. */
const says = async (house: Awaited<ReturnType<typeof camps>>, n: number, guests: readonly string[]) => {
  const { at, met, tend, save, bookOf } = house, joining = joinByWord(bookOf(n), "Camp", (finder) => finder === house.home);
  if ("refusal" in joining) throw new Error(joining.refusal);
  for (const page of joining.pages) save(n)(page);
  for (const _ of at) { await tend(0, guests); await tend(1, guests); await met(); }
  return joining.into;
};
test("RED: two camps stay two while a guest reads one, and the holder's own word makes them one on both devices", async () => {
  const house = await camps(...TWO), { at, ids, met, tend, opens, bookOf } = house, guest = [ids[0]!];
  await met(); await tend(0, guest); await tend(1, guest);
  expect(opens(0), "a matching word joins nothing a guest reads").toMatchObject({ stopped: "several" });
  const one = await says(house, 0, guest);
  for (const n of [0, 1]) { expect(opens(n)).toEqual({ route: ["daemon", one] }); expect(titles(at[n]!, one)).toEqual(of(...TWO)); expect([...oneSpaceOf(linksOf(bookOf(n)))].sort()).toEqual(ids.map((id) => [id, one]).sort()); }
  await at[0]!.write(ids[0]!, "working", "a guest's later word"); await met(); await tend(1, guest); await met();
  expect(titles(at[1]!, one), "what a guest writes in their first camp goes on arriving").toContain("a guest's later word");
});
test("RED: a camp the house gathered before it heard of the guest joins by the same word, and the house's own gathering says nothing for the holder", async () => {
  const house = await camps(...TWO), { at, ids, home, both, tend, opens, bookOf } = house, guest = [ids[0]!]; await both();
  expect([...oneSpaceOf(linksOf(bookOf(0)))]).toEqual([]);
  await tend(0, guest); await tend(1, guest); expect(opens(0)).toMatchObject({ stopped: "several" });
  const one = await says(house, 1, guest);
  expect(one).not.toBe(gatheredThing(ids, home).id);
  for (const n of [0, 1]) { expect(opens(n)).toEqual({ route: ["daemon", one] }); expect(titles(at[n]!, one)).toEqual(of(...TWO)); }
  expect(oneSpaceOf(linksOf(bookOf(0))).get(ids[0]!)).toBe(one);
});
test("RED: a word one camp wears has nothing to join, and neither has a word nobody wears", async () => {
  const { bookOf, both, home } = await camps(...TWO), own = (finder: string) => finder === home; await both();
  expect([joinByWord(bookOf(0), "camp", own), joinByWord(bookOf(0), "orchard", own)]).toEqual([{ refusal: "already-one" }, { refusal: "no-such-name" }]);
});
for (const where of ["its own older camp", "the gathered camp"] as const) test(`a page edited in ${where} while the other device deletes it: the words come back as a draft on both devices`, async () => {
  const { at, ids, home, met, tend, both } = await camps(...TWO), third = gatheredThing(ids, home).id, page = "phone working", words = "written on the train"; await both();
  const gathered = wikiLayers(name(), third).working, doc = await at[0]!.open(where === "the gathered camp" ? gathered : wikiLayers(name(), ids[0]!).working);
  const was = ownEntry(doc.doc()!.tiddlers, page) as never;
  await landRecords(await at[1]!.open(gathered), {}, [page]);
  await landRecords(doc, {}, [], { [page]: movedFields(was, storedLarRecord(page, { text: words }, "test") as never) });
  await met(); await tend(0); await tend(1); await met();
  expect(at.map((one) => titles(one, third).includes(page)), "the delete stands").toEqual([false, false]);
  for (const one of at) {
    const store = new AutomergeDocStore(await one.open(gathered), "bag"), raised: string[] = [];
    store.onParallelDrafts(({ drafts }) => { raised.push(...drafts.map(({ tiddler }) => String(tiddler["text"]))); }); store.surfaceLost();
    expect(raised).toEqual([words]); store.dispose();
  }
});
