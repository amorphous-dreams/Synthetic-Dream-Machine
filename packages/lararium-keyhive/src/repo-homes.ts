/**
 * repo-homes: one Repo over every home a vessel keeps, and the one road a face's home lights by.
 *
 * A standing node, a node's offline act and a browser's vessel worker all stand this module. Each hands in where a hive rests
 * (`rests`: files, or IndexedDB) and what its boot record names (`planes`). The order lives here alone: the rests open, a ceremony's
 * archive seats first, the hive lights, then every document of the face's planes gets named to it.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/repo-homes
 */
import { addressOfDocument, openRepo, parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { LinkHome } from "@lararium/mesh/gate-link";
import { wireKey } from "@lararium/mesh/proven-wire";
import { faceHomeOver, nameFaceDocuments, type LightFaceHome } from "./face-home.js";
import { seatHiveArchive } from "./hive.js";
import { standVesselHives, type HiveRests, type HomeLit, type LitHome, type VesselHives } from "./vessel-hives.js";

/** A home by its key, which names where it rests, and its seed, which opens it. */
export type KeyedHome = Omit<HomeLit, "rests"> & { readonly key: string };

export interface RepoHomesPorts {
  readonly place: KeyedHome;
  readonly rests: (key: string) => Promise<HiveRests>;
  /** The documents a face's planes rest in, as this vessel's boot record names them; none where it names none yet. */
  readonly planes?: (group: string) => readonly (string | null | undefined)[];
  /** A face's home stands and knows its documents. */
  readonly lit?: (key: string) => void;
  readonly fault: (where: string, error: unknown) => void;
}

export interface RepoHomes {
  readonly repo: Repo;
  readonly hives: VesselHives;
  /** Light a face's home; one already lit answers as it stands, and two asks at once light it once. */
  light(key: string, atomSeed: Uint8Array, group: string): Promise<LitHome>;
  /** A ceremony's road to the home of the face it just made. */
  readonly found: LightFaceHome;
  /** Each home that answers a gate, under the wire key it proves: the place first, then every lit face. */
  links(): readonly LinkHome[];
}

const STOOD = new WeakMap<Repo, RepoHomes>();
/** The homes behind a Repo this module stood. */
export function homesOf(repo: Repo): RepoHomes {
  const homes = STOOD.get(repo);
  if (!homes) throw new Error("repo-homes-unnamed: no opener stood the hives behind this Repo, so no face's home can light");
  return homes;
}

/** Light a face's home on whatever Repo an act runs on; a Repo this module never stood keeps one home, already lit. */
export async function lightFaceOn(repo: Repo, key: string, atomSeed: Uint8Array, group: string): Promise<void> { await STOOD.get(repo)?.light(key, atomSeed, group); }

/** The card of a face's own hive, read from the home that stands: its files open once, so a second opening beside it refuses. */
export async function faceCardOn(repo: Repo, key: string, atomSeed: Uint8Array, group: string): Promise<Uint8Array> {
  const homes = homesOf(repo);
  await homes.light(key, atomSeed, group);
  return homes.hives.face(key)!.hive.card();
}

/** What rests of a document, read once: the Repo holds nothing for it afterwards. A Repo this module never stood finds it. */
export async function docAtRest(repo: Repo, url: string): Promise<LarDoc | null> {
  const homes = STOOD.get(repo);
  if (homes) return await homes.hives.read(parseAutomergeUrl(url as AutomergeUrl).documentId);
  return (await repo.find<LarDoc>(url as AutomergeUrl).catch(() => null))?.doc() ?? null;
}

/** Name the place's own hive as a document's home before its first word. A Repo this module never stood keeps one home already. */
export function beginsAtPlace(repo: Repo, documentId: string): void { STOOD.get(repo)?.hives.begins(documentId, null); }

export async function standRepoHomes({ place: { key: placeKey, ...place }, rests, planes = () => [], lit, fault }: RepoHomesPorts): Promise<RepoHomes> {
  const wireOf = async (seed: () => Promise<Uint8Array>): Promise<LinkHome["key"]> => { const held = await seed(); try { return wireKey(held); } finally { held.fill(0); } };
  const placeWire = await wireOf(place.seed);
  const hives = await standVesselHives({ ...place, rests: await rests(placeKey) }, fault);
  const repo = openRepo({ backend: hives.backend }), wires = new Map<string, LinkHome["key"]>(), lighting = new Map<string, Promise<LitHome>>();
  hives.onDark((key) => { wires.delete(key); });
  const stand = async (key: string, atomSeed: Uint8Array, group: string, archive?: Uint8Array): Promise<LitHome> => {
    const held = atomSeed.slice(), seed = async (): Promise<Uint8Array> => held.slice(), rest = await rests(key);
    if (archive) { try { await seatHiveArchive(held, rest.archive, archive); } catch (error) { await rest.close(); throw error; } }
    const home = await hives.light(key, { seed, circle: group, rests: rest });
    wires.set(key, await wireOf(seed));
    nameFaceDocuments(hives, key, group, planes(group));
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
  const homes: RepoHomes = {
    repo, hives, light: (key, atomSeed, group) => light(key, atomSeed, group),
    found: async ({ key, group, atomSeed, archive }) => {
      const { backend } = await light(key, atomSeed, group, archive);
      return faceHomeOver(repo, { begins: (id) => hives.begins(id, key), holds: (id) => backend.holds(addressOfDocument(id)) });
    },
    links: () => [{ key: placeWire, backend: hives.place.backend },
      ...[...wires].flatMap(([key, wire]) => { const home = hives.face(key); return home ? [{ key: wire, backend: home.backend }] : []; })],
  };
  STOOD.set(repo, homes);
  return homes;
}
