/**
 * A RENAME RE-HOMES RECORDS THAT STAND — a vanished source that holds no live record leaves nothing to
 * re-home.
 *
 * The delete gate pairs a vanished carrier with an arriving one that carries its bytes, and the island
 * re-links the source's records under the new address. Where the source holds no live record, a rename
 * answer would skip the target's own ingest and land nothing, while the gesture pinned a base for it: the
 * file would read `unchanged` forever and never reach the records. So such a pair reads as no rename.
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { type CapabilityAccess, type CapabilityVerifyResult } from "@lararium/mesh/capability";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { type VerbContext } from "../src/verb-dispatcher.js";
import { carrierHash } from "@lararium/mesh/crypto";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { registerActionReactors } from "../src/action-handler.js";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
const automerge = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge") as { getAllChanges(doc: unknown): unknown[] };
import { makeTw5Deserializer } from "../src/action-handler.js";
import { bootTestWiki } from "./test-wiki.js";
const relink = JSON.parse(readFileSync(new URL("../offerings/relink/relink-plugin.json", import.meta.url), "utf8"));
const tw5 = makeTw5Deserializer(await bootTestWiki({ extraPlugins: [relink] }));
import { VerbTable } from "../src/verb-dispatcher.js";

const URI = "lar:///t.rename.rehomes/arrived";
const BAG = "lar:///ha.ka.ba/wikis/rename-rehomes/working";

const framed = (prose: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
  "```toml meta\nuri-path = \"t.rename.rehomes/arrived\"\n```\n\n" +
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
function bagOf(): CompositeStore {
  const composite = new CompositeStore();
  composite.addLayer({ bagId: BAG, store: new MemoryTiddlerStore(BAG), writable: true });
  return composite;
}

describe("a rename re-homes records that stand", () => {
  const D = framed("the first prose");
  const FROM = "lar:///t.rename.rehomes/gone";
  const wave = async (composite: CompositeStore, dry = false): Promise<Record<string, unknown>> => {
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite });
    const args = {
      "source-uri": "file:///scratch", "to-bag": BAG, "change-id": "chg-rename", ...(dry ? { "dry-run": true } : {}),
      carriers: [{ uri: URI, text: D, diskHash: carrierHash(D), syncedHash: null, ext: ".mem" }],
      // The vanished source shares the arriving carrier's bytes: the gate pairs the two as a rename.
      deletions: [{ uri: FROM, syncedHash: carrierHash(D) }],
    };
    return table.get("INGEST")!(args, ctx(composite, args)) as Promise<Record<string, unknown>>;
  };

  test("a vanished source that holds no live record reads as no rename: the target lands as itself", async () => {
    const composite = bagOf();
    const result = await wave(composite);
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
    const composite = bagOf();
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    await composite.put({ tiddler: { title: FROM, type: "text/memetic-wikitext+tiddlywiki", text: "root\n\n<<~ kahea ahu slot=`#/a`>>" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: `${FROM}#/a`, type: "text/memetic-wikitext+tiddlywiki", text: "slot" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]] [[${FROM}#/a]]`, tags: [FROM] }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Bare", text: `Read ${FROM}.` }, meta: {} }, seed, { bag: BAG });
    await wave(composite);
    expect((await composite.get("Bare"))?.tiddler.text).toBe(`Read ${URI}.`);
    const ref = (await composite.get("Referrer"))!.tiddler;
    expect(ref.text).toBe(`[[${URI}]] [[${URI}#/a]]`);
    expect(ref.tags).toEqual([URI]);
  });

  test("a moved meme keeps its own date, a followed link takes one, and each date rests as words", async () => {
    const composite = bagOf();
    const seed = { kind: "lares-verb", requestId: "seed" } as const, then = "20260101000000000";
    await composite.put({ tiddler: { title: FROM, text: "root", created: then, modified: then }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]]`, created: then, modified: then }, meta: {} }, seed, { bag: BAG });
    await wave(composite);
    expect((await composite.get(URI))?.tiddler).toMatchObject({ created: then, modified: then });
    const ref = (await composite.get("Referrer"))!.tiddler;
    expect(ref.created).toBe(then);
    expect(ref.modified).toMatch(/^2\d{16}$/);
  });

  test("a wave of several moves lands each link once, between the moved files too", async () => {
    const composite = bagOf();
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    const D2 = D.replaceAll(URI, `${URI}-two`).replace("the first prose", "the second prose"), FROM2 = "lar:///t.rename.rehomes/left";
    await composite.put({ tiddler: { title: FROM, text: `one names [[${FROM2}]]` }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: FROM2, text: "two" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]] [[${FROM2}]]` }, meta: {} }, seed, { bag: BAG });
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite });
    const args = {
      "source-uri": "file:///scratch", "to-bag": BAG, "change-id": "chg-two",
      carriers: [{ uri: URI, text: D, diskHash: carrierHash(D), syncedHash: null, ext: ".mem" }, { uri: `${URI}-two`, text: D2, diskHash: carrierHash(D2), syncedHash: null, ext: ".mem" }],
      deletions: [{ uri: FROM, syncedHash: carrierHash(D) }, { uri: FROM2, syncedHash: carrierHash(D2) }],
    };
    await table.get("INGEST")!(args, ctx(composite, args));
    expect((await composite.get("Referrer"))?.tiddler.text).toBe(`[[${URI}]] [[${URI}-two]]`);
    expect((await composite.get(URI))?.tiddler.text).toBe(`one names [[${URI}-two]]`);
    expect((await composite.get(FROM2))?.tiddler["forward-to"]).toBe(`${URI}-two`);
  });

  test("words already said keep their text while their tag follows", async () => {
    const composite = bagOf();
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    const said = "lar:///ha.ka.ba/memory/hooili/test";
    await composite.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: said, text: `[[${FROM}]]`, tags: [FROM] }, meta: {} }, seed, { bag: BAG });
    await wave(composite);
    expect((await composite.get(said))?.tiddler).toMatchObject({ text: `[[${FROM}]]`, tags: [URI] });
  });

  test("a referrer in another layer stays there and counts in the answer", async () => {
    const composite = bagOf();
    const other = "lar:///ha.ka.ba/bags/other";
    composite.addLayer({ bagId: other, store: new MemoryTiddlerStore(other), writable: true });
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    await composite.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Other layer", text: `[[${FROM}]]` }, meta: {} }, seed, { bag: other });
    const result = await wave(composite);
    expect((result.carriers as Record<string, unknown>[]).find((entry) => entry.decision === "rename")).toMatchObject({ unreachable: 1 });
    expect((await composite.get("Other layer"))?.tiddler.text).toBe(`[[${FROM}]]`);
    expect((await composite.get(FROM))?.tiddler["forward-to"]).toBe(URI);
  });

  test("a real document receives the rename in one change", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    try {
      const handle = await repo.create(emptyLarDoc());
      const store = new AutomergeDocStore(handle, BAG);
      const composite = new CompositeStore();
      composite.addLayer({ bagId: BAG, store, writable: true });
      const seed = { kind: "lares-verb", requestId: "seed" } as const;
      await store.put({ tiddler: { title: FROM, text: "root" }, meta: { changeId: "original" } }, seed);
      await store.put({ tiddler: { title: "Referrer", text: `[[${FROM}]]` }, meta: {} }, seed);
      const before = automerge.getAllChanges(handle.doc()).length;
      await wave(composite);
      // The action also records its effect as a separate audit change.
      expect(automerge.getAllChanges(handle.doc()).length - before).toBe(2);
      expect((await store.get(URI))?.meta?.changeId).toBe("original");
      expect((await store.get(FROM))?.tiddler["forward-to"]).toBe(URI);
      expect((await store.get("Referrer"))?.tiddler.text).toBe(`[[${URI}]]`);
    } finally { await repo.shutdown(); }
  });

  test("a dry rename reports its family without writing it", async () => {
    const composite = bagOf();
    const seed = { kind: "lares-verb", requestId: "seed" } as const;
    await composite.put({ tiddler: { title: FROM, text: "root" }, meta: {} }, seed, { bag: BAG });
    await composite.put({ tiddler: { title: "Referrer", text: `[[${FROM}]]` }, meta: {} }, seed, { bag: BAG });
    const result = await wave(composite, true);
    expect(result.wouldLand).toEqual(expect.arrayContaining([FROM, URI, "Referrer"]));
    expect(await composite.get(URI)).toBeNull();
    expect((await composite.get("Referrer"))?.tiddler.text).toBe(`[[${FROM}]]`);
  });

  test("CONTROL: a source that holds live records re-homes them, and the summary names the rename", async () => {
    const composite = bagOf();
    await composite.put({ tiddler: { title: FROM, type: "text/memetic-wikitext+tiddlywiki", text: "a standing root" }, meta: { changeId: "chg-old" } }, { kind: "lares-verb", requestId: "seed" }, { bag: BAG });
    const result = await wave(composite);
    const entries = result["carriers"] as Array<Record<string, unknown>>;
    expect(entries.find((r) => r["decision"] === "rename-target")?.["uri"]).toBe(URI);
    expect(entries.find((r) => r["decision"] === "rename")?.["relinked"]).toBe(1);
    expect((result["deletions"] as { renames: unknown[] }).renames).toEqual([{ fromUri: FROM, toUri: URI }]);
    expect((await composite.get(URI))?.tiddler["text"]).toBe("a standing root");
    expect((await composite.get(FROM))?.tiddler["forward-to"]).toBe(URI);
  });
});
