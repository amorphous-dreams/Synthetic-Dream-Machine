/**
 * join-twin: one person's "camp" made on two devices apart reads as one wiki, and no word of either
 * crosses into the other, so a share nobody had heard of opens one camp alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { afterEach, expect, test } from "vitest";
import { openRepo, type AutomergeUrl, type DocHandle, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { beginLayer, joinLayer } from "@lararium/mesh/begin-layer";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { joinAtMeeting, type TwinPorts } from "../src/join-twin.js";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { linksOf, nameThing, renameThing, walk, type PageToSave } from "@lararium/mesh/place-book";
import { mintCircle, mintThing } from "@lararium/mesh/thing-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { ownEntry, plainRecordOrNull } from "@lararium/mesh/stored-value";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { makeCatalogAccessor } from "../src/catalog-accessor.js";
import { makeRotateRecipeReactor } from "../src/rotate-recipe.js";
import { expandRecipe, recipeFromRecord, recipeRecordFields, wikiSlotUri } from "@lararium/mesh/wiki-recipe";

type TwinLayer = "canon" | "working" | "personal";
const KINDS = ["canon", "working", "personal"] as const;
const repos: Repo[] = [], name = () => new Uint8Array(32).fill(7), PEARS = "lar:///ha.ka.ba/bags/pears";
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); });
/** One device of the holder: its own store, catalog and layers, at the addresses the holder's name computes. */
async function device() {
  const repo = openRepo({ backend: new MemoryBackend() }), held = new Map<string, DocHandle<LarDoc>>(); repos.push(repo);
  const open = async (url: string) => held.get(url) ?? (held.set(url, await beginLayer(repo, url as AutomergeUrl)), held.get(url)!);
  const catalog = await open(faceCatalogDocUrl(name())), url = (id: string, kind: TwinLayer) => wikiLayers(name(), id)[kind];
  const ports: TwinPorts = { catalog, shared: () => false, address: url };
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
  return { reads, rotate, held, open, catalog, ports, write, make, pages, stack };
}
type Device = Awaited<ReturnType<typeof device>>;
const meet = async (a: Device, b: Device) => { for (const url of new Set([...a.held.keys(), ...b.held.keys()])) { await joinLayer(await a.open(url), await b.open(url)); await joinLayer(await b.open(url), await a.open(url)); } };
/** One person's two devices and their book: each made "camp" alone with words in every layer, and a meeting brings both catalogs, layers and books together. */
const camps = async () => {
  const home = mintCircle("own"), [low, high] = [mintThing(home.id), mintThing(home.id)].sort((a, b) => (a.id < b.id ? -1 : 1)) as [ReturnType<typeof mintThing>, ReturnType<typeof mintThing>];
  const phone = await device(), laptop = await device(), shelves = [low, high].map((thing) => { const page = nameThing({ ...thing, word: "camp", names: "wiki" }); return new Map<string, PageToSave>([[page.title, page]]); });
  await phone.make(high.id, PEARS); await laptop.make(low.id);
  for (const kind of KINDS) { await phone.write(high.id, kind, `phone ${kind}`); await laptop.write(low.id, kind, `laptop ${kind}`); }
  const shelfOf = (at: Device) => shelves[at === laptop ? 0 : 1]!, bookOf = (at: Device) => ({ titles: () => shelfOf(at).keys(), page: (title: string) => shelfOf(at).get(title) });
  const save = (at: Device) => (page: PageToSave) => void shelfOf(at).set(page.title, page);
  const met = async () => { await meet(phone, laptop); for (const page of [...shelves[0]!.values(), ...shelves[1]!.values()]) for (const shelf of shelves) { const held = shelf.get(page.title); if (!held || (page["joined-to"] !== undefined && held["joined-to"] === undefined)) shelf.set(page.title, page); } };
  const tend = (at: Device, heard: readonly string[] = []) => joinAtMeeting({ ...at.ports, shared: (id) => heard.includes(id) }, { book: bookOf(at), own: (circle) => circle === home.id, save: save(at) });
  const opens = (at: Device) => walk(() => bookOf(at), "daemon", [{ names: "wiki", word: "camp" }]);
  return { phone, laptop, low: low.id, high: high.id, met, tend, opens, save, bookOf };
};
const ALL = KINDS.flatMap((kind) => [`laptop ${kind}`, `phone ${kind}`]).sort();

test("the word opens one camp on both devices, which shows every page and every bag of both", async () => {
  const { phone, laptop, low, met, tend, opens } = await camps(); await met(); await tend(phone); await tend(laptop); await met(); await tend(phone); await tend(laptop);
  for (const at of [phone, laptop]) {
    expect(opens(at)).toEqual({ route: ["daemon", low] }); expect([...at.reads(low).keys()].sort()).toEqual(ALL);
    expect(at.stack(low).filter((bag) => bag === PEARS), "laid once by two devices").toHaveLength(1);
  }
  expect(phone.stack(low)).toEqual(laptop.stack(low));
  const before = phone.catalog.doc(); await tend(phone); expect(phone.catalog.doc(), "one more run writes nothing").toBe(before);
});
test("no word crosses, so a guest in either camp reads that camp alone though the other device joined the two before it heard of them", async () => {
  const { phone, laptop, low, high, met, tend } = await camps(); await met(); await tend(phone); await tend(laptop); await met();
  for (const at of [phone, laptop]) for (const kind of KINDS) { expect(await at.pages(low, kind)).toEqual([`laptop ${kind}`]); expect(await at.pages(high, kind)).toEqual([`phone ${kind}`]); }
});
test("a share heard late parts the two, whichever camp the guest came to: the word names both, and each opens with its own pages", async () => {
  for (const which of ["low", "high"] as const) {
    const c = await camps(), { phone, laptop, low, high, met, tend, opens } = c, guest = [c[which]]; await met(); await tend(phone); await tend(laptop); await met();
    for (const at of [phone, laptop]) {
      await tend(at, guest); await tend(at, guest);
      expect(opens(at)).toMatchObject({ stopped: "several", ids: [low, high] });
      expect([...at.reads(low).keys()].filter((title) => title.startsWith("phone"))).toEqual([]); expect([...at.reads(high).keys()].sort()).toEqual(KINDS.map((kind) => `phone ${kind}`).sort());
    }
  }
});
test("a word written late in the camp beneath shows through with no second join, and the camp on top answers for a page both hold", async () => {
  const { phone, laptop, low, high, met, tend } = await camps(); await met(); await tend(laptop);
  await phone.write(high, "working", "a late word"); await phone.write(high, "working", "both", "from the phone"); await laptop.write(low, "working", "both", "from the laptop"); await met();
  expect(laptop.reads(low).get("a late word")).toBe("a late word"); expect(laptop.reads(low).get("both")).toBe("from the laptop"); expect(phone.held.size).toBeGreaterThan(0);
});
test("either camp may turn its canon, before the two meet or after: every canon's pages show, and nothing stands twice", async () => {
  for (const when of ["before", "after"] as const) for (const which of ["low", "high"] as const) {
    const c = await camps(), { phone, laptop, low, met, tend, opens } = c, at = which === "low" ? laptop : phone;
    if (when === "after") { await met(); await tend(phone); await tend(laptop); await met(); }
    const fresh = await at.rotate(c[which]); await landRecords(await at.open(fresh), { "after the turn": storedLarRecord("after the turn", { text: "x" }, "test") });
    for (let round = 0; round < 3; round++) { await met(); await tend(phone); await tend(laptop); } await met();
    for (const device of [phone, laptop]) { expect([...device.reads(low).keys()].sort(), `${which} turned ${when}`).toEqual(["after the turn", ...ALL].sort()); expect(opens(device)).toEqual({ route: ["daemon", low] }); expect(new Set(device.stack(low)).size).toBe(device.stack(low).length); }
  }
});
test("a bag the person takes out of the joined camp stays out", async () => {
  const { phone, laptop, low, met, tend } = await camps(); await met(); await tend(phone);
  const title = recipeUri("catalog", low), standing = plainRecordOrNull(ownEntry(phone.catalog.doc()!.tiddlers, title) as never)!;
  await landRecords(phone.catalog, { [title]: storedLarRecord(title, { ...standing.tiddler, "bag-stack": phone.stack(low).filter((bag) => bag !== PEARS).join(" ") }, "test") });
  await tend(phone); expect(phone.stack(low)).not.toContain(PEARS); expect(laptop.held.size).toBeGreaterThan(0);
});
test("while the other camp's entries have not come, or a person renamed one, no page says a join", async () => {
  const { phone, laptop, low, high, met, tend, bookOf, save } = await camps(); await tend(laptop); await met();
  save(laptop)(renameThing(bookOf(laptop), high, "summer camp")!); await tend(laptop);
  expect(linksOf(bookOf(laptop)).filter((link) => link.joinedTo)).toEqual([]); expect([...laptop.reads(low).keys()]).toHaveLength(3); expect(phone.held.size).toBeGreaterThan(0);
});
test("on the house's own store, an edit or a delete of a page that shows through rests in the camp on top and leaves the camp beneath as it stood", async () => {
  const { phone, laptop, low, high, met, tend } = await camps(); await phone.write(high, "working", "a page to delete"); await met(); await tend(laptop);
  const view = new CompositeStore(), entry = (title: string) => String(plainRecordOrNull(ownEntry(laptop.catalog.doc()!.tiddlers, title) as never)!.tiddler["text"]);
  for (const bag of [...laptop.stack(low).filter((one) => one.includes(high)), bagUri(low), wikiSlotUri(low, "working")])
    await view.addLayer({ bagId: bag, writable: true, defaultWritable: bag === wikiSlotUri(low, "working"), store: new AutomergeDocStore(await laptop.open(bag === wikiSlotUri(low, "working") ? wikiLayers(name(), low).working : entry(bag)), bag) });
  const says = async (title: string) => (await view.get(title))?.tiddler["text"], beneath = () => laptop.pages(high, "working");
  expect(await says("phone working")).toBe("phone working"); const before = await beneath();
  await view.put(plainRecordOrNull(storedLarRecord("phone working", { text: "edited on the laptop" }, "test"))!, "test" as never); await view.tombstone("a page to delete", "test" as never);
  expect(await says("phone working")).toBe("edited on the laptop"); expect((await view.getLive?.("a page to delete")) ?? null).toBeNull();
  expect(await beneath()).toEqual(before); expect(laptop.reads(high).get("phone working")).toBe("phone working");
});
