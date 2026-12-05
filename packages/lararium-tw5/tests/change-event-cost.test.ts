/**
 * change-event-cost — A WRITE THAT MOVES NO TAG COSTS NO WHOLE-WIKI PASS (lar:///vessel.stops.spinning).
 *
 * The live daemon island spun (one worker near a whole core, the V8 collector threads beside it, door calls past 30 s) because
 * every change event paid whole-wiki passes: TiddlyWiki's tag index drops itself on any write, so the next tag filter (the
 * Background Action dispatcher's, the keyboard manager's) rebuilds it over every tiddler; and each shipped Background Action
 * re-ran its `track-filter` prefix scans over the whole wiki, the herm's eyes four of them with a quadratic result merge. A
 * verb call lands several records, so the passes multiplied with traffic and with the wiki's size.
 *
 * The bound: fifty writes that move no tag (stream entries, the verb trail's shape) rebuild the tag index at most once, and
 * walk the wiki whole (`each`, the source a bare `[prefix[…]]` reads) less than once per write.
 */
import { describe, expect, test } from "vitest";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Indexed = { subIndexers: Array<{ rebuild(): void }> };
type CountedWiki = { getIndexer(name: string): Indexed | null; each(cb: (...a: unknown[]) => void): void; filterTiddlers(f: string): string[] };

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 20));

describe.skipIf(wikiSkip)(`a write that moves no tag costs no whole-wiki pass${skipNote}`, () => {
  test("fifty untagged writes rebuild the tag index at most once and walk the wiki less than once each", async () => {
    const tiddlers = Array.from({ length: 2000 }, (_, i) => ({ title: `lar:///ha.ka.ba/kahua/memory/stream/seed-${i}`, stream: "seed#1", note: `beat ${i}`, text: "" }));
    const engine = await bootTestWiki({ tiddlers });
    const wiki = engine.wiki as unknown as CountedWiki;
    // A tag lookup builds the index once before counting starts.
    wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/BackgroundAction]]");
    await settle();

    let rebuilds = 0;
    for (const sub of wiki.getIndexer("TagIndexer")!.subIndexers) {
      const rebuild = sub.rebuild.bind(sub);
      sub.rebuild = () => { rebuilds++; rebuild(); };
    }
    let walks = 0;
    const each = wiki.each.bind(wiki);
    wiki.each = (cb) => { walks++; each(cb); };

    const WRITES = 50;
    for (let i = 0; i < WRITES; i++) {
      engine.setTiddler({ title: `lar:///ha.ka.ba/kahua/memory/stream/probe-${i}`, stream: "probe#1", note: `probe ${i}`, text: "" });
      await settle();   // the change event dispatches on the next tick, as in a vessel
    }

    expect(rebuilds).toBeLessThanOrEqual(1);
    expect(walks).toBeLessThan(WRITES);
  }, 120_000);

  test("a write that moves a tag still answers in the tag filter", async () => {
    const engine = await bootTestWiki();
    const wiki = engine.wiki as unknown as CountedWiki;
    expect(wiki.filterTiddlers("[tag[probe-tag]]")).toEqual([]);
    engine.setTiddler({ title: "probe-a", tags: "probe-tag", text: "" });
    expect(wiki.filterTiddlers("[tag[probe-tag]]")).toEqual(["probe-a"]);
    engine.setTiddler({ title: "probe-a", tags: "", text: "moved" });
    expect(wiki.filterTiddlers("[tag[probe-tag]]")).toEqual([]);
    // The tag's own `list` orders its members: a move there re-sorts with no member's tags moving.
    engine.setTiddler({ title: "probe-b", tags: "probe-tag", text: "" });
    engine.setTiddler({ title: "probe-c", tags: "probe-tag", text: "" });
    engine.setTiddler({ title: "probe-tag", list: "probe-c probe-b", text: "" });
    expect(wiki.filterTiddlers("[tag[probe-tag]]")).toEqual(["probe-c", "probe-b"]);
    engine.setTiddler({ title: "probe-tag", list: "probe-b probe-c", text: "" });
    expect(wiki.filterTiddlers("[tag[probe-tag]]")).toEqual(["probe-b", "probe-c"]);
  });
});
