/**
 * browser-wiki-grant — THE BROWSER'S POOL ANSWERS A WIKI ISLAND SERVING UNDER THE DAEMON'S GRANT, by the one answerer the node's pool
 * hangs. The shared wiki behavior stands behind a stand-in Worker, and each message crosses as a structured clone, so a grant that
 * carries a live function would fail here. No TiddlyWiki engine boots: `wiki-status` reads the composite and the grant's caps alone.
 *
 *   B1  a granted verb serves by the grant's words; a missing, forged or stale grant refuses by name
 *   B2  the island's Repo writes a worn face's change under the actor the browser vessel's Repo derives; a session's island draws none
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { mkEa, mkTeardownAck, type WikiGrant } from "@lararium/mesh/island-protocol";
import { repoReach, seatRepoReach, seatRepoWear, wearOf } from "@lararium/mesh/repo-wear";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { wikiUri } from "@lararium/mesh/lar-uris";
import { makeWikiBehavior, MemoryTiddlerStore, groundOfRecipe, wikiGrantOf } from "@lararium/tw5";
import { BrowserVesselIslandPool } from "../src/browser-vessel-island-pool.js";

const SLUG = "grant-test", KEY = wikiUri(SLUG), WORKING = wikiSlotUri(SLUG, "working"), CANON = wikiBagUri(SLUG);
let islandRepo: object;

/** A Worker whose far side runs the shared wiki behavior over a light context. */
class IslandWorker extends EventTarget {
  private readonly behavior = makeWikiBehavior();
  private readonly ctx: Record<string, unknown>;
  constructor() {
    super();
    islandRepo = {};
    const composite = new CompositeStore();
    composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: false });
    composite.addLayer({ bagId: WORKING, store: new MemoryTiddlerStore(WORKING), writable: true });
    const wiki = { getTiddlerText: () => WORKING, getTiddler: () => undefined, filterTiddlers: () => [], addEventListener: () => {}, removeEventListener: () => {} };
    this.ctx = { wikiUri: KEY, composite, repo: islandRepo, recipe: { wikiSlug: SLUG }, handles: new Map(), tw5: { $tw: { wiki, config: { preferences: {} }, rootWidget: { addEventListener: () => {} } } }, post: (msg: unknown) => this.say(msg) };
    queueMicrotask(() => this.say({ type: "ready" }));
  }
  private say(msg: unknown): void { const data = structuredClone(msg); queueMicrotask(() => this.dispatchEvent(new MessageEvent("message", { data }))); }
  postMessage(raw: { type: string }): void {
    if (raw.type === "manifest") { void Promise.resolve(this.behavior.onEa?.(this.ctx as never)).then(() => this.say(mkEa(KEY))); return; }
    if (raw.type === "teardown") { this.say(mkTeardownAck()); return; }
    this.behavior.onSignal?.(raw.type, structuredClone(raw), this.ctx as never);
  }
  terminate(): void {}
}

describe("the browser's pool and the daemon's grant", () => {
  let pool: BrowserVesselIslandPool | null = null;
  let repo: Repo | null = null;
  afterEach(async () => { await pool?.disposeAll(); await repo?.shutdown(); pool = null; repo = null; vi.unstubAllGlobals(); });

  const stand = async () => {
    vi.stubGlobal("Worker", IslandWorker);
    repo = new Repo({ network: [] });
    seatRepoReach(repo, "reach-1");
    pool = new BrowserVesselIslandPool({ workerScriptUrl: new URL("https://house.test/island.js"), mainRepo: repo, resolvePluginCids: async () => ({ ok: true, pluginCids: [] }) });
    await pool.mountWiki(KEY, { coreHash: null, recipe: { wikiSlug: SLUG }, grants: { islandUrl: "automerge:fixture" } });
    return { pool, repo };
  };
  const place = async (args: Record<string, unknown>, grant?: WikiGrant) => {
    const opts = { verb: "wiki-status", args, requestedBy: "test", ...(grant !== undefined ? { grant } : {}) };
    return pool!.placeWikiVerb(KEY, opts);
  };

  test("B1 RED: a granted verb serves by the grant's words; a missing, forged or stale one refuses by name", async () => {
    const { repo } = await stand();
    const grant = await wikiGrantOf({ ground: groundOfRecipe({ wikiSlug: SLUG }), place: { key: "place-key", cap: async () => ({ ok: false, reason: "waking-floor" }) },
      face: { group: "group-a", under: repoReach(repo, "asker"), locked: false, presenter: "asker", cap: async (access) => (access === "read" ? { ok: true } : { ok: false, reason: "no seat" }) } });
    const status = await place({ recipe: SLUG }, grant);
    expect(status["layers"]).toContainEqual(expect.objectContaining({ bag: WORKING, read: true, write: false, why: "no seat" }));
    await expect(place({ recipe: SLUG })).rejects.toMatchObject({ reason: "wiki-grant-missing" });
    await expect(place({ recipe: SLUG, grant })).rejects.toMatchObject({ reason: "wiki-grant-missing" });
    seatRepoReach(repo, "reach-2");
    await expect(place({ recipe: SLUG }, grant)).rejects.toMatchObject({ reason: "wiki-grant-stale" });
    // With no face, the place's reach serves alone, through any turn.
    const alone = await wikiGrantOf({ ground: groundOfRecipe({ wikiSlug: SLUG }), place: { key: "place-key", cap: async (_access, bag) => ({ ok: bag === WORKING }) } });
    const layers = (await place({ recipe: SLUG }, alone))["layers"];
    expect(layers).toContainEqual(expect.objectContaining({ bag: WORKING, read: true, write: true }));
    expect(layers).toContainEqual(expect.objectContaining({ bag: CANON, read: false }));
  });

  test("B2 RED: the island's Repo writes under the actor the vessel's Repo derives, and an unseated vessel refuses by name", async () => {
    const { repo } = await stand();
    const door = wearOf(islandRepo).wear!;
    await expect(door.actor("group-a", "doc-1")).rejects.toMatchObject({ reason: "worn-face-unwritable" });
    seatRepoWear(repo, { actor: async (face) => `actor-of-${face}` });
    await expect(door.actor("group-a", "doc-1")).resolves.toBe("actor-of-group-a");
  });
});
