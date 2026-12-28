/**
 * THE WRITE ROAD, STORY 12: a file edited on disk while a page edits another field of the same tiddler. The other stories stand in
 * lararium-tw5/tests/write-road-stories.test.ts; this one stands beside the disk capture it runs.
 *
 * A WITNESS OF TODAY'S READING, never a wish: the disk shore keeps its own merge, and a change of the page's road moves none of this. With the
 * disk first, the page's whole save stands over the disk's words; with the page first, the disk's words stand as a draft.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { carrierHash } from "@lararium/mesh/crypto";
import { diskCapture } from "../src/disk-capture.js";
import { executableField } from "../src/native-landing.js";
import { stopShores, turns, workingBag } from "../../lararium-tw5/tests/wiki-shore-rig.js";
import { house } from "../../lararium-tw5/tests/write-road-rig.js";

const X = "Page", standing = { title: X, text: "base", caption: "base", tags: "a b" };
afterEach(stopShores);

describe("the write road, from the disk", () => {
  test("a tag holding a single ] stays one title, so the words inside it make nothing act", () => {
    expect(executableField({ tags: "[[a] $:/tags/StartupAction b]]" })).toBeNull();
  });

  test.each(["the disk first", "the page first"])("story 12: a file edited on disk while a page edits another field of it, %s", async (order) => {
    const h = await house({ working: [standing] }), p = await h.page("p"), wiki = h.s.engine.$tw.wiki as any, Tiddler = h.s.engine.$tw.Tiddler as any;
    const path = join(mkdtempSync(join(tmpdir(), "write-road-")), "Page.tid"), body = `title: ${X}\ncaption: base\ntags: a b\n\nfrom the disk`, before = carrierHash("before");
    const capture = diskCapture({
      wiki: { get: (title) => wiki.getTiddler(title)?.getFieldStrings(), titles: () => wiki.allTitles(),
        act: async (write) => { write((fields) => wiki.addTiddler(new Tiddler(fields)), (title) => wiki.deleteTiddler(title)); await turns(4); await h.s.rest(); } },
      land: () => ({ why: "no carrier" }), landNative: (_uri, _ext, text) => ({ records: wiki.deserializeTiddlers("application/x-tiddler", text, {}) }),
      saveBag: (title) => h.s.adaptor.saveBagOf(title), grants: () => true,
      drawnAt: (_bag, title, heads) => h.s.working.getAt(title, heads)?.tiddler, landAt: (title, bag, heads) => h.s.adaptor.landAt(title, bag, heads) });
    const drawn = h.s.working.headsNow()!;
    const disk = async (moved: boolean) => { writeFileSync(path, body); await capture({ bagId: workingBag, uri: X, path, disk: carrierHash(body), base: { disk: before, heads: drawn }, records: moved ? carrierHash("moved") : before }); };
    if (order === "the disk first") { p.road.holdsPosts = true; await disk(false); expect(h.held(X, "text"), "the disk landed first").toBe("from the disk"); p.type(X, { caption: "from the page" }); await turns(20); p.hear(); }
    else { p.type(X, { caption: "from the page" }); await h.idle(); await disk(true); }
    await h.idle();
    expect({ text: h.held(X, "text"), caption: h.held(X, "caption"), drafts: Object.values(p.drafts()) }).toEqual({ text: "from the disk", caption: "from the page", drafts: [] });
    await h.close();
  });

  test("story 13: a file edited on disk while a page edits the same text: one shows, the other stands beside it", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p"), wiki = h.s.engine.$tw.wiki as any, Tiddler = h.s.engine.$tw.Tiddler as any;
    const path = join(mkdtempSync(join(tmpdir(), "write-road-")), "Page.tid"), body = `title: ${X}\ncaption: base\ntags: a b\n\nfrom the disk`, drawn = h.s.working.headsNow()!;
    const capture = diskCapture({
      wiki: { get: (title) => wiki.getTiddler(title)?.getFieldStrings(), titles: () => wiki.allTitles(),
        act: async (write) => { write((fields) => wiki.addTiddler(new Tiddler(fields)), (title) => wiki.deleteTiddler(title)); await turns(4); await h.s.rest(); } },
      land: () => ({ why: "no carrier" }), landNative: (_uri, _ext, text) => ({ records: wiki.deserializeTiddlers("application/x-tiddler", text, {}) }),
      saveBag: (title) => h.s.adaptor.saveBagOf(title), grants: () => true,
      drawnAt: (_bag, title, heads) => h.s.working.getAt(title, heads)?.tiddler, landAt: (title, bag, heads) => h.s.adaptor.landAt(title, bag, heads) });
    p.type(X, { text: "from the page" }); await h.idle();
    writeFileSync(path, body);
    await capture({ bagId: workingBag, uri: X, path, disk: carrierHash(body), base: { disk: carrierHash("before"), heads: drawn }, records: carrierHash("moved") });
    await h.idle();
    expect([h.held(X, "text"), ...Object.values(p.drafts())].sort()).toEqual(["from the disk", "from the page"]);
    await h.close();
  });
});
