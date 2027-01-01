/**
 * One card typed on two devices that both still stand: one face, one address for each layer, and two circles of devices.
 *
 * Ana's laptop works. She types her kept card into a clean browser anyway. Each founding makes a circle of its own, so each device
 * seals under keys the other never held. These tests say what she keeps, and what anybody tells her.
 *
 * A JOIN BESIDE THE FACE FOUNDED ALONE LOSES WORDS: the page keeps two homes, a word saved in the older reaches nobody, and the joined
 * face shows none of what the browser wrote alone. So the join's own doors refuse there (`faceFoundedApart`), and the last tests here say
 * what a join that carries the older home's words over could stand on.
 */
import { afterEach, expect, test } from "vitest";
import { getConflicts } from "@automerge/automerge";
import { automergeSave } from "@lararium/mesh/automerge";
import { addressOfDocument, openRepo, parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { hexToBytes } from "@lararium/mesh/crypto";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { faceInception } from "@lararium/mesh/face-card";
import { nextFleetFrontier } from "@lararium/mesh/fleet-frontier";
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import type { PieceLink } from "@lararium/mesh/piece-trade";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { mintFaceAtomSeed } from "@lararium/mesh/face-atom";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { verifyPersonaKelFull } from "@lararium/mesh/persona-kel";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { base64ToBytes } from "../src/bytes-base64.js";
import { faceBindings, type BindingContext, type FaceBindingPorts } from "../src/face-bindings.js";
import { handPages } from "../src/hand-pages.js";
import { Hive } from "../src/hive.js";
import type { HiveDoor } from "../src/hive-port.js";
import { mintJoiningHive, seatJoiningHive } from "../src/joining-hive.js";
import { standVesselHives, type HiveRests, type HomeLit, type LitHome, type VesselHives } from "../src/vessel-hives.js";
import { foundTheFace, foundThePlace } from "../src/index.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { homeOnRepo } from "./face-home-fixture.js";
import { fleetFixture } from "./fleet-fixture.js";
import { memoryRepo } from "./memory-repo.js";
import { testFaceCard } from "./test-face-card.js";

type Page = Record<string, string>;
const CARD = 0x5a, LAPTOP = 0x11, BROWSER = 0x12, JOINED = 0x13, seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const open: VesselHives[] = [], repos: Repo[] = [], faults: string[] = [];
afterEach(async () => {
  for (const repo of repos.splice(0)) await repo.shutdown();
  for (const vessel of open.splice(0)) await vessel.close();
  faults.length = 0;
});

/** One home's rest, which outlives each opening of it. */
function resting(seed: number, archive: Uint8Array | null = null) {
  const pieces = new Map<string, Map<string, Uint8Array>>(), locks: [string, string][] = [], at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const rests = (): HiveRests => ({
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [...locks], add: async (s, l) => { locks.push([s, l]); } }, close: () => {},
  });
  return { pieces, locks, lit: (circle?: string): HomeLit => ({ seed: async () => seedOf(seed), rests: rests(), ...(circle === undefined ? {} : { circle }) }) };
}
type Rest = ReturnType<typeof resting>;
const stand = async (place: Rest): Promise<VesselHives> => { const vessel = await standVesselHives(place.lit(), (where, error) => { faults.push(`${where.slice(0, 8)}: ${String(error)}`); }); open.push(vessel); return vessel; };
const rest = async (vessel: VesselHives): Promise<void> => { open.splice(open.indexOf(vessel), 1); await vessel.close(); };
const repoOver = (vessel: VesselHives): Repo => { const repo = openRepo({ backend: vessel.backend }); repos.push(repo); return repo; };
const shut = async (repo: Repo): Promise<void> => { repos.splice(repos.indexOf(repo), 1); await repo.shutdown(); };

/** The one layer both devices compute from the card's private name. */
async function layer(slug = "notes") {
  const key = hexToBytes((await testFaceCard(CARD)).name.replace(/^0x/, "")), url = layerDocUrl(wikiAddressKey(key, slug), "working") as AutomergeUrl, docId = parseAutomergeUrl(url).documentId;
  return { url, docId, at: addressOfDocument(docId) };
}
type Layer = Awaited<ReturnType<typeof layer>>;
/** Found the face's circle for one device, by the circle key the card grows: the archive stays with nobody, as on a second typing. */
async function founds(device: Rest): Promise<string> {
  const card = await testFaceCard(CARD), cold = await Hive.open({ seed: async () => card.circle.seed.slice(), rest: { read: async () => null, swap: async () => {} } });
  const vessel = await stand(resting(0x7f)), { hive } = await vessel.light("founding", device.lit());
  await cold.meet(await hive.card()); await hive.meet(await cold.card());
  const circle = await cold.circleBorn(hive.id);
  await hive.hear(await cold.eventsFor(hive.id));
  await cold.close(); await rest(vessel);
  return circle;
}
/** Begin the layer in the home it is named for, or open it where it stands. */
const begin = async (repo: Repo, one: Layer) => repo.import<Page>(automergeSave(pinnedDoc<Page>({})), { docId: one.docId });
const save = async (repo: Repo, one: Layer, title: string, words: string): Promise<void> => { const doc = await repo.find<Page>(one.url); await doc.change((d) => { d[title] = words; }); await repo.flush(); };
const page = async (repo: Repo, one: Layer): Promise<Page> => ({ ...(await repo.find<Page>(one.url)).doc() });
/** What rests under one home, read by that home alone. */
const alone = async (home: LitHome, one: Layer): Promise<Page> => { const repo = openRepo({ backend: home.backend }); try { return { ...(await repo.find<Page>(one.url)).doc() }; } finally { await repo.shutdown(); } };

/** A wire between two homes; `settle` waits until nothing travels. */
async function wire(a: LitHome, b: LitHome): Promise<{ settle(): Promise<void>; cut(): Promise<void> }> {
  let busy = 0, up = true;
  const end = (to: LitHome, back: () => PieceLink): PieceLink => ({ peer: to.hive.id, send: (message) => { if (!up) return; busy += 1; void to.backend.trade.hear(back(), Uint8Array.from(message)).finally(() => { busy -= 1; }); } });
  const toB: PieceLink = end(b, () => toA), toA: PieceLink = end(a, () => toB);
  await Promise.all([a.backend.link(toB), b.backend.link(toA)]);
  return {
    settle: async () => { for (let quiet = 0; quiet < 20;) { await new Promise((r) => setTimeout(r, 2)); quiet = busy === 0 ? quiet + 1 : 0; } },
    cut: async () => { up = false; await Promise.all([a.backend.unlink(toB), b.backend.unlink(toA)]); },
  };
}
const acquaint = async (a: LitHome, b: LitHome): Promise<void> => { await a.hive.meet(await b.hive.card()); await b.hive.meet(await a.hive.card()); };

/** Two devices and one relay between them. `one circle`: the laptop seated the browser. `two circles`: the card founded each. */
async function apart(circles: "one circle" | "two circles") {
  const one = await layer(), rests = { laptop: resting(LAPTOP), browser: resting(BROWSER), relay: resting(0x20) };
  const mine = await founds(rests.laptop), theirs = circles === "two circles" ? await founds(rests.browser) : mine;
  const places = [await stand(resting(0x30)), await stand(resting(0x31)), await stand(rests.relay)] as const;
  const laptop = await places[0].light("face", rests.laptop.lit(mine)), browser = await places[1].light("face", rests.browser.lit(theirs)), relay = places[2].place;
  await acquaint(laptop, relay); await acquaint(browser, relay);
  if (circles === "one circle") { await acquaint(laptop, browser); await laptop.hive.seat(mine, browser.hive.id, "edit"); await browser.hive.hear(await laptop.hive.eventsFor(browser.hive.id)); }
  const [onLaptop, onBrowser] = [repoOver(places[0]), repoOver(places[1])];
  for (const place of [places[0], places[1]]) await place.begins(one.docId, "face");
  await begin(onLaptop, one); await begin(onBrowser, one);
  await save(onLaptop, one, "Bread", "from the laptop"); await save(onBrowser, one, "Soup", "from the browser");
  for (const home of [laptop, browser]) for (const lock of await home.backend.locks(one.at)) await home.hive.seat(lock, relay.hive.id, "relay");
  await relay.backend.carry(one.at);
  const wires = [await wire(laptop, relay), await wire(relay, browser)];
  const settle = async (): Promise<void> => { for (let n = 0; n < 2; n++) for (const each of wires) await each.settle(); };
  await settle();
  return { one, rests, circles: [mine, theirs] as const, places, laptop, browser, relay, onLaptop, onBrowser, settle, cut: async () => { for (const each of wires) await each.cut(); } };
}
const BOTH: Page = { Bread: "from the laptop", Soup: "from the browser" };

test("one card grows one address and one key log on both devices, and each founding makes a circle of its own", async () => {
  const [a, b] = [await testFaceCard(CARD), await testFaceCard(CARD)];
  expect([a.name, faceInception(a).prefix]).toEqual([b.name, faceInception(b).prefix]);
  expect((await testFaceCard(CARD + 1)).name, "CONTROL: another card grows another name").not.toBe(a.name);
  expect(await founds(resting(LAPTOP))).not.toBe(await founds(resting(BROWSER)));
});

test("CONTROL: in one circle, both devices read both words through the relay", async () => {
  const at = await apart("one circle");
  await expect.poll(async () => [await page(at.onLaptop, at.one), await page(at.onBrowser, at.one)], { timeout: 5000 }).toEqual([BOTH, BOTH]);
});

test("in two circles each device opens and saves its own words, live and after a restart, though the relay holds the other's beside them", async () => {
  const at = await apart("two circles");
  await save(at.onLaptop, at.one, "Bread, later", "still the laptop"); await save(at.onBrowser, at.one, "Soup, later", "still the browser"); await at.settle();
  expect(at.rests.relay.pieces.size, "the relay carries both locks at the one address").toBe(2);
  const mine = { Bread: "from the laptop", "Bread, later": "still the laptop" }, theirs = { Soup: "from the browser", "Soup, later": "still the browser" };
  expect([await page(at.onLaptop, at.one), await page(at.onBrowser, at.one)]).toEqual([mine, theirs]);
  await at.cut();
  for (const repo of [at.onLaptop, at.onBrowser]) await shut(repo);
  for (const place of at.places) await rest(place);
  for (const [which, circle, words] of [["laptop", at.circles[0], mine], ["browser", at.circles[1], theirs]] as const) {
    const again = await stand(resting(0x32)); await again.light("face", at.rests[which].lit(circle));
    const repo = repoOver(again); expect(await page(repo, at.one), which).toEqual(words);
    await save(repo, at.one, "after the restart", "saves"); expect((await page(repo, at.one))["after the restart"]).toBe("saves");
    await shut(repo); await rest(again);
  }
  expect(faults).toEqual([]);
});

test("in two circles neither device learns that the other wrote: no lock, no piece, no fault, and no wait reaches it", async () => {
  const at = await apart("two circles"), locks = async (home: LitHome) => home.backend.locks(at.one.at);
  const [mine, theirs] = [await locks(at.laptop), await locks(at.browser)];
  expect([mine.length, theirs.length, mine[0] === theirs[0]]).toEqual([1, 1, false]);
  expect([[...at.rests.laptop.pieces.keys()], [...at.rests.browser.pieces.keys()]], "each keeps its own lock's pieces alone").toEqual([mine, theirs]);
  expect([await at.laptop.hive.knows(theirs[0]!), await at.browser.hive.knows(mine[0]!), await at.laptop.hive.knows(at.browser.hive.id)]).toEqual([false, false, false]);
  await at.laptop.backend.waits([at.one.at]); await at.browser.backend.waits([at.one.at]);
  expect(faults, "nothing any layer above could say to a person").toEqual([]);
  // CONTROL: in one circle the same readings show the other device's lock and pieces.
  const met = await apart("one circle");
  await expect.poll(async () => (await locks(met.laptop)).length, { timeout: 5000 }).toBe(2);
  expect(met.rests.laptop.pieces.size).toBe(2);
});

test("two foundings sign one and the same fleet genesis; once each device set another aside alone, the met board forks and signs no further", async () => {
  const seed = (await testFaceCard(CARD)).root.seed, fleet = await fleetFixture(seed), repo = memoryRepo(), signer = { key: fleet.root, sign: ed25519SignerFromSeed(seed) };
  const board = async () => { const doc = await repo.create<LarDoc>(emptyLarDoc()); await fleet.found(doc); return doc; };
  const next = (doc: LarDoc | undefined) => nextFleetFrontier({ fleetRoot: fleet.root, board: doc, lineage: fleet.lineage, counted: [], signer });
  const mine = await board(), theirs = await board(), met = await repo.create<LarDoc>(emptyLarDoc());
  const meet = (): Promise<unknown> => Promise.resolve(met.change((d) => { for (const from of [mine, theirs]) Object.assign(d.tiddlers, JSON.parse(JSON.stringify(from.doc()!.tiddlers))); }));
  await meet(); expect(await next(met.doc()), "CONTROL: two geneses met still sign on").not.toBeNull();
  await fleet.register(mine, ["a".repeat(64)]); await meet(); expect(await next(met.doc()), "CONTROL: one device's raise met still signs on").not.toBeNull();
  await fleet.register(theirs, ["b".repeat(64)]); await meet();
  expect(await next(met.doc())).toBeNull();
});

/** The browser's lock and pieces laid in the laptop's own store, as a road that carried them past the seats would leave them. */
async function planted(own: "own words beside" | "nothing beside") {
  const one = await layer(), laptop = resting(LAPTOP), browser = resting(BROWSER), mine = await founds(laptop), theirs = await founds(browser);
  const far = await stand(resting(0x31)); await far.light("face", browser.lit(theirs)); await far.begins(one.docId, "face");
  const onBrowser = repoOver(far); await begin(onBrowser, one); await save(onBrowser, one, "Soup", "from the browser");
  if (own === "own words beside") {
    const near = await stand(resting(0x30)); await near.light("face", laptop.lit(mine)); await near.begins(one.docId, "face");
    const repo = repoOver(near); await begin(repo, one); await save(repo, one, "Bread", "from the laptop"); await shut(repo); await rest(near);
  }
  const [[lock, pieces]] = [...browser.pieces] as [[string, Map<string, Uint8Array>]];
  laptop.pieces.set(lock, new Map(pieces)); laptop.locks.push([one.at, lock]);
  const vessel = await stand(resting(0x33)), home = await vessel.light("face", laptop.lit(mine)); await vessel.begins(one.docId, "face");
  return { one, laptop, lock, pieces, home, repo: repoOver(vessel) };
}

test("a piece no key here opens, laid in the laptop's own store, holds up no open, save, flush or wait, stays at rest, and gets named to nobody", async () => {
  const at = await planted("own words beside");
  for (const piece of at.pieces.values()) expect(await at.home.hive.open(at.lock, piece), "CONTROL: no key here opens it").toBeNull();
  expect(await page(at.repo, at.one)).toEqual({ Bread: "from the laptop" });
  await save(at.repo, at.one, "Butter", "saved beside it"); await at.home.backend.waits([at.one.at]); await at.home.backend.flush();
  expect(await page(at.repo, at.one)).toEqual({ Bread: "from the laptop", Butter: "saved beside it" });
  expect([...at.laptop.pieces.get(at.lock)!.keys()]).toEqual([...at.pieces.keys()]);
  expect(faults).toEqual([]);
});

test("a layer that holds nothing but pieces no key here opens answers as absent, never waits, and says nothing of them", async () => {
  const at = await planted("nothing beside"), settled = await Promise.race([at.repo.find<Page>(at.one.url).then(() => "opened", () => "absent"), new Promise((r) => setTimeout(() => { r("still waiting"); }, 3000))]);
  expect([settled, await at.home.backend.holds(at.one.at), faults]).toEqual(["absent", false, []]);
  // It begins the layer anew beside them, and saves.
  await begin(at.repo, at.one); await save(at.repo, at.one, "Bread", "begun after"); expect(await page(at.repo, at.one)).toEqual({ Bread: "begun after" });
});

test("the whole ceremony run twice from one card names two groups on one key log, and the two boards met hold one unforked inception", async () => {
  const founded = async (place: number) => {
    const card = await testFaceCard(CARD), repo = memoryRepo(), atomSeed = mintFaceAtomSeed(), nexusPubkey = String(place).repeat(64), stood = await withMemorySecretHome(await foundThePlace({ repo }), repo);
    const face = await foundTheFace({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), repo, daemonHandle: stood.daemonHandle, secretHandle: stood.secretHandle, placeVerifyingKey: nexusPubkey, vesselDisplayName: "place",
      binding: { signerSeed: card.root.seed, recoveryVerifyingKey: card.recovery.verifyingKey, circleSeed: card.circle.seed }, hearthTrueName: "", nexusPubkey, atomSeed });
    return { face, board: (await repo.find<LarDoc>(personaKelBoardDocUrl(nexusPubkey))).doc()! };
  };
  const mine = await founded(1), theirs = await founded(2), prefix = mine.face.personaKelPrefix;
  expect([theirs.face.personaKelPrefix, theirs.face.signerDid]).toEqual([prefix, mine.face.signerDid]);
  expect(theirs.face.personaGroupId).not.toBe(mine.face.personaGroupId);
  const met = { tiddlers: { ...mine.board.tiddlers, ...theirs.board.tiddlers } } as unknown as LarDoc, chain = personaKelChainForPrefix(met, prefix);
  expect(chain).toHaveLength(1);
  expect([chain, personaKelChainForPrefix(theirs.board, prefix)]).toEqual([personaKelChainForPrefix(mine.board, prefix), chain]);
  expect(await verifyPersonaKelFull(chain!)).toMatchObject({ ok: true });
});

/**
 * The laptop invites the browser that founded the face alone. The answer seats a new home there, under the laptop's circle; the home
 * it founded alone stands beside it, lit too. `lone` wrote "Soup" before the join. The laptop's "Bread" stands in its own circle.
 */
async function invited() {
  const one = await layer(), rests = { laptop: resting(LAPTOP), lone: resting(BROWSER) }, mine = await founds(rests.laptop), theirs = await founds(rests.lone);
  const desk = await stand(resting(0x30)), laptop = await desk.light("face", rests.laptop.lit(mine)), onLaptop = repoOver(desk);
  await desk.begins(one.docId, "face"); await begin(onLaptop, one); await save(onLaptop, one, "Bread", "from the laptop");
  const place = resting(0x31), before = await stand(place); await before.light("lone", rests.lone.lit(theirs)); await before.begins(one.docId, "lone");
  const early = repoOver(before); await begin(early, one); await save(early, one, "Soup", "from the browser");
  // The join, by its own acts: the request's card, the answer's seat, and the hive stood on the archive that waited.
  const minted = await mintJoiningHive(seedOf(JOINED)), joinedRest = resting(JOINED, base64ToBytes(minted.archive));
  const probe = await Hive.open({ seed: async () => seedOf(JOINED), rest: { read: async () => base64ToBytes(minted.archive), swap: async () => {} } }), deviceKey = probe.id.replace(/^0x/, ""); await probe.close();
  const events = (await seatJoiningHive(laptop.hive, { circle: mine, card: minted.card, deviceKey })).map(base64ToBytes);
  await laptop.backend.news();
  const lights = async (vessel: VesselHives): Promise<LitHome> => { const home = await vessel.light("joined", joinedRest.lit(mine)); await home.hive.hear(events); const link = await wire(home, laptop); await link.settle(); return home; };
  return { one, rests, place, desk, laptop, onLaptop, before, early, mine, theirs, lights };
}
/** The browser starts again after the join, and its homes get named in this order: the last one named leads. */
async function reopened(at: Awaited<ReturnType<typeof invited>>, order: readonly ("lone" | "joined")[]) {
  await shut(at.early); await rest(at.before);
  const vessel = await stand(at.place), lone = await vessel.light("lone", at.rests.lone.lit(at.theirs)), joined = await at.lights(vessel);
  await expect.poll(() => joined.backend.holds(at.one.at), { timeout: 5000 }).toBe(true);
  for (const key of order) await vessel.begins(at.one.docId, key);
  return { vessel, lone, joined, repo: repoOver(vessel) };
}

test("CONTROL: the join lands beside the face founded alone, and the new home reads the laptop's words; every word written alone still rests", async () => {
  const at = await invited(), { lone, joined } = await reopened(at, ["lone", "joined"]);
  expect(joined.hive.id).not.toBe(lone.hive.id);
  expect([await alone(joined, at.one), await alone(lone, at.one)]).toEqual([{ Bread: "from the laptop" }, { Soup: "from the browser" }]);
  expect(faults).toEqual([]);
});

/** The step every wiki takes to stand a face's layer (`layerOfFace`): it names that face's home for the layer, and the newest name leads. */
async function standsLayer(vessel: VesselHives, key: string, repo: Repo, one: Layer): Promise<void> {
  const secret = (await testFaceCard(CARD)).name.replace(/^0x/, "");
  const bindings = faceBindings({
    auth: { atom: { key }, faceAddressSecret: secret }, siblings: () => new Map(), onStop: () => {}, owns: () => {},
    hiveDoor: async (face: string) => ({ holds: (id: string) => vessel.face(face)!.backend.holds(addressOfDocument(id)), begins: (id: string) => vessel.begins(id, face) }) as unknown as HiveDoor,
  } as unknown as FaceBindingPorts);
  expect(await bindings.layerOfFace({ repo } as unknown as BindingContext, { key, secret, catalogUrl: null })("notes")).toMatchObject({ url: one.url, owner: null });
}

test("CONTROL: with the page open in the face founded alone while the joined face takes it over, its words go along and reach the laptop, also after a restart", async () => {
  const at = await invited(), { vessel, repo } = await reopened(at, []);
  await standsLayer(vessel, "lone", repo, at.one);
  const doc = await repo.find<Page>(at.one.url);
  expect({ ...doc.doc() }).toEqual({ Soup: "from the browser" });
  await standsLayer(vessel, "joined", repo, at.one);
  await expect.poll(async () => [{ ...doc.doc() }, await page(at.onLaptop, at.one)], { timeout: 5000 }).toEqual([BOTH, BOTH]);
});

test("one title written on both devices: once the words meet, both devices show the same one, and the document's history keeps the other", async () => {
  const at = await invited(); await save(at.onLaptop, at.one, "List", "eggs"); await save(at.early, at.one, "List", "milk");
  const { vessel, repo } = await reopened(at, []);
  await standsLayer(vessel, "lone", repo, at.one); const doc = await repo.find<Page>(at.one.url);
  await standsLayer(vessel, "joined", repo, at.one);
  await expect.poll(async () => (await page(at.onLaptop, at.one))["Soup"], { timeout: 5000 }).toBe("from the browser");
  await expect.poll(() => doc.doc()?.["Bread"], { timeout: 5000 }).toBe("from the laptop");
  expect(doc.doc()!["List"]).toBe((await page(at.onLaptop, at.one))["List"]);
  expect(Object.values(getConflicts(doc.doc()!, "List") ?? {}).sort()).toEqual(["eggs", "milk"]);
});

/** One circle seats a device of the other: the two meet, the seat lands, and the seated one hears it. */
const seats = async (by: LitHome, circle: string, who: LitHome): Promise<void> => { await acquaint(by, who); await by.hive.seat(circle, who.hive.id, "edit"); await who.hive.hear(await by.hive.eventsFor(who.hive.id)); };

/** The card's cold key ends the laptop's seat in the joined circle, as a lost device's ending does, and the browser's homes hear it. */
async function laptopSentAway(at: Awaited<ReturnType<typeof invited>>, stays: readonly LitHome[]): Promise<void> {
  const card = await testFaceCard(CARD), cold = await Hive.open({ seed: async () => card.circle.seed.slice(), rest: { read: async () => null, swap: async () => {} } });
  for (const { hive } of [...stays, at.laptop]) { await cold.meet(await hive.card()); await cold.hear(await hive.eventsFor(cold.id)); }
  await cold.unseat(at.mine, at.laptop.hive.id, stays.map(({ hive }) => hive.id));
  for (const { hive } of stays) await hive.hear(await cold.eventsFor(hive.id));
  await cold.close();
}
/** What the laptop may do under each lock of the page, as the joined home reads it. */
const laptopMay = async (at: Awaited<ReturnType<typeof invited>>, joined: LitHome): Promise<readonly (string | null)[]> => Promise.all([...await joined.backend.locks(at.one.at)].map((lock) => joined.hive.power(lock, at.laptop.hive.id)));

/**
 * A word opens where its reader sits in the writer's circle, and counts where its writer sits in the reader's. So two circles that seat
 * each other's devices read as one, AND A DEVICE SENT AWAY FROM ONE KEEPS ITS SEAT IN THE OTHER: new words may go under either lock. A
 * join therefore never seats another device in the circle founded alone.
 */
test("RED ROAD: two circles that seat each other share every word, and a laptop sent away from the joined one still opens the other's lock", async () => {
  const at = await invited(), { lone, joined, repo } = await reopened(at, ["lone", "joined"]);
  await seats(lone, at.theirs, joined); await seats(lone, at.theirs, at.laptop); await seats(at.laptop, at.mine, lone); await joined.hive.hear(await at.laptop.hive.eventsFor(joined.hive.id));
  await expect.poll(async () => { for (const home of [lone, joined, at.laptop]) await home.backend.news(); return [await page(repo, at.one), await page(at.onLaptop, at.one)]; }, { timeout: 5000 }).toEqual([BOTH, BOTH]);
  await laptopSentAway(at, [joined, lone]);
  expect((await laptopMay(at, joined)).filter((may) => may !== null)).toEqual(["edit"]);
});

test("the joined home takes the page over: its words reach the laptop with no seat in the older circle, and a laptop sent away opens nothing more", async () => {
  const at = await invited(), { vessel, joined, repo } = await reopened(at, []);
  await standsLayer(vessel, "lone", repo, at.one);
  await repo.find<Page>(at.one.url);
  await standsLayer(vessel, "joined", repo, at.one);
  await expect.poll(async () => [await page(repo, at.one), await page(at.onLaptop, at.one)], { timeout: 5000 }).toEqual([BOTH, BOTH]);
  await laptopSentAway(at, [joined]);
  expect((await laptopMay(at, joined)).every((may) => may === null)).toBe(true);
  await save(repo, at.one, "Secret", "after the laptop left"); await joined.backend.news();
  expect(await page(at.onLaptop, at.one)).toEqual(BOTH);
});

const piecesOf = (at: Rest): number => [...at.pieces.values()].reduce((sum, each) => sum + each.size, 0);

test("the older home hands over every page it made, pages nobody opened too; the laptop reads them, and a second run writes nothing", async () => {
  const at = await invited(), shelf = await layer("shelf");
  await at.before.begins(shelf.docId, "lone"); await begin(at.early, shelf); await save(at.early, shelf, "Atlas", "only here");
  await shut(at.early); await rest(at.before);
  const vessel = await stand(resting(0x31)), lone = await vessel.light("lone", at.rests.lone.lit(at.theirs)), joined = await at.lights(vessel);
  expect(await lone.backend.documents()).toEqual({ own: [at.one.at, shelf.at].sort(), lent: [], guests: [] });
  const ran = await handPages(lone.backend, joined.backend);
  expect({ ...ran, handed: [...ran.handed].sort() }).toEqual({ handed: [at.one.at, shelf.at].sort(), stuck: [], lent: [], guests: [] });
  await joined.backend.news(); await at.laptop.backend.news();
  await expect.poll(() => page(at.onLaptop, at.one), { timeout: 5000 }).toEqual(BOTH);
  await expect.poll(() => at.laptop.backend.holds(shelf.at), { timeout: 5000 }).toBe(true);
  expect(await page(at.onLaptop, shelf)).toEqual({ Atlas: "only here" });
  expect((await laptopMay(at, joined)).every((may) => may === "edit")).toBe(true);
  const held = (await joined.backend.trade.names((await joined.backend.trusts(shelf.at))[0]!)).size;
  expect(await handPages(lone.backend, joined.backend)).toEqual(ran);
  expect((await joined.backend.trade.names((await joined.backend.trusts(shelf.at))[0]!)).size).toBe(held);
  await laptopSentAway(at, [joined]);
  expect((await laptopMay(at, joined)).every((may) => may === null)).toBe(true);
  expect(piecesOf(at.rests.lone)).toBeGreaterThan(0);
  expect(faults).toEqual([]);
});

test("a page that will not land gets named with its reason, the others cross, and the next run carries it", async () => {
  const at = await invited(), shelf = await layer("shelf");
  await at.before.begins(shelf.docId, "lone"); await begin(at.early, shelf); await save(at.early, shelf, "Atlas", "only here"); await shut(at.early); await rest(at.before);
  const vessel = await stand(resting(0x31)), lone = await vessel.light("lone", at.rests.lone.lit(at.theirs)), joined = await at.lights(vessel);
  const full = { store: (id: never, batch: never) => (id === shelf.at ? Promise.reject(new Error("the disk is full")) : joined.backend.store(id, batch)), flush: (ids?: never) => joined.backend.flush(ids) };
  expect(await handPages(lone.backend, full)).toMatchObject({ handed: [at.one.at], stuck: [{ document: shelf.at, why: "the disk is full" }] });
  expect(await joined.backend.holds(shelf.at)).toBe(false);
  expect(await handPages(lone.backend, joined.backend)).toMatchObject({ stuck: [] });
  expect(await joined.backend.holds(shelf.at)).toBe(true);
});

test("a page a friend lent the older home stays there and gets named; a page the older home lent a friend crosses and gets named", async () => {
  const at = await invited(), lentPage = await layer("a-friends-page");
  const friendRest = resting(0x44), friendsCircle = await founds(friendRest), friendPlace = await stand(resting(0x45)), friend = await friendPlace.light("face", friendRest.lit(friendsCircle)), onFriend = repoOver(friendPlace);
  await friendPlace.begins(lentPage.docId, "face"); await begin(onFriend, lentPage); await save(onFriend, lentPage, "Pie", "a friend's");
  await shut(at.early); await rest(at.before);
  const vessel = await stand(resting(0x31)), lone = await vessel.light("lone", at.rests.lone.lit(at.theirs)), joined = await at.lights(vessel);
  await acquaint(lone, friend); await lone.hive.seat((await lone.backend.trusts(at.one.at))[0]!, friend.hive.id, "read");
  await friend.hive.hear(await lone.hive.eventsFor(friend.hive.id));
  const [lock] = await friend.backend.trusts(lentPage.at);
  await friend.hive.seat(lock!, lone.hive.id, "edit"); await lone.hive.hear(await friend.hive.eventsFor(lone.hive.id));
  await lone.backend.handed(lentPage.at, [lock!]);
  const ran = await handPages(lone.backend, joined.backend);
  expect(ran).toEqual({ handed: [at.one.at], stuck: [], lent: [lentPage.at], guests: [at.one.at] });
  expect(await joined.backend.holds(lentPage.at)).toBe(false);
});

test("a page that stays open reads on in the joined home: words typed after the handover reach the laptop, the older home goes dark, and a restart without it keeps all", async () => {
  const at = await invited(); await shut(at.early); await rest(at.before);
  const vessel = await stand(at.place), lone = await vessel.light("lone", at.rests.lone.lit(at.theirs)); await vessel.begins(at.one.docId, "lone");
  const repo = repoOver(vessel), open = await repo.find<Page>(at.one.url);
  const joined = await at.lights(vessel);
  await expect(vessel.handOver("lone", "nobody")).rejects.toThrow("hive-dark: the newer home");
  const handing = vessel.handOver("lone", "joined");
  await save(repo, at.one, "Typed", "while it crossed");
  expect(await handing).toMatchObject({ stuck: [], lent: [], handed: [at.one.at] });
  await save(repo, at.one, "Mint", "after it crossed");
  const ALL: Page = { ...BOTH, Typed: "while it crossed", Mint: "after it crossed" };
  await expect.poll(() => page(at.onLaptop, at.one), { timeout: 5000 }).toEqual(ALL);
  await vessel.darken("lone");
  await save(repo, at.one, "Sage", "the older home dark");
  expect({ ...open.doc() }).toEqual({ ...ALL, Sage: "the older home dark" });
  await expect.poll(() => page(at.onLaptop, at.one), { timeout: 5000 }).toEqual({ ...ALL, Sage: "the older home dark" });
  expect(await alone(joined, at.one)).toEqual({ ...ALL, Sage: "the older home dark" });
  expect(faults).toEqual([]);
});
