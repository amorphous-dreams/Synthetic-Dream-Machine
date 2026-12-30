/**
 * sealed-overflow — SEALED FILES THE FULL DATABASE REFUSED, resting in the origin's `localStorage`, whose room counts apart.
 *
 * The vessel worker holds the files and reaches no `localStorage`; the page that built the worker does. So the worker asks that page over
 * a port of its own (`overflowOver`), and the page answers from its storage (`serveOverflow`). It happens at the refusal, never as
 * a tab closes: a closing tab waits for no worker.
 *
 * WHAT AN ENTRY SHOWS: `lares:sealed:<database>/<shelf>/<store>/<file>`, the names the database itself already shows, and a file as sealed
 * as it rests there. No face, no title, and nothing that joins two faces. The one hive that holds a database's lock writes its entries, and
 * one file keeps one key, so a file handed over twice stays one entry.
 */
import type { HiveOverflow } from "@lararium/keyhive/hive-waits";

const PREFIX = "lares:sealed:";
type Ask = { readonly id: number; readonly hive: string } & ({ readonly t: "read" } | { readonly t: "keep"; readonly path: string; readonly text: string } | { readonly t: "drop"; readonly path: string });
interface Answer { readonly id: number; readonly entries?: readonly (readonly [string, string])[]; readonly why?: string }
type Port = Pick<MessagePort, "postMessage" | "addEventListener" | "start">;

/** THE PAGE'S HALF. `storage` reads through a call: a browser that withholds it throws at the read, and the worker hears why. */
export function serveOverflow(port: Port, storage: () => Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">): void {
  port.addEventListener("message", (event) => {
    const ask = event.data as Ask, at = `${PREFIX}${ask.hive}/`;
    const answer = (said: Omit<Answer, "id">): void => { port.postMessage({ id: ask.id, ...said } satisfies Answer); };
    try {
      const store = storage();
      if (ask.t === "keep") store.setItem(at + ask.path, ask.text);
      else if (ask.t === "drop") store.removeItem(at + ask.path);
      else {
        const keys = Array.from({ length: store.length }, (_, i) => store.key(i)).filter((key): key is string => key?.startsWith(at) === true);
        answer({ entries: keys.map((key) => [key.slice(at.length), store.getItem(key) ?? ""] as const) });
        return;
      }
      answer({});
    } catch (error) { answer({ why: error instanceof Error ? `${error.name}: ${error.message}` : String(error) }); }
  });
  port.start();
}

/** THE WORKER'S HALF: the place `hive-waits` seats. */
export function overflowOver(port: Port): HiveOverflow {
  const asked = new Map<number, (answer: Answer) => void>();
  let last = 0;
  port.addEventListener("message", (event) => { const answer = event.data as Answer; asked.get(answer.id)?.(answer); asked.delete(answer.id); });
  port.start();
  const ask = (make: (id: number) => Ask): Promise<Answer> => new Promise((ok, no) => {
    const id = ++last;
    asked.set(id, (answer) => { if (answer.why === undefined) ok(answer); else no(new Error(answer.why)); });
    port.postMessage(make(id));
  });
  return {
    read: async (hive) => (await ask((id) => ({ id, hive, t: "read" }))).entries ?? [],
    keep: async (hive, path, text) => { await ask((id) => ({ id, hive, t: "keep", path, text })); },
    drop: async (hive, path) => { await ask((id) => ({ id, hive, t: "drop", path })); },
  };
}
