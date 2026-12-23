/**
 * oracle-shelf-reaches-the-cast — the witness for lar:///library.oracle.speaks read through the library wiki: the oracle
 * shelves rest in the library realm (`realms/library/bags/library/ha.ka.ba/lares/library/oracles/<kind>/`), poured into the
 * library realm's canon bag `lar:///ha.ka.ba/bags/library`, which only the library wiki stacks (the operator's ruling,
 * 2026-12-17). The consult reads each shelf's index and every reading through `recipe: library`, with no pack, as the
 * vessel's daemon does, and lands its record in the caster's own wiki.
 *
 * The rig authors each shelf as scratch carriers laid the way the realm lays them (an index declaring three-coins, the
 * hexagram-15 reading) under a scratch house's `realms/library/`, reads them back through the vessel's own deserializer and
 * seats them in the library bag of a library wiki of their own. The daemon wiki holds no shelf record. The record shape
 * stands as a fixture too (a carrier whose `#/record` calls a law naming four slots): canon's own record words meet the verb
 * in oracle-cast-verb.test.ts, and this witness reads no checkout `.mem` as text. One cast per shelf kind lands its record in
 * the daemon wiki, whose readings slot transcludes the shelf's reading, and renders to the shelf's own words where the
 * library wiki composes it. The inline words the answer carries serve as BODIES by cid: the shelf's index line names the cid,
 * and `resolveByCid` answers the bytes the scratch realm's git holds at the pinned commit, read through the node's own reader.
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { LARARIUM_BAG, LIBRARY_BAG } from "@lararium/mesh/wiki-recipe";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { ORACLE_LIBRARY_RECIPE, readingTitle } from "@lararium/mesh/oracle-cast";
import { RECORD_SLOT, ORACLE_CARRIER, kaheaTarget, recordSlots, parseHasLines } from "@lararium/mesh/oracle-record";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeOracleCastReactor } from "../src/oracle-cast-verb.js";
import { libraryIndexTitle, renderShelfTable } from "@lararium/mesh/library-tier";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Rec = Record<string, string | string[]>;
const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const AT = "2026-12-17T09:00:00.000Z";
const SHELF_PREFIX = "lar:///ha.ka.ba/lares/library/oracles/";
const KINDS = ["doa", "e-jing"] as const;

// ── THE SCRATCH REALM: each shelf's carriers rest as the library realm lays them, under its own `bags/library/` ───────────
const house = mkdtempSync(join(tmpdir(), "lar-oracle-shelf-"));
afterAll(() => rmSync(house, { recursive: true, force: true }));
const realmShelf = (kind: string): string => join(house, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", "oracles", kind);
const proseOf = (kind: string): string => `The ${kind} fixture speaks of a quiet modesty: the work is seen without a podium, and the road stays open.`;

function carrier(title: string, meta: string, body: string): string {
  return [
    "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${title}\`>>`, "<<^ code=`&#x0002;`>>", "",
    "```toml meta", meta, `title = "${title}"`, 'type = "text/memetic-wikitext+tiddlywiki"', `uri-path = "${title.slice("lar:///".length)}"`, "```", "",
    body, "", "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
  ].join("\n");
}

function standShelf(kind: string): void {
  const dir = realmShelf(kind);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.mem"), carrier(`${SHELF_PREFIX}${kind}/index`, 'method = "three-coins"',
    `<<~ ahu slot=\`#/head\`>>\n\n! The ${kind} fixture shelf\n\n<<~/ahu>>`), "utf8");
  writeFileSync(join(dir, "hexagram-15.mem"), carrier(readingTitle(kind as (typeof KINDS)[number], 15),
    [`attribution = "the ${kind} fixture, authored by this witness"`, 'caption = "15. Modesty"', "hexagram = 15", 'lines = "0 0 1 0 0 0"'].join("\n"),
    `<<~ ahu slot=\`#/reading\`>>\n\n! ䷎ 15. Modesty\n\n${proseOf(kind)}\n\n<<~/ahu>>`), "utf8");
}
for (const kind of KINDS) standShelf(kind);

/** Each reading's bytes by cid, as the realm's git serves them, and the shelf index line naming that cid. */
const BODIES = new Map<string, Uint8Array>();
function shelfIndex(kind: string): Rec {
  const body = new Uint8Array(readFileSync(join(realmShelf(kind), "hexagram-15.mem")));
  const cid = sha256HexBytesSync(body);
  BODIES.set(cid, body);
  const table = renderShelfTable([{ cid, name: "hexagram-15.mem", kind, size: body.byteLength, mediaType: "text/plain", integrity: niUriSha256FromHex(cid), rests: { realm: "library", commit: "b".repeat(40), path: `shelves/${kind}/hexagram-15.mem` } }]);
  return { title: libraryIndexTitle(kind), text: `! Library — ${kind}\n\n${table}\n`, "$origin-bag": LIBRARY_BAG };
}

/** Every record a carrier stands, read through the vessel's own deserializer and seated in the bag that holds it. */
function seated(records: Array<Record<string, unknown>>, bag: string): Rec[] {
  return records.map((r) => {
    const out: Rec = { "$origin-bag": bag };
    for (const [k, v] of Object.entries(r)) if (v !== undefined) out[k] = Array.isArray(v) ? v.map(String) : String(v);
    return out;
  });
}

/** One shelf, whole, as the library bag holds it: each carrier in the shelf folder, seated in that bag. */
function shelfRecords(kind: string): Rec[] {
  return readdirSync(realmShelf(kind)).filter((f) => f.endsWith(".mem")).sort().flatMap((f) =>
    seated(memeticWikitextDeserializer(readFileSync(join(realmShelf(kind), f), "utf8"), { title: `${SHELF_PREFIX}${kind}/${f.slice(0, -".mem".length)}` }), LIBRARY_BAG));
}

// ── THE RECORD SHAPE: a carrier whose `#/record` calls a law, the law naming the record's four slots ──────────────────────
const LAW = "lar:///ha.ka.ba/test/oracle-shelf/record-law";
const LAW_RECORD = [
  "<<has entity=`slot` name=`#/ground` params=`fills/ground ~ what the seat stood on`>>",
  "<<has entity=`slot` name=`#/question` params=`fills/uncertain ~ the uncertainty and its one query`>>",
  "<<has entity=`slot` name=`#/figure` params=`fills/figure ~ the throw`>>",
  "<<has entity=`slot` name=`#/readings` params=`fills/readings ~ every reading the shelf holds for the figure`>>",
].join("\n");
function recordCanon(): Rec[] {
  const lares = bagUri("lararium");
  return [
    { title: ORACLE_CARRIER, text: "", "$origin-bag": lares },
    { title: `${ORACLE_CARRIER}${RECORD_SLOT}`, text: `<<~ kahea uri=\`${LAW}${RECORD_SLOT}\`>>`, "$origin-bag": lares },
    { title: LAW, text: "", "$origin-bag": lares },
    { title: `${LAW}${RECORD_SLOT}`, text: LAW_RECORD, "$origin-bag": lares },
  ];
}

const ctxOf = (composite: CompositeStore): VerbContext => ({
  daemon: composite,
  invocation: { requestId: "r", title: "t", action: "oracle-cast", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "" } as unknown as Verb,
  cap: async () => ({ ok: true }),
} as VerbContext);

describe.skipIf(wikiSkip)(`oracle-shelf-reaches-the-cast — each shelf the library realm carries casts through the library wiki with no pack${skipNote}`, () => {
  test("each shelf stands in the library bag, its index declaring three-coins", () => {
    for (const kind of KINDS) {
      const index = shelfRecords(kind).find((r) => r["title"] === `${SHELF_PREFIX}${kind}/index`);
      expect(index?.["method"], kind).toBe("three-coins");
      expect(index?.["$origin-bag"], kind).toBe(LIBRARY_BAG);
    }
  });

  for (const kind of KINDS) {
    test(`a cast jing=oracle/${kind}/hexagram lands its record, whose readings slot transcludes the shelf's ${kind} reading and renders the shelf's words`, async () => {
      const shelf = shelfRecords(kind);
      const record = recordCanon();
      expect(kaheaTarget(String(record[1]!["text"]))?.uri, "the carrier calls the law").toBe(LAW);
      const slotNames = recordSlots(parseHasLines(LAW_RECORD)).map((s) => s.name);
      expect(slotNames).toHaveLength(4);
      // THE DAEMON WIKI: the house canon read-only beneath the daemon's own writable layer, holding the record shape and no shelf.
      const engine = await bootTestWiki({ tiddlers: [...record, { title: WORKING_POINTER, text: DAEMON }] });
      const composite = new CompositeStore();
      composite.addLayer({ bagId: LARARIUM_BAG, store: new MemoryTiddlerStore(LARARIUM_BAG), writable: false });
      composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
      // THE LIBRARY WIKI: the realm's canon bag, read-only, the only layer that holds the shelf.
      const library = await bootTestWiki({ tiddlers: [...shelf, shelfIndex(kind), { title: WORKING_POINTER, text: LIBRARY_BAG }] });
      const libraryComposite = new CompositeStore();
      libraryComposite.addLayer({ bagId: LIBRARY_BAG, store: new MemoryTiddlerStore(LIBRARY_BAG), writable: false });
      const wikis = { of: async (slug: string) => (slug === ORACLE_LIBRARY_RECIPE ? { tw5: library, composite: libraryComposite } : null) };
      expect(engine.wiki.filterTiddlers(`[prefix[${SHELF_PREFIX}]]`), "the daemon wiki holds no shelf").toEqual([]);
      // NO PACK: the vessel's daemon registers the verb with no `packed` source; the library wiki answers alone.
      const cast = makeOracleCastReactor({ composite, tw5: engine, wikis, resolveByCid: async (cid) => BODIES.get(cid) ?? null }, {});
      const out = await cast({ recipe: "default", jing: `oracle/${kind}/hexagram`, caster: "operator", coins: "889688", asking: `which road, by ${kind}?`, uncertain: "two roads, neither walked", at: AT }, ctxOf(composite));
      expect(out).toMatchObject({ band: "answered", created: true, method: "three-coins" });
      // The answer carries the library's words inline, read through the library wiki.
      const read = (out["readings"] as Array<Record<string, unknown>>).find((r) => r["title"] === readingTitle(kind, 15));
      expect(String(read?.["text"] ?? "")).toContain(proseOf(kind).slice(0, 40));

      const title = String(out["title"]);
      expect(engine.wiki.getTiddler(title)?.fields["method"]).toBe("three-coins");
      const readings = String(engine.wiki.getTiddler(`${title}${slotNames[3]!}`)?.fields["text"] ?? "");
      const reading = readingTitle(kind, 15);
      expect(readings).toContain(`{{${reading}#/reading}}`);
      expect(readings).toContain(`{{${reading}!!attribution}}`);

      // The transclusion lands on the shelf's own words where the library wiki composes them: the rendered slot carries the
      // fixture reading's prose and caption.
      const rendered = library.wiki.renderText("text/plain", "text/vnd.tiddlywiki", readings);
      expect(rendered).toContain(proseOf(kind).slice(0, 40));
      expect(rendered).toContain("15. Modesty");
    }, 60_000);
  }
});
