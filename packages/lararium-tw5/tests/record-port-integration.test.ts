import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { PORT_BOOT_CHUNK_BYTES, readPortIslandMsg, type PortMsg_Boot, type PortMsg_Snapshot, type PortMsg_Changes } from "@lararium/mesh/record-port";
import { realPort, ofType, open, pump, verdict } from "./record-port-real-rig.js";
import { makeBootHandoff } from "../src/glass-handoff.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { WIKI_FILTER_ENTRIES } from "../src/filter-page.js";
import { VerbTable } from "../src/verb-dispatcher.js";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerChange, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { AtomicMemoryStore } from "./atomic-memory-store.js";
import { type ReceiptCapability } from "../src/receipt.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

{
const origin = { kind: "tw-local", instanceId: "foreign" } as const;
const cidOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const blob = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value));
// An engine blob wider than one chunk, and two plugin blobs: one tiddler, and an array of tiddlers.
const engine = new Uint8Array(PORT_BOOT_CHUNK_BYTES * 2 + 17).map((_, i) => i % 251);
const plugin = blob({ title: "$:/plugins/test/one", "plugin-type": "plugin", text: "{\"tiddlers\":{}}" });
const shadows = blob([{ title: "$:/palette", text: "p" }, { title: "$:/theme", text: "t" }]);
const cas = new Map([engine, plugin, shadows].map(bytes => [cidOf(bytes), bytes]));
const bootSet = { engineCid: cidOf(engine), pluginCids: [cidOf(plugin), cidOf(shadows)] };

/**
 * The island hashes each member off-thread before it sends; the snapshot follows the last member, so its arrival ends the wait. No turn
 * count bounds it: the digest rides a thread pool a loaded host schedules late (a 200-turn bound read three members and no snapshot on a
 * CI run), and the test's own timeout bounds a snapshot that never comes.
 */
const handed = async (r: { messages: { type: string }[] }): Promise<void> => {
  while (!r.messages.some(m => m.type === "port:snapshot")) await pump();
};
async function island(extra: Record<string, unknown> = {}) {
  const r = await realPort({}, undefined, { bootSet, resolveByCid: async (cid: string) => cas.get(cid) ?? null, ...extra });
  await r.composite.put({ tiddler: { title: "Ordinary", text: "body" } }, origin);
  return r;
}

describe.skipIf(!!wikiSkip)(`the island's own arriving tiddlers reach the page${skipNote}`, () => {
  test("port-arriving-crosses: a tiddler seated by hand in the island's engine crosses with the snapshot, follows as a change, and leaves when it leaves; CONTROL: another `$:/temp` title never crosses", async () => {
    const island = await bootTestWiki();
    const r = await realPort({}, island);
    const bag = "lar:///ha.ka.ba/bags/herm", title = `$:/temp/lares/arriving/${bag}`;
    island.setTiddler({ title, bag, version: "cid-1", offers: "peer-a", list: "[[Room 4]] Hall", text: "The herm's canon has not arrived." });
    island.setTiddler({ title: "$:/temp/other", text: "the island's own" });
    await r.composite.put({ tiddler: { title: "Ordinary", text: "body" } }, origin);
    await pump();
    await r.send({ ...open }); await handed(r);
    const records = ofType(r.messages, "port:snapshot").flatMap(part => part.records);
    expect(records.map(record => record.title).sort()).toEqual([title, "Ordinary"]);
    expect(records.find(record => record.title === title)?.fields).toMatchObject({ bag, version: "cid-1", offers: "peer-a", list: "Hall [[Room 4]]", text: "The herm's canon has not arrived." });
    // One page arrives: the engine's tiddler drops it from its list, and the port says so as a change.
    island.setTiddler({ title, bag, version: "cid-1", offers: "peer-a", list: "Hall", text: "The herm's canon has not arrived." });
    await pump();
    expect(ofType(r.messages, "port:changes").at(-1)?.entries).toMatchObject([{ title, fields: { list: "Hall" } }]);
    // The bag stands whole: the tiddler leaves the engine, and the page hears it go.
    island.wiki.deleteTiddler(title);
    await pump();
    expect(ofType(r.messages, "port:changes").at(-1)?.entries).toEqual([{ title, fields: {}, deleted: true }]);
    await r.close();
  });
});

describe("port:boot ~ the island hands a booting projection its boot set ahead of the snapshot", () => {
  test("port-boot-hands-the-set-whole: every member, in boot order, chunked, verbatim, before the first snapshot chunk", async () => {
    const r = await island();
    await r.send({ ...open, boot: true }); await handed(r);
    const types = r.messages.map(m => m.type).filter(type => type === "port:boot" || type === "port:snapshot");
    expect(types.lastIndexOf("port:boot")).toBeLessThan(types.indexOf("port:snapshot"));
    const boots = ofType(r.messages, "port:boot");
    expect(boots.map(m => [m.member, m.i, m.n, m.role])).toEqual([[1, 1, 3, "engine"], [1, 2, 3, "engine"], [1, 3, 3, "engine"], [2, 1, 1, "plugin"], [3, 1, 1, "plugin"]]);
    expect(boots.every(m => m.members === 3 && m.portId === "p")).toBe(true);
    // The page's reader joins the chunks, hashes each member against the name the vessel gave, and reads the tiddlers.
    const hand = makeBootHandoff({ coreCid: bootSet.engineCid, pluginCids: bootSet.pluginCids }, "p", cidOf);
    let whole = false;
    for (const message of r.messages) { const port = readPortIslandMsg(message); if (port) whole = hand.take(port) || whole; }
    expect(whole).toBe(true);
    const inputs = hand.inputs();
    expect(inputs.coreCid).toBe(bootSet.engineCid);
    expect(cidOf(inputs.coreBytes)).toBe(bootSet.engineCid);
    expect(inputs.preloadedTiddlers.map(t => t["title"])).toEqual(["$:/plugins/test/one", "$:/palette", "$:/theme"]);
    expect(hand.records().map(record => record.title)).toEqual(["Ordinary"]);
    await r.close();
  });
  test("CONTROL: an open that asks no boot receives the snapshot alone", async () => {
    const r = await island();
    await r.send({ ...open });
    expect(r.messages.some(m => (m.type as string) === "port:boot")).toBe(false);
    expect(ofType(r.messages, "port:snapshot")).toHaveLength(1);
    await r.close();
  });
  test("port-boot-corrupt-member-never-leaves: bytes that hash to another value send nothing, and the reader names the member it never received", async () => {
    const bent = new Uint8Array(plugin); bent[0] = bent[0]! ^ 1;
    const r = await island({ resolveByCid: async (cid: string) => (cid === bootSet.pluginCids[0] ? bent : cas.get(cid) ?? null) });
    await r.send({ ...open, boot: true }); await handed(r);
    const hand = makeBootHandoff({ coreCid: bootSet.engineCid, pluginCids: bootSet.pluginCids }, "p", cidOf);
    for (const message of r.messages) { const port = readPortIslandMsg(message); if (port) hand.take(port); }
    expect(() => hand.inputs()).toThrow(`mirror-boot-member-missing:${bootSet.pluginCids[0]}`);
    await r.close();
  });
});

describe("the boot handoff's reader ~ two speakers, one check", () => {
  const chunk = (cid: string, bytes: Uint8Array, member = 1) => ({ type: "port:boot", portId: "p", cid, role: "plugin", member, members: 2, i: 1, n: 1,
    bytesBase64: Buffer.from(bytes).toString("base64") }) satisfies PortMsg_Boot;
  const snapshot = { type: "port:snapshot", portId: "p", i: 1, n: 1, records: [] } satisfies PortMsg_Snapshot;
  const names = { coreCid: cidOf(plugin), pluginCids: [cidOf(shadows)] };
  test("a member whose bytes hash to another value refuses by name", () => {
    const hand = makeBootHandoff(names, "p", cidOf);
    hand.take(chunk(names.coreCid, shadows)); hand.take(chunk(names.pluginCids[0]!, shadows, 2)); hand.take(snapshot);
    expect(() => hand.inputs()).toThrow(`mirror-boot-member-mismatch:${names.coreCid}`);
  });
  test("a member the vessel never named refuses by name", () => {
    const hand = makeBootHandoff(names, "p", cidOf);
    hand.take(chunk(names.coreCid, plugin)); hand.take(chunk(names.pluginCids[0]!, shadows, 2)); hand.take(chunk(cidOf(engine), engine, 2)); hand.take(snapshot);
    expect(() => hand.inputs()).toThrow(`mirror-boot-member-unnamed:${cidOf(engine)}`);
  });
  test("what arrives after the snapshot waits, in order, for the adaptor; another port's message never enters", () => {
    const hand = makeBootHandoff(names, "p", cidOf);
    expect(hand.take(snapshot)).toBe(true);
    const change = { type: "port:changes", portId: "p", entries: [] } satisfies PortMsg_Changes;
    hand.take(change); hand.take({ type: "port:changes", portId: "other", entries: [] });
    expect(hand.later()).toEqual([change]);
    expect(hand.later()).toEqual([]);
  });

});
}

{
/**
 * THE PORT'S `filter` ASK STAYS BOUNDED — the page inherits the same page law the daemon's `wiki-filter` verb answers
 * (`filter-page.ts`): an entry cap, a byte cap, a cursor to continue, and a malformed filter refused by name
 * (lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout #/a-lean, reds `wiki-filter-bounded` and
 * `wiki-filter-malformed-refuses-by-name`; #/anti-patterns, the unbounded filter door).
 */

type Page = { titles?: string[]; entries?: Array<{ title: string; fields: Record<string, string> }>; total: number; next: string | null; asOf: string };

describe.skipIf(wikiSkip)(`the record port's filter ask, bounded${skipNote}`, () => {
  const seeded = async () => {
    const engine = await bootTestWiki({ tiddlers: [
      ...Array.from({ length: 70 }, (_, i) => ({ title: `Entry ${String(i).padStart(3, "0")}`, tags: "entry", text: `body ${i}`, rank: String(i) })),
      { title: "$:/temp/local", tags: "entry", text: "tier-local" },
    ] });
    const r = await realPort({ faceOf: () => ({ id: "admin" }), authority: () => ({ allowed: true }) }, engine);
    await r.send(open);
    let n = 0;
    const ask = async (more: Record<string, unknown>) => {
      const message = { type: "port:ask", portId: "p", askId: `f${++n}`, kind: "filter", ...more };
      await r.send(message);
      return ofType(r.messages, "port:answer").at(-1)!;
    };
    return { engine, r, ask };
  };

  test("wiki-filter-bounded at the port: 70 titles arrive in pages under the entry cap and the cursor walks them all; CONTROL: a small answer rides whole", async () => {
    const { r, ask } = await seeded();
    try {
      const seen: string[] = [];
      let after: string | undefined;
      let pages = 0;
      for (;;) {
        const answer = await ask({ subject: "[tag[entry]sort[title]]", ...(after ? { after } : {}) });
        expect(answer.status).toBe("answered");
        const page = answer.result as Page;
        expect(page.titles!.length).toBeLessThanOrEqual(WIKI_FILTER_ENTRIES);
        expect(page.total).toBe(70);
        seen.push(...page.titles!);
        pages++;
        if (page.next === null) break;
        after = page.next;
      }
      expect(pages).toBe(3);
      expect(seen).toHaveLength(70);
      expect(new Set(seen).size).toBe(70);
      expect(seen).not.toContain("$:/temp/local");
      const small = (await ask({ subject: "[[Entry 001]]" })).result as Page;
      expect(small).toMatchObject({ titles: ["Entry 001"], total: 1, next: null });
    } finally { await r.close(); }
  });

  test("a caller's limit and byte cap narrow the page, and named fields ride as entries", async () => {
    const { r, ask } = await seeded();
    try {
      const five = (await ask({ subject: "[tag[entry]sort[title]]", limit: 5 })).result as Page;
      expect(five.titles).toHaveLength(5);
      expect(typeof five.next).toBe("string");
      const entries = (await ask({ subject: "[tag[entry]sort[title]]", fields: ["rank"], maxBytes: 200 })).result as Page;
      expect(entries.entries![0]).toEqual({ title: "Entry 000", fields: { rank: "0" } });
      expect(new TextEncoder().encode(JSON.stringify(entries.entries)).length).toBeLessThanOrEqual(200);
      expect(entries.entries!.length).toBeLessThan(WIKI_FILTER_ENTRIES);
    } finally { await r.close(); }
  });

  test("wiki-filter-malformed-refuses-by-name at the port, and a cursor the wiki moved past refuses by name; CONTROL: the sound filter answers", async () => {
    const { engine, r, ask } = await seeded();
    try {
      expect(await ask({ subject: "[tag[entry" })).toMatchObject({ status: "refused", reason: "filter-malformed" });
      const first = (await ask({ subject: "[tag[entry]sort[title]]" })).result as Page;
      engine.setTiddler({ title: "Entry 999", tags: "entry", text: "late" });
      expect(await ask({ subject: "[tag[entry]sort[title]]", after: first.next })).toMatchObject({ status: "refused", reason: "filter-cursor-stale" });
      expect(await ask({ subject: "[tag[entry]sort[title]]", after: "nonsense" })).toMatchObject({ status: "refused", reason: "filter-cursor-malformed" });
      expect((await ask({ subject: "[tag[entry]sort[title]]" })).status).toBe("answered");
    } finally { await r.close(); }
  });
  test("M1: a house function reads from canon at the port too: a Global-tagged working-layer redefinition changes nothing, and an unknown lares. operator refuses by name, direct or by indirection", async () => {
    const { engine, r, ask } = await seeded();
    try {
      engine.setTiddler({ title: "lar:///ha.ka.ba/memory/state/a", text: "" });
      engine.setTiddler({ title: "lar:///ha.ka.ba/memory/course/open.one.waits", tags: "stage/course", text: "" });
      expect(((await ask({ subject: "[lares.stage[state]]" })).result as Page).titles).toEqual(["lar:///ha.ka.ba/memory/state/a"]);
      engine.setTiddler({ title: "lar:///ha.ka.ba/memory/road/open-one", tags: "stage/road road/state/open", text: "" });
      expect(((await ask({ subject: "[lares.road[open]]" })).result as Page).titles).toEqual(["lar:///ha.ka.ba/memory/road/open-one"]);
      const open1 = ["lar:///ha.ka.ba/memory/course/open.one.waits"];
      expect(((await ask({ subject: "[lares.course[open]]" })).result as Page).titles).toEqual(open1);
      engine.setTiddler({ title: "$:/planted", tags: "$:/tags/Global", type: "text/vnd.tiddlywiki", text: "\\function lares.course(standing)\n[tag[entry]]\n\\end\n" });
      expect(((await ask({ subject: "[lares.course[open]]" })).result as Page).titles).toEqual(open1);
      expect(await ask({ subject: "[lares.nope[]]" })).toMatchObject({ status: "refused" });
      engine.setTiddler({ title: "$:/y", text: "[lares.bogus[]]" });
      expect(await ask({ subject: "[subfilter{$:/y}]" })).toMatchObject({ status: "refused" });
    } finally { await r.close(); }
  });
});

/** One carrier standing in the island's own wiki: its root, its `#/takes` and its `#/skins`, the act seated by address. */
const ECHO = "lar:///test.echo.answers";
const ECHO_SEAT = "lar:///test.echo.answers";

describe.skipIf(wikiSkip)(`the record port's call ask: the glass speaks the one call${skipNote}`, () => {
  const seated = async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: ECHO_SEAT, tags: "lar:///ha.ka.ba/lares/api", text: "! test.echo.answers ~ the echo the port's call reaches" },
      { title: `${ECHO_SEAT}#/takes`, text: "<<has entity=`arg` name=`word` params=`needs/required ~ the word echoed`>>" },
      { title: `${ECHO_SEAT}#/skins`, text: "<<has entity=`skin` name=`tw5` params=`spells/echo-word ~ the glass`>>" },
    ] });
    const ran: Array<Record<string, unknown>> = [];
    const verbs = () => {
      const table = new VerbTable();
      table.register("echo-word", async (args) => { ran.push({ ...args }); return { has: "<<~ has name=`echo` params=`said/word`>>", echoed: args["word"] }; });
      table.answer(ECHO, "echo-word");
      return table;
    };
    const r = await realPort({ faceOf: () => ({ id: "admin" }), authority: () => ({ allowed: true }), verbs }, engine);
    await r.send(open);
    let n = 0;
    const ask = async (more: Record<string, unknown>) => {
      await r.send({ type: "port:ask", portId: "p", askId: `c${++n}`, kind: "call", ...more });
      return ofType(r.messages, "port:answer").at(-1)!;
    };
    return { r, ask, ran };
  };

  test("RED: a call ask carrying {verb, params} resolves the address over the island's own stack, binds the carrier's #/takes and runs the seated verb, its answer naming the carrier; a sigil rides the same ask; CONTROL: a missing param refuses by name and runs nothing", async () => {
    const { r, ask, ran } = await seated();
    try {
      const by = await ask({ subject: ECHO, args: { word: "hi" } });
      expect(by).toMatchObject({ status: "answered", result: { echoed: "hi", carrier: { carrier: ECHO_SEAT } } });
      expect(String((by.result as Record<string, unknown>)["has"])).toContain(`carrier/${ECHO_SEAT}`);
      expect(await ask({ subject: "echo-word", args: { word: "by its spelling" } })).toMatchObject({ status: "answered", result: { echoed: "by its spelling" } });
      expect(await ask({ subject: `<<~ lares act=\`${ECHO}\` word=\`by sigil\`>>` })).toMatchObject({ status: "answered", result: { echoed: "by sigil" } });
      expect(ran).toEqual([{ word: "hi" }, { word: "by its spelling" }, { word: "by sigil" }]);
      // A refusal carries its words and its cure across the port: the glass offers the cure as the card's next press (comms-ux 12).
      expect(await ask({ subject: ECHO, args: {} })).toMatchObject({ status: "refused", reason: "param-needed", detail: expect.stringContaining("needs"), cure: expect.stringMatching(/^<<~ .*word=`<word>`.*>>$/) });
      expect(ran).toHaveLength(3);
    } finally { await r.close(); }
  });
});
}

{
const origin = { kind: "tw-local", instanceId: "foreign" } as const;

describe("browser info record tier", () => {
  test("port-info-browser-local-on-write-and-change; CONTROL: ordinary and other info titles travel", async () => {
    const r = await realPort();
    const { composite, messages, send } = r;
    await composite.put({ tiddler: { title: "$:/info/browser/seed", text: "hidden" } }, origin);
    await composite.put({ tiddler: { title: "$:/info/browser", text: "bare hidden" } }, origin);
    await composite.put({ tiddler: { title: "$:/info/other/x", text: "visible" } }, origin);
    await composite.put({ tiddler: { title: "Ordinary", text: "visible" } }, origin);
    await send({ type: "port:open", portId: "p", wikiUri: "wiki", actor: "p", width: "full", edits: true,
      maxBatchBytes: 8192 });
    const snapshot = messages.filter(message => message.type === "port:snapshot").flatMap(message => message.records);
    expect(snapshot.map(record => record.title)).not.toContain("$:/info/browser/seed");
    expect(snapshot.map(record => record.title)).not.toContain("$:/info/browser");
    expect(snapshot.map(record => record.title)).toContain("$:/info/other/x");
    expect(snapshot.map(record => record.title)).toContain("Ordinary");
    for (const title of ["$:/info/browser/x", "$:/info/browser", "$:/state", "$:/temp", "$:/status"]) {
      await send({ type: "port:write", portId: "p", records: [{ title, fields: { text: "blocked" } }] });
      expect(verdict(r)).toBe("local-title");
    }
    await composite.put({ tiddler: { title: "$:/info/browser/live", text: "hidden" } }, origin);
    await composite.put({ tiddler: { title: "$:/info/other/live", text: "visible" } }, origin);
    await pump();
    const changed = messages.filter(message => message.type === "port:changes").flatMap(message => message.entries.map(entry => entry.title));
    expect(changed).not.toContain("$:/info/browser/live");
    expect(changed).toContain("$:/info/other/live");
    await send({ type: "port:write", portId: "p", records: [{ title: "WrittenOrdinary", fields: { text: "yes" } }] });
    expect(verdict(r)).toBe("applied");
    await r.close();
  });
});
}

{
function timingLayer(synchronous: boolean): LarTiddlerStore {
  const backing = new AtomicMemoryStore("timed");
  const listeners = new Set<(change: LarTiddlerChange) => void>();
  backing.subscribe((change) => {
    const deliver = () => { for (const listener of listeners) listener(change); };
    if (synchronous) deliver();
    else setImmediate(deliver);
  });
  return new Proxy(backing, { get(target, key) {
    if (key === "notifiesSynchronously") return synchronous ? true : undefined;
    if (key === "subscribe") return (listener: (change: LarTiddlerChange) => void) => {
      listeners.add(listener); return () => { listeners.delete(listener); };
    };
    const value = Reflect.get(target, key, target) as unknown;
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
  } });
}

const write = (title: string, bag?: string) => ({ type: "port:write", portId: "p",
  records: [{ title, fields: { text: title }, ...(bag ? { bag } : {}) }] });

describe("port listener timing", () => {
  test.skipIf(!!wikiSkip)("on the herm, as on any wiki, a page saves and deletes in the working layer its faces share, and never in a personal one", async () => {
    const on = async (wikiSlug: string) => {
      const own = `lar:///ha.ka.ba/wikis/${wikiSlug}/personal`, r = await realPort({}, await bootTestWiki(), { recipe: { wikiSlug } } as never), mine = new AtomicMemoryStore(own);
      r.composite.addLayer({ bagId: own, store: mine, writable: true, defaultWritable: false });
      await r.defaultStore.put({ tiddler: { title: "House", text: "the place's word" } }, { kind: "tw-local", instanceId: "foreign" });
      await r.send(open);
      await r.send({ type: "port:write", portId: "p", records: [{ title: "Note", fields: { text: "mine" } }, { title: "House", fields: {}, tombstone: true, mode: "reveal" }] });
      const at = async (store: AtomicMemoryStore, title: string) => { const held = await store.get(title); return !held ? "none" : held.meta?.deleted ? "gone" : (held.tiddler as { text?: string }).text; };
      await pump();
      const saved = verdict(r);
      await r.send({ ...open, portId: "again", actor: "again" });
      const shown = ofType(r.messages, "port:snapshot").filter((m) => m.portId === "again").flatMap((m) => m.records.map((record) => record.title)).filter((title) => title === "Note" || title === "House");
      const read = { status: saved, own: await at(mine, "Note"), working: await at(r.defaultStore, "Note"), house: await at(r.defaultStore, "House"), shown };
      await r.close();
      return read;
    };
    for (const slug of ["herm", "garden"]) expect(await on(slug), slug).toEqual({ status: "applied", own: "none", working: "mine", house: "none", shown: ["Note"] });
  });

  test("port-late-notifying-layer: a layer that notifies late takes no family, and the family beside it lands; CONTROL: a layer that notifies in the write takes one", async () => {
    const r = await realPort();
    const late = timingLayer(false);
    r.composite.addLayer({ bagId: "late", store: late, writable: true, defaultWritable: false });
    await r.send(open);
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "WouldLand", fields: { text: "no" } }, { title: "Late", fields: { text: "no" }, bag: "late" },
    ] });
    expect(verdict(r)).toBe("late-notifying-layer");
    expect(await r.defaultStore.get("WouldLand")).not.toBeNull();
    expect(await late.get("Late")).toBeNull();
    const sync = timingLayer(true);
    r.composite.addLayer({ bagId: "sync", store: sync, writable: true, defaultWritable: false });
    await r.send(write("Sync", "sync"));
    expect(verdict(r)).toBe("applied");
    await r.close();
  });

  test("port-local-write-echoes-once: a write the store makes never re-enters as a remote change after the debounce; CONTROL: a change made on the handle outside the store arrives as crdt-remote", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const real = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "real");
    const r = await realPort();
    r.composite.addLayer({ bagId: "real", store: real, writable: true, defaultWritable: false });
    const origins: string[] = [];
    r.composite.subscribe((change) => { if (change.title === "Once" || change.title === "Remote") origins.push(`${change.title}:${change.origin.kind}${change.redelivery ? ":redelivery" : ""}`); });
    const entriesOf = (title: string) => ofType(r.messages, "port:changes").flatMap((message) => message.entries).filter((entry) => entry.title === title);
    try {
      await r.send(open);
      await r.send(write("Once", "real"));
      await new Promise((resolve) => setTimeout(resolve, 200));                       // past the provider's 40 ms debounce
      expect(entriesOf("Once")).toHaveLength(1);
      // The store's debounced wave re-reads the title under the port's own origin, marked a redelivery, and the page never sees it.
      expect(origins).toEqual(["Once:tw-local", "Once:tw-local:redelivery"]);
      (real as unknown as { handle: { change(fn: (doc: LarDoc) => void): void } }).handle.change((doc) => {
        (doc.tiddlers as Record<string, unknown>)["Remote"] = { tiddler: { title: "Remote", text: "from elsewhere" } };
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(origins.filter((entry) => entry.startsWith("Remote"))).toEqual(["Remote:crdt-remote"]);
      expect(entriesOf("Remote")).toHaveLength(1);
    } finally { await r.close(); }
  });
  test("port-other-writer-echoes-once: a write by another writer on the store (a CLI put, no port) reaches the page exactly once after the debounce; CONTROL: its debounced redelivery still reaches a composite subscriber under the writer's origin", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const real = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "real");
    const r = await realPort();
    r.composite.addLayer({ bagId: "real", store: real, writable: true, defaultWritable: false });
    const origins: string[] = [];
    r.composite.subscribe((change) => { if (change.title === "Cli") origins.push(`${change.origin.kind}${change.redelivery ? ":redelivery" : ""}`); });
    try {
      await r.send(open);
      await real.writeFamily([{ tiddler: { title: "Cli", text: "from the CLI" } }], [], { kind: "lares-verb", requestId: "x" });
      await new Promise((resolve) => setTimeout(resolve, 200));                       // past the provider's 40 ms debounce
      const entries = ofType(r.messages, "port:changes").flatMap((message) => message.entries).filter((entry) => entry.title === "Cli");
      expect(entries).toHaveLength(1);
      expect(entries[0]?.fields).toMatchObject({ text: "from the CLI" });
      expect(origins).toEqual(["lares-verb", "lares-verb:redelivery"]);
    } finally { await r.close(); }
  });
});
}

{
describe("real store commit boundary", () => {
  test.each([["its page left after the draft opened", true, undefined], ["its page was set aside", "kapae", undefined], ["its page stands (CONTROL)", false, undefined], ["the draft follows its page to a new name", true, "Moved"]] as const)("a draft taken where %s keeps its words", async (_what, leaves, moved) => {
    const r = await realPort(), page = moved ?? "Page", draft = "Draft of 'Page'", bag = "second", gone = { fields: {}, tombstone: true, mode: "reveal", from: bag };
    const second = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), bag);
    r.composite.addLayer({ bagId: bag, store: second, writable: true, defaultWritable: false });
    const write = async (...records: Array<Record<string, unknown>>): Promise<void> => {
      await r.send({ type: "port:write", portId: "p", records: records.map((record) => ({ ...record, bag })) } as never); await pump();
      expect(verdict(r)).toBe("applied");
    };
    try {
      await r.send(open);
      await write({ title: "Page", fields: { text: "first" } });
      await write({ title: draft, fields: { text: "half", "draft.of": "Page", "draft.title": "Page" } });
      if (leaves) await write(...(moved ? [{ title: moved, fields: { text: "first" } }] : []), { title: "Page", ...(leaves === "kapae" ? { fields: {}, tombstone: true, mode: leaves } : gone) });
      if (moved) await write({ title: draft, fields: { text: "half", "draft.of": moved, "draft.title": moved } });
      await write({ title: page, fields: { text: "half and whole" } }, { title: draft, ...gone });
      const now = await second.get(page), left = await second.get(draft);
      expect([now?.meta?.deleted ?? false, now?.tiddler.text, left === null || left.meta?.deleted === true]).toEqual([false, "half and whole", true]);
    } finally { await r.close(); }
  });

  test("port-real-write-boundary-drift: a real Automerge handle fault after the first layer landed refuses the second by title; CONTROL: the healthy handle takes it", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const handle = await repo.create<LarDoc>(emptyLarDoc());
    let fault = false;
    const handleWithFault = new Proxy(handle, { get(target, key) {
      if (key === "change" && fault) return () => { throw new Error("handle-unavailable"); };
      const value = Reflect.get(target, key, target) as unknown;
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    } });
    const second = new AutomergeDocStore(handleWithFault, "second");
    const r = await realPort();
    r.composite.addLayer({ bagId: "second", store: second, writable: true, defaultWritable: false });
    try {
      await r.send(open);
      let firstFires = 0;
      r.composite.subscribe((change) => { if (change.title === "First") { firstFires++; fault = true; } });
      const late = { title: "Second", fields: { text: "two" }, bag: "second" };
      await r.send({ type: "port:write", portId: "p", records: [{ title: "First", fields: { text: "one" } }, late] });
      const answer = ofType(r.messages, "port:written").at(-1)!.records;
      expect([answer.map((record) => [record.title, record.refused !== undefined]), firstFires, await second.get("Second")]).toEqual([[["First", false], ["Second", true]], 1, null]);
      fault = false;
      await r.send({ type: "port:write", portId: "p", records: [late] });
      expect([verdict(r), firstFires, (await second.get("Second"))?.tiddler.text]).toEqual(["applied", 1, "two"]);
    } finally { await r.close(); }
  });
});
}

{
type RenderBlock = { kind: string; affordances: { id: string; kind: string }[]; children: RenderBlock[] };
const buttons = (block: RenderBlock): string[] => [
  ...(block.kind === "button" ? block.affordances.filter((affordance) => affordance.kind === "click").map((affordance) => affordance.id) : []),
  ...block.children.flatMap(buttons),
];

describe.skipIf(wikiSkip)(`real TW5 retained render${skipNote}`, () => {
  test("port-real-tw5-change-stales-render: a transcluded real button refuses after wiki refresh; CONTROL: quiet invoke fires and fresh render fires", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: "Screen", type: "text/vnd.tiddlywiki", text: "{{Inner}}" },
      { title: "Inner", type: "text/vnd.tiddlywiki", text: '<$button><$action-setfield $tiddler="Fire" text="once"/>Go</$button>' },
      { title: "Fire", text: "zero" },
    ] });
    const r = await realPort({ faceOf: () => ({ id: "admin" }), authority: () => ({ allowed: true }) }, engine);
    try {
      await r.send(open);
      const render = async (askId: string) => {
        await r.send({ type: "port:ask", portId: "p", askId, kind: "render", subject: "Screen", form: "blocks" });
        const answer = ofType(r.messages, "port:answer").at(-1)!;
        expect(answer.status).toBe("answered");
        const result = answer.result as { renderCursor: string; value: RenderBlock };
        const id = buttons(result.value)[0];
        expect(id).toBeDefined();
        return { cursor: result.renderCursor, id: id! };
      };
      const invoke = async (askId: string, cursor: string, affordanceId: string) => {
        await r.send({ type: "port:ask", portId: "p", askId, kind: "invoke", renderCursor: cursor, affordanceId });
        return ofType(r.messages, "port:answer").at(-1)!;
      };
      const first = await render("render-1");
      expect((await invoke("quiet", first.cursor, first.id)).status).toBe("answered");
      expect(engine.wiki.getTiddlerText("Fire")).toBe("once");
      engine.wiki.addTiddler(new engine.$tw.Tiddler({ title: "Inner", type: "text/vnd.tiddlywiki",
        text: '<$button><$action-setfield $tiddler="Fire" text="twice"/>Go again</$button>' }));
      const stale = await invoke("stale", first.cursor, first.id);
      expect(stale).toMatchObject({ status: "refused", reason: "stale-cursor" });
      expect(engine.wiki.getTiddlerText("Fire")).toBe("once");
      const fresh = await render("render-2");
      expect((await invoke("fresh", fresh.cursor, fresh.id)).status).toBe("answered");
      expect(engine.wiki.getTiddlerText("Fire")).toBe("twice");
    } finally { await r.close(); }
  });
});
}

{
const write = () => ({ type: "port:write", portId: "p", records: [{ title: "Edited", fields: { text: "body" } }] });
/** A receipt capability whose wait the test releases: the vessel's `receipt:issued` answer, played by hand. */
function receiptRig(verdict = true) {
  let release!: () => void;
  const parked = new Promise<void>(resolve => { release = resolve; });
  const begun: Array<readonly string[] | null> = [];
  const named: string[] = [];
  const receipt = {
    begin: () => ({ done: (slots: readonly string[] | null, end?: { titles?: readonly string[] }) => {
      begun.push(slots); named.push(...(end?.titles ?? []));
      return parked.then(() => verdict);
    } }),
    held: () => parked.then(() => verdict), idle: () => parked, answer: () => false, stalledAsks: () => 0, close: () => {},
  } as unknown as ReceiptCapability;
  return { receipt, release, begun, named };
}

describe("a port write answers once its documents rest", () => {
  test("port:written waits for the receipt; CONTROL: with no receipt capability the write answers at once", async () => {
    const d = receiptRig();
    const held = await realPort({}, undefined, { receipt: d.receipt });
    await held.send({ ...open, edits: true });
    const sending = held.send(write());
    await sending;
    expect(d.begun).toHaveLength(1);                           // the write began a receipt hold in the turn of its dispatch
    expect(ofType(held.messages, "port:written")).toEqual([]);   // and its answer waits on the vessel's word
    d.release();
    await (await import("./record-port-real-rig.js")).pump();
    expect(ofType(held.messages, "port:written")).toHaveLength(1);
    await held.close();
    const plain = await realPort();
    await plain.send({ ...open, edits: true });
    await plain.send(write());
    expect(ofType(plain.messages, "port:written")).toHaveLength(1);
    await plain.close();
  });

  test("F2: a port write whose receipt the vessel refuses answers refused by name, and the next one writes afresh — CONTROL: the issued write above answers applied", async () => {
    const d = receiptRig(false);
    const held = await realPort({}, undefined, { receipt: d.receipt });
    await held.send({ ...open, edits: true });
    await held.send(write());
    expect(d.named, "the write's titles ride its hold").toEqual(["Edited"]);
    d.release();
    await (await import("./record-port-real-rig.js")).pump();
    expect(verdict(held)).toBe("receipt-refused");
    await held.send(write());
    await (await import("./record-port-real-rig.js")).pump();
    expect(d.begun.filter((slots) => slots !== null), "the next write went again and asked a second receipt").toHaveLength(2);
    await held.close();
  });
});
}
