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
 * A DOCUMENT THAT MOVES TO A HOME NAMED FOR IT TAKES ITS WORDS ALONG. What somebody wrote while that home stood dark rests at the
 * home it leaves, where no later opening would look.
 *
 * A HOME ABROAD TAKES FROM THE PLACE WHAT THIS REPO SAID THERE, and nothing older: every face of the vessel writes at the place, and a
 * word another face left there would tell the far Nexus that the two share a person (`whole`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/homes-backend
 */
import { homedSession } from "./homed-session.js";
import { type DocumentAddress, type DocumentBackend, type DocumentRecord, type DocumentSession } from "@lararium/mesh/document-backend";
import { RecordSession } from "@lararium/mesh/record-session";

/** `waits` rejects while sealed files of these documents wait for room; a home that closed answers it too. */
export type Home = DocumentBackend & { holds(store: string): Promise<boolean>; waits(ids: readonly DocumentAddress[]): Promise<void> };

/** `homes` answers who stands now, first home first. A home that holds a document answers for it, those `named` names before any other, in their order; where no home holds it yet, the first named one answers. */
export function homesBackend(homes: () => readonly [Home, ...Home[]], named: (id: string) => readonly Home[] = () => [], onMoved: (hear: (id?: string) => Promise<void>) => void = () => {}, fault: (where: string, error: unknown) => void = (_where, error) => { throw error; }, whole?: (left: Home, home: Home) => boolean, stored: (id: DocumentAddress) => void = () => {}): DocumentBackend {
  const sessions = new Set<RecordSession>();
  const settled = new Map<string, Promise<Home>>(), standing = new Map<string, number>();
  /** Where each document this Repo wrote went, so its flush waits on its own acts alone. */
  const wrote = new Map<string, Home>();
  /** The first home named for a document that holds it, then any home that does, then the first named; nothing where nobody answers for it yet. */
  const answers = async (id: string): Promise<Home | undefined> => {
    const own = named(id);
    for (const home of [...own, ...homes()]) if (await home.holds(id)) return home;
    return own[0];
  };
  const find = async (id: string): Promise<Home> => await answers(id) ?? homes()[0];
  /** What this Repo wrote at the first home, by document, until its last session closes; kept only where `whole` may ask for it. */
  const said = new Map<string, DocumentRecord[]>();
  const says = (id: string, home: Home, records: readonly DocumentRecord[]): void => { if (whole && home === homes()[0]) said.set(id, [...said.get(id) ?? [], ...records]); };
  /** Each open session's own ask to look again, once the homes move or somebody names its document's home. Until then it waits at the place. */
  const seekers = new Map<() => Promise<void>, string>();
  onMoved(async (id) => { await Promise.all([...seekers].map(async ([seek, of]) => { if (id === undefined || of === id) await seek(); })); });
  /** Moves still handing their records over: a flush and a close wait for them. */
  const carrying = new Set<Promise<void>>();
  /** Hand a named home every record the document leaves behind; a home keeps one copy of a record it already holds. */
  const carry = async (id: DocumentAddress, left: Home, home: Home): Promise<void> => {
    if (!named(id).includes(home) || !homes().includes(left)) return;
    const records: DocumentRecord[] = [];
    if (whole?.(left, home) === false) { await handOver(id, home, said.get(id) ?? []); return; }
    const reading = left.open(id);
    try { for await (const event of reading.events) { if (event.type === "records") records.push(...event.records); if (event.type === "local-load-complete" || event.type === "failure") break; } }
    finally { await reading.close(); }
    await handOver(id, home, records);
  };
  const handOver = async (id: DocumentAddress, home: Home, records: readonly DocumentRecord[]): Promise<void> => {
    said.delete(id);
    if (records.length === 0) return;
    wrote.set(id, home); await home.store(id, records);
  };
  const homeOf = (id: string): Promise<Home> => {
    let home = settled.get(id);
    if (!home) { settled.set(id, home = find(id)); home.catch(() => { settled.delete(id); }); }
    return home;
  };
  /** With no session open, nobody hears this document's home move, so the act asks afresh who holds it. */
  const homeNow = (id: string): Promise<Home> => { if (!standing.has(id)) settled.delete(id); return homeOf(id); };
  const leave = (id: string): void => {
    const left = (standing.get(id) ?? 1) - 1;
    if (left > 0) standing.set(id, left); else { standing.delete(id); settled.delete(id); said.delete(id); }
  };
  return {
    create: async (records, options) => {
      // A founding the disk refused leaves nothing open: the next try asks again who stands, since that home may have gone dark.
      if (options?.documentId !== undefined && !standing.has(options.documentId)) settled.delete(options.documentId);
      const home = options?.documentId === undefined ? homes()[0] : await homeOf(options.documentId), id = await home.create(records, options);
      says(id, home, records);
      settled.set(id, Promise.resolve(home)); wrote.set(id, home);
      return id;
    },
    open: (id: DocumentAddress): DocumentSession => {
      if (!standing.has(id)) settled.delete(id);
      standing.set(id, (standing.get(id) ?? 0) + 1);
      const homed = homedSession<Home>(id, { first: homeOf(id), answers: () => answers(id), moved: (home, left) => { settled.set(id, Promise.resolve(home)); const act = carry(id, left, home).catch((error: unknown) => { fault(id, error); }).finally(() => { carrying.delete(act); }); carrying.add(act); },
        closed: () => { seekers.delete(homed.seek); sessions.delete(homed.session); leave(id); } });
      sessions.add(homed.session); seekers.set(homed.seek, id);
      return homed.session;
    },
    store: async (id, records) => {
      const asking = homeNow(id), asked = asking.then(() => {}, () => {}).finally(() => { carrying.delete(asked); });
      carrying.add(asked);
      const home = await asking; wrote.set(id, home); says(id, home, records); await home.store(id, records); stored(id);
    },
    deleteLocal: async (id) => { await (await homeNow(id)).deleteLocal(id); settled.delete(id); wrote.delete(id); },
    flush: async (ids) => {
      await Promise.all(carrying);
      await Promise.all(settled.values());   // a store asked before this flush has reached its home once these settle
      const by = new Map<Home, DocumentAddress[]>();
      for (const id of ids ?? [...wrote.keys()] as DocumentAddress[]) { const home = wrote.get(id) ?? await homeOf(id); by.set(home, [...by.get(home) ?? [], id]); }
      // A home that left ended its own work as it closed. What its store refused still waits, sealed, and reads as waiting here.
      const stands = homes(), ends = await Promise.allSettled([...by].map(([home, held]) => stands.includes(home) ? home.flush(held) : home.waits(held)));
      const failed = ends.flatMap((end) => end.status === "rejected" ? [end.reason as unknown] : []);
      if (failed.length > 0) throw new AggregateError(failed, "Accepted persistence attempts failed");
    },
    // The homes outlive any one Repo over them: whoever opened a home closes it. A Repo that leaves waits for its own sessions.
    close: async () => { await Promise.all(carrying); for (const session of [...sessions]) session.end(); settled.clear(); standing.clear(); },
  };
}
