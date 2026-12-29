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
import { carrierPour, makeTw5Deserializer } from "@lararium/tw5";
import { diskCapture } from "../src/disk-capture.js";
import { executableField, nativeCarrierLanding } from "../src/native-landing.js";
import { stopShores, turns, workingBag } from "../../lararium-tw5/tests/wiki-shore-rig.js";
import { house } from "../../lararium-tw5/tests/write-road-rig.js";

const X = "Page", standing = { title: X, text: "base", caption: "base", tags: "a b" };
afterEach(stopShores);

type House = Awaited<ReturnType<typeof house>>;
/** The capture door as the island seats it, over a real wiki, its shore and its stores. */
const captureOver = (h: House, notices: string[] = []) => {
  const tw5 = makeTw5Deserializer(h.s.engine);
  return diskCapture({
    held: (title) => (h.s.engine.$tw as never as { wiki: { getTiddler(t: string): { fields: Record<string, unknown> } | undefined } }).wiki.getTiddler(title)?.fields, land: () => ({ why: "no carrier" }), landNative: (uri, ext, body, meta) => nativeCarrierLanding(tw5, uri, ext, body, meta),
    pours: carrierPour({ composite: h.s.composite, tw5 }), restsIn: (title) => h.s.composite.standsNow(title)?.bagId ?? null,
    grants: () => true, notice: (line) => notices.push(line),
  });
};
/** The digest of the file the house would draw for a page. */
const drawnAs = (h: House, fields: Record<string, unknown>): string => { const { body, metaBody } = makeTw5Deserializer(h.s.engine).renderCarrier(String(fields["title"]), fields); return carrierHash(body, metaBody); };

describe("the write road, from the disk", () => {
  test("a tag holding a single ] stays one title, so the words inside it make nothing act", () => {
    expect(executableField({ tags: "[[a] $:/tags/StartupAction b]]" })).toBeNull();
  });

  test.each(["the disk first", "the page first"])("story 12: a file edited on disk while a page edits another field of it, %s", async (order) => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    const path = join(mkdtempSync(join(tmpdir(), "write-road-")), "Page.tid"), body = `title: ${X}\ncaption: base\ntags: a b\n\nfrom the disk`;
    const capture = captureOver(h), agreed = drawnAs(h, standing);
    const drawn = h.s.working.headsNow()!;
    const disk = async (moved: boolean) => { writeFileSync(path, body); await capture({ bagId: workingBag, uri: X, path, disk: carrierHash(body), base: { disk: agreed, heads: drawn }, records: moved ? carrierHash("moved") : agreed }); };
    if (order === "the disk first") { p.road.holdsPosts = true; await disk(false); expect(h.held(X, "text"), "the disk landed first").toBe("from the disk"); p.type(X, { caption: "from the page" }); await turns(20); p.hear(); }
    else { p.type(X, { caption: "from the page" }); await h.idle(); await disk(true); }
    await h.idle();
    expect({ text: h.held(X, "text"), caption: h.held(X, "caption"), drafts: Object.values(p.drafts()) }).toEqual({ text: "from the disk", caption: "from the page", drafts: [] });
    await h.close();
  });

  test("story 13: a file edited on disk while a page edits the same text: one shows, the other stands beside it", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    const path = join(mkdtempSync(join(tmpdir(), "write-road-")), "Page.tid"), body = `title: ${X}\ncaption: base\ntags: a b\n\nfrom the disk`, drawn = h.s.working.headsNow()!;
    const capture = captureOver(h), agreed = drawnAs(h, standing);
    p.type(X, { text: "from the page" }); await h.idle();
    writeFileSync(path, body);
    await capture({ bagId: workingBag, uri: X, path, disk: carrierHash(body), base: { disk: agreed, heads: drawn }, records: carrierHash("moved") });
    await h.idle();
    expect([h.held(X, "text"), ...Object.values(p.drafts())].sort()).toEqual(["from the disk", "from the page"]);
    await h.close();
  });
});

describe("a saved file no agreement covers", () => {
  const saved = async (layers: Parameters<typeof house>[0], fields: Record<string, string>) => {
    const h = await house(layers), path = join(mkdtempSync(join(tmpdir(), "write-road-")), "Page.tid"), { text = "", ...head } = fields, notices: string[] = [];
    const body = `${Object.entries(head).map(([name, value]) => `${name}: ${value}`).join("\n")}\n\n${text}`;
    writeFileSync(path, body);
    const outcome = await captureOver(h, notices)({ bagId: workingBag, uri: X, path, disk: carrierHash(body), base: null, records: null });
    await h.idle();
    const own = await h.s.working.get(X), drafts = (h.s.engine.$tw.wiki as unknown as { allTitles(): string[] }).allTitles().filter((title) => title.startsWith("Draft of"));
    await h.close();
    return { outcome, own: own?.tiddler["text"], drafts, notices: notices.join("\n") };
  };

  test("whose words the floor holds writes nothing and stands no draft", async () => {
    expect(await saved({ canon: [standing] }, standing)).toMatchObject({ outcome: { kind: "landed" }, own: undefined, drafts: [] });
  });

  test("CONTROL: with words of its own lands over the floor's, which stand beneath with no draft", async () => {
    expect(await saved({ canon: [standing] }, { ...standing, text: "a hand's own" })).toMatchObject({ outcome: { kind: "landed" }, own: "a hand's own", drafts: [] });
  });

  test("over a page of this layer replaces it, and no draft stands", async () => {
    const { outcome, own, drafts } = await saved({ working: [standing] }, { ...standing, text: "a hand's own" });
    expect([outcome.kind, own, drafts.length]).toEqual(["landed", "a hand's own", 0]);
  });

  const render = { title: X, type: "text/html", "rendered-from": "lar:///ha.ka.ba/lares/docs/road", text: "<p>as an older house drew it</p>" };
  test("over a render writes nothing, stands no draft, and names the source to edit", async () => {
    const { outcome, own, drafts, notices } = await saved({ working: [{ ...render, text: "<p>as this house draws it</p>" }] }, render);
    expect([outcome, own, drafts]).toEqual([{ kind: "landed" }, "<p>as this house draws it</p>", []]);
    expect(notices).toContain(`edit "${render["rendered-from"]}"`);
  });

  test("that says it was rendered waits as it lies where no render stands", async () => {
    expect(await saved({}, render)).toMatchObject({ outcome: { kind: "refused" }, own: undefined, drafts: [] });
  });
});
