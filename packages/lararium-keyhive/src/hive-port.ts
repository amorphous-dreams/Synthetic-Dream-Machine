/**
 * hive-port — an island asks its face's hive through a port, and the hive stays with the vessel.
 *
 * One hive stands per face, in the vessel, beside the archive it rests in. The face's daemon island seats, unseats and reads
 * powers there, so it holds no key and no copy of one. A door speaks to exactly one hive: no ask on it names a face, and none can.
 *
 * ONE ISLAND SERVES EVERY FACE LIT HERE, so it asks for each face's door by key (`serveHives`, `hivesOverPort`) and gets that
 * hive's own port back. A face that stands dark has no door, and the doors handed out for it close when it goes dark.
 *
 * THE SAME DOOR SIGNS AS THE FACE, by named act alone (`enacts`, `face-acts`): the island hands over a record and gets the signature
 * back, and no key crosses. The place shows no face, so its door signs nothing.
 *
 * NEWS FOLLOWS EACH ACT THAT MOVED A SEAT, before the act answers, so every linked peer hears of it.
 *
 * THE ISLAND HEARS "SEATS MOVED" whenever its face's hive rested a moved key or seat, whoever moved it: an act on this port,
 * another island's act, or news a peer sent. A seat that lands after the catalog named its layer opens the layer on that word.
 *
 * THE FIRST WORD ON THE PORT NAMES THE HIVE, so an island holds a door only once a hive stands behind it.
 *
 * A CHECK CROSSES AS A QUESTION, since no port carries a function. News that must land on a reading still true (`hear`, with its `stands`)
 * gets asked about here, at its turn in the hive, right before the change: the island runs its own check and says yes or no. A
 * port that closes meanwhile answers no, so no hive waits on an island that left.
 *
 * A PORT THAT CLOSES REFUSES WHAT WAITED ON IT. The hive may still finish that act; the caller reads the seats again.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/hive-port
 */
import type { Hive } from "./hive.js";
import type { HiveBackend } from "./hive-backend.js";
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import { layerFeeds, type LayerFeeds } from "@lararium/mesh/layer-feed";
import type { FaceActs } from "@lararium/mesh/named-act";

/** What an island may ask of its face's hive. Sealing, opening and minting a store stay with the vessel's backend. */
export type HiveDoor = Pick<Hive, "id" | "card" | "meet" | "knows" | "circleBorn" | "seat" | "unseat" | "power" | "seats" | "eventsFor" | "hear"> & FaceActs & {
  /** Every lock that guards a document, named by the id its url writes. */
  locks(documentId: string): ReturnType<HiveBackend["locks"]>;
  /** Whether this hive may read that document. */
  holds(documentId: string): Promise<boolean>;
  /** A document no home holds yet begins in this one. Whoever begins it says so, and waits, before it opens. */
  begins(documentId: string): Promise<void>;
  /** A share handed these locks over for a document another face began, as this face's catalog names them. Said again at each start. */
  handed(documentId: string, locks: readonly string[]): Promise<void>;
  /** Feed one layer this home keeps from another, sealed record by sealed record (`layer-feed`): no word opens on the way. It lasts while this door stands. */
  feeds(out: string, on: string): Promise<void>;
  /** Stop every feed this door began out of a layer. */
  unfeeds(out: string): Promise<void>;
  /** Hear each time this hive's keys or seats moved. Answers the stop. It asks the vessel nothing. */
  onSeatsMoved(hear: () => void): () => void;
};
/** One home as the vessel hands it to a port: the hive, the backend that knows which locks guard a document, says which it can read, and tells the peers, and whoever answers the face's named acts (none for the place). */
export interface PortHome { readonly hive: Omit<HiveDoor, "locks" | "holds" | "begins" | "handed" | "enacts" | "feeds" | "unfeeds" | "onSeatsMoved"> & Pick<Hive, "onMoved">; readonly backend: Pick<HiveBackend, "locks" | "holds" | "news" | "handed"> & Partial<Pick<HiveBackend, "open" | "store">>; readonly acts: FaceActs | null }
type HiveAct = Exclude<keyof HiveDoor, "id" | "onSeatsMoved">;
const ACTS: ReadonlySet<string> = new Set<HiveAct>(["card", "meet", "knows", "circleBorn", "seat", "unseat", "power", "seats", "eventsFor", "hear", "locks", "holds", "begins", "handed", "enacts", "feeds", "unfeeds"]);

type Ask = { readonly hive: "ask"; readonly n: number; readonly act: HiveAct; readonly args: readonly unknown[]; readonly checks?: boolean };
type Stands = { readonly hive: "stands"; readonly id: string };
type Moved = { readonly hive: "moved" };
type StillAsk = { readonly hive: "still?"; readonly n: number };
type StillAnswer = { readonly hive: "still"; readonly n: number; readonly yes: boolean };
type Answer = { readonly hive: "answer"; readonly n: number; readonly value?: unknown; readonly fault?: string };

/** The hive refused, or its port closed. */
export class HivePortRefused extends Error { override readonly name = "HivePortRefused"; }

const readsAsAsk = (raw: unknown): raw is Ask => {
  const at = raw as Partial<Ask> | null;
  return typeof at === "object" && at !== null && at.hive === "ask" && Number.isSafeInteger(at.n) && typeof at.act === "string" && ACTS.has(at.act) && Array.isArray(at.args);
};

/** Answer one island's asks from one face's hive. Answers its stop. */
export function serveHive({ hive, backend, acts }: PortHome, port: MessagePort, begins: (documentId: string) => void | Promise<void>): () => void {
  const checks = new Map<number, { done(): void; refuse(error: Error): void }>();
  let left = false, feeding: LayerFeeds | null = null;
  const still = (n: number) => (): Promise<void> => new Promise((done, refuse) => {
    if (left) { refuse(new HivePortRefused("hive-port-closed: the island left before its check")); return; }
    checks.set(n, { done, refuse });
    port.postMessage({ hive: "still?", n } satisfies StillAsk);
  });
  const run = async ({ act, args, n, checks: checked }: Ask): Promise<unknown> => {
    if (act === "enacts") {
      if (!acts) throw new HivePortRefused("face-act-unheld: this home shows no face, so nothing here signs as one");
      return acts.enacts(args[0] as Parameters<FaceActs["enacts"]>[0]);
    }
    if (act === "locks") return backend.locks(addressOfDocument(args[0] as string));
    if (act === "holds") return backend.holds(addressOfDocument(args[0] as string));
    if (act === "begins") { await begins(args[0] as string); return undefined; }
    if (act === "handed") { await backend.handed(addressOfDocument(args[0] as string), args[1] as readonly string[]); return undefined; }
    if (act === "feeds") {
      const { open, store } = backend;
      if (!open || !store) throw new HivePortRefused("hive-feeds-nothing: no sealed store stands behind this door");
      feeding ??= layerFeeds({ open: open.bind(backend), store: store.bind(backend) }, (_out, _on, error) => { if (error !== null) console.warn(`[wikis] a gathered layer waits for the next meeting: ${String(error)}`); });
      await feeding.feed(args[0] as string, args[1] as string); return undefined;
    }
    if (act === "unfeeds") { feeding?.stop(args[0] as string); return undefined; }
    const value = await (hive[act] as (...given: unknown[]) => Promise<unknown>).apply(hive, checked === true && act === "hear" ? [args[0], still(n)] : [...args]);
    await backend.news();
    return value;
  };
  const hear = ({ data }: MessageEvent): void => {
    const said = data as Partial<StillAnswer> | null;
    if (said?.hive === "still" && typeof said.n === "number") {
      const held = checks.get(said.n);
      checks.delete(said.n);
      if (said.yes === true) held?.done(); else held?.refuse(new HivePortRefused("hive-check-refused: what the island read no longer stands"));
      return;
    }
    if (!readsAsAsk(data)) return;
    const { n } = data;
    run(data).then((value) => { port.postMessage({ hive: "answer", n, value } satisfies Answer); },
      (error: unknown) => { port.postMessage({ hive: "answer", n, fault: error instanceof Error ? error.message : String(error) } satisfies Answer); });
  };
  const unmoved = hive.onMoved(() => { port.postMessage({ hive: "moved" } satisfies Moved); });
  const stop = (): void => {
    left = true;
    for (const { refuse } of checks.values()) refuse(new HivePortRefused("hive-port-closed: the island left before its check"));
    checks.clear(); feeding?.close();
    unmoved(); port.removeEventListener("message", hear); port.removeEventListener("close", stop);
  };
  port.addEventListener("message", hear); port.addEventListener("close", stop);
  port.start();
  port.postMessage({ hive: "stands", id: hive.id } satisfies Stands);
  return stop;
}

/** The island's side: its face's hive, every act run at the vessel. Answers once the hive names itself; its id never changes. */
export async function hiveOverPort(port: MessagePort): Promise<HiveDoor> {
  const waiting = new Map<number, { done(value: unknown): void; refuse(error: Error): void }>();
  /** Each check a `hear` left here, and what it threw: the caller meets its own error, never the port's word for it. */
  const checks = new Map<number, { readonly stands: () => void | Promise<void>; fell?: { readonly error: unknown } }>();
  let next = 0, closed = false;
  const movedHearers = new Set<() => void>();
  let named!: { done(id: string): void; refuse(error: Error): void };
  const naming = new Promise<string>((done, refuse) => { named = { done, refuse }; });
  const shut = (): void => {
    closed = true;
    movedHearers.clear();
    port.removeEventListener("message", hear); port.removeEventListener("close", shut);
    named.refuse(new HivePortRefused("hive-port-closed: the vessel's port closed before its hive named itself"));
    for (const { refuse } of waiting.values()) refuse(new HivePortRefused("hive-port-closed: the vessel's port closed before it answered"));
    waiting.clear(); checks.clear();
  };
  const check = async (n: number): Promise<void> => {
    const held = checks.get(n);
    let yes = held !== undefined;
    try { await held?.stands(); } catch (error) { yes = false; held!.fell = { error }; }
    port.postMessage({ hive: "still", n, yes } satisfies StillAnswer);
  };
  const hear = ({ data }: MessageEvent): void => {
    const word = data as Partial<Answer> | Partial<Stands> | Partial<Moved> | Partial<StillAsk> | null;
    if (word?.hive === "still?" && typeof word.n === "number") { void check(word.n); return; }
    if (word?.hive === "stands") { if (typeof word.id === "string") named.done(word.id); return; }
    if (word?.hive === "moved") { for (const told of [...movedHearers]) told(); return; }
    if (word?.hive !== "answer" || typeof word.n !== "number") return;
    const held = waiting.get(word.n);
    const fell = checks.get(word.n)?.fell;
    waiting.delete(word.n); checks.delete(word.n);
    if (word.fault !== undefined) held?.refuse(fell ? fell.error as Error : new HivePortRefused(word.fault)); else held?.done(word.value);
  };
  const post = (act: HiveAct, args: readonly unknown[], stands?: () => void | Promise<void>): Promise<unknown> => new Promise((done, refuse) => {
    if (closed) { refuse(new HivePortRefused("hive-port-closed: the vessel's port closed")); return; }
    const n = next++;
    waiting.set(n, { done, refuse });
    if (stands) checks.set(n, { stands });
    port.postMessage({ hive: "ask", n, act, args, ...(stands ? { checks: true } : {}) } satisfies Ask);
  });
  const ask = <A extends HiveAct>(act: A) => (...args: Parameters<HiveDoor[A]>): ReturnType<HiveDoor[A]> => post(act, args) as ReturnType<HiveDoor[A]>;
  port.addEventListener("message", hear); port.addEventListener("close", shut);
  port.start();
  const id = await naming;
  return {
    id, card: ask("card"), meet: ask("meet"), knows: ask("knows"), circleBorn: ask("circleBorn"), seat: ask("seat"), unseat: ask("unseat"),
    power: ask("power"), seats: ask("seats"), eventsFor: ask("eventsFor"), hear: (events, stands) => post("hear", [events], stands) as Promise<number>, locks: ask("locks"), holds: ask("holds"), begins: ask("begins"), handed: ask("handed"), feeds: ask("feeds"), unfeeds: ask("unfeeds"), enacts: ask("enacts"),
    onSeatsMoved: (told) => { movedHearers.add(told); return () => { movedHearers.delete(told); }; },
  };
}

/** The homes a vessel hands doors to: each lit face's by its key, and the place's own. */
export interface PortHomes {
  readonly place: PortHome;
  face(key: string): PortHome | null;
  /** Name whose a document is before its first word: a lit face's by its key, or the place's own. */
  begins(documentId: string, key: string | null): void | Promise<void>;
  /** Hear each face as it goes dark, before its hive closes. Answers the stop. */
  onDark(hear: (key: string) => void): () => void;
}
type DoorAsk = { readonly hives: "door"; readonly n: number; readonly key: string | null };
type DoorAnswer = { readonly hives: "door"; readonly n: number; readonly port: MessagePort | null };

/** Hand one island a door to each hive it names. A face that goes dark closes the doors handed out for it. Answers the stop, which closes them all. */
export function serveHives(homes: PortHomes, port: MessagePort): () => void {
  const doors = new Map<string | null, Set<() => void>>();
  const darken = (key: string | null): void => { for (const shut of doors.get(key) ?? []) shut(); doors.delete(key); };
  const hear = ({ data }: MessageEvent): void => {
    const ask = data as Partial<DoorAsk> | null;
    if (ask?.hives !== "door" || typeof ask.n !== "number" || !(ask.key === null || typeof ask.key === "string")) return;
    const { n, key } = ask as DoorAsk;
    const home = key === null ? homes.place : homes.face(key);
    if (!home) { port.postMessage({ hives: "door", n, port: null } satisfies DoorAnswer); return; }
    const { port1, port2 } = new MessageChannel();
    const unserve = serveHive(home, port1, (documentId) => homes.begins(documentId, key));
    doors.set(key, (doors.get(key) ?? new Set()).add(() => { unserve(); port1.close(); }));
    port.postMessage({ hives: "door", n, port: port2 } satisfies DoorAnswer, [port2]);
  };
  const stop = (): void => {
    port.removeEventListener("message", hear); port.removeEventListener("close", stop);
    unhear();
    for (const key of [...doors.keys()]) darken(key);
  };
  const unhear = homes.onDark(darken);
  port.addEventListener("message", hear); port.addEventListener("close", stop);
  port.start();
  return stop;
}

/** The island's side: one standing door to each lit face's hive by its key, or to the place's with `null`. A dark face refuses `hive-dark`; a door that closed gets asked for again. */
export function hivesOverPort(port: MessagePort): (key: string | null) => Promise<HiveDoor> {
  const waiting = new Map<number, { done(door: MessagePort): void; refuse(error: Error): void }>();
  const doors = new Map<string | null, Promise<HiveDoor>>();
  let next = 0, closed = false;
  port.addEventListener("message", ({ data }: MessageEvent) => {
    const word = data as Partial<DoorAnswer> | null;
    if (word?.hives !== "door" || typeof word.n !== "number") return;
    const held = waiting.get(word.n);
    waiting.delete(word.n);
    if (word.port) held?.done(word.port); else held?.refuse(new HivePortRefused("hive-dark: no hive of that face stands lit in this vessel"));
  });
  port.addEventListener("close", () => {
    closed = true;
    for (const { refuse } of waiting.values()) refuse(new HivePortRefused("hive-port-closed: the vessel's port closed before it handed a door"));
    waiting.clear();
  });
  port.start();
  const open = (key: string | null, leaves: () => void): Promise<HiveDoor> => new Promise<HiveDoor>((done, refuse) => {
    if (closed) { refuse(new HivePortRefused("hive-port-closed: the vessel's port closed")); return; }
    const n = next++;
    waiting.set(n, { done: (door) => { door.addEventListener("close", leaves); done(hiveOverPort(door)); }, refuse });
    port.postMessage({ hives: "door", n, key } satisfies DoorAsk);
  });
  return (key) => {
    const standing = doors.get(key);
    if (standing) return standing;
    const leaves = (): void => { if (doors.get(key) === door) doors.delete(key); };
    const door = open(key, leaves);
    doors.set(key, door);
    door.catch(leaves);
    return door;
  };
}
