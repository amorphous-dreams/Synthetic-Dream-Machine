/**
 * IslandAdaptor — the landed ledger records each inbound wave, the shore applies queued items through
 * the synchronous engine applier, and resident wiki changes use a capped per-title hand gate.
 * Unit tests use FakeTW5Engine and MemoryTiddlerStore; real-wiki shore vectors exercise TW5 equality.
 *
 * Schema: lar:///ha.ka.ba/lares/api/lararium/schema/island-adaptor
 */

import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { IslandAdaptor }      from "../src/island-adaptor.js";
import { asIslandStore, asIslandStoreThroughPut } from "./island-store-double.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { isPersonalTitle }  from "../src/filters/lar-kind.js";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { VERB_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { type LarTiddlerChange, type ChangeOrigin, type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";

const BAG_PATHS_CONFIG = "lar:///ha.ka.ba/lararium/config/bag-paths";
const SHIPPED_TID = join(dirname(fileURLToPath(import.meta.url)), "..", "tiddlers", "lar-bag-paths.tid");

/** The cascade body (filter rules) of the SHIPPED lar-bag-paths.tid — the
 *  frontmatter ends at the first blank line; the rest is the tiddler text. */
function shippedCascadeBody(): string {
  const raw = readFileSync(SHIPPED_TID, "utf8");
  const blank = raw.indexOf("\n\n");
  return raw.slice(blank + 2).trim();
}

const CURRENT_WIKI_BAG = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

// ---------------------------------------------------------------------------
// FakeTW5Engine — minimal surface used by IslandAdaptor under unified-nalu
// ---------------------------------------------------------------------------

type TW5FieldsMap = Record<string, string | string[]>;

class FakeTW5Engine {
  readonly addTiddlerCalls:    TW5FieldsMap[]      = [];
  readonly deleteTiddlerCalls: string[]            = [];
  readonly enqueueCalls:       LarTiddlerChange[]  = [];
  applying = false;

  // Cascade-config tiddler texts the fake serves through wiki.getTiddlerText.
  // Default cascade mirrors lar-bag-paths.tid so the adaptor routes lar: writes
  // to TARGET_BAG (used as the test's "current wiki bag").
  readonly tiddlerTexts = new Map<string, string>([
    [
      "lar:///ha.ka.ba/lararium/config/bag-paths",
      [
        "[match[$:/core]then[]]",
        "[match[$:/library/sjcl.js]then[]]",
        "[prefix[$:/temp/]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[prefix[$:/status/]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[prefix[$:/boot/]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[prefix[$:/HistoryList]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[match[$:/StoryList]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[match[$:/layout]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[match[$:/isEncrypted]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[status[pending]plugin-type[import]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[lar-kind[]match[personal]then{lar:///ha.ka.ba/lararium/config/current-wiki-personal}]",
        "[prefix[$:/state/]then{lar:///ha.ka.ba/lararium/config/current-wiki-temp}]",
        "[is[draft]then{lar:///ha.ka.ba/lararium/config/current-wiki-draft}]",
        "[prefix[lar:///ha.ka.ba/herm/]then{lar:///ha.ka.ba/lararium/config/current-wiki-herm}]",
        "[prefix[lar:]then{lar:///ha.ka.ba/lararium/config/current-wiki-bag}]",
        "[regexp[.]then{lar:///ha.ka.ba/lararium/config/current-wiki-bag}]",
      ].join("\n"),
    ],
    ["lar:///ha.ka.ba/lararium/config/current-wiki-bag",      wikiSlotUri("test-wiki", "working")],
    ["lar:///ha.ka.ba/lararium/config/current-wiki-temp",     wikiSlotUri("test-wiki", "temp")],
    ["lar:///ha.ka.ba/lararium/config/current-wiki-draft",    wikiSlotUri("test-wiki", "draft")],
    ["lar:///ha.ka.ba/lararium/config/current-wiki-personal", wikiSlotUri("test-wiki", "personal")],
  ]);

  /** Tiddlers the fake wiki holds, for the `[field:…]` query the orphan scan runs. */
  readonly tiddlerFields = new Map<string, TW5FieldsMap>();

  readonly wiki = {
    addTiddler:      (tiddler: { fields?: TW5FieldsMap } | TW5FieldsMap): void => {
      const fields = (tiddler && typeof tiddler === "object" && "fields" in tiddler && tiddler.fields)
        ? tiddler.fields as TW5FieldsMap
        : tiddler as TW5FieldsMap;
      this.addTiddlerCalls.push(fields);
    },
    deleteTiddler:   (title: string): void => { this.deleteTiddlerCalls.push(title); },
    getTiddler:      (_title: string) => undefined,
    getTiddlerText:  (title: string, fallback?: string): string =>
      this.tiddlerTexts.get(title) ?? fallback ?? "",
    filterTiddlers:  (filter: string, _widget: unknown, source: unknown): string[] => {
      // Minimal cascade-rule parser: `<op>[X]then[Y]` or `<op>[X]then{Z}`, for the operators the
      // shipped cascade uses — `prefix` · `match` · `regexp` on the title, `is[draft]` on the
      // tiddler's `draft.of` field, and `lar-kind[]match[personal]` on the house's personal set.
      // ⚠ Each MUST read the SOURCE: TW5's `[[X]]` and `[title[X]]` are CONSTRUCTORS that yield X
      // whatever the source holds, so an exclusion written that way withholds every write in the
      // vessel. Measured against the real engine before it shipped.
      // `[field:<name>[<value>]]` over the wiki's own tiddlers — the orphan scan's query.
      const fieldQ = /^\[field:([^[\]]+)\[([^\]]*)\]\]$/.exec(filter);
      if (fieldQ) {
        return [...this.tiddlerFields.values()]
          .filter((f) => f[fieldQ[1]!] === fieldQ[2])
          .map((f) => String(f["title"]));
      }
      const re = /^\[(prefix|match|regexp|is|lar-kind\[\]match)\[([^\]]*)\]then(?:\[([^\]]*)\]|\{([^}]+)\})\]$/;
      const m  = re.exec(filter);
      if (!m) return [];
      const op          = m[1] ?? "";
      const operand     = m[2] ?? "";
      const literalThen = m[3];
      const refThen     = m[4];
      let title = "";
      let tiddler: unknown;
      (source as (fn: (t: unknown, ti: string) => void) => void)((t, ti) => { tiddler = t; title = ti; });
      const fields = (tiddler as { fields?: Record<string, unknown> } | undefined)?.fields;
      const hit = op === "prefix" ? title.startsWith(operand)
                : op === "match"  ? title === operand
                : op === "is"     ? operand === "draft" && fields !== undefined && "draft.of" in fields
                : op === "lar-kind[]match" ? operand === "personal" && isPersonalTitle(title)
                :                   new RegExp(operand).test(title);
      if (!hit) return [];
      if (literalThen !== undefined) return [literalThen]; // empty string = explicit skip
      if (refThen) {
        const text = this.tiddlerTexts.get(refThen) ?? "";
        return text ? [text] : [];
      }
      return [];
    },
    transact:        (fn: () => void): void => fn(),
    addEventListener:    (_e: string, _cb: (c: Record<string, unknown>) => void): void => {},
    removeEventListener: (_e: string, _cb: (c: Record<string, unknown>) => void): void => {},
  };

  readonly $tw = {
    Tiddler: class {
      fields: TW5FieldsMap;
      constructor(fields: TW5FieldsMap) { this.fields = fields; }
      getFieldStrings(): Record<string, string> {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(this.fields)) {
          if (v !== undefined) out[k] = String(v);
        }
        return out;
      }
    },
    wiki: this.wiki,
    lares: {
      applyNalu:      (c: LarTiddlerChange): void => { this.enqueueCalls.push(c); },
      isApplyingNalu: (): boolean => this.applying,
    },
  };
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const INSTANCE_ID = "test-adaptor";
const TARGET_BAG  = "lar:///ha.ka.ba/bags/test-wiki/draft";
const LAR_URI     = "lar:///ha.ka.ba/lares/memes/SESSION";
const drainQueued = async (): Promise<void> => { for (let i = 0; i < 8; i++) await new Promise<void>((resolve) => setImmediate(resolve)); };

function crdtRemote(islandId = "automerge"): ChangeOrigin {
  return { kind: "crdt-remote", edgeIsland: islandId };
}

function localOrigin(): ChangeOrigin {
  return { kind: "tw-local", instanceId: INSTANCE_ID };
}

function liveChange(title: string, text: string, islandId = "automerge"): LarTiddlerChange {
  return { title, record: { tiddler: { title, bag: TARGET_BAG, text } }, origin: crdtRemote(islandId) };
}

function tombstone(title: string, islandId = "automerge"): LarTiddlerChange {
  return { title, record: null, origin: crdtRemote(islandId) };
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

describe("IslandAdaptor — lifecycle", () => {
  test("start() registers via addProjection when the store supports it", async () => {
    const tw5   = new FakeTW5Engine();
    const store = new MemoryTiddlerStore();
    const projections: unknown[] = [];
    (store as unknown as Record<string, unknown>)["addProjection"] = (p: unknown) => {
      projections.push(p);
      return () => {};
    };

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();
    expect(projections).toHaveLength(1);
    await adaptor.stop();
  });

  test("start() falls back to subscribe() when addProjection absent — change forwards to enqueueNalu", async () => {
    const tw5   = new FakeTW5Engine();
    const store = new MemoryTiddlerStore();
    delete (store as unknown as Record<string, unknown>)["addProjection"];

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();

    await store.put({ tiddler: { title: LAR_URI, bag: TARGET_BAG, text: "hello" } }, crdtRemote());
    await drainQueued();
    expect(tw5.enqueueCalls.length).toBeGreaterThan(0);
    await adaptor.stop();
  });

  test("stop() disconnects — further store changes do not reach the nalu engine", async () => {
    const tw5   = new FakeTW5Engine();
    const store = new MemoryTiddlerStore();
    delete (store as unknown as Record<string, unknown>)["addProjection"];

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();
    await adaptor.stop();

    await store.put({ tiddler: { title: LAR_URI, bag: TARGET_BAG, text: "after-stop" } }, crdtRemote());
    expect(tw5.enqueueCalls).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Inbound — forwards every change to $tw.lares.enqueueNalu (one rail, all bags)
// ---------------------------------------------------------------------------

describe("IslandAdaptor — inbound forwarding", () => {
  let tw5: FakeTW5Engine;
  let store: MemoryTiddlerStore;
  let adaptor: IslandAdaptor;

  beforeEach(() => {
    tw5     = new FakeTW5Engine();
    store   = new MemoryTiddlerStore();
    adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();
  });

  test("crdt-remote change lands through the shore queue — no direct TW5 write", async () => {
    adaptor.onUriChanged(liveChange(LAR_URI, "hello"));
    await drainQueued();
    expect(tw5.enqueueCalls).toHaveLength(1);
    expect(tw5.enqueueCalls[0]?.title).toBe(LAR_URI);
    expect(tw5.addTiddlerCalls).toHaveLength(0);
  });

  test("tombstone change lands through the shore queue with record:null", async () => {
    adaptor.onUriChanged(tombstone(LAR_URI));
    await drainQueued();
    expect(tw5.enqueueCalls, "an absent title is already the absolute result").toHaveLength(0);
    expect(adaptor.ledger.landedOf(LAR_URI)?.tiddler).toBeNull();
  });

  test("own tw-local write envelopes are queued with all other waves", async () => {
    const ownChange: LarTiddlerChange = {
      title:  LAR_URI,
      record: { tiddler: { title: LAR_URI, bag: TARGET_BAG, text: "own" } },
      origin: localOrigin(),
      bag: TARGET_BAG,
      writtenAt: ["own-head"],
    };
    // The store holds the record the envelope acknowledges: a bagged wave lands what the composition resolves.
    await store.put(ownChange.record!, localOrigin());
    await drainQueued();
    tw5.enqueueCalls.length = 0;
    adaptor.onUriChanged(ownChange);
    await drainQueued();
    expect(tw5.enqueueCalls.map((call) => call.title)).toEqual([LAR_URI]);
    await adaptor.stop();
  });

  test("multiple bag envelopes enter the same shore queue", async () => {
    adaptor.onUriChanged(liveChange("lar:///a", "a", "bag-a"));
    adaptor.onUriChanged(liveChange("lar:///b", "b", "bag-b"));
    adaptor.onUriChanged(liveChange("lar:///c", "c", "bag-a"));
    await drainQueued();
    expect(tw5.enqueueCalls).toHaveLength(3);
  });

  test("non-crdt origin (canon-hydrate, lares-verb) also enters the shore queue", async () => {
    const canonChange: LarTiddlerChange = {
      title:  LAR_URI,
      record: { tiddler: { title: LAR_URI, bag: TARGET_BAG, text: "canon" } },
      origin: { kind: "canon-hydrate", receipt: "test" },
    };
    adaptor.onUriChanged(canonChange);
    await drainQueued();
    expect(tw5.enqueueCalls).toHaveLength(1);
  });

  test("onSyncComplete is observability-only — no buffer to flush, no side effect", async () => {
    adaptor.onSyncComplete("automerge");
    expect(tw5.enqueueCalls).toHaveLength(0);
    expect(tw5.addTiddlerCalls).toHaveLength(0);
    await adaptor.stop();
  });
});

// ---------------------------------------------------------------------------
// Cross-bag tombstone resolution
// ---------------------------------------------------------------------------

describe("IslandAdaptor — a bagged tombstone lands what the composition resolves", () => {
  test("tombstone forwards the live record from another bag, stamped with the SURVIVOR's bag", async () => {
    const tw5   = new FakeTW5Engine();
    const store = new MemoryTiddlerStore();
    const liveRecord = { tiddler: { title: LAR_URI, bag: "other", text: "still-here" } };
    // resolveLayered carries {bagId, record} — the topmost layer's ACTUAL bag.
    (store as unknown as Record<string, unknown>)["resolveLayered"] = async () => ({ bagId: "other", record: liveRecord });

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();

    adaptor.onUriChanged({ ...tombstone(LAR_URI), bag: "emitter" });
    await drainQueued();

    expect(tw5.enqueueCalls).toHaveLength(1);
    expect(tw5.enqueueCalls[0]?.record).toEqual(liveRecord);
    // The cross-bag MOVE fix: stamp the bag the record NOW lives in (the survivor),
    // never the source bag it just left — else the projector targets the stale mirror.
    expect(tw5.enqueueCalls[0]?.bag).toBe("other");
  });

  test("tombstone forwards the tombstone when no live copy remains elsewhere", async () => {
    const tw5   = new FakeTW5Engine();
    const store = new MemoryTiddlerStore();
    (store as unknown as Record<string, unknown>)["resolveLayered"] = async () => null;

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();

    adaptor.onUriChanged(tombstone(LAR_URI));
    await drainQueued();

    expect(tw5.enqueueCalls).toHaveLength(0);
    expect(adaptor.ledger.landedOf(LAR_URI)?.tiddler).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Outbound — TW5 → CRDT
// ---------------------------------------------------------------------------

describe("IslandAdaptor — outbound saveTiddler", () => {
  let tw5: FakeTW5Engine;
  let store: MemoryTiddlerStore;
  let adaptor: IslandAdaptor;

  beforeEach(() => {
    vi.useFakeTimers();
    tw5     = new FakeTW5Engine();
    store   = new MemoryTiddlerStore();
    adaptor = new IslandAdaptor(tw5 as never, asIslandStoreThroughPut(store), INSTANCE_ID);
    adaptor.start();
  });

  afterEach(async () => {
    await adaptor.stop();
    vi.useRealTimers();
  });


  test("★ a slot the saved body no longer declares tombstones — the scan reads `$fragment-parent`, the field the split mints ★", async () => {
    tw5.tiddlerFields.set(`${LAR_URI}#/old`, { title: `${LAR_URI}#/old`, "$fragment-parent": LAR_URI, text: "old" });
    const tombstoned: string[] = [];
    const orig = store.tombstone.bind(store);
    store.tombstone = async (title, origin) => { tombstoned.push(title); return orig(title, origin); };

    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "<<~ ahu slot=`#/new`>>\n\nfresh\n\n<<~/ahu>>" } });
    await adaptor.boundary();
    await done;

    expect(tombstoned).toEqual([`${LAR_URI}#/old`]);
  });

  test("lar: URI → store.put() called", async () => {
    const puts: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, origin) => { puts.push(rec.tiddler.title); return orig(rec, origin); };

    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "saved", bag: TARGET_BAG } });
    await adaptor.boundary();
    await done;

    expect(puts).toContain(LAR_URI);
  });

  test("rapid saves to the same URI coalesce — only the last write reaches the store", async () => {
    const texts: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, o) => { texts.push(typeof rec.tiddler.text === "string" ? rec.tiddler.text : ""); return orig(rec, o); };

    const saves = ["v1", "v2", "v3"].map((text) =>
      adaptor.saveTiddler({ fields: { title: LAR_URI, text, bag: TARGET_BAG } }),
    );
    await adaptor.boundary();
    await Promise.all(saves);

    expect(texts).toEqual(["v3"]);
  });

  test("★ an author's `bag` field routes nothing — the cascade decides, and the field rides through whole ★", async () => {
    const puts: Array<{ bag: string | undefined; field: unknown }> = [];
    const orig = store.put.bind(store);
    store.put = async (rec, origin, options) => { puts.push({ bag: options?.bag, field: rec.tiddler["bag"] }); return orig(rec, origin, options); };

    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "saved", bag: "lar:///ha.ka.ba/bags/lares" } });
    await adaptor.boundary();
    await done;

    expect(puts[0]?.bag).toBe(wikiSlotUri("test-wiki", "working"));
    expect(puts[0]?.field).toBe("lar:///ha.ka.ba/bags/lares");
  });

  // The working/canon split (shore-law): a LIVE edit (no explicit bag) routes
  // via the cascade to the per-wiki working write layer — NOT straight into
  // canon. The wiring lives in island-recipe.ts (current-wiki-bag → the working
  // slot); this witnesses the routing semantics with the real per-wiki slot.
  test("live lar: edit (no explicit bag) → cascade routes to the working layer, not canon", async () => {
    const workingSlot = wikiSlotUri("test-wiki", "working");
    tw5.tiddlerTexts.set(CURRENT_WIKI_BAG, workingSlot);
    const bags: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, origin, options) => { bags.push(options?.bag ?? ""); return orig(rec, origin, options); };

    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "a live working edit" } });
    await adaptor.boundary();
    await done;

    expect(bags).toContain(workingSlot);                  // saved to the live write layer
    expect(bags).not.toContain("lar:///ha.ka.ba/bags/lares"); // never straight into canon
  });

  test("$:/temp/ title → cascade routes to the per-wiki temp layer", async () => {
    const bags: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, origin, options) => { bags.push(options?.bag ?? ""); return orig(rec, origin, options); };

    const done = adaptor.saveTiddler({ fields: { title: "$:/temp/x" } });
    await adaptor.boundary();
    await done;

    expect(bags).toContain(wikiSlotUri("test-wiki", "temp"));
  });

  // The LOCAL layout's story rests in the island's own temp layer; the FACE layout's story rides the personal layer
  // (lar:///story.layouts.two/each-river-its-titles).
  test("$:/StoryList → cascade routes to the per-wiki temp layer", async () => {
    const bags: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, origin, options) => { bags.push(options?.bag ?? ""); return orig(rec, origin, options); };

    const done = adaptor.saveTiddler({ fields: { title: "$:/StoryList" } });
    await adaptor.boundary();
    await done;

    expect(bags).toContain(wikiSlotUri("test-wiki", "temp"));
    expect(bags).not.toContain(wikiSlotUri("test-wiki", "personal"));
  });

  test("$:/lares/story/face → cascade routes to the per-wiki personal layer", async () => {
    const bags: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, origin, options) => { bags.push(options?.bag ?? ""); return orig(rec, origin, options); };

    const done = adaptor.saveTiddler({ fields: { title: "$:/lares/story/face" } });
    await adaptor.boundary();
    await done;

    expect(bags).toContain(wikiSlotUri("test-wiki", "personal"));
  });

  /**
   * A PLAIN TITLE PERSISTS. The cascade answers WHICH slot, never WHETHER to write — everything a
   * hand edits and saves travels through the CRDT and round-trips, and the trailing catch-all rule
   * carries every title no earlier rule claimed to the write layer. `routing-totality` holds the
   * whole law against a real wiki; this holds the adaptor's own leg of it.
   */
  test("plain text title (the cascade's catch-all) → the write layer", async () => {
    const puts: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, o) => { puts.push(rec.tiddler.title); return orig(rec, o); };

    const done = adaptor.saveTiddler({ fields: { title: "Some Plain Tiddler", text: "kalo" } });
    await adaptor.boundary();
    await done;
    expect(puts).toContain("Some Plain Tiddler");
  });

  /**
   * THE VOLATILE VM PLANE NEVER PERSISTS. `lar:///lararium.local.vm/verbs/<id>` is the daemon wiki's
   * own scratch — verb-tiddler names it "daemon TW5 wiki scratch, never synced", and verb-dispatcher
   * says durable meaning begins at the OUTCOME. The invocation carries the caller's whole payload, so
   * a corpus-scale `act LOAD` writes ~7 MB of carriers into it; persisting that put the entire corpus
   * into the CRDT a SECOND time as one monolithic record, and applying that change blew the automerge
   * WASM module's 4 GiB linear-memory ceiling (`rust_oom` → `Module terminated`) — after which the
   * mirror projected nothing at all. The `[prefix[lar:]…]` catch-all admitted it; only a rule that
   * NAMES the volatile plane can withhold it.
   */
  test("a volatile-VM verb invocation is withheld — the scratch plane never reaches a bag", async () => {
    const puts: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, o) => { puts.push(rec.tiddler.title); return orig(rec, o); };

    // Never `await` the save here: a WITHHELD save resolves at once, an ADMITTED one resolves only
    // after the debounce flush — so awaiting first turns "it wrote" into a test TIMEOUT, a red for
    // the wrong reason that reads identical to the cure landing. Flush, then read what was put.
    void adaptor.saveTiddler({ fields: { title: `${VERB_URI_PREFIX}sha256:deadbeef`, text: "the whole corpus payload" } });
    await adaptor.boundary();
    expect(puts).toHaveLength(0);
  });

  /** CONTROL — the withholding names the VOLATILE plane, not `lar:` at large: an ordinary carrier still lands. */
  test("CONTROL: an ordinary lar: carrier still routes to the write layer", async () => {
    const puts: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, o) => { puts.push(rec.tiddler.title); return orig(rec, o); };

    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "a carrier" } });
    await adaptor.boundary();
    await done;
    expect(puts).toContain(LAR_URI);
  });

  /** The named exclusion still withholds — and it is the ONLY thing that does. */
  test("the engine's own bytes are withheld by the rule that names them", async () => {
    const puts: string[] = [];
    const orig = store.put.bind(store);
    store.put = async (rec, o) => { puts.push(rec.tiddler.title); return orig(rec, o); };

    const done = adaptor.saveTiddler({ fields: { title: "$:/core", text: "megabytes of engine" } });
    await adaptor.boundary();
    await done;
    expect(puts).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Cascade drift guard — the outbound tests above route against an in-test copy
// of the cascade; bind that copy to the SHIPPED lar-bag-paths.tid so the
// "live edit → working" witness can never silently drift from the real config.
// (The live-VM saveTiddler path is unit-witnessed only — the cascade runs in
// the wiki VM, worker-bound in node and dropped from the browser harness, so
// no clean e2e surface drives it; the working→wikis/ disk leg is e2e-witnessed
// in tests/e2e/working-loop. This guard keeps the unit witness truthful.)
// ---------------------------------------------------------------------------

describe("IslandAdaptor — cascade config drift guard", () => {
  test("the in-test cascade mirrors the SHIPPED lar-bag-paths.tid exactly", () => {
    const tw5 = new FakeTW5Engine();
    const inTest = (tw5.wiki.getTiddlerText(BAG_PATHS_CONFIG, "") ?? "").trim();
    expect(inTest).toBe(shippedCascadeBody());
  });

  test("the shipped cascade routes a bare lar: edit to {current-wiki-bag} (the write-layer invariant)", () => {
    // island-recipe seeds current-wiki-bag → working for a granted content wiki;
    // this rule is what carries a live lar: edit there instead of straight to canon.
    expect(shippedCascadeBody()).toContain(`[prefix[lar:]then{${CURRENT_WIKI_BAG}}]`);
  });
});

describe("IslandAdaptor — outbound deleteTiddler", () => {
  test("★ an engine delete over nothing beneath leaves no tombstone: the record retracts to absent ★", async () => {
    const tw5     = new FakeTW5Engine();
    const store   = new MemoryTiddlerStore();
    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();

    await store.put({ tiddler: { title: LAR_URI, bag: TARGET_BAG, text: "exist" } }, crdtRemote());

    const tombstones: string[] = [];
    const orig = store.tombstone.bind(store);
    store.tombstone = async (t, o) => { tombstones.push(t); return orig(t, o); };

    await Promise.all([adaptor.deleteTiddler(LAR_URI), adaptor.boundary()]);
    expect(tombstones).toEqual([]);
    expect(await store.get(LAR_URI), "the record leaves its layer; no kāpae stands in its place").toBeNull();
  });

  /**
   * A fake engine whose wiki HOLDS what lands, as TiddlyWiki does: the landed ledger keeps the wiki's value, so a record the wave
   * landed reads as landed and a delete of it leaves (the base fake answers every `getTiddler` undefined, which reads as a title
   * nobody holds).
   */
  function holdingEngine(): FakeTW5Engine {
    const engine = new FakeTW5Engine();
    const held = new Map<string, { fields: TW5FieldsMap }>();
    const wiki = engine.wiki as unknown as Record<string, unknown>;
    const add = engine.wiki.addTiddler, del = engine.wiki.deleteTiddler;
    wiki["addTiddler"] = (tiddler: { fields?: TW5FieldsMap } | TW5FieldsMap): void => {
      add(tiddler);
      const fields = (tiddler && typeof tiddler === "object" && "fields" in tiddler && tiddler.fields) ? tiddler.fields as TW5FieldsMap : tiddler as TW5FieldsMap;
      held.set(String(fields["title"]), { fields });
    };
    wiki["deleteTiddler"] = (title: string): void => { del(title); held.delete(title); };
    wiki["getTiddler"] = (title: string) => held.get(title);
    // The fake's applier only records each change; here it also lands it in the wiki, as the engine's crest door does.
    const apply = engine.$tw.lares.applyNalu;
    engine.$tw.lares.applyNalu = (change: LarTiddlerChange): void => {
      apply(change);
      if (change.record && !change.record.meta?.deleted) held.set(change.title, { fields: change.record.tiddler as TW5FieldsMap });
      else held.delete(change.title);
    };
    return engine;
  }

  /** The stacks the two controls share: a writable canon layer beneath the working layer, the default writable. */
  const WORKING = wikiSlotUri("test-wiki", "working");
  const CANON = "lar:///ha.ka.ba/bags/writable-canon";
  function stackOf(): { composite: CompositeStore; working: MemoryTiddlerStore; canon: MemoryTiddlerStore } {
    const working = new MemoryTiddlerStore();
    const canon = new MemoryTiddlerStore();
    const composite = new CompositeStore();
    composite.addLayer({ bagId: CANON, store: canon, writable: true, defaultWritable: false });
    composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
    return { composite, working, canon };
  }

  test("★ a record only the working layer holds leaves plainly, with no kāpae over it ★", async () => {
    vi.useFakeTimers();
    const { composite, working, canon } = stackOf();
    const adaptor = new IslandAdaptor(holdingEngine() as never, composite, INSTANCE_ID);
    adaptor.start();
    await working.put({ tiddler: { title: LAR_URI, text: "mine" } }, crdtRemote());
    await vi.advanceTimersByTimeAsync(1);
    const deleted = adaptor.deleteTiddler(LAR_URI);
    await adaptor.boundary();
    await deleted;
    adaptor.stop();
    vi.useRealTimers();
    expect(await working.get(LAR_URI)).toBeNull();
    expect(await canon.get(LAR_URI)).toBeNull();
  });

  test("★ CONTROL: a delete over a lower canon title still raises the kāpae, so the browser's delete keeps the canon record hidden ★", async () => {
    vi.useFakeTimers();
    const { composite, working, canon } = stackOf();
    const adaptor = new IslandAdaptor(holdingEngine() as never, composite, INSTANCE_ID);
    adaptor.start();
    await canon.put({ tiddler: { title: LAR_URI, text: "canon" } }, crdtRemote());
    await vi.advanceTimersByTimeAsync(1);
    const deleted = adaptor.deleteTiddler(LAR_URI);
    await adaptor.boundary();
    await deleted;
    adaptor.stop();
    vi.useRealTimers();
    expect((await working.get(LAR_URI))?.meta?.deleted, "the working layer shadows the canon record").toBe(true);
    expect((await canon.get(LAR_URI))?.meta?.deleted, "canon keeps its own record").not.toBe(true);
  });

  /** Delete a record only the working layer holds, over `composite`; answers the working layer's record after. */
  async function deleteWorkingOnly(composite: CompositeStore, working: MemoryTiddlerStore): Promise<LarTiddlerRecord | null> {
    vi.useFakeTimers();
    const adaptor = new IslandAdaptor(holdingEngine() as never, composite, INSTANCE_ID);
    adaptor.start();
    await working.put({ tiddler: { title: LAR_URI, text: "mine" } }, crdtRemote());
    await vi.advanceTimersByTimeAsync(1);
    const deleted = adaptor.deleteTiddler(LAR_URI);
    await adaptor.boundary();
    await deleted;
    adaptor.stop();
    vi.useRealTimers();
    return working.get(LAR_URI);
  }

  test("★ a recipe slot beneath the working layer the composer could not reach counts as holding the title: the engine delete raises the kāpae, so a face that reaches that bag never sees its record surface ★", async () => {
    // A shared working layer [working, realm canon R, canon]: this face reaches no R, and R may hold the title.
    const realm = "lar:///ha.ka.ba/bags/realm-r";
    const { composite, working } = stackOf();
    composite.markUnreached([WORKING, realm, CANON], [realm]);
    expect((await deleteWorkingOnly(composite, working))?.meta?.deleted, "a kāpae over the unread layer").toBe(true);
  });

  test("★ a mounted layer beneath that stands in for an unread document (a degraded, pending or late blank) counts as holding the title: the delete raises the kāpae ★", async () => {
    const working = new MemoryTiddlerStore();
    const blank = Object.assign(new MemoryTiddlerStore(), { unknown: () => true });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: CANON, store: blank, writable: false });
    composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
    expect((await deleteWorkingOnly(composite, working))?.meta?.deleted, "a kāpae over the stand-in").toBe(true);
  });

  test("CONTROL: an unreached slot or a stand-in ABOVE the working layer, or a stand-in released, leaves the plain retract", async () => {
    const { composite, working } = stackOf();
    composite.markUnreached([wikiSlotUri("test-wiki", "draft"), WORKING, CANON], [wikiSlotUri("test-wiki", "draft")]);
    expect(await deleteWorkingOnly(composite, working), "nothing unread beneath: plain").toBeNull();
    let unread = true;
    const released = new MemoryTiddlerStore();
    const blank = Object.assign(new MemoryTiddlerStore(), { unknown: () => unread });
    const stacked = new CompositeStore();
    stacked.addLayer({ bagId: CANON, store: blank, writable: false });
    stacked.addLayer({ bagId: WORKING, store: released, writable: true, defaultWritable: true });
    unread = false;
    expect(await deleteWorkingOnly(stacked, released), "the real document merged in, and it holds nothing: plain").toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Apply-flag observation — outbound classification uses landed state, not the engine flag.
// ---------------------------------------------------------------------------

describe("IslandAdaptor — the apply flag does not classify a hand", () => {
  test("saveTiddler still leaves its explicitly supplied state while the flag is raised", async () => {
    vi.useFakeTimers();
    const tw5     = new FakeTW5Engine();
    const store   = new MemoryTiddlerStore();
    const adaptor = new IslandAdaptor(tw5 as never, asIslandStoreThroughPut(store), INSTANCE_ID);
    adaptor.start();

    let putCount = 0;
    const orig = store.put.bind(store);
    store.put = async (rec, o) => { putCount++; return orig(rec, o); };

    tw5.applying = true;
    const saved = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "hand", bag: TARGET_BAG } });
    await adaptor.boundary();
    await saved;

    expect(putCount).toBe(1);
    await adaptor.stop();
    vi.useRealTimers();
  });

  test("deleteTiddler leaves its explicitly supplied state while the flag is raised", async () => {
    vi.useFakeTimers();
    const tw5     = new FakeTW5Engine();
    const store   = new MemoryTiddlerStore();
    const adaptor = new IslandAdaptor(tw5 as never, asIslandStoreThroughPut(store), INSTANCE_ID);
    adaptor.start();

    await store.put({ tiddler: { title: LAR_URI, text: "exist" } }, crdtRemote());
    let leaveCount = 0;
    const orig = store.remove.bind(store);
    store.remove = async (t, o, opts) => { leaveCount++; return orig(t, o, opts); };

    tw5.applying = true;
    const deleted = adaptor.deleteTiddler(LAR_URI);
    await adaptor.boundary();
    await deleted;

    expect(leaveCount, "nothing lies beneath, so the delete retracts the record").toBe(1);
    await adaptor.stop();
    vi.useRealTimers();
  });
});

// ---------------------------------------------------------------------------
// The family write — a re-split lands as ONE change, in the bag its members live in
// ---------------------------------------------------------------------------

describe("IslandAdaptor — the family write", () => {
  const WORKING = wikiSlotUri("test-wiki", "working");
  const DEFAULT = "lar:///ha.ka.ba/bags/writable-canon";
  let tw5: FakeTW5Engine;

  beforeEach(() => { vi.useFakeTimers(); tw5 = new FakeTW5Engine(); });
  afterEach(() => { vi.useRealTimers(); });


  /** A composite with a writable canon layer (`fallback`) beneath the working layer, the default
   *  writable — a tombstone misrouted beneath the working layer reads plainly. */
  function twoBagComposite(): { composite: CompositeStore; working: MemoryTiddlerStore; fallback: MemoryTiddlerStore } {
    const working  = new MemoryTiddlerStore();
    const fallback = new MemoryTiddlerStore();
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DEFAULT, store: fallback, writable: true, defaultWritable: false });
    composite.addLayer({ bagId: WORKING, store: working,  writable: true, defaultWritable: true });
    return { composite, working, fallback };
  }

  test("★ a re-split that writes the root, adds a child and tombstones an orphan lands in ONE writeFamily ★", async () => {
    tw5.tiddlerFields.set(`${LAR_URI}#/old`, { title: `${LAR_URI}#/old`, "$fragment-parent": LAR_URI, text: "old" });
    const store = new MemoryTiddlerStore();
    const families: Array<{ puts: string[]; tombstones: string[]; bag: string | undefined }> = [];
    const singles: string[] = [];
    const s = store as unknown as Record<string, unknown>;
    s["writeFamily"] = async (puts: LarTiddlerRecord[], tombstones: string[], _o: ChangeOrigin, opts?: { bag?: string }) => {
      families.push({ puts: puts.map((r) => r.tiddler.title), tombstones: [...tombstones], bag: opts?.bag });
    };
    const put = store.put.bind(store);
    store.put = async (rec, o, opts) => { singles.push(`put ${rec.tiddler.title}`); return put(rec, o, opts); };
    const tomb = store.tombstone.bind(store);
    store.tombstone = async (t, o) => { singles.push(`tombstone ${t}`); return tomb(t, o); };

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStore(store), INSTANCE_ID);
    adaptor.start();
    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "<<~ ahu slot=`#/new`>>\n\nfresh\n\n<<~/ahu>>" } });
    await adaptor.boundary();
    await done;
    adaptor.stop();

    expect(singles).toEqual([]);
    expect(families).toEqual([{ puts: [LAR_URI, `${LAR_URI}#/new`], tombstones: [`${LAR_URI}#/old`], bag: WORKING }]);
  });

  test("★ an orphan's tombstone lands in the working layer the child lives in, never a layer beneath ★", async () => {
    tw5.tiddlerFields.set(`${LAR_URI}#/old`, { title: `${LAR_URI}#/old`, "$fragment-parent": LAR_URI, text: "old" });
    const { composite, working, fallback } = twoBagComposite();
    await working.put({ tiddler: { title: `${LAR_URI}#/old`, text: "old" } }, localOrigin());

    const adaptor = new IslandAdaptor(tw5 as never, composite, INSTANCE_ID);
    adaptor.start();
    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "<<~ ahu slot=`#/new`>>\n\nfresh\n\n<<~/ahu>>" } });
    await adaptor.boundary();
    await done;
    adaptor.stop();

    expect((await working.get(`${LAR_URI}#/old`))?.meta?.deleted).toBe(true);
    expect(await fallback.get(`${LAR_URI}#/old`)).toBeNull();
  });

  test("★ an orphan that arrived from another bag is shadowed from the working layer, never written there ★", async () => {
    const OTHER = "lar:///ha.ka.ba/bags/other-writable";
    tw5.tiddlerFields.set(`${LAR_URI}#/old`, { title: `${LAR_URI}#/old`, "$fragment-parent": LAR_URI, text: "old" });
    const { composite, working, fallback } = twoBagComposite();
    const other = new MemoryTiddlerStore(OTHER);
    // OTHER mounts beneath the working layer: a library bag this wiki can write.
    composite.addLayer({ bagId: OTHER, store: other, writable: true, defaultWritable: false }, 0);

    const adaptor = new IslandAdaptor(tw5 as never, composite, INSTANCE_ID);
    adaptor.start();
    // The child arrives inbound from OTHER: the store holds it and its envelope names the bag.
    await other.put({ tiddler: { title: `${LAR_URI}#/old`, text: "old" } }, crdtRemote());
    await vi.advanceTimersByTimeAsync(1);
    expect(adaptor.ledger.landedOf(`${LAR_URI}#/old`)?.bag).toBe(OTHER);
    const done = adaptor.saveTiddler({ fields: { title: LAR_URI, text: "<<~ ahu slot=`#/new`>>\n\nfresh\n\n<<~/ahu>>" } });
    await adaptor.boundary();
    await done;
    adaptor.stop();

    expect((await other.get(`${LAR_URI}#/old`))?.meta?.deleted, "the bag beneath keeps its live record").not.toBe(true);
    expect((await working.get(`${LAR_URI}#/old`))?.meta?.deleted).toBe(true);
    expect(await fallback.get(`${LAR_URI}#/old`)).toBeNull();
  });

  test("★ a draft keeps its ahu bodies whole — a draft never splits ★", async () => {
    const DRAFT = `Draft of '${LAR_URI}' by Alice`;
    const body = "lead\n\n<<~ ahu slot=`#/a`>>\n\nalpha body\n\n<<~/ahu>>\n";
    const store = new MemoryTiddlerStore();
    const titles: string[] = [];
    const put = store.put.bind(store);
    store.put = async (rec, o, opts) => { titles.push(rec.tiddler.title); return put(rec, o, opts); };

    const adaptor = new IslandAdaptor(tw5 as never, asIslandStoreThroughPut(store), INSTANCE_ID);
    adaptor.start();
    const done = adaptor.saveTiddler({ fields: { title: DRAFT, "draft.of": LAR_URI, "draft.title": LAR_URI, text: body } });
    await adaptor.boundary();
    await done;
    adaptor.stop();

    expect(titles).toEqual([DRAFT]);
    expect((await store.get(DRAFT))?.tiddler.text).toBe(body);
    // The draft's would-be children never land at the target's own slots either.
    expect(await store.get(`${LAR_URI}#/a`)).toBeNull();
  });
});
