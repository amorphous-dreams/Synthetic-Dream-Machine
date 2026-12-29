/**
 * repo-mending — a document whose store refused a write opens again once the store takes words.
 *
 * The Repo library stops a document at its first refused write, for as long as that document stays open: a later change would build on
 * one that never rested. The refused words stand whole in memory, and only a fresh opening takes local words again.
 *
 * THE NEXT WRITE OR REST ASK TRIES AGAIN; no clock does. It hands the store the very records it refused, so nothing gets written twice.
 * Where they rest, the document opens afresh from the store, and each handle taken before the fault speaks for the fresh document: its
 * readers, its writers and its listeners all follow. Where they do not, the ask answers the store's reason and nothing moves: the
 * document stays open, keeps the only copy, and still hears its peers.
 */
import { diff, getHeads, hasHeads, type Doc } from "@automerge/automerge";
import type { DocHandle, DocumentId, Repo } from "@automerge/automerge-repo";
import { BackendError, restsOrWaits, type DocumentAddress, type DocumentBackend, type RecordBatch } from "./document-backend.js";
import { mergeGuarded } from "./prototype-key-shore.js";

type Handle = DocHandle<Record<string, unknown>>;
type Callable = Record<string, (...args: unknown[]) => unknown>;

/** How a handle whose store owes words tries again: null where it owes none. */
const MENDS = new WeakMap<object, () => Promise<void> | null>();
/** The titles whose words the store never took, by Repo. */
const OWES = new WeakMap<Repo, (documentId?: string) => string[]>();
/** The documents whose words the store refused, by Repo. */
const DOCS = new WeakMap<Repo, () => string[]>();

/** Try again what this handle's store refused. Null where nothing waits; rejects with the store's reason where it still refuses. */
export const restOwed = (handle: object): Promise<void> | null => MENDS.get(handle)?.() ?? null;

/** The titles of the words a store refused and still owes, in one document or in every one this Repo holds. */
export const owedTitles = (repo: Repo, documentId?: string): string[] => OWES.get(repo)?.(documentId) ?? [];

/** The documents a store refused words of and has not taken since. */
export const owingDocuments = (repo: Repo): string[] => DOCS.get(repo)?.() ?? [];

/** Every method a handle carries, its own and its class's. */
function methodsOf(handle: object): string[] {
  const names = new Set<string>();
  for (let at: object | null = handle; at !== null && at !== Object.prototype; at = Object.getPrototypeOf(at) as object | null) {
    for (const [name, held] of Object.entries(Object.getOwnPropertyDescriptors(at))) if (name !== "constructor" && typeof held.value === "function") names.add(name);
  }
  return [...names];
}

/** Keeps what a backend refused, and gives a Repo over it the roads that try again. */
export function mendingBackend(backend: DocumentBackend, ids: { idAt(address: string): DocumentId; addressOf(id: string): DocumentAddress }): { readonly backend: DocumentBackend; mend(repo: Repo): void } {
  /** What the store refused, by document, in the order it was handed over. */
  const owed = new Map<DocumentAddress, RecordBatch[]>();
  /** A document somebody removed owes nothing. */
  const removed = (error: unknown): boolean => error instanceof BackendError && error.code === "deleted";
  const store = async (id: DocumentAddress, batch: RecordBatch): Promise<void> => {
    try { await backend.store(id, batch); }
    catch (error) {
      if (!removed(error)) owed.set(id, [...owed.get(id) ?? [], batch]);
      throw error;
    }
  };
  const noting: DocumentBackend = {
    create: (records, options) => backend.create(records, options),
    open: (id) => backend.open(id),
    store,
    flush: (docs) => backend.flush(docs),
    deleteLocal: (id) => { owed.delete(id); return backend.deleteLocal(id); },
    close: () => backend.close(),
    ...(backend.signer ? { signer: (id?: DocumentAddress) => backend.signer!(id) } : {}),
    ...(backend.handleExtensions ? { handleExtensions: backend.handleExtensions } : {}),
  };

  const mend = (repo: Repo): void => {
    /** Documents whose words rest and whose fresh opening still waits. */
    const shut = new Set<DocumentAddress>();
    const mending = new Map<DocumentAddress, Promise<void>>();
    /** The last handle of a document that closed and has no fresh one yet: it holds the memory copy. */
    const closed = new Map<DocumentAddress, Handle>();
    /** Whoever holds a handle that closed asks its successor. */
    const next = new WeakMap<object, Handle>();
    const latest = (handle: Handle): Handle => { let at = handle; for (let to = next.get(at); to; to = next.get(at)) at = to; return at; };
    const letGo = repo.removeFromCache.bind(repo), flush = repo.flush.bind(repo), shutdown = repo.shutdown.bind(repo);
    /** Documents on their way out: the library flushes each as it goes, and that flush tries nothing again. */
    const leaving = new Set<DocumentAddress>();
    const evict = (documentId: DocumentId): Promise<void> => { const id = ids.addressOf(documentId); leaving.add(id); return restsOrWaits(letGo(documentId)).finally(() => { leaving.delete(id); }); };

    /** Hand the store what it refused. A batch leaves the list only once it rests. */
    const pour = async (id: DocumentAddress): Promise<void> => {
      for (let batches = owed.get(id); batches?.length; batches = owed.get(id)) {
        try { await backend.store(id, batches[0]!); }
        catch (error) { if (!removed(error)) throw error; owed.delete(id); return; }
        const left = (owed.get(id) ?? []).filter((batch) => batch !== batches![0]);
        if (left.length > 0) owed.set(id, left); else owed.delete(id);
      }
    };
    const reopen = async (id: DocumentAddress): Promise<void> => {
      await pour(id);
      const documentId = ids.idAt(id), old = repo.handles[documentId] as Handle | undefined ?? closed.get(id);
      if (!old) { shut.delete(id); return; }
      shut.add(id); closed.set(id, old);
      await evict(documentId).catch(() => {});   // the stopped document repeats its first refusal here; its words rest already
      await pour(id);                            // a write still on its way when the first pour ended
      const fresh = await repo.find<Record<string, unknown>>(documentId) as Handle;
      if (fresh === old) throw new Error(`the document ${documentId} did not close, so it opens on the next ask`);
      const before = old.doc()!, was = getHeads(before);
      const merged = hasHeads(fresh.doc()!, was) ? Promise.resolve() : mergeGuarded(fresh, old, "a faulted document opens again");
      follow(old, fresh, before, was);
      closed.delete(id); shut.delete(id);
      await merged;
    };
    /** Every reader, writer and listener of `old` turns to `fresh`, and hears what `fresh` holds beyond it. */
    const follow = (old: Handle, fresh: Handle, before: Doc<Record<string, unknown>>, was: string[]): void => {
      for (const event of old.eventNames()) for (const hear of old.listeners(event as "change")) { fresh.on(event as "change", hear); old.off(event as "change", hear); }
      next.set(old, fresh);
      const speaks = old as unknown as Callable;
      for (const name of methodsOf(old)) speaks[name] = (...args) => (latest(fresh) as unknown as Callable)[name]!(...args);
      const doc = fresh.doc()!, now = getHeads(doc);
      if (hasHeads(before, now)) return;
      fresh.emit("heads-changed", { handle: fresh, doc });
      fresh.emit("change", { handle: fresh, doc, patches: diff(doc, was, now), scopeReplaced: false, patchInfo: { before, after: doc, source: "merge" } } as never);
    };

    const tryAgain = (id: DocumentAddress): Promise<void> | null => {
      const under = mending.get(id);
      if (under) return under;
      if (!owed.has(id) && !shut.has(id)) return null;
      const run = reopen(id).finally(() => { mending.delete(id); });
      run.catch(() => {});   // every asker awaits it and answers for itself
      mending.set(id, run);
      return run;
    };

    repo.on("document", ({ handle: opened }) => {
      const handle = opened as unknown as Handle, id = ids.addressOf(handle.documentId), acts = handle as unknown as Callable;
      MENDS.set(handle, () => tryAgain(id));
      for (const name of ["change", "changeAt", "merge"]) {
        const act = acts[name]!.bind(handle);
        acts[name] = (...asked) => {
          const args = name === "merge" ? [latest(asked[0] as Handle)] : asked, again = tryAgain(id);
          if (again === null) return act(...args);
          const done = again.then(() => (latest(handle) as unknown as Callable)[name]!(...args));
          done.catch(() => {});   // the library quiets a refused write nobody awaits, and so does this road
          return done;
        };
      }
    });

    const reasons = (ends: readonly PromiseSettledResult<unknown>[]): unknown[] => ends.flatMap((end) => end.status === "rejected" ? [end.reason as unknown] : []);
    repo.flush = (asked) => {
      if (owed.size + shut.size + mending.size === 0 || asked?.length === 1 && leaving.has(ids.addressOf(asked[0]!))) return flush(asked);
      return (async () => {
        const all = asked?.map((id) => ids.addressOf(id)) ?? [...new Set([...owed.keys(), ...shut, ...mending.keys()])];
        const failed = reasons(await Promise.allSettled(all.map((id) => tryAgain(id))));
        const still = (id: DocumentAddress): boolean => owed.has(id) || shut.has(id);
        // A document that still owes would only repeat its first refusal; its reason of today answers.
        failed.push(...reasons(await Promise.allSettled([flush(asked?.filter((id) => !still(ids.addressOf(id))))])));
        if (failed.length > 0) throw new AggregateError(failed, "Repo flush failed");
      })();
    };
    // A document that still owes words stays: its memory holds their only copy.
    repo.removeFromCache = (id) => { const again = tryAgain(ids.addressOf(id)); return again === null ? evict(id) : again.then(() => evict(id)); };
    const titles = (documentId?: string): string[] => {
      const out = new Set<string>();
      for (const id of documentId === undefined ? [...owed.keys()] : [ids.addressOf(documentId)]) {
        const commits = (owed.get(id) ?? []).flat().flatMap((record) => record.kind === "commit" ? [record] : []);
        const doc = (repo.handles[ids.idAt(id)] as Handle | undefined ?? closed.get(id))?.doc();
        if (!doc || commits.length === 0) continue;
        const own = new Set<string>(commits.map((one) => one.id)), parents = new Set<string>(commits.flatMap((one) => [...one.parents]));
        const from = [...parents].filter((one) => !own.has(one)), to = [...own].filter((one) => !parents.has(one));
        if (hasHeads(doc, [...from, ...to])) for (const { path } of diff(doc, from, to)) if (path[0] === "tiddlers" && typeof path[1] === "string") out.add(path[1]);
      }
      return [...out];
    };
    let down: Promise<void> | null = null;
    repo.shutdown = () => down ??= owed.size === 0 ? shutdown() : (async () => {
      await Promise.allSettled([...owed.keys()].map(pour));
      const lost = titles();
      if (owed.size > 0) console.error(`[repo] the store took no word for ${owed.size} document(s), and this Repo leaves with them unsaved: ${lost.length > 0 ? lost.map((title) => JSON.stringify(title)).join(", ") : [...owed.keys()].map(ids.idAt).join(", ")}`);
      await shutdown();
    })();
    OWES.set(repo, titles);
    DOCS.set(repo, () => [...owed.keys()].map(ids.idAt));
  };
  return { backend: noting, mend };
}
