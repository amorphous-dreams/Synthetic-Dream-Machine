/**
 * join-twin: one person's "camp" made on two devices apart goes on as one wiki, with every word and every bag of both.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { afterEach, expect, test } from "vitest";
import { openRepo, type AutomergeUrl, type DocHandle, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { beginLayer, joinLayer } from "@lararium/mesh/begin-layer";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { joinAtMeeting, joinTwin, type TwinLayer, type TwinPorts } from "../src/join-twin.js";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { linksOf, nameThing, settleTwins, walk, type PageToSave } from "@lararium/mesh/place-book";
import { mintCircle, mintThing } from "@lararium/mesh/thing-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainRecordOrNull } from "@lararium/mesh/stored-value";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { joinCanonChains, retiredCanonEntry, retiredWikis } from "../src/canon-home.js";
import { makeCatalogAccessor } from "../src/catalog-accessor.js";
import { makeRotateRecipeReactor } from "../src/rotate-recipe.js";
import { recipeRecordFields } from "@lararium/mesh/wiki-recipe";

const repos: Repo[] = [], name = () => new Uint8Array(32).fill(7), LOW = "id-aaaa", HIGH = "id-bbbb", PEARS = "lar:///ha.ka.ba/bags/pears";
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); });
/** One device of the holder: its own store, catalog and layers, at the addresses the holder's name computes. */
async function device() {
  const repo = openRepo({ backend: new MemoryBackend() }), held = new Map<string, DocHandle<LarDoc>>(); repos.push(repo);
  const open = async (url: string) => held.get(url) ?? (held.set(url, await beginLayer(repo, url as AutomergeUrl)), held.get(url)!);
  const catalog = await open(faceCatalogDocUrl(name())), url = (id: string, kind: TwinLayer) => wikiLayers(name(), id)[kind];
  const ports: TwinPorts = { catalog, shared: () => false, address: url, open: async (at, begin) => (begin ? open(at) : held.get(at) ?? null) };
  const write = async (id: string, kind: TwinLayer, title: string, text = title) => landRecords(await open(url(id, kind)), { [title]: storedLarRecord(title, { text }, "test") });
  const make = async (id: string, ...bags: string[]) => {
    const fields = recipeRecordFields({ wikiSlug: id });
    await landRecords(catalog, { [bagUri(id)]: storedLarRecord(bagUri(id), { text: url(id, "canon") }, "test"), [recipeUri("catalog", id)]: storedLarRecord(recipeUri("catalog", id), { ...fields, "bag-stack": [...bags, fields["bag-stack"]].join(" ") }, "test") });
  };
  const where = (id: string, kind: TwinLayer) => { const entry = kind === "canon" ? ownEntry(catalog.doc()?.tiddlers, bagUri(id)) : undefined; return entry ? String(plainRecordOrNull(entry as never)!.tiddler["text"]) : url(id, kind); };
  const pages = async (id: string, kind: TwinLayer) => Object.keys(held.get(where(id, kind))?.doc()?.tiddlers ?? {}).sort();
  const lists = () => Object.keys(catalog.doc()!.tiddlers).sort(), stack = (id: string) => String(plainRecordOrNull(ownEntry(catalog.doc()!.tiddlers, recipeUri("catalog", id)) as never)!.tiddler["bag-stack"]).split(" ");
  /** The canon a wiki leaves goes beneath a fresh one, as `wiki rotate-recipe` turns it. */
  const rotate = async (id: string) => (await makeRotateRecipeReactor({ repo, catalog: makeCatalogAccessor(repo, (await open(faceCatalogDocUrl(new Uint8Array(32).fill(9)))).url, catalog.url), post: () => {},
    canonHome: { addressOf: (_bag, followed) => wikiLayers(name(), id, followed).canon, stand: async (at) => { if (!documentIdOfUrl(at)) throw new Error("no address"); return open(at); } } })({ slug: id }, { asker: "cli", daemon: new CompositeStore(), cap: async () => ({ ok: true }), invocation: { action: "rotate-recipe", args: {}, requestId: "r", requestedBy: "test" } } as never))["newCanonDocUrl"] as string;
  return { rotate, held, open, catalog, ports, write, make, pages, lists, stack };
}
type Device = Awaited<ReturnType<typeof device>>;
const meet = async (a: Device, b: Device) => { for (const url of new Set([...a.held.keys(), ...b.held.keys()])) { await joinLayer(await a.open(url), await b.open(url)); await joinLayer(await b.open(url), await a.open(url)); } };
/** The phone made one camp and the laptop the other, each with words of its own in every layer. */
const camps = async () => {
  const phone = await device(), laptop = await device(); await phone.make(HIGH, PEARS); await laptop.make(LOW);
  for (const kind of ["canon", "working", "personal"] as const) { await phone.write(HIGH, kind, `phone ${kind}`); await laptop.write(LOW, kind, `laptop ${kind}`); }
  return { phone, laptop };
};
const listed = (at: Device) => at.lists().filter((title) => !title.includes("/canon/")), ONE = [bagUri(LOW), recipeUri("catalog", LOW)].sort();
const TWIN = { into: LOW, from: HIGH };

test("both devices come to list one camp, with every word of every layer and every bag of both", async () => {
  const { phone, laptop } = await camps(); await meet(phone, laptop);
  for (const at of [phone, laptop]) expect(await joinTwin(at.ports, TWIN)).toBe("joined");
  await meet(phone, laptop);
  for (const at of [phone, laptop]) {
    expect(listed(at)).toEqual(ONE); expect(at.stack(LOW)).toContain(PEARS); expect(at.stack(LOW)).not.toContain(bagUri(HIGH));
    for (const kind of ["canon", "working", "personal"] as const) expect(await at.pages(LOW, kind)).toEqual([`laptop ${kind}`, `phone ${kind}`]);
    expect(at.stack(LOW).filter((bag) => bag === PEARS), "two devices that each fold it in lay it once").toHaveLength(1);
    expect(await joinTwin(at.ports, TWIN), "a second run changes nothing").toBe("stood");
  }
});
test("a word the phone writes in its own camp after the join still arrives", async () => {
  const { phone, laptop } = await camps(); await meet(phone, laptop); await joinTwin(laptop.ports, TWIN);
  await phone.write(HIGH, "working", "a late word"); await meet(phone, laptop);
  expect(await joinTwin(laptop.ports, TWIN)).toBe("joined"); expect(await laptop.pages(LOW, "working")).toContain("a late word");
});
test("no camp leaves the list while the one that goes on has not reached this device", async () => {
  const { phone } = await camps(); await joinTwin(phone.ports, TWIN);
  expect(phone.lists()).toEqual([bagUri(HIGH), recipeUri("catalog", HIGH)].sort()); expect(await phone.pages(HIGH, "working")).toEqual(["phone working"]);
});
test("a camp somebody else reads stays apart, whichever side shared it", async () => {
  for (const guests of [HIGH, LOW]) {
    const { phone, laptop } = await camps(); await meet(phone, laptop);
    expect(await joinTwin({ ...laptop.ports, shared: (id) => id === guests }, TWIN)).toBe("shared");
    expect(laptop.lists()).toHaveLength(4); expect(await laptop.pages(LOW, "working")).toEqual(["laptop working"]);
  }
});

test("the book lets no camp go on inside another while somebody else reads either, so the word names both and neither gets lost", () => {
  const home = mintCircle("own"), [one, two, three] = [mintThing(home.id), mintThing(home.id), mintThing(home.id)].sort((a, b) => (a.id < b.id ? -1 : 1)) as [ReturnType<typeof mintThing>, ReturnType<typeof mintThing>, ReturnType<typeof mintThing>];
  const pages = new Map([one, two, three].map((thing) => { const page = nameThing({ ...thing, word: "camp", names: "wiki" }); return [page.title, page]; }));
  const book = { titles: () => pages.keys(), page: (title: string) => pages.get(title) }, own = (circle: string) => circle === home.id;
  for (const guests of [one, two, three]) {
    const alone = [one, two, three].filter((thing) => thing !== guests).map((thing) => thing.id);
    expect(settleTwins(book, own, (id) => id === guests.id).map(({ into, from }) => [into, from]), "the two nobody else reads still meet").toEqual([alone]);
  }
  expect(walk(() => book, "daemon", [{ names: "wiki", word: "camp" }])).toMatchObject({ stopped: "several", ids: [one.id, two.id, three.id] });
});

/** What each daemon does at every catalog change: it joins the twins, then the canon chains. */
const tend = async (one: Device, other: Device) => { for (let round = 0; round < 3; round++) { await meet(one, other); for (const at of [one, other]) { await joinTwin(at.ports, TWIN); await joinCanonChains(at.catalog); } } await meet(one, other); };
test("the camp that goes out had turned its canon: it stays off the list, and its earlier pages read beneath the camp that stands", async () => {
  const { phone, laptop } = await camps(), first = wikiLayers(name(), HIGH).canon, fresh = await phone.rotate(HIGH);
  await landRecords(await phone.open(fresh), { "after the turn": storedLarRecord("after the turn", { text: "x" }, "test") });
  await tend(phone, laptop);
  for (const at of [phone, laptop]) {
    expect(listed(at), "one camp on the list").toEqual(ONE); expect(retiredWikis(at.catalog), "nobody put a camp away").toEqual([]);
    expect(at.stack(LOW).filter((bag) => bag.startsWith(bagUri(HIGH)))).toEqual([`${bagUri(HIGH)}/canon/${documentIdOfUrl(first)}`]);
    expect(await at.pages(LOW, "canon")).toEqual(["after the turn", "laptop canon"]);
  }
});
test("the camp that stands had turned its canon: the other's pages join the canon that stands, and the turn holds", async () => {
  const { phone, laptop } = await camps(), first = wikiLayers(name(), LOW).canon, fresh = await laptop.rotate(LOW); await tend(phone, laptop);
  for (const at of [phone, laptop]) {
    expect(listed(at)).toEqual(ONE); expect(plainRecordOrNull(ownEntry(at.catalog.doc()!.tiddlers, bagUri(LOW)) as never)!.tiddler["text"]).toBe(fresh);
    expect(at.stack(LOW)).toContain(`${bagUri(LOW)}/canon/${documentIdOfUrl(first)}`); expect(await at.pages(LOW, "canon")).toContain("phone canon");
  }
});
test("a word the phone writes late in a canon it had turned still arrives, and no turn it made apart brings its camp back", async () => {
  const { phone, laptop } = await camps(), fresh = await phone.rotate(HIGH); await tend(phone, laptop);
  await landRecords(await phone.open(fresh), { "a late word": storedLarRecord("a late word", { text: "x" }, "test") }); await tend(phone, laptop);
  for (const at of [phone, laptop]) { expect(await at.pages(LOW, "canon")).toContain("a late word"); expect(listed(at)).toEqual(ONE); }
});
test("the phone turns its canon while the laptop already joined the two: one camp stands once they meet, with that canon's words", async () => {
  const { phone, laptop } = await camps(); await meet(phone, laptop); await joinTwin(laptop.ports, TWIN);
  const fresh = await phone.rotate(HIGH); await landRecords(await phone.open(fresh), { "turned apart": storedLarRecord("turned apart", { text: "x" }, "test") });
  await tend(phone, laptop);
  for (const at of [phone, laptop]) { expect(listed(at)).toEqual(ONE); expect(await at.pages(LOW, "canon")).toEqual(expect.arrayContaining(["phone canon", "laptop canon", "turned apart"])); }
});
/** The camp leaves the list by a person's hand, as `wiki retire` files it. */
const putAway = (at: Device, id: string) => landRecords(at.catalog, retiredCanonEntry(at.catalog.doc(), bagUri(id), wikiLayers(name(), id).canon, null, "test"), [bagUri(id), recipeUri("catalog", id)]);
test("a camp somebody put away gives the other nothing and takes nothing, whichever of the two it was", async () => {
  for (const [away, stands, kept] of [[HIGH, LOW, "laptop"], [LOW, HIGH, "phone"]] as const) {
    const { phone, laptop } = await camps(); await putAway(away === HIGH ? phone : laptop, away); await tend(phone, laptop);
    for (const at of [phone, laptop]) {
      expect(listed(at)).toEqual([bagUri(stands), recipeUri("catalog", stands)].sort()); expect(retiredWikis(at.catalog).map(({ slug }) => slug)).toEqual([away]);
      for (const kind of ["canon", "working", "personal"] as const) { expect(await at.pages(stands, kind)).toEqual([`${kept} ${kind}`]); expect(await at.pages(away, kind)).toHaveLength(1); }
    }
  }
});
/** One person's book on two devices: each made "camp" alone, and `share` lays every page on both, as the private layer does. */
const books = async () => {
  const home = mintCircle("own"), [low, high] = [mintThing(home.id), mintThing(home.id)].sort((a, b) => (a.id < b.id ? -1 : 1)) as [ReturnType<typeof mintThing>, ReturnType<typeof mintThing>];
  const phone = await device(), laptop = await device(); await phone.make(high.id, PEARS); await laptop.make(low.id);
  for (const [at, id, who] of [[phone, high.id, "phone"], [laptop, low.id, "laptop"]] as const) for (const kind of ["canon", "working", "personal"] as const) await at.write(id, kind, `${who} ${kind}`);
  const shelf = (...pages: PageToSave[]) => new Map(pages.map((page) => [page.title, page]));
  const shelves = [shelf(nameThing({ ...high, word: "camp", names: "wiki" })), shelf(nameThing({ ...low, word: "camp", names: "wiki" }))] as const;
  const share = () => { for (const [a, b] of [shelves, [shelves[1], shelves[0]]] as const) for (const [title, page] of a) if (!b.has(title) || page["joined-to"]) b.set(title, page); };
  const held = (n: 0 | 1) => ({ book: { titles: () => shelves[n].keys(), page: (title: string) => shelves[n].get(title) }, own: (circle: string) => circle === home.id, save: (page: PageToSave) => void shelves[n].set(page.title, page) });
  return { phone, laptop, low: low.id, high: high.id, share, held };
};
test("one act at each meeting joins the camps by the book alone, and the word then opens the one that stands", async () => {
  const { phone, laptop, low, high, share, held } = await books(); share(); await meet(phone, laptop);
  for (const [at, n] of [[phone, 0], [laptop, 1]] as const) await Promise.all([joinAtMeeting(at.ports, held(n)), joinAtMeeting(at.ports, held(n))]);
  await meet(phone, laptop); share();
  await phone.write(high, "working", "a late word"); await meet(phone, laptop);
  for (const [at, n] of [[phone, 0], [laptop, 1]] as const) {
    await joinAtMeeting(at.ports, held(n));
    expect(listed(at)).toEqual([bagUri(low), recipeUri("catalog", low)].sort()); expect(at.stack(low).filter((bag) => bag === PEARS)).toHaveLength(1);
    expect(await at.pages(low, "working")).toEqual(["a late word", "laptop working", "phone working"]);
    expect(walk(() => held(n).book, "daemon", [{ names: "wiki", word: "camp" }])).toEqual({ route: ["daemon", low] });
  }
});
test("a meeting cut short after its page rests ends at the next one, with no word lost", async () => {
  const { phone, laptop, low, share, held } = await books(); share(); await meet(phone, laptop);
  await expect(joinAtMeeting({ ...laptop.ports, open: async () => { throw new Error("the lights went out"); } }, held(1))).rejects.toThrow("lights"); expect(listed(laptop)).toHaveLength(4);
  await joinAtMeeting(laptop.ports, held(1)); expect(listed(laptop)).toHaveLength(2); expect(await laptop.pages(low, "canon")).toEqual(["laptop canon", "phone canon"]);
});
test("while the other camp's entries have not come, or somebody else reads it, no page says a join", async () => {
  const { phone, laptop, high, share, held } = await books(); share(); await joinAtMeeting(laptop.ports, held(1));
  await meet(phone, laptop); await joinAtMeeting({ ...laptop.ports, shared: (id) => id === high }, held(1));
  expect(linksOf(held(1).book).filter((link) => link.joinedTo)).toEqual([]); expect(listed(laptop)).toHaveLength(4);
});
