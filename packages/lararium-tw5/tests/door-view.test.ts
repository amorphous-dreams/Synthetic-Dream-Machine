/** WHAT A FACE MAY NOT READ NEVER LEAVES THE DOOR, by any verb or any answer; and what the house alone writes takes no hand. */
import { beforeEach, describe, expect, test } from "vitest";
import { buildEffectRecordTiddler, effectRecordUri } from "@lararium/mesh/effect-record";
import { retiredShellUri } from "@lararium/mesh/shell-leaving-record";
import { bagUri } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { makeWikiRenderOutReactor } from "../src/tiddler-verbs.js";
import { DAEMON, MEME, SEALED, SECRET, WORKING_POINTER, ctx, everywhere, only, rig, stranger, writer, type Answer, type Cap, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let r: Rig;
const titles = async (filter: string, by?: Cap): Promise<string[]> => (await r.filter({ filter }, by))["titles"];
const ALERTS = "$:/temp/lares/alert/";

describe.skipIf(wikiSkip)(`the reader's view${skipNote}`, () => {
  beforeEach(async () => {
    r = await rig({ personal: true });
    r.wiki.addTiddler({ title: "Sealed", tags: "memory", description: "sealed tagline", text: "theirs, see [[Other]]", "$origin-bag": SEALED });
  });

  test("a face with no read on the wiki reads nothing", async () => {
    for (const ask of [r.filter({ filter: "[tag[memory]]" }, stranger), r.get({ title: "Note 01" }, stranger), r.render({ title: "Note 01" }, stranger), r.get({ bag: "lararium", title: "x" }, stranger)]) await expect(ask).rejects.toThrow(/cap-denied: read/);
  });

  test("a filter computes as if the hidden record never stood: by name, by iteration, by link, by its text", async () => {
    for (const [filter, seen, blind] of [
      ["[[Sealed]get[text]]", ["theirs, see [[Other]]"], []], ["[tag[memory]search[theirs]]", ["Sealed"], []], ["[[Other]backlinks[]]", ["Sealed"], []],
      // Each index of the wiki answers as the walk does, cut to what this face sees.
      ["[prefix[Seal]]", ["Sealed"], []], ["[all[shadows+tiddlers]prefix[Seal]]", ["Sealed"], []], ["[tag[memory]prefix[Seal]]", ["Sealed"], []], ["[field:description[sealed tagline]]", ["Sealed"], []],
      [`[[${SECRET}]get[text]]`, [], []], ["[all[tiddlers]prefix[$:/temp/lares/]]", [], []], [`[[${SECRET}]is[tiddler]]`, [], []],
    ] as const) expect([await titles(filter), await titles(filter, only)], filter).toEqual([seen, blind]);
    expect(await titles(`[{${SECRET}}]`)).toEqual(await titles("[{Nowhere}]"));
    expect(await r.filter({ filter: `[[Sealed]] [[${SECRET}]] [[Other]]` }, only)).toMatchObject({ titles: ["Other"], total: 1, withheld: 2 });
    expect((await r.filter({ filter: `[[${SECRET}]] [[Other]]`, match: "device" }))["entries"]).toEqual([expect.objectContaining({ title: "Other" })]);
    expect(r.text(SECRET), "the wiki's own engine keeps it").toBe("device-local");
  });

  test("a render and a fold leave the hidden words out", async () => {
    const span = `A:{{Note 01}} B:{{${SECRET}}} C:{{Sealed}} D:<$text text={{{ [[Sealed]meme-fold[]] }}}/>`;
    expect((await r.render({ text: span }, only))["text"]).toBe("A:the first note B: C: D:");
    expect((await r.render({ text: span }))["text"]).toMatch(/C:theirs.*D:.*sealed tagline/s);
  });

  test("a get refuses, and a meme short of a slot this face may not read says how many", async () => {
    await expect(r.get({ title: "Sealed" }, only)).rejects.toThrow(/cap-denied: read on .*sealed/);
    await expect(r.del({ title: "Sealed" }, only)).rejects.toThrow(/cap-denied: read on .*sealed/);
    await r.family("a", "b");
    r.wiki.addTiddler({ ...r.wiki.getTiddler(`${MEME}#/b`)!.fields, "$origin-bag": SEALED });
    const got = await r.get({ title: MEME, meme: true }, only);
    expect(got).toMatchObject({ withheld: 1, note: expect.stringMatching(/1 slot record.*withheld/) });
    expect(got["meme"].text).not.toContain("body of b");
    expect((await r.filter({ filter: `[[${MEME}]]`, collapse: true }, only))["entries"][0]).toMatchObject({ withheld: 1, slots: [{ slot: "#/a" }] });
  });

  test("a template it cannot read refuses by name, never blank; a bag that registers late still answers", async () => {
    const SHELF = bagUri("template-shelf"), span = '<$transclude $tiddler="Template" $mode="block"/>';
    r.wiki.addTiddler({ title: "Template", text: "the whole card", "$origin-bag": SHELF });
    let asks = 0;
    const settling: Cap = async (_access, bag) => (bag !== SHELF || ++asks > 1 ? { ok: true } : { ok: false, kind: "bag-not-registered", bagUrl: bag, reason: "bag not registered" });
    expect((await r.render({ text: span }, settling))["text"].trim()).toBe("the whole card");
    await expect(r.render({ text: span }, only)).rejects.toMatchObject({ reason: "render-template-withheld" });
    expect((await r.render({ text: `see: ${span}` }, only))["text"]).toBe("see: ");
    r.wiki.deleteTiddler("Template");
    await expect(r.render({ text: span })).rejects.toMatchObject({ reason: "render-template-absent" });
    for (const text of ["{{{ [tag[none]] }}}", "{{!!no-such-field}}"]) expect((await r.render({ text }))["text"]).toBe("");
  });

  test("a workspace render writes one file per selected source, under a grant of its own, through the same view", async () => {
    const WORKING = wikiSlotUri("notes", "working");
    r.wiki.addTiddler({ title: WORKING_POINTER, text: WORKING });
    r.wiki.addTiddler({ title: "Export", type: "text/vnd.tiddlywiki", text: "<$text text=<<label>>/>:<$text text=<<currentTiddler>>/>:{{Note 01}}:{{Sealed}}" });
    const out = makeWikiRenderOutReactor({ ...r.opts, wiki: { slug: "notes", gate: WORKING } });
    const grant: Cap = async (access, bag) => (bag !== SEALED && (access === "read" || bag === WORKING) ? { ok: true } : { ok: false, reason: "no-grant" });
    const ask = { recipe: "notes", output: "workspace", filter: "[[Note 01]] [[Note 02]] [tag[memory]search[theirs]]", filename: "[is[tiddler]match[Note 01]addsuffix[.html]]", template: "Export", variables: { label: "sent" } };
    expect(await out(ask, ctx(grant))).toMatchObject({ files: [{ name: "Note 01.html", source: "Note 01", text: expect.stringMatching(/sent:Note 01:.*the first note.*:/) }], skipped: ["Note 02"] });
    expect(JSON.stringify(await out(ask, ctx(grant)))).not.toContain("theirs");
    await expect(out(ask, ctx(async (access) => (access === "read" ? { ok: true } : { ok: false, reason: "no-grant" })))).rejects.toThrow(/render-output-grant-denied/);
  });
});

describe.skipIf(wikiSkip)(`the house's alerts${skipNote}`, () => {
  beforeEach(async () => { r = await rig({ personal: true }); });

  test("reach only a reader of the record they name, through get, filter and render alike", async () => {
    await r.seat("lar:///ha.ka.ba/wikis/daemon/personal", { title: "Secret note", text: "the words" });
    const UNSAVED = `${ALERTS}unsaved/Secret note`, DRAFT = `${ALERTS}parallel-draft/Draft of 'Secret note'`;
    r.wiki.addTiddler({ title: UNSAVED, tags: "$:/tags/Alert", text: "Secret note did not save" });
    r.wiki.addTiddler({ title: DRAFT, tags: "$:/tags/Alert", text: "the draft's own words" });
    expect((await r.get({ title: UNSAVED }))["tiddler"].fields.text).toBe("Secret note did not save");
    expect([await titles(`[prefix[${ALERTS}]]`), await titles(`[prefix[${ALERTS}]]`, only)]).toEqual([[UNSAVED], []]);
    expect(await r.get({ title: UNSAVED }, only)).toMatchObject({ tiddler: null });
    await expect(r.render({ title: UNSAVED }, only)).rejects.toMatchObject({ reason: "tiddler-absent" });
    for (const ask of [{ title: DRAFT }, { title: `${ALERTS}unsaved/../../secret` }, { title: UNSAVED, meme: true }]) await expect(r.get(ask), ask.title).rejects.toMatchObject({ reason: "tiddler-withheld" });
  });

  test("leave with every secret-shaped word struck, and no field their kind keeps home", async () => {
    const TOKEN = `ghp_${"Zx9".repeat(12)}`, MINT = "ab".repeat(32), WAITING = `${ALERTS}engine-waiting`, FAULT = `${ALERTS}boot-fault/1`;
    r.wiki.addTiddler({ title: WAITING, tags: ["$:/tags/Alert", `tag ${TOKEN}`], text: `failed with ${TOKEN}, ticket ${MINT}, sha256:${MINT} and AKIAIOSFODNN7EXAMPLE`, detail: "kept home" });
    r.wiki.addTiddler({ title: FAULT, tags: "$:/tags/Alert", component: "island-boot", text: "SyntaxError: a private note" });
    for (const said of [await r.get({ title: WAITING }), await r.filter({ filter: `[[${WAITING}]get[text]]` }), await r.render({ title: WAITING })].map((answer) => JSON.stringify(answer))) {
      for (const secret of [TOKEN, ` ${MINT}`, "AKIAIOSFODNN7EXAMPLE", "kept home"]) expect(said).not.toContain(secret);
      expect(said, "a digest named by its scheme stands").toContain(`sha256:${MINT}`);
    }
    // A guess at a struck word confirms nothing, by tag or by field.
    expect([await titles(`[tag[tag ${TOKEN}]]`), await titles("[field:detail[kept home]]"), await titles("[tag[$:/tags/Alert]]")]).toEqual([[], [], [FAULT, WAITING]]);
    const fault: Answer = (await r.get({ title: FAULT }))["tiddler"].fields;
    expect([fault["component"], JSON.stringify(fault).includes("private")]).toEqual(["island-boot", false]);
  });
});

describe.skipIf(wikiSkip)(`a title the house keeps${skipNote}`, () => {
  const LEDGER = effectRecordUri(DAEMON, "real");
  test.each([
    [SECRET, "tiddler-withheld"], [`${ALERTS}engine-waiting`, "tiddler-withheld"], [`$:/lares/hand/lei-unstrung/${"c".repeat(64)}`, "tiddler-withheld"],
    [LEDGER, "effect-ledger-house-only"], [retiredShellUri("elyncia-referee"), "effect-ledger-house-only"],
  ])("%s takes no put, no delete and no rename either way, whoever asks", async (title, reason) => {
    r = await rig();
    await r.hold(DAEMON, "Note 02");
    if (title === LEDGER) await r.composite.storeForBag(DAEMON)!.put(buildEffectRecordTiddler({ eventId: "real", archivalVerb: "accession", actionVerb: "ADD", requestId: "r0", bag: DAEMON, actor: "lares", timestamp: "2026-11-21T00:00:00.000Z" }), r.ORIGIN);
    else r.wiki.addTiddler({ title, text: "the house's own" });
    await r.landed();
    const stood = r.fields(title);
    for (const asker of [undefined, "seat", "cli"] as const) {
      const by = { cap: everywhere, ...(asker ? { asker } : {}) };
      for (const ask of [r.put({ title, text: "forged" }, by), r.put({ bag: "daemon", because: "custody", title, text: "forged" }, by), r.del({ title }, by), r.del({ bag: "daemon", because: "custody", title }, by), r.rename({ title, to: "Mine" }, by), r.rename({ title: "Note 02", to: title }, by)]) await expect(ask).rejects.toMatchObject({ reason });
    }
    expect([r.fields(title), r.stands("Mine")]).toEqual([stood, false]);
  });

  test("live state writes through the wiki and never into a bag; a malformed stage path refuses", async () => {
    r = await rig();
    const title = "$:/state/lares/x";
    expect(await r.put({ title, text: "open" }, writer)).toMatchObject({ decision: "put" });
    await expect(r.put({ bag: "daemon", because: "custody", title, text: "leak" })).rejects.toMatchObject({ reason: "tiddler-withheld" });
    expect([r.text(title), await r.layer(DAEMON, title)]).toEqual(["open", null]);
    await expect(r.put({ title: "lar:///ha.ka.ba/memory/Feedback/x", text: "y" })).rejects.toMatchObject({ reason: "stage-path-shape" });
  });
});
