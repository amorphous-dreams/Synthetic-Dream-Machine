/**
 * vessel-hives: every home a vessel keeps, under one backend: the place's own hive, and one for each face lit here.
 *
 * A node process and a browser's vessel worker both stand this one module; each hands it its own rests (`HiveRests`: files, or
 * IndexedDB). A face that lights brings its seed, its circle and its rests, and from then on the vessel's one Repo reaches that
 * face's documents. A face that darkens closes its hive and its rests, and what it held answers no more.
 *
 * WHO BEGINS A DOCUMENT NAMES ITS HOME. A document no home holds yet could belong to any lit face, so whoever begins one at a
 * computed address says whose it is first (`begins`). A document some home already reads finds that home by itself, and one that
 * nobody named goes to the place.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/vessel-hives
 */
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { readAtRest } from "@lararium/mesh/rest-read";
import type { DocumentBackend } from "@lararium/mesh/document-backend";
import type { PieceRest } from "@lararium/mesh/piece-trade";
import { Hive, type HiveRest } from "./hive.js";
import { HiveBackend, type FoldNotes, type HiveBackendPorts, type LockNotes } from "./hive-backend.js";
import { homesBackend } from "./homes-backend.js";

/** Where one hive rests: its archive, its sealed pieces and its notes. */
export interface HiveRests { readonly archive: HiveRest; readonly pieces: PieceRest; readonly folds: FoldNotes; readonly locks: LockNotes; close(): void | Promise<void> }
export interface HomeLit extends Pick<HiveBackendPorts, "circle" | "aside"> { readonly seed: () => Promise<Uint8Array>; readonly rests: HiveRests }
export interface LitHome { readonly hive: Hive; readonly backend: HiveBackend }

export interface VesselHives {
  /** The one backend beneath the vessel's Repo. */
  readonly backend: DocumentBackend;
  readonly place: LitHome;
  /** A lit face's home, by the face's key. */
  face(key: string): LitHome | null;
  /** What rests of a document, read once through whichever standing home may read it. A dark face's home answers null. */
  read(documentId: string): Promise<LarDoc | null>;
  /** Light a face; answers its home. A face already lit answers the home that stands. */
  light(key: string, lit: HomeLit): Promise<LitHome>;
  /** Close a face's hive and its rests. */
  darken(key: string): Promise<void>;
  /** Hear each face as it goes dark, before its hive closes. Answers the stop. */
  onDark(hear: (key: string) => void): () => void;
  /** Say whose document this address is, before the first word goes into it. `null` names the place. Several faces may name one, a realm's register say: the newest name leads, and whichever of them holds it answers. One already open moves to the home it names. */
  begins(documentId: string, face: string | null): Promise<void>;
  close(): Promise<void>;
}

export async function standVesselHives(place: HomeLit, fault: (where: string, error: unknown) => void): Promise<VesselHives> {
  type Home = LitHome & { readonly rests: HiveRests };
  let moved: (id?: string) => Promise<void> = async () => {};
  const stand = async (lit: HomeLit): Promise<Home> => {
    const { seed, rests, ...ports } = lit;
    try { const hive = await Hive.open({ seed, rest: rests.archive }); return { hive, rests, backend: new HiveBackend({ ...ports, hive, rest: rests.pieces, folds: rests.folds, locks: rests.locks, held: (store) => { void moved(store).catch((error: unknown) => { fault(store, error); }); }, fault }) }; }
    catch (error) { await rests.close(); throw error; }
  };
  const end = async ({ hive, backend, rests }: Home): Promise<void> => { await backend.close(); await hive.close(); await rests.close(); };
  const own = await stand(place), faces = new Map<string, Promise<Home>>(), standing = new Map<string, Home>(), begun = new Map<string, readonly (string | null)[]>();
  /** The lit homes a document was named for, newest name first. */
  const named = (id: string): Home[] => (begun.get(id) ?? []).flatMap((key) => key === null ? [own] : standing.get(key) ?? []);
  const darkeners = new Set<(key: string) => void>();
  return {
    place: own,
    backend: homesBackend(() => [own.backend, ...[...standing.values()].map((home) => home.backend)], (id) => named(id).map((home) => home.backend), (hear) => { moved = hear; }, fault),
    face: (key) => standing.get(key) ?? null,
    read: async (documentId) => { const at = addressOfDocument(documentId); for (const home of [...named(at), own, ...standing.values()]) if (await home.backend.holds(at)) return await readAtRest(home.backend, at); return null; },
    light: (key, lit) => {
      let home = faces.get(key);
      if (!home) {
        home = stand(lit).then(async (stood) => { standing.set(key, stood); await moved(); return stood; });
        faces.set(key, home); home.catch(() => { faces.delete(key); });
      }
      return home;
    },
    darken: async (key) => {
      const home = await faces.get(key);
      if (!home) return;
      standing.delete(key);
      for (const hear of darkeners) hear(key);
      for (const [id, whose] of begun) { const left = whose.filter((one) => one !== key); if (left.length > 0) begun.set(id, left); else begun.delete(id); }
      await end(home); faces.delete(key);
    },
    onDark: (hear) => { darkeners.add(hear); return () => { darkeners.delete(hear); }; },
    begins: async (documentId, key) => { const at = addressOfDocument(documentId); begun.set(at, [key, ...(begun.get(at) ?? []).filter((one) => one !== key)]); await moved(at).catch((error: unknown) => { fault(at, error); }); },
    close: async () => { await Promise.all([...faces.values()].map(async (home) => { await end(await home); })); faces.clear(); standing.clear(); await end(own); },
  };
}
