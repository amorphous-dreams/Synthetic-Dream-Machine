/**
 * homed-session: one open document whose home may still arrive, or leave and come back.
 *
 * A document asked for before its home lights reads at the first home, which holds nothing. Once a home answers for it, the session
 * leaves the first and reads there, so whoever waits hears the document and never learns that it moved.
 *
 * A HOME THAT LEAVES CLOSES NO DOCUMENT. A face goes dark and its home's reading ends; the session stays open, and reads on once a home
 * answers for the document again. A word written meanwhile meets the store's refusal, and rests at the next ask after that.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/homed-session
 */
import { BackendError, type DocumentAddress, type DocumentBackend, type DocumentSession } from "@lararium/mesh/document-backend";
import { RecordSession } from "@lararium/mesh/record-session";

export interface HomedSessionPorts<H extends DocumentBackend> {
  /** The home the document opens at. */
  readonly first: Promise<H>;
  /** The home that answers for it now, or nothing. */
  readonly answers: () => Promise<H | undefined>;
  /** The session leaves one home and reads at another from here on. */
  readonly moved: (home: H, left: H) => void;
  readonly closed: () => void;
}
export interface HomedSession { readonly session: RecordSession; /** Look again; answers once a new home's own copy has loaded. */ seek(): Promise<void> }

export function homedSession<H extends DocumentBackend>(id: DocumentAddress, ports: HomedSessionPorts<H>): HomedSession {
  let at: H | null = null, inner: DocumentSession | null = null, over = false;
  const session = new RecordSession(() => { if (over) return; over = true; ports.closed(); void inner?.close(); });
  const fell = (cause: unknown): void => session.end({ type: "failure", sequence: 0, error: new BackendError("open", "io", "No home answered for this document", false, { cause }) });
  const read = async (home: H, loaded: () => void = () => {}): Promise<void> => {
    if (over) return loaded();
    const mine = home.open(id);
    at = home; inner = mine;
    try {
      for await (const event of mine.events) {
        if (inner !== mine) return;
        if (event.type === "failure" || event.type === "deleted") { session.end(event); return; }
        if (event.type !== "extension") session.push(event);
        if (event.type === "local-load-complete") loaded();
      }
      // The home left with this session still open: the document waits here for the next home that answers for it.
    } finally { loaded(); }
  };
  void ports.first.then((home) => read(home)).catch(fell);
  return { session, seek: async () => {
    const stood = at, home = stood && await ports.answers();
    if (over || !home || home === stood || at !== stood) return;
    const left = inner;
    ports.moved(home, stood);
    await new Promise<void>((loaded) => { read(home, loaded).catch(fell); void left?.close(); });
  } };
}
