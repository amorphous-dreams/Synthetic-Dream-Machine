/**
 * page-island — THE PAGE'S OWN WIKI, whole, on the page's main thread.
 *
 * A page runs one TiddlyWiki engine over its document, with TiddlyWiki's browser affordances on, by the very kernel a worker island runs
 * (`runSovereignKernel`). It holds the wiki's documents over a port as one more peer: no key, no store, no word about the vessel's
 * other wikis. The vessel's pool speaks to it as to a worker (`VesselIslandPoolCore.mountSurface`, whose mount takes this body), so one
 * scoped view answers what the page may open and write, and the vessel's one Repo rests what it saves.
 *
 * Two halves over one MessagePort: `pageIslandBody` in the vessel, `standPageIsland` on the page.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { browserWikiIslandOnBoot, makeWikiBehavior, seatPagePanels, type IslandCap, type IslandContext } from "@lararium/tw5";
import { mkReady, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { answerWikiIslandAsks } from "@lararium/mesh/repo-wear";
import { movingPort } from "@lararium/mesh/moving-port";
import type { VesselWorkerHandle } from "@lararium/mesh/vessel-host";
import { refuseBrowserDyadAsks } from "./browser-dyad-refusal.js";
import { runBrowserSovereignWorker } from "./browser-sovereign-island-model.js";

/** The page's word that its island failed outside any message the kernel answers. */
interface PageIslandError { readonly type: "page-island:error"; readonly error: string }
/** The vessel's word that this page's island ended: its session closed, or its pool did. */
interface PageIslandEnded { readonly type: "page-island:ended" }

const isWord = <T extends { readonly type: string }>(raw: unknown, type: T["type"]): raw is T =>
  typeof raw === "object" && raw !== null && (raw as { type?: unknown }).type === type;

/** What the vessel holds of a page that runs its own wiki: the pool's handle, and the word that the page left. */
export interface PageIslandBody extends VesselWorkerHandle {
  /** THE PAGE LEFT (its tab closed or reloaded): each wait on it ends by name. A port tells no browser alike that its far end left. */
  left(why: string): void;
}

/** THE VESSEL'S HALF: a page's port as the pool's island handle. `repo` names the vessel's own, whose grants and calls this half answers for. */
export function pageIslandBody(port: MessagePort, repo: object | null): PageIslandBody {
  const exits = new Set<(why: string) => void>();
  let ended = false;
  /** The page's own `ready`, kept once it came: a vessel still reading the wiki's recipe listens later than its page wakes. */
  let ready: unknown = null;
  const end = (why: string): void => {
    if (ended) return;
    ended = true;
    detach(); refuse(); port.close();
    const heard = [...exits]; exits.clear();
    for (const cb of heard) cb(why);
  };
  const body: PageIslandBody = {
    // A page that left hears nothing; its exit already told every wait.
    post: (msg, transfer) => { if (!ended) port.postMessage(msg, (transfer ?? []) as Transferable[]); },
    listen: (cb) => {
      const hear = (event: MessageEvent): void => cb(event.data);
      port.addEventListener("message", hear);
      port.start();
      if (ready !== null) { const word = ready; queueMicrotask(() => { if (!ended) cb(word); }); }
      return () => port.removeEventListener("message", hear);
    },
    onError: (cb) => body.listen((raw) => { if (isWord<PageIslandError>(raw, "page-island:error")) cb(new Error(raw.error)); }),
    // A listener that comes past the end hears it at once, so no wait begins on a page that already left.
    onExit: (cb) => { if (ended) { cb("the page left"); return () => {}; } exits.add(cb); return () => { exits.delete(cb); }; },
    terminate: () => { if (!ended) port.postMessage({ type: "page-island:ended" } satisfies PageIslandEnded); end("the island exited (terminated)"); },
    left: (why) => end(why),
  };
  port.addEventListener("message", (event) => { if (isWord<{ readonly type: "ready" }>(event.data, "ready")) ready = event.data; });
  // As every session's island: it reads no fleet edge of the vessel.
  const refuse = refuseBrowserDyadAsks(body);
  const detach = answerWikiIslandAsks(body, repo);
  // Where the browser tells one end of a port that the other left, the page's leaving speaks here too.
  port.addEventListener("close", () => end("the page left"));
  return body;
}

/**
 * THE ONE HAND OVER A FACE'S WIKI, by the document its saves rest in: every tab of that face reads one address, and no pet name or
 * key stands in the lock's name.
 */
export const pageHandLockName = (manifest: IslandMsg_Manifest): string =>
  `lares:page-hand/${manifest.resolved?.[wikiSlotUri(manifest.recipe.wikiSlug, "working")] ?? manifest.wikiUri}`;

/**
 * Wait for the hand and hold it until the answer gives it back; the browser gives it on when a tab goes. A browser with no locks lets
 * each tab hold its own.
 */
function holdHand(name: string, take: () => void): () => void {
  const locks = globalThis.navigator?.locks;
  if (!locks) { take(); return () => {}; }
  const waiting = new AbortController();
  let release = (): void => waiting.abort();
  void locks.request(name, { signal: waiting.signal }, () => new Promise<void>((done) => { release = done; take(); }))
    .catch((err: unknown) => { if (!waiting.signal.aborted) console.warn(`[page-island] this tab holds no hand over its wiki: ${String(err)}`); });
  return () => release();
}

export interface PageIslandOptions {
  /** The far half stands in the vessel (`pageIslandBody`). */
  readonly port: MessagePort;
  /** The page's own plugin, preloaded beside the boot set: it rests in no document. */
  readonly ownPreloads?: readonly Record<string, unknown>[];
  /** The key of the face this tab wears, as its vessel names it: this page's drafts carry it in their titles. */
  readonly faceKey?: string | null;
  /** Further caps the page seats on its island. */
  readonly caps?: readonly IslandCap[];
  /** The vessel ended this page's island: what the page writes from here on lands nowhere. */
  readonly ended?: () => void;
}

/** The page's standing island: its context (the engine, its layers and doors) from the breath that says it stands. */
export interface PageIsland {
  readonly context: IslandContext;
  /**
   * JOIN THE NEXT VESSEL, whose far half waits behind `port`: the engine, its layers and every word not yet rested stay as they stand, and
   * the wiki's documents meet the new vessel's as one more peer's. Rejects by name where that vessel hands over another wiki or refuses.
   */
  rejoin(port: MessagePort): Promise<void>;
}

/**
 * THE PAGE'S HALF: run the kernel on this thread and answer once the wiki stands. Rejects by name where the vessel or the engine refuses.
 * One document takes one engine: a page stands this once, and another wiki or face means a reload.
 */
export function standPageIsland(options: PageIslandOptions): Promise<PageIsland> {
  const line = movingPort();
  /** The asks only a vessel answers, each until its answer came: the next vessel hears again what the last one left standing. */
  const asked = new Map<string, unknown>();
  let vessel = options.port;
  /** The documents this page mounted, by layer: a vessel that hands over any other wiki serves another page. */
  let mounted: string | null = null;
  let breath: unknown = null;
  let hear: (raw: unknown) => void = () => {};
  /** Take one vessel's control line. `first` boots the engine; every later line only carries the standing one. */
  const takeLine = (port: MessagePort, onManifest: (msg: IslandMsg_Manifest) => void, ended: (why: Error) => void): void => {
    vessel = port;
    port.addEventListener("message", (event) => {
      if (vessel !== port) return;                        // a vessel this page left says nothing here
      const raw = event.data as { readonly requestId?: unknown } | null;
      if (isWord<PageIslandEnded>(raw, "page-island:ended")) { port.close(); options.ended?.(); ended(new Error("the vessel ended this page's island")); return; }
      if (isWord<IslandMsg_Manifest>(raw, "manifest")) { onManifest(raw); return; }
      if (typeof raw?.requestId === "string") asked.delete(raw.requestId);
      hear(raw);
    });
    port.start();
  };
  const documentsOf = (msg: IslandMsg_Manifest): string => JSON.stringify([msg.wikiUri, Object.entries(msg.resolved ?? {}).sort()]);
  const rejoin = (port: MessagePort): Promise<void> => new Promise((resolve, reject) => {
    if (mounted === null) { reject(new Error("page-island-unstood: no wiki stands on this page to carry over")); return; }
    takeLine(port, (msg) => {
      if (documentsOf(msg) !== mounted) { reject(new Error("page-wiki-moved: the vessel that stands now holds other documents for this page's wiki")); return; }
      line.moveTo(msg.docsPort as unknown as MessagePort);
      port.postMessage(breath);
      for (const ask of asked.values()) port.postMessage(ask);
      resolve();
    }, reject);
    port.postMessage(mkReady());
  });
  return new Promise((resolve, reject) => {
    let context: IslandContext | null = null;
    let hand = "";
    runBrowserSovereignWorker(makeWikiBehavior({
      onBoot: (ctx) => { context = ctx; return browserWikiIslandOnBoot(ctx); },
      verbs: seatPagePanels,
      ...(options.caps ? { caps: options.caps } : {}),
    }), {
      post: (msg) => {
        if (msg.type.startsWith("view:") && "requestId" in msg && typeof msg.requestId === "string") asked.set(msg.requestId, msg);
        vessel.postMessage(msg);
        if (msg.type === "ea" && context) { breath = msg; resolve({ context, rejoin }); }
        if (msg.type === "fault") reject(new Error(msg.error));
      },
      listen: (cb) => {
        hear = cb;
        takeLine(options.port, (msg) => {
          hand = pageHandLockName(msg);
          mounted = documentsOf(msg);
          line.moveTo(msg.docsPort as unknown as MessagePort);
          cb({ ...msg, docsPort: line.port });
        }, reject);
      },
      soleHand: (take) => holdHand(hand, take),
      ready: () => vessel.postMessage(mkReady()),
      // The page shares the vessel's origin, so it reads each body from the origin's own content store.
      readsContent: true,
      ...(options.faceKey ? { faceKey: options.faceKey } : {}),
      ...(options.ownPreloads ? { ownPreloads: options.ownPreloads } : {}),
    });
  });
}
