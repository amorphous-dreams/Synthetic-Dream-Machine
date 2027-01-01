/**
 * Kai opens a face in a browser and holds no node. Mara keeps a Nexus on one. Kai accepts her invitation, reads the book she shares,
 * asks for its pen, and both of them write in it. Kai's vessel stands again and still reads it. Her gate and a second person's gate
 * then hold no value in common, and neither meets a key Kai's face or browser wears elsewhere.
 */
import * as A from "@automerge/automerge";
import * as ed from "@noble/ed25519";
import { afterEach, expect, test } from "vitest";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { addressOfDocument, parseAutomergeUrl, repoAt, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import type { Fold } from "@lararium/keyhive/hive-backend";
import { emptyLarDoc, mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { admitCarriageCommit, type AdmitOpening } from "@lararium/mesh/carriage-registry";
import { hex } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, realmAnnounceDocUrl } from "@lararium/mesh/deterministic-doc";
import { DeterministicFederationGate } from "@lararium/mesh/federation-gate";
import type { FaceScope } from "@lararium/mesh/face-proof-subjects";
import { grantFaceKey, issueOwnCertificate } from "@lararium/mesh/founder-certificate";
import { heldNexusRoot } from "@lararium/mesh/held-nexus-root";
import { presentJoinedFace } from "@lararium/mesh/joined-face-presentation";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { nexusAidOfPin } from "@lararium/mesh/gate-bundle-door";
import { parseNexusDoc } from "@lararium/mesh/nexus-doc-text";
import { realmDocUrl, realmStandingDocUrl } from "@lararium/mesh/realm-bag";
import { landRealmMember } from "@lararium/mesh/realm-members";
import { makeRealmPlane } from "@lararium/mesh/realm-plane";
import { sayWayAbroad } from "@lararium/mesh/face-abroad";
import { faceWays, heardAbroad, trueHomesAbroad, trueMemberSeats, waysSaid } from "@lararium/keyhive/face-ways";
import { faceKeeping } from "@lararium/keyhive/face-keeping";
import { Hive } from "@lararium/keyhive/hive";
import { admitGuest, foundNexusCircle, nexusAdmissionText, readNexusAdmission, readNexusCard, type KeeperHome } from "@lararium/keyhive/nexus-home";
import { standNexusGuest, type GuestCustody } from "@lararium/keyhive/nexus-guest";
import { cardOfKey, readAdmitBundleText, readContractIn } from "@lararium/keyhive/nexus-papers";
import { runRealmBag } from "@lararium/keyhive/realm-steward";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import type { HiveRests } from "@lararium/keyhive/vessel-hives";
import { gateSessionRegistry } from "../../lararium-node/src/face-gate-server.js";
import { gateSyncServer } from "../../lararium-node/src/gate-sync-server.js";
import { invitationOf, oneSeatCharter } from "./browser-charter.js";
import { AUDIENCE, wire, world } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { pubOf, signerOf } from "../../lararium-mesh/tests/fixtures/carriage.js";
import { signCarriageQuorum } from "@lararium/mesh/carriage-registry";

/** This house met none of the people who seal here. */
const MET_NOBODY = { heldChain: () => null };

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });
const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte), idOf = (url: string): string => parseAutomergeUrl(url as AutomergeUrl).documentId;
const BAG = "lar:///ha.ka.ba/bags/ford";

type Doc = { readonly tiddlers?: object };
const say = async (repo: Repo, url: string, word: string): Promise<void> => { await (await repoAt(repo, url).find<LarDoc>(url as AutomergeUrl)).change((d) => { d.tiddlers[word] = { title: word } as never; }); await repoAt(repo, url).flush(); };
const words = async (repo: Repo, url: string): Promise<string[]> => Object.keys((await repoAt(repo, url).find<Doc>(url as AutomergeUrl)).doc()?.tiddlers ?? {}).sort();

/** Rests that outlive a vessel, as this browser's own store does. */
function shelf(): (key: string) => Promise<HiveRests> {
  const homes = new Map<string, HiveRests>();
  return async (key) => {
    const standing = homes.get(key);
    if (standing) return standing;
    let archive: Uint8Array | null = null;
    const pieces = new Map<string, Map<string, Uint8Array>>(), folds = new Map<string, Fold[]>(), locks: (readonly [string, string])[] = [];
    const made: HiveRests = {
      archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
      pieces: {
        names: async (store) => [...pieces.get(store)?.keys() ?? []], read: async (store, name) => pieces.get(store)?.get(name) ?? null,
        write: async (store, name, piece) => { if (!pieces.has(store)) pieces.set(store, new Map()); pieces.get(store)!.set(name, piece.slice()); }, drop: async (store) => { pieces.delete(store); },
      },
      folds: { read: async (store) => folds.get(store) ?? [], write: async (store, fold) => { folds.set(store, [...folds.get(store) ?? [], fold]); }, drop: async (store) => { folds.delete(store); } },
      locks: { all: async () => locks, add: async (store, lock) => { if (!locks.some(([s, l]) => s === store && l === lock)) locks.push([store, lock]); } },
      close: () => {},
    };
    homes.set(key, made);
    return made;
  };
}

/** One vessel with a face lit, over rests that outlive it. */
async function vessel(byte: number, rests = shelf(), circle?: string) {
  const seed = seedOf(byte + 1), key = await pubOf(seed);
  if (circle === undefined) {
    const hive = await Hive.open({ seed: async () => seed.slice(), rest: (await rests(key)).archive });
    try { ({ circle } = await foundNexusCircle(hive)); } finally { await hive.close(); }
  }
  const faces = new Map([[circle, { seed, key }]]);
  let worn = key;
  const acts = (group: string) => ({ enacts: async () => ({ key: faces.get(group)!.key }) as never });
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(byte) }, rests, acts, worn: () => worn, fault: (where, error) => { throw new Error(where, { cause: error }); } });
  let closed: Promise<void> | null = null;
  const close = (): Promise<void> => closed ??= homes.repo.shutdown().then(() => homes.hives.close());
  downs.push(close);
  const home = await homes.light(key, seed, circle);
  const keeping = faceKeeping({ keeper: () => null, seed: async (group) => faces.get(group)!.seed.slice() });
  const vesselKey = await pubOf(seedOf(byte));
  const face = { ...homes, rests, seed, key, home, circle, close, keeping, vesselKey };
  /** The person turns to another face of theirs in this same vessel, whose Repo stands on. */
  const turns = async (to: number): Promise<typeof face> => {
    const seed = seedOf(to), key = await pubOf(seed), hive = await Hive.open({ seed: async () => seed.slice(), rest: (await rests(key)).archive });
    let circle: string;
    try { ({ circle } = await foundNexusCircle(hive)); } finally { await hive.close(); }
    faces.set(circle, { seed, key });
    const home = await homes.light(key, seed, circle);
    worn = key;
    return { ...face, seed, key, home, circle };
  };
  return { ...face, turns };
}
type Vessel = Omit<Awaited<ReturnType<typeof vessel>>, "turns">;

/** Mara: a node with a Nexus of her own, her gate, and one shared book. Her gate keeps each message it hears. */
async function hearth(byte: number) {
  const mara = await vessel(byte), seat = await oneSeatCharter(byte, 0), hand = await seat.handOf(0), leaf = seedOf(byte + 5), nym = await pubOf(leaf), members: string[] = [];
  const invitation = await invitationOf(seat, "Mara");
  const charter = parseNexusDoc(invitation)!, nexus = seat.aid, register = realmDocUrl(nexus), book = privateDocUrl(`ford ledger ${byte}`);
  const heard: Uint8Array[] = [], said: Uint8Array[] = [];
  const homes = () => mara.links().map((one) => ({ ...one, backend: { ...one.backend, link: (made: { send(message: Uint8Array): void }) => { const send = made.send.bind(made); made.send = (message) => { said.push(message.slice()); send(message); }; return one.backend.link(made as never); }, unlink: one.backend.unlink.bind(one.backend), trade: { hear: (link: never, message: Uint8Array) => { heard.push(message.slice()); return one.backend.trade.hear(link, message); } } } }));
  const sync = gateSyncServer({ homes: homes as never, fault: (where, error) => { throw new Error(where, { cause: error }); } });
  const sessions = gateSessionRegistry((channel, session) => sync.onOpen(channel, session)), w = await world({ nexus, sessions: sessions.table, audience: AUDIENCE });
  const root = heldNexusRoot({ nexus, charter, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) throw new Error(root.absent);
  w.held = root;
  downs.push(() => { sync.close(); sessions.close(); });
  const flights: Uint8Array[] = [];
  const dialSocket = () => { const { dial, accepted } = wire(); void accepted.then((socket) => { flights.push(socket.flight.message1); return w.gate.accept(socket); }); return dial; };

  const catalog = await mara.repo.create<LarDoc>(emptyLarDoc());
  const keeper: KeeperHome = { hive: mara.home.hive, backend: mara.home.backend, circle: mara.circle, begins: (id) => mara.hives.begins(id, mara.key) };
  const vault = { faceLeaf: async () => ({ verifyingKey: nym, seed: leaf }), heldKeys: async () => ({ personaGroupRoots: [], vesselKeys: [], veiledHandles: [], nexusScopedKeys: [nym] }) };
  await keeper.begins(idOf(register)); await keeper.begins(idOf(book));
  await materializeSharedLarDoc(mara.repo, register, "realm");
  await materializeSharedLarDoc(mara.repo, book, "book"); await say(mara.repo, book, "Salt");
  await catalog.change((d) => { d.tiddlers[BAG] = mutableLarRecord(BAG, { text: book }, "registry"); });
  const plane = makeRealmPlane({ sealReading: MET_NOBODY, repo: mara.repo, registry: catalog, membership: { holdsCarriagePeer: () => false }, base: new DeterministicFederationGate(mara.vesselKey) });
  downs.push(() => { plane.dispose(); });
  await plane.refresh(charter);
  const bag = (args: Record<string, unknown>) => runRealmBag({ plane, args: { bag: BAG, ...args }, vault, registryDocs: () => [catalog.doc()] });
  await bag({});
  const seats = async (): Promise<unknown> => trueMemberSeats(mara.repo, async () => keeper, nexus, (await plane.standing()).values(), async () => [nym, ...members], async () => [nym]);
  /** Mara reads what a guest handed her, and answers with the admit. */
  const admits = async (guest: string, contract: string): Promise<string> => {
    const { sig, card } = readContractIn(contract), opening: AdmitOpening = { carriage: { gatePin: w.pin, canon: {} }, salt: "5a".repeat(32) };
    const admit = await signCarriageQuorum({ nym: guest, action: "admit", parents: [], sealEpochCid: charter.sealEpochCid!, carriageCommit: admitCarriageCommit(opening) }, [hand], { signer: guest, sig });
    const signed = cardOfKey(card!, nexus, guest)!, answer = nexusAdmissionText(await admitGuest(keeper, register, signed));
    await landRealmMember(await mara.repo.find<LarDoc>(register), { nexus, nym: guest, circle: signed.circle }, signed.sig);
    members.push(guest); await seats();
    return JSON.stringify({ aid: nexus, gatePubKey: w.pin.signingKey, admit, lineage: [], opening, syncUrl: "wss://mara.test/ws", seat: answer });
  };
  return { ...mara, nexus, book, nym, register, invitation, heard, said, flights, sorted: w.sorted, dialSocket, bag, seats, admits, plane };
}

/** Kai: a browser's custody, held in memory here as `browser-nexus-custody` holds it in the page's own store. */
function custodyOf(kai: Vessel, root: Uint8Array): GuestCustody & { asked: number; readonly leaves: Map<string, Uint8Array> } {
  const leaves = new Map<string, Uint8Array>(), mine = new Map<string, Uint8Array>(), certificates: unknown[] = [], grants: unknown[] = [];
  const vesselCustody = { signAsVesselFace: async (scope: FaceScope, _key: unknown, image: Uint8Array) => ed.signAsync(image, mine.get(scope.nexus)!) };
  const self = {
    asked: 0, leaves,
    leaf: async (nexus: string) => { if (!leaves.has(nexus)) leaves.set(nexus, crypto.getRandomValues(new Uint8Array(32))); const seed = leaves.get(nexus)!.slice(); return { verifyingKey: await pubOf(seed), seed }; },
    certify: async (nexus: string, leaf: { verifyingKey: string; seed: Uint8Array }) => {
      if (mine.has(nexus)) return;
      self.asked += 1;
      mine.set(nexus, crypto.getRandomValues(new Uint8Array(32)));
      const scope = { faceKey: leaf.verifyingKey, nexus } as FaceScope, rootKey = await pubOf(root);
      const issued = await issueOwnCertificate({ scope, vesselFaceKey: await pubOf(mine.get(nexus)!), apart: [rootKey, kai.vesselKey], vessel: vesselCustody as never, face: { signAsFace: async (_scope, image) => ed.signAsync(image, leaf.seed.slice()) } });
      if ("refusal" in issued) throw new Error(issued.detail);
      certificates.push(issued.certificate); grants.push(await grantFaceKey({ personaGroup: kai.circle, scope, rootKey, sign: signerOf(root) }));
    },
    present: async (pin: Parameters<GuestCustody["present"]>[0], way: Parameters<GuestCustody["present"]>[1]) => {
      const nexus = nexusAidOfPin(pin)!;
      return presentJoinedFace({ nexus, papers: { rootKey: await pubOf(root), certificates, grants }, way, keyAt: async () => pubOf(mine.get(nexus)!), custody: vesselCustody as never });
    },
    heldKeys: async (nexus: string) => ({ personaGroupRoots: [await pubOf(root)], veiledHandles: [], vesselKeys: [kai.vesselKey], nexusScopedKeys: [await pubOf(leaves.get(nexus)!)] }),
  };
  return self;
}
async function guestOf(kai: Vessel, custody: GuestCustody, far: () => ReturnType<Awaited<ReturnType<typeof hearth>>["dialSocket"]>, catalog: string | null = null) {
  const handle = catalog === null ? await kai.repo.create<LarDoc>(emptyLarDoc()) : await kai.repo.find<LarDoc>(catalog as AutomergeUrl);
  const guest = await standNexusGuest({ repo: kai.repo, hives: kai.hives, keeping: kai.keeping, group: kai.circle, device: kai.key, custody, faces: async () => [], catalog: handle, vesselKey: kai.vesselKey, pins: hearthPinIndex(), audience: AUDIENCE, dialSocket: far });
  downs.push(() => guest.stop());
  await guest.refresh();
  return { guest, catalog: handle };
}
const within = { timeout: 20_000 };

/** Every value that could name a key, a circle, a lock, an address or a piece: 32 mixed bytes in a run, raw or in hex. */
function names(messages: readonly Uint8Array[]): Set<string> {
  const out = new Set<string>();
  for (const message of messages) {
    for (const [found] of new TextDecoder("latin1").decode(message).matchAll(/[0-9a-f]{64}/g)) if (new Set(found).size > 6) out.add(found);
    for (let at = 0; at + 32 <= message.length; at++) { const run = message.subarray(at, at + 32); if (new Set(run).size >= 25) out.add(hex(run)); }
  }
  return out;
}

test("Kai joins from a browser: the invitation, the seat, the book, the pen, both people's words, and all of it again after a reload", async () => {
  const mara = await hearth(0x11), kai = await vessel(0x41), custody = custodyOf(kai, seedOf(0x4f)), { guest, catalog } = await guestOf(kai, custody, mara.dialSocket);
  const asked = await guest.accept(mara.invitation);
  expect([asked.nexus, custody.asked, (await guest.ways()).map(({ stands }) => stands)]).toEqual([mara.nexus, 1, ["asked"]]);
  expect(readContractIn((await guest.ways())[0]!.answer!), "the page shows again what Kai hands Mara").toMatchObject({ sig: readContractIn(asked.contract).sig, card: expect.any(String) });
  expect(cardOfKey(readContractIn((await guest.ways())[0]!.answer!).card!, mara.nexus, asked.nym), "signed by Kai's key there").not.toBeNull();
  await guest.take(await mara.admits(asked.nym, asked.contract));
  await expect.poll(async () => (await guest.ways())[0], within).toMatchObject({ stands: "open", link: "connected", books: [{ bag: BAG, doc: mara.book, keptBy: [mara.nym], pen: "no" }] });
  expect(custody.asked, "one ask of the person covers the whole road").toBe(1);
  await expect.poll(() => words(kai.repo, mara.book).catch(() => []), within).toEqual(["Salt"]);
  expect(realmStandingDocUrl(catalog.doc(), BAG), "a wiki in this vessel finds the book by its bag").toBe(mara.book);

  // The pen: Kai asks, Mara agrees, and both write.
  expect(await guest.book({ bag: BAG, join: true })).toMatchObject({ counts: false, awaiting: [mara.nym], signedBy: [asked.nym] });
  await expect.poll(async () => (await guest.ways())[0]!.books[0]!.pen, within).toBe("asked");
  await expect.poll(() => mara.bag({ cosign: true }).then(({ counts }) => counts, () => false), within).toBe(true);
  await mara.seats();
  await expect.poll(async () => (await guest.ways())[0]!.books[0]!.pen, within).toBe("yes");
  await expect.poll(async () => { await say(kai.repo, mara.book, "Barley"); return words(mara.repo, mara.book); }, within).toEqual(["Barley", "Salt"]);
  await say(mara.repo, mara.book, "Rope");
  await expect.poll(() => words(kai.repo, mara.book), within).toEqual(["Barley", "Rope", "Salt"]);

  // The reload: the same rests, no peer near, and nobody asked again.
  await guest.stop(); await kai.close();
  const again = await vessel(0x41, kai.rests, kai.circle), dark = await guestOf(again, custody, () => wire().dial, catalog.url);
  await expect.poll(async () => (await dark.guest.ways())[0], within).toMatchObject({ nexus: mara.nexus, stands: "open", books: [{ bag: BAG, pen: "yes" }] });
  expect(await words(again.repo, mara.book)).toEqual(["Barley", "Rope", "Salt"]);
  expect(custody.asked).toBe(1);
});

test("Kai joins two people's Nexuses: neither gate holds a value the other one meets, nor a key Kai wears at home", async () => {
  const one = await hearth(0x51), two = await hearth(0x71), kai = await vessel(0x91), root = seedOf(0x9f), custody = custodyOf(kai, root);
  let calling = one;
  const { guest } = await guestOf(kai, custody, () => calling.dialSocket());
  const holds: Set<string>[] = [];
  for (const mara of [one, two]) {
    calling = mara;
    const asked = await guest.accept(mara.invitation), handed = new TextEncoder().encode(JSON.stringify(asked));
    await guest.take(await mara.admits(asked.nym, asked.contract));
    await expect.poll(async () => (await guest.ways()).find(({ nexus }) => nexus === mara.nexus), within).toMatchObject({ stands: "open", link: "connected" });
    const card = readNexusCard(readContractIn(asked.contract).card!)!;
    const shown = mara.sorted.map((input) => new TextEncoder().encode(JSON.stringify(input, (_key, value: unknown) => value instanceof Uint8Array ? hex(value) : value)));
    holds.push(names([...mara.heard, ...shown, handed, card.card, ...card.records]));
  }
  const [first, second] = holds as [Set<string>, Set<string>];
  expect(first.size).toBeGreaterThan(20); expect(second.size).toBeGreaterThan(20);
  // keyhive writes a digest of the words it follows into each sealed word (`Hive.seal`). A word that follows none carries one constant
  // in every hive anywhere, so a stranger's own first word names it. An open board nobody wrote on yet begins with one first change
  // everywhere, so a stranger's own empty board, for a Nexus neither of them knows, names the other value both gates may hold.
  let kept: Uint8Array | null = null;
  const stranger = await Hive.open({ seed: async () => seedOf(0xee), rest: { read: async () => kept, swap: async (next) => { kept = next; } } });
  downs.push(() => stranger.close());
  const anyones = names([(await stranger.seal(await stranger.storeBorn(), new Uint8Array([1]))).bytes]);
  const apart = await vessel(0xb1), blank = realmAnnounceDocUrl("nexus-of-nobody-here");
  await materializeSharedLarDoc(apart.repo, blank, "board:realm-announce"); await apart.repo.flush();
  const blanks = await (await apart.rests("place")).pieces.names(addressOfDocument(parseAutomergeUrl(blank).documentId));
  expect(blanks, "one first change, so its name reads as the board's whole sum").toHaveLength(1); anyones.add(blanks[0]!);
  expect([...first].filter((name) => second.has(name) && !anyones.has(name))).toEqual([]);
  for (const secret of [kai.key, kai.vesselKey, kai.circle, kai.home.hive.id, kai.hives.place.hive.id, await pubOf(root)]) for (const held of holds) expect(held.has(secret)).toBe(false);
});

/** Each key event of a news message on its own, and every other message whole: a run of bytes across two events names nothing. */
function apiece(messages: readonly Uint8Array[]): Uint8Array[] {
  return messages.flatMap((message) => {
    const view = new DataView(message.buffer, message.byteOffset, message.byteLength), out: Uint8Array[] = [];
    let at = 5 + view.getUint32(1);
    if ((JSON.parse(new TextDecoder().decode(message.subarray(5, at))) as { t: string }).t !== "news") return [message];
    while (at < message.length) { const end = at + 4 + view.getUint32(at); out.push(message.subarray(at + 4, end)); at = end; }
    return out;
  });
}
/** The first count each store's sum carried, sorted: what a caller says it holds as it arrives. */
function arrives(messages: readonly Uint8Array[]): number[] {
  const first = new Map<string, number>();
  for (const message of messages) for (const [text] of new TextDecoder("latin1").decode(message).matchAll(/\{"t":"sum"[^}]*\}/g)) { const { store, count } = JSON.parse(text) as { store: string; count: number }; if (!first.has(store)) first.set(store, count); }
  return [...first.values()].sort();
}

test("two faces of one person call at Mara's gate from one browser: the second arrives as a stranger does, and no word or writer joins it to the first", async () => {
  const mara = await hearth(0x15), kai = await vessel(0x45), nia = await vessel(0x65);
  /** One caller goes the whole road, writes a word in the book, and leaves. Answers what the gate heard of it. */
  const visits = async (who: Vessel, root: number, word: string, pen = false): Promise<{ heard: Uint8Array[]; told: Uint8Array[]; handed: Uint8Array[]; writer: string; home: string }> => {
    const from = mara.heard.length, since = mara.said.length, { guest } = await guestOf(who, custodyOf(who, seedOf(root)), mara.dialSocket);
    const asked = await guest.accept(mara.invitation);
    const admitted = await mara.admits(asked.nym, asked.contract), handed = readNexusAdmission((JSON.parse(admitted) as { seat: string }).seat)!;
    await guest.take(admitted);
    await expect.poll(async () => (await guest.ways())[0], within).toMatchObject({ stands: "open", link: "connected" });
    await expect.poll(() => words(who.repo, mara.book).catch(() => []), within).toContain("Salt");
    // The first gains the pen, so Mara reads that word; the pens after it would each wait on every hand before, and a writer shows in its own copy too.
    if (pen) {
      await guest.book({ bag: BAG, join: true });
      await expect.poll(() => mara.bag({ cosign: true }).then(({ counts }) => counts, () => false), within).toBe(true);
      await mara.seats();
      await expect.poll(async () => { await say(who.repo, mara.book, word); return words(mara.repo, mara.book); }, within).toContain(word);
    } else await say(who.repo, mara.book, word).catch(() => {});
    const held = (await repoAt(who.repo, mara.book).find<LarDoc>(mara.book)).doc() as never;
    const change = A.getAllChanges(held).map((one) => A.decodeChange(one)).filter(({ ops }) => JSON.stringify(ops).includes(word)).at(-1)!;
    await guest.stop();
    return { heard: mara.heard.slice(from), told: mara.said.slice(since), handed: [...handed.records], writer: change.actor, home: [...who.keys(who.circle)].find((key) => key !== who.key)! };
  };
  const first = await visits(kai, 0x4f, "Barley", true);
  const other = await kai.turns(0x4a), second = await visits(other, 0x4e, "Rope");
  const newcomer = await visits(nia, 0x6f, "Heather");
  expect(arrives(second.heard), "the second face says it holds what a newcomer holds").toEqual(arrives(newcomer.heard));
  expect(new Set([first.writer, second.writer, newcomer.writer]).size, "each face writes as its own writer").toBe(3);
  // What both faces said, Mara told the second first, by her answer or at her gate, or a stranger says too.
  const a = names(apiece(first.heard)), b = names(apiece(second.heard)), anyones = new Set([...names(apiece(second.told)), ...names(second.handed), ...names(apiece(newcomer.heard))]);
  expect(a.size).toBeGreaterThan(20);
  expect([...a].filter((name) => b.has(name) && !anyones.has(name)), "a value that joins one person's faces").toEqual([]);
  expect([first.home, second.home].every(Boolean) && first.home !== second.home).toBe(true);
});

test("a home a keeper seated opens the register before anybody can call from it, and a call waits for the home to hear its admit", async () => {
  const mara = await hearth(0x15), kai = await vessel(0x45), custody = custodyOf(kai, seedOf(0x4d)), { guest } = await guestOf(kai, custody, () => wire().dial);
  const asked = await guest.accept(mara.invitation), admit = await mara.admits(asked.nym, asked.contract);
  await guest.stop();
  const ways = await faceWays(kai.repo, kai.keeping, kai.circle, kai.key), stands = () => trueHomesAbroad({ ways, own: null, fault: (_nexus, error) => { throw error; }, opened: () => {} });
  const before = (await stands()).get(mara.nexus)!, bundle = readAdmitBundleText(admit)!;
  expect(heardAbroad(before, bundle), "the seat rests nowhere yet").toBe(false);
  // Another face of this house already reads that realm, so its book stands known while this home still waits for its seat.
  await waysSaid(kai.repo, ways.all(), { home: () => before, standing: () => mara.plane.standing(), link: () => null });
  expect(Object.keys(before.repo.handles), "no reader opens a register here ahead of the seat, under a lock no keeper reads").not.toContain(idOf(mara.register));
  await ways.at(mara.nexus).record.say((draft) => { sayWayAbroad(draft, mara.nexus, { admit }); });
  expect(heardAbroad(before, bundle), "the admit rests in the record, and the home has yet to hear it").toBe(false);
  const home = (await stands()).get(mara.nexus)!;
  expect(heardAbroad(home, bundle)).toBe(true);
  expect(Object.keys(home.repo.handles), "nobody called, and the register stands open").toContain(idOf(mara.register));
});

test("the guest stops while a far gate stays silent: a lock never waits on another person's house", async () => {
  const mara = await hearth(0xa1), kai = await vessel(0xb1), custody = custodyOf(kai, seedOf(0xbf));
  let called = 0;
  const { guest } = await guestOf(kai, custody, () => { called += 1; return wire().dial; });   // the line opens, and nobody speaks on it
  const asked = await guest.accept(mara.invitation), taken = guest.take(await mara.admits(asked.nym, asked.contract));
  await expect.poll(() => called, within).toBeGreaterThan(0);
  await guest.stop(); await taken; await guest.stop();
  const before = called;
  guest.wake({ relink: true });
  expect(called, "a stopped guest calls nobody").toBe(before);
});
