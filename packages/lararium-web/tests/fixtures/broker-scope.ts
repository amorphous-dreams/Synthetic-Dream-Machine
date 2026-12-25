/**
 * broker-scope — THE BROKER'S OWN SERVED BYTES (`public/ceremony-broker.js`) over a stand-in service-worker scope.
 *
 * `standBroker(clients)` evaluates the real broker against a scope whose `clients` reads the live `clients` array (splice a
 * client out to read it gone). `send` delivers one message from a client as the platform does; every `event.data` the broker
 * receives lands in `seen` (the broker's whole view of its traffic), and every promise it hands `waitUntil` lands in `kept`,
 * with `settled(p)` reading whether that wait has ended; `claims.count` reads how often it claimed its clients.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import brokerSource from "../../public/ceremony-broker.js?raw";

export const ORIGIN = "https://hearth.test";

export interface Posted { readonly msg: unknown; readonly ports: readonly MessagePort[] }
export interface Client { readonly id: string; readonly url: string; readonly type: "window"; readonly posted: Posted[]; postMessage(msg: unknown, transfer?: Transferable[]): void }

export function client(id: string, path: string): Client {
  const posted: Posted[] = [];
  return { id, url: `${ORIGIN}${path}`, type: "window", posted, postMessage: (msg, transfer = []) => { posted.push({ msg, ports: transfer as MessagePort[] }); } };
}

/**
 * What the broker answers a fetch from: the lines the build writes into its script (`built`), the origin's caches by name
 * (`caches`: each a map of path to body, the standing pointer and the kept seed among them), and the seeding peer (`peer`: its
 * bodies by path, or `null` where it stays away).
 */
export interface Kept { built: Record<string, { sha256: string; headers: Record<string, string> }>; caches: Record<string, Record<string, string>>; peer: Record<string, string> | null }

export function standBroker(clients: Client[], visit: Kept = { built: {}, caches: {}, peer: null }) {
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  const seen: unknown[] = [];
  const kept: Promise<unknown>[] = [];
  const done = new WeakSet<Promise<unknown>>();
  /** How many times the broker claimed its clients (`clients.claim()`). */
  const claims = { count: 0 };
  const scope = {
    location: { origin: ORIGIN },
    caches: {
      keys: () => Promise.resolve(Object.keys(visit.caches)),
      has: (name: string) => Promise.resolve(Object.hasOwn(visit.caches, name)),
      // The platform's `open` makes a cache that stood absent: an absent one here reads as empty.
      open: (name: string) => Promise.resolve({ match: (path: string) => Promise.resolve(Object.hasOwn(visit.caches, name) && Object.hasOwn(visit.caches[name]!, path) ? new Response(visit.caches[name]![path]) : undefined) }),
    },
    skipWaiting: () => Promise.resolve(),
    clients: {
      claim: () => { claims.count += 1; return Promise.resolve(); },
      get: (id: string) => Promise.resolve(clients.find((c) => c.id === id)),
      matchAll: () => Promise.resolve(clients.slice()),
    },
    addEventListener: (type: string, l: (event: unknown) => void) => { listeners.set(type, [...(listeners.get(type) ?? []), l]); },
  };
  /** Every path the broker asked the seeding peer for, in order. */
  const asked: string[] = [];
  const house = (request: { url: string }): Promise<Response> => {
    const path = new URL(request.url).pathname;
    asked.push(path);
    return visit.peer === null ? Promise.reject(new TypeError("refused")) : Promise.resolve(new Response(visit.peer[path] ?? "", { status: Object.hasOwn(visit.peer, path) ? 200 : 404 }));
  };
  new Function("self", "fetch", brokerSource.replace("/*built-lines*/{}/*built-lines*/", () => JSON.stringify(visit.built)))(scope, house);
  /** One request through the broker: its answer, or undefined where it leaves the request to the browser. */
  const ask = async (path: string, mode = "no-cors", headers: Record<string, string> = {}): Promise<Response | undefined> => {
    let answer: Promise<Response> | Response | undefined;
    const sent = new Headers(headers);
    for (const l of listeners.get("fetch") ?? []) l({ request: { url: `${ORIGIN}${path}`, method: "GET", mode, headers: sent }, respondWith: (r: Promise<Response>) => { answer = r; } });
    return answer;
  };
  const settle = async (): Promise<void> => { for (let i = 0; i < 16; i++) await Promise.resolve(); };
  const send = async (from: Client, msg: unknown, ports: MessagePort[] = []): Promise<void> => {
    seen.push(msg);
    for (const l of listeners.get("message") ?? []) {
      l({ data: msg, source: from, ports, waitUntil: (p: Promise<unknown>) => { kept.push(p); void p.then(() => done.add(p), () => done.add(p)); } });
    }
    // barrier: the broker's own async hand (its clients reads) settles before the test reads what it posted.
    await settle();
  };
  return { ask, asked, send, seen, kept, settled: (p: Promise<unknown>) => done.has(p), settle, claims };
}
