/**
 * browser D-VR-C: the island owns no document (custody follows the keys), isomorphic with the node vessel's probe.
 *
 * The manifest a browser vessel posts grants the island its rest (the IndexedDB prefix its holder's shelves stand under)
 * and names no document store and no owned scope; the daemon document (P) the island writes reaches the vessel's Repo by
 * sync, where it rests once; and the island opens no IndexedDB database for any document.
 */
import { afterEach, describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type IslandMsg_Event } from "@lararium/mesh/island-protocol";
import { BROWSER_ISLAND_REST_PREFIX, openBrowserDaemonVm } from "../src/open-browser-daemon-vm.js";
import { sealedStoreDbName } from "../src/browser-sealed-store.js";
import { mutableLarRecord } from "@lararium/mesh/base-doc";

const FIXTURE = new URL("./fixtures/browser-dvr-document-boundary.mjs", import.meta.url);
const O_MARK = "lar:///ha.ka.ba/dvr-browser/ordinary";
const P_MARK = "lar:///ha.ka.ba/dvr-browser/pinned";

const databaseNames = async (): Promise<string[]> => (await indexedDB.databases()).map((db) => db.name ?? "").sort();

describe("browser D-VR-C: the island owns no document", () => {
  let repo: Repo | null = null;
  let core: Awaited<ReturnType<typeof openBrowserDaemonVm>> | null = null;

  afterEach(async () => {
    try { await core?.shutdown(); } catch { core?.dispose(); }
    await repo?.shutdown();
    core = null;
    repo = null;
  });

  test("the holder's shelves stand beneath the granted prefix, under the names they have always carried", () => {
    expect(sealedStoreDbName(BROWSER_ISLAND_REST_PREFIX, "atom-key")).toBe("lares:sealed-store:atom-key");
  });

  test("the manifest grants a rest and no document; P reaches the vessel, and the island opens no document database", async () => {
    const before = await databaseNames();
    repo = new Repo({ sharePolicy: async () => true });
    const ordinary = repo.create<LarDoc>(emptyLarDoc());
    ordinary.change((doc) => { doc.tiddlers[O_MARK] = mutableLarRecord(O_MARK, { text: "parent-attached" }, "dvr-parent"); });
    const daemon = repo.create<LarDoc>(emptyLarDoc());
    core = await openBrowserDaemonVm({
      repo,
      daemonUrl: daemon.url,
      coreHash: null,
      recipe: { wikiSlug: "daemon" },
      grants: { islandUrl: ordinary.url, wikiUrl: daemon.url },
      workerScriptUrl: FIXTURE,
      // The island asks through its vessel's record; this suite reads the document boundary alone, so every member
      // stands absent and each ask refuses by name.
      caps: {},
    });
    const events: IslandMsg_Event[] = [];
    core.worker.listen((raw) => {
      const event = raw as Partial<IslandMsg_Event>;
      if (event.type === "event" && event.listenable === "dvr:browser") events.push(event as IslandMsg_Event);
    });
    await core.workerEa;
    const witness = await new Promise<IslandMsg_Event>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("browser D-VR witness timeout")), 8_000);
      const poll = setInterval(() => {
        const hit = events[0];
        if (hit) { clearInterval(poll); clearTimeout(timer); resolve(hit); }
      }, 20);
    });
    expect(witness.payload.ordinaryPresent).toBe(true);
    expect(witness.payload.pinnedUrl).toBe(daemon.url);
    expect(witness.payload.rest).toEqual({ type: "idb", prefix: BROWSER_ISLAND_REST_PREFIX });
    expect(witness.payload.namesStore).toBe(false);
    expect(witness.payload.namesOwnedDocument).toBe(false);

    // P rests once, in the vessel's Repo: the island's write reaches it by sync.
    await new Promise<void>((resolve) => {
      const landed = (): boolean => Boolean(daemon.doc()?.tiddlers?.[P_MARK]);
      if (landed()) { resolve(); return; }
      const on = (): void => { if (landed()) { daemon.off("change", on); resolve(); } };
      daemon.on("change", on);
    });
    await core.shutdown();
    core = null;
    expect(await databaseNames(), "the island opened no database for a document").toEqual(before);
  }, 45_000);
});
