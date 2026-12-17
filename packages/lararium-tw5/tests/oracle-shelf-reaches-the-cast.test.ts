/**
 * oracle-shelf-reaches-the-cast — the witness for lar:///library.oracle.speaks after the baked pack burned (b6f60f652): the
 * consult reads its shelf from the wiki's stack alone, so a shelf the checkout carries casts only where its carriers rest in a
 * bag every stack composes (`bags/lares`, the system canon on every floor). The rig stands each shelf from the checkout's own
 * files and hands the verb no pack, as the vessel's daemon does: one cast per shelf kind lands its OODA-HA meme, and that
 * record's readings slot transcludes the shelf's hexagram reading, which renders to the shelf's own words.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { readingTitle } from "@lararium/mesh/oracle-cast";
import { RECORD_SLOT, ORACLE_CARRIER, kaheaTarget, recordSlots, parseHasLines } from "@lararium/mesh/oracle-loop";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeOracleCastReactor } from "../src/oracle-cast-verb.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const AT = "2026-12-17T09:00:00.000Z";
/** The shelves rest in the system canon, the bag every floor carries (genesis-floor: `lares` always). */
const SHELVES = new URL("../../../bags/lares/ha.ka.ba/lares/library/oracles/", import.meta.url);
const KINDS = readdirSync(SHELVES).sort();

/** Every record a checkout carrier stands, read through the vessel's own deserializer and seated in the daemon's bag. */
function carrierRecords(url: URL, title: string): Array<Record<string, string | string[]>> {
  return memeticWikitextDeserializer(readFileSync(url, "utf8"), { title }).map((r) => {
    const out: Record<string, string | string[]> = { "$origin-bag": DAEMON };
    for (const [k, v] of Object.entries(r)) if (v !== undefined) out[k] = Array.isArray(v) ? v.map(String) : String(v);
    return out;
  });
}

/** One shelf, whole: its index and every reading beside it. */
function shelfRecords(kind: string): Array<Record<string, string | string[]>> {
  return readdirSync(new URL(`${kind}/`, SHELVES)).filter((f) => f.endsWith(".mem")).flatMap((f) =>
    carrierRecords(new URL(`${kind}/${f}`, SHELVES), `lar:///ha.ka.ba/lares/library/oracles/${kind}/${f.slice(0, -".mem".length)}`));
}

/** The record canon the carrier calls, from the checkout's own files. */
function recordCanon(): Array<Record<string, string | string[]>> {
  const carrier = carrierRecords(new URL("../../../bags/lares/library.oracle.speaks.mem", import.meta.url), ORACLE_CARRIER);
  const call = kaheaTarget(String(carrier.find((r) => r["title"] === `${ORACLE_CARRIER}${RECORD_SLOT}`)?.["text"] ?? ""))!;
  const law = carrierRecords(new URL(`../../../bags/lares/${call.uri.slice("lar:///".length)}.mem`, import.meta.url), call.uri);
  return [...carrier, ...law];
}

const ctxOf = (composite: CompositeStore): VerbContext => ({
  daemon: composite,
  invocation: { requestId: "r", title: "t", action: "oracle-cast", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "" } as unknown as Verb,
  cap: async () => ({ ok: true }),
} as VerbContext);

describe.skipIf(wikiSkip)(`oracle-shelf-reaches-the-cast — each shelf the checkout carries casts with no pack${skipNote}`, () => {
  test("the checkout carries the e-jing and doa shelves in the system canon, each index declaring three-coins", () => {
    expect(KINDS).toEqual(["doa", "e-jing"]);
    for (const kind of KINDS) {
      const index = shelfRecords(kind).find((r) => r["title"] === `lar:///ha.ka.ba/lares/library/oracles/${kind}/index`);
      expect(index?.["method"], kind).toBe("three-coins");
    }
  });

  for (const kind of ["e-jing", "doa"]) {
    test(`RED: a cast by=${kind} lands its record, whose readings slot transcludes the ${kind} reading and renders the shelf's words`, async () => {
      const shelf = shelfRecords(kind);
      const record = recordCanon();
      const slotNames = recordSlots(parseHasLines(String(record.find((r) => String(r["title"]).endsWith(RECORD_SLOT) && r["title"] !== `${ORACLE_CARRIER}${RECORD_SLOT}`)?.["text"] ?? ""))).map((s) => s.name);
      const engine = await bootTestWiki({ tiddlers: [...record, ...shelf, { title: WORKING_POINTER, text: DAEMON }] });
      const composite = new CompositeStore();
      composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
      // NO PACK: the vessel's daemon registers the verb with no `packed` source since the pack burned; the stack answers alone.
      const cast = makeOracleCastReactor({ composite, tw5: engine });
      const out = await cast({ recipe: "default", by: kind, caster: "operator", coins: "889688", asking: `which road, by ${kind}?`, uncertain: "two roads, neither walked", at: AT }, ctxOf(composite));
      expect(out).toMatchObject({ band: "answered", created: true });

      const title = String(out["title"]);
      expect(engine.wiki.getTiddler(title)?.fields["method"]).toBe("three-coins");
      const readings = String(engine.wiki.getTiddler(`${title}${slotNames[3]!}`)?.fields["text"] ?? "");
      const reading = readingTitle(kind as "doa" | "e-jing", 15);
      expect(readings).toContain(`{{${reading}#/reading}}`);
      expect(readings).toContain(`{{${reading}!!attribution}}`);

      // The transclusion lands on the shelf's own words: the rendered slot carries the reading's prose.
      const prose = String(shelf.find((r) => r["title"] === `${reading}#/reading`)?.["text"] ?? "").split("\n").map((l) => l.trim())
        .find((l) => l.length > 40 && !/^[!<]/.test(l))!;
      expect(prose, `${reading} carries prose`).toBeTruthy();
      const rendered = engine.wiki.renderText("text/plain", "text/vnd.tiddlywiki", readings);
      expect(rendered).toContain(prose.slice(0, 40));
      expect(rendered).toContain(String(shelf.find((r) => r["title"] === reading)?.["caption"]));
    }, 60_000);
  }
});
