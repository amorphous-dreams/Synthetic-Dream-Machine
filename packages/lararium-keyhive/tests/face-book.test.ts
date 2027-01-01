/**
 * face-book: a founding opens a face's own book of names, once, and a device that only joined begins none.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { hexToBytes } from "@lararium/mesh/crypto";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import { NAMES_BOOK } from "@lararium/mesh/place-book";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { bookOfFace, openFaceBook, peopleInLayer } from "../src/face-book.js";
import { faceHomeOver } from "../src/face-home.js";
import { foundTheFace, foundThePlace } from "../src/index.js";
import { homeOnRepo } from "./face-home-fixture.js";
import { memoryRepo } from "./memory-repo.js";
import { testFaceCard } from "./test-face-card.js";

const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey, NAME = "5a".repeat(32), name = () => hexToBytes(NAME);
const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey, filled = (fill: number) => new Uint8Array(32).fill(fill);

async function founded() {
  const repo = memoryRepo(), begun = new Map<string, string>(), place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
  const found = () => foundTheFace({
    vesselTag: testVesselTagDoor(1), lightHome: homeOnRepo(repo, begun), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, placeVerifyingKey: key(filled(81)),
    binding: { signerSeed: filled(91), recoveryVerifyingKey: RECOVERY_KEY, circleSeed: filled(0xc1) }, hearthTrueName: "hearth", nexusPubkey: key(filled(81)), atomSeed: filled(101),
    privateName: `0x${NAME}`,
  });
  await found();
  const home = faceHomeOver(repo, { begins: (id) => { begun.set(id, "face"); }, holds: async (id) => begun.has(id) });
  const pages = async () => Object.keys((await repo.find<LarDoc>(wikiLayers(name(), DAEMON_WIKI_SLUG).personal)).doc()!.tiddlers).filter((title) => title.startsWith(NAMES_BOOK));
  return { found, pages, book: bookOfFace(home, name) };
}

test("a founding opens the book with one circle, and the same founding run again opens no second", async () => {
  const face = await founded(); expect(await face.pages()).toHaveLength(1);
  await face.found(); expect(await face.pages()).toHaveLength(1);
});
test("a making rests its page and answers that id ever after, and the book says what its person calls it", async () => {
  const { book, pages } = await founded(), made = await book.make("garden");
  expect(made).toMatchObject({ id: expect.stringMatching(/^id-/) }); expect(await book.make("garden")).toMatchObject({ id: (made as { id: string }).id, page: null });
  expect([...await book.words()]).toEqual([[(made as { id: string }).id, "garden"]]);
  const heard: string[][] = [], stop = await book.watch((words) => { heard.push([...words.values()].sort()); });
  await book.make("orchard"); stop(); await book.make("pond"); expect(heard, "each move heard once, and none after the stop").toEqual([["garden"], ["garden", "orchard"]]); expect(await pages()).toHaveLength(4);
});
test("a bag and a wiki may wear one word, each with an id of its own, and each list says its own kind alone", async () => {
  const { book } = await founded(), wiki = await book.make("pears"), bag = await book.make("pears", "bag");
  const ids = [wiki, bag].map((one) => (one as { id: string }).id); expect(ids[0]).not.toBe(ids[1]);
  expect([[...await book.words()], [...await book.bags()]]).toEqual([[[ids[0], "pears"]], [[ids[1], "pears"]]]);
});
test("two asks at once for one word make one wiki", async () => {
  const { book, pages } = await founded(), [a, b] = await Promise.all([book.make("garden"), book.make("garden")]);
  expect((a as { id: string }).id).toBe((b as { id: string }).id); expect(await pages()).toHaveLength(2);
});
test("a device that joined hears that its book has not come, and hears it come, with no name in it yet", async () => {
  const repo = memoryRepo(), begun = new Set<string>(), home = faceHomeOver(repo, { begins: (id) => { begun.add(id); }, holds: async (id) => begun.has(id) });
  const heard: [number, boolean][] = [], stop = await bookOfFace(home, name).watch((words, came) => { heard.push([words.size, came]); });
  expect(heard).toEqual([[0, false]]);
  await openFaceBook(home, name); stop();
  expect(heard).toEqual([[0, false], [0, true]]);
});
test("a device that joined and has heard no page makes nothing, and begins no book", async () => {
  const repo = memoryRepo(), begun = new Set<string>(), book = bookOfFace(faceHomeOver(repo, { begins: (id) => { begun.add(id); }, holds: async (id) => begun.has(id) }), name);
  expect(await book.make("garden")).toMatchObject({ shut: "not-here-yet" }); expect([...await book.words()]).toEqual([]);
});
test("a layer whose book has not come counts nobody as unknown, and one whose book stands counts none", async () => {
  const at = wikiLayers(name(), DAEMON_WIKI_SLUG).personal, empty = memoryRepo(), stood = memoryRepo();
  const homeIn = (repo: typeof empty) => { const begun = new Set<string>(); return faceHomeOver(repo, { begins: (id) => { begun.add(id); }, holds: async (id) => begun.has(id) }); };
  await bookOfFace(homeIn(empty), name).words();
  expect(peopleInLayer(await empty.find<LarDoc>(at))).toBeNull();
  await openFaceBook(homeIn(stood), name);
  expect(peopleInLayer(await stood.find<LarDoc>(at))).toBe(0);
});

/** One face on two devices: the second begins with the first one's book, and `meet` lets each hear the other. */
async function onTwoDevices() {
  const at = wikiLayers(name(), DAEMON_WIKI_SLUG).personal, repos = [memoryRepo(), memoryRepo()] as const;
  const bookIn = (repo: (typeof repos)[number]) => { const begun = new Set<string>(); return faceHomeOver(repo, { begins: (id) => { begun.add(id); }, holds: async (id) => begun.has(id) }); };
  const homes = repos.map(bookIn), books = homes.map((home) => bookOfFace(home, name)), made = async (got: ReturnType<(typeof books)[number]["make"]>) => (await got as unknown as { id: string }).id;
  await openFaceBook(homes[0]!, name);
  const realms = await Promise.all(["work", "play", "rest"].map((word) => made(books[0]!.make(word, "realm")))), garden = await made(books[0]!.make("garden", "wiki", realms[0]!));
  const layers = async () => [await repos[0].find<LarDoc>(at), await repos[1].find<LarDoc>(at)] as const;
  repos[1].import<LarDoc>((await repos[0].export(at))!, { docId: documentIdOfUrl(at)! as never });
  const meet = async () => { const [a, b] = await layers(); a.merge(b); b.merge(a); };
  return { laptop: books[0]!, phone: books[1]!, realms, garden, meet };
}
test("a first word for a wiki somebody handed this face writes its page, on both devices; an id nobody handed here still names nothing", async () => {
  const { laptop, phone, realms, meet } = await onTwoDevices(), theirs = `id-${"f".repeat(26)}`, to = { word: "patch", realm: realms[1]! };
  expect(await laptop.turn(theirs, to), "CONTROL: no list says it was handed").toEqual({ refusal: "no-such-name" });
  expect(await laptop.turn(theirs, { ...to, realm: theirs }, "wiki"), "a realm the book lacks takes nothing").toEqual({ refusal: "no-such-name" });
  expect(await laptop.turn(theirs, to, "wiki")).toEqual({ id: theirs, moved: true }); await meet();
  for (const book of [laptop, phone]) expect([(await book.words()).get(theirs), (await book.standing()).get(theirs)]).toEqual(["patch", [realms[1]]]);
  expect(await phone.turn(theirs, to, "wiki"), "said twice, nothing moves").toEqual({ id: theirs, moved: false });
});
test("a wiki gets made in a realm, moves to another, and each list says its own kind alone", async () => {
  const { laptop, realms, garden } = await onTwoDevices();
  expect([...(await laptop.realms()).values()].sort()).toEqual(["play", "rest", "work"]); expect((await laptop.standing()).get(garden)).toEqual([realms[0]]);
  expect(await laptop.stand(garden, realms[1]!)).toEqual({ realm: realms[1] }); expect((await laptop.standing()).get(garden)).toEqual([realms[1]]);
  expect(await laptop.stand(garden, garden), "a wiki serves as no realm").toEqual({ refusal: "no-such-name" });
});
test("two devices that move one wiki apart both stay heard, until a person picks", async () => {
  const { laptop, phone, realms, garden, meet } = await onTwoDevices();
  await laptop.stand(garden, realms[1]!); await phone.stand(garden, realms[2]!); await meet();
  for (const book of [laptop, phone]) expect((await book.standing()).get(garden)).toEqual([realms[1]!, realms[2]!].sort());
  await laptop.stand(garden, realms[0]!); await meet();
  expect((await phone.standing()).get(garden)).toEqual([realms[0]]);
});
test("a wiki moved on one device reaches the other's watch by the words of its realms, and both words stay until somebody settles two moves", async () => {
  const { laptop, phone, realms, garden, meet } = await onTwoDevices(), heard: (readonly string[] | undefined)[] = [];
  const stop = await phone.watch((_words, _came, stands) => { heard.push(stands.get(garden)); });
  await laptop.stand(garden, realms[1]!); await meet(); expect(heard).toEqual([["work"], ["play"]]);
  await Promise.all([laptop.stand(garden, realms[0]!), phone.stand(garden, realms[2]!)]); await meet();
  expect([...heard.at(-1)!].sort()).toEqual(["rest", "work"]); stop();
});
