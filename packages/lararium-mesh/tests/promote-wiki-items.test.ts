/**
 * promote-wiki-items — the items a non-daemon wiki holds, for the promotion door: read off the wiki's own bags (its canon bag and its
 * working and draft slots) through the catalog's pointers, never another wiki's.
 *
 * Platform-blind. Every red pairs with a CONTROL.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/memory-stage
 */
import { describe, expect, test } from "vitest";
import {
  materializeSharedLarDoc, storedLarRecord, wikiBagUri, wikiSlotUri, type LarDoc,
} from "../src/index.js";
import { generateAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";
import { layerDocUrl, wikiAddressKey } from "../src/layer-address.js";
import { floorSlotTitle } from "../src/device-daemon-docs.js";
import { promoteWikiItems } from "../src/promote-wiki-items.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

async function world(edit?: (working: Record<string, unknown>) => void, secretFill = 7) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const urlOf = () => generateAutomergeUrl();
  const [canonUrl, workingUrl, otherUrl] = [urlOf(), urlOf(), urlOf()];
  const canon = await materializeSharedLarDoc(repo, canonUrl, "t:canon");
  const working = await materializeSharedLarDoc(repo, workingUrl, "t:working");
  const other = await materializeSharedLarDoc(repo, otherUrl, "t:other");
  canon.change((d: LarDoc) => { (d.tiddlers as Record<string, unknown>)["rites/a"] = storedLarRecord("rites/a", { text: "exports.startup = function(){}", "module-type": "startup", type: "application/javascript" }, "t"); });
  working.change((d: LarDoc) => { (d.tiddlers as Record<string, unknown>)["notes/b"] = storedLarRecord("notes/b", { text: "words", type: "text/vnd.tiddlywiki" }, "t"); });
  // The store carries a list field as an array, so the record stands typed past storedLarRecord's string fields.
  working.change((d: LarDoc) => { (d.tiddlers as Record<string, unknown>)["rites/act"] = storedLarRecord("rites/act", { text: "<$action-setfield $tiddler=\"x\" text=\"y\"/>", tags: ["$:/tags/StartupAction", "a spaced tag"] } as unknown as Record<string, string>, "t"); });
  if (edit) working.change((d: LarDoc) => { edit(d.tiddlers as Record<string, unknown>); });
  other.change((d: LarDoc) => { (d.tiddlers as Record<string, unknown>)["rites/foreign"] = storedLarRecord("rites/foreign", { text: "x", "module-type": "startup" }, "t"); });
  const kept = await materializeSharedLarDoc(repo, layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(7), "daemon"), "personal"), "t:kept");
  await kept.change((d: LarDoc) => { (d.tiddlers as Record<string, unknown>)["rites/kept"] = storedLarRecord("rites/kept", { text: "x", "module-type": "startup" }, "t"); });
  const typed = await materializeSharedLarDoc(repo, layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(7), "shed"), "working"), "t:typed");
  await typed.change((d: LarDoc) => { (d.tiddlers as Record<string, unknown>)["rites/typed"] = storedLarRecord("rites/typed", { text: "x", "module-type": "startup" }, "t"); });
  const catalog = { tiddlers: {
    [wikiBagUri("garden")]: storedLarRecord(wikiBagUri("garden"), { text: canonUrl }, "t"),
    [wikiSlotUri("garden", "working")]: storedLarRecord(wikiSlotUri("garden", "working"), { text: workingUrl }, "t"),
    [wikiBagUri("other")]: storedLarRecord(wikiBagUri("other"), { text: otherUrl }, "t"),
  } } as unknown as LarDoc;
  const place = { tiddlers: { [floorSlotTitle("herm", "working")]: storedLarRecord(floorSlotTitle("herm", "working"), { text: workingUrl }, "t") } } as unknown as LarDoc;
  return promoteWikiItems({ read: async (url) => (await repo.find<LarDoc>(url as AutomergeUrl).catch(() => null))?.doc() ?? null, catalog: () => catalog, place: async () => place, addressSecret: async () => new Uint8Array(32).fill(secretFill) });
}

describe("a wiki's own items", () => {
  test("a deleted tiddler offers nothing, and hides the copy beneath it", async () => {
    const items = await (await world((working) => { working["rites/a"] = { tiddler: { title: "rites/a" }, meta: { deleted: true } }; }))("garden");
    expect(items.map((i) => i.title).sort()).toEqual(["notes/b", "rites/act"]);
  });

  test("the herm's items answer from the working layer its place names, though the face's catalog names none", async () => {
    expect((await (await world())("herm")).map((i) => i.title).sort()).toEqual(["notes/b", "rites/act"]);
  });

  test("RED: a daemon wiki answers from the private layer its saves land in, at the address the face's own secret computes; CONTROL: another secret reaches nothing", async () => {
    expect((await (await world())("daemon")).map((i) => i.title)).toEqual(["rites/kept"]);
    expect(await (await world(undefined, 9))("daemon")).toEqual([]);
  });

  test("RED: a wiki the face founded offers what its own working layer holds, though no catalog names that layer; CONTROL: another secret reaches nothing", async () => {
    expect((await (await world())("shed")).map((i) => i.title)).toEqual(["rites/typed"]);
    expect(await (await world(undefined, 9))("shed")).toEqual([]);
  });

  test("RED: the garden's canon and working bags answer their tiddlers with title, text and the remaining fields; CONTROL: another wiki's bag never answers here", async () => {
    const items = await (await world())("garden");
    expect(items.map((i) => i.title).sort()).toEqual(["notes/b", "rites/a", "rites/act"]);
    const rite = items.find((i) => i.title === "rites/a")!;
    expect(rite.text).toBe("exports.startup = function(){}");
    expect(rite.fields).toEqual({ "module-type": "startup", type: "application/javascript" });
    expect(items.some((i) => i.title === "rites/foreign")).toBe(false);
  });

  test("RED: a StartupAction's list-valued tags ride as a title list, so its code class reads; CONTROL: a plain note carries no class", async () => {
    const { promoteClass } = await import("../src/promote.js");
    const items = await (await world())("garden");
    const act = items.find((i) => i.title === "rites/act")!;
    expect(act.fields["tags"]).toBe("$:/tags/StartupAction [[a spaced tag]]");
    expect(promoteClass(act)).toEqual(["startup-action"]);
    expect(promoteClass(items.find((i) => i.title === "notes/b")!)).toEqual([]);
  });

  test("RED: a wiki the catalog does not name, or whose pointer holds no doc, answers nothing and throws nothing; CONTROL: a named wiki answers", async () => {
    const items = await world();
    expect(await items("no-such-wiki")).toEqual([]);
    expect((await items("other")).map((i) => i.title)).toEqual(["rites/foreign"]);
  });
});
