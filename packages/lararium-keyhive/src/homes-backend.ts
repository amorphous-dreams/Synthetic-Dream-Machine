/**
 * homes-backend — one Repo over several homes: the first the caller names, then each other.
 *
 * Each face keeps its stores under a hive of its own, and the place keeps the herm's. A wiki lays documents from more than one of
 * them side by side, so its Repo stands over this one backend, which hands each act to the home that holds the document.
 *
 * A NEW DOCUMENT GOES TO THE HOME SOMEBODY NAMED FOR IT, and to the first home where nobody did.
 *
 * A HOME HOLDS A DOCUMENT WHERE ITS OWN HIVE MAY READ IT. Where none may yet, the first home searches, since a seat still on its
 * way arrives there. The answer gets asked again at each opening, and stays put while any session stands.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/homes-backend
 */
import { homedSession } from "./homed-session.js";
import { type DocumentAddress, type DocumentBackend, type DocumentSession } from "@lararium/mesh/document-backend";
import { RecordSession } from "@lararium/mesh/record-session";

export type Home = DocumentBackend & { holds(store: string): Promise<boolean> };

/** `homes` answers who stands now, first home first. A home that holds a document answers for it; `named` answers only for one no home holds yet. */
export function homesBackend(homes: () => readonly [Home, ...Home[]], named: (id: string) => Home | undefined = () => undefined, onMoved: (hear: (id?: string) => Promise<void>) => void = () => {}): DocumentBackend {
  const sessions = new Set<RecordSession>();
  const settled = new Map<string, Promise<Home>>(), standing = new Map<string, number>();
  /** Where each document this Repo wrote went, so its flush waits on its own acts alone. */
  const wrote = new Map<string, Home>();
  /** The home that holds a document, or the one named for it; nothing where nobody answers for it yet. */
  const answers = async (id: string): Promise<Home | undefined> => { for (const home of homes()) if (await home.holds(id)) return home; return named(id); };
  const find = async (id: string): Promise<Home> => await answers(id) ?? homes()[0];
  /** Each open session's own ask to look again, once the homes move or somebody names its document's home. Until then it waits at the place. */
  const seekers = new Map<() => Promise<void>, string>();
  onMoved(async (id) => { await Promise.all([...seekers].map(async ([seek, of]) => { if (id === undefined || of === id) await seek(); })); });
  const homeOf = (id: string): Promise<Home> => {
    let home = settled.get(id);
    if (!home) { settled.set(id, home = find(id)); home.catch(() => { settled.delete(id); }); }
    return home;
  };
  const leave = (id: string): void => {
    const left = (standing.get(id) ?? 1) - 1;
    if (left > 0) standing.set(id, left); else { standing.delete(id); settled.delete(id); }
  };
  return {
    create: async (records, options) => {
      const home = options?.documentId === undefined ? homes()[0] : await homeOf(options.documentId), id = await home.create(records, options);
      settled.set(id, Promise.resolve(home)); wrote.set(id, home);
      return id;
    },
    open: (id: DocumentAddress): DocumentSession => {
      if (!standing.has(id)) settled.delete(id);
      standing.set(id, (standing.get(id) ?? 0) + 1);
      const homed = homedSession<Home>(id, { first: homeOf(id), answers: () => answers(id), moved: (home) => { settled.set(id, Promise.resolve(home)); },
        closed: () => { seekers.delete(homed.seek); sessions.delete(homed.session); leave(id); } });
      sessions.add(homed.session); seekers.set(homed.seek, id);
      return homed.session;
    },
    store: async (id, records) => { const home = await homeOf(id); wrote.set(id, home); await home.store(id, records); },
    deleteLocal: async (id) => { await (await homeOf(id)).deleteLocal(id); settled.delete(id); wrote.delete(id); },
    flush: async (ids) => {
      await Promise.all(settled.values());   // a store asked before this flush has reached its home once these settle
      const by = new Map<Home, DocumentAddress[]>();
      for (const id of ids ?? [...wrote.keys()] as DocumentAddress[]) { const home = wrote.get(id) ?? await homeOf(id); by.set(home, [...by.get(home) ?? [], id]); }
      // A home that left rested its own work as it closed, so nothing waits on it here.
      const stands = homes(), ends = await Promise.allSettled([...by].filter(([home]) => stands.includes(home)).map(([home, held]) => home.flush(held)));
      const failed = ends.flatMap((end) => end.status === "rejected" ? [end.reason as unknown] : []);
      if (failed.length > 0) throw new AggregateError(failed, "Accepted persistence attempts failed");
    },
    // The homes outlive any one Repo over them: whoever opened a home closes it. A Repo that leaves waits for its own sessions.
    close: async () => { for (const session of [...sessions]) session.end(); settled.clear(); standing.clear(); },
  };
}
