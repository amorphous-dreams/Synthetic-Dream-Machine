/**
 * hive-port — an island asks its face's hive through a port, and the hive stays with the vessel.
 *
 * One hive stands per face, in the vessel, beside the archive it rests in. The face's daemon island seats, unseats and reads
 * powers there, so it holds no key and no copy of one. The vessel wires a port to exactly one face's hive: no ask names a face,
 * and none can.
 *
 * NEWS FOLLOWS EACH ACT THAT MOVED A SEAT, before the act answers, so every linked peer hears of it.
 *
 * THE FIRST WORD ON THE PORT NAMES THE HIVE, so an island holds a door only once a hive stands behind it.
 *
 * A PORT THAT CLOSES REFUSES WHAT WAITED ON IT. The hive may still finish that act; the caller reads the seats again.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/hive-port
 */
import type { Hive } from "./hive.js";
import type { HiveBackend } from "./hive-backend.js";

/** What an island may ask of its face's hive. Sealing, opening and minting a store stay with the vessel's backend. */
export type HiveDoor = Pick<Hive, "id" | "card" | "meet" | "knows" | "circleBorn" | "seat" | "unseat" | "power" | "seats" | "eventsFor" | "hear"> & Pick<HiveBackend, "locks">;
/** One home as the vessel hands it to a port: the hive, and the backend that knows which locks guard a document and tells the peers. */
export interface PortHome { readonly hive: Omit<HiveDoor, "locks">; readonly backend: Pick<HiveBackend, "locks" | "news"> }
type HiveAct = Exclude<keyof HiveDoor, "id">;
const ACTS: ReadonlySet<string> = new Set<HiveAct>(["card", "meet", "knows", "circleBorn", "seat", "unseat", "power", "seats", "eventsFor", "hear", "locks"]);

type Ask = { readonly hive: "ask"; readonly n: number; readonly act: HiveAct; readonly args: readonly unknown[] };
type Stands = { readonly hive: "stands"; readonly id: string };
type Answer = { readonly hive: "answer"; readonly n: number; readonly value?: unknown; readonly fault?: string };

/** The hive refused, or its port closed. */
export class HivePortRefused extends Error { override readonly name = "HivePortRefused"; }

const readsAsAsk = (raw: unknown): raw is Ask => {
  const at = raw as Partial<Ask> | null;
  return typeof at === "object" && at !== null && at.hive === "ask" && Number.isSafeInteger(at.n) && typeof at.act === "string" && ACTS.has(at.act) && Array.isArray(at.args);
};

/** Answer one island's asks from one face's hive. Answers its stop. */
export function serveHive({ hive, backend }: PortHome, port: MessagePort): () => void {
  const run = async ({ act, args }: Ask): Promise<unknown> => {
    if (act === "locks") return backend.locks(args[0] as Parameters<HiveBackend["locks"]>[0]);
    const value = await (hive[act] as (...given: unknown[]) => Promise<unknown>).apply(hive, [...args]);
    await backend.news();
    return value;
  };
  const hear = ({ data }: MessageEvent): void => {
    if (!readsAsAsk(data)) return;
    const { n } = data;
    run(data).then((value) => { port.postMessage({ hive: "answer", n, value } satisfies Answer); },
      (error: unknown) => { port.postMessage({ hive: "answer", n, fault: error instanceof Error ? error.message : String(error) } satisfies Answer); });
  };
  const stop = (): void => { port.removeEventListener("message", hear); port.removeEventListener("close", stop); };
  port.addEventListener("message", hear); port.addEventListener("close", stop);
  port.start();
  port.postMessage({ hive: "stands", id: hive.id } satisfies Stands);
  return stop;
}

/** The island's side: its face's hive, every act run at the vessel. Answers once the hive names itself; its id never changes. */
export async function hiveOverPort(port: MessagePort): Promise<HiveDoor> {
  const waiting = new Map<number, { done(value: unknown): void; refuse(error: Error): void }>();
  let next = 0, closed = false;
  let named!: { done(id: string): void; refuse(error: Error): void };
  const naming = new Promise<string>((done, refuse) => { named = { done, refuse }; });
  const shut = (): void => {
    closed = true;
    port.removeEventListener("message", hear); port.removeEventListener("close", shut);
    named.refuse(new HivePortRefused("hive-port-closed: the vessel's port closed before its hive named itself"));
    for (const { refuse } of waiting.values()) refuse(new HivePortRefused("hive-port-closed: the vessel's port closed before it answered"));
    waiting.clear();
  };
  const hear = ({ data }: MessageEvent): void => {
    const word = data as Partial<Answer> | Partial<Stands> | null;
    if (word?.hive === "stands") { if (typeof word.id === "string") named.done(word.id); return; }
    if (word?.hive !== "answer" || typeof word.n !== "number") return;
    const held = waiting.get(word.n);
    waiting.delete(word.n);
    if (word.fault !== undefined) held?.refuse(new HivePortRefused(word.fault)); else held?.done(word.value);
  };
  const ask = <A extends HiveAct>(act: A) => (...args: Parameters<HiveDoor[A]>): ReturnType<HiveDoor[A]> => new Promise((done, refuse) => {
    if (closed) { refuse(new HivePortRefused("hive-port-closed: the vessel's port closed")); return; }
    const n = next++;
    waiting.set(n, { done, refuse });
    port.postMessage({ hive: "ask", n, act, args } satisfies Ask);
  }) as ReturnType<HiveDoor[A]>;
  port.addEventListener("message", hear); port.addEventListener("close", shut);
  port.start();
  const id = await naming;
  return {
    id, card: ask("card"), meet: ask("meet"), knows: ask("knows"), circleBorn: ask("circleBorn"), seat: ask("seat"), unseat: ask("unseat"),
    power: ask("power"), seats: ask("seats"), eventsFor: ask("eventsFor"), hear: ask("hear"), locks: ask("locks"),
  };
}
