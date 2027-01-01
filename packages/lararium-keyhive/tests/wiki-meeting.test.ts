/**
 * wiki-meeting on the house's own sealed store: two wikis one face made apart under one word go on as one, and one a guest reads stands apart.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { expect, test } from "vitest";
import { addressOfDocument, openRepo, type AutomergeUrl } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { gatheredThing } from "@lararium/mesh/gather-twins";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { linksOf, nameThing } from "@lararium/mesh/place-book";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { mintThing } from "@lararium/mesh/thing-id";
import { faceRealmsOfLabels, type FaceLabel } from "@lararium/mesh/face-label";
import { userIdOf } from "@lararium/mesh/user-id";
import { faceNamesOf } from "../src/wiki-grants.js";
import { recipeRecordFields } from "@lararium/mesh/wiki-recipe";
import { bookOfFace, openFaceBook } from "../src/face-book.js";
import { faceHomeOver } from "../src/face-home.js";
import { Hive } from "../src/hive.js";
import { standVesselHives, type HiveRests } from "../src/vessel-hives.js";
import { hivesOverPort, serveHives } from "../src/hive-port.js";
import { standWikiMeeting } from "../src/wiki-meeting.js";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { readParallelDrafts } from "@lararium/mesh/parallel-drafts";

const name = () => new Uint8Array(32).fill(0x5a), seeded = (fill: number) => async () => new Uint8Array(32).fill(fill), CIRCLE = "c1".repeat(32);
function rests(): HiveRests {
  let archive: Uint8Array | null = null; const pieces = new Map<string, Map<string, Uint8Array>>(), locks: [string, string][] = [], of = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  return {
    archive: { read: async () => archive, swap: async (next: Uint8Array) => { archive = Uint8Array.from(next); } },
    pieces: { names: async (s: string) => [...of(s).keys()], read: async (s: string, n: string) => of(s).get(n) ?? null, write: async (s: string, n: string, p: Uint8Array) => { of(s).set(n, Uint8Array.from(p)); }, drop: async (s: string, n: string) => { of(s).delete(n); } },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [...locks], add: async (s: string, l: string) => { locks.push([s, l]); } }, close: () => {},
  } as unknown as HiveRests;
}
/** One lit face whose book already holds "garden" twice, as it stands once two devices met, each garden with a page of its own. */
async function face() {
  const faults: unknown[] = [], hives = await standVesselHives({ seed: seeded(0x61), rests: rests() }, (_where, error) => { faults.push(error); }), repo = openRepo({ backend: hives.backend }), lit = hives.place;
  const home = faceHomeOver(repo, { begins: (id) => hives.begins(id, null), holds: (id) => lit.backend.holds(addressOfDocument(id)) });
  await openFaceBook(home, name);
  // The daemon reaches the hive by its door alone, as it does in a house.
  const { port1, port2 } = new MessageChannel(), unserve = serveHives({ place: lit, face: () => lit, begins: () => {}, onDark: () => () => {} }, port1 as never), door = await hivesOverPort(port2 as never)("face");
  const book = bookOfFace(home, name), open = (url: string) => home.stand<LarDoc>(documentIdOfUrl(url)!, emptyLarDoc()), catalog = await open(faceCatalogDocUrl(name())), ids: string[] = [];
  let circle = "";
  for (const one of ["phone", "laptop"]) {
    await book.meeting(async (held) => {
      circle = linksOf(held!.book).find((link) => link.names === "circle")!.id;
      const thing = mintThing(circle); ids.push(thing.id); await held!.save(nameThing({ ...thing, word: "garden", names: "wiki" }));
    });
    const id = ids.at(-1)!, canon = wikiLayers(name(), id).canon;
    await landRecords(await open(canon), { [`${one} page`]: storedLarRecord(`${one} page`, { text: one }, "test"), soup: storedLarRecord("soup", { text: `soup by ${one}` }, "test") });
    await landRecords(catalog, { [bagUri(id)]: storedLarRecord(bagUri(id), { text: canon }, "test"), [recipeUri("catalog", id)]: storedLarRecord(recipeUri("catalog", id), recipeRecordFields({ wikiSlug: id }), "test") });
  }
  await repo.flush();
  const gathered = gatheredThing(ids, circle).id, pages = async () => Object.keys((await repo.find<LarDoc>(wikiLayers(name(), gathered).canon as AutomergeUrl)).doc()!.tiddlers).sort();
  return { faults, hives, lit, home, book, catalog, ids, gathered, pages, repo, stand: () => standWikiMeeting({ catalog, book, home, door, circle: CIRCLE, privateName: name, fault: (error) => { faults.push(error); } }), close: async () => { unserve(); port1.close(); await repo.shutdown(); await hives.close(); } };
}
const living = async (at: Awaited<ReturnType<typeof face>>) => [...await at.book.words()].filter(([, word]) => word === "garden").map(([id]) => id).sort();

test("a standing meeting gathers two gardens by itself, and the one garden holds both pages", async () => {
  const at = await face(); expect(await living(at)).toEqual([...at.ids].sort());
  const meeting = await at.stand(); await meeting.tend();
  expect(await living(at)).toEqual([at.gathered]); await expect.poll(at.pages).toEqual(["laptop page", "phone page", "soup"]);
  await landRecords(at.catalog, { stray: storedLarRecord("stray", { text: "a move" }, "test") }); await meeting.tend(); expect(await living(at)).toEqual([at.gathered]);
  expect(at.faults).toEqual([]); meeting.stop(); await at.close();
});
test("a page signed in either garden still names its writer in the gathered one, to that writer alone", async () => {
  const at = await face(), meeting = await at.stand(), SECRET = Buffer.from(name()).toString("hex"), WREN = "22".repeat(32);
  const joined = { now: await at.book.joined() }, labels = ["fern", "wren"].map((petname, handleIndex) => ({ petname, relation: `rel-${petname}`, handleIndex })) as unknown as FaceLabel[];
  const who = (caller: number) => faceNamesOf({
    auth: { handleIndex: 0, faceRelation: "rel-fern", faceAddressSecret: SECRET }, siblings: () => new Map([["wren", { handleIndex: 1, faceRelation: "rel-wren", faceAddressSecret: WREN }]]),
    callingFace: () => ({ handleIndex: caller }), faceRealms: (faces: Parameters<typeof faceRealmsOfLabels>[1]) => faceRealmsOfLabels(labels, faces), joined: (index: number) => index === 0 ? joined.now : new Map(),
  } as unknown as Parameters<typeof faceNamesOf>[0])!.visits({}).whoOf!;
  const signed = (secret: string) => [...at.ids, at.gathered].map((id) => userIdOf(secret, id)!), names = (caller: number, secret: string) => signed(secret).map((id) => who(caller)(id, at.gathered));
  expect(names(0, SECRET)).toEqual([null, null, "fern"]);
  await meeting.tend(); joined.now = await at.book.joined();
  expect(names(0, SECRET)).toEqual(["fern", "fern", "fern"]);
  // Another face of the same person reads no more than the one wiki says, whichever of the two asks.
  expect(names(1, SECRET)).toEqual([null, null, "fern"]); expect(names(0, WREN)).toEqual([null, null, "wren"]);
  // The join leads one way: a garden gathered into another never answers for it.
  expect(who(0)(userIdOf(SECRET, at.gathered)!, at.ids[0]!)).toBeNull();
  meeting.stop(); await at.close();
});
test("a garden whose lock seats somebody else stands apart, and two gardens keep the word", async () => {
  const at = await face(), guest = await Hive.open({ seed: seeded(0x62), rest: rests().archive }), store = addressOfDocument(documentIdOfUrl(wikiLayers(name(), at.ids[0]!).canon)!);
  await at.lit.hive.meet(await guest.card()); for (const lock of await at.lit.backend.trusts(store)) await at.lit.hive.seat(lock, guest.id, "read");
  const meeting = await at.stand(); await meeting.tend(); expect(await living(at)).toEqual([...at.ids].sort());
  expect(at.faults).toEqual([]); meeting.stop(); await guest.close(); await at.close();
});
test("one title written in both gardens keeps both wordings: one shows, and the other stands beside it as a draft", async () => {
  const at = await face(), meeting = await at.stand(); await meeting.tend(); await expect.poll(at.pages).toHaveLength(3);
  const doc = (await at.repo.find<LarDoc>(wikiLayers(name(), at.gathered).canon as AutomergeUrl)).doc()!, shown = String(plainRecordOrNull(doc.tiddlers["soup"])!.tiddler["text"]), drafts = readParallelDrafts(doc.tiddlers, "soup", doc).map((draft) => String(draft.tiddler["text"]));
  expect([shown, ...drafts].filter((words, n, all) => all.indexOf(words) === n).sort()).toEqual(["soup by laptop", "soup by phone"]);
  expect(at.faults).toEqual([]); meeting.stop(); await at.close();
});
