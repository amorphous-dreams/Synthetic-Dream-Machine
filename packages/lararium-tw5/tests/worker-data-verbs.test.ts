import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { DocHandle, Repo } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWardAlertReactor, makeWhereReactor } from "../src/worker-data-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

const SLUG = "mounted-canon";
const TITLE = "working-note";
const CANON = wikiBagUri(SLUG);
const WORKING = wikiSlotUri(SLUG, "working");
const CATALOG_URL = "automerge:catalog";
const CANON_URL = "automerge:canon";
const WORKING_URL = "automerge:working";

const record = (title: string, text: string): LarTiddlerRecord => ({
  tiddler: { title, text },
});

function handle(doc: LarDoc): DocHandle<LarDoc> {
  return { doc: () => doc } as unknown as DocHandle<LarDoc>;
}

function repoFor(docs: Map<string, DocHandle<LarDoc>>): Repo {
  return {
    find: async (url: string) => {
      const found = docs.get(url);
      if (!found) throw new Error(`missing test document: ${url}`);
      return found;
    },
  } as unknown as Repo;
}

describe("where — registered wiki slot membership", () => {
  test("reports a populated working slot when the canon bag is already mounted", async () => {
    const catalog = handle({
      tiddlers: {
        [CANON]: record(CANON, CANON_URL),
      },
    });
    const canon = handle({
      tiddlers: {
        [TITLE]: record(TITLE, "canon copy"),
      },
    });
    const working = handle({
      tiddlers: {
        [TITLE]: record(TITLE, "working copy"),
      },
    });
    const docs = new Map([
      [CATALOG_URL, catalog],
      [CANON_URL, canon],
      [WORKING_URL, working],
    ]);

    const composite = new CompositeStore();
    const canonStore = new MemoryTiddlerStore(CANON);
    canonStore._seed(record(TITLE, "canon copy"));
    composite.addLayer({ bagId: CANON, store: canonStore, writable: false });

    const where = makeWhereReactor(composite, {
      repo: repoFor(docs),
      catalogUrl: CATALOG_URL,
      floorUrl: null,
      slotDocUrl: async (_slug, kind) => kind === "working" ? WORKING_URL : null,
    });

    const result = await where({ tiddler: TITLE }, {} as VerbContext);

    expect(result.bags).toEqual([CANON, WORKING]);
    // `where` reports membership. Its convenience primary is the first holder,
    // and does not claim the recipe's cascade winner.
    expect(result.primaryBag).toBe(CANON);
  });
});

describe("disk ward alert route", () => {
  test("RED: with no home chosen, the face's own daemon wiki hears a refusal, and no entry rests", async () => {
    const composite = new CompositeStore();
    const told: string[] = [];
    const result = await makeWardAlertReactor(composite, (msg) => { told.push(`${msg.wikiSlug}: ${msg.message}`); }, async (said) => said)({ bagId: CANON, uri: "lar:///ward/test", reason: "test" }, {} as VerbContext);
    expect(told).toEqual([`daemon: Disk ward refused a write (${CANON}): test`]);
    expect(result).toEqual({ alerted: "daemon", bagId: CANON, uri: "lar:///ward/test" });
    expect(await composite.listVisible()).toEqual([]);
  });
});
