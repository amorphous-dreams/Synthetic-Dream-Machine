/**
 * The browser fills its OPFS store from the house that serves it, by one inventory: the named members, then every envelope the
 * floor's indexes name. Each byte verifies against its CID before a worker reads it, and a return visit reopens none it holds.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { cutFloor, floorCutMembers, FLOOR_INDEX_MIME, FLOOR_MANIFEST_MIME } from "@lararium/mesh/floor-manifest";
import { fetchGenesisCasToOpfs, readCasBlobFromOpfs } from "../src/browser-genesis.js";

/** A house that serves one floor of its own; a case changes what it `serves` and reads what the page `asked` and `opened`. */
function house() {
  const tag = crypto.randomUUID(), title = (n: number) => `lar:///t/${tag}-${n}`;
  const record = (n: number) => ({ tiddler: { title: title(n), text: `body ${n}` } });
  const { mount, envelopes } = floorCutMembers(cutFloor({ engine: "engine", plugins: "f".repeat(64),
    bags: { lares: Object.fromEntries(Array.from({ length: 40 }, (_, n) => [title(n), record(n)])), lararium: { [title(99)]: record(99) } } } as unknown as Parameters<typeof cutFloor>[0]));
  const serves = new Map<string, Uint8Array | Promise<never>>([...mount, ...envelopes].map(({ cid, bytes }) => [cid, bytes]));
  const asked: string[] = [], opened: string[] = [], drops: (Response | Error)[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const cid = String(input).split("/").at(-1)!;
    const drop = asked.length > 20 ? drops.pop() : undefined;
    if (drop instanceof Error) throw drop;
    if (drop) return drop;
    asked.push(cid);
    const bytes = await serves.get(cid);
    return bytes ? new Response(bytes.slice()) : new Response("missing", { status: 404 });
  });
  const getFile = FileSystemFileHandle.prototype.getFile;
  vi.spyOn(FileSystemFileHandle.prototype, "getFile").mockImplementation(function (this: FileSystemFileHandle) { opened.push(this.name); return getFile.call(this); });
  const manifest = { format: "lararium-genesis-cas", engineCid: "e", pluginsCid: "p",
    blobs: mount.map(({ cid }, i) => ({ cid, id: `m-${i}`, mimeType: i === 0 ? FLOOR_MANIFEST_MIME : FLOOR_INDEX_MIME, version: "test" })) } as unknown as Parameters<typeof fetchGenesisCasToOpfs>[0];
  return { serves, drops, asked, opened, members: mount.map(({ cid }) => cid), envelopes: envelopes.map(({ cid }) => cid),
    visit: () => { asked.length = opened.length = 0; return fetchGenesisCasToOpfs(manifest, "https://genesis.invalid/genesis"); } };
}
const stored = async (cid: string) => (await navigator.storage.getDirectory()).getDirectoryHandle("cas").then((cas) => cas.getFileHandle(cid));

describe("the browser's store fills from its house", () => {
  let h: ReturnType<typeof house>;
  beforeEach(() => { h = house(); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  test("a first visit takes the whole inventory, a restarting house included; a return reopens no envelope it holds and fetches the one it lost", async () => {
    h.drops.push(new TypeError("Failed to fetch"), new Response("the house restarts", { status: 502 }));
    await h.visit();
    expect(h.drops).toEqual([]);
    expect([...h.asked].sort()).toEqual([...h.serves.keys()].sort());
    for (const cid of h.serves.keys()) expect(sha256HexBytesSync((await readCasBlobFromOpfs(cid))!)).toBe(cid);
    await h.visit();
    expect([h.asked, h.opened.filter((name) => h.envelopes.includes(name))]).toEqual([[], []]);
    expect(h.opened, "the members the engine boots from still verify").toEqual(expect.arrayContaining(h.members));
    await (await (await navigator.storage.getDirectory()).getDirectoryHandle("cas")).removeEntry(h.envelopes[7]!);
    expect(await h.visit()).toBe(1);
  });

  test("bytes that miss their CID refuse, and that broken-off visit leaves every envelope to verify again: a torn one mends", async () => {
    const last = h.envelopes.at(-1)!, bytes = h.serves.get(last)!;
    h.serves.set(last, new TextEncoder().encode("wrong bytes"));
    await expect(h.visit()).rejects.toThrow(/failed content-address verification/);
    const torn = await (await stored(h.envelopes[0]!)).createWritable(); await torn.write("half"); await torn.close();
    h.serves.set(last, bytes);
    await h.visit();
    for (const cid of h.envelopes) expect(await readCasBlobFromOpfs(cid), cid).not.toBeNull();
  });

  test("one silent fetch holds its own lane and none of the rest", async () => {
    h.serves.set(h.envelopes[0]!, new Promise<never>(() => {}));
    void h.visit();
    await vi.waitFor(async () => { for (const cid of h.envelopes.slice(1)) expect(await readCasBlobFromOpfs(cid)).not.toBeNull(); });
    expect(await readCasBlobFromOpfs(h.envelopes[0]!)).toBeNull();
  });
});
