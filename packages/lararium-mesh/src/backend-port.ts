/**
 * backend-port — a wiki's worker keeps its documents through a port, and the vessel's one backend rests, seals and syncs them.
 *
 * The worker's Repo stands over `portBackend`; the vessel answers it with `serveBackend` over the backend it already holds. So a
 * worker holds no key, no store and no peer, and two workers over one document hear each other's changes from the one backend.
 *
 * THE VESSEL DECIDES WHAT A PORT REACHES. `may` answers for every act before the backend hears of it, from memory and at once, so
 * acts keep the order they were sent in.
 *
 * A PORT THAT CLOSES ENDS ITS OWN PART: the vessel shuts what that worker had open, and the worker's waiting acts refuse `closed`.
 * Nobody else's session moves.
 */
import { BackendError, WordsWait, onlyWaits, sedimentreeId, type BackendOperation, type RecordBatch, type DocumentBackend, type DocumentEvent, type DocumentAddress } from "./document-backend.js";
import { RecordSession } from "./record-session.js";

/** What an act asks of the vessel. `create` names one only where its address stands computed already. */
export type PortAct = "create" | "open" | "store" | "flush" | "delete";
type Said = { readonly operation: BackendOperation; readonly code: BackendError["code"] | "waits"; readonly message: string };
export type Ask = { readonly docs: "ask"; readonly n: number; readonly act: PortAct | "shut"; readonly id?: string; readonly ids?: readonly string[]; readonly records?: RecordBatch };
type Answer = { readonly docs: "answer"; readonly n: number; readonly id?: string; readonly fault?: Said };
type Heard = { readonly docs: "event"; readonly n: number; readonly event: DocumentEvent | { readonly type: "failure"; readonly sequence: number; readonly fault: Said } };

const waitOf = (error: unknown): string => error instanceof WordsWait ? error.why : waitOf(error instanceof AggregateError ? error.errors[0] : (error as Error).cause);
const said = (operation: BackendOperation, error: unknown): Said => onlyWaits(error) ? { operation, code: "waits", message: waitOf(error) } : error instanceof BackendError
  ? { operation: error.operation, code: error.code, message: error.message } : { operation, code: "io", message: error instanceof Error ? error.message : String(error) };
const spoken = (fault: Said): Error => fault.code === "waits" ? new WordsWait(fault.message) : new BackendError(fault.operation, fault.code, fault.message);

/** Whether one arrival reads as an ask. A worker runs code the vessel never wrote, so nothing here trusts a shape. */
export function readsAsAsk(raw: unknown): raw is Ask {
  const at = raw as Partial<Ask> | null;
  return typeof at === "object" && at !== null && at.docs === "ask" && Number.isSafeInteger(at.n) && typeof at.act === "string"
    && ["create", "open", "store", "flush", "delete", "shut"].includes(at.act)
    && (at.id === undefined ? ["create", "flush", "shut"].includes(at.act) : typeof at.id === "string")
    && (at.ids === undefined || Array.isArray(at.ids) && at.ids.every((id) => typeof id === "string"))
    && (at.act !== "create" && at.act !== "store" || Array.isArray(at.records));
}

/** Answer one worker's asks over the vessel's backend. Answers its stop. */
export function serveBackend(backend: DocumentBackend, port: MessagePort, may: (act: PortAct, id: string | null) => boolean): () => void {
  const open = new Map<number, { close(): Promise<void> }>();
  const post = (message: Answer | Heard): void => { port.postMessage(message); };
  /** A document this worker made stays in its reach, whatever `may` knew before it stood. */
  const made = new Set<string>();
  /** Every document this worker used, so its flush waits on its own acts alone. */
  const used = new Set<DocumentAddress>();
  const reaches = (act: PortAct, id: string): DocumentAddress => {
    if (!made.has(id) && !may(act, id)) throw new BackendError(act, "unsupported", `this port does not reach ${id}`);
    const at = sedimentreeId(id);
    used.add(at);
    return at;
  };
  const run = async (ask: Ask): Promise<string | undefined> => {
    switch (ask.act) {
      case "create": {
        if (!may("create", ask.id ?? null)) throw new BackendError("create", "unsupported", "this port makes no document");
        const id = await backend.create(ask.records!, ask.id === undefined ? {} : { documentId: sedimentreeId(ask.id) });
        made.add(id);
        return id;
      }
      case "store": await backend.store(reaches("store", ask.id!), ask.records!); return undefined;
      case "delete": await backend.deleteLocal(reaches("delete", ask.id!)); return undefined;
      case "flush": await backend.flush(ask.ids?.map((id) => reaches("flush", id)) ?? [...used]); return undefined;
      case "shut": await open.get(ask.n)?.close(); open.delete(ask.n); return undefined;
      case "open": {
        if (open.has(ask.n)) throw new BackendError("open", "conflict", "this session already stands");
        const session = backend.open(reaches("open", ask.id!));
        open.set(ask.n, session);
        for await (const event of session.events) {
          if (event.type === "extension") continue;
          post({ docs: "event", n: ask.n, event: event.type === "failure" ? { type: "failure", sequence: event.sequence, fault: said("open", event.error) } : event });
        }
        open.delete(ask.n);
        return undefined;
      }
    }
  };
  const hear = ({ data }: MessageEvent): void => {
    if (!readsAsAsk(data)) return;
    run(data).then((id) => { post({ docs: "answer", n: data.n, ...(id === undefined ? {} : { id }) }); },
      (error: unknown) => { post({ docs: "answer", n: data.n, fault: said(data.act === "shut" ? "close" : data.act, error) }); });
  };
  const stop = (): void => {
    port.removeEventListener("message", hear); port.removeEventListener("close", stop);
    for (const session of open.values()) void session.close();
    open.clear();
  };
  port.addEventListener("message", hear); port.addEventListener("close", stop);
  port.start();
  return stop;
}

/** The worker's side: a Repo's backend whose every act runs at the vessel. */
export function portBackend(port: MessagePort): DocumentBackend {
  const waiting = new Map<number, { done(id: string | undefined): void; refuse(error: Error): void }>();
  const sessions = new Map<number, RecordSession>();
  let next = 0, closed = false;
  const shutdown = (): void => {
    if (closed) return;
    closed = true;
    port.removeEventListener("message", hear); port.removeEventListener("close", shutdown);
    for (const session of [...sessions.values()]) session.end();
    for (const { refuse } of waiting.values()) refuse(new BackendError("close", "closed", "The vessel's port closed"));
    waiting.clear();
  };
  const hear = ({ data }: MessageEvent): void => {
    const word = data as Answer | Heard | null;
    if (word?.docs === "event") {
      const session = sessions.get(word.n), { event } = word;
      if (!session) return;
      if (event.type === "failure") session.end({ type: "failure", sequence: event.sequence, error: "fault" in event ? spoken(event.fault) as BackendError : event.error });
      else if (event.type === "deleted") session.end(event);
      else session.push(event);
    } else if (word?.docs === "answer") {
      const held = waiting.get(word.n);
      waiting.delete(word.n);
      if (word.fault) held?.refuse(spoken(word.fault)); else held?.done(word.id);
    }
  };
  const ask = (act: PortAct, rest: Partial<Ask>, n = next++): Promise<string | undefined> => new Promise((done, refuse) => {
    if (closed) { refuse(new BackendError(act, "closed", "The vessel's port closed")); return; }
    waiting.set(n, { done, refuse });
    port.postMessage({ docs: "ask", n, act, ...rest } satisfies Ask);
  });
  port.addEventListener("message", hear); port.addEventListener("close", shutdown);
  port.start();
  return {
    create: async (records, options = {}) => {
      return sedimentreeId((await ask("create", { records, ...(options.documentId === undefined ? {} : { id: options.documentId }) }))!);
    },
    open: (id) => {
      const n = next++;
      const session = new RecordSession(() => { if (sessions.delete(n) && !closed) port.postMessage({ docs: "ask", n, act: "shut" } satisfies Ask); });
      sessions.set(n, session);
      // The vessel answers an opening once its session ends; a refusal ends this one by name.
      ask("open", { id }, n).then(() => { session.end(); }, (error: BackendError) => { session.end({ type: "failure", sequence: 0, error }); });
      return session;
    },
    store: async (id, records) => { await ask("store", { id, records }); },
    flush: async (ids) => { await ask("flush", ids ? { ids } : {}); },
    deleteLocal: async (id) => { await ask("delete", { id }); },
    close: async () => { shutdown(); },
  };
}
