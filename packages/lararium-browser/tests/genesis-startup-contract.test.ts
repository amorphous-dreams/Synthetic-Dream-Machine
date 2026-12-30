/**
 * The browser fills its OPFS store from the house that serves it, by one inventory: the named members, then every envelope the
 * floor's indexes name. Each byte verifies against its CID before a worker reads it, and a return visit reopens none it holds.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { CAS_PACK_ROUTE, casPackHeader, readCasPackAsk } from "@lararium/mesh/cas-pack";
import { cutFloor, floorCutMembers, FLOOR_INDEX_MIME, FLOOR_MANIFEST_MIME } from "@lararium/mesh/floor-manifest";
import { fetchGenesisCasToOpfs, gatherCasToOpfs, readCasBlobFromOpfs } from "../src/browser-genesis.js";

/** A house that serves one floor of its own, `records` long, and every member in one `pack`; a case changes what it `serves` and reads what the page `asked` and `opened`. */
function house(records = 40) {
  const tag = crypto.randomUUID(), title = (n: number) => `lar:///t/${tag}-${n}`;
  const record = (n: number) => ({ tiddler: { title: title(n), text: `body ${n}` } });
  const { mount, envelopes } = floorCutMembers(cutFloor({ engine: "engine", plugins: "f".repeat(64),
    bags: { ledger: Object.fromEntries(Array.from({ length: records }, (_, n) => [title(n), record(n)])), lararium: { [title(99)]: record(99) } } } as unknown as Parameters<typeof cutFloor>[0]));
  const serves = new Map<string, Uint8Array | Promise<never>>([...mount, ...envelopes].map(({ cid, bytes }) => [cid, bytes]));
  const members = [...serves] as [string, Uint8Array][];
  const pack = [casPackHeader(members), ...members.map(([, bytes]) => bytes)].flatMap((part) => [...part]);
  serves.set("pack", new Uint8Array(pack));
  const asked: string[] = [], opened: string[] = [], drops: (Response | Error)[] = [], miss = { answer: () => new Response("missing", { status: 404 }) };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const cid = String(input).split("/").at(-1)!;
    const drop = !mount.some((member) => member.cid === cid) ? drops.pop() : undefined;
    if (drop instanceof Error) throw drop;
    if (drop) return drop;
    asked.push(cid);
    const bytes = await serves.get(cid);
    return bytes ? new Response(bytes.slice()) : miss.answer();
  });
  const getFile = FileSystemFileHandle.prototype.getFile;
  vi.spyOn(FileSystemFileHandle.prototype, "getFile").mockImplementation(function (this: FileSystemFileHandle) { opened.push(this.name); return getFile.call(this); });
  const manifest = { format: "lararium-genesis-cas", engineCid: "e", pluginsCid: "p",
    blobs: mount.map(({ cid }, i) => ({ cid, id: `m-${i}`, mimeType: i === 0 ? FLOOR_MANIFEST_MIME : FLOOR_INDEX_MIME, version: "test" })) } as unknown as Parameters<typeof fetchGenesisCasToOpfs>[0];
  return { serves, drops, miss, asked, opened, members: mount.map(({ cid }) => cid), envelopes: envelopes.map(({ cid }) => cid),
    visit: () => { asked.length = opened.length = 0; return fetchGenesisCasToOpfs(manifest, "https://genesis.invalid/genesis"); } };
}
const stored = async (cid: string) => (await navigator.storage.getDirectory()).getDirectoryHandle("cas").then((cas) => cas.getFileHandle(cid));

describe("the browser's store fills from its house", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  test("a first visit takes the whole inventory, a restarting house included; a return reopens no envelope it holds and fetches the one it lost", async () => {
    const h = house();
    h.drops.push(new TypeError("Failed to fetch"), new Response("the house restarts", { status: 502 }));
    await h.visit();
    expect(h.drops).toEqual([]);
    expect([...h.asked].sort()).toEqual([...h.members, ...h.envelopes].sort());
    for (const cid of h.asked) expect(sha256HexBytesSync((await readCasBlobFromOpfs(cid))!)).toBe(cid);
    await h.visit();
    expect([h.asked, h.opened.filter((name) => h.envelopes.includes(name))]).toEqual([[], []]);
    expect(h.opened, "the members the engine boots from still verify").toEqual(expect.arrayContaining(h.members));
    await (await (await navigator.storage.getDirectory()).getDirectoryHandle("cas")).removeEntry(h.envelopes[7]!);
    expect(await h.visit()).toBe(1);
  });

  test("a wiki reading its whole floor opens the store's folder once, never once a page; a folder made again answers too", async () => {
    const h = house(300);
    await h.visit();
    const folder = vi.spyOn(FileSystemDirectoryHandle.prototype, "getDirectoryHandle");
    await Promise.all(h.envelopes.map(async (cid) => { expect(sha256HexBytesSync((await readCasBlobFromOpfs(cid))!)).toBe(cid); }));
    expect(folder.mock.calls.length).toBeLessThanOrEqual(1);
    const root = await navigator.storage.getDirectory(), held = (await readCasBlobFromOpfs(h.members[0]!))!;
    await root.removeEntry("cas", { recursive: true });
    const again = await (await (await root.getDirectoryHandle("cas", { create: true })).getFileHandle(h.members[0]!, { create: true })).createWritable();
    await again.write(held.slice()); await again.close();
    expect(await readCasBlobFromOpfs(h.members[0]!)).toEqual(held);
  });

  test("bytes that miss their CID refuse, and that broken-off visit leaves every envelope to verify again: a torn one mends", async () => {
    const h = house();
    const last = h.envelopes.at(-1)!, bytes = h.serves.get(last)!;
    h.serves.set(last, new TextEncoder().encode("wrong bytes"));
    await expect(h.visit()).rejects.toThrow(/failed content-address verification/);
    const torn = await (await stored(h.envelopes[0]!)).createWritable(); await torn.write("half"); await torn.close();
    h.serves.set(last, bytes);
    await h.visit();
    for (const cid of h.envelopes) expect(await readCasBlobFromOpfs(cid), cid).not.toBeNull();
  });

  test("a long floor travels as one pack: cut off midway it comes again, a wrong body in it lands nothing, a return asks nothing", async () => {
    const h = house(300), pack = await h.serves.get("pack")!;
    h.serves.set("pack", pack.map((byte, at) => at === pack.length - 1 ? byte ^ 1 : byte));
    await expect(h.visit()).rejects.toThrow(/pack's member .* failed content-address verification/);
    expect(await readCasBlobFromOpfs(h.envelopes[0]!)).toBeNull();
    h.serves.set("pack", pack);
    h.drops.push(new Response(new ReadableStream({ start(body) { body.enqueue(pack.slice(0, 9)); body.error(new TypeError("the house restarts")); } })));
    await h.visit();
    expect([h.drops, h.asked]).toEqual([[], ["pack"]]);
    for (const cid of h.envelopes) expect(sha256HexBytesSync((await readCasBlobFromOpfs(cid))!)).toBe(cid);
    await h.visit();
    expect(h.asked).toEqual([]);
  });

  // A host with a home page for every address it does not know answers that page, in place of a 404.
  const homePage = () => new Response("<!doctype html>", { headers: { "content-type": "text/html; charset=utf-8" } });
  test.each([["not found", undefined], ["its own home page", homePage]])("a house that names a page it does not hold, and answers %s, stops no start: the rest land, a return asks nothing, and a page that came since reads", async (_name, answer) => {
    const h = house();
    if (answer) h.miss.answer = answer;
    const lacking = h.envelopes.slice(0, 3), page = h.serves.get(lacking[0]!)!;
    for (const cid of lacking) h.serves.delete(cid);
    await h.visit();
    for (const cid of h.envelopes) expect(await readCasBlobFromOpfs(cid) === null, cid).toBe(lacking.includes(cid));
    await h.visit();
    expect(h.asked).toEqual([]);
    const late = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle("cas")).getFileHandle(lacking[0]!, { create: true })).createWritable();
    await late.write(await page as Uint8Array<ArrayBuffer>); await late.close();
    await h.visit();
    expect(await readCasBlobFromOpfs(lacking[0]!)).not.toBeNull();
  });

  test("a pack that leaves pages out answers for them: none gets asked one by one, today or on a return", async () => {
    const h = house(300), lacking = new Set(h.envelopes.slice(0, 280));
    const kept = ([...h.serves] as [string, Uint8Array][]).filter(([cid]) => cid !== "pack" && !lacking.has(cid));
    for (const cid of lacking) h.serves.delete(cid);
    h.serves.set("pack", new Uint8Array([casPackHeader(kept), ...kept.map(([, bytes]) => bytes)].flatMap((part) => [...part])));
    await h.visit();
    expect(h.asked.filter((cid) => !h.members.includes(cid))).toEqual(["pack"]);
    // The store's folder names every page a house ever sent it, so a read of a page nobody holds asks by name and lists nothing.
    const listings = vi.spyOn(FileSystemDirectoryHandle.prototype as unknown as { keys(): AsyncIterable<string> }, "keys");
    for (const cid of h.envelopes) expect(await readCasBlobFromOpfs(cid) === null, cid).toBe(lacking.has(cid));
    expect(listings).toHaveBeenCalledTimes(0);
    await h.visit();
    expect(h.asked).toEqual([]);
  });

  test("CONTROL: a house that lacks a member the engine boots from refuses", async () => {
    const h = house();
    h.serves.delete(h.members[1]!);
    await expect(h.visit()).rejects.toThrow(/genesis CAS fetch of the blob .* HTTP 404/);
    h.miss.answer = homePage;
    await expect(h.visit()).rejects.toThrow(/genesis CAS fetch of the blob .* HTTP 200 with a web page/);
  });

  test("one silent fetch holds its own lane and none of the rest", async () => {
    const h = house();
    h.serves.set(h.envelopes[0]!, new Promise<never>(() => {}));
    void h.visit();
    await vi.waitFor(async () => { for (const cid of h.envelopes.slice(1)) expect(await readCasBlobFromOpfs(cid)).not.toBeNull(); });
    expect(await readCasBlobFromOpfs(h.envelopes[0]!)).toBeNull();
  });
});

describe("one ask brings the pages the store lacks", () => {
  const pageOf = (n: number, tag: string): [string, Uint8Array] => { const bytes = new TextEncoder().encode(`page ${n} of ${tag}`); return [sha256HexBytesSync(bytes), bytes]; };
  /** A house that holds `pages`; `answer` may cut or spoil the pack the nth ask draws. */
  function packing(pages: ReadonlyMap<string, Uint8Array>, answer: (pack: Uint8Array, nth: number) => Response = (pack) => new Response(pack.slice())) {
    const asks: string[][] = [];
    const doFetch = (async (url: string, init: { readonly body: string }) => {
      expect(url).toBe(`https://house.invalid${CAS_PACK_ROUTE}`);
      const cids = readCasPackAsk(init.body);
      asks.push(cids);
      const held = cids.flatMap((cid) => { const bytes = pages.get(cid); return bytes ? [[cid, bytes] as const] : []; });
      return answer(new Uint8Array(await new Blob([casPackHeader(held), ...held.map(([, bytes]) => bytes)] as BlobPart[]).arrayBuffer()), asks.length);
    }) as unknown as typeof fetch;
    return { asks, gather: (cids: readonly string[]) => gatherCasToOpfs(cids, "https://house.invalid", doFetch) };
  }
  const made = (count: number): Map<string, Uint8Array> => { const tag = crypto.randomUUID(); return new Map(Array.from({ length: count }, (_, n) => pageOf(n, tag))); };
  const rests = async (cid: string): Promise<boolean> => (await readCasBlobFromOpfs(cid)) !== null;

  test("two islands and a return visit ask once between them, and every page reads by its CID", async () => {
    const pages = made(300), h = packing(pages), all = [...pages.keys()];
    await Promise.all([h.gather(all), h.gather(all)]);
    expect(await h.gather(all)).toEqual({ lacks: new Set(), whole: true });
    expect(h.asks).toHaveLength(1);
    for (const cid of all) expect(sha256HexBytesSync((await readCasBlobFromOpfs(cid))!)).toBe(cid);
  });

  test("a connection cut midway keeps the pages that came whole and asks for the rest", async () => {
    const pages = made(40), all = [...pages.keys()];
    const h = packing(pages, (pack, nth) => nth > 1 ? new Response(pack.slice()) : new Response(new ReadableStream({
      start(body) { body.enqueue(pack.slice(0, pack.length - 100)); }, pull(body) { body.error(new TypeError("the house restarts")); } })));
    expect(await h.gather(all)).toEqual({ lacks: new Set(), whole: true });
    expect(h.asks).toHaveLength(2);
    expect(h.asks[1]!.length).toBeLessThan(10);
    for (const cid of all) expect(await rests(cid), cid).toBe(true);
  });

  test("a spoiled member lands nowhere, a page the house lacks gets named, and the rest land", async () => {
    const pages = made(5), all = [...pages.keys()], [lacks] = pageOf(9, "nobody");
    const h = packing(pages, (pack) => new Response(pack.map((byte, at) => at === pack.length - 1 ? byte ^ 1 : byte)));
    expect(await h.gather([lacks, ...all])).toEqual({ lacks: new Set([lacks, all.at(-1)!]), whole: true });
    expect(await Promise.all(all.map(rests))).toEqual([true, true, true, true, false]);
  });

  test("a house gone dark brings nothing and names all; a house that answers no pack leaves each page to its own ask", async () => {
    const [cid] = pageOf(1, "dark");
    expect(await gatherCasToOpfs([cid], "https://house.invalid", (() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch)).toEqual({ lacks: new Set([cid]), whole: false });
    expect(await gatherCasToOpfs([cid], "https://house.invalid", (async () => new Response("route unavailable", { status: 404 })) as typeof fetch)).toEqual({ lacks: new Set(), whole: false });
  });
});
