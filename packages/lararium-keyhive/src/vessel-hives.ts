/**
 * vessel-hives: every home a vessel keeps, under one backend: the place's own hive, and one for each face lit here.
 *
 * A node process and a browser's vessel worker both stand this one module; each hands it its own rests (`HiveRests`: files, or
 * IndexedDB). A face that lights brings its seed, its circle and its rests, and from then on the vessel's one Repo reaches that
 * face's documents. A face that darkens closes its hive and its rests, and what it alone held answers no more.
 *
 * WHO BEGINS A DOCUMENT NAMES ITS HOME. A document no home holds yet could belong to any lit face, so whoever begins one at a
 * computed address says whose it is first (`begins`). A document some home already reads finds that home by itself, and one that
 * nobody named goes to the place.
 *
 * TWO LIT FACES STAND AS PEERS. Each keeps its own store, so a document both may open rests in two of them, and one alone answers at
 * a time. The homes link to each other here as two vessels do across a wire, and hand over what both may hold. So a word reads back
 * whichever home answers next, and a face that lights later hears what it missed.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/vessel-hives
 */
import type { DocumentAddress } from "@lararium/mesh/document-backend";
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { readAtRest } from "@lararium/mesh/rest-read";
import type { DocumentBackend } from "@lararium/mesh/document-backend";
import type { FaceActs } from "@lararium/mesh/named-act";
import type { PieceLink, PieceRest } from "@lararium/mesh/piece-trade";
import { Hive, type HiveRest } from "./hive.js";
import { HiveBackend, type FoldNotes, type HiveBackendPorts, type LockNotes } from "./hive-backend.js";
import { handPages, type PagesHanded } from "./hand-pages.js";
import { homesBackend } from "./homes-backend.js";

/** Where one hive rests: its archive, its sealed pieces and its notes. */
export interface HiveRests { readonly archive: HiveRest; readonly pieces: PieceRest; readonly folds: FoldNotes; readonly locks: LockNotes; close(): void | Promise<void> }
export interface HomeLit extends Pick<HiveBackendPorts, "aside" | "boards" | "kin"> {
  /** The circle this home's new locks belong to, or the act that finds it once the hive stands. */
  readonly circle?: string | ((hive: Hive) => Promise<string>);
  /** A home at another person's Nexus (`nexus-home`): it links to no home here, and only a `view` that names it reads through it. */
  readonly alone?: boolean;
  readonly seed: () => Promise<Uint8Array>; readonly rests: HiveRests;
  /** Whoever answers this face's named acts (`face-acts`). The place shows no face and names none. */
  readonly acts?: FaceActs;
}
export interface LitHome { readonly hive: Hive; readonly backend: HiveBackend; readonly acts: FaceActs | null }

export interface VesselHives {
  /** The one backend beneath the vessel's Repo. No home that stands `alone` answers there. */
  readonly backend: DocumentBackend;
  /** The same documents as one face reads them: beside them stand the homes `alone` names, asked at each act. A document named for one of those opens in it. */
  view(alone: () => ReadonlySet<string>): DocumentBackend;
  readonly place: LitHome;
  /** A lit face's home, by the face's key. */
  face(key: string): LitHome | null;
  /** What rests of a document, read once through whichever standing home may read it, a home that stands `alone` only where named. A dark face's home answers null. */
  read(documentId: string, alone?: ReadonlySet<string>): Promise<LarDoc | null>;
  /** Light a face; answers its home. A face already lit answers the home that stands. */
  light(key: string, lit: HomeLit): Promise<LitHome>;
  /** Close a face's hive and its rests, once `after` settled (its dial's hanging up). It reads as leaving from the call on. A second call while it closes answers with the same closing. */
  darken(key: string, after?: Promise<void>): Promise<void>;
  /** Answers once no closing of this face still runs, so whoever opens its rests again finds them free. */
  dark(key: string): Promise<void>;
  /** Hear each face as it goes dark. Its hive closes once every hearer finished. Answers the stop. */
  onDark(hear: (key: string) => void | Promise<void>): () => void;
  /** Say whose document this address is, before the first word goes into it. `null` names the place. Several faces may name one, a realm's register say: the newest name leads, and whichever of them holds it answers. One already open moves to the home it names. */
  begins(documentId: string, face: string | null): Promise<void>;
  /**
   * One lit face's home hands every page it made to another's, and each page reads on there: an open page moves with the words typed
   * meanwhile. Rest the older home only where nothing stands `stuck`.
   */
  handOver(older: string, newer: string): Promise<PagesHanded>;
  close(): Promise<void>;
}

/** Link two homes of one vessel; answers the act that parts them. */
async function standBeside(one: LitHome, other: LitHome): Promise<() => Promise<void>> {
  const end = (to: LitHome, back: () => PieceLink): PieceLink => ({ peer: to.hive.id, send: (message) => { void to.backend.trade.hear(back(), message.slice()); } });
  const toOther: PieceLink = end(other, () => toOne), toOne: PieceLink = end(one, () => toOther);
  await Promise.all([one.backend.beside(toOther), other.backend.beside(toOne)]);
  return async () => { await Promise.all([one.backend.unlink(toOther), other.backend.unlink(toOne)]); };
}

export async function standVesselHives(place: HomeLit, fault: (where: string, error: unknown) => void, stored?: (documentId: DocumentAddress) => void): Promise<VesselHives> {
  type Home = LitHome & { readonly rests: HiveRests };
  const movers = new Set<(id?: string) => Promise<void>>(), moved = async (id?: string): Promise<void> => { await Promise.all([...movers].map((hear) => hear(id))); };
  const stand = async (lit: HomeLit): Promise<Home> => {
    const { seed, rests, acts = null, circle: named, alone: _alone, ...ports } = lit;
    let hive: Hive | null = null;
    try { hive = await Hive.open({ seed, rest: rests.archive }); const circle = typeof named === "function" ? await named(hive) : named; return { hive, rests, acts, backend: new HiveBackend({ ...ports, ...(circle === undefined ? {} : { circle }), hive, rest: rests.pieces, folds: rests.folds, locks: rests.locks, held: (store) => { void moved(store).catch((error: unknown) => { fault(store, error); }); }, fault }) }; }
    catch (error) { await hive?.close(); await rests.close(); throw error; }
  };
  const end = async ({ hive, backend, rests }: Home): Promise<void> => { await backend.close(); await hive.close(); await rests.close(); };
  const own = await stand(place), faces = new Map<string, Promise<Home>>(), standing = new Map<string, Home>(), begun = new Map<string, readonly (string | null)[]>();
  /** The homes that stand alone, and those of them a reader names. */
  const apart = new Set<string>(), none: ReadonlySet<string> = new Set();
  const seen = (key: string, alone: ReadonlySet<string>): boolean => !apart.has(key) || alone.has(key);
  /** The lit homes a document was named for, newest name first. */
  const named = (id: string, alone = none): Home[] => (begun.get(id) ?? []).flatMap((key) => key === null ? [own] : seen(key, alone) ? standing.get(key) ?? [] : []);
  const view = (alone: () => ReadonlySet<string>): DocumentBackend => homesBackend(
    () => { const mine = alone(); return [own.backend, ...[...standing].flatMap(([key, home]) => seen(key, mine) ? [home.backend] : [])]; },
    (id) => named(id, alone()).map((home) => home.backend), (hear) => { movers.add(hear); }, fault,
    (left, home) => left !== own.backend || ![...apart].some((key) => standing.get(key)?.backend === home), stored);
  /** Each lit face's links to its siblings, so a face that darkens parts from them first. */
  const parts = new Map<string, Set<() => Promise<void>>>();
  const join = async (key: string, stood: Home): Promise<void> => {
    const mine = new Set<() => Promise<void>>(); parts.set(key, mine);
    await Promise.all([...standing].filter(([other]) => other !== key && parts.has(other)).map(async ([other, sibling]) => {
      const part = await standBeside(stood, sibling), once = async (): Promise<void> => { if (mine.delete(once)) { parts.get(other)?.delete(once); await part(); } };
      mine.add(once); parts.get(other)?.add(once);
    }));
  };
  const leave = async (key: string): Promise<void> => { for (const part of [...parts.get(key) ?? []]) await part(); parts.delete(key); };
  const darkeners = new Set<(key: string) => void | Promise<void>>(), closings = new Map<string, Promise<void>>();
  let ending: Promise<void> | null = null;
  return {
    place: own,
    backend: view(() => none), view,
    face: (key) => standing.get(key) ?? null,
    read: async (documentId, alone = none) => { const at = addressOfDocument(documentId); for (const home of [...named(at, alone), own, ...[...standing].flatMap(([key, one]) => seen(key, alone) ? [one] : [])]) if (await home.backend.holds(at)) return await readAtRest(home.backend, at); return null; },
    light: (key, lit) => {
      // NO HOME LIGHTS AFTER THE CLOSE: nobody would end it, and its files would stay held against the vessel's next stand.
      if (ending) return Promise.resolve(lit.rests.close()).then(() => { throw new Error("hives-closed: this vessel's homes have gone to rest"); });
      let home = faces.get(key);
      if (!home) {
        home = stand(lit).then(async (stood) => { if (lit.alone) apart.add(key); else apart.delete(key); standing.set(key, stood); if (!lit.alone) await join(key, stood); await moved(); return stood; });
        faces.set(key, home); home.catch(() => { faces.delete(key); });
      }
      return home;
    },
    darken: (key, after) => {
      const running = closings.get(key);
      if (running) return running;
      standing.delete(key);   // from here on, nobody hears this home as lit
      const closing = (async () => {
        const home = await faces.get(key);
        if (!home) return;
        standing.delete(key);
        await after?.catch(() => {});   // the home closes whatever its dial says; whoever hung it up hears the fault
        await Promise.all([...darkeners].map(async (hear) => { await hear(key); }));
        for (const [id, whose] of begun) { const left = whose.filter((one) => one !== key); if (left.length > 0) begun.set(id, left); else begun.delete(id); }
        // A document another lit home holds reads on there: it moves while this home still stands, so no writer meets a closed store.
        try { await leave(key); await moved(); await end(home); } finally { faces.delete(key); }
      })().finally(() => { closings.delete(key); });
      closings.set(key, closing);
      return closing;
    },
    dark: async (key) => { await closings.get(key)?.catch(() => {}); },
    onDark: (hear) => { darkeners.add(hear); return () => { darkeners.delete(hear); }; },
    begins: async (documentId, key) => { const at = addressOfDocument(documentId); begun.set(at, [key, ...(begun.get(at) ?? []).filter((one) => one !== key)]); await moved(at).catch((error: unknown) => { fault(at, error); }); },
    handOver: async (older, newer) => {
      const from = standing.get(older), into = standing.get(newer);
      if (!from || !into) throw new Error(`hive-dark: the ${from ? "newer" : "older"} home stands unlit here, so no page crosses`);
      const ran = await handPages(from.backend, into.backend);
      for (const at of ran.handed) { begun.set(at, [newer, ...(begun.get(at) ?? []).filter((one) => one !== newer)]); await moved(at); }
      await into.backend.news();
      return ran;
    },
    close: () => ending ??= (async () => {
      const refusals: unknown[] = [], tried = async (act: Promise<void>): Promise<void> => { try { await act; } catch (error) { refusals.push(error); } };
      for (const key of [...parts.keys()]) await tried(leave(key));
      // A home that never stood freed its own files as it refused. One that will not end never keeps another's files held.
      await Promise.all([...faces.values()].map(async (home) => { const stood = await home.catch(() => null); if (stood) await tried(end(stood)); }));
      faces.clear(); standing.clear();
      await tried(end(own));
      if (refusals.length > 0) throw refusals[0];
    })(),
  };
}
