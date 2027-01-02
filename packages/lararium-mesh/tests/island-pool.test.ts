/**
 * island-pool — what a vessel's pool promises a wiki: one island at a time, no write cut short, no call left waiting, and an
 * island that mounts exactly what its spec grants.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import type { AutomergeUrl, Repo } from "@automerge/automerge-repo";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { makeIslandRepo } from "../src/island-repo.js";
import { vesselDocBags } from "../src/wiki-island-reach.js";
import { hatOfWikiId, hatWikiId, wikiSlotUri } from "../src/wiki-recipe.js";
import { VesselIslandPoolCore, type VesselIslandPoolCoreOptions } from "../src/vessel-island-pool-core.js";
import { waitBoard } from "../src/nalu/waits.js";
import { NO_PLUGINS, islandRig, mountSpec, turns, words } from "./island-rig.js";

const WIKI = "garden";
const OLD = mountSpec({ workingUrl: "automerge:old" }), NEW = mountSpec({ workingUrl: "automerge:new" });
const VERB = { verb: "put", args: {}, requestedBy: "t" };
type Told = { binding: string; type: string; portId: string; reason?: string };

function stand(script: Parameters<typeof islandRig>[0] = {}, opts: Partial<VesselIslandPoolCoreOptions> = {}) {
  const rig = islandRig(script), told: Told[] = [], dropped: string[] = [];
  const pool = new VesselIslandPoolCore({
    host: rig.host, resolvePluginCids: NO_PLUGINS, portPolicy: () => ({ faceId: "face", actor: "page", edits: true, bags: [], admin: false }),
    onPortMessage: (binding, _key, { type, portId, ...rest }) => { told.push({ binding, type, portId, ...("reason" in rest && rest.reason ? { reason: rest.reason } : {}) }); },
    onPortDrop: (_key, type, reason) => { dropped.push(`${type} ${reason}`); }, ...opts,
  });
  const open = (binding: string, portId: string) => pool.placePort(WIKI, binding, { type: "port:open", portId, wikiUri: WIKI, width: "full", actor: "page", edits: true, maxBatchBytes: 8192 }).ok;
  return { ...rig, pool, told, dropped, open, call: () => words(pool.placeWikiVerb(WIKI, VERB)) };
}
afterEach(() => { vi.restoreAllMocks(); });

describe("one island stands for a wiki", () => {
  test("a wiki that woke before a face lit takes the face's catalog where it stands, beside the layers it gained", async () => {
    const v = stand(), lit = mountSpec({ workingUrl: "automerge:old", personalUrl: "automerge:personal", faceCatalogUrl: "automerge:face" });
    await v.pool.mountWiki(WIKI, OLD);
    expect([await v.pool.replaceSpec(WIKI, lit), v.islands.length]).toEqual(["joined", 1]);
    expect(v.islands[0]!.heard("wiki:stand-again").map((m) => m["gained"])).toEqual([{ personalUrl: "automerge:personal", faceCatalogUrl: "automerge:face" }]);
  });

  test.each<[string, (v: ReturnType<typeof stand>) => Promise<unknown>, number]>([
    ["references that arrive together", ({ pool }) => Promise.all(Array.from({ length: 6 }, () => pool.mountWiki(WIKI, OLD))), 1],
    ["a reference to a standing wiki", async ({ pool }) => { await pool.mountWiki(WIKI, OLD); await pool.mountWiki(WIKI, OLD); }, 1],
    ["references that wake a cooled wiki together", async ({ pool }) => { await pool.mountWiki(WIKI, OLD); await pool.unmountWiki(WIKI); await Promise.all([pool.ensureWiki(WIKI), pool.ensureWiki(WIKI)]); }, 2],
  ])("%s", async (_name, act, spawned) => {
    const v = stand();
    await act(v);
    expect([v.islands.length, v.pool.has(WIKI)]).toEqual([spawned, true]);
    expect(await v.pool.ensureWiki("stranger"), "a wiki no spec names never mounts").toBe(false);
  });

  test("a restart asked while the wiki still mounts waits for that mount and stands a fresh island; one that sleeps stays asleep", async () => {
    const v = stand();
    const first = v.pool.mountWiki(WIKI, OLD);
    expect(await v.pool.remountWiki(WIKI)).toBe("stood");
    await first;
    expect(v.islands.map((i) => i.terminated), "the island that read the old set left").toEqual([1, 0]);
    await v.pool.unmountWiki(WIKI);
    expect([await v.pool.remountWiki(WIKI), v.islands.length]).toEqual(["cold", 2]);
  });

  test("a mount that meets a teardown waits for its answer, then shares one fresh island; a closing pool refuses it", async () => {
    const v = stand({ held: ["teardown"] });
    await v.pool.mountWiki(WIKI, OLD);
    const ending = v.pool.unmountWiki(WIKI), waking = [v.pool.mountWiki(WIKI, OLD), v.pool.mountWiki(WIKI, OLD)];
    await turns();
    expect(v.islands, "nothing mounts beside an island that still owes its writes").toHaveLength(1);
    v.islands[0]!.answer("teardown");
    await Promise.all([ending, ...waking]);
    expect(v.islands.map((i) => i.terminated)).toEqual([1, 0]);
    void v.pool.unmountWiki(WIKI);
    const late = words(v.pool.mountWiki(WIKI, OLD)), closing = v.pool.disposeAll();
    await turns();
    v.islands[1]!.answer("teardown");
    expect(await late).toContain("pool-closing");
    await closing;
    expect(await words(v.pool.mountWiki(WIKI, OLD)), "a mount that arrives after the close finds the pool shut").toContain("pool-closing");
    v.pool.prewarmWiki(WIKI);
    expect(v.islands).toHaveLength(2);
  });

  test("a closing pool ends an island that never woke, and waits on none", async () => {
    const faults: string[] = [], v = stand({ held: ["manifest"] }, { onIslandFault: (wikiId) => { faults.push(wikiId); } });
    const waking = words(v.pool.mountWiki(WIKI, OLD));
    await turns();
    expect(v.pool.islandWaits().map((w) => w.waitsOn)).toEqual(["its wake (ready, then ea)"]);
    expect(await v.pool.disposeAll()).toEqual({ acked: [], cut: [] });
    expect(await waking).toContain("pool-closing");
    expect([v.islands[0]!.terminated, v.pool.islandWaits(), faults]).toEqual([1, [], []]);
  });

  test("a body spawned ahead serves its mount, and leaves with a refused mount or a closing pool", async () => {
    const v = stand({ awaitReady: true });
    v.pool.prewarmWiki(WIKI);
    v.islands[0]!.say({ type: "ready" });
    v.pool.prewarmWiki(WIKI);
    expect(v.islands[0]!.posted, "no manifest before the mount").toEqual([]);
    await v.pool.mountWiki(WIKI, OLD);
    expect([v.islands.length, v.islands[0]!.heard("manifest").length]).toEqual([1, 1]);
    const refused = stand({ awaitReady: true }, { resolvePluginCids: async () => ({ ok: false, error: "unknown offering" }) });
    refused.pool.prewarmWiki(WIKI);
    expect(await words(refused.pool.mountWiki(WIKI, OLD))).toContain("unknown offering");
    const closed = stand({ awaitReady: true });
    closed.pool.prewarmWiki(WIKI);
    await closed.pool.disposeAll();
    for (const { islands } of [refused, closed]) expect([islands[0]!.terminated, islands[0]!.posted]).toEqual([1, []]);
  });

  test("RED: an island that faults before its ea tells the vessel which wiki and why, on the ready word's road; a clean mount says the ready word alone", async () => {
    const heard: string[] = [];
    const v = stand({ failMounts: [0] }, { onEa: (wiki) => heard.push(`ea ${wiki}`), onIslandFault: (wiki, error) => heard.push(`fault ${wiki}: ${error}`) });
    expect(await words(v.pool.mountWiki(WIKI, OLD))).toContain("planted");
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatch(new RegExp(`^fault ${WIKI}: .*planted`));
    await v.pool.mountWiki(WIKI, OLD);
    expect(heard.at(-1)).toBe(`ea ${WIKI}`);
    expect(heard).toHaveLength(2);
    // A listener that throws never masks the island's own fault.
    const loud = stand({ failMounts: [0] }, { onIslandFault: () => { throw new Error("the listener broke"); } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await words(loud.pool.mountWiki(WIKI, OLD))).toContain("planted");
  });

  test("three failed mounts stop the next before it spawns, until a person's remount", async () => {
    const v = stand({ failMounts: [0, 1, 2] });
    for (let i = 0; i < 4; i++) expect(await words(v.pool.mountWiki(WIKI, OLD))).toBeTypeOf("string");
    expect(v.islands.map((i) => i.terminated)).toEqual([1, 1, 1]);
    v.pool.forgetMountFailures(WIKI);
    await v.pool.mountWiki(WIKI, OLD);
    expect(v.pool.has(WIKI)).toBe(true);
  });
});

describe("a teardown settles what the island owes", () => {
  test.each<[string, unknown[], boolean]>([
    ["its ack", [{ type: "teardown:ack" }], true],
    ["a late slot fault, then its ack", [{ type: "fault", wikiUri: WIKI, error: "slot working unavailable" }, { type: "teardown:ack" }], true],
    ["a teardown fault", [{ type: "fault", wikiUri: WIKI, error: "teardown-fault: the adaptor would not stop" }], false],
  ])("one handshake serves every road and ends on %s", async (_name, says, acked) => {
    const v = stand({ held: ["teardown"] });
    await v.pool.mountWiki(WIKI, OLD);
    const ends = [v.pool.unmountWiki(WIKI), v.pool.unmountWiki(WIKI)], all = v.pool.disposeAll();
    await turns();
    for (const said of says) {
      expect(v.islands[0]!.terminated, "no cut before the island's own word").toBe(0);
      v.islands[0]!.say(said);
      await turns();
    }
    expect(await Promise.all(ends)).toEqual([{ wikiId: WIKI, acked }, { wikiId: WIKI, acked }]);
    expect(await all).toEqual(acked ? { acked: [WIKI], cut: [] } : { acked: [], cut: [WIKI] });
    expect([v.islands[0]!.heard("teardown").length, v.islands[0]!.terminated]).toEqual([1, 1]);
  });

  test("a drain request reaches each standing wiki alone", async () => {
    const v = stand();
    for (const id of ["a", "b"]) await v.pool.mountWiki(id, OLD);
    await v.pool.unmountWiki("b");
    v.pool.requestWikiDrains();
    expect(v.islands.map((i) => i.heard("wiki:request-drain").length)).toEqual([1, 0]);
  });
});

describe("a person ends an island that answers nothing", () => {
  test.each<["manifest" | "teardown" | "wiki:place-verb", string, (v: ReturnType<typeof stand>) => Promise<unknown>]>([
    ["manifest", "its wake", ({ pool }) => words(pool.mountWiki(WIKI, OLD))],
    ["teardown", "its teardown ack", async ({ pool }) => { await pool.mountWiki(WIKI, OLD); return pool.unmountWiki(WIKI); }],
    ["wiki:place-verb", "1 call parked on it", async ({ pool, call }) => { await pool.mountWiki(WIKI, OLD); return call(); }],
  ])("held at %s", async (kind, waitsOn, act) => {
    const v = stand({ held: [kind] }), board = waitBoard();
    board.stand(() => v.pool.waitRoad());
    let answer: unknown;
    const acting = act(v).then((said) => { answer = said; });
    await turns();
    expect(answer).toBeUndefined();
    expect(board.standing().map((w) => w.wait)).toEqual([`wiki/${WIKI}`]);
    expect(board.standing()[0]!.waitsOn).toContain(waitsOn);
    expect(board.end(`wiki/${WIKI}`, "a person's word")?.outcome).toEqual({ stood: true });
    await acting; await turns();
    expect(answer).toEqual(kind === "teardown" ? { wikiId: WIKI, acked: false } : expect.any(String));
    v.islands[0]!.answer(kind);   // too late
    expect([v.pool.has(WIKI), v.islands[0]!.terminated, board.standing()]).toEqual([false, 1, []]);
    expect(v.pool.endIsland(WIKI, "again")).toBe(false);
  });
});

describe("a spec that moves reaches the wiki", () => {
  test("the parked call answers, the old island settles, and later calls answer from the new one", async () => {
    const v = stand({ held: ["teardown", "wiki:place-verb"] });
    await v.pool.mountWiki(WIKI, OLD);
    const first = v.call(), moving = v.pool.replaceSpec(WIKI, NEW);
    await turns();
    const later = [v.call(), v.call()];
    await turns();
    expect([v.islands[0]!.heard("wiki:place-verb").length, v.islands[0]!.heard("teardown").length], "later calls wait, and the first still counts").toEqual([1, 0]);
    expect(v.pool.islandWaits()[0]!.waitsOn).toBe("1 call parked on it; 2 calls held for its new island");
    v.islands[0]!.answer("wiki:place-verb");
    expect(await first).toEqual({ landed: true });
    await turns();
    expect(v.islands, "no island mounts before the old one settles").toHaveLength(1);
    v.islands[0]!.answer("teardown");
    expect(await moving).toBe("remounted");
    await turns();
    v.islands[0]!.exit();   // the old worker's late exit speaks for itself alone
    v.islands[1]!.answer("wiki:place-verb");
    expect(await Promise.all(later)).toEqual([{ landed: true }, { landed: true }]);
    expect(v.islands[1]!.grants["workingUrl"]).toBe("automerge:new");
  });

  test("a call that only listens hears the move and answers, so it holds up neither the move nor the calls behind it", async () => {
    const v = stand({ held: ["wiki:place-verb"] });
    await v.pool.mountWiki(WIKI, OLD);
    const listening = words(v.pool.placeWikiVerb(WIKI, { ...VERB, held: true })), working = v.call();
    const moving = v.pool.replaceSpec(WIKI, NEW), behind = v.call();
    await turns();
    const ids = v.islands[0]!.heard("wiki:place-verb").map((m) => m["requestId"]);
    expect(v.islands[0]!.heard("daemon:withdraw-verb")).toEqual([{ type: "daemon:withdraw-verb", requestId: ids[0], moves: true }]);
    v.held.clear();
    v.islands[0]!.answer("wiki:place-verb");
    expect(await Promise.all([listening, working, moving, behind])).toEqual([{ landed: true }, { landed: true }, "remounted", { landed: true }]);
  });

  test("a wiki that only gains layers keeps its island: it takes them, its page opens again and its listener hears; one that takes none mounts again", async () => {
    const GAINED = mountSpec({ workingUrl: "automerge:old", personalUrl: "automerge:personal" });
    const v = stand();
    await v.pool.mountWiki(WIKI, OLD);
    v.open("tab", "p");
    v.held.add("wiki:place-verb"); v.held.add("wiki:stand-again");
    const listening = words(v.pool.placeWikiVerb(WIKI, { ...VERB, verb: "watch", held: true })), moving = v.pool.replaceSpec(WIKI, GAINED);
    await turns();
    expect(v.islands[0]!.heard("wiki:stand-again").map((m) => m["gained"]), "a message of the vessel's own, and no verb").toEqual([{ personalUrl: "automerge:personal" }]);
    expect(v.islands[0]!.heard("wiki:place-verb").map((m) => m["verb"])).toEqual(["watch"]);
    expect([v.told, v.islands[0]!.heard("daemon:withdraw-verb")], "nobody hears before the layer stands").toEqual([[], []]);
    v.islands[0]!.answer("wiki:stand-again");
    await turns();
    v.islands[0]!.answer("wiki:place-verb");
    expect([await moving, await listening]).toEqual(["joined", { landed: true }]);
    expect(v.told).toEqual([{ binding: "tab", type: "port:gone", portId: "p", reason: "island-remounted" }]);
    expect(v.islands[0]!.heard("port:gone")).toHaveLength(1);
    expect([v.open("tab", "p2"), await v.pool.replaceSpec(WIKI, GAINED), v.islands.length]).toEqual([true, "same", 1]);

    vi.spyOn(console, "warn").mockImplementation(() => {});
    const w = stand({ held: ["wiki:stand-again"] });
    await w.pool.mountWiki(WIKI, OLD);
    const again = w.pool.replaceSpec(WIKI, GAINED);
    await turns();
    w.islands[0]!.say({ type: "wiki:verb-result", requestId: w.islands[0]!.heard("wiki:stand-again")[0]!["requestId"], error: "never arrived" });
    expect([await again, w.islands[1]!.grants["personalUrl"]]).toEqual(["remounted", "automerge:personal"]);
  });

  test("a wiki at rest and one that failed read apart: the first answered its close, the second names why nobody heard it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const v = stand();
    await v.pool.mountWiki(WIKI, OLD);
    expect(await v.pool.rests(WIKI), "it stands").toBe(false);
    v.held.add("teardown");
    const closes = v.pool.unmountWiki(WIKI);
    await turns();
    const rests = v.pool.rests(WIKI);
    v.islands[0]!.answer("teardown");
    await closes;
    expect(await rests, "a close under way answers once it ends").toBe(true);
    expect(v.pool.inspect()).toEqual([{ wikiId: WIKI, temperature: "anu", pinned: false }]);

    const w = stand();
    await w.pool.mountWiki(WIKI, OLD);
    w.islands[0]!.exit();
    expect(await w.pool.rests(WIKI)).toBe(false);
    expect(w.pool.inspect()).toEqual([{ wikiId: WIKI, temperature: "anu", pinned: false, failed: expect.any(String) }]);
    await expect(w.pool.placeWikiVerb(WIKI, VERB)).rejects.toThrow(/it ended before its close answered/);
  });

  test("a call lost with its island says whether anything may stand changed, a write unless it named itself a read, and the next one wakes a new island", async () => {
    const v = stand({ held: ["wiki:place-verb"] });
    await v.pool.mountWiki(WIKI, OLD);
    const [lost, read] = [{}, { reads: true }].map((says) => v.pool.placeWikiVerb(WIKI, { ...VERB, args: { title: "Line" }, ...says }).catch((err: unknown) => err));
    v.islands[0]!.exit();
    expect(await lost).toMatchObject({ reason: "write-unanswered", message: expect.stringMatching(/may already stand.* title='Line'/) });
    expect(await read).toMatchObject({ reason: "read-unanswered", message: expect.stringMatching(/Nothing changed; ask again/) });
    expect(v.pool.has(WIKI)).toBe(false);
    v.held.clear();
    expect([await v.pool.ensureWiki(WIKI), await v.call()]).toEqual([true, { landed: true }]);
  });

  test.each<[string, (v: ReturnType<typeof stand>) => Promise<unknown>, string, string[]]>([
    ["the same grants move nothing", async ({ pool }) => { await pool.mountWiki(WIKI, OLD); return pool.replaceSpec(WIKI, mountSpec({ workingUrl: "automerge:old" })); }, "same", ["automerge:old"]],
    ["a cold wiki wakes on them", async ({ pool }) => { pool.registerSpec(WIKI, OLD); const said = await pool.replaceSpec(WIKI, NEW); await pool.ensureWiki(WIKI); return said; }, "kept", ["automerge:new"]],
    ["a wake that waits out a teardown reads them", async ({ pool }) => { await pool.mountWiki(WIKI, OLD); void pool.unmountWiki(WIKI); const waking = pool.ensureWiki(WIKI), said = pool.replaceSpec(WIKI, NEW); await waking; return said; }, "kept", ["automerge:old", "automerge:new"]],
    ["a wiki that cools while its move waits stays cold", async ({ pool, call, held }) => { held.add("wiki:place-verb"); await pool.mountWiki(WIKI, OLD); void call(); const said = pool.replaceSpec(WIKI, NEW); await turns(); await pool.unmountWiki(WIKI); return said; }, "kept", ["automerge:old"]],
    ["a stranger keeps nothing", ({ pool }) => pool.replaceSpec(WIKI, NEW), "unknown", []],
    ["a retired wiki drops its spec with its island", async ({ pool }) => { await pool.mountWiki(WIKI, OLD); await pool.forgetSpec(WIKI); return pool.replaceSpec(WIKI, NEW); }, "unknown", ["automerge:old"]],
  ])("%s", async (_name, act, said, booted) => {
    const v = stand();
    expect(await act(v)).toBe(said);
    expect(v.islands.map((i) => i.grants["workingUrl"])).toEqual(booted);
    expect(v.pool.keptSpec(WIKI)?.grants.workingUrl).toBe(said === "unknown" ? undefined : said === "same" ? "automerge:old" : "automerge:new");
  });

  test("a pinned wiki gets a second mount; one that still fails reads as down and keeps its three tries", async () => {
    const back = stand({ failMounts: [1] });
    await back.pool.mountWiki(WIKI, OLD, { pinned: true });
    expect(await back.pool.replaceSpec(WIKI, NEW)).toBe("remounted");
    expect([back.pool.has(WIKI), back.pool.isPinned(WIKI)]).toEqual([true, true]);
    const down = stand({ failMounts: [1, 2, 3, 4] });
    await down.pool.mountWiki(WIKI, OLD, { pinned: true });
    down.open("tab", "p");
    expect(await words(down.pool.replaceSpec(WIKI, NEW))).toContain("stands down");
    expect([down.pool.has(WIKI), down.told.at(-1)]).toEqual([false, { binding: "tab", type: "port:gone", portId: "p", reason: "island-down" }]);
    for (let i = 0; i < 2; i++) expect(await words(down.pool.ensureWiki(WIKI))).toContain("planted");
    expect(await down.pool.ensureWiki(WIKI)).toBe(true);
  });
});

describe("a page's port", () => {
  test("only its holder hears it, the last change included, and then hears by name why its island left", async () => {
    const v = stand({ held: ["teardown"] }), changed = { type: "port:changes", portId: "p", entries: [{ title: "T", fields: {} }] };
    await v.pool.mountWiki(WIKI, OLD);
    v.islands[0]!.say(changed);
    expect([v.told, v.dropped]).toEqual([[], ["port:changes no-port-lease"]]);
    expect([v.open("a", "p"), v.open("b", "q"), v.open("b", "p")]).toEqual([true, true, false]);
    const moving = v.pool.replaceSpec(WIKI, NEW);
    await turns();
    v.islands[0]!.say(changed);
    v.islands[0]!.answer("teardown");
    await moving;
    const gone = (binding: string, portId: string, reason: string) => ({ binding, type: "port:gone", portId, reason });
    expect(v.told).toEqual([{ binding: "a", type: "port:changes", portId: "p" }, gone("a", "p", "island-remounted"), gone("b", "q", "island-remounted")]);
    expect(v.open("a", "p2"), "the new island takes a fresh open").toBe(true);
    v.islands[1]!.exit();
    expect(v.told.at(-1)).toEqual(gone("a", "p2", "island-failed"));
  });

  test("a vessel with no port policy opens none", async () => {
    const v = stand({}, { portPolicy: undefined } as never);
    await v.pool.mountWiki(WIKI, OLD);
    expect([v.open("a", "p"), v.islands[0]!.heard("port:open")]).toEqual([false, []]);
  });
});

describe("an island mounts what its spec grants", () => {
  test("each manifest carries its own recipe's plugins and floor and names no store; the mirror reads the same inputs", async () => {
    const v = stand({}, { resolvePluginCids: async ({ wikiSlug }) => wikiSlug === "bad" ? { ok: false, error: "corrupt-bytes" } : { ok: true, pluginCids: [`plugin-${wikiSlug}`] }, floorCid: ({ wikiSlug }) => `floor-${wikiSlug}` });
    for (const slug of ["one", "two"]) await v.pool.mountWiki(slug, { ...mountSpec({}, slug), coreHash: "core" });
    expect(v.islands.map((i) => { const { pluginCids, floorCid, storage } = i.posted[0]!; return [pluginCids, floorCid, storage]; })).toEqual([[["plugin-one"], "floor-one", undefined], [["plugin-two"], "floor-two", undefined]]);
    expect(await v.pool.mountInputsOf("two")).toEqual({ coreCid: "core", pluginCids: ["plugin-two"] });
    expect(await words(v.pool.mountWiki("bad", mountSpec({}, "bad")))).toContain("corrupt-bytes");
    expect([v.islands.length, v.pool.has("bad"), await v.pool.mountInputsOf("bad")]).toEqual([2, false, null]);
    expect(() => stand({}, { resolvePluginCids: undefined } as never)).toThrow(/resolvePluginCids/);
  });

  test("RED each face's daemon wiki stands as its own island, the worn face's among them: it receives its own personal layer and canon, and none of another's", async () => {
    const slotDocs = new Map<string, Set<string>>(), bagOf = vesselDocBags({ slotDocs }), personal = wikiSlotUri("daemon", "personal");
    const mainRepo = openRepo({ backend: new MemoryBackend() });
    const v = stand({}, { mainRepo, docBooks: { bagOf, vesselOnly: (id) => bagOf(id) !== null }, hearth: () => "worn", diskMirrorGrant: [{ bagId: "personal", mirrorRoot: "/worn", scope: "personal", wikiSlot: "personal" }] });
    const hats = await Promise.all([0, 2].map(async (hat) => ({ hat, doc: await mainRepo.create({ words: `h${hat}` }), canon: await mainRepo.create({ words: `canon ${hat}` }) })));
    slotDocs.set(personal, new Set(hats.map(({ doc }) => doc.documentId)));
    for (const { hat, canon } of hats) slotDocs.set(`lar:///ha.ka.ba/bags/daemon-${hat}`, new Set([canon.documentId]));
    const islands: Repo[] = [];
    for (const { hat, doc, canon } of hats) {
      const spec = mountSpec({ personalUrl: doc.url, canonUrl: canon.url }, "daemon");
      await v.pool.mountWiki(hatWikiId(`key${hat}`), { ...spec, recipe: { ...spec.recipe, mirrorBags: [personal] }, hat: { diskMirrors: [{ bagId: personal, mirrorRoot: `/h${hat}`, scope: "personal" }], hearth: `hat-${hat}` } });
      const { diskMirrors, hearth, docsPort } = v.islands.at(-1)!.posted[0]! as never as { diskMirrors: { mirrorRoot: string }[]; hearth: string; docsPort: MessagePort };
      expect([diskMirrors.map((m) => m.mirrorRoot), hearth]).toEqual([[`/h${hat}`], `hat-${hat}`]);
      islands.push(makeIslandRepo({ docsPort }));
    }
    // The worn face's own stands under the bare slug, with no hat.
    const worn = { hat: "worn", doc: await mainRepo.create({ words: "worn" }), canon: await mainRepo.create({ words: "canon worn" }) };
    slotDocs.get(personal)!.add(worn.doc.documentId); slotDocs.set("lar:///ha.ka.ba/bags/daemon-worn", new Set([worn.canon.documentId]));
    await v.pool.mountWiki("daemon", mountSpec({ personalUrl: worn.doc.url, canonUrl: worn.canon.url }, "daemon"));
    islands.push(makeIslandRepo({ docsPort: (v.islands.at(-1)!.posted[0]! as never as { docsPort: MessagePort }).docsPort }));
    const reads = async (island: Repo, url: AutomergeUrl) => island.find<{ words: string }>(url).then((h) => h.doc()?.words ?? null, () => null);
    expect(await Promise.all(islands.map(async (island) => await Promise.all([...hats, worn].flatMap(({ doc, canon }) => [reads(island, doc.url), reads(island, canon.url)]))))).toEqual([["h0", "canon 0", null, null, null, null], [null, null, "h2", "canon 2", null, null], [null, null, null, null, "worn", "canon worn"]]);
    expect([hatOfWikiId(hatWikiId("key2")), hatOfWikiId("herm"), hatOfWikiId("daemon")]).toEqual(["key2", null, null]);
    await v.pool.disposeAll();
    await Promise.all([mainRepo, ...islands].map((repo) => repo.shutdown()));
  });

  test("the floor's shadow read folds once per floor, and a store that hangs stalls no mount", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const saved: unknown[] = [], record = { foundingRecord: () => ({ tiddlers: {}, blobs: {} }), floorCid: () => "f".repeat(64), readContent: () => null };
    const v = stand({}, { ...record, floorShadow: { load: () => null, save: (tally) => { saved.push(tally); } } });
    for (const id of ["a", "b"]) await v.pool.mountWiki(id, OLD);
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    const hung = stand({}, { ...record, readContent: () => new Promise(() => {}), floorShadow: { load: () => new Promise(() => {}), save: () => {} } });
    await hung.pool.mountWiki(WIKI, OLD);
    expect(hung.pool.has(WIKI)).toBe(true);
  });
});
