/**
 * rest-read — what rests of a document on this device, read once and let go.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/rest-read
 *
 * A proof, a report or a census wants a document's words, never the document held open: `repo.find` keeps every document it
 * answers, so a face that left would leave its planes behind in each reader's name. This read asks the store for its records,
 * builds the words beside the Repo, and ends its session. It asks no peer and waits on none. Whoever needs words that have not come
 * yet hears them arrive (`onceArrived`), and still holds no document.
 */
import { load } from "@automerge/automerge";
import type { LarDoc } from "./base-doc.js";
import type { DocumentAddress, DocumentBackend, DocumentRecord } from "./document-backend.js";

/** The words resting under `address`, whole or as far as they join; null where nothing rests. */
export async function readAtRest(backend: DocumentBackend, address: DocumentAddress): Promise<LarDoc | null> {
  const session = backend.open(address), records: DocumentRecord[] = [];
  try {
    for await (const event of session.events) {
      if (event.type === "records") records.push(...event.records);
      if (event.type === "failure") throw event.error;
      if (event.type === "local-load-complete") break;
    }
  } finally { await session.close(); }
  if (records.length === 0) return null;
  const bytes = new Uint8Array(records.reduce((sum, { blob }) => sum + blob.length, 0));
  let at = 0;
  for (const { blob } of records) { bytes.set(blob, at); at += blob.length; }
  return load<LarDoc>(bytes, { allowMissingChanges: true });
}

/**
 * Hear a document arrive: `look` runs over what already rests at any of `addresses`, and again at each arrival there, one run at a
 * time, until it answers true. The store's own word wakes it and nothing counts time. Answers the stop, and a store that closes stops it too.
 */
export function onceArrived(backend: DocumentBackend, addresses: readonly DocumentAddress[], look: () => Promise<boolean>, fault: (error: unknown) => void): () => void {
  let over = false, turn: Promise<void> = Promise.resolve();
  const sessions = addresses.map((address) => backend.open(address));
  const stop = (): void => { if (over) return; over = true; for (const session of sessions) void session.close(); };
  const ask = (): Promise<void> => turn = turn.then(async () => { if (!over && await look()) stop(); }).catch(fault);
  for (const session of sessions) void (async () => {
    for await (const event of session.events) {
      if (over) return;
      if (event.type === "failure") throw event.error;
      if (event.type === "records") await ask();
    }
  })().catch((error: unknown) => { if (!over) fault(error); });
  return stop;
}
