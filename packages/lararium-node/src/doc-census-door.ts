/**
 * doc-census-door — the vessel's own read of every document its homes rest (`lares vessel census docs=true`).
 *
 * The vessel owns its hearth, so the census walks from inside it and never from the host: each home's hive folder
 * (`hive-files`), the place's own and one for each face, lit or dark. Pieces rest by lock, and a home's notes say which
 * document each lock guards; a lock nobody noted guards the document that wears its own name. The walk reads names and sizes
 * alone, so a dark face's folder counts as well as a lit one's, and says nothing of whose words it holds.
 *
 * A document's content reads through the live vessel: the handle its Repo holds open, else `open`, one document at a time. One
 * that no standing home may read answers `sealed-unread` and never hangs the read.
 *
 * Read-only: it opens no file for writing, removes nothing, and hands no body out (`doc-census`).
 */
import { readdirSync, statSync, type Stats } from "node:fs";
import { basename, join } from "node:path";
import { capMintsAll } from "@lararium/mesh/mint-census";
import { censusDocuments, type DocCensusReading, type DocContent, type DocRef, type StoreDocEntry } from "@lararium/mesh/doc-census";
import { derivedDocAddresses, isOpenGround } from "@lararium/mesh/deterministic-doc";
import { documentIdAt } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { hiveDir } from "./hive-files.js";

/** The place's own home, in every census entry. */
export const PLACE_HOME = "(place)";

const stat = (p: string): Stats | null => { try { return statSync(p); } catch { return null; } };
const list = (p: string): string[] => { try { return readdirSync(p).sort(); } catch { return []; } };
const isName = (name: string): boolean => /^[0-9a-f]+$/.test(name);

/** Every home under `storageDir`, the place's first. A folder's name hides its face, so a home reads by its first letters. */
export function censusHomes(storageDir: string, placeKey: string): Array<{ readonly name: string; readonly dir: string }> {
  const place = hiveDir(storageDir, placeKey);
  const others = list(join(storageDir, "hives")).filter((name) => name !== basename(place)).map((name) => ({ name: `home ${name.slice(0, 8)}`, dir: join(storageDir, "hives", name) }));
  return [{ name: PLACE_HOME, dir: place }, ...others.filter(({ dir }) => stat(dir)?.isDirectory())];
}

/** One home's documents, counted off its files at rest. */
export function walkHome(name: string, dir: string): StoreDocEntry[] {
  const guards = new Map<string, string[]>();
  for (const store of list(join(dir, "locks")).filter(isName)) for (const lock of list(join(dir, "locks", store)).filter(isName)) guards.set(lock, [...guards.get(lock) ?? [], store]);
  const found = new Map<string, StoreDocEntry>();
  for (const lock of list(join(dir, "pieces")).filter(isName)) {
    let bytes = 0, pieces = 0, temps = 0;
    for (const file of list(join(dir, "pieces", lock))) {
      const s = stat(join(dir, "pieces", lock, file));
      if (!s?.isFile()) continue;
      bytes += s.size;
      if (isName(file)) pieces++; else temps++;
    }
    for (const store of guards.get(lock) ?? [lock]) {
      const id = documentIdAt(store), at = found.get(id), clear = isOpenGround(store);
      found.set(id, {
        id, store: name, bytes: (at?.bytes ?? 0) + bytes, temps: (at?.temps ?? 0) + temps,
        clearPieces: (at?.clearPieces ?? 0) + (clear ? pieces : 0), sealedPieces: (at?.sealedPieces ?? 0) + (clear ? 0 : pieces),
      });
    }
  }
  return [...found.values()];
}

/** What the live composition lends the census. */
export interface DocCensusDoor {
  readonly storageDir: string;
  /** The place's key: its home reads first. */
  readonly placeKey: string;
  /** The live Repo: its open handles and its cap mints name documents. */
  readonly repo: { readonly handles: Record<string, { isReady(): boolean; doc(): unknown } | undefined> };
  /** The roles the composition knows documents by (`catalog`, `control`, `daemon`), by document id. */
  readonly roles: () => ReadonlyMap<string, string>;
  /** The composition's pointer names beside its handles: the catalog pointer and kin, by document id. */
  readonly pointers?: () => ReadonlyArray<{ readonly id: string } & DocRef>;
  /** Read one document no handle holds, and let it go again. Null where no standing home may read it. Absent, none opens. */
  readonly open?: (id: string) => Promise<unknown>;
}

const idOfUrl = (url: string): string => documentIdOfUrl(url) ?? url;

/** Read the census through the live composition's door. */
export async function readDocCensus(door: DocCensusDoor): Promise<DocCensusReading> {
  const homes = censusHomes(door.storageDir, door.placeKey);
  const named: Array<{ id: string } & DocRef> = [...(door.pointers?.() ?? [])];
  for (const [url, label] of derivedDocAddresses()) named.push({ id: idOfUrl(url), kind: "derived", by: label });
  for (const m of capMintsAll(door.repo)) named.push({ id: idOfUrl(m.url), kind: "cap-mint", by: m.cap });
  for (const [id, handle] of Object.entries(door.repo.handles)) if (handle) named.push({ id, kind: "live-handle", by: "the live Repo" });
  const read = async (item: StoreDocEntry): Promise<DocContent> => {
    const as = item.sealedPieces > 0 ? "opened" : "clear", handle = door.repo.handles[item.id];
    if (handle?.isReady()) return { doc: handle.doc() ?? null, read: as };
    const doc = await door.open?.(item.id);
    if (doc !== undefined && doc !== null) return { doc, read: as };
    return { read: item.sealedPieces > 0 ? "sealed-unread" : "unreadable" };
  };
  return censusDocuments({ entries: homes.flatMap((home) => walkHome(home.name, home.dir)), rootStore: PLACE_HOME, stores: homes.map((home) => home.name), named, roles: door.roles(), read });
}
