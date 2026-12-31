/**
 * a-page-types-across-a-lock — ANA TYPES WHILE HER HOUSE LOCKS, AND UNLOCKS IT IN THE SAME OPEN PAGE. The page's whole island runs here:
 * the real kernel over the tree's own genesis, its real Repo over the line a page keeps (`movingPort`). Each vessel stands a Repo of its
 * own over one store, as the vessel that unlocks does, and what rests gets read by a third Repo that saw none of it.
 *
 *   T1  a word typed before the lock, one in its own breath, one while it comes down, one while the house stands locked: each rests
 *   T2  the lock lands before the word does, so the store refuses it: the leaving names it, and the unlock rests it
 *   T3  two hands at one page of words: what another tab wrote on the new vessel shows here, and neither word covers the other
 *   T4  a page she removed while the house stood locked stays gone; an edit over an edit keeps the last
 *   T5  the house locks twice before she looks up
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/sovereign-kernel
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, ENGINE_CORE_ID, type LarDoc } from "@lararium/mesh/base-doc";
import { MemoryBackend, type DocumentBackend } from "@lararium/mesh/document-backend";
import { mkManifest, mkTeardown, type IslandMsg_Manifest, type IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import { serveIsland } from "@lararium/mesh/island-repo-door";
import { movingPort } from "@lararium/mesh/moving-port";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { plainRecord } from "@lararium/mesh/stored-value";
import type { IslandContext } from "../src/island-context.js";
import { runSovereignKernel } from "../src/sovereign-kernel.js";
import { REPO } from "./test-wiki.js";

const GENESIS = path.join(REPO, "genesis"), WIKI = "lar:///ha.ka.ba/wikis/notes";
const cas = async (cid: string): Promise<Uint8Array | null> => { const at = path.join(GENESIS, "cas", cid); return existsSync(at) ? new Uint8Array(readFileSync(at)) : null; };
/** The house's own skins, as the genesis seed names them: the kernel's writable shore stands from the second. */
const SKINS = ["memetic-wikitext", "lararium"].map((name) => `lar:///ha.ka.ba/lararium/plugins/lares/${name}`);

/** One vessel over the store: its own Repo, the one line it serves this page, and a lock that lets the store take nothing more. */
function vesselOver(store: MemoryBackend) {
  let locked = false;
  const open = new Set<{ close(): Promise<void> }>();
  const shut = (): void => { if (locked) throw new Error("the house locked: no key seals this word"); };
  const backend = new Proxy(store as DocumentBackend, { get(at, key) {
    const held = Reflect.get(at, key) as unknown;
    if (typeof held !== "function") return held;
    // A vessel that goes ends its own readers; the store beneath stays for the next one.
    if (key === "close") return async () => { for (const session of open) await session.close(); };
    if (key === "open") return (...args: unknown[]) => { const session = (held as (...a: unknown[]) => { close(): Promise<void> }).apply(at, args); open.add(session); return session; };
    if (key === "store" || key === "flush") return async (...args: unknown[]) => { shut(); return (held as (...a: unknown[]) => unknown).apply(at, args); };
    return (held as (...a: unknown[]) => unknown).bind(at);
  } });
  const repo = openRepo({ backend }), { port1, port2 } = new MessageChannel();
  const stop = serveIsland(repo, port1, () => true);
  return { repo, port: port2, lock: () => { locked = true; }, 
    // A house that locks in good order flushes and shuts its Repo; one whose store already refuses only falls silent.
    goes: async (): Promise<void> => { stop(); port1.close(); if (!locked) await repo.shutdown(); } };
}

const leaving: Array<() => Promise<void> | void> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); vi.restoreAllMocks(); });

async function page() {
  for (const say of ["log", "warn", "error"] as const) vi.spyOn(console, say).mockImplementation(() => undefined);
  const store = new MemoryBackend(), seed = JSON.parse(readFileSync(path.join(GENESIS, "seed.json"), "utf8")) as LarDoc;
  let vessel = vesselOver(store);
  const floor = await vessel.repo.create<LarDoc>({ tiddlers: seed.tiddlers, blobs: seed.blobs } as LarDoc), working = await vessel.repo.create<LarDoc>(emptyLarDoc());
  await vessel.repo.flush();
  const line = movingPort();
  line.moveTo(vessel.port);
  let deliver!: (raw: unknown) => void, joined!: () => void, ctx!: IslandContext, answered: ((said: string) => void) | null = null;
  const stands = Promise.withResolvers<void>();
  runSovereignKernel({
    listen: (hear) => { deliver = hear; }, readsContent: true, onVesselJoined: (hear) => { joined = hear; },
    resolveByCid: cas,
    post: (msg: IslandToVesselMsg) => {
      if (msg.type === "ea") stands.resolve();
      if (msg.type === "fault") { answered?.(msg.error); stands.reject(new Error(msg.error)); }
      if (msg.type === "teardown:ack") answered?.("ack");
    },
  }, { onEa: async (context) => { ctx = context; }, onSignal: () => false, onHooAnu: async () => {} });
  deliver(mkManifest(WIKI, line.port as unknown as IslandMsg_Manifest["docsPort"], { wikiSlug: "notes" }, { islandUrl: floor.url, workingUrl: working.url },
    seed.blobs![ENGINE_CORE_ID]!.sha256 as string, { pluginCids: SKINS.map((title) => seed.blobs![title]!.sha256 as string) }));
  await stands.promise;
  leaving.push(async () => { line.close(); await vessel.goes(); });
  const { $tw } = ctx.tw5 as unknown as { $tw: { Tiddler: new (...f: object[]) => unknown; wiki: { addTiddler(t: unknown): void; deleteTiddler(t: string): void; getTiddlerText(t: string): string | undefined } } };
  return {
    type: (title: string, text: string): void => { $tw.wiki.addTiddler(new $tw.Tiddler({ title, text })); },
    removes: (title: string): void => { $tw.wiki.deleteTiddler(title); },
    shows: (title: string): string | undefined => $tw.wiki.getTiddlerText(title),
    owed: (): readonly string[] => ctx.owedTitles?.() ?? [],
    rested: async (...titles: string[]): Promise<boolean> => ((await ctx.titlesRested!(titles)) as { rested: boolean }).rested,
    /** The house locks: its word to this page, and what the page answers. `first`: the store refuses before the page hears. */
    locks: (first = false): Promise<string> => { if (first) vessel.lock(); return new Promise<string>((said) => { answered = said; deliver(mkTeardown()); }).finally(() => { answered = null; }); },
    gone: (): Promise<void> => vessel.goes(),
    /** She unlocks: another vessel stands over the same store, and this page joins it as `standPageIsland`'s rejoin does. */
    unlocks: (): void => { vessel = vesselOver(store); line.moveTo(vessel.port); joined(); },
    /** Another tab's hand, on the vessel that stands now. */
    elsewhere: async (title: string, text: string): Promise<void> => { const doc = await vessel.repo.find<LarDoc>(working.url); await doc.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text }, "another-tab"); }); await vessel.repo.flush(); },
    /** What the store holds, as a vessel that never met this page reads it. */
    rests: async (title: string): Promise<string | undefined> => {
      const repo = openRepo({ backend: new Proxy(store as DocumentBackend, { get: (at, key) => key === "close" ? async () => {} : typeof Reflect.get(at, key) === "function" ? (Reflect.get(at, key) as (...a: unknown[]) => unknown).bind(at) : Reflect.get(at, key) }) });
      const held = (await repo.find<LarDoc>(working.url)).doc()!.tiddlers[title];
      const record = held === undefined ? undefined : plainRecord(held as never) as { tiddler: Record<string, unknown>; meta?: { deleted?: boolean } };
      return record === undefined || record.meta?.deleted ? undefined : String(record.tiddler["text"] ?? "");
    },
  };
}
const until = (holds: () => boolean | Promise<boolean>, what: string): Promise<void> => vi.waitFor(async () => { if (!await holds()) throw new Error(`never: ${what}`); }, { timeout: 8_000, interval: 25 });

describe("a page types across a lock", () => {
  test("T1 each word rests: before the lock, in its breath, while it comes down, and while the house stands locked", async () => {
    const p = await page();
    p.type("Before", "one");
    expect(await p.rested("Before")).toBe(true);
    p.type("In its breath", "two");
    const down = p.locks();
    p.type("In the same turn", "three");
    await Promise.resolve();
    p.type("While it comes down", "four");
    const said = await down;
    await p.gone();
    p.type("While it stands locked", "five");
    expect(await p.rested("While it stands locked")).toBe(false);
    expect(p.owed(), `the page names what waits (the leaving said: ${said})`).toContain("While it stands locked");
    p.unlocks();
    for (const [title, text] of [["Before", "one"], ["In its breath", "two"], ["In the same turn", "three"], ["While it comes down", "four"], ["While it stands locked", "five"]] as const) {
      await until(async () => await p.rests(title) === text, `"${title}" rests`);
    }
    await until(() => p.owed().length === 0, "the page owes nothing");
    p.type("After", "six");
    expect(await p.rested("After")).toBe(true);
    expect(await p.rests("After")).toBe("six");
  });

  test("T2 a word the locked store refused gets named as the wiki leaves, and rests once she unlocks", async () => {
    const p = await page();
    p.type("Page", "one");
    expect(await p.rested("Page")).toBe(true);
    p.type("Page", "one, and two");
    p.type("New", "refused");
    const said = await p.locks(true);
    expect(said).toContain('"New"');
    await p.gone();
    expect([...p.owed()].sort()).toEqual(["New", "Page"]);
    expect(await p.rests("Page"), "CONTROL: the store took none of it").toBe("one");
    p.unlocks();
    await until(async () => await p.rests("New") === "refused" && await p.rests("Page") === "one, and two", "the refused words rest");
    await until(() => p.owed().length === 0, "the page owes nothing");
  });

  test("T3 another tab's word on the new vessel shows here, and neither word covers the other", async () => {
    const p = await page();
    p.type("Shared", "one\ntwo\nthree\nfour");
    expect(await p.rested("Shared")).toBe(true);
    await p.locks(); await p.gone();
    p.type("Mine", "typed while locked");
    p.unlocks();
    await p.elsewhere("Theirs", "typed in another tab");
    await until(() => p.shows("Theirs") === "typed in another tab", "the page hears the vessel that stands now");
    await until(async () => await p.rests("Mine") === "typed while locked", "my word rests");
    expect([await p.rests("Theirs"), p.shows("Mine")]).toEqual(["typed in another tab", "typed while locked"]);
  });

  test("T4 a page removed while the house stood locked stays gone, and an edit over an edit keeps the last", async () => {
    const p = await page();
    p.type("Gone", "soon"); p.type("Kept", "first");
    expect(await p.rested("Gone", "Kept")).toBe(true);
    await p.locks(); await p.gone();
    p.removes("Gone"); p.type("Kept", "second"); p.type("Kept", "third");
    expect(await p.rested("Kept")).toBe(false);
    p.unlocks();
    await until(async () => await p.rests("Kept") === "third" && await p.rests("Gone") === undefined, "the last state rests");
    await until(() => p.owed().length === 0, "the page owes nothing");
    expect([p.shows("Gone"), p.shows("Kept")]).toEqual([undefined, "third"]);
  });

  test("T5 the house locks twice before she looks up, and each word still rests", async () => {
    const p = await page();
    await p.locks(); await p.gone();
    p.type("First night", "one");
    p.unlocks();
    p.type("Between", "two");
    const said = await p.locks();
    await p.gone();
    p.type("Second night", "three");
    p.unlocks();
    for (const [title, text] of [["First night", "one"], ["Between", "two"], ["Second night", "three"]] as const) await until(async () => await p.rests(title) === text, `"${title}" rests (the second leaving said: ${said})`);
    await until(() => p.owed().length === 0, "the page owes nothing");
  });
});
