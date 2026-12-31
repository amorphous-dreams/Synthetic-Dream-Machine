/**
 * A DEVICE FINDS ITS HERM AS A FACE FINDS ITS WIKIS: from one secret of its own, with no pointer kept beside it.
 * Canon: lar:///ha.ka.ba/lararium/mesh/layer-address
 */
import { describe, expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { beginLayer } from "../src/begin-layer.js";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { layerDocUrl, wikiAddressKey } from "../src/layer-address.js";

const LAYERS = ["working", "personal", "place"] as const;
const secret = (fill: number) => new Uint8Array(32).fill(fill);
const addresses = (own: Uint8Array) => LAYERS.map((layer) => layerDocUrl(wikiAddressKey(own, "herm"), layer));
/** One start of the device: whatever rests on `disk`, and the one secret, stand its herm. */
const start = async (disk: MemoryBackend, own: Uint8Array) => { const repo = openRepo({ backend: disk }); return { repo, layers: await Promise.all(addresses(own).map((url) => beginLayer(repo, url))) }; };
type Layer = Awaited<ReturnType<typeof beginLayer>>;
const put = (layer: Layer, title: string, text: string) => new AutomergeDocStore(layer).put({ tiddler: { title, text }, meta: { authority: "hand" } } as never, { kind: "local" } as never);
const words = (layer: Layer) => Object.fromEntries(Object.entries(layer.doc()!.tiddlers).map(([title, page]) => [title, String((page as { tiddler: { text: unknown } }).tiddler.text)]));

describe("a device finds its herm", () => {
  test("a first start stands three layers apart, and a later start finds each with its words", async () => {
    const disk = new MemoryBackend(), first = await start(disk, secret(5)); expect(new Set(first.layers.map((l) => l.url)).size).toBe(3);
    await put(first.layers[0]!, "note", "bring wood"); await first.repo.flush();
    const later = await start(disk, secret(5)); expect(later.layers.map((l) => l.url)).toEqual(first.layers.map((l) => l.url)); expect(words(later.layers[0]!)).toEqual({ note: "bring wood" });
  });
  test("words written after a later start rest beside the older ones", async () => {
    const disk = new MemoryBackend(), first = await start(disk, secret(5)); await put(first.layers[0]!, "note", "bring wood"); await first.repo.flush();
    const second = await start(disk, secret(5)); await put(second.layers[0]!, "tent", "borrow it"); await second.repo.flush();
    expect(words((await start(disk, secret(5))).layers[0]!)).toEqual({ note: "bring wood", tent: "borrow it" });
  });
  test("two starts at once reach one herm, so nobody guards against a second making", async () => {
    const disk = new MemoryBackend(), [a, b] = await Promise.all([start(disk, secret(5)), start(disk, secret(5))]); expect(a.layers.map((l) => l.url)).toEqual(b.layers.map((l) => l.url));
    await put(a.layers[0]!, "note", "bring wood"); await put(b.layers[0]!, "tent", "borrow it"); await a.repo.flush(); await b.repo.flush();
    expect(words((await start(disk, secret(5))).layers[0]!)).toEqual({ note: "bring wood", tent: "borrow it" });
  });
  test("a start that died before any layer rested leaves nothing to mend", async () => {
    const disk = new MemoryBackend(), repo = openRepo({ backend: disk }); await beginLayer(repo, addresses(secret(5))[0]!); await repo.flush();
    const next = await start(disk, secret(5)); expect(next.layers.map((l) => l.url)).toEqual(addresses(secret(5))); expect(next.layers.map(words)).toEqual([{}, {}, {}]);
  });
  test("another device, and one that lost its secret, stand another herm", () => { for (const url of addresses(secret(6))) expect(addresses(secret(5))).not.toContain(url); });
});
