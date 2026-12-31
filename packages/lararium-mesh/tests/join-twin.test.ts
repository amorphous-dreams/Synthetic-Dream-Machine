/**
 * join-twin: one person's "camp" made on two devices apart goes on as one wiki, with every word and every bag of both.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { afterEach, expect, test } from "vitest";
import { openRepo, type AutomergeUrl, type DocHandle, type Repo } from "../src/automerge-repo.js";
import type { LarDoc } from "../src/base-doc.js";
import { beginLayer, joinLayer } from "../src/begin-layer.js";
import { MemoryBackend } from "../src/document-backend.js";
import { joinTwin, type TwinLayer, type TwinPorts } from "../src/join-twin.js";
import { bagUri, recipeUri } from "../src/lar-uris.js";
import { faceCatalogDocUrl } from "../src/catalog-view.js";
import { nameThing, settleTwins, walk } from "../src/place-book.js";
import { mintCircle, mintThing } from "../src/thing-id.js";
import { wikiLayers } from "../src/layer-address.js";
import { landRecords, storedLarRecord } from "../src/stored-record.js";
import { ownEntry, plainRecordOrNull } from "../src/stored-value.js";
import { recipeRecordFields } from "../src/wiki-recipe.js";

const repos: Repo[] = [], name = () => new Uint8Array(32).fill(7), LOW = "id-aaaa", HIGH = "id-bbbb", PEARS = "lar:///ha.ka.ba/bags/pears";
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); });
/** One device of the holder: its own store, catalog and layers, at the addresses the holder's name computes. */
async function device() {
  const repo = openRepo({ backend: new MemoryBackend() }), held = new Map<string, DocHandle<LarDoc>>(); repos.push(repo);
  const open = async (url: string) => held.get(url) ?? (held.set(url, await beginLayer(repo, url as AutomergeUrl)), held.get(url)!);
  const catalog = await open(faceCatalogDocUrl(name())), url = (id: string, kind: TwinLayer) => wikiLayers(name(), id)[kind];
  const ports: TwinPorts = { catalog, shared: () => false, layer: async (id, kind, begin) => begin ? open(url(id, kind)) : held.get(url(id, kind)) ?? null };
  const write = async (id: string, kind: TwinLayer, title: string, text = title) => landRecords(await open(url(id, kind)), { [title]: storedLarRecord(title, { text }, "test") });
  const make = async (id: string, ...bags: string[]) => {
    const fields = recipeRecordFields({ wikiSlug: id });
    await landRecords(catalog, { [bagUri(id)]: storedLarRecord(bagUri(id), { text: url(id, "canon") }, "test"), [recipeUri("catalog", id)]: storedLarRecord(recipeUri("catalog", id), { ...fields, "bag-stack": [...bags, fields["bag-stack"]].join(" ") }, "test") });
  };
  const pages = async (id: string, kind: TwinLayer) => Object.keys((await ports.layer(id, kind))?.doc()?.tiddlers ?? {}).sort();
  const lists = () => Object.keys(catalog.doc()!.tiddlers).sort(), stack = (id: string) => String(plainRecordOrNull(ownEntry(catalog.doc()!.tiddlers, recipeUri("catalog", id)) as never)!.tiddler["bag-stack"]).split(" ");
  return { held, open, catalog, ports, write, make, pages, lists, stack };
}
type Device = Awaited<ReturnType<typeof device>>;
const meet = async (a: Device, b: Device) => { for (const url of new Set([...a.held.keys(), ...b.held.keys()])) { await joinLayer(await a.open(url), await b.open(url)); await joinLayer(await b.open(url), await a.open(url)); } };
/** The phone made one camp and the laptop the other, each with words of its own in every layer. */
const camps = async () => {
  const phone = await device(), laptop = await device(); await phone.make(HIGH, PEARS); await laptop.make(LOW);
  for (const kind of ["canon", "working", "personal"] as const) { await phone.write(HIGH, kind, `phone ${kind}`); await laptop.write(LOW, kind, `laptop ${kind}`); }
  return { phone, laptop };
};
const TWIN = { into: LOW, from: HIGH };

test("both devices come to list one camp, with every word of every layer and every bag of both", async () => {
  const { phone, laptop } = await camps(); await meet(phone, laptop);
  for (const at of [phone, laptop]) expect(await joinTwin(at.ports, TWIN)).toBe("joined");
  await meet(phone, laptop);
  for (const at of [phone, laptop]) {
    expect(at.lists()).toEqual([bagUri(LOW), recipeUri("catalog", LOW)].sort()); expect(at.stack(LOW)).toContain(PEARS); expect(at.stack(LOW)).not.toContain(bagUri(HIGH));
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
