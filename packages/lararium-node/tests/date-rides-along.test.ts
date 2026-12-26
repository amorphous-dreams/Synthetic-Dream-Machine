/**
 * A DATE RESTS IN THE FILE LIKE ANY FIELD: the file holds its tiddler's own drawing, date and all. One rule serves every field: where
 * the drawing moved, the file gets written; where a hand moved the file, its words come in; where they agree, nothing happens.
 * Real wiki, real renders, real files; each case runs over a meme's `.mem` and a plain tiddler's `.tid`.
 */
import { houseSkins, vendoredCore } from "../../lararium-tw5/tests/test-wiki.js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { makeTw5Deserializer } from "../../lararium-tw5/src/action-handler.js";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";
import { exportCarrierFile } from "../../lararium-tw5/src/meme-write.js";
import { canonicalizeCarrierText } from "../../lararium-tw5/src/carrier-canonical.js";
import { canonicalizeNativeCarrierText } from "../../lararium-tw5/src/native-canonical.js";
import { evaluateMeme } from "../../lararium-tw5/src/place-meme.js";
import { memeticWikitextDeserializer } from "../../lararium-tw5/src/deserializer.js";
import { LarDiskProjector } from "./view-projector.js";
import { SyncedTree } from "../src/synced-tree.js";

const BAG = "lar:///ha.ka.ba/bags/dates";
const MEME = "text/memetic-wikitext+tiddlywiki";
const EARLY = "20260101000000000", LATE = "20261225120000000";
const long = new Date(0);

let engine: TW5Engine;
beforeAll(async () => { engine = new TW5Engine(); await engine.boot(vendoredCore(), houseSkins()); });
const made: string[] = [];
afterAll(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });

function rig(name: string, type: string) {
  const dir = mkdtempSync(join(tmpdir(), "lar-dates-")), bases = mkdtempSync(join(tmpdir(), "lar-dates-bases-"));
  made.push(dir, bases);
  const title = `lar:///ha.ka.ba/probe/${name}`, store = new MemoryTiddlerStore(BAG), captured: string[] = [];
  const $tw = engine.$tw as unknown as { Tiddler: new (f: Record<string, unknown>) => unknown; wiki: { addTiddler(t: unknown): void } };
  const say = async (text: string, modified?: string) => {
    const tiddler = { title, type, text, ...(modified === undefined ? {} : { modified }) };
    await store.put({ tiddler }, { kind: "crdt-remote", edgeIsland: "dates" });
    $tw.wiki.addTiddler(new $tw.Tiddler(tiddler));
  };
  const reader = makeTw5Deserializer(engine);
  const sit = async () => {
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: dir }], stores: new Map([[BAG, store]]),
      carrierFileFn: async (uri) => exportCarrierFile(engine, uri),
      canonicalizeFn: canonicalizeCarrierText,
      canonicalizeNativeFn: (uri, ext, body, meta) => canonicalizeNativeCarrierText(reader, uri, ext, body, meta),
      syncedTree: new SyncedTree(bases),
      capture: async (moved) => { captured.push(moved.uri); return { kind: "refused", why: "this rig captures nothing" }; },
    });
    const stop = projector.start(engine); await projector.idle(); await stop();
  };
  const file = () => {
    const found = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(mem|tid)$/.test(f));
    expect(found).toHaveLength(1);
    return join(dir, found[0]!);
  };
  /** Whether a sitting wrote the file: its mark reads long past before, and still does after. */
  const writes = async () => { const at = file(); utimesSync(at, long, long); await sit(); return statSync(at).mtimeMs !== 0; };
  return { title, say, sit, file, writes, captured };
}

describe.each([["a meme", MEME], ["a plain tiddler", "text/vnd.tiddlywiki"]])("%s", (what, type) => {
  const name = (story: string): string => `${story}-${what.replace(/ /g, "-")}`;

  test("a tiddler that gains a date writes its file once, and a start over an agreeing file writes nothing", async () => {
    const r = rig(name("undated"), type);
    await r.say("first words"); await r.sit();
    expect(readFileSync(r.file(), "utf8")).not.toContain("modified");
    await r.say("first words", EARLY);
    expect([await r.writes(), await r.writes()]).toEqual([true, false]);
    expect(readFileSync(r.file(), "utf8")).toMatch(new RegExp(`modified\\s*[:=]\\s*"?${EARLY}`));
    await r.say("second words", LATE);
    expect([await r.writes(), await r.writes(), r.captured]).toEqual([true, false, []]);
    expect(readFileSync(r.file(), "utf8")).toContain(LATE);
  });

  test("a hand that moves the date moves the file, as it would with any field", async () => {
    const r = rig(name("dated"), type);
    await r.say("the words", EARLY); await r.sit();
    writeFileSync(r.file(), readFileSync(r.file(), "utf8").replace(EARLY, LATE));
    expect([await r.writes(), [...new Set(r.captured)]]).toEqual([false, [r.title]]);
  });
});

test("a meme's file that differs from the records in its date alone lands nothing; other words land", async () => {
  const r = rig("arriving", MEME);
  await r.say("the words", EARLY); await r.sit();
  const text = readFileSync(r.file(), "utf8"), held = new Map(memeticWikitextDeserializer(text, { title: r.title }).map((f) => [String(f.title), f]));
  expect(held.get(r.title)!["modified"], "the date reads back off the file").toBe(EARLY);
  const sink = { titles: async () => [...held.keys()], read: async (title: string) => held.get(title) ?? null };
  const ask = async (words: string) => { const { decision } = await evaluateMeme({ uri: r.title, text: words, baseHash: null } as never, sink as never) as { decision: unknown }; return typeof decision === "string" ? decision : (decision as { kind: string }).kind; };
  expect([await ask(text.replace(EARLY, LATE)), await ask(text.replace("the words", "other words"))]).toEqual(["noop", "ingest"]);
});
