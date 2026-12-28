/**
 * A RENAME RE-HOMES RECORDS THAT STAND — a vanished source that holds no live record leaves nothing to
 * re-home.
 *
 * The delete gate pairs a vanished carrier with an arriving one that carries its bytes, and the island
 * re-links the source's records under the new address. Where the source holds no live record, a rename
 * answer would skip the target's own ingest and land nothing, while the gesture pinned a base for it: the
 * file would read `unchanged` forever and never reach the records. So such a pair reads as no rename.
 *
 * Every wiki here hears its stores through the house's own shore (`door-rig`), as the wiki in a running worker does.
 */
import { describe, test, expect } from "vitest";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { type CapabilityAccess, type CapabilityVerifyResult } from "@lararium/mesh/capability";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { VerbTable, type VerbContext } from "../src/verb-dispatcher.js";
import { carrierHash } from "@lararium/mesh/crypto";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeTw5Deserializer, registerActionReactors } from "../src/action-handler.js";
import { seatShore } from "../src/island-recipe.js";
import { readFileSync } from "node:fs";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CANON, DAEMON, PERSONAL, rig } from "./door-rig.js";
import { shoreRig, workingBag } from "./wiki-shore-rig.js";
import { bootTestWiki } from "./test-wiki.js";
const relink = JSON.parse(readFileSync(new URL("../offerings/relink/relink-plugin.json", import.meta.url), "utf8"));

const URI = "lar:///t.rename.rehomes/arrived";
const BAG = DAEMON;

const framed = (prose: string, uri = URI): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
  `\`\`\`toml meta\nuri-path = "${uri.slice("lar:///".length)}"\n\`\`\`\n\n` +
  `${prose}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

const allowCap = async (_a: CapabilityAccess, _b: string): Promise<CapabilityVerifyResult> => ({ ok: true });
function ctx(composite: CompositeStore, args: Record<string, unknown>): VerbContext {
  const invocation: Verb = {
    requestId: "req-rename", title: "lar:///lararium.local.vm/verbs/req-rename",
    action: "INGEST", args, targets: [], batchMode: "best-effort",
    status: "pending", requestedBy: "operator-test", requestedAt: "2026-10-13T00:00:00Z",
  };
  return { daemon: composite, invocation, cap: allowCap };
}
/** A wiki that hears its layers, and the verbs beside it. */
interface House { readonly composite: CompositeStore; readonly table: VerbTable; readonly bag: string }
const housed = (composite: CompositeStore, engine: Parameters<typeof makeTw5Deserializer>[0], bag = BAG): House => {
  const table = new VerbTable();
  registerActionReactors(table, { composite, tw5: makeTw5Deserializer(engine) });
  return { composite, table, bag };
};
const house = async (more: { personal?: boolean } = {}) => { const r = await rig({ relink: true, shore: true, ...more }); return { ...r, ...housed(r.composite, r.engine) }; };
/** A page's tags as its wiki shows them. */
const tagsIn = (h: { readonly engine: Parameters<typeof makeTw5Deserializer>[0] }, title: string): unknown => h.engine.$tw.wiki.getTiddler(title)?.fields["tags"];

describe("a rename re-homes records that stand", () => {
  const D = framed("the first prose");
  const FROM = "lar:///t.rename.rehomes/gone";
  const carrier = (uri: string, text: string) => ({ uri, text, diskHash: carrierHash(text), syncedHash: null, ext: ".mem" });
  const wave = async ({ composite, table, bag }: House, { dry = false, beside = [] }: { dry?: boolean; beside?: readonly ReturnType<typeof carrier>[] } = {}): Promise<Record<string, unknown>> => {
    const args = {
      "source-uri": "file:///scratch", "to-bag": bag, "change-id": "chg-rename", ...(dry ? { "dry-run": true } : {}),
      carriers: [carrier(URI, D), ...beside],
      // The vanished source shares the arriving carrier's bytes: the gate pairs the two as a rename.
      deletions: [{ uri: FROM, syncedHash: carrierHash(D) }],
    };
    return table.get("INGEST")!(args, ctx(composite, args)) as Promise<Record<string, unknown>>;
  };
  const renameIn = (result: Record<string, unknown>) => (result["carriers"] as Record<string, unknown>[]).find((entry) => entry["decision"] === "rename");

  test("a page edited in the wave that moves the file it names takes the new name", async () => {
    const h = await house(), EDITED = "lar:///t.rename.rehomes/edited";
    await h.seat(BAG, { title: FROM, text: "root" }, { title: EDITED, type: "text/memetic-wikitext+tiddlywiki", text: "it named nothing" });
    const result = await wave(h, { beside: [carrier(EDITED, framed(`now it names [[${FROM}]]`, EDITED))] });
    expect((result["carriers"] as Record<string, unknown>[]).find((entry) => entry["uri"] === EDITED)?.["decision"]).toBe("ingest");
    const text = await h.layer(BAG, EDITED);
    expect(text).toContain(`now it names [[${URI}]]`);
    expect(text).not.toContain(FROM);
    expect(renameIn(result)).toMatchObject({ links: 1 });
    // The wiki holds what the layer holds, and nothing it caught on the way.
    await h.landed();
    expect(h.text(EDITED)).toBe(text);
    expect(h.text(URI)).toBe("root");
  });

  test("a copy another layer covers keeps its own words", async () => {
    const h = await house({ personal: true });
    await h.seat(BAG, { title: FROM, text: "root" }, { title: "Covered", text: `beneath [[${FROM}]]` });
    await h.seat(PERSONAL, { title: "Covered", text: `above [[${FROM}]]` });
    const result = await wave(h);
    expect(await h.layer(BAG, "Covered")).toBe(`beneath [[${FROM}]]`);
    expect(await h.layer(PERSONAL, "Covered")).toBe(`above [[${FROM}]]`);
    expect(renameIn(result)).toMatchObject({ unreachable: 1 });
    // The forwarder answers the name both copies still say.
    expect((await h.composite.get(FROM))?.tiddler["forward-to"]).toBe(URI);
  });

  test("a moved page another layer covers carries its own words, never the covering ones", async () => {
    const h = await house({ personal: true });
    await h.seat(BAG, { title: FROM, text: "beneath" });
    await h.seat(PERSONAL, { title: FROM, text: `above [[${FROM}]]` });
    await wave(h);
    expect(await h.layer(BAG, URI)).toBe("beneath");
    expect(await h.layer(PERSONAL, FROM)).toBe(`above [[${FROM}]]`);
  });

  test("a dry rename leaves no answer behind: a page that names itself since then follows whole", async () => {
    const h = await house();
    await h.seat(BAG, { title: FROM, text: "root" });
    await wave(h, { dry: true });
    await h.seat(BAG, { title: FROM, text: `I name [[${FROM}]]` });
    await wave(h);
    expect(await h.layer(BAG, URI)).toBe(`I name [[${URI}]]`);
  });

  test("a canon page that names the moved file gains no edit", async () => {
    const h = await house();
    await h.seat(CANON, { title: "Canon page", text: `canon names [[${FROM}]]` });
    await h.seat(BAG, { title: FROM, text: "root" });
    const result = await wave(h);
    await h.landed();
    expect(await h.layer(CANON, "Canon page")).toBe(`canon names [[${FROM}]]`);
    expect(await h.layer(BAG, "Canon page"), "no working copy stands over it").toBeNull();
    expect(h.text("Canon page")).toBe(`canon names [[${FROM}]]`);
    expect(renameIn(result)).toMatchObject({ unreachable: 1 });
  });

  test("a vanished source that holds no live record reads as no rename: the target lands as itself", async () => {
    const h = await house(), { composite } = h;
    const result = await wave(h);
    const entries = result["carriers"] as Array<Record<string, unknown>>;
    expect(entries.find((r) => r["uri"] === URI)?.["decision"]).toBe("ingest");
    expect(entries.some((r) => r["decision"] === "rename" || r["decision"] === "rename-target")).toBe(false);
    expect((result["deletions"] as { renames: unknown[] }).renames).toEqual([]);
    // The vanished source answers `absent`: the records hold nothing under it, and no entry names a removal.
    expect((result["deletions"] as { absent: unknown[] }).absent).toEqual([FROM]);
    expect((result["deletions"] as { declined: unknown[] }).declined).toEqual([]);
    expect(entries.find((r) => r["uri"] === FROM)).toBeUndefined();
    expect(await composite.get(URI)).not.toBeNull();
  });

  test("a disk rename carries links and tags to the new family", async () => {
    const h = await house(), { composite } = h;
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    await composite.put({ tiddler: { title: FROM, type: "text/memetic-wikitext+tiddlywiki", text: "root\n\n<<~ kahea ahu slot=`#/a`>>" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: `${FROM}#/a`, type: "text/memetic-wikitext+tiddlywiki", text: "slot" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]] [[${FROM}#/a]]`, tags: [FROM] }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Bare", text: `Read ${FROM}.` }, meta: {} }, seed, { bag: BAG });
    await wave(h);
    expect((await composite.get("Bare"))?.tiddler.text).toBe(`Read ${URI}.`);
    const ref = (await composite.get("Referrer"))!.tiddler;
    expect(ref.text).toBe(`[[${URI}]] [[${URI}#/a]]`);
    expect(tagsIn(h, "Referrer")).toEqual([URI]);
  });

  test("a moved meme keeps its own date, a followed link takes one, and each date rests as words", async () => {
    const h = await house(), { composite } = h;
    const seed = { kind: "lares-verb", requestId: "seed" } as const, then = "20260101000000000";
    await composite.put({ tiddler: { title: FROM, text: "root", created: then, modified: then }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]]`, created: then, modified: then }, meta: {} }, seed, { bag: BAG });
    await wave(h);
    expect((await composite.get(URI))?.tiddler).toMatchObject({ created: then, modified: then });
    const ref = (await composite.get("Referrer"))!.tiddler;
    expect(ref.created).toBe(then);
    expect(ref.modified).toMatch(/^2\d{16}$/);
  });

  test("a wave of several moves lands each link once, between the moved files too", async () => {
    const h = await house(), { composite } = h;
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    const D2 = D.replaceAll(URI, `${URI}-two`).replace("the first prose", "the second prose"), FROM2 = "lar:///t.rename.rehomes/left";
    await composite.put({ tiddler: { title: FROM, text: `one names [[${FROM2}]]` }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: FROM2, text: "two" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]] [[${FROM2}]]` }, meta: {} }, seed, { bag: BAG });
    const args = {
      "source-uri": "file:///scratch", "to-bag": BAG, "change-id": "chg-two",
      carriers: [{ uri: URI, text: D, diskHash: carrierHash(D), syncedHash: null, ext: ".mem" }, { uri: `${URI}-two`, text: D2, diskHash: carrierHash(D2), syncedHash: null, ext: ".mem" }],
      deletions: [{ uri: FROM, syncedHash: carrierHash(D) }, { uri: FROM2, syncedHash: carrierHash(D2) }],
    };
    await h.table.get("INGEST")!(args, ctx(composite, args));
    expect((await composite.get("Referrer"))?.tiddler.text).toBe(`[[${URI}]] [[${URI}-two]]`);
    expect((await composite.get(URI))?.tiddler.text).toBe(`one names [[${URI}-two]]`);
    expect((await composite.get(FROM2))?.tiddler["forward-to"]).toBe(`${URI}-two`);
  });

  test("words already said keep their text while their tag follows", async () => {
    const h = await house(), { composite } = h;
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    const said = "lar:///ha.ka.ba/memory/hooili/test";
    await composite.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: said, text: `[[${FROM}]]`, tags: [FROM] }, meta: {} }, seed, { bag: BAG });
    await wave(h);
    expect((await composite.get(said))?.tiddler.text).toBe(`[[${FROM}]]`);
    expect(tagsIn(h, said)).toEqual([URI]);
  });

  test("a referrer in another layer stays there and counts in the answer", async () => {
    const h = await house(), { composite } = h;
    const other = "lar:///ha.ka.ba/bags/other";
    composite.addLayer({ bagId: other, store: new MemoryTiddlerStore(other), writable: true });
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    await composite.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Other layer", text: `[[${FROM}]]` }, meta: {} }, seed, { bag: other });
    const result = await wave(h);
    expect((result.carriers as Record<string, unknown>[]).find((entry) => entry.decision === "rename")).toMatchObject({ unreachable: 1 });
    expect((await composite.get("Other layer"))?.tiddler.text).toBe(`[[${FROM}]]`);
    expect((await composite.get(FROM))?.tiddler["forward-to"]).toBe(URI);
  });

  test("a real document receives the rename in one change", async () => {
    const r = await shoreRig({ engine: await bootTestWiki({ extraPlugins: [relink] }) });
    seatShore(r.engine, r.adaptor);
    try {
      const seed = { kind: "lares-verb", requestId: "seed" } as const;
      await r.working.put({ tiddler: { title: FROM, text: "root" }, meta: { changeId: "original" } }, seed);
      await r.working.put({ tiddler: { title: "Referrer", text: `[[${FROM}]]` }, meta: {} }, seed);
      const before = r.changes(workingBag);
      await wave(housed(r.composite, r.engine, workingBag));
      // The action also records its effect as a separate audit change.
      expect(r.changes(workingBag) - before).toBe(2);
      expect((await r.working.get(URI))?.meta?.changeId).toBe("original");
      expect((await r.working.get(FROM))?.tiddler["forward-to"]).toBe(URI);
      expect((await r.working.get("Referrer"))?.tiddler.text).toBe(`[[${URI}]]`);
    } finally { await r.stop(); }
  });

  test("a page another hand of the document wrote a breath ago still follows", async () => {
    const r = await shoreRig({ engine: await bootTestWiki({ extraPlugins: [relink] }) });
    seatShore(r.engine, r.adaptor);
    try {
      const seed = { kind: "lares-verb", requestId: "seed" } as const;
      await r.working.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed);
      await r.adaptor.landingIdle();
      // A second store over the same document tells this wiki a host task later, as a reached bag's write does.
      await new AutomergeDocStore(r.workingHandle, workingBag).put({ tiddler: { title: "Late", text: `[[${FROM}]]` }, meta: {} }, seed);
      expect(r.wiki.getTiddler("Late"), "the wiki has yet to hear it").toBeUndefined();
      await wave(housed(r.composite, r.engine, workingBag));
      expect((await r.working.get("Late"))?.tiddler.text).toBe(`[[${URI}]]`);
    } finally { await r.stop(); }
  });

  test("a hand still waiting on its save leaves first, and its words follow the move", async () => {
    const h = await house();
    await h.seat(BAG, { title: FROM, text: "root" }, { title: "Typed", text: "before" });
    h.wiki.addTiddler({ title: "Typed", text: `typed just now [[${FROM}]]` } as never);
    await wave(h);
    await h.landed();
    expect(await h.layer(BAG, "Typed")).toBe(`typed just now [[${URI}]]`);
    expect(h.text("Typed")).toBe(`typed just now [[${URI}]]`);
  });

  test("a bag this worker's wiki never holds moves its records, and the answer counts the links nobody followed", async () => {
    const h = await house({ personal: true }), lane = new MemoryTiddlerStore(PERSONAL), seed = { kind: "lares-verb", requestId: "seed" } as const;
    // The wiki here holds a page under the same title; another face's layer holds the one that moves.
    await h.seat(PERSONAL, { title: FROM, text: "this face's own" });
    for (const tiddler of [{ title: FROM, type: "text/memetic-wikitext+tiddlywiki", text: `root [[${FROM}#/a]]\n\n<<~ kahea ahu slot=\`#/a\`>>` }, { title: `${FROM}#/a`, text: "slot" }, { title: "Theirs", text: `[[${FROM}]]` }]) await lane.put({ tiddler, meta: {} }, seed);
    const table = new VerbTable();
    registerActionReactors(table, { composite: h.composite, tw5: makeTw5Deserializer(h.engine), faceTarget: async () => ({ store: lane, owner: 1, worn: 0 }) });
    const args = { "source-uri": "file:///scratch", "to-bag": PERSONAL, "change-id": "chg-lane", face: 1, carriers: [carrier(URI, D)], deletions: [{ uri: FROM, syncedHash: carrierHash(D) }] };
    const result = await table.get("INGEST")!(args, ctx(h.composite, args)) as Record<string, unknown>;
    expect(renameIn(result)).toMatchObject({ relinked: 2, unfollowed: 2 });
    expect((await lane.get(`${URI}#/a`))?.tiddler.text).toBe("slot");
    expect((await lane.get(FROM))?.tiddler["forward-to"]).toBe(URI);
    expect((await lane.get("Theirs"))?.tiddler.text).toBe(`[[${FROM}]]`);
    expect(await h.layer(PERSONAL, FROM), "this face's page stays").toBe("this face's own");
  });

  test("a dry rename reports its family without writing it", async () => {
    const h = await house(), { composite } = h;
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    await composite.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]]` }, meta: {} }, seed, { bag: BAG });
    const result = await wave(h, { dry: true });
    expect(result.wouldLand).toEqual(expect.arrayContaining([FROM, URI, "Referrer"]));
    expect(await composite.get(URI)).toBeNull();
    expect((await composite.get("Referrer"))?.tiddler.text).toBe(`[[${FROM}]]`);
  });

  test("CONTROL: a source that holds live records re-homes them, and the summary names the rename", async () => {
    const h = await house(), { composite } = h;
    await composite.put({ tiddler: { title: FROM, type: "text/memetic-wikitext+tiddlywiki", text: "a standing root" }, meta: { changeId: "chg-old" } }, { kind: "lares-verb", requestId: "seed" }, { bag: BAG });
    const result = await wave(h);
    const entries = result["carriers"] as Array<Record<string, unknown>>;
    expect(entries.find((r) => r["decision"] === "rename-target")?.["uri"]).toBe(URI);
    expect(entries.find((r) => r["decision"] === "rename")?.["relinked"]).toBe(1);
    expect((result["deletions"] as { renames: unknown[] }).renames).toEqual([{ fromUri: FROM, toUri: URI }]);
    expect((await composite.get(URI))?.tiddler["text"]).toBe("a standing root");
    expect((await composite.get(FROM))?.tiddler["forward-to"]).toBe(URI);
  });
});
