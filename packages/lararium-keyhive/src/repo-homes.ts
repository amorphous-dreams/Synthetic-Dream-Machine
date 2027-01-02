/**
 * repo-homes: one Repo over every home a vessel keeps, and the one road a face's home lights by.
 *
 * A standing node, a node's offline act and a browser's vessel worker all stand this module. Each hands in where a hive rests
 * (`rests`: files, or IndexedDB) and what its boot record names (`planes`). The order lives here alone: the rests open, a ceremony's
 * archive seats first, the hive lights, then every document of the face's planes gets named to it.
 *
 * WHAT A FACE KEEPS AT ANOTHER PERSON'S NEXUS RESTS WITH THAT FACE ALONE. Its home there holds that Nexus's boards, the register and
 * the books in its own store, and opens them in a Repo of its own, which ends with the home. The vessel's Repo opens none of them. So
 * two faces of one person hold two copies of one document, each from what that face took in at the gate, and no writer signs in both.
 * A wiki's island reads through the face it stands for (`docsOf`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/repo-homes
 */
import { addressOfDocument, documentIdAt, documentIdIn, openRepo, parseAutomergeUrl, routeDocuments, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { faceLinkBoards, withBoards } from "@lararium/mesh/board-link";
import type { LinkHome } from "@lararium/mesh/gate-link";
import type { DocumentAddress, DocumentBackend, DocumentSession } from "@lararium/mesh/document-backend";
import { hearthName } from "@lararium/mesh/hearth-roster";
import type { IslandDocs } from "@lararium/mesh/island-repo-door";
import { nexusHomeSeed } from "@lararium/mesh/hive-rest";
import type { FaceActs } from "@lararium/mesh/named-act";
import { wireKey } from "@lararium/mesh/proven-wire";
import { hatOfWikiId, isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { utf8Bytes } from "@lararium/mesh/crypto";
import { bareId } from "./bare-id.js";
import type { HiveBackend } from "./hive-backend.js";
import { isOpenGround, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { NEXUS_DOOR_INFO } from "@lararium/mesh/domains";
import { blindName, privateDocUrl } from "@lararium/mesh/layer-address";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { ownEntry } from "@lararium/mesh/stored-value";
import { homesBackend } from "./homes-backend.js";
import { faceHomeOver, nameFaceDocuments, type LightFaceHome } from "./face-home.js";
import { seatHiveArchive, type Hive } from "./hive.js";
import { nexusHomeOver, registerCircles, type HomeAbroad } from "./nexus-home.js";
import { standVesselHives, type HiveRests, type HomeLit, type LitHome, type VesselHives } from "./vessel-hives.js";

/** A home by its key, which names where it rests, and its seed, which opens it. */
export type KeyedHome = Omit<HomeLit, "rests"> & { readonly key: string };

type FacePlanes = readonly (string | null | undefined)[];

export interface RepoHomesPorts {
  readonly place: KeyedHome;
  readonly rests: (key: string) => Promise<HiveRests>;
  /** Whoever keeps the seed of the face `group` and answers its named acts: this vessel's keeper. A lit home signs nothing itself. */
  readonly acts: (group: string) => FaceActs;
  /** The documents a face's planes rest in, as this vessel's boot record names them; none where it names none yet. */
  readonly planes?: (group: string) => FacePlanes | Promise<FacePlanes>;
  /**
   * The public boards a face's own link may carry beside its stores (`faceLinkBoards`), read at each act; none where unnamed. A
   * caller names no board under this vessel's own key; an answerer may, since whoever calls already dialled that key.
   */
  readonly boards?: (group: string, end: "caller" | "answerer") => ReadonlySet<string>;
  /** The atom key of the face worn now, or null: the vessel's Repo opens what that face keeps at another Nexus out of its home there (`repoAt`). */
  readonly worn?: () => string | null;
  /** Whether a device stands set aside from a fleet this vessel serves (`aside-devices`): each face's home asks, and the place's never does. */
  readonly aside?: (device: string) => boolean;
  /** A face's home stands and knows its documents. */
  readonly lit?: (key: string) => void;
  readonly fault: (where: string, error: unknown) => void;
  /** Words written in this house reached a document's store, whichever face's engine wrote them. */
  readonly stored?: (documentId: DocumentAddress) => void;
}

export interface RepoHomes {
  readonly repo: Repo;
  readonly hives: VesselHives;
  /** Light a face's home; one already lit answers as it stands, and two asks at once light it once. */
  light(key: string, atomSeed: Uint8Array, group: string): Promise<LitHome>;
  /** A face's home where it stands lit or lights now; null where nothing here lights it. It reads no seed. */
  standing(key: string): Promise<LitHome> | null;
  /** A ceremony's road to the home of the face it just made. */
  readonly found: LightFaceHome;
  /**
   * A lit face's home at a Nexus another hearth founded (`nexus-home`). `circle` reads the opened hive and names the circle it sits in;
   * where it throws, no home stands and the hive rests. One that stands answers as it stands, and it leaves with the face.
   */
  nexusHome(face: string, ask: { readonly atomSeed: Uint8Array; readonly nexus: string; readonly circle: (hive: Hive) => Promise<string> }): Promise<HomeAbroad>;
  /**
   * Each home that answers a gate, under the wire key it proves: the place first, then every lit face. A caller that proved it wears
   * the face `group` also meets that face's homes at other Nexuses, since one face's devices link there too. A caller a Nexus admitted
   * meets one home kept at that Nexus (`nexus`), since their people read and write there together. Nobody else learns of one.
   *
   * ONE DOOR ANSWERS FOR ONE FACE. Two homes proved at one address would tell a member that one person wears both faces. So the first
   * face here that opened a Nexus's register answers there from then on, dark or lit; another face there calls out and answers nobody.
   */
  links(group?: string, nexus?: string): readonly LinkHome[];
  /** The key of every home that stands lit: those of the face `group`, its homes at other Nexuses among them, or every face's. The place's never shows. */
  keys(group?: string): readonly string[];
  /** The documents as the face `face` reads them, for whoever serves an island of that face: its homes at other Nexuses answer for what they keep. `null` reads as the vessel alone does. */
  docsOf(face: string | null): IslandDocs;
  /**
   * The documents for the house's own engine, which starts before anybody wears a face and outlives each wear. Each document opens as whoever
   * stands worn then reads it, and its words go on to that face's homes until the engine opens it again: two faces may keep two copies of one book.
   */
  readonly docsOfWorn: IslandDocs;
  /** The documents one wiki's island reads: as the lit face its hat names, as the worn face where it names none, and as the vessel alone for a wiki the place holds. */
  docsOfWiki(wikiId: string): IslandDocs;
  /** What rests of a document as the worn face reads it, read once. */
  atRest(documentId: string): Promise<LarDoc | null>;
  /** Every Repo that stands over a home at another Nexus, for whoever asks what words still wait. */
  abroadRepos(): readonly Repo[];
  /** One lit face's home as its link reads it, for the face's own dial; null where the face stands dark. */
  linkOf(key: string): LinkHome | null;
}

const STOOD = new WeakMap<Repo, RepoHomes>();
/** The homes behind a Repo this module stood. */
export function homesOf(repo: Repo): RepoHomes {
  const homes = STOOD.get(repo);
  if (!homes) throw new Error("repo-homes-unnamed: no opener stood the hives behind this Repo, so no face's home can light");
  return homes;
}

/** Whether this module stood the hives behind a Repo; a store one holder opened by itself keeps one home. */
export const homesStand = (repo: Repo): boolean => STOOD.has(repo);

/** Light a face's home on whatever Repo an act runs on; a Repo this module never stood keeps one home, already lit. */
export async function lightFaceOn(repo: Repo, key: string, atomSeed: Uint8Array, group: string): Promise<void> { await STOOD.get(repo)?.light(key, atomSeed, group); }

/** Whether a face's home needs no lighting on `repo`: it stands lit, or the Repo keeps one home. */
export async function faceStandsOn(repo: Repo, key: string): Promise<boolean> {
  const homes = STOOD.get(repo);
  return homes === undefined || (await homes.standing(key)) !== null;
}

/** Whether a face's own home stands lit on `repo`, so its record reads there; a Repo this module never stood keeps none. */
export async function faceLitOn(repo: Repo, key: string): Promise<boolean> { return (await STOOD.get(repo)?.standing(key) ?? null) !== null; }

/** The card of a face's own hive, read from the home that stands: its files open once, so a second opening beside it refuses. */
export async function faceCardOn(repo: Repo, key: string): Promise<Uint8Array> {
  const home = await homesOf(repo).standing(key);
  if (!home) throw new Error("hive-dark: that face's home stands unlit here, so it shows no card");
  return home.hive.card();
}

/** What rests of a document, read once: the Repo holds nothing for it afterwards. A Repo this module never stood finds it. */
export async function docAtRest(repo: Repo, url: string): Promise<LarDoc | null> {
  const homes = STOOD.get(repo);
  if (homes) return await homes.atRest(parseAutomergeUrl(url as AutomergeUrl).documentId);
  return (await repo.find<LarDoc>(url as AutomergeUrl).catch(() => null))?.doc() ?? null;
}

/** Name the place's own hive as a document's home before its first word. A Repo this module never stood keeps one home already. */
export function beginsAtPlace(repo: Repo, documentId: string): void { void STOOD.get(repo)?.hives.begins(documentId, null); }

const NONE: ReadonlySet<string> = new Set();

export async function standRepoHomes({ place: { key: placeKey, ...place }, rests, acts, planes = () => [], boards = () => NONE, worn = () => null, aside, lit, fault, stored }: RepoHomesPorts): Promise<RepoHomes> {
  const wireOf = async (seed: () => Promise<Uint8Array>): Promise<LinkHome["key"]> => { const held = await seed(); try { return wireKey(held); } finally { held.fill(0); } };
  const placeWire = await wireOf(place.seed);
  const homesLit = await standVesselHives({ ...place, rests: await rests(placeKey) }, fault, stored);
  let closing: Promise<void> | null = null;
  // A LIGHT UNDER WAY HOLDS ITS FACE'S FILES BEFORE THE HIVES KNOW OF IT, so the close waits for each one, and none begins after.
  const hives: VesselHives = { ...homesLit, close: () => closing ??= (async () => {
    await Promise.allSettled([...lighting.values(), ...[...abroad.values()].map(async ({ home }) => { await (await home).rest(); })]);
    await homesLit.close();
  })() };
  const openFor = (): void => { if (closing) throw new Error("hives-closed: this vessel's homes have gone to rest"); };
  const repo = openRepo({ backend: hives.backend }), wires = new Map<string, Record<"caller" | "answerer", LinkHome>>(), lighting = new Map<string, Promise<LitHome>>();
  hives.onDark((key) => { wires.delete(key); });
  const stand = async (key: string, atomSeed: Uint8Array, group: string, archive?: Uint8Array): Promise<LitHome> => {
    openFor();
    await hives.dark(key);   // a face lit again while its last life still closes waits for its files
    nameFaceDocuments(hives, key, group, await planes(group));   // named before the home lights, so no open document passes through the place
    // THE SEED STANDS THE HOME AND LEAVES: the hive opens on one copy, the wire key grows from another, and none stays while the face stands lit.
    const held = atomSeed.slice(), seed = async (): Promise<Uint8Array> => held.slice();
    let home: LitHome, wire: LinkHome["key"];
    try {
      const rest = await rests(key);
      if (archive) { try { await seatHiveArchive(rest.archive, archive); } catch (error) { await rest.close(); throw error; } }
      wire = await wireOf(seed);
      home = await hives.light(key, { seed, circle: group, rests: rest, acts: acts(group), ...(aside ? { aside } : {}) });
    } finally { held.fill(0); }
    const linked = (end: "caller" | "answerer"): LinkHome => ({ key: wire, backend: withBoards(wire.id, home.backend, hives.place.backend, () => boards(group, end)) });
    groups.set(key, bareId(group));
    wires.set(key, { caller: linked("caller"), answerer: linked("answerer") });
    lit?.(key);
    return home;
  };
  const light = (key: string, atomSeed: Uint8Array, group: string, archive?: Uint8Array): Promise<LitHome> => {
    const stood = hives.face(key);
    let home = lighting.get(key);
    if (home) return home;
    if (stood) return Promise.resolve(stood);
    home = stand(key, atomSeed, group, archive).finally(() => { lighting.delete(key); });
    lighting.set(key, home);
    return home;
  };
  const abroad = new Map<string, { readonly face: string; readonly nexus: string; readonly home: Promise<HomeAbroad>; stood: HomeAbroad | null; answers: boolean }>(), groups = new Map<string, string>();
  hives.onDark(async (dark) => { 
    const leaving = abroad.get(dark)?.stood;
    abroad.delete(dark);
    // A FACE'S HOMES ABROAD CLOSE AHEAD OF ITS OWN: each rests its last words while the hive that seals them still stands.
    await Promise.all([...abroad].flatMap(([key, { face }]) => face === dark ? [hives.darken(key).catch((error: unknown) => { fault(key, error); })] : []));
    await leaving?.rest();
  });
  /**
   * WHICH FACE THIS DOOR ANSWERS FOR AT A NEXUS rests in one document of the place's own, sealed as its others. Its line names the Nexus by
   * a name the place alone grows, and holds a mark the face's own home alone grows: so whoever opens the place reads no face and no Nexus
   * there, and nobody finds two faces named beside each other. The first mark stands. One that cannot rest or read answers nobody.
   */
  const doors = await (async () => { const held = await place.seed(); try { return utf8Bytes(blindName(held, NEXUS_DOOR_INFO)); } finally { held.fill(0); } })();
  let doorTurn: Promise<unknown> = Promise.resolve();
  const answersAt = (nexus: string, mark: string): Promise<boolean> => {
    const turn = doorTurn.then(async () => {
      openFor();
      const url = privateDocUrl(NEXUS_DOOR_INFO, doors), title = blindName(doors, nexus);
      await hives.begins(documentIdIn(url)!, null);
      const record = await materializeSharedLarDoc(repo, url, "the place's doors"), standing = tiddlerText(ownEntry(record.doc()?.tiddlers, title));
      if (standing !== null) return standing === mark;
      record.change((draft) => { draft.tiddlers[title] = storedLarRecord(title, { text: mark }, placeWire.id); });
      await repo.flush();
      return true;
    });
    doorTurn = turn.catch(() => {});
    return turn;
  };
  const standAbroad = async (face: string, key: string, seed: Uint8Array, wire: LinkHome["key"], nexus: string, circled: (hive: Hive) => Promise<string>): Promise<HomeAbroad> => {
    try {
      openFor();
      const boards = faceLinkBoards([nexus]);
      await hives.dark(key);
      const locks = new Set<string>();
      let circle = "";
      const homeRests = await rests(key);
      const home = await hives.light(key, {
        seed: async () => seed.slice(), rests: homeRests, alone: true,
        circle: async (hive) => circle = await circled(hive),
        kin: async () => [...(await registerCircles(hives.face(key)!.hive, locks)).keys()],
        ...(aside ? { aside } : {}), boards,
      });
      const named = new Set<string>(), begins = async (id: string): Promise<void> => { named.add(addressOfDocument(id)); await hives.begins(id, key); };
      // THE HOME'S OWN STORE HOLDS THAT NEXUS'S BOARDS, named here before anybody opens one, so no reader of this face meets the place's copy.
      for (const board of boards) await begins(documentIdAt(board));
      // Its Repo ends with the home, and the home closes for itself: a lone home under `homesBackend` ends its sessions and no more.
      const kept = openRepo({ backend: homesBackend(() => [home.backend]) });
      const { keeps, ...nexusHome } = nexusHomeOver(home, circle, locks, begins, (error) => { fault(key, error); });
      const shared = new Map<string, Promise<boolean>>(), leaving = new Set<DocumentSession>();
      /**
       * THE COPY AT HOME HANDS OVER WHAT IT HOLDS, AND WHATEVER STILL ARRIVES THERE: a word another device wrote before it heard of the move comes
       * by that copy's own link, and goes on from here. One session on the store carries both, so no word rests where nobody reads. A
       * record that stands here already stays one record, so a stop part way costs nothing and the next start goes over all of it.
       * EACH RECORD CROSSES WHOLE, one store's record to the other's, unsealed and sealed again on the way: no Automerge document opens here, and nothing merges.
       */
      const handsOver = (first: HiveBackend, at: DocumentAddress): Promise<void> => new Promise((held, failed) => {
        const reading = first.open(at);
        let whole = false;
        leaving.add(reading);
        void (async () => {
          for await (const event of reading.events) {
            if (event.type === "records") await home.backend.store(at, event.records).catch((error: unknown) => { if (!whole) throw error; fault(key, error); });
            else if (event.type === "failure") throw event.error;
            else if (event.type === "local-load-complete") { await home.backend.flush([at]); whole = true; held(); }
          }
        })().catch(async (error: unknown) => { leaving.delete(reading); await reading.close(); if (whole) fault(key, error); else failed(error as Error); });
      });
      const shares = (url: string): Promise<boolean> => {
        const id = documentIdIn(url);
        if (id === null) return Promise.reject(new Error(`nexus-document-malformed: "${url}" names no document`));
        const standing = shared.get(id);
        if (standing) return standing;
        const step = (async () => {
          const at = addressOfDocument(id), first = hives.face(face)?.backend, elsewhere = abroadOf(face).find((one) => one.key !== key && one.names(id));
          if (elsewhere) { fault(key, new Error(`book-shared-elsewhere: this face keeps its one copy of ${url} at ${elsewhere.nexus.slice(0, 18)}…`)); return false; }
          const began = first !== undefined && !isOpenGround(at) && await first.holds(at);
          if (began) await handsOver(first, at);
          await keeps(url);
          return began;
        })();
        shared.set(id, step);
        step.catch(() => { shared.delete(id); });
        return step;
      };
      // WHAT RESTS HERE FROM AN EARLIER START GETS NAMED BEFORE ANYBODY READS, so no reader opens the copy a book left behind at home. A move that
      // stopped part way ends first; one that cannot end leaves the book to the copy at home, which holds every word.
      for (const [store] of await homeRests.locks.all()) if (!isOpenGround(store)) await shares(`automerge:${documentIdAt(store)}`).catch((error: unknown) => { fault(key, error); });
      // A HOME THAT GOES DARK RESTS ITS WORDS FIRST. What the storage refuses waits sealed where this hive holds; where nothing holds it, the Repo names it as it leaves.
      const rest = async (): Promise<void> => { await Promise.all([...leaving].map((reading) => reading.close())); await kept.flush().catch(() => {}); await kept.shutdown(); };
      return { ...home, ...nexusHome, keeps, repo: kept, rest, shares, names: (id) => named.has(addressOfDocument(id)), key, nexus, circle, link: { key: wire, backend: home.backend } };
    } finally { seed.fill(0); }
  };
  /** The first of these homes that holds words of a document and can count none of them says why. */
  const whyOf = (among: () => readonly (Pick<LitHome, "backend"> | null)[]) => (url: string): string | null => {
    const id = documentIdIn(url);
    for (const home of id === null ? [] : among()) { const why = home?.backend.uncounted(addressOfDocument(id!)) ?? null; if (why !== null) return why; }
    return null;
  };
  const views = new Map<string, IslandDocs>(), alone: IslandDocs = { backend: hives.backend, repoOf: () => repo, why: whyOf(() => [hives.place]) };
  const abroadOf = (face: string | null): readonly HomeAbroad[] => [...abroad.values()].flatMap((home) => home.face === face && home.stood ? [home.stood] : []);
  const keysOf = (face: string | null): ReadonlySet<string> => new Set(abroadOf(face).map(({ key }) => key));
  const docsOf = (face: string | null): IslandDocs => {
    if (face === null) return alone;
    const view = views.get(face) ?? {
      backend: hives.view(() => keysOf(face)),
      repoOf: (url: string) => { const id = documentIdIn(url); return (id === null ? undefined : abroadOf(face).find((home) => home.names(id)))?.repo ?? repo; },
      why: whyOf(() => [hives.face(face), ...abroadOf(face), hives.place]),
    };
    views.set(face, view);
    return view;
  };
  const openedAs = new Map<string, string | null>();
  const beneath = (id: string | undefined): DocumentBackend => docsOf(id !== undefined && openedAs.has(id) ? openedAs.get(id)! : worn()).backend;
  const docsOfWorn: IslandDocs = {
    repoOf: (url) => docsOf(worn()).repoOf(url), why: (url) => docsOf(worn()).why?.(url) ?? null,
    backend: {
      create: async (records, options) => { const face = worn(), id = await docsOf(face).backend.create(records, options); openedAs.set(id, face); return id; },
      open: (id) => { const face = worn(); openedAs.set(id, face); return docsOf(face).backend.open(id); },
      store: (id, records) => beneath(id).store(id, records),
      deleteLocal: (id) => beneath(id).deleteLocal(id),
      flush: async (ids) => {
        const by = new Map<DocumentBackend, DocumentAddress[]>();
        for (const id of ids ?? [...openedAs.keys()] as DocumentAddress[]) by.set(beneath(id), [...by.get(beneath(id)) ?? [], id]);
        await Promise.all([...by].map(([backend, held]) => backend.flush(held)));
      },
      // The views outlive one engine over them, and the vessel closes its homes.
      close: async () => { openedAs.clear(); },
    },
  };
  const homes: RepoHomes = {
    docsOf, docsOfWorn, docsOfWiki: (wikiId) => { const hat = hatOfWikiId(wikiId); return docsOf(isPlaceWiki(wikiId) ? null : hat === null ? worn() : [...wires.keys()].find((key) => hearthName(key) === hat) ?? null); },
    atRest: (documentId) => hives.read(documentId, keysOf(worn())),
    abroadRepos: () => [...abroad.values()].flatMap(({ stood }) => stood ? [stood.repo] : []),
    repo, hives, light: (key, atomSeed, group) => light(key, atomSeed, group),
    standing: (key) => { const stood = hives.face(key); return lighting.get(key) ?? (stood && Promise.resolve(stood)); },
    found: async ({ key, group, atomSeed, archive }) => {
      const { backend } = await light(key, atomSeed, group, archive);
      return faceHomeOver(repo, { begins: (id) => hives.begins(id, key), holds: (id) => backend.holds(addressOfDocument(id)) });
    },
    nexusHome: async (face, { atomSeed, nexus, circle }) => {
      if (!hives.face(face)) throw new Error("hive-dark: that face stands unlit here, so it keeps no home at another Nexus");
      const seed = nexusHomeSeed(atomSeed, nexus), wire = wireKey(seed), standing = abroad.get(wire.id);
      if (standing) { seed.fill(0); return standing.home; }
      const mark = blindName(seed, NEXUS_DOOR_INFO), home = standAbroad(face, wire.id, seed, wire, nexus, circle), held = { face, nexus, home, stood: null as HomeAbroad | null, answers: false };
      abroad.set(wire.id, held);
      home.then((stood) => {
        held.stood = stood;
        // A FACE GOT THERE ONCE ITS HOME OPENS THE REGISTER: one that asked and never came in holds no door shut.
        void stood.opens.then(async () => { if (abroad.get(wire.id) === held) held.answers = await answersAt(nexus, mark); }).catch((error: unknown) => { fault(wire.id, error); });
      }, () => { if (abroad.get(wire.id) === held) abroad.delete(wire.id); });
      return home;
    },
    links: (group, nexus) => [
      { key: placeWire, backend: hives.place.backend }, ...[...wires.values()].map(({ answerer }) => answerer),
      ...[...abroad.values()].flatMap(({ face, nexus: at, stood, answers }) => stood && (at === nexus && answers || group !== undefined && groups.get(face) === bareId(group)) ? [stood.link] : []),
    ],
    keys: (group) => {
      const own = [...wires.keys()].filter((key) => group === undefined || groups.get(key) === bareId(group));
      return [...own, ...[...abroad].filter(([, home]) => own.includes(home.face)).map(([key]) => key)];
    },
    linkOf: (key) => wires.get(key)?.caller ?? null,
  };
  STOOD.set(repo, homes);
  routeDocuments(repo, docsOfWorn.repoOf);
  return homes;
}
