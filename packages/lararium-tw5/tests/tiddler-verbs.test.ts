import { projectionWithheld } from "@lararium/mesh/projection-filter";
import { offerWithheldTitle } from "@lararium/mesh/canon-offer";
/**
 * TIDDLER VERBS — `wiki-filter` · `tiddler-get` · `wiki-render` · `tiddler-put` · `tiddler-delete` · `wiki-status`,
 * the tiddler door on the anchor (`recipe: "default"`, the worn face's daemon wiki), through the island's own engine.
 *
 * Each red names its entry in lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout #/a-lean, each beside a control.
 * A real engine boots here (`bootTestWiki`), so a filter, a backlink and a render answer as TiddlyWiki answers them.
 */
import { describe, test, expect } from "vitest";
import { FLOOR_CID_FIELD, SKINNY_FIELD, floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { floorEnvelopeBytes } from "@lararium/mesh/floor-envelope";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { sha256HexBytesSync, sha256HexSync } from "@lararium/mesh/crypto";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { LOAD_BILL, hermPut, loadBillBook } from "@lararium/mesh/load-bill";
import { PULAMA_BOARD, leiBoardVerb } from "@lararium/mesh/pulama-board";
import { RESTAND_PROPOSAL_TITLE, restandProposalVerb } from "@lararium/mesh/floor-pin";
import { buildEffectRecordTiddler, effectRecordUri, LARES_EFFECT_RECORD_TAG } from "@lararium/mesh/effect-record";
import { buildRetiredShellRecord, retiredShellUri, unionRetiredShell } from "@lararium/mesh/shell-leaving-record";
import { CARRIER_TYPE as CARRIER } from "@lararium/mesh/carrier-type";
import { retractsOf, tombstonesOf, type Consequence } from "@lararium/mesh/family";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { FACE_PROFILE } from "../src/memory-profile.js";
import { evaluateMeme, placeMeme, readMeme, wikiMemeSink } from "../src/place-meme.js";
import { stampCarrier, verifyBcc } from "@lararium/memetic-frame";
import {
  makeWikiFilterReactor, makeTiddlerGetReactor, makeWikiRenderReactor, makeWikiRenderOutReactor, makeTiddlerPutReactor, makeTiddlerDeleteReactor, makeTiddlerRenameReactor,
  makeWikiStatusReactor, makeWikiActionReactor, makeCarrierActReactor, lineDiff, pageFilterAnswer, WIKI_FILTER_ENTRIES, type FilterPage, type TiddlerVerbOptions,
} from "../src/tiddler-verbs.js";
import { AUDIT_ARRAY_CAP, boundOutcomeOutput } from "../src/verb-vm.js";
import { VerbTable, callDoorOf, makeCallReactor, type VerbContext, type LeaveAnswer } from "../src/verb-dispatcher.js";
import type { FaceVisits } from "@lararium/mesh/address-fold";
import { foldAddressParams, foldRenameTarget } from "@lararium/mesh/address-fold";
import { islandBookOfRecords } from "@lararium/mesh/spirit-summons";
import { TIDDLER_CALL_SEATS, calledIn, tiddlerCallSource, foldedDoorArgs, statusByAddress } from "../src/tiddler-verbs.js";
import { makeWhereReactor } from "../src/worker-data-verbs.js";
import { ORACLE_CALL_SEATS } from "../src/oracle-cast-verb.js";
import { FORGE_CALL_SEATS } from "../src/forge-ash-list-verb.js";
import { MSG_CALL_SEATS, birthHashOf, makeMsgReactor } from "../src/msg-verbs.js";
import { shrineMsgTitle } from "../src/msg-wire.js";
import { STREAM_STAGE } from "../src/msg-log.js";
import { islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { CallRefusal, IRIS_SHRINE, callFaceOf, callReaderOf, hostHandled, type CallFloor, type MacroCallParse } from "../src/modules/call.js";
import { skinLines } from "../src/affordance-read.js";
import { AFFORDANCE_TAG, SHELL_WORD_MAX, addressOfTitle } from "../src/affordance-lines.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, houseCarrier, skipNote, wikiSkip } from "./test-wiki.js";
// @ts-expect-error The observer is an ESM tool, not a TypeScript package.
import { vesselNotices } from "../../../tools/vessel-notices.mjs";
import { callPourAnswer } from "../../lares-cli/src/outbox.js";

const DAEMON = bagUri("daemon");
const CANON = bagUri("lares");
const PERSONAL = "lar:///ha.ka.ba/wikis/daemon/personal";
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const MEME = "lar:///t/x";
const memeText = (slots: readonly string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${MEME}\`>>\n` +
  `<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n` +
  slots.map((s) => `<<~ ahu slot=\`#/${s}\`>>\n\n! ${s}\n\nbody of ${s}\n\n<<~/ahu>>\n`).join("\n") +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

type Cap = VerbContext["cap"];
const writer: Cap = async (access, bag) => (bag === DAEMON || access === "read" ? { ok: true } : { ok: false, reason: "no-grant" });
const reader: Cap = async (access) => (access === "read" ? { ok: true } : { ok: false, reason: "read-only-seat" });
const stranger: Cap = async () => ({ ok: false, reason: "no-grant" });
const ctx = (cap: Cap = writer): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap });

/** The Relink offering's pinned plugin, read off the committed pack: a rig opts in with `relink`. */
const RELINK_PLUGIN = JSON.parse(readFileSync(new URL("../offerings/relink/relink-plugin.json", import.meta.url), "utf8")) as Record<string, unknown>;

/** The layers beneath each rig's wiki, so a record stamped as resting in one rests there. */
const layersOf = new WeakMap<object, CompositeStore>();

async function rig(more: { personal?: boolean; relink?: boolean; skins?: "house" | "grammar" } = {}) {
  const engine = await bootTestWiki({ ...(more.relink ? { extraPlugins: [RELINK_PLUGIN] } : {}), ...(more.skins ? { skins: more.skins } : {}), tiddlers: [
    { title: WORKING_POINTER, text: DAEMON },
    ...Array.from({ length: 12 }, (_, i) => ({
      title: `Note ${String(i + 1).padStart(2, "0")}`, type: "text/vnd.tiddlywiki", tags: "memory", priority: i % 2 ? "low" : "high",
      text: i === 0 ? "the first note" : `see [[Note 01]] and note ${i + 1}`,
    })),
    { title: "Other", text: "untagged" },
    { title: "Handover", type: "text/vnd.tiddlywiki", text: "Tonight: {{Note 01}}" },
    { title: "$:/temp/lares/secret", text: "device-local" },
  ] });
  const composite = new CompositeStore();
  composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: false });
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  if (more.personal) composite.addLayer({ bagId: PERSONAL, store: new MemoryTiddlerStore(PERSONAL), writable: true });
  // THE SHORE, IN SMALL: a store change lands what the composition resolves for its title (the topmost layer holding
  // any record, a tombstone included), as the island adaptor lands it. Each landing settles before a test reads.
  const landings: Promise<void>[] = [];
  composite.subscribe((change) => {
    landings.push((async () => {
      const top = await composite.resolveLayered(change.title);
      if (top && !top.record.meta?.deleted) engine.wiki.addTiddler({ ...(top.record.tiddler as Record<string, unknown>), "$origin-bag": top.bagId });
      else if (engine.wiki.tiddlerExists(change.title)) engine.wiki.deleteTiddler(change.title);
    })());
  });
  const landed = async (): Promise<void> => { while (landings.length > 0) await landings.shift(); };
  /** Rest wiki records in a layer's store, as a hearth holds them: the door reads which layer holds a title. */
  const hold = async (bag: string, titles: readonly string[]): Promise<void> => {
    for (const title of titles) {
      const { "$origin-bag": _bag, ...fields } = engine.wiki.getTiddler(title)!.getFieldStrings();
      await composite.storeForBag(bag)!.put({ tiddler: { ...fields, title }, meta: {} }, { kind: "lares-verb", requestId: "seed" }, { bag: bag as never });
    }
    await landed();
  };
  // A DOOR'S ONE CHANGE LANDS BEFORE ITS ANSWER LEAVES, as the island's shore lands it.
  const writeFamily = composite.writeFamily.bind(composite);
  composite.writeFamily = async (...change) => { await writeFamily(...change); await landed(); };
  layersOf.set(engine.wiki, composite);
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  return { engine, opts, composite, hold, landed };
}
const A = { recipe: "default" } as const;

test("wiki action reactor stands as a separate admitted write door", () => {
  expect(typeof makeWikiActionReactor).toBe("function");
});

describe.skipIf(wikiSkip)(`the tiddler door on the anchor${skipNote}`, () => {
  test("a hand readying a bench slot writes the landing marks", async () => {
    const r = await rig();
    const title = "lar:///ha.ka.ba/shrine/spirit/owl/hand.ready.writes#/bench/node/repo";
    const put = makeTiddlerPutReactor(r.opts);
    await put({ ...A, title, fields: { state: "ready", tree: "tree1" } }, ctx());
    expect(r.engine.wiki.getTiddler(title)!.getFieldStrings()).toMatchObject({ state: "ready", tree: "tree1", build: "landing", staged: "tree1" });
    await expect(put({ ...A, title, fields: { state: "ready", build: "0" } }, ctx())).rejects.toMatchObject({ reason: "bench-marks-required" });
    await expect(put({ ...A, title, fields: { state: "ready" }, unset: "build" }, ctx())).rejects.toMatchObject({ reason: "bench-marks-required" });
    await put({ ...A, title, fields: { state: "ready", build: "0", staged: "tree1" } }, ctx());
    expect(r.engine.wiki.getTiddler(title)!.getFieldStrings().build).toBe("0");
  });
  test("re-owing a finished stream clears placement residue in the same put, preserving needs", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const residue = ["place", "pid", "bench", "exit", "why", "refused", "doors-only", "log"];
    for (const breath of ["hum", "refused", "cut"]) {
      const title = `lar:///ha.ka.ba/shrine/spirit/owl/test.${breath}.rests`;
      r.engine.wiki.addTiddler({ title, breath, "need-shell": "yes", text: "work", ...Object.fromEntries(residue.map((key) => [key, "old"])) });
      await r.hold(DAEMON, [title]);
      await put({ ...A, title, fields: { breath: "owed" } }, ctx());
      const fields = r.engine.wiki.getTiddler(title)!.getFieldStrings();
      expect(fields.breath).toBe("owed");
      expect(fields["need-shell"]).toBe("yes");
      for (const key of residue) expect(fields[key], `${breath}: ${key}`).toBeUndefined();
    }
    const title = "lar:///ha.ka.ba/shrine/spirit/owl/still.owed.runs";
    r.engine.wiki.addTiddler({ title, breath: "owed", place: "live" });
    await r.hold(DAEMON, [title]);
    await put({ ...A, title, fields: { breath: "owed" } }, ctx());
    expect(r.engine.wiki.getTiddler(title)!.getFieldStrings().place).toBe("live");
  });
  test("colon titles stay literal and misses suggest a visible full title", async () => {
    const r = await rig({ relink: true });
    const full = "lar:///ha.ka.ba/memory/road/crest";
    r.engine.wiki.addTiddler({ title: full, text: "full" });
    r.engine.wiki.addTiddler({ title: "todo:crest", text: "literal" });
    await r.hold(DAEMON, [full, "todo:crest"]);
    const get = makeTiddlerGetReactor(r.opts);
    const del = makeTiddlerDeleteReactor(r.opts);
    const rename = makeTiddlerRenameReactor(r.opts);
    expect(await get({ ...A, title: "todo:crest" }, ctx())).toMatchObject({ title: "todo:crest", tiddler: { fields: { title: "todo:crest" } } });
    expect(await get({ ...A, title: full }, ctx())).toMatchObject({ title: full });
    expect(await get({ ...A, title: "$:/core" }, ctx())).toMatchObject({ title: "$:/core" });
    expect(await get({ ...A, title: "lar:///missing.record.title/crest" }, ctx())).toEqual({ recipe: "default", title: "lar:///missing.record.title/crest", tiddler: null, miss: { kind: "nothing-here" } });
    for (const answer of [await get({ ...A, title: "todo:road/crest" }, ctx()), await del({ ...A, title: "todo:road/crest" }, ctx()), await rename({ ...A, title: "todo:road/crest", to: "elsewhere" }, ctx())]) {
      expect(answer).toMatchObject({ title: "todo:road/crest", miss: { kind: "nothing-here", near: [full] } });
      expect(answer).not.toHaveProperty("hint");
    }
    expect(await get({ ...A, title: "todo:no-such-title" }, ctx())).toMatchObject({ title: "todo:no-such-title", tiddler: null });
    expect(await del({ ...A, title: "todo:crest" }, ctx())).toMatchObject({ decision: "removed" });
  });
  test("wiki action refuses a caller action string before any write", async () => {
    const r = await rig();
    const act = makeWikiActionReactor(r.opts);
    await expect(act({ ...A, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed", action: "<$action-setfield/>" }, ctx()))
      .rejects.toThrow(/action|parameter/);
  });

  test("wiki action invokes the floor shadow on an isolated view and lands one gated layout change", async () => {
    const r = await rig();
    const title = "$:/themes/tiddlywiki/vanilla/options/sidebarlayout";
    expect((r.engine.wiki as unknown as { getShadowSource(title: string): string }).getShadowSource("$:/core/ui/KeyboardShortcuts/change-sidebar-layout")).toBe("$:/core");
    r.engine.wiki.addTiddler({ title, text: "fixed-fluid" });
    await r.hold(DAEMON, [title]);
    const out = await makeWikiActionReactor(r.opts)({ ...A, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed" }, ctx());
    await r.landed();
    expect(out).toMatchObject({ decision: "put", title, resulting: "fluid-fixed", receipt: "r1" });
    expect(r.engine.wiki.getTiddlerText(title)).toBe("fluid-fixed");
    expect(r.engine.wiki.tiddlerExists("$:/core/ui/KeyboardShortcuts/change-sidebar-layout")).toBe(false);
  });

  test("wiki action keeps a denied or stale layout unchanged", async () => {
    const r = await rig();
    const title = "$:/themes/tiddlywiki/vanilla/options/sidebarlayout";
    r.engine.wiki.addTiddler({ title, text: "fixed-fluid" });
    await r.hold(DAEMON, [title]);
    const act = makeWikiActionReactor(r.opts);
    const ask = { ...A, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed" };
    await expect(act(ask, ctx(reader))).rejects.toThrow(/cap-denied/);
    expect(r.engine.wiki.getTiddlerText(title)).toBe("fixed-fluid");
    expect(await r.composite.storeForBag(DAEMON)!.get(title)).toMatchObject({ tiddler: { text: "fixed-fluid" } });
    expect(await act({ ...ask, expected: "fluid-fixed", resulting: "fixed-fluid" }, ctx())).toMatchObject({ decision: "conflict", observed: "fixed-fluid" });
    expect(r.engine.wiki.getTiddlerText(title)).toBe("fixed-fluid");
  });

  test("wiki action keeps the live wiki untouched when the put gate closes after native invocation", async () => {
    const r = await rig();
    const title = "$:/themes/tiddlywiki/vanilla/options/sidebarlayout";
    r.engine.wiki.addTiddler({ title, text: "fixed-fluid" });
    await r.hold(DAEMON, [title]);
    let adminAsks = 0;
    const cap: Cap = async (access) => access === "read" || ++adminAsks === 1 ? { ok: true } : { ok: false, reason: "closed" };
    await expect(makeWikiActionReactor(r.opts)({ ...A, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed" }, ctx(cap)))
      .rejects.toThrow(/cap-denied/);
    await r.landed();
    expect(r.engine.wiki.getTiddlerText(title)).toBe("fixed-fluid");
    expect((await r.composite.storeForBag(DAEMON)!.get(title))?.tiddler["text"]).toBe("fixed-fluid");
  });

  test("wiki action refuses a runtime plugin shadow of the admitted action and writes nothing", async () => {
    const r = await rig();
    const target = "$:/themes/tiddlywiki/vanilla/options/sidebarlayout";
    r.engine.wiki.addTiddler({ title: target, text: "fixed-fluid" });
    await r.hold(DAEMON, [target]);
    const plugin = { tiddlers: { "$:/core/ui/KeyboardShortcuts/change-sidebar-layout": { title: "$:/core/ui/KeyboardShortcuts/change-sidebar-layout", text: "<$action-setfield $tiddler='Other' text='x'/>" } } };
    await r.composite.storeForBag(DAEMON)!.put({ tiddler: { title: "$:/plugins/x/y", type: "application/json", "plugin-type": "plugin", text: JSON.stringify(plugin) }, meta: {} }, { kind: "lares-verb", requestId: "plug" }, { bag: DAEMON as never });
    await r.landed();
    // A runtime plugin registers as the engine registers one: read its info, then unpack its shadows.
    const live = r.engine.wiki as unknown as { readPluginInfo(titles: string[]): void; registerPluginTiddlers(type: string, titles?: string[]): void; unpackPluginTiddlers(): void; getShadowSource(t: string): string | undefined };
    live.readPluginInfo(["$:/plugins/x/y"]);
    live.registerPluginTiddlers("plugin");
    live.unpackPluginTiddlers();
    expect(live.getShadowSource("$:/core/ui/KeyboardShortcuts/change-sidebar-layout")).not.toBe("$:/core");
    await expect(makeWikiActionReactor(r.opts)({ ...A, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed" }, ctx()))
      .rejects.toThrow(/wiki-action-origin/);
    expect(r.engine.wiki.getTiddlerText(target)).toBe("fixed-fluid");
    expect(r.engine.wiki.getTiddlerText("Other")).toBe("untagged");
  });

  test("wiki action refuses names that only the prototype chain holds", async () => {
    const r = await rig();
    for (const name of ["constructor", "toString", "__proto__"])
      await expect(makeWikiActionReactor(r.opts)({ ...A, name, expected: "fixed-fluid", resulting: "fluid-fixed" }, ctx()))
        .rejects.toThrow(/wiki-action-unknown/);
  });

  test("wiki action refuses an ordinary override of the admitted floor shadow", async () => {
    const r = await rig();
    const title = "$:/core/ui/KeyboardShortcuts/change-sidebar-layout";
    r.engine.wiki.addTiddler({ title, text: "<$action-setfield $tiddler='Other' text='wrong'/>" });
    await expect(makeWikiActionReactor(r.opts)({ ...A, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed" }, ctx()))
      .rejects.toThrow(/wiki-action-origin/);
  });
  test("wiki-filter-tag: a tag filter over a seeded daemon wiki answers its titles; CONTROL: an untagged title stays out", async () => {
    const r = await rig();
    const out = await makeWikiFilterReactor(r.opts)({ ...A, filter: "[tag[memory]sort[title]]" }, ctx());
    expect(out["titles"]).toHaveLength(12);
    expect((out["titles"] as string[])[0]).toBe("Note 01");
    expect(out["titles"]).not.toContain("Other");
    expect(out).toMatchObject({ recipe: "default", total: 12, next: null });
  });

  test("wiki-filter-bounded: a cap of 5 pages a 12-title answer by its cursor; CONTROL: a small filter answers whole with next null", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    const seen: string[] = [];
    let after: string | null = null;
    let pages = 0;
    for (;;) {
      const page: Record<string, unknown> = await filter({ ...A, filter: "[tag[memory]sort[title]]", limit: 5, ...(after ? { after } : {}) }, ctx());
      expect((page["titles"] as string[]).length).toBeLessThanOrEqual(5);
      seen.push(...(page["titles"] as string[]));
      pages++;
      if (page["next"] === null) break;
      after = page["next"] as string;
    }
    expect(pages).toBe(3);
    expect(seen).toEqual(Array.from({ length: 12 }, (_, i) => `Note ${String(i + 1).padStart(2, "0")}`));
    const small = await filter({ ...A, filter: "[[Other]]" }, ctx());
    expect(small).toMatchObject({ titles: ["Other"], next: null, total: 1 });
  });

  test("wiki-filter-bounded: the byte cap cuts a page short and the cursor continues; no page outruns the outcome's array cap", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    const page = await filter({ ...A, filter: "[tag[memory]sort[title]]", fields: ["text", "priority"], maxBytes: 300 }, ctx());
    const entries = page["entries"] as Array<{ title: string; fields: Record<string, string> }>;
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.length).toBeLessThan(12);
    expect(new TextEncoder().encode(JSON.stringify(entries)).length).toBeLessThanOrEqual(300);
    expect(entries[0]).toEqual({ title: "Note 01", fields: { text: "the first note", priority: "high" } });
    expect(typeof page["next"]).toBe("string");
    expect(WIKI_FILTER_ENTRIES).toBeLessThanOrEqual(AUDIT_ARRAY_CAP);
    const wide = await filter({ ...A, filter: "[tag[memory]]", limit: 500 }, ctx());
    expect(boundOutcomeOutput(wide)["titles"]).toEqual(wide["titles"]);
  });

  test("wiki-filter-cursor-stale: a cursor from an answer the wiki moved past refuses by name; CONTROL: an unmoved wiki continues", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    const first = await filter({ ...A, filter: "[tag[memory]sort[title]]", limit: 5 }, ctx());
    await expect(filter({ ...A, filter: "[tag[memory]sort[title]]", limit: 5, after: first["next"] }, ctx())).resolves.toMatchObject({ total: 12 });
    r.engine.setTiddler({ title: "Note 00", tags: "memory", text: "arrived" });
    await expect(filter({ ...A, filter: "[tag[memory]sort[title]]", limit: 5, after: first["next"] }, ctx())).rejects.toMatchObject({ reason: "filter-cursor-stale" });
  });

  test("filter-pages-walk-whole: paging reaches every title once; CONTROL: a foreign write between pages still refuses stale", async () => {
    const r = await rig();
    const seed = Array.from({ length: 40 }, (_, i) => `Plain ${String(i + 1).padStart(2, "0")}`);
    for (const title of seed) r.engine.setTiddler({ title, text: "plain" });
    const expected = r.engine.wiki.filterTiddlers("[!is[system]!has[uri-path]sort[]]");
    expect(expected).toEqual(expect.arrayContaining(seed));
    const filter = makeWikiFilterReactor(r.opts);
    const call = (args: Record<string, unknown>): Promise<Record<string, unknown>> => filter(args, ctx());
    const PLAIN = "[!is[system]!has[uri-path]]";
    const seen: string[] = [];
    let after: string | null = null;
    let pages = 0;
    for (;;) {
      const page: Record<string, unknown> = await call({ ...A, filter: PLAIN, ...(after ? { after } : {}) });
      seen.push(...(page["titles"] as string[]));
      pages++;
      if (page["next"] === null) break;
      after = page["next"] as string;
    }
    expect(pages).toBeGreaterThan(1);
    expect([...seen].sort()).toEqual([...expected].sort());
    // CONTROL: a real write from outside the walk between pages moves the answer, and the cursor says so.
    const first = await call({ ...A, filter: PLAIN });
    r.engine.setTiddler({ title: "Plain 00", text: "arrived mid-walk" });
    await expect(call({ ...A, filter: PLAIN, after: first["next"] })).rejects.toMatchObject({ reason: "filter-cursor-stale" });
  });

  test("wiki-filter-malformed-refuses-by-name; CONTROL: the well-formed filter answers", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    await expect(filter({ ...A, filter: "[tag[memory" }, ctx())).rejects.toMatchObject({ reason: "filter-malformed" });
    await expect(filter({ ...A, filter: ":nosuchprefix[tag[memory]]" }, ctx())).rejects.toMatchObject({ reason: "filter-malformed" });
    await expect(filter({ ...A, filter: "[tag[memory]limit[1]]" }, ctx())).resolves.toMatchObject({ total: 1 });
  });

  test("the link graph through filters: links, backlinks, transcludes, backtranscludes each answer over the seeded wiki", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    const titles = async (f: string) => (await filter({ ...A, filter: f }, ctx()))["titles"] as string[];
    expect(await titles("[[Note 02]links[]]")).toEqual(["Note 01"]);
    expect((await titles("[[Note 01]backlinks[]sort[title]]"))).toEqual(Array.from({ length: 11 }, (_, i) => `Note ${String(i + 2).padStart(2, "0")}`));
    expect(await titles("[[Handover]transcludes[]]")).toEqual(["Note 01"]);
    expect(await titles("[[Note 01]backtranscludes[]]")).toEqual(["Handover"]);
    expect(await titles("[[Other]backlinks[]]")).toEqual([]);
  });

  test("live state round-trips through the door and stays out of projection and bags", async () => {
    const r = await rig();
    const title = "$:/state/lares/x";
    expect(await makeTiddlerPutReactor(r.opts)({ ...A, title, text: "open" }, ctx())).toMatchObject({ decision: "put" });
    const got = await makeTiddlerGetReactor(r.opts)({ ...A, title }, ctx());
    expect(got["tiddler"]).toMatchObject({ fields: { text: "open" } });
    expect(projectionWithheld(title)).toBe(true);
    expect(offerWithheldTitle(title)).toBe(true);
    expect(await r.composite.storeForBag(DAEMON)!.get(title)).toBeNull();
    await expect(makeTiddlerPutReactor(r.opts)({ bag: "daemon", because: "custody", title, text: "leak" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
  });

  test("a title pinned with @<sha256> reads the record when the base matches and refuses pin-mismatch naming both hashes when it differs", async () => {
    const r = await rig();
    const title = "lar:///ha.ka.ba/memory/forge/pin-note";
    await makeTiddlerPutReactor(r.opts)({ ...A, title, text: "the pinned words" }, ctx());
    const plain = await makeTiddlerGetReactor(r.opts)({ ...A, title }, ctx());
    const base = (plain["tiddler"] as { hash: string }).hash.replace(/^sha256-/, "");
    const pinned = await makeTiddlerGetReactor(r.opts)({ ...A, title: `${title}@${base}` }, ctx());
    expect(pinned["title"]).toBe(title);
    expect(pinned["tiddler"]).toMatchObject({ fields: { text: "the pinned words" } });
    const wrong = "0".repeat(64);
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: `${title}@${wrong}` }, ctx())).rejects.toMatchObject({ reason: "pin-mismatch", message: expect.stringContaining(base) });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: `${title}@${wrong}` }, ctx())).rejects.toMatchObject({ message: expect.stringContaining(wrong) });
  });

  test("a withheld title never answers a filter, a get or a render: the temp namespace stays home", async () => {
    const r = await rig();
    // The reader's view holds no such record, so an iteration never meets it; a filter that NAMES the title outright
    // still answers it as a literal, and the answer gate drops and counts it.
    const iterated = await makeWikiFilterReactor(r.opts)({ ...A, filter: "[prefix[$:/temp/lares/]]" }, ctx());
    expect(iterated).toMatchObject({ titles: [], total: 0 });
    expect(iterated["withheld"]).toBeUndefined();
    const out = await makeWikiFilterReactor(r.opts)({ ...A, filter: "[[$:/temp/lares/secret]] [[Other]]" }, ctx());
    expect(out).toMatchObject({ titles: ["Other"], total: 1, withheld: 1 });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: "$:/temp/lares/secret" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(makeWikiRenderReactor(r.opts)({ ...A, title: "$:/temp/lares/secret" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
  });

  // hand-store-titles-stay-unreachable (offer-binder kāpae read, b9969f391): the kāpae read of unstring entries trusts that no seat writes
  // under `$:/lares/hand/` (the control document's hand store wiki). The door holds that law by name, not by a header comment: a put,
  // a delete and a get at a hand store title refuse `tiddler-withheld`, so no wiki layer carries an entry a hand store reader could mistake.
  test("RED: a hand store title takes no put, no delete and answers no get through the tiddler door; CONTROL: another $:/lares/ title lands", async () => {
    const r = await rig();
    const HAND_STORE = "$:/lares/hand/lei-unstrung/" + "c".repeat(64);
    await expect(makeTiddlerPutReactor(r.opts)({ ...A, title: HAND_STORE, text: "{}" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(makeTiddlerDeleteReactor(r.opts)({ ...A, title: HAND_STORE }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: HAND_STORE }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    expect(r.engine.wiki.tiddlerExists(HAND_STORE)).toBe(false);
    expect(await makeTiddlerPutReactor(r.opts)({ ...A, title: "$:/lares/hand-store-notes", text: "a note beside, not under" }, ctx())).toMatchObject({ decision: "put" });
  });

  test("RED: an alert the house raises (`$:/temp/lares/alert/…`) reads through the one door, a get, a filter and a render alike, and takes no write; CONTROL: every other temp title still stays home", async () => {
    const r = await rig();
    const ALERT = "$:/temp/lares/alert/refused/plugin-syncadaptor/$:/plugins/x/evil";
    r.engine.wiki.addTiddler({ title: ALERT, tags: "$:/tags/Alert", text: "Plugin refused: it would stand a syncer" });
    const got = await makeTiddlerGetReactor(r.opts)({ ...A, title: ALERT }, ctx());
    expect((got["tiddler"] as { fields: Record<string, string> }).fields).toMatchObject({ title: ALERT, text: "Plugin refused: it would stand a syncer" });
    const listed = await makeWikiFilterReactor(r.opts)({ ...A, filter: "[prefix[$:/temp/lares/alert/]]" }, ctx());
    expect(listed).toMatchObject({ titles: [ALERT], total: 1 });
    expect(String((await makeWikiRenderReactor(r.opts)({ ...A, title: ALERT }, ctx()))["text"] ?? "")).toContain("would stand a syncer");
    // The alert reads and never writes: the house raises and clears it, never a door.
    await expect(makeTiddlerPutReactor(r.opts)({ ...A, title: ALERT, text: "cleared" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(makeTiddlerDeleteReactor(r.opts)({ ...A, title: ALERT }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    // CONTROL: the rest of the temp namespace stays home.
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: "$:/temp/lares/secret" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    expect((await makeWikiFilterReactor(r.opts)({ ...A, filter: "[prefix[$:/temp/lares/]]" }, ctx()))["titles"]).toEqual([ALERT]);
  });

  test("RED: a house alert carrying a secret-shaped string reads redacted through every read (get, filter, render), and only its kind's open fields leave; CONTROL: the engine keeps the alert as raised", async () => {
    const r = await rig();
    const TOKEN = "ghp_" + "Zx9".repeat(12);
    const PAT = "github_pat_" + "A1b2".repeat(8);
    const MINT = "ab".repeat(32);
    const ALERT = "$:/temp/lares/alert/engine-waiting";
    r.engine.wiki.addTiddler({ title: ALERT, tags: ["$:/tags/Alert", `tag ${TOKEN}`], text: `a fetch failed with token ${TOKEN}, ${PAT}, ticket ${MINT}, sha256:${MINT} and AKIAIOSFODNN7EXAMPLE`, detail: `retry with ${TOKEN}` });
    const fields = ((await makeTiddlerGetReactor(r.opts)({ ...A, title: ALERT }, ctx()))["tiddler"] as { fields: Record<string, unknown> }).fields;
    const said = JSON.stringify(fields);
    for (const secret of [TOKEN, PAT, ` ${MINT}`, "AKIAIOSFODNN7EXAMPLE"]) expect(said, secret).not.toContain(secret);
    expect(said, "a digest named by its scheme stands").toContain(`sha256:${MINT}`);
    expect(fields["detail"], "a field the kind does not open never leaves").toBeUndefined();
    expect(String(fields["tags"]), "a list field redacts element-wise").toContain("tag [redacted: secret-shaped]");
    expect(JSON.stringify(await makeWikiFilterReactor(r.opts)({ ...A, filter: `[[${ALERT}]get[text]]` }, ctx()))).not.toContain(TOKEN);
    expect(JSON.stringify(await makeWikiRenderReactor(r.opts)({ ...A, title: ALERT }, ctx()))).not.toContain(TOKEN);
    expect(r.engine.wiki.getTiddler(ALERT)!.fields["text"]).toContain(TOKEN);
    // A boot fault leaves as its component and one fixed line: a parse error's quoted record text never crosses the door.
    const FAULT = "$:/temp/lares/alert/boot-fault/1";
    r.engine.wiki.addTiddler({ title: FAULT, tags: "$:/tags/Alert", component: "island-boot", text: "SyntaxError: Unexpected token in JSON: {\"text\":\"a private note\"}" });
    const fault = ((await makeTiddlerGetReactor(r.opts)({ ...A, title: FAULT }, ctx()))["tiddler"] as { fields: Record<string, unknown> }).fields;
    expect(fault["component"]).toBe("island-boot");
    expect(JSON.stringify(fault)).not.toContain("a private note");
    // A refused plugin's digest leaves named by its scheme, so the strict hex rule keeps the one value a person compares.
    const DIGEST = "ef".repeat(32);
    const REFUSED = "$:/temp/lares/alert/refused/plugin-syncadaptor/$:/plugins/x/m";
    r.engine.wiki.addTiddler({ title: REFUSED, tags: "$:/tags/Alert", text: `plugin-syncadaptor: $:/plugins/x/m (sha256:${DIGEST}) would stand a syncer` });
    expect(JSON.stringify(await makeTiddlerGetReactor(r.opts)({ ...A, title: REFUSED }, ctx()))).toContain(`sha256:${DIGEST}`);
  });

  test("RED: an alert answers only a reader of the record it names: a reader without the bag reads the record cap-denied AND no alert about it; a parallel draft never opens; a dot-segment title opens nothing; the meme lens reads no alert; CONTROL: a reader with the bag reads the alert", async () => {
    const r = await rig({ personal: true });
    // The secret note rests in the personal layer; the alerts about it name it.
    await r.composite.storeForBag(PERSONAL)!.put({ tiddler: { title: "Secret note", text: "the words" }, meta: {} }, { kind: "lares-verb", requestId: "seed" }, { bag: PERSONAL as never });
    await r.landed();
    const UNSAVED = "$:/temp/lares/alert/unsaved/Secret note";
    const DRAFT = "$:/temp/lares/alert/parallel-draft/Draft of 'Secret note'";
    r.engine.wiki.addTiddler({ title: UNSAVED, tags: "$:/tags/Alert", text: "Secret note did not save" });
    r.engine.wiki.addTiddler({ title: DRAFT, tags: "$:/tags/Alert", text: "the draft's own words", "draft-text": "the draft's own words" });
    const blind: Cap = async (_access, bag) => (bag === PERSONAL ? { ok: false, reason: "no-grant" } : { ok: true });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: "Secret note" }, ctx(blind))).rejects.toThrow(/cap-denied/);
    expect(await makeTiddlerGetReactor(r.opts)({ ...A, title: UNSAVED }, ctx(blind))).toMatchObject({ tiddler: null });
    expect((await makeWikiFilterReactor(r.opts)({ ...A, filter: "[prefix[$:/temp/lares/alert/]]" }, ctx(blind)))["titles"]).toEqual([]);
    await expect(makeWikiRenderReactor(r.opts)({ ...A, title: UNSAVED }, ctx(blind))).rejects.toMatchObject({ reason: "tiddler-absent" });
    // A parallel draft holds the draft's own words: it never opens, whoever reads.
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: DRAFT }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: "$:/temp/lares/alert/unsaved/../../secret" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: UNSAVED, meme: true }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    // CONTROL: a reader of the personal layer reads the alert about its record.
    const seen = await makeTiddlerGetReactor(r.opts)({ ...A, title: UNSAVED }, ctx());
    expect((seen["tiddler"] as { fields: Record<string, string> }).fields["text"]).toBe("Secret note did not save");
    expect((await makeWikiFilterReactor(r.opts)({ ...A, filter: "[prefix[$:/temp/lares/alert/]]" }, ctx()))["titles"]).toEqual([UNSAVED]);
  });

  test("tiddler-get: a plain tiddler answers its fields (today's meme get drops them); fields-only leaves the text home", async () => {
    const r = await rig();
    const get = makeTiddlerGetReactor(r.opts);
    const whole = await get({ ...A, title: "Note 02" }, ctx());
    expect(whole).toMatchObject({ recipe: "default", title: "Note 02", tiddler: {
      fields: { title: "Note 02", tags: "memory", priority: "low", type: "text/vnd.tiddlywiki", text: "see [[Note 01]] and note 2" }, position: "plain" } });
    const t = whole["tiddler"] as { hash: string; textHash: string };
    expect(t.hash).toMatch(/^sha256-[0-9a-f]{64}$/);
    expect(t.textHash).toMatch(/^sha256-[0-9a-f]{64}$/);
    const skinny = await get({ ...A, title: "Note 02", aperture: "measure" }, ctx());
    const s = skinny["tiddler"] as { fields: Record<string, string>; hash: string; textHash: string; omitted: string[] };
    expect(s.fields).toEqual({ title: "Note 02", tags: "memory", priority: "low", type: "text/vnd.tiddlywiki" });
    expect(s.omitted).toEqual(["text"]);
    expect(s.hash, "a card keeps the record's own hash").toBe(t.hash);
    const named = await get({ ...A, title: "Note 02", fields: ["priority"] }, ctx());
    expect((named["tiddler"] as { fields: Record<string, string> }).fields).toEqual({ title: "Note 02", priority: "low" });
    expect(await get({ ...A, title: "Nowhere" }, ctx())).toMatchObject({ title: "Nowhere", tiddler: null });
  });

  test("tiddler-get slot-only: one slot of a meme answers alone and names its family; CONTROL: the root reads as a root", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const get = makeTiddlerGetReactor(r.opts);
    const slot = await get({ ...A, title: MEME, slot: "#/b" }, ctx());
    expect(slot).toMatchObject({ title: `${MEME}#/b`, tiddler: { position: "slot", family: MEME } });
    expect((slot["tiddler"] as { fields: Record<string, string> }).fields["text"]).toContain("body of b");
    expect((slot["tiddler"] as { fields: Record<string, string> }).fields["text"]).not.toContain("body of a");
    expect(await get({ ...A, title: MEME }, ctx())).toMatchObject({ tiddler: { position: "root", family: MEME } });
    expect(await get({ ...A, title: MEME, slot: "#/none" }, ctx())).toMatchObject({ title: `${MEME}#/none`, tiddler: null });
  });

  test("RED one-door-has: every answer leads with a `<<~ has …>>` line — provenance, the record's tags, the measure keys, base, a tagline — and echoes its range", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "Card", tags: "road/kind/leap [[two words]]", type: "text/vnd.tiddlywiki", description: "One read door on a gradient", text: "small" });
    const got = await makeTiddlerGetReactor(r.opts)({ ...A, title: "Card" }, ctx());
    expect(Object.keys(got)[0]).toBe("has");
    expect(got["has"]).toBe(`<<~ has name=\`Card\` params=\`recipe/default road/kind/leap [[two words]] type/text/vnd.tiddlywiki position/plain bytes/5 ~ One read door on a gradient\`>>`);
    expect(got).toMatchObject({ lens: "record", aperture: { asked: null, applied: "arc" }, next: null });
  });

  test("RED one-door-record-gradient: a record past one page answers its card with next arc; arc carries the text; a range no band reads refuses loudly", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "Big", text: "x".repeat(70_000) });
    const get = makeTiddlerGetReactor(r.opts);
    const thin = await get({ ...A, title: "Big" }, ctx());
    expect(thin).toMatchObject({ aperture: { applied: "measure" }, next: { aperture: "arc" }, tiddler: { omitted: ["text"] } });
    expect((thin["tiddler"] as { fields: Record<string, string> }).fields["text"]).toBeUndefined();
    const whole = await get({ ...A, title: "Big", aperture: "16/arc" }, ctx());
    expect((whole["tiddler"] as { fields: Record<string, string> }).fields["text"]).toHaveLength(70_000);
    expect(whole).toMatchObject({ aperture: { asked: "arc", applied: "arc" }, next: null });
    await expect(get({ ...A, title: "Big", aperture: "thin" }, ctx())).rejects.toMatchObject({ reason: "aperture-malformed" });
  });

  test("a canon record the island holds as its skinny floor header reads whole: the envelope opens by CID, verified, and no VM marker shows; a missing envelope refuses by name", async () => {
    const r = await rig();
    const entry = { tiddler: { title: "Canon", text: "the canon body", type: "text/vnd.tiddlywiki" } };
    const envelope = floorEnvelopeBytes(entry);
    const cid = floorBagOfTiddlers("lares", { Canon: entry }).cidOf("Canon")!;
    r.engine.setTiddler({ title: "Canon", type: "text/vnd.tiddlywiki", [FLOOR_CID_FIELD]: cid, [SKINNY_FIELD]: "" });
    const get = makeTiddlerGetReactor({ ...r.opts, resolveByCid: async (c) => (c === cid ? envelope : null) });
    const read = await get({ ...A, title: "Canon" }, ctx());
    const fields = (read["tiddler"] as { fields: Record<string, string> }).fields;
    expect(fields["text"]).toBe("the canon body");
    expect(fields).not.toHaveProperty(FLOOR_CID_FIELD);
    expect(fields).not.toHaveProperty(SKINNY_FIELD);
    expect(read["pointer"]).toBeUndefined();
    const none = makeTiddlerGetReactor({ ...r.opts, resolveByCid: async () => null });
    await expect(none({ ...A, title: "Canon" }, ctx())).rejects.toMatchObject({ reason: "floor-envelope-pending" });
  });

  test("RED one-door-pointer: a pointer answers its handle (the fields verbatim on the has line); resolved reads the local CAS by CID and verifies; a web2 address stays named, never fetched", async () => {
    const r = await rig();
    const body = new TextEncoder().encode("the body the handle names");
    const cid = sha256HexBytesSync(body);
    r.engine.setTiddler({ title: "Pointer", _is_skinny: "yes", textCid: cid, size: String(body.length), type: "text/plain" });
    r.engine.setTiddler({ title: "Web", _canonical_uri: "https://example.org/a.png", type: "image/png" });
    const fetched: string[] = [];
    const get = makeTiddlerGetReactor({ ...r.opts, resolveByCid: async (c) => { fetched.push(c); return c === cid ? body : null; } });
    const handle = await get({ ...A, title: "Pointer" }, ctx());
    expect(handle).toMatchObject({ aperture: { applied: "measure" }, next: { aperture: "arc" } });
    expect(handle["has"]).toContain(`textCid/${cid}`);
    expect(handle["has"]).toContain(`size/${body.length}`);
    expect(fetched).toEqual([]);
    const resolved = await get({ ...A, title: "Pointer", aperture: "arc" }, ctx());
    expect(resolved).toMatchObject({ aperture: { applied: "arc" }, tiddler: { fields: { text: "the body the handle names" } } });
    expect(await get({ ...A, title: "Pointer", aperture: "theme" }, ctx())).toMatchObject({ aperture: { asked: "theme", applied: "arc" } });
    const web = await get({ ...A, title: "Web", aperture: "arc" }, ctx());
    expect(web).toMatchObject({ aperture: { applied: "measure", why: expect.stringMatching(/never fetch/) }, next: null });
    expect(web["has"]).toContain("_canonical_uri/https://example.org/a.png");
    expect(fetched).toEqual([cid, cid]);
  });

  test("RED M2 base-from-card: a skinny answer's base names the card, so a text put against it refuses by name (naming aperture=arc); a field patch against it lands", async () => {
    const r = await rig();
    const get = makeTiddlerGetReactor(r.opts);
    const put = makeTiddlerPutReactor(r.opts);
    // A CARD'S BASE NAMES THE CARD whichever heads follow: a store that keeps history hands `card:heads:<…>` (a_kapae test); the refusal reads the prefix.
    const card = { hash: `card:heads:${"ab".repeat(32)}` };
    await expect(put({ ...A, title: "Note 04", text: "a blind rewrite", base: card.hash }, ctx())).rejects.toMatchObject({ reason: "base-from-card", message: expect.stringMatching(/aperture=arc/) });
    expect(await put({ ...A, title: "Note 04", fields: { status: "seen" }, base: card.hash }, ctx())).toMatchObject({ decision: "put" });
    // CONTROL: a fat answer's base authorizes the text write.
    const fat = (await get({ ...A, title: "Note 04" }, ctx()))["tiddler"] as { hash: string; base?: string };
    expect(fat.hash).toMatch(/^sha256-/);
    expect(await put({ ...A, title: "Note 04", text: "a read rewrite", ...(fat.base ? { base: fat.base } : {}) }, ctx())).toMatchObject({ decision: "put" });
  });

  test("filter-collapse: a meme root's entry carries the same slots and bytes the skinny get answers; a plain entry carries its bytes alone; CONTROL: no collapse leaves the entries as they were", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const filter = makeWikiFilterReactor(r.opts);
    const get = makeTiddlerGetReactor(r.opts);
    const skinny = (await get({ ...A, title: MEME, meme: true, aperture: "measure" }, ctx()))["meme"] as { bytes: number; slots: Array<{ slot: string; bytes: number; first: string | null }> };
    const out = await filter({ ...A, filter: `[[${MEME}]] [[Other]]`, collapse: true }, ctx());
    const entries = out["entries"] as Array<{ title: string; bytes: number; slots?: unknown[] }>;
    expect(entries.map((x) => x.title)).toEqual([MEME, "Other"]);
    expect(entries[0]).toMatchObject({ bytes: skinny.bytes, slots: skinny.slots });
    expect(skinny.slots.map((s) => s.slot)).toEqual(["#/a", "#/b"]);
    expect(entries[1]!.bytes).toBe(8);
    expect(entries[1]!.slots, "a plain entry carries no slots").toBeUndefined();
    const plain = await filter({ ...A, filter: `[[${MEME}]] [[Other]]` }, ctx());
    expect(plain["titles"]).toEqual([MEME, "Other"]);
    expect(plain["entries"]).toBeUndefined();
    const named = await filter({ ...A, filter: `[[${MEME}]]`, collapse: true, fields: ["description"] }, ctx());
    expect((named["entries"] as Array<Record<string, unknown>>)[0]).toMatchObject({ title: MEME, fields: {}, slots: skinny.slots });
  });

  test("filter-collapse: the page law counts the collapsed entries' bytes; a cap cuts the page short and the cursor continues", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b", "c", "d"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const filter = makeWikiFilterReactor(r.opts);
    const first = await filter({ ...A, filter: `[[${MEME}]] [tag[memory]sort[title]]`, collapse: true, maxBytes: 400 }, ctx());
    const entries = first["entries"] as Array<{ title: string }>;
    expect(entries[0]!.title).toBe(MEME);
    expect(JSON.stringify(entries).length).toBeLessThanOrEqual(400);
    expect(first["next"]).not.toBeNull();
    expect(entries.length).toBeLessThan(first["total"] as number);
    const second = await filter({ ...A, filter: `[[${MEME}]] [tag[memory]sort[title]]`, collapse: true, maxBytes: 400, after: first["next"] }, ctx());
    expect((second["entries"] as Array<{ title: string }>)[0]!.title).not.toBe(MEME);
  });

  test("filter-collapse: a first entry past the byte cap sheds its slots by name and keeps its bytes; the pages join with no title repeated or skipped", async () => {
    const r = await rig();
    const many = Array.from({ length: 24 }, (_, i) => `slot${i}`);
    expect((await placeMeme({ uri: MEME, text: memeText(many) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const filter = makeWikiFilterReactor(r.opts);
    const get = makeTiddlerGetReactor(r.opts);
    const skinny = (await get({ ...A, title: MEME, meme: true, aperture: "measure" }, ctx()))["meme"] as { bytes: number; slots: unknown[] };
    expect(skinny.slots).toHaveLength(24);
    const cap = 160;
    const first = await filter({ ...A, filter: `[[${MEME}]] [tag[memory]sort[title]]`, collapse: true, maxBytes: cap }, ctx());
    const entries = first["entries"] as Array<{ title: string; bytes?: number; slots?: unknown[]; omitted?: string[] }>;
    expect(entries[0]).toMatchObject({ title: MEME, bytes: skinny.bytes });
    expect(entries[0]!.slots).toBeUndefined();
    expect(entries[0]!.omitted).toContain("slots");
    expect(JSON.stringify(entries).length).toBeLessThanOrEqual(cap);
    const seen: string[] = entries.map((x) => x.title);
    let after = first["next"] as string | null;
    while (after) {
      const page: Record<string, unknown> = await filter({ ...A, filter: `[[${MEME}]] [tag[memory]sort[title]]`, collapse: true, maxBytes: 4096, after }, ctx());
      seen.push(...(page["entries"] as Array<{ title: string }>).map((x) => x.title));
      after = page["next"] as string | null;
    }
    const whole = await filter({ ...A, filter: `[[${MEME}]] [tag[memory]sort[title]]`, limit: 32 }, ctx());
    expect(seen).toEqual(whole["titles"]);
  });

  test("filter-collapse: a meme root whose slot records rest in an unreadable layer carries withheld on its entry, as the meme get names it; CONTROL: a readable family withholds none", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const filter = makeWikiFilterReactor(r.opts);
    const open = await filter({ ...A, filter: `[[${MEME}]]`, collapse: true }, ctx());
    expect((open["entries"] as Array<Record<string, unknown>>)[0]!["withheld"]).toBeUndefined();
    const SECRET = "lar:///ha.ka.ba/bags/secret";
    const held = r.engine.wiki.getTiddler(`${MEME}#/b`)!.getFieldStrings();
    r.engine.wiki.addTiddler({ ...held, "$origin-bag": SECRET });
    const partial: Cap = async (access, bag) => (bag === SECRET ? { ok: false, reason: "no-grant" } : access === "read" || bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const out = await filter({ ...A, filter: `[[${MEME}]]`, collapse: true }, ctx(partial));
    const entry = (out["entries"] as Array<{ withheld?: number; slots: Array<{ slot: string }> }>)[0]!;
    expect(entry.withheld).toBe(1);
    expect(entry.slots.map((x) => x.slot)).toEqual(["#/a"]);
  });

  // S5 THE LINES LENS (lar:///ha.ka.ba/memory/course/ai-surface-gestures): a sweep reads its matches in one call.
  const PROSE = "line one\nthe floor is green\nline three\nline four\nline five\nthe sky is wide\r\nline seven";
  test("S5 filter-lines: `match` carries each entry's matching lines under its full title, `matches` counting them; `context` adds the lines around each, touching windows merged; a `/regexp/` spelling reads as a regexp; CONTROL: no match leaves the entries as they were", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "Prose", text: PROSE });
    const filter = makeWikiFilterReactor(r.opts);
    const plain = await filter({ ...A, filter: "[[Prose]] [[Other]]", match: " is " }, ctx());
    expect(plain["entries"]).toEqual([
      { title: "Prose", fields: {}, lines: [{ n: 2, text: "the floor is green" }, { n: 6, text: "the sky is wide" }], matches: 2 },
      { title: "Other", fields: {}, lines: [], matches: 0 },
    ]);
    const one = await filter({ ...A, filter: "[[Prose]]", match: "/\\b(FLOOR|sky)\\b/i", context: 1 }, ctx());
    expect((one["entries"] as Array<{ lines: Array<{ n: number }> }>)[0]!.lines.map((l) => l.n)).toEqual([1, 2, 3, 5, 6, 7]);
    const two = await filter({ ...A, filter: "[[Prose]]", match: " is ", context: "2" }, ctx());
    expect((two["entries"] as Array<{ lines: Array<{ n: number }> }>)[0]!.lines.map((l) => l.n), "windows 1-4 and 4-7 merge, line 4 once").toEqual([1, 2, 3, 4, 5, 6, 7]);
    const named = await filter({ ...A, filter: "[tag[memory]sort[title]]", match: "Note 01", fields: ["priority"], limit: 3 }, ctx());
    expect((named["entries"] as Array<Record<string, unknown>>).map((x) => [x["title"], x["matches"]])).toEqual([["Note 01", 0], ["Note 02", 1], ["Note 03", 1]]);
    expect((named["entries"] as Array<Record<string, unknown>>)[0]!["fields"]).toEqual({ priority: "high" });
    const control = await filter({ ...A, filter: "[[Prose]] [[Other]]" }, ctx());
    expect(control["titles"]).toEqual(["Prose", "Other"]);
    expect(control["entries"]).toBeUndefined();
  });

  test("S5 filter-lines: a withheld title carries no entry and no lines; a record holding no text (a pointer) carries no lines; a misspelt lens refuses by name before the filter runs, naming its cure", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "Prose", text: PROSE });
    r.engine.setTiddler({ title: "Web", _canonical_uri: "https://example.org/a.png", type: "image/png" });
    const filter = makeWikiFilterReactor(r.opts);
    const out = await filter({ ...A, filter: "[[$:/temp/lares/secret]] [[Web]] [[Prose]]", match: "device" }, ctx());
    expect(out).toMatchObject({ total: 2, withheld: 1 });
    expect(out["entries"]).toEqual([{ title: "Web", fields: {} }, { title: "Prose", fields: {}, lines: [], matches: 0 }]);
    await expect(filter({ ...A, filter: "[[Prose]]", context: 1 }, ctx())).rejects.toMatchObject({ reason: "filter-context-alone", message: expect.stringMatching(/match=<words>/) });
    await expect(filter({ ...A, filter: "[[Prose]]", match: "is", context: 9 }, ctx())).rejects.toMatchObject({ reason: "filter-context-range", message: expect.stringMatching(/context=2/) });
    await expect(filter({ ...A, filter: "[[Prose]]", match: "is", context: "-1" }, ctx())).rejects.toMatchObject({ reason: "filter-context-range" });
    await expect(filter({ ...A, filter: "[[Prose]]", match: "/(/" }, ctx())).rejects.toMatchObject({ reason: "filter-match-malformed", message: expect.stringMatching(/slashes/) });
    await expect(filter({ ...A, filter: "[[Prose]]", match: "" }, ctx())).rejects.toMatchObject({ reason: "filter-match-empty" });
  });

  test("S5 filter-lines: an entry carries at most 64 lines and a line at most 512 bytes (`cut: true`), `matches` still counting all; a first entry past the page's byte cap sheds its tail lines by name and the page never overruns; the next entry rides the next page", async () => {
    const r = await rig();
    const many = Array.from({ length: 100 }, (_, i) => `the line ${i} is here`).join("\n");
    r.engine.setTiddler({ title: "Many", text: many });
    r.engine.setTiddler({ title: "Long", text: `short\n${"é is ".repeat(400)}` });
    const filter = makeWikiFilterReactor(r.opts);
    const bounded = await filter({ ...A, filter: "[[Many]] [[Long]]", match: " is " }, ctx());
    const entries = bounded["entries"] as Array<{ title: string; lines: Array<{ n: number; text: string; cut?: true }>; matches: number }>;
    expect(entries[0]!.lines).toHaveLength(64);
    expect(entries[0]!.matches).toBe(100);
    expect(entries[1]!.lines).toHaveLength(1);
    expect(entries[1]!.lines[0]).toMatchObject({ n: 2, cut: true });
    expect(new TextEncoder().encode(entries[1]!.lines[0]!.text).length).toBeLessThanOrEqual(512);
    const cap = 400;
    const first = await filter({ ...A, filter: "[[Many]] [[Long]]", match: " is ", maxBytes: cap }, ctx());
    const shed = first["entries"] as Array<{ title: string; lines: unknown[]; matches: number; omitted?: string[] }>;
    expect(shed.map((x) => x.title)).toEqual(["Many"]);
    expect(shed[0]!.omitted).toContain("lines");
    expect(shed[0]!.lines.length).toBeGreaterThan(0);
    expect(shed[0]!.matches).toBe(100);
    expect(JSON.stringify(shed).length).toBeLessThanOrEqual(cap);
    const second = await filter({ ...A, filter: "[[Many]] [[Long]]", match: " is ", after: first["next"] }, ctx());
    expect((second["entries"] as Array<{ title: string }>).map((x) => x.title)).toEqual(["Long"]);
  });

  test("RED L1: a word the lens or the grain does not read refuses by name, before anything reads", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const get = makeTiddlerGetReactor(r.opts);
    await expect(get({ ...A, title: "Note 02", after: "1.0123456789abcdef" }, ctx())).rejects.toMatchObject({ reason: "read-word-unread", message: expect.stringMatching(/after/) });
    await expect(get({ ...A, title: MEME, meme: true, fields: ["title"] }, ctx())).rejects.toMatchObject({ reason: "read-word-unread", message: expect.stringMatching(/fields/) });
    await expect(get({ ...A, title: MEME, meme: true, maxBytes: 4096 }, ctx())).rejects.toMatchObject({ reason: "read-word-unread", message: expect.stringMatching(/maxBytes/) });
    await expect(get({ ...A, title: MEME, meme: true, aperture: "measure", slot: "#/a" }, ctx())).rejects.toMatchObject({ reason: "read-word-unread", message: expect.stringMatching(/slot/) });
    // CONTROL: the words each lens reads still answer; arc beside a slot reads that one span.
    expect(await get({ ...A, title: MEME, meme: true, slot: "#/a" }, ctx())).toMatchObject({ aperture: { applied: "arc" }, meme: { slot: "#/a" } });
    expect(await get({ ...A, title: MEME, meme: true, aperture: "arc", slot: "#/a" }, ctx())).toMatchObject({ meme: { slot: "#/a", slotText: expect.stringContaining("body of a") } });
    expect(await get({ ...A, title: `${MEME}#/a`, meme: true, aperture: "arc" }, ctx())).toMatchObject({ meme: { slot: "#/a" } });
    expect(await get({ ...A, title: "Note 02", fields: ["priority"] }, ctx())).toMatchObject({ lens: "record" });
  });

  test("RED L4: the echo names the range that rode: named fields without the text read measure; with it, arc", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "Handle2", _is_skinny: "yes", textCid: "cd".repeat(32), type: "text/plain" });
    const get = makeTiddlerGetReactor(r.opts);
    expect(await get({ ...A, title: "Note 02", fields: ["priority"] }, ctx())).toMatchObject({ aperture: { applied: "measure" } });
    expect(await get({ ...A, title: "Note 02", fields: ["text"] }, ctx())).toMatchObject({ aperture: { applied: "arc" } });
    expect(await get({ ...A, title: "Handle2", fields: ["textCid"] }, ctx())).toMatchObject({ aperture: { applied: "measure" }, pointer: { body: "owed" } });
  });

  test("RED L3: a recomposition that leaves out slot children this face may not read says so (`withheld`), never a silent short carrier", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const SECRET = "lar:///ha.ka.ba/bags/secret";
    const held = r.engine.wiki.getTiddler(`${MEME}#/b`)!.getFieldStrings();
    r.engine.wiki.addTiddler({ ...held, "$origin-bag": SECRET });
    const partial: Cap = async (access, bag) => (bag === SECRET ? { ok: false, reason: "no-grant" } : access === "read" || bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const got = await makeTiddlerGetReactor(r.opts)({ ...A, title: MEME, meme: true }, ctx(partial));
    expect(got).toMatchObject({ withheld: 1, note: expect.stringMatching(/1 slot record.*withheld/) });
    expect((got["meme"] as { text: string }).text).not.toContain("body of b");
  });

  test("RED a meme whose records rest as skinny floor headers reads whole at arc, and one slot answers its own span; CONTROL: the same family held with its text reads the same bytes and the same base; a missing envelope refuses by name", async () => {
    const type = "text/memetic-wikitext+tiddlywiki";
    const root = "lar:///ha.ka.ba/lares/docs/pono/floored";
    const family = {
      [root]: { tiddler: { title: root, type, role: "a floored meme", text: "<<~ kahea ahu slot=`#/head`>>\n\n<<~ kahea ahu slot=`#/open`>>" } },
      [`${root}#/head`]: { tiddler: { title: `${root}#/head`, type, text: "the head's own words", $slot: "#/head", "$fragment-parent": root } },
      [`${root}#/open`]: { tiddler: { title: `${root}#/open`, type, text: "the open slot's own words", $slot: "#/open", "$fragment-parent": root } },
    };
    const bag = floorBagOfTiddlers("lares", family);
    const envelopes = new Map(Object.entries(family).map(([title, entry]) => [bag.cidOf(title)!, floorEnvelopeBytes(entry)]));
    const floored = await rig(), whole = await rig();
    for (const [title, { tiddler }] of Object.entries(family)) {
      whole.engine.setTiddler(tiddler);
      const { text: _text, ...header } = tiddler;
      floored.engine.setTiddler({ ...header, [FLOOR_CID_FIELD]: bag.cidOf(title)!, [SKINNY_FIELD]: "" });
    }
    type MemeRead = { title: string; meme: { text?: string; slotText?: string; canonicalHash: string } };
    const ask = (r: Awaited<ReturnType<typeof rig>>, cas: (cid: string) => Promise<Uint8Array | null>, slot?: string): Promise<MemeRead> =>
      makeTiddlerGetReactor({ ...r.opts, resolveByCid: cas })({ ...A, title: root, meme: true, aperture: "arc", ...(slot ? { slot } : {}) }, ctx()) as Promise<unknown> as Promise<MemeRead>;
    const open = async (cid: string): Promise<Uint8Array | null> => envelopes.get(cid) ?? null;
    const read = await ask(floored, open), control = await ask(whole, open);
    expect(read.meme.text).toContain("the head's own words");
    expect(read.meme.text).toContain("the open slot's own words");
    expect(read.meme).toMatchObject({ text: control.meme.text, canonicalHash: control.meme.canonicalHash });
    const slot = await ask(floored, open, "#/open");
    expect(slot.meme.slotText).toContain("the open slot's own words");
    expect(slot.meme.slotText).not.toContain("the head's own words");
    await expect(ask(floored, async () => null)).rejects.toMatchObject({ reason: "floor-envelope-pending" });
  });

  test("RED L6: resolved verifies a tagged or uppercase CID through the house verify", async () => {
    const r = await rig();
    const body = new TextEncoder().encode("tagged body");
    const hex = sha256HexBytesSync(body);
    r.engine.setTiddler({ title: "Tagged", _is_skinny: "yes", textCid: `sha256:${hex.toUpperCase()}`, type: "text/plain" });
    const get = makeTiddlerGetReactor({ ...r.opts, resolveByCid: async () => body });
    expect(await get({ ...A, title: "Tagged", aperture: "arc" }, ctx())).toMatchObject({ pointer: { body: "verified" }, tiddler: { fields: { text: "tagged body" } } });
  });

  test("RED M2b: a card's base moves no text by any path: `fields.text` and `unset text` refuse base-from-card like `text`", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const card = { hash: `card:heads:${"ab".repeat(32)}` };
    await expect(put({ ...A, title: "Note 05", fields: { text: "a blind rewrite" }, base: card.hash }, ctx())).rejects.toMatchObject({ reason: "base-from-card" });
    await expect(put({ ...A, title: "Note 05", unset: ["text"], base: card.hash }, ctx())).rejects.toMatchObject({ reason: "base-from-card" });
    // CONTROL: a field that is not the text still lands against the card.
    expect(await put({ ...A, title: "Note 05", fields: { status: "seen" }, base: card.hash }, ctx())).toMatchObject({ decision: "put" });
  });

  test("RED partial-base: a slot answer and a page short of the end hand a partial base, which a put takes within the span it read; the last page and the whole hand the bare base", async () => {
    const r = await rig();
    const big = (x: string): string => `body of ${x} ${"lorem ".repeat(5_000)}`;
    const text = memeText(["a", "b", "c"]).replace(/body of (\w)/g, (_m, x: string) => big(x));
    expect((await placeMeme({ uri: MEME, text }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const get = makeTiddlerGetReactor(r.opts);
    const slot = await get({ ...A, title: MEME, meme: true, slot: "#/a" }, ctx());
    expect((slot["meme"] as { canonicalHash: string }).canonicalHash).toMatch(/^partial:/);
    const first = await get({ ...A, title: MEME, meme: true, aperture: "arc" }, ctx());
    expect((first["meme"] as { canonicalHash: string }).canonicalHash).toMatch(/^partial:/);
    let page = first;
    while ((page["next"] as { after?: string } | null)?.after) page = await get({ ...A, title: MEME, meme: true, aperture: "arc", after: (page["next"] as { after: string }).after }, ctx());
    expect((page["meme"] as { canonicalHash: string }).canonicalHash).toMatch(/^sha256/);
  });

  test("RED arc-carries: an explicit arc or theme read of a record past the byte cap (a plugin-sized text) carries the text whole; a named max-bytes still caps", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "lar:///ha.ka.ba/lararium/plugins/lares/big", type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { a: { text: "x".repeat(400_000) } } }) });
    const get = makeTiddlerGetReactor(r.opts);
    for (const aperture of ["arc", "theme"]) {
      const got = await get({ ...A, title: "lar:///ha.ka.ba/lararium/plugins/lares/big", aperture }, ctx());
      expect(got, aperture).toMatchObject({ aperture: { asked: aperture, applied: "arc" } });
      expect(((got["tiddler"] as { fields: Record<string, string> }).fields["text"] ?? "").length, aperture).toBeGreaterThan(400_000);
    }
    const capped = await get({ ...A, title: "lar:///ha.ka.ba/lararium/plugins/lares/big", aperture: "arc", maxBytes: 4096 }, ctx());
    expect(capped).toMatchObject({ aperture: { applied: "measure" }, tiddler: { omitted: expect.arrayContaining(["text"]) } });
  });

  test("RED card-and-pointer: `aperture=measure` leaves a record's text home and names it omitted; `_is_skinny` marks a POINTER, whose card holds its handle and omits nothing", async () => {
    const r = await rig();
    r.engine.setTiddler({ title: "Handle", _is_skinny: "yes", textCid: "ab".repeat(32), type: "text/plain" });
    const get = makeTiddlerGetReactor(r.opts);
    const card = await get({ ...A, title: "Note 02", aperture: "measure" }, ctx());
    expect(card).toMatchObject({ aperture: { asked: "measure", applied: "measure" }, tiddler: { omitted: ["text"] } });
    // A record that names its body by CID answers its handle with no range named and at measure alike.
    const handle = await get({ ...A, title: "Handle" }, ctx());
    expect(handle).toMatchObject({ aperture: { asked: null, applied: "measure" } });
    const asked = await get({ ...A, title: "Handle", aperture: "measure" }, ctx());
    expect(asked).toMatchObject({ aperture: { asked: "measure", applied: "measure", why: expect.stringMatching(/handle names its body/) } });
    expect((asked["tiddler"] as { omitted?: string[] }).omitted).toBeUndefined();
  });

  test("RED one-door-meme-lens: the meme lens on a meme within a page answers the whole carrier byte for byte, sealed, with base/ on its has line", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const whole = await readMeme(MEME, wikiMemeSink(r.engine.wiki));
    const got = await makeTiddlerGetReactor(r.opts)({ ...A, title: MEME, meme: true }, ctx());
    expect(got).toMatchObject({ lens: "meme", title: MEME, aperture: { applied: "arc" }, next: null, meme: { uri: MEME, text: whole!.text, canonicalHash: whole!.canonicalHash } });
    expect(got["has"]).toMatch(new RegExp(`^<<~ has name=\`${MEME}\` params=\`recipe/default .*type/${CARRIER.replace(/[+/]/g, "\\$&")} position/root slots/2 bytes/\\d+ base/${whole!.canonicalHash}\``));
  });

  test("RED one-door-meme-gradient: past a page the meme lens answers the has-stack (root line plus one per slot); the whole grain pages on slot boundaries and the pages join to the carrier", async () => {
    const r = await rig();
    const big = (s: string): string => `body of ${s} ${"lorem ".repeat(5_000)}`;
    const text = memeText(["a", "b", "c"]).replace(/body of (\w)/g, (_m, s: string) => big(s));
    expect((await placeMeme({ uri: MEME, text }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const whole = await readMeme(MEME, wikiMemeSink(r.engine.wiki));
    const get = makeTiddlerGetReactor(r.opts);
    const stack = await get({ ...A, title: MEME, meme: true }, ctx());
    expect(stack).toMatchObject({ aperture: { applied: "measure" }, next: { aperture: "arc" } });
    expect((stack["meme"] as { text?: string }).text).toBeUndefined();
    const lines = String(stack["has"]).split("\n");
    expect(lines).toHaveLength(4);
    expect(lines.slice(1).map((l) => /name=`([^`]+)`/.exec(l)![1])).toEqual(["#/a", "#/b", "#/c"]);
    const pages: string[] = [];
    for (let page = await get({ ...A, title: MEME, meme: true, aperture: "arc" }, ctx()); ; ) {
      pages.push((page["meme"] as { text: string }).text);
      const after = (page["next"] as { after?: string } | null)?.after;
      if (!after) break;
      page = await get({ ...A, title: MEME, meme: true, aperture: "arc", after }, ctx());
    }
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join("")).toBe(whole!.text);
    expect(pages.slice(1).every((p) => p.startsWith("<<~ ahu slot="))).toBe(true);
  });

  test("RED the-title-answers-itself: under a parent that holds no meme, `#/slot` answers the tiddler that bears that title, and a title nothing bears answers none", async () => {
    const r = await rig();
    const PLAIN = "lar:///t.u.v/stream";
    r.engine.setTiddler({ title: PLAIN, text: "the parent" });
    r.engine.setTiddler({ title: `${PLAIN}#/bench/node`, text: "the bench", state: "ready" });
    const get = makeTiddlerGetReactor(r.opts);
    for (const asked of [{ title: `${PLAIN}#/bench/node` }, { title: PLAIN, slot: "#/bench/node" }]) {
      const read = await get({ ...A, ...asked, meme: true, aperture: "arc" }, ctx());
      expect(read).toMatchObject({ title: `${PLAIN}#/bench/node`, tiddler: { fields: { text: "the bench", state: "ready" } } });
    }
    expect(await get({ ...A, title: `${PLAIN}#/nowhere`, meme: true }, ctx())).toMatchObject({ title: `${PLAIN}#/nowhere`, tiddler: null });
    expect(await get({ ...A, title: PLAIN, meme: true }, ctx())).toMatchObject({ title: PLAIN, tiddler: { fields: { text: "the parent" } } });
  });

  test("RED one-door-meme-edges: a slot child recomposes from its root and points at the slot; a record that holds no meme answers itself and says so", async () => {
    const r = await rig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    const get = makeTiddlerGetReactor(r.opts);
    const slot = await get({ ...A, title: `${MEME}#/b`, meme: true }, ctx());
    expect(slot).toMatchObject({ lens: "meme", title: MEME, aperture: { applied: "arc" }, meme: { uri: MEME, slot: "#/b" } });
    // L2: a slot's span rides `slotText`, a name no JSON reader mistakes for the whole carrier (`text`).
    expect((slot["meme"] as { text?: string }).text).toBeUndefined();
    expect((slot["meme"] as { slotText: string }).slotText).toMatch(/^<<~ ahu slot=`#\/b`>>[\s\S]*body of b[\s\S]*<<~\/ahu>>\n$/);
    expect((slot["meme"] as { slotText: string }).slotText).not.toContain("body of a");
    const named = await get({ ...A, title: MEME, meme: true, slot: "#/a" }, ctx());
    expect((named["meme"] as { slotText: string }).slotText).toContain("body of a");
    await expect(get({ ...A, title: MEME, meme: true, slot: "#/none" }, ctx())).rejects.toMatchObject({ reason: "slot-missing" });
    const plain = await get({ ...A, title: "Note 02", meme: true }, ctx());
    expect(plain).toMatchObject({ lens: "record", note: expect.stringMatching(/holds no meme/), tiddler: { fields: { text: "see [[Note 01]] and note 2" } } });
    expect(String(plain["has"])).toMatch(/^<<~ has name=`Note 02`/);
  });

  test("wiki-render-transclusion: a transcluding tiddler renders its transcluded text; CONTROL: a plain tiddler renders its own", async () => {
    const r = await rig();
    const render = makeWikiRenderReactor(r.opts);
    expect(await render({ ...A, title: "Handover" }, ctx())).toMatchObject({ title: "Handover", form: "text", text: "Tonight: the first note", truncated: false, next: null });
    expect((await render({ ...A, title: "Note 01" }, ctx()))["text"]).toBe("the first note");
    const html = await render({ ...A, title: "Handover", form: "html" }, ctx());
    expect(html["text"]).toBe("<p>Tonight: the first note</p>");
    r.engine.setTiddler({ title: "Headed", type: "text/vnd.tiddlywiki", text: "! A heading\n\nA paragraph." });
    expect((await render({ ...A, title: "Headed", form: "html" }, ctx()))["text"]).toBe('<h1 class="">A heading</h1><p>A paragraph.</p>');
  });

  test("wiki-render: a wikitext span renders through the same engine, and the byte cap truncates with a cursor", async () => {
    const r = await rig();
    const render = makeWikiRenderReactor(r.opts);
    expect((await render({ ...A, text: "''bold'' {{Note 01}} <$count filter='[tag[memory]]'/>", form: "html" }, ctx()))["text"]).toMatch(/<strong>bold<\/strong> the first note 12/);
    const cut = await render({ ...A, text: "abcdefghij".repeat(10), maxBytes: 30 }, ctx());
    expect(cut).toMatchObject({ truncated: true, bytes: 100 });
    expect((cut["text"] as string).length).toBe(30);
    const rest = await render({ ...A, text: "abcdefghij".repeat(10), maxBytes: 300, after: cut["next"] }, ctx());
    expect(rest).toMatchObject({ truncated: false, next: null });
    expect(`${cut["text"]}${rest["text"]}`).toBe("abcdefghij".repeat(10));
    await expect(render({ ...A }, ctx())).rejects.toThrow(/title.*text/);
    await expect(render({ ...A, title: "Nowhere" }, ctx())).rejects.toMatchObject({ reason: "tiddler-absent" });
  });

  test("tiddler-put field patch: a field and a tag land and the text's hash stays unmoved; CONTROL: a text put moves it and keeps the fields", async () => {
    const r = await rig();
    const get = makeTiddlerGetReactor(r.opts);
    const put = makeTiddlerPutReactor(r.opts);
    const before = (await get({ ...A, title: "Note 03" }, ctx()))["tiddler"] as { hash: string; textHash: string };
    const receipt = await put({ ...A, title: "Note 03", fields: { status: "done" }, tagsAdd: "reviewed [[two words]]", tagsRemove: "memory", base: before.hash }, ctx());
    expect(receipt).toMatchObject({ recipe: "default", title: "Note 03", decision: "put", bag: DAEMON, created: false, textHash: before.textHash });
    expect([...(receipt["changed"] as string[])].sort()).toEqual(["status", "tags"]);
    const after = (await get({ ...A, title: "Note 03" }, ctx()))["tiddler"] as { fields: Record<string, string>; hash: string; textHash: string };
    expect(after.fields).toMatchObject({ status: "done", tags: "reviewed [[two words]]", priority: "high", text: "see [[Note 01]] and note 3" });
    expect(after.textHash).toBe(before.textHash);
    expect(after.hash).not.toBe(before.hash);
    expect(after.hash).toBe(receipt["hash"]);
    const texted = await put({ ...A, title: "Note 03", text: "rewritten", unset: ["priority"] }, ctx());
    expect(texted["textHash"]).not.toBe(before.textHash);
    expect(((await get({ ...A, title: "Note 03" }, ctx()))["tiddler"] as { fields: Record<string, string> }).fields)
      .toEqual({ title: "Note 03", type: "text/vnd.tiddlywiki", tags: "reviewed [[two words]]", status: "done", text: "rewritten" });
    expect(await put({ ...A, title: "Note 03", fields: { status: "done" } }, ctx())).toMatchObject({ decision: "noop", changed: [] });
    // An unset parts its names on spaces as on commas: a space list removes each field, never answering a silent noop.
    await put({ ...A, title: "Note 03", fields: { catma: "1", hooili: "2", keep: "3" } }, ctx());
    expect(await put({ ...A, title: "Note 03", unset: "catma hooili" }, ctx())).toMatchObject({ decision: "put" });
    expect(await put({ ...A, title: "Note 03", fields: { lahi: "1", hope: "2" } }, ctx())).toMatchObject({ decision: "put" });
    expect(await put({ ...A, title: "Note 03", unset: ["lahi hope"] }, ctx())).toMatchObject({ decision: "put" });
    const unset = ((await get({ ...A, title: "Note 03" }, ctx()))["tiddler"] as { fields: Record<string, string> }).fields;
    expect([unset["catma"], unset["hooili"], unset["lahi"], unset["hope"], unset["keep"]]).toEqual([undefined, undefined, undefined, undefined, "3"]);
  });

  test("tiddler-door-plain-roundtrip: a new wikitext tiddler with tags and a custom field reads back as put", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const made = await put({ ...A, title: "Room 4", create: true, text: "bed by the window", fields: { type: "text/vnd.tiddlywiki", tags: "room [[night shift]]", todo: "open" } }, ctx());
    expect(made).toMatchObject({ decision: "put", created: true });
    expect(((await makeTiddlerGetReactor(r.opts)({ ...A, title: "Room 4" }, ctx()))["tiddler"] as { fields: Record<string, string> }).fields)
      .toEqual({ title: "Room 4", type: "text/vnd.tiddlywiki", tags: "room [[night shift]]", todo: "open", text: "bed by the window" });
    expect(await put({ ...A, title: "Room 4", create: true, text: "again" }, ctx())).toMatchObject({ decision: "exists", hash: made["hash"] });
    expect(r.engine.wiki.getTiddlerText("Room 4")).toBe("bed by the window");
  });

  test("a put another face left names its sender in the writer field, an append included (leftBy)", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    await put({ ...A, title: "Left page", create: true, text: "first", leftBy: "steward" }, ctx());
    expect(r.engine.wiki.getTiddler("Left page")!.fields["modifier"]).toBe("steward");
    await put({ ...A, title: "Left page", append: "second", leftBy: "scribe" }, ctx());
    expect(r.engine.wiki.getTiddlerText("Left page")).toBe("first\nsecond");
    expect(r.engine.wiki.getTiddler("Left page")!.fields["modifier"]).toBe("scribe");
    await put({ ...A, title: "Plain page", create: true, text: "no sender" }, ctx());
    expect(r.engine.wiki.getTiddler("Plain page")!.fields["modifier"]).toBeUndefined();
  });

  test("an append lands at the end with one joining newline, leads with its has line, and refuses a base, a text, a field patch or a missing title", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    await expect(put({ ...A, title: "Ledger", append: "one" }, ctx())).rejects.toMatchObject({ reason: "append-target-missing" });
    expect(r.engine.wiki.tiddlerExists("Ledger")).toBe(false);
    expect(await put({ ...A, title: "Ledger", append: "one", create: true }, ctx())).toMatchObject({ decision: "put", created: true });
    expect(r.engine.wiki.getTiddlerText("Ledger")).toBe("one");
    const receipt = await put({ ...A, title: "Ledger", append: "two\n" }, ctx());
    expect(String(receipt["has"])).toMatch(/^<<~ has name=`Ledger` params=`.*decision\/put hash\//);
    expect(Object.keys(receipt)[0]).toBe("has");
    await put({ ...A, title: "Ledger", append: "three", tagsAdd: "dated" }, ctx());
    expect(r.engine.wiki.getTiddlerText("Ledger")).toBe("one\ntwo\nthree");
    expect(r.engine.wiki.getTiddler("Ledger")!.fields["tags"]).toEqual(["dated"]);
    for (const crossed of [{ text: "x" }, { base: String(receipt["hash"]) }, { fields: { kind: "x" } }]) {
      await expect(put({ ...A, title: "Ledger", append: "four", ...crossed }, ctx())).rejects.toMatchObject({ reason: "append-alone" });
    }
    expect(r.engine.wiki.getTiddlerText("Ledger")).toBe("one\ntwo\nthree");
  });

  // S4, REPLACE IN PLACE (lar:///ha.ka.ba/memory/course/ai-surface-gestures #/stories): one exact span changes, the
  // rest of the text never crosses the wire, and the write rides the one put law (base, swap, family split).
  test("a replace changes one exact span: it refuses a span that occurs 0 or 2+ times by name with the count and the read that cures it, rides the base guard, and lands nothing on a refusal", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    await expect(put({ ...A, title: "Errata", replace: "cat", with: "dog" }, ctx())).rejects.toMatchObject({ reason: "replace-target-missing" });
    await put({ ...A, title: "Errata", create: true, text: "the cat sat on the mat; the cat ran" }, ctx());
    const ambiguous = put({ ...A, title: "Errata", replace: "the cat", with: "a dog" }, ctx());
    await expect(ambiguous).rejects.toMatchObject({ reason: "replace-ambiguous" });
    await expect(ambiguous).rejects.toThrow(/occurs 2 times.*lares get title="Errata"`/);
    // Overlaps count: `aa` in `aaa` reads twice, so the door never guesses which.
    await put({ ...A, title: "Overlap", create: true, text: "aaa" }, ctx());
    await expect(put({ ...A, title: "Overlap", replace: "aa", with: "b" }, ctx())).rejects.toMatchObject({ reason: "replace-ambiguous" });
    const absent = put({ ...A, title: "Errata", replace: "a bird", with: "a dog" }, ctx());
    await expect(absent).rejects.toMatchObject({ reason: "replace-absent" });
    await expect(absent).rejects.toThrow(/occurs 0 times/);
    expect(r.engine.wiki.getTiddlerText("Errata")).toBe("the cat sat on the mat; the cat ran");
    // A replace reads the live text and lands the one span, a tag patch beside it.
    const landed = await put({ ...A, title: "Errata", replace: "sat on the mat", with: "slept", tagsAdd: "trued" }, ctx());
    expect(landed).toMatchObject({ decision: "put", created: false, replaced: { span: 14, with: 5 } });
    expect([...(landed["changed"] as string[])].sort()).toEqual(["tags", "text"]);
    expect(r.engine.wiki.getTiddlerText("Errata")).toBe("the cat slept; the cat ran");
    // An empty `with` removes the span; a whitespace span counts as it rides, never trimmed.
    await put({ ...A, title: "Errata", replace: "; the cat ran", with: "" }, ctx());
    expect(r.engine.wiki.getTiddlerText("Errata")).toBe("the cat slept");
    await expect(put({ ...A, title: "Errata", replace: " ", with: "_" }, ctx())).rejects.toMatchObject({ reason: "replace-ambiguous" });
  });

  test("a replace names its span and its words alone: another text source, a cut or create beside it refuses `replace-alone`; a missing span or `with` refuses by name", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    await put({ ...A, title: "Errata", create: true, text: "one two" }, ctx());
    for (const crossed of [{ text: "x" }, { append: "x" }, { create: true }, { cut: ["#/a"] }, { fields: { text: "x" } }, { unset: ["text"] }]) {
      await expect(put({ ...A, title: "Errata", replace: "one", with: "1", ...crossed }, ctx())).rejects.toMatchObject({ reason: "replace-alone" });
    }
    await expect(put({ ...A, title: "Errata", replace: "one" }, ctx())).rejects.toMatchObject({ reason: "replace-with-missing" });
    await expect(put({ ...A, title: "Errata", with: "1" }, ctx())).rejects.toMatchObject({ reason: "replace-span-missing" });
    await expect(put({ ...A, title: "Errata", replace: "", with: "1" }, ctx())).rejects.toMatchObject({ reason: "replace-span-missing" });
    expect(r.engine.wiki.getTiddlerText("Errata")).toBe("one two");
    // CONTROL: a field patch beside the replace rides, as beside any text put.
    expect(await put({ ...A, title: "Errata", replace: "one", with: "1", fields: { status: "trued" } }, ctx())).toMatchObject({ decision: "put" });
    expect(r.engine.wiki.getTiddler("Errata")!.fields).toMatchObject({ text: "1 two", status: "trued" });
  });

  test("concurrent appends retain both texts", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const get = makeTiddlerGetReactor(r.opts);
    for (let i = 0; i < 20; i++) {
      const title = `Append race ${i}`;
      await put({ ...A, title, create: true, text: "start" }, ctx());
      const receipts = await Promise.all(["first", "second"].map(append => put({ ...A, title, append }, ctx())));
      expect(receipts.map(x => x["decision"])).toEqual(["put", "put"]);
      const text = r.engine.wiki.getTiddlerText(title);
      expect(["start\nfirst\nsecond", "start\nsecond\nfirst"]).toContain(text);
      // The order the record took: the receipt that names the standing hash landed last, and its words close the text.
      const live = ((await get({ ...A, title }, ctx()))["tiddler"] as { hash: string }).hash;
      const last = receipts.findIndex(x => x["hash"] === live);
      expect(last).toBeGreaterThanOrEqual(0);
      expect(text!.endsWith(["first", "second"][last]!)).toBe(true);
    }
  });

  test("tiddler-put base: a base that names no heads this layer holds reads as no base: the write lands and its answer says so", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const old = await put({ ...A, title: "Note 04", fields: { status: "done" }, base: "sha256-" + "0".repeat(64) }, ctx());
    expect(old).toMatchObject({ decision: "put", note: expect.stringMatching(/names no heads/) });
    expect(r.engine.wiki.getTiddler("Note 04")?.fields["status"]).toBe("done");
  });

  test("tiddler-put fences: the face's write cap decides, a family member's text lands through the three-way gate inside the put, a title that stays home refuses by name", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    const put = makeTiddlerPutReactor(r.opts);
    await expect(put({ ...A, title: "Note 05", fields: { status: "x" } }, ctx(reader))).rejects.toThrow(/cap-denied: admin on .*daemon/);
    expect(await put({ ...A, title: MEME, fields: { status: "ripe" }, tagsAdd: "memory" }, ctx())).toMatchObject({ decision: "put", position: "root" });
    // A FAMILY READS AS TIDDLERS: a text put on a slot, then on the root, lands as the family; the carrier reads back whole and
    // sealed, and a slot the root's new text no longer calls leaves by the consequence the answer names.
    const sink = wikiMemeSink(r.engine.wiki);
    const coherent = async (): Promise<string> => {
      const now = (await readMeme(MEME, sink))!;
      expect(verifyBcc(now.text)).toMatch(/^(ok|head-unbound)$/);
      expect(await evaluateMeme({ uri: MEME, text: now.text, baseHash: now.canonicalHash }, sink)).toMatchObject({ decision: "noop", grade: "clean" });
      return now.text;
    };
    const slot = await put({ ...A, title: `${MEME}#/a`, text: "a slot's new words" }, ctx());
    expect(slot).toMatchObject({ decision: "put", position: "slot", family: MEME, created: false, landed: expect.arrayContaining([`${MEME}#/a`]) });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("a slot's new words");
    expect(slot["canonicalHash"]).toBe((await readMeme(MEME, sink))!.canonicalHash);
    expect(await coherent()).toContain("a slot's new words");
    // ABSENCE NEVER DELETES: a root text that names no slot keeps the slot standing, folded behind its `kahea` call.
    const root = await put({ ...A, title: MEME, text: "bare" }, ctx());
    expect(root).toMatchObject({ decision: "put", position: "root", kept: [`${MEME}#/a`], tombstoned: [] });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("a slot's new words");
    expect(r.engine.wiki.getTiddlerText(MEME)).toContain("bare");
    expect(r.engine.wiki.getTiddlerText(MEME)).toContain("<<~ kahea ahu slot=`#/a`>>");
    expect(r.engine.wiki.getTiddler(MEME)?.fields["status"]).toBe("ripe");
    expect(root["canonicalHash"]).toBe((await readMeme(MEME, sink))!.canonicalHash);
    const folded = await coherent();
    expect(folded).toContain("bare");
    expect(folded).toContain("a slot's new words");
    // A FOLDED HAND-BACK keeps too: the root's own text, call and all, put back changed lands with nothing kept or cut.
    const handBack = await put({ ...A, title: MEME, text: "bare, trued\n\n<<~ kahea ahu slot=`#/a`>>" }, ctx());
    expect(handBack).toMatchObject({ decision: "put", kept: [], tombstoned: [] });
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(true);
    // A SLOT LEAVES BY NAME ALONE: a cut that names no standing omitted slot refuses and moves nothing; the cut that names
    // `#/a` takes its call out of the root's text and tombstones it.
    await expect(put({ ...A, title: MEME, cut: ["#/nope"] }, ctx())).rejects.toMatchObject({ reason: "cut-not-omitted" });
    await expect(put({ ...A, title: MEME, cut: ["a"] }, ctx())).rejects.toMatchObject({ reason: "cut-malformed" });
    await expect(put({ ...A, title: "Note 05", cut: ["#/a"] }, ctx())).rejects.toMatchObject({ reason: "cut-not-omitted" });
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(true);
    const cut = await put({ ...A, title: MEME, cut: ["#/a"] }, ctx());
    expect(cut).toMatchObject({ decision: "put", position: "root", kept: [], tombstoned: expect.arrayContaining([`${MEME}#/a`]) });
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(false);
    expect(r.engine.wiki.getTiddlerText(MEME)).not.toContain("kahea");
    const whole = await coherent();
    expect(whole).toContain("bare, trued");
    expect(whole).not.toContain("a slot's new words");
    // A WHOLE CARRIER ON THE ROOT speaks for the family: the same put re-splits it; a stale carrier base answers conflict.
    expect(await put({ ...A, title: MEME, text: memeText(["a", "b"]), base: "sha256:" + "0".repeat(64) }, ctx())).toMatchObject({ decision: "conflict" });
    expect(await put({ ...A, title: MEME, text: memeText(["a", "b"]), base: cut["canonicalHash"] as string }, ctx())).toMatchObject({ decision: "put", landed: expect.arrayContaining([`${MEME}#/a`, `${MEME}#/b`]) });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/b`)).toContain("body of b");
    await coherent();
    // A whole carrier that omits a standing slot keeps it as well; the same carrier with the cut named drops it.
    expect(await put({ ...A, title: MEME, text: memeText(["a"]) }, ctx())).toMatchObject({ decision: "put", kept: [`${MEME}#/b`], tombstoned: [] });
    expect((await coherent())).toContain("body of b");
    expect(await put({ ...A, title: MEME, text: memeText(["a"]), cut: ["#/b"] }, ctx())).toMatchObject({ decision: "put", kept: [], tombstoned: expect.arrayContaining([`${MEME}#/b`]) });
    expect((await coherent())).not.toContain("body of b");
    await expect(put({ ...A, title: "$:/temp/lares/secret", text: "y" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(put({ ...A, title: "lar:///ha.ka.ba/memory/Feedback/x", text: "y" }, ctx())).rejects.toMatchObject({ reason: "stage-path-shape" });
    expect(await put({ ...A, title: "lar:///ha.ka.ba/memory/feedback/x", text: "y" }, ctx())).toMatchObject({ decision: "put" });
  });

  test("RED (#428 F1): a full-shape effect record forged through the tiddler door refuses `effect-ledger-house-only`; nothing lands, and no delete reaches a ledger entry", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const forged = effectRecordUri(DAEMON, "forged");
    const shape = { tags: LARES_EFFECT_RECORD_TAG, "event-id": "forged", "request-id": "r1", bag: DAEMON, actor: "lares", timestamp: "2026-11-21T00:00:00.000Z", "action-verb": "ADD", "archival-verb": "accession" };
    for (const asker of [undefined, "seat", "cli"] as const) {
      await expect(put({ ...A, title: forged, fields: shape, text: "my words, dressed as audit" }, { ...ctx(), ...(asker ? { asker } : {}) })).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
    }
    expect(await r.composite.storeForBag(DAEMON)!.get(forged)).toBeNull();
    await r.composite.storeForBag(DAEMON)!.put(buildEffectRecordTiddler({ eventId: "real", archivalVerb: "accession", actionVerb: "ADD", requestId: "r0", bag: DAEMON, actor: "lares", timestamp: "2026-11-21T00:00:00.000Z" }), { kind: "lares-verb", requestId: "r0" });
    await r.landed();
    await expect(makeTiddlerDeleteReactor(r.opts)({ ...A, title: effectRecordUri(DAEMON, "real") }, ctx())).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
    expect(await r.composite.storeForBag(DAEMON)!.get(effectRecordUri(DAEMON, "real"))).not.toBeNull();
  });

  test("RED (the record of leaving stays): the tiddler door neither writes nor deletes a shell's record of leaving, for any asker", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const title = retiredShellUri("elyncia-referee");
    for (const asker of [undefined, "seat", "cli"] as const) {
      await expect(put({ ...A, title, text: "{}", fields: { type: "application/json" } }, { ...ctx(), ...(asker ? { asker } : {}) })).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
    }
    expect(await r.composite.storeForBag(DAEMON)!.get(title)).toBeNull();
    const rec = buildRetiredShellRecord(unionRetiredShell("elyncia-referee", null, [], { face: "0xface", realmId: null, forced: false, authored: 0, carried: [] }));
    await r.composite.storeForBag(DAEMON)!.put(rec, { kind: "lares-verb", requestId: "retire-wiki" });
    await r.landed();
    await expect(makeTiddlerDeleteReactor(r.opts)({ ...A, title }, ctx())).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
    expect(await r.composite.storeForBag(DAEMON)!.get(title)).not.toBeNull();
  });

  test("a seat lands StartupAction, module-type and Layout records", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const seat: VerbContext = { ...ctx(), asker: "seat" };
    for (const shape of [
      { title: "Seat startup", tagsAdd: "$:/tags/StartupAction" },
      { title: "Seat module", fields: { "module-type": "startup" } },
      { title: "Seat layout", tagsAdd: "$:/tags/Layout" },
    ]) {
      expect(await put({ ...A, ...shape }, seat)).toMatchObject({ decision: "put" });
      expect(r.engine.wiki.getTiddler(shape.title)).toBeDefined();
    }
  });

  test("★ slot-level-put witness: a put on a meme family's `#/slot` either refuses by name or leaves the carrier sealed; it never lands bytes the block check no longer covers ★", async () => {
    const r = await rig();
    const sealed = stampCarrier(memeText(["a", "b"]));
    expect(verifyBcc(sealed)).toMatch(/^(ok|head-unbound)$/);
    const placed = await placeMeme({ uri: MEME, text: sealed }, wikiMemeSink(r.engine.wiki));
    expect(placed.decision).toBe("ingest");
    const put = makeTiddlerPutReactor(r.opts);
    // SEALED, AND THE GATE'S OWN FIXED POINT: the render the meme door hands out verifies its block check (the render mints the
    // check over the bytes it frames), and that render put back under its own hash reads a clean noop at the three-way gate.
    const sealedNow = async (): Promise<boolean> => {
      const now = (await readMeme(MEME, wikiMemeSink(r.engine.wiki)))!;
      const gate = await evaluateMeme({ uri: MEME, text: now.text, baseHash: now.canonicalHash }, wikiMemeSink(r.engine.wiki));
      return ["ok", "head-unbound"].includes(verifyBcc(now.text)) && gate.decision === "noop" && gate.grade === "clean";
    };
    expect(await sealedNow()).toBe(true);
    // The slot's carriage fields and its type derive from the text at each split: a put that names one refuses and nothing moves.
    for (const move of [{ fields: { "$slot": "#/z" } }, { fields: { type: "text/plain" } }, { text: "x", fields: { "$slot": "#/z" } }]) {
      await expect(put({ ...A, title: `${MEME}#/a`, ...move }, ctx())).rejects.toMatchObject({ reason: "family-carriage-derives" });
    }
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("body of a");
    // A NEW slot title joins through its parent's text alone.
    await expect(put({ ...A, title: `${MEME}#/c`, text: "x", fields: { "$fragment-parent": MEME } }, ctx())).rejects.toMatchObject({ reason: "family-joins-by-text" });
    expect(await sealedNow()).toBe(true);
    // The slot's TEXT, through `text`, through `fields.text` and through an append: each lands through the gate, and after each
    // the carrier reads sealed and gate-clean, its sibling slot untouched.
    for (const move of [{ text: "a new body" }, { fields: { text: "a newer body" } }, { append: "and a line more" }]) {
      expect(await put({ ...A, title: `${MEME}#/a`, ...move }, ctx())).toMatchObject({ decision: "put", position: "slot", family: MEME });
      expect(await sealedNow()).toBe(true);
    }
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("a newer body");
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("and a line more");
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/b`)).toContain("body of b");
    // A field or tag patch lands (a root field rides the render's meta block), and the carrier still reads sealed and gate-clean.
    expect(await put({ ...A, title: `${MEME}#/a`, fields: { status: "ripe" }, tagsAdd: "memory" }, ctx())).toMatchObject({ decision: "put", position: "slot" });
    expect(await sealedNow()).toBe(true);
    expect(await put({ ...A, title: MEME, fields: { status: "ripe" } }, ctx())).toMatchObject({ decision: "put", position: "root" });
    expect(await sealedNow()).toBe(true);
  });

  test("tiddler-delete: a meme root answers its consequence and refuses without the family flag; a slot leaves by the explicit cut of its parent; a plain tiddler leaves plainly with its consequence named; a stale base moves nothing", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    const del = makeTiddlerDeleteReactor(r.opts);
    const root = await del({ ...A, title: MEME }, ctx());
    expect(root).toMatchObject({ decision: "refused", refusal: "tiddler-delete-in-a-family", tombstoned: [],
      consequence: { act: "delete", target: MEME, position: "root", family: MEME, refusals: [] } });
    expect(retractsOf(root["consequence"] as Consequence)).toEqual([MEME, `${MEME}#/a`]);
    expect(String(root["why"])).toMatch(/lares delete title="lar:\/\/\/t\/x" family=true.*Nothing moved\.$/);
    expect(r.engine.wiki.tiddlerExists(MEME)).toBe(true);
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(true);
    // A cut names no layer, so a mode refuses; a stale base on the slot's own record moves nothing.
    await expect(del({ ...A, title: `${MEME}#/a`, mode: "kapae" }, ctx())).rejects.toMatchObject({ reason: "delete-mode-unread" });
    const cut = await del({ ...A, title: `${MEME}#/a` }, ctx());
    expect(cut).toMatchObject({ recipe: "default", decision: "removed", mode: "cut", parent: MEME, tombstoned: expect.arrayContaining([`${MEME}#/a`]), consequence: { position: "slot", family: MEME } });
    expect(String(cut["canonicalHash"])).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(r.engine.wiki.tiddlerExists(MEME)).toBe(true);
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(false);
    expect(r.engine.wiki.getTiddlerText(MEME)).not.toContain("kahea");
    await expect(del({ ...A, title: "Other" }, ctx(reader))).rejects.toThrow(/cap-denied/);
    expect(await del({ ...A, title: "Other" }, ctx())).toMatchObject({ decision: "removed", mode: "plain", tombstoned: [], retracted: ["Other"],
      consequence: { act: "delete", target: "Other", position: "plain", family: null, acts: [{ title: "Other", act: "retract", bag: DAEMON }], leaves: [], orphans: [], refusals: [] } });
    expect(r.engine.wiki.tiddlerExists("Other")).toBe(false);
    expect(await del({ ...A, title: "Other" }, ctx())).toMatchObject({ decision: "absent", tombstoned: [] });
  });

  test("tiddler-delete: a Draft-of wrapper over a slot address leaves whole and plain — its inner # names no slot of the canon family; CONTROL: the slot itself still leaves by the cut", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    const slotFields = r.engine.wiki.getTiddler(`${MEME}#/a`)!.fields;
    const DRAFT = `Draft of '${MEME}#/a' by disk`;
    r.engine.wiki.addTiddler({ ...slotFields, title: DRAFT, "draft.of": `${MEME}#/a`, "draft.title": `${MEME}#/a`, "$origin-bag": DAEMON });
    const del = makeTiddlerDeleteReactor(r.opts);
    const out = await del({ ...A, title: DRAFT }, ctx());
    expect(out).toMatchObject({ decision: "removed", mode: "plain", retracted: [DRAFT], consequence: { position: "plain", family: null } });
    expect(r.engine.wiki.tiddlerExists(DRAFT)).toBe(false);
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(true);
    expect(r.engine.wiki.getTiddlerText(MEME)).toContain("kahea");
    expect(await del({ ...A, title: `${MEME}#/a` }, ctx())).toMatchObject({ decision: "removed", mode: "cut", parent: MEME });
  });

  /**
   * THE OPERATOR'S DEMO (face-story): a Lares writes the face's story through the door, and a page wearing the face layout opens
   * what it names: the face layout wears TW5's own page, and the bridge carries the face's river into `$:/StoryList`. Switching
   * back to the local layout returns the island's parked river, and the face's story never reaches it.
   */
  test("tiddler-put: a Lares writes $:/lares/story/face through the door and the face layout's river opens it; switching back returns the local river", async () => {
    const r = await rig();
    const wiki = r.engine.wiki as unknown as { renderTiddler(type: string, title: string): string; addTiddler(f: Record<string, unknown>): void };
    const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 10));
    wiki.addTiddler({ title: "$:/StoryList", list: "Other" });
    wiki.addTiddler({ title: "$:/layout", text: "lar:///ha.ka.ba/lararium/tw5/layout/face" });
    await tick();
    const put = makeTiddlerPutReactor(r.opts);
    expect(await put({ ...A, title: "$:/lares/story/face", fields: { list: "[[Note 03]] Handover" } }, ctx())).toMatchObject({ decision: "put" });
    await tick();
    const face = wiki.renderTiddler("text/html", "lar:///ha.ka.ba/lararium/tw5/layout/face");
    expect(face).toContain('data-tiddler-title="Note 03"');
    expect(face).toContain('data-tiddler-title="Handover"');
    expect(face).not.toContain('data-tiddler-title="Other"');
    wiki.addTiddler({ title: "$:/layout", text: "$:/core/ui/PageTemplate" });
    await tick();
    const local = wiki.renderTiddler("text/html", "$:/core/ui/PageTemplate");
    expect(local).toContain('data-tiddler-title="Other"');
    expect(local).not.toContain('data-tiddler-title="Note 03"');
  });

  // ── tiddler-rename ──
  /** Rest wiki records in a layer: the stamp the shore leaves on each record it lands, and the record in that layer's own store. */
  const rest = (wiki: { getTiddler(title: string): { fields: Record<string, unknown> } | undefined; addTiddler(fields: Record<string, unknown>): void }, bag: string, titles: readonly string[]): void => {
    for (const title of titles) {
      const { "$origin-bag": _bag, ...fields } = wiki.getTiddler(title)!.fields;
      wiki.addTiddler({ ...fields, "$origin-bag": bag });
      // Straight into the memory store, past its subscribers: the wiki already reads the record.
      (layersOf.get(wiki)!.storeForBag(bag) as unknown as { _records: Map<string, unknown> })._records.set(title, { tiddler: { ...fields, title }, meta: {} });
    }
  };
  const HOME = { "$origin-bag": DAEMON } as const;
  test("tiddler-rename relinks: a tag and a list reference follow the new title through TiddlyWiki's own relink, the record moves with its fields; CONTROL: an unrelated reference stays", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: "Child", tags: "[[Note 01]] keep", ...HOME });
    wiki.addTiddler({ title: "Shelf", list: "[[Note 01]] Other", ...HOME });
    wiki.addTiddler({ title: "Bystander", tags: "keep", ...HOME });
    rest(wiki, DAEMON, ["Note 01"]);
    const before = wiki.getTiddler("Note 01")!.getFieldStrings();
    const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Note 01", to: "Note One" }, ctx());
    expect(out).toMatchObject({ recipe: "default", title: "Note 01", to: "Note One", decision: "renamed", forwarder: "Note 01" });
    expect([...(out["relinked"] as string[])].sort()).toEqual(["Child", "Shelf"]);
    const moved = wiki.getTiddler("Note One")!.getFieldStrings();
    expect(moved["text"]).toBe(before["text"]);
    expect(moved["tags"]).toBe(before["tags"]);
    expect(wiki.getTiddler("Child")!.fields["tags"]).toEqual(["Note One", "keep"]);
    expect(wiki.getTiddler("Shelf")!.fields["list"]).toEqual(["Note One", "Other"]);
    expect(wiki.getTiddler("Bystander")!.fields["tags"]).toEqual(["keep"]);
  });

  test("tiddler-rename forwarder: the title it leaves answers a pointer tiddler to the new one and renders the new content; CONTROL: the new title reads the moved record, no pointer", async () => {
    const r = await rig();
    rest(r.engine.wiki, DAEMON, ["Note 01"]);
    await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Note 01", to: "Note One" }, ctx());
    const old = await makeTiddlerGetReactor(r.opts)({ ...A, title: "Note 01" }, ctx());
    expect((old["tiddler"] as { fields: Record<string, string> }).fields).toMatchObject({ title: "Note 01", "forward-to": "Note One" });
    const html = await makeWikiRenderReactor(r.opts)({ ...A, title: "Note 01", form: "text" }, ctx());
    expect(String(html["text"])).toContain("the first note");
    const fresh = await makeTiddlerGetReactor(r.opts)({ ...A, title: "Note One" }, ctx());
    expect((fresh["tiddler"] as { fields: Record<string, string> }).fields).not.toHaveProperty("forward-to");
  });

  test("RED: a delete and its preview name who still names the title, the first five by address, and hold nothing back; CONTROL: a title nobody names answers no mentions", async () => {
    const r = await callRig(await rig(), { slug: "notes" });
    const home = (await r.opts.wikis!.of("notes", { write: true }))!.tw5.$tw.wiki as never as typeof r.engine.wiki;
    for (const wiki of [r.engine.wiki, home]) wiki.addTiddler({ title: islandLabelTitle("house", "notes"), owner: "house", slug: "notes", petname: "notes", space: "notes" });
    for (const [wiki, at] of [[r.engine.wiki, "lar:///"], [home, "lar://notes/"]] as const) {
      wiki.addTiddler({ title: "lar:///a.b.c/gone", text: "x" });
      wiki.addTiddler({ title: "lar:///a.b.c/longer", text: "lar:///a.b.c/gone-again" });
      for (const n of [1, 2, 3, 4, 5, 6]) wiki.addTiddler({ title: `lar:///a.b.c/reader-${n}`, text: `see [[lar:///a.b.c/gone]]` });
      const named = [1, 2, 3, 4, 5].map((n) => `${at}a.b.c/reader-${n}`);
      const mentions = { count: 6, named, words: `still named by 6 memes/tiddlers: ${named.join(" · ")} · …` };
      expect(await r.call("delete", { title: `${at}a.b.c/gone`, mu: "pentacle" }), at).toMatchObject({ dry: "summary", mentions });
      expect(wiki.tiddlerExists("lar:///a.b.c/gone")).toBe(true);
      expect(await r.call("delete", { title: `${at}a.b.c/gone` }), at).toMatchObject({ decision: "removed", mentions });
      expect(wiki.tiddlerExists("lar:///a.b.c/gone")).toBe(false);
      expect(await r.call("delete", { title: `${at}a.b.c/longer` }), at).not.toHaveProperty("mentions");
    }
  });

  test("RED: the five mentions a delete says put living memes/tiddlers first and the past last (streams, compaction carries, casts), and the count keeps all; a compaction carry keeps its own kind", async () => {
    const r = await callRig(await rig(), { slug: "notes" });
    const wiki = r.engine.wiki;
    const profile = readFileSync(new URL("../tiddlers-lararium/memory-stage-profile-face.tid", import.meta.url), "utf8").split("\n\n");
    const schema = readFileSync(new URL("../tiddlers-lararium/memory-stage-schema.tid", import.meta.url), "utf8").split("\n\n");
    for (const [head, ...text] of [profile, schema]) wiki.addTiddler({ ...Object.fromEntries(head!.split("\n").map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()])), text: text.join("\n\n") });
    const past = ["lar:///ha.ka.ba/lares/oracle/casts/asked-1", "lar:///ha.ka.ba/memory/hooili/a-1", "lar:///ha.ka.ba/memory/hooili/a-2", "lar:///ha.ka.ba/memory/stream/iris-1"];
    const living = ["lar:///ha.ka.ba/memory/rulings/one", "lar:///ha.ka.ba/zz/last"];
    wiki.addTiddler({ title: "lar:///a.b.c/gone", text: "x" });
    for (const title of [...past, ...living]) wiki.addTiddler({ title, text: "see [[lar:///a.b.c/gone]]" });
    expect(await r.call("delete", { title: "lar:///a.b.c/gone", mu: "pentacle" })).toMatchObject({ mentions: { count: 6, named: [...living, ...past.slice(0, 3)] } });
    const logs = wiki.filterTiddlers(`[[lar:///ha.ka.ba/memory/hooili/a-1]] [[lar:///ha.ka.ba/memory/stream/iris-1]] +[lares.kind[log],[${FACE_PROFILE}]]`);
    expect(logs, "a later stream reads the carry, so it never classes as log; CONTROL: a stream does").toEqual(["lar:///ha.ka.ba/memory/stream/iris-1"]);
    // A record's own word decides: one that declares itself past goes last wherever it stands.
    wiki.addTiddler({ title: living[0]!, text: "see [[lar:///a.b.c/gone]]", "memory-kind": "log" });
    expect(await r.call("delete", { title: "lar:///a.b.c/gone", mu: "pentacle" })).toMatchObject({ mentions: { named: [living[1], ...[...past, living[0]].sort()].slice(0, 5) } });
  });

  test("RED: a wiki's status says whose wiki answered, at an address that reads it again", async () => {
    const r = await rig();
    for (const word of ["notes", "worn"]) r.engine.wiki.addTiddler({ title: islandLabelTitle("house", word), owner: "house", slug: word, petname: word, space: word === "worn" ? "default" : word });
    const faces: FaceVisits = { self: 0, lit: { "ahi-nalu": 1 }, dark: [] };
    const said = async (answer: Record<string, unknown>) => (await statusByAddress({ tw5: r.engine, faceRealms: () => ({ mara: "default" }), visits: () => faces }, async () => answer)({}, ctx()))["address"];
    expect(await said({ recipe: "default" })).toBe("mara:lar:///");
    expect(await said({ recipe: "default", face: 1, visit: true })).toBe("ahi-nalu:lar:///");
    expect(await said({ recipe: "default", face: 1, visit: true, wiki: "garden" })).toBe("ahi-nalu:lar://garden/");
    expect(await said({ recipe: "default", face: 7, visit: true }), "a face no pet name reaches").toBeUndefined();
    expect(await said({ recipe: "nowhere" })).toBeUndefined();
    expect((await statusByAddress({ tw5: r.engine }, async () => ({ recipe: "default" }))({}, ctx()))["address"], "no face reads").toMatch(/lar:\/\//);
  });

  test("RED: a get of a renamed title says first that it moved, at the address its reader asks next; CONTROL: the new title says nothing of it", async () => {
    const r = await callRig(await rig(), { slug: "notes" });
    const there = r.opts.wikis!;
    const home = (await there.of("notes", { write: true }))!;
    for (const wiki of [r.engine.wiki, home.tw5.$tw.wiki as never as typeof r.engine.wiki]) wiki.addTiddler({ title: islandLabelTitle("house", "notes"), owner: "house", slug: "notes", petname: "notes", space: "notes" });
    for (const [wiki, at] of [[r.engine.wiki, "lar:///"], [home.tw5.$tw.wiki as never as typeof r.engine.wiki, "lar://notes/"]] as const) {
      wiki.addTiddler({ title: "lar:///a.b.c/old", text: "<$transclude/>", "forward-to": "lar:///a.b.c/new" });
      wiki.addTiddler({ title: "lar:///a.b.c/new", text: "the words" });
      const old = await r.call("get", { title: `${at}a.b.c/old`, aperture: "arc" });
      expect(old["movedTo"], at).toEqual({ title: "lar:///a.b.c/new", address: `${at}a.b.c/new`, words: `this meme/tiddler moved to ${at}a.b.c/new` });
      expect(Object.keys(old).slice(0, 2), "ahead of the record").toEqual(["has", "movedTo"]);
      expect(String(old["has"])).toContain(`~ this meme/tiddler moved to ${at}a.b.c/new`);
      const next = await r.call("get", { title: (old["movedTo"] as { address: string }).address, aperture: "arc" });
      expect(next).toMatchObject({ tiddler: { fields: { text: "the words" } } });
      expect(next).not.toHaveProperty("movedTo");
    }
  });

  test("tiddler-rename refuses with a cure: a standing target, a slot, a stale base, the same title, a withheld title, a read-only seat; nothing moves", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    rest(r.engine.wiki, DAEMON, ["Note 01", "Note 02", MEME, `${MEME}#/a`]);
    const rename = makeTiddlerRenameReactor(r.opts);
    const onto = await rename({ ...A, title: "Note 01", to: "Other" }, ctx());
    expect(onto).toMatchObject({ decision: "refused", refusal: "rename-target-stands" });
    expect(String(onto["why"])).toMatch(/lares delete title="Other"/);
    expect(r.engine.wiki.getTiddler("Note 01")!.fields["text"]).toBe("the first note");
    const slot = await rename({ ...A, title: `${MEME}#/a`, to: `${MEME}#/z` }, ctx());
    expect(slot).toMatchObject({ decision: "refused", refusal: "slot-without-root" });
    expect(String(slot["why"])).toContain(`lares rename title="${MEME}"`);
    expect(await rename({ ...A, title: "Missing", to: "Else" }, ctx())).toMatchObject({ decision: "absent" });
    await expect(rename({ ...A, title: "$:/temp/lares/secret", to: "Leak" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(rename({ ...A, title: "Note 02", to: "Note Two" }, ctx(reader))).rejects.toThrow(/cap-denied/);
    expect(await rename({ ...A, title: "Note 02", to: "Note 02" }, ctx())).toMatchObject({ decision: "refused", refusal: "rename-same-title" });
  });

  test("tiddler-rename of a meme root: the slots follow with their parent edges and a forwarder stands at the root it leaves; a slot standing at a new slot title refuses, nothing moves", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    rest(r.engine.wiki, DAEMON, [MEME, `${MEME}#/a`]);
    const to = "lar:///t/y";
    r.engine.wiki.addTiddler({ title: `${to}#/a`, text: "squatter" });
    const blocked = await makeTiddlerRenameReactor(r.opts)({ ...A, title: MEME, to }, ctx());
    expect(blocked).toMatchObject({ decision: "refused", refusal: "rename-target-stands" });
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(true);
    r.engine.wiki.deleteTiddler(`${to}#/a`);
    const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: MEME, to }, ctx());
    expect(out).toMatchObject({ decision: "renamed", consequence: { act: "rename", position: "root" } });
    expect(Object.keys(out["moved"] as object).sort()).toEqual([to, `${to}#/a`]);
    expect(String(r.engine.wiki.getTiddler(`${to}#/a`)!.fields["$fragment-parent"])).toBe(to);
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(false);
    expect(r.engine.wiki.getTiddler(MEME)!.fields["forward-to"]).toBe(to);
  });

  test("RED (the guards put and delete keep): a rename onto or away from an effect-ledger title refuses for every asker; nothing lands", async () => {
    const r = await rig();
    const rename = makeTiddlerRenameReactor(r.opts);
    const ledger = effectRecordUri(DAEMON, "real");
    for (const asker of [undefined, "seat", "cli"] as const) {
      const as = { ...ctx(), ...(asker ? { asker } : {}) };
      await expect(rename({ ...A, title: "Note 02", to: ledger }, as)).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
      await expect(rename({ ...A, title: ledger, to: "Note Two" }, as)).rejects.toMatchObject({ reason: "effect-ledger-house-only" });
    }
    expect(r.engine.wiki.tiddlerExists("Note Two")).toBe(false);
  });

  test("RED (relink never crosses caps): a referrer resting in a layer this face cannot write refuses the rename with a COUNT and no title; nothing moves; CONTROL: working-layer referrers relink", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: "Mine", tags: "[[Note 01]]", ...HOME });
    wiki.addTiddler({ title: "Their Secret Child", tags: "[[Note 01]]", "$origin-bag": CANON });
    rest(wiki, DAEMON, ["Note 01"]);
    const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Note 01", to: "Note One" }, ctx());
    expect(out).toMatchObject({ decision: "refused", refusal: "rename-referrers-unreachable", unreachable: 1 });
    expect(JSON.stringify(out)).not.toContain("Their Secret Child");
    expect(wiki.tiddlerExists("Note One")).toBe(false);
    expect(wiki.getTiddler("Mine")!.fields["tags"]).toEqual(["Note 01"]);
    wiki.deleteTiddler("Their Secret Child");
    expect(await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Note 01", to: "Note One" }, ctx())).toMatchObject({ decision: "renamed", relinked: ["Mine"] });
  });

  test("RED (relink impossible): with the Relink offering loaded, a referrer holding a link the new title cannot fit refuses rename-relink-impossible by name, counts the referrers this face cannot read, and nothing lands; CONTROL: a title that fits renames, and without the offering the rename stands as before", async () => {
    const r = await rig({ relink: true });
    const wiki = r.engine.wiki;
    // A list or tag field cannot quote a title holding `]]`: Relink marks that referrer impossible and leaves it stale, silently.
    const put = (w: typeof wiki, extra: Record<string, unknown>): void => {
      w.addTiddler({ title: "Hub", text: "the hub", ...HOME });
      w.addTiddler({ title: "Shelf", list: "[[Hub]]", ...HOME });
      w.addTiddler({ title: "Prose", type: "text/vnd.tiddlywiki", text: "see [[Hub]] here", ...HOME });
      for (const [name, fields] of Object.entries(extra)) w.addTiddler({ title: name, ...(fields as object) });
    };
    put(wiki, { "Their Secret Shelf": { tags: "[[Hub]]", "$origin-bag": CANON } });
    rest(wiki, DAEMON, ["Hub"]);
    const blind: Cap = async (access, bag) => (bag === DAEMON || (access === "read" && bag !== CANON) ? { ok: true } : { ok: false, reason: "no-grant" });
    const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Hub", to: "Hub ]] Two" }, ctx(blind));
    expect(out).toMatchObject({ decision: "refused", refusal: "rename-relink-impossible", impossible: 2 });
    expect(String(out["why"])).toContain('"Shelf"');
    expect(String(out["why"])).toContain("1 more held by records this face may not read");
    expect(String(out["why"])).toContain("edit the referrer by hand");
    expect(String(out["why"])).toContain(`\`lares get title="Shelf"\` reads it`);
    expect(JSON.stringify(out)).not.toContain("Their Secret Shelf");
    expect(wiki.tiddlerExists("Hub ]] Two")).toBe(false);
    expect(wiki.getTiddler("Prose")!.fields["text"]).toBe("see [[Hub]] here");
    expect(wiki.getTiddler("Shelf")!.fields["list"]).toEqual(["Hub"]);
    // CONTROL: a title the links can hold renames, and the referrers follow.
    wiki.deleteTiddler("Their Secret Shelf");
    expect(await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Hub", to: "Hub Two" }, ctx())).toMatchObject({ decision: "renamed", relinked: expect.arrayContaining(["Shelf", "Prose"]) });
    expect(wiki.getTiddler("Prose")!.fields["text"]).toBe("see [[Hub Two]] here");
    // CONTROL: a plugin quoting the title never refuses (no hand edits a plugin in place; Relink never rewrites one).
    const withPlugin = await rig({ relink: true });
    withPlugin.engine.wiki.addTiddler({ title: "Hub", text: "the hub", ...HOME });
    withPlugin.engine.wiki.addTiddler({ title: "Plug", "plugin-type": "plugin", tags: "[[Hub]]", ...HOME });
    rest(withPlugin.engine.wiki, DAEMON, ["Hub"]);
    expect(await makeTiddlerRenameReactor(withPlugin.opts)({ ...A, title: "Hub", to: "Hub ]] Two" }, ctx())).toMatchObject({ decision: "renamed" });
    // CONTROL: the offering absent, the door answers as it always did.
    const bare = await rig();
    put(bare.engine.wiki, {});
    rest(bare.engine.wiki, DAEMON, ["Hub"]);
    expect(await makeTiddlerRenameReactor(bare.opts)({ ...A, title: "Hub", to: "Hub ]] Two" }, ctx())).toMatchObject({ decision: "renamed" });
  });

  test("RED (no copy-up): a record resting in a layer other than the working layer refuses rename-source-layer and names that layer; the working copy of a family member elsewhere refuses too", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: "Canon Note", text: "canon words", "$origin-bag": CANON });
    const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Canon Note", to: "Mine Now" }, ctx());
    expect(out).toMatchObject({ decision: "refused", refusal: "rename-source-layer" });
    expect(String(out["why"])).toContain(CANON);
    expect(wiki.tiddlerExists("Mine Now")).toBe(false);
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(wiki));
    rest(wiki, DAEMON, [MEME]);
    rest(wiki, CANON, [`${MEME}#/a`]);
    expect(await makeTiddlerRenameReactor(r.opts)({ ...A, title: MEME, to: "lar:///t/y" }, ctx())).toMatchObject({ decision: "refused", refusal: "rename-source-layer" });
    expect(wiki.tiddlerExists("lar:///t/y")).toBe(false);
  });

  test("RED (hand-only over canon): a `lar:` title another layer holds too takes a hand alone; a seat refuses hand-act-only, the operator's line renames", async () => {
    const r = await rig();
    const lar = "lar:///t/note";
    r.engine.wiki.addTiddler({ title: lar, text: "words" });
    await r.hold(DAEMON, [lar]);
    await r.composite.storeForBag(CANON)!.put({ tiddler: { title: lar, text: "canon words" }, meta: {} }, { kind: "lares-verb", requestId: "seed" }, { bag: CANON as never });
    await r.landed();
    const rename = makeTiddlerRenameReactor(r.opts);
    await expect(rename({ ...A, title: lar, to: "lar:///t/moved" }, { ...ctx(), asker: "seat" })).rejects.toMatchObject({ reason: "hand-act-only" });
    expect(r.engine.wiki.tiddlerExists("lar:///t/moved")).toBe(false);
    expect(await rename({ ...A, title: lar, to: "lar:///t/moved" }, { ...ctx(), asker: "cli" })).toMatchObject({ decision: "renamed" });
  });

  test("RED (check-then-act): a record edited while the rename awaits is re-read, and the rename carries the newer record", async () => {
    for (const withBase of [false]) {
      const r = await rig();
      const lar = "lar:///t/race";
      r.engine.wiki.addTiddler({ title: lar, text: "first", ...HOME });
      const store = r.composite.storeForBag(CANON)!;
      const get = store.get.bind(store);
      let edited = false;
      store.get = (async (title: string) => {
        if (!edited && title === lar) { edited = true; r.engine.wiki.addTiddler({ title: lar, text: "second, written mid-rename", ...HOME }); }
        return get(title);
      }) as typeof store.get;
      const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: lar, to: "lar:///t/raced" }, { ...ctx(), asker: "cli" });
      expect(withBase).toBe(false);
      expect(out).toMatchObject({ decision: "renamed" });
      expect(r.engine.wiki.getTiddler("lar:///t/raced")!.fields["text"]).toBe("second, written mid-rename");
    }
  });

  test("RED (system titles): a `$:/` title on either side refuses rename-system-title for a seat and for the operator's line, and names the put and the delete that move it by hand; no forwarder lands and no tag relinks onto a system tag, a padded title included; CONTROL: a plain tag renames and its tagged record follows", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: "$:/config/Thing", text: "yes", ...HOME });
    wiki.addTiddler({ title: "Plain", text: "a tag", ...HOME });
    wiki.addTiddler({ title: "Tagged", tags: "Plain", text: "<$action-setfield $tiddler='Other' text='x'/>", ...HOME });
    const rename = makeTiddlerRenameReactor(r.opts);
    for (const asker of ["seat", "cli"] as const) {
      const as = { ...ctx(), asker };
      await expect(rename({ ...A, title: "$:/config/Thing", to: "Thing" }, as)).rejects.toMatchObject({ reason: "rename-system-title" });
      await expect(rename({ ...A, title: "Plain", to: "$:/tags/StartupAction" }, as)).rejects.toMatchObject({ reason: "rename-system-title" });
    }
    await expect(rename({ ...A, title: "$:/config/Thing", to: "Thing" }, { ...ctx(), asker: "seat" })).rejects.toThrow(/lares put title="Thing".*lares delete title="\$:\/config\/Thing"/s);
    // The engine's relink trims both titles, so a padded title would relink onto the title behind its padding.
    await expect(rename({ ...A, title: "Plain", to: " $:/tags/StartupAction" }, { ...ctx(), asker: "seat" })).rejects.toMatchObject({ reason: "fields-malformed" });
    await expect(rename({ ...A, title: "Plain", to: "Plainer " }, { ...ctx(), asker: "cli" })).rejects.toMatchObject({ reason: "fields-malformed" });
    expect(wiki.getTiddler("$:/config/Thing")!.fields["text"]).toBe("yes");
    expect(wiki.tiddlerExists("Thing")).toBe(false);
    expect(wiki.tiddlerExists("$:/tags/StartupAction")).toBe(false);
    expect(wiki.getTiddler("Tagged")!.fields["tags"]).toEqual(["Plain"]);
    expect(await rename({ ...A, title: "Plain", to: "Plainer" }, { ...ctx(), asker: "seat" })).toMatchObject({ decision: "renamed", relinked: ["Tagged"] });
    expect(wiki.getTiddler("Tagged")!.fields["tags"]).toEqual(["Plainer"]);
  });

  test("RED (a count, never a title): a rename's answer, renamed or refused, names no record the face may not read (a path child, a slot, a squatter on a slot's new title, a slot's root, a record holding the new title) and counts them `withheld`; CONTROL: the face that reads them gets each named cure", async () => {
    const sees: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const to = "lar:///t/y";
    const family = async () => {
      const r = await rig({ personal: true });
      await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
      rest(r.engine.wiki, DAEMON, [MEME, `${MEME}#/a`, "Note 01"]);
      return { r, wiki: r.engine.wiki, rename: makeTiddlerRenameReactor(r.opts) };
    };
    // A path child the face may not read stays behind unnamed, and the rename lands.
    {
      const { wiki, rename } = await family();
      wiki.addTiddler({ title: `${MEME}/hidden-child`, text: "theirs", "$origin-bag": PERSONAL });
      const out = await rename({ ...A, title: MEME, to }, ctx(sees));
      expect(out).toMatchObject({ decision: "renamed", withheld: 1 });
      expect(JSON.stringify(out)).not.toContain("hidden-child");
      expect(JSON.stringify(await (await family()).rename({ ...A, title: MEME, to }, ctx()))).not.toContain("withheld");
    }
    // A slot the face may not read refuses the family's move, unnamed.
    {
      const { wiki, rename } = await family();
      rest(wiki, PERSONAL, [`${MEME}#/a`]);
      const out = await rename({ ...A, title: MEME, to }, ctx(sees));
      expect(out).toMatchObject({ decision: "refused", refusal: "rename-source-layer", withheld: 1 });
      expect(JSON.stringify(out)).not.toContain("#/a");
      expect(wiki.tiddlerExists(to)).toBe(false);
    }
    // A hidden record on a slot's new title refuses with a count; the face that reads it gets the delete cure by name.
    {
      const { wiki, rename } = await family();
      wiki.addTiddler({ title: `${to}#/a`, text: "theirs", "$origin-bag": PERSONAL });
      const out = await rename({ ...A, title: MEME, to }, ctx(sees));
      expect(out).toMatchObject({ decision: "refused", refusal: "rename-target-stands", withheld: 1 });
      expect(String(out["why"])).not.toContain(`${to}#/a`);
      expect(String(out["why"])).toMatch(/1 title .*lares wiki status title=lar:\/\/\/`/);
      expect(out["consequence"] as Consequence).toMatchObject({ refusals: [], versions: { [`${to}#/a`]: null } });
      expect(String((await rename({ ...A, title: MEME, to }, ctx()))["why"])).toContain(`lares delete title="${to}#/a"`);
    }
    // A slot whose root the face may not read names no root and no rename of one.
    {
      const { wiki, rename } = await family();
      rest(wiki, PERSONAL, [MEME]);
      const out = await rename({ ...A, title: `${MEME}#/a`, to: `${MEME}#/z` }, ctx(sees));
      expect(out).toMatchObject({ decision: "refused", refusal: "slot-without-root" });
      expect(String(out["why"])).not.toContain("lares rename");
      expect(String(out["why"])).toContain(`lares get title="${MEME}#/a"`);
    }
    // A hidden record holding the new title itself: no delete cure and no bag name.
    {
      const { wiki, rename } = await family();
      wiki.addTiddler({ title: "Hidden Note", text: "theirs", "$origin-bag": PERSONAL });
      const out = await rename({ ...A, title: "Note 01", to: "Hidden Note" }, ctx(sees));
      expect(out).toMatchObject({ decision: "refused", refusal: "rename-target-stands" });
      expect(String(out["why"])).not.toContain("lares delete");
      expect(JSON.stringify(out)).not.toContain(PERSONAL);
      expect(wiki.getTiddler("Hidden Note")!.fields["text"]).toBe("theirs");
    }
  }, 30_000); // it boots a wiki per case, near the default limit on a slow runner

  test("RED (the relink follows the move): a slot tagged to its own root, and a record tagged to itself, land once under the new title carrying the relinked tag; no record stands again at a title the rename left", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(wiki));
    rest(wiki, DAEMON, [MEME, `${MEME}#/a`]);
    wiki.addTiddler({ ...wiki.getTiddler(`${MEME}#/a`)!.fields, tags: [MEME] });
    const to = "lar:///t/y";
    const out = await makeTiddlerRenameReactor(r.opts)({ ...A, title: MEME, to }, ctx());
    expect(out).toMatchObject({ decision: "renamed", relinked: [`${to}#/a`] });
    expect(wiki.allTitles().filter((t: string) => t.startsWith(`${MEME}#`))).toEqual([]);
    expect(wiki.getTiddler(`${to}#/a`)!.fields["tags"]).toEqual([to]);
    expect(String(wiki.getTiddler(`${to}#/a`)!.fields["$fragment-parent"])).toBe(to);
    expect(wiki.getTiddler(MEME)!.fields["forward-to"]).toBe(to);
    wiki.addTiddler({ title: "Self", tags: "Self keep", text: "names itself", ...HOME });
    expect(await makeTiddlerRenameReactor(r.opts)({ ...A, title: "Self", to: "Selfsame" }, ctx())).toMatchObject({ decision: "renamed", relinked: ["Selfsame"] });
    expect(wiki.getTiddler("Selfsame")!.fields).toMatchObject({ tags: ["Selfsame", "keep"], text: "names itself" });
    expect(wiki.getTiddler("Self")!.fields).toMatchObject({ "forward-to": "Selfsame" });
    expect(wiki.getTiddler("Self")!.fields["tags"]).toBeUndefined();
  });

  test("RED (no stamp, no guess): a record carrying no layer's stamp refuses rename-source-layer and names the read that shows its bag; an unstamped referrer counts unreachable; a stay-home referrer stays as it stood, counted `skipped` and unnamed; the wiki keeps its own addTiddler", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    const rename = makeTiddlerRenameReactor(r.opts);
    const own = Object.getOwnPropertyDescriptor(wiki, "addTiddler");
    const loose = await rename({ ...A, title: "Note 01", to: "Note One" }, ctx());
    expect(loose).toMatchObject({ decision: "refused", refusal: "rename-source-layer" });
    expect(String(loose["why"])).toContain(`lares get title="Note 01"`);
    expect(wiki.tiddlerExists("Note One")).toBe(false);
    rest(wiki, DAEMON, ["Note 01"]);
    wiki.addTiddler({ title: "Loose", tags: "[[Note 01]]" });
    expect(await rename({ ...A, title: "Note 01", to: "Note One" }, ctx())).toMatchObject({ decision: "refused", refusal: "rename-referrers-unreachable", unreachable: 1 });
    expect(wiki.getTiddler("Loose")!.fields["tags"]).toEqual(["Note 01"]);
    wiki.deleteTiddler("Loose");
    wiki.addTiddler({ title: "$:/temp/lares/shelf", list: "[[Note 01]]" });
    const out = await rename({ ...A, title: "Note 01", to: "Note One" }, ctx());
    expect(out).toMatchObject({ decision: "renamed", relinked: [], skipped: 1 });
    expect(JSON.stringify(out)).not.toContain("$:/temp/lares/shelf");
    expect(wiki.getTiddler("$:/temp/lares/shelf")!.fields["list"]).toEqual(["Note 01"]);
    expect(Object.getOwnPropertyDescriptor(wiki, "addTiddler")).toEqual(own);
  });

  test("family-law-decides-position: a kahea-called slot with no parent edge reads slot, an orphan names its root address, a plain-typed parent by edge reads root; CONTROL: an edge-less `<root>#…` title nobody calls reads plain", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    const ROOT = "lar:///t/fam";
    wiki.addTiddler({ title: ROOT, type: CARRIER, text: "head\n\n<<~ kahea ahu slot=`#/called`>>\n" });
    wiki.addTiddler({ title: `${ROOT}#/called`, type: CARRIER, text: "a part the root calls, with no parent field" });
    wiki.addTiddler({ title: `${ROOT}#/stray`, type: CARRIER, text: "no edge, no call" });
    wiki.addTiddler({ title: "lar:///t/gone#/a/b", type: CARRIER, text: "orphan", "$fragment-parent": "lar:///t/gone#/a" });
    wiki.addTiddler({ title: "Plain Parent", text: "a plain note that holds a part" });
    wiki.addTiddler({ title: "Plain Parent#/part", text: "its part", "$fragment-parent": "Plain Parent" });
    const get = makeTiddlerGetReactor(r.opts);
    const at = async (title: string) => (await get({ ...A, title }, ctx()))["tiddler"] as Record<string, unknown>;
    expect(await at(`${ROOT}#/called`)).toMatchObject({ position: "slot", family: ROOT });
    expect(await at("lar:///t/gone#/a/b")).toMatchObject({ position: "slot", family: "lar:///t/gone", orphan: true });
    expect(await at("Plain Parent")).toMatchObject({ position: "root", family: "Plain Parent" });
    const stray = await at(`${ROOT}#/stray`);
    expect(stray).toMatchObject({ position: "plain" });
    expect(stray["family"]).toBeUndefined();
    // The door that deletes reads the same law: the stray leaves as a plain tiddler, the called slot refuses.
    const del = makeTiddlerDeleteReactor(r.opts);
    expect(await del({ ...A, title: `${ROOT}#/called` }, ctx())).toMatchObject({ decision: "refused", refusal: "tiddler-delete-in-a-family" });
    expect(await del({ ...A, title: `${ROOT}#/stray` }, ctx())).toMatchObject({ decision: "removed", retracted: [`${ROOT}#/stray`] });
  });

  test("family-delete-lands-one-change: `family: true` on a root the working layer alone holds retracts the root and its slots in ONE store change, no tombstone raised; a path child and an inbound reference stay, named under leaves; CONTROL: without the flag nothing moves", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(wiki));
    wiki.addTiddler({ title: `${MEME}/child`, type: CARRIER, text: "a path child, its own meme" });
    await r.hold(DAEMON, [MEME, `${MEME}#/a`, `${MEME}#/b`, `${MEME}/child`]);
    const calls: Array<{ tombstones: readonly string[]; retracts: readonly string[] | undefined; bag: unknown }> = [];
    const writeFamily = r.composite.writeFamily.bind(r.composite);
    r.composite.writeFamily = async (puts, tombstones, origin, options) => { calls.push({ tombstones, retracts: options?.retracts, bag: options?.bag }); return writeFamily(puts, tombstones, origin, options); };
    const del = makeTiddlerDeleteReactor(r.opts);
    expect(await del({ ...A, title: MEME }, ctx())).toMatchObject({ decision: "refused" });
    expect(calls).toHaveLength(0);
    const out = await del({ ...A, title: MEME, family: true }, ctx());
    expect(out).toMatchObject({ decision: "removed", retracted: [MEME, `${MEME}#/a`, `${MEME}#/b`], consequence: { position: "root", family: MEME, refusals: [] } });
    expect((out["consequence"] as Consequence).leaves).toContainEqual({ title: `${MEME}/child`, why: "path-child-stands-as-its-own-meme" });
    expect(calls).toEqual([{ tombstones: [], retracts: [MEME, `${MEME}#/a`, `${MEME}#/b`], bag: DAEMON }]);
    // The answer stays bounded: versions name the family and what it leaves, never the wiki's other dozen notes.
    expect(Object.keys((out["consequence"] as Consequence).versions).sort()).toEqual([MEME, `${MEME}#/a`, `${MEME}#/b`, `${MEME}/child`]);
    expect(out).toMatchObject({ mode: "plain", tombstoned: [] });
    for (const title of [MEME, `${MEME}#/a`, `${MEME}#/b`]) expect(await r.composite.storeForBag(DAEMON)!.get(title)).toBeNull();
    // The shore lands the store's change in the wiki (the rig's subscription stands in for the island adaptor).
    await r.landed();
    expect(wiki.tiddlerExists(MEME)).toBe(false);
    expect(wiki.tiddlerExists(`${MEME}#/a`)).toBe(false);
    expect(wiki.tiddlerExists(`${MEME}/child`)).toBe(true);
  });

  test("family-delete of a slot: an orphan subtree leaves as one change under the flag; a slot its parent calls leaves by the cut, the call going with it", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(wiki));
    wiki.addTiddler({ title: "lar:///t/gone#/a", type: CARRIER, text: "orphan", "$fragment-parent": "lar:///t/gone" });
    wiki.addTiddler({ title: "lar:///t/gone#/a/b", type: CARRIER, text: "orphan child", "$fragment-parent": "lar:///t/gone#/a" });
    const del = makeTiddlerDeleteReactor(r.opts);
    const called = await del({ ...A, title: `${MEME}#/a`, family: true }, ctx());
    expect(called).toMatchObject({ decision: "removed", mode: "cut", parent: MEME, tombstoned: expect.arrayContaining([`${MEME}#/a`]) });
    expect(wiki.tiddlerExists(`${MEME}#/a`)).toBe(false);
    expect(wiki.getTiddlerText(MEME)).not.toContain("kahea");
    expect(await del({ ...A, title: "lar:///t/gone#/a", family: true }, ctx())).toMatchObject({ decision: "removed", retracted: ["lar:///t/gone#/a", "lar:///t/gone#/a/b"] });
    await r.landed();
    expect(wiki.tiddlerExists("lar:///t/gone#/a/b")).toBe(false);
  });

  test("delete-names-its-meaning: a title standing in three layers. `reveal` retracts the top record and the wiki reads the middle layer's text; `kapae` reads not-found while both lower records still stand in their bags; CONTROL: an unknown mode refuses by name", async () => {
    const seed = async () => {
      const r = await rig({ personal: true });
      const o = { kind: "lares-verb", requestId: "seed" } as const;
      await r.composite.storeForBag(CANON)!.put({ tiddler: { title: "Tri", text: "canon words" }, meta: {} }, o);
      await r.composite.storeForBag(DAEMON)!.put({ tiddler: { title: "Tri", text: "working words" }, meta: {} }, o);
      await r.composite.storeForBag(PERSONAL)!.put({ tiddler: { title: "Tri", text: "personal words" }, meta: {} }, o);
      await r.landed();
      expect(r.engine.wiki.getTiddlerText("Tri")).toBe("personal words");
      return r;
    };
    const live = async (r: Awaited<ReturnType<typeof seed>>, bag: string) => { const rec = await r.composite.storeForBag(bag)!.get("Tri"); return rec && !rec.meta?.deleted ? (rec.tiddler as Record<string, unknown>)["text"] : rec ? "(kapae)" : null; };
    const both: Cap = async (access, bag) => (bag === DAEMON || bag === PERSONAL || access === "read" ? { ok: true } : { ok: false, reason: "no-grant" });

    // REVEAL: the top record retracts to absent; the working layer's record surfaces.
    const a = await seed();
    const revealed = await makeTiddlerDeleteReactor(a.opts)({ ...A, title: "Tri", mode: "reveal" }, ctx(both));
    expect(revealed).toMatchObject({ decision: "removed", mode: "reveal", tombstoned: [], retracted: ["Tri"],
      consequence: { acts: [{ title: "Tri", act: "retract", bag: PERSONAL, holds: [PERSONAL, DAEMON, CANON], reveals: DAEMON }] } });
    await a.landed();
    expect(a.engine.wiki.getTiddlerText("Tri")).toBe("working words");
    expect((await makeTiddlerGetReactor(a.opts)({ ...A, title: "Tri" }, ctx(both)))["tiddler"]).toMatchObject({ bag: DAEMON, fields: { text: "working words" } });
    expect([await live(a, PERSONAL), await live(a, DAEMON), await live(a, CANON)]).toEqual([null, "working words", "canon words"]);

    // NO MODE NAMED over a title lower layers hold: the delete refuses and names both meanings; nothing moves.
    const b = await seed();
    expect(await makeTiddlerDeleteReactor(b.opts)({ ...A, title: "Tri" }, ctx(both))).toMatchObject({ decision: "refused", refusal: "delete-mode-needed", tombstoned: [], retracted: [] });
    expect(b.engine.wiki.getTiddlerText("Tri")).toBe("personal words");
    // KĀPAE: a tombstone where the top record stands shadows both records beneath; they stay in their bags.
    const shadowed = await makeTiddlerDeleteReactor(b.opts)({ ...A, title: "Tri", mode: "kapae" }, ctx(both));
    expect(shadowed).toMatchObject({ decision: "removed", mode: "kapae", tombstoned: ["Tri"], retracted: [],
      consequence: { acts: [{ title: "Tri", act: "tombstone", bag: PERSONAL, holds: [PERSONAL, DAEMON, CANON], shadowed: [DAEMON, CANON] }] } });
    await b.landed();
    expect(b.engine.wiki.tiddlerExists("Tri")).toBe(false);
    expect((await makeTiddlerGetReactor(b.opts)({ ...A, title: "Tri" }, ctx(both)))["tiddler"]).toBeNull();
    expect([await live(b, PERSONAL), await live(b, DAEMON), await live(b, CANON)]).toEqual(["(kapae)", "working words", "canon words"]);

    // A face that writes the working layer alone: the kāpae lands there only where the top record rests beneath it; a
    // reveal of a record in a layer the face cannot write refuses by name and moves nothing.
    const c = await seed();
    const refused = await makeTiddlerDeleteReactor(c.opts)({ ...A, title: "Tri", mode: "reveal" }, ctx());
    expect(refused).toMatchObject({ decision: "refused", refusal: "reveal-top-unwritable", tombstoned: [], retracted: [] });
    expect(c.engine.wiki.getTiddlerText("Tri")).toBe("personal words");
    await expect(makeTiddlerDeleteReactor(c.opts)({ ...A, title: "Tri", mode: "burn" }, ctx(both))).rejects.toMatchObject({ reason: "delete-mode-unknown" });
  });

  test("a kāpae over a canon record lands in the working layer and names the layer it shadows; a reveal of it refuses, since no hand retracts canon here", async () => {
    const r = await rig();
    await r.composite.storeForBag(CANON)!.put({ tiddler: { title: "Canon Note", text: "house words" }, meta: {} }, { kind: "lares-verb", requestId: "seed" });
    await r.landed();
    const del = makeTiddlerDeleteReactor(r.opts);
    expect(await del({ ...A, title: "Canon Note", mode: "reveal" }, ctx())).toMatchObject({ decision: "refused", refusal: "reveal-top-unwritable" });
    expect(await del({ ...A, title: "Canon Note" }, ctx())).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });
    expect(await del({ ...A, title: "Canon Note", mode: "kapae" }, ctx())).toMatchObject({ decision: "removed", mode: "kapae",
      consequence: { acts: [{ title: "Canon Note", act: "tombstone", bag: DAEMON, shadows: CANON, holds: [CANON], shadowed: [CANON] }] } });
    await r.landed();
    expect(r.engine.wiki.tiddlerExists("Canon Note")).toBe(false);
    expect(((await r.composite.storeForBag(CANON)!.get("Canon Note"))!.tiddler as Record<string, unknown>)["text"]).toBe("house words");
  });

  test("delete-plain-by-default: a title the working layer alone holds leaves plainly through the wiki's own deleteTiddler, the consequence reading a retract and no tombstone; CONTROL: a title a lower layer also holds refuses `delete-mode-needed` with no mode named, names both meanings, and moves nothing", async () => {
    const r = await rig();
    const o = { kind: "lares-verb", requestId: "seed" } as const;
    await r.composite.storeForBag(DAEMON)!.put({ tiddler: { title: "Solo", text: "mine alone" }, meta: {} }, o);
    await r.composite.storeForBag(CANON)!.put({ tiddler: { title: "Dup", text: "house words" }, meta: {} }, o);
    await r.composite.storeForBag(DAEMON)!.put({ tiddler: { title: "Dup", text: "my words" }, meta: {} }, o);
    await r.landed();
    const del = makeTiddlerDeleteReactor(r.opts);
    expect(await del({ ...A, title: "Solo" }, ctx())).toMatchObject({ decision: "removed", mode: "plain", tombstoned: [], retracted: ["Solo"],
      consequence: { acts: [{ title: "Solo", act: "retract", bag: DAEMON, holds: [DAEMON], reveals: null }] } });
    await r.landed();
    // The wiki's own deleteTiddler took it (work/delete-native); the shore routes the store's retract as a hand's delete
    // routes (`island-adaptor` `_leavesAs`), so this rig, which mounts no shore from the wiki back down, reads the wiki alone.
    expect(r.engine.wiki.tiddlerExists("Solo")).toBe(false);
    const needed = await del({ ...A, title: "Dup" }, ctx());
    expect(needed).toMatchObject({ decision: "refused", refusal: "delete-mode-needed", tombstoned: [], retracted: [] });
    expect(String(needed["why"])).toContain("way=kapae");
    expect(String(needed["why"])).toContain("way=reveal");
    expect(String(needed["why"])).toContain(CANON);
    expect(r.engine.wiki.getTiddlerText("Dup")).toBe("my words");
    // A record that rests beneath the working layer alone (canon) leaves only by a kāpae: no mode named refuses toward it.
    await r.composite.storeForBag(CANON)!.put({ tiddler: { title: "Canon Only", text: "house words" }, meta: {} }, o);
    await r.landed();
    const canonOnly = await del({ ...A, title: "Canon Only" }, ctx());
    expect(canonOnly).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });
    expect(String(canonOnly["why"])).toContain("way=kapae");
    expect(r.engine.wiki.tiddlerExists("Canon Only")).toBe(true);
  });

  test("temp-yields-to-its-writer: a session record the cascade carried up into the wiki's temp slot (registered nowhere, so no cap names it) leaves on a plain delete by the face that writes the working layer, the proof its put rode; CONTROL: a face with no write on the working layer refuses `cap-denied` and the record stays", async () => {
    const TEMP = wikiSlotUri("daemon", "temp");
    const STATE = "$:/state/lares/test/yin";
    const o = { kind: "lares-verb", requestId: "seed" } as const;
    const r = await rig();
    r.composite.addLayer({ bagId: TEMP, store: new MemoryTiddlerStore(TEMP), writable: true, defaultWritable: false });
    await r.composite.storeForBag(TEMP)!.put({ tiddler: { title: STATE, text: "a fact" }, meta: {} }, o);
    await r.landed();
    expect(r.engine.wiki.getTiddlerText(STATE)).toBe("a fact");
    const del = makeTiddlerDeleteReactor(r.opts);
    // `writer` admits the working layer alone and names no temp grant: the temp slot answers by the working layer's proof.
    await expect(del({ ...A, title: STATE }, ctx(reader))).rejects.toThrow(/cap-denied: admin on .*daemon/);
    expect(await r.composite.storeForBag(TEMP)!.get(STATE)).toMatchObject({ tiddler: { text: "a fact" } });
    expect(await del({ ...A, title: STATE }, ctx())).toMatchObject({ decision: "removed", mode: "plain", tombstoned: [], retracted: [STATE] });
    await r.landed();
    // No tombstone rises in the working layer; the wiki's own deleteTiddler took the record (the shore routes it down to temp).
    expect(await r.composite.storeForBag(DAEMON)!.get(STATE)).toBeNull();
    expect(r.engine.wiki.tiddlerExists(STATE)).toBe(false);
  });

  test("unread-beneath-asks-the-mode: a recipe slot beneath the working layer the composer could not reach, or a stand-in for an unread document beneath it, counts as holding the title, so a plain delete refuses `delete-mode-needed` and a bare kāpae over it stays; CONTROL: an unread slot above the working layer leaves the plain delete and the bare retract plain", async () => {
    const UNREAD = "lar:///ha.ka.ba/bags/corpus/unread";
    const ABOVE = "lar:///ha.ka.ba/bags/corpus/above";
    const o = { kind: "lares-verb", requestId: "seed" } as const;
    const seed = async (r: Awaited<ReturnType<typeof rig>>): Promise<void> => {
      const working = r.composite.storeForBag(DAEMON)!;
      await working.put({ tiddler: { title: "Solo", text: "mine alone" }, meta: {} }, o);
      await working.put({ tiddler: { title: "Ghost", text: "gone" }, meta: {} }, o);
      await working.tombstone("Ghost", o);
      await r.landed();
    };
    // An unreached slot beneath the working layer (top-first order: working, the unread slot, canon).
    const r = await rig();
    await seed(r);
    r.composite.markUnreached([DAEMON, UNREAD, CANON], [UNREAD]);
    const del = makeTiddlerDeleteReactor(r.opts);
    const needed = await del({ ...A, title: "Solo" }, ctx());
    expect(needed).toMatchObject({ decision: "refused", refusal: "delete-mode-needed", tombstoned: [], retracted: [] });
    expect(String(needed["why"])).toContain("an unread layer");
    expect(r.engine.wiki.getTiddlerText("Solo")).toBe("mine alone");
    expect(await del({ ...A, title: "Ghost" }, ctx())).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });
    expect((await r.composite.storeForBag(DAEMON)!.get("Ghost"))?.meta?.deleted).toBeTruthy();
    expect(await del({ ...A, title: "Solo", mode: "kapae" }, ctx())).toMatchObject({ decision: "removed", mode: "kapae", tombstoned: ["Solo"] });

    // A mounted stand-in beneath the working layer reads unknown the same way.
    const s = await rig();
    const standIn = Object.assign(new MemoryTiddlerStore(UNREAD), { unknown: () => true });
    s.composite.addLayer({ bagId: UNREAD, store: standIn, writable: false }, 1);
    await seed(s);
    const sdel = makeTiddlerDeleteReactor(s.opts);
    expect(await sdel({ ...A, title: "Solo" }, ctx())).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });
    expect(await sdel({ ...A, title: "Ghost" }, ctx())).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });

    // CONTROL: the unread slot stands above the working layer, so nothing beneath stays unknown.
    const c = await rig();
    await seed(c);
    c.composite.markUnreached([ABOVE, DAEMON, CANON], [ABOVE]);
    const cdel = makeTiddlerDeleteReactor(c.opts);
    expect(await cdel({ ...A, title: "Solo" }, ctx())).toMatchObject({ decision: "removed", mode: "plain", retracted: ["Solo"] });
    expect(await cdel({ ...A, title: "Ghost" }, ctx())).toMatchObject({ decision: "removed", mode: "plain", retracted: ["Ghost"] });
  });

  test("retract-a-bare-kapae: a tombstone that shadows nothing retracts under a plain delete, leaving no record at all; a meme's tombstoned family retracts whole under `family`; CONTROL: a kāpae over a canon record refuses with no mode named, and `reveal` retracts it so canon surfaces", async () => {
    const r = await rig();
    const o = { kind: "lares-verb", requestId: "seed" } as const;
    const working = r.composite.storeForBag(DAEMON)!;
    await working.put({ tiddler: { title: "Ghost", text: "gone" }, meta: {} }, o);
    await working.tombstone("Ghost", o);
    for (const title of [MEME, `${MEME}#/a`]) { await working.put({ tiddler: { title, text: "x" }, meta: {} }, o); await working.tombstone(title, o); }
    await r.composite.storeForBag(CANON)!.put({ tiddler: { title: "Veiled", text: "house words" }, meta: {} }, o);
    await working.put({ tiddler: { title: "Veiled", text: "mine" }, meta: {} }, o);
    await working.tombstone("Veiled", o);
    await r.landed();
    expect(r.engine.wiki.tiddlerExists("Ghost")).toBe(false);
    const del = makeTiddlerDeleteReactor(r.opts);
    expect(await del({ ...A, title: "Ghost" }, ctx())).toMatchObject({ decision: "removed", mode: "plain", tombstoned: [], retracted: ["Ghost"] });
    expect(await working.get("Ghost")).toBeNull();
    // A tombstone that already stands answers a kāpae as absent: nothing moves.
    expect(await del({ ...A, title: MEME, mode: "kapae" }, ctx())).toMatchObject({ decision: "absent" });
    expect(await del({ ...A, title: MEME }, ctx())).toMatchObject({ decision: "refused", refusal: "tiddler-delete-in-a-family" });
    expect(await del({ ...A, title: MEME, family: true }, ctx())).toMatchObject({ decision: "removed", mode: "plain", retracted: [MEME, `${MEME}#/a`] });
    expect([await working.get(MEME), await working.get(`${MEME}#/a`)]).toEqual([null, null]);
    const veiled = await del({ ...A, title: "Veiled" }, ctx());
    expect(veiled).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });
    expect(String(veiled["why"])).toContain("way=reveal");
    expect(r.engine.wiki.tiddlerExists("Veiled")).toBe(false);
    expect(await del({ ...A, title: "Veiled", mode: "reveal" }, ctx())).toMatchObject({ decision: "removed", mode: "reveal", retracted: ["Veiled"],
      consequence: { acts: [{ title: "Veiled", act: "retract", bag: DAEMON, reveals: CANON }] } });
    await r.landed();
    expect(r.engine.wiki.getTiddlerText("Veiled")).toBe("house words");
    // Nothing left to retract answers absent, as before.
    expect(await del({ ...A, title: "Ghost" }, ctx())).toMatchObject({ decision: "absent" });
  });

  test("a family reveal retracts the members this hand holds and keeps the rest: a working copy of a canon root retracts, the canon slots stay named under leaves, and the wiki reads canon's root again", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    await r.hold(CANON, [MEME, `${MEME}#/a`]);
    const canonRoot = (await r.composite.storeForBag(CANON)!.get(MEME))!;
    await r.composite.storeForBag(DAEMON)!.put({ tiddler: { ...canonRoot.tiddler, status: "mine" }, meta: {} }, { kind: "lares-verb", requestId: "seed" });
    await r.landed();
    expect(r.engine.wiki.getTiddler(MEME)!.fields["status"]).toBe("mine");
    const out = await makeTiddlerDeleteReactor(r.opts)({ ...A, title: MEME, family: true, mode: "reveal" }, ctx());
    expect(out).toMatchObject({ decision: "removed", mode: "reveal", retracted: [MEME], tombstoned: [],
      consequence: { acts: [{ title: MEME, act: "retract", bag: DAEMON, holds: [DAEMON, CANON], reveals: CANON }] } });
    expect((out["consequence"] as Consequence).leaves).toContainEqual({ title: `${MEME}#/a`, why: `reveal-keeps:${CANON}` });
    await r.landed();
    expect(r.engine.wiki.tiddlerExists(MEME)).toBe(true);
    expect(r.engine.wiki.getTiddler(MEME)!.fields["status"]).toBeUndefined();
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/a`)).toBe(true);
  });

  test("the bare root answers from the topmost layer: a working-layer carrier at the bearing answers over canon naming its layer, a reveal returns canon, and a bearing no layer seats answers absent", async () => {
    const r = await rig();
    const o = { kind: "lares-verb", requestId: "seed" } as const;
    const BARE = "lar:///library.oracle.speaks";
    const TYPE = "lar:///ha.ka.ba/lares/api";
    const seat = (bag: string, role: string) =>
      r.composite.storeForBag(bag)!.put({ tiddler: { title: BARE, role, tags: [TYPE], text: `! library.oracle.speaks ~ ${role}` }, meta: {} }, o);
    await seat(CANON, "canon line");
    await r.landed();
    const get = makeTiddlerGetReactor(r.opts);
    const canon = await get({ ...A, title: BARE }, ctx());
    expect(canon).toMatchObject({ title: BARE, tiddler: { bag: CANON, fields: { role: "canon line" } } });
    expect(String(canon["has"])).toContain(`layer/${CANON}`);
    expect(canon["address"]).toBeUndefined();
    // A working-layer carrier at the bearing answers over canon, and the has line names the working bag.
    await seat(DAEMON, "working line");
    await r.landed();
    const working = await get({ ...A, title: BARE }, ctx());
    expect(working).toMatchObject({ title: BARE, tiddler: { bag: DAEMON, fields: { role: "working line" } } });
    expect(String(working["has"])).toContain(`layer/${DAEMON}`);
    const del = makeTiddlerDeleteReactor(r.opts);
    // The reveal retracts the working carrier, and canon answers the bearing again.
    expect(await del({ ...A, title: BARE, mode: "reveal" }, ctx())).toMatchObject({ decision: "removed", mode: "reveal", retracted: [BARE],
      consequence: { acts: [{ title: BARE, act: "retract", bag: DAEMON, reveals: CANON }] } });
    await r.landed();
    expect(await get({ ...A, title: BARE }, ctx())).toMatchObject({ title: BARE, tiddler: { bag: CANON, fields: { role: "canon line" } } });
    // CONTROL: an address no layer seats answers absent under its own title.
    expect(await get({ ...A, title: "lar:///oracle.nothing.seats" }, ctx())).toEqual({ recipe: "default", title: "lar:///oracle.nothing.seats", tiddler: null, miss: { kind: "nothing-here" } });
  });

  test("a hidden record never enters a consequence: a slot another bag answers stays out of a face that holds no read on that bag", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(wiki));
    wiki.addTiddler({ title: `${MEME}#/sealed`, type: CARRIER, text: "theirs", "$fragment-parent": MEME, "$origin-bag": bagUri("sealed") });
    const only: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const out = await makeTiddlerDeleteReactor(r.opts)({ ...A, title: MEME }, ctx(only));
    expect(JSON.stringify(out)).not.toContain("sealed");
    const whole = await makeTiddlerDeleteReactor(r.opts)({ ...A, title: MEME }, ctx());
    // The face that reads it names it: a plain delete cannot remove it from that bag, so it rides `leaves`, and the kāpae act would shadow it.
    expect((whole["consequence"] as Consequence).leaves).toContainEqual({ title: `${MEME}#/sealed`, why: `reveal-keeps:${bagUri("sealed")}` });
    const hidden = await makeTiddlerDeleteReactor(r.opts)({ ...A, title: MEME, mode: "kapae" }, ctx());
    expect(tombstonesOf(hidden["consequence"] as Consequence)).toContain(`${MEME}#/sealed`);
  });

  test("wiki-status-names-layers: a reader's face reads every layer read-only; a writer's names the working layer writable and canon read-only", async () => {
    const r = await rig();
    const status = makeWikiStatusReactor(r.opts);
    const asWriter = await status({ ...A }, ctx(writer));
    expect(asWriter).toMatchObject({ recipe: "default", working: DAEMON });
    expect(asWriter["layers"]).toEqual([
      { bag: CANON, mounted: "read-only", read: true, write: false },
      { bag: DAEMON, mounted: "writable", read: true, write: true, working: true },
    ]);
    const asReader = await status({ ...A }, ctx(reader));
    expect((asReader["layers"] as Array<{ write: boolean }>).every((l) => l.write === false)).toBe(true);
    expect((asReader["layers"] as Array<{ read: boolean }>).every((l) => l.read === true)).toBe(true);
  });

  test("RED: wiki-status reads a mounted canon layer promotion-only: a write reaches canon by action verb alone, so no lane write lands there; the working layer stays writable", async () => {
    const r = await rig();
    // A named wiki's engine mounts its canon bag writable (the routing, which `defaultWritable: false` keeps off canon); status must not call that a write door.
    const GARDEN = bagUri("garden");
    const composite = new CompositeStore();
    composite.addLayer({ bagId: GARDEN, store: new MemoryTiddlerStore(GARDEN), writable: true });
    composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true, defaultWritable: true });
    const opts: TiddlerVerbOptions = { ...r.opts, composite, wiki: { slug: "lares", gate: GARDEN } };
    const asWriter = await makeWikiStatusReactor(opts)({ recipe: "lares" }, ctx(writer));
    expect(asWriter["layers"]).toEqual([
      { bag: GARDEN, mounted: "promotion-only", read: true, write: false },
      { bag: DAEMON, mounted: "writable", read: true, write: true, working: true },
    ]);
  });

  test("the caller's face decides reach: a face with no read on the anchor refuses every read; a wiki this island reaches no engine for refuses by name", async () => {
    const r = await rig();
    await expect(makeWikiFilterReactor(r.opts)({ ...A, filter: "[tag[memory]]" }, ctx(stranger))).rejects.toThrow(/cap-denied: read/);
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: "Note 01" }, ctx(stranger))).rejects.toThrow(/cap-denied: read/);
    await expect(makeWikiRenderReactor(r.opts)({ ...A, title: "Note 01" }, ctx(stranger))).rejects.toThrow(/cap-denied: read/);
    // A call naming neither recipe nor bag reads the worn face's daemon wiki, `recipe: "default"`.
    expect(await makeWikiFilterReactor(r.opts)({ filter: "[tag[memory]limit[2]]" }, ctx())).toMatchObject({ recipe: "default", titles: ["Note 01", "Note 02"] });
    await expect(makeWikiFilterReactor(r.opts)({ recipe: "lares", filter: "[tag[memory]]" }, ctx())).rejects.toMatchObject({ reason: "wiki-unreached" });
    await expect(makeWikiStatusReactor(r.opts)({ recipe: "lares" }, ctx())).rejects.toMatchObject({ reason: "wiki-unreached" });
    await expect(makeWikiStatusReactor(r.opts)({ bag: "lares" }, ctx())).rejects.toMatchObject({ reason: "wiki-not-anchored" });
  });

  test("RED: a named wiki answers in its own engine, never the anchor's: every verb asks the named wiki's door, and every answer names the wiki", async () => {
    const anchor = await rig();
    const named = await rig();
    named.engine.wiki.addTiddler({ title: "Only in lares", tags: "memory", text: "the named wiki's own" });
    const asked: Array<{ slug: string; write: boolean }> = [];
    const opts: TiddlerVerbOptions = { ...anchor.opts, wikis: { of: async (slug, need) => { asked.push({ slug, ...need }); return slug === "lares" ? { tw5: named.engine, composite: named.composite } : null; } } };
    const seen = await makeWikiFilterReactor(opts)({ recipe: "lares", filter: "[[Only in lares]] [[Other]]" }, ctx());
    expect(seen).toMatchObject({ recipe: "lares", titles: ["Only in lares", "Other"] });
    expect(await makeWikiFilterReactor(opts)({ ...A, filter: "[[Only in lares]is[tiddler]]" }, ctx()), "the anchor reads none of it").toMatchObject({ recipe: "default", titles: [] });
    const put = await makeTiddlerPutReactor(opts)({ recipe: "lares", title: "Landed in lares", text: "x" }, ctx());
    expect(put).toMatchObject({ recipe: "lares", decision: "put", bag: DAEMON });
    expect(named.engine.wiki.tiddlerExists("Landed in lares")).toBe(true);
    expect(anchor.engine.wiki.tiddlerExists("Landed in lares")).toBe(false);
    expect(await makeWikiStatusReactor(opts)({ recipe: "lares" }, ctx())).toMatchObject({ recipe: "lares", working: DAEMON });
    expect(asked).toEqual([{ slug: "lares", write: false }, { slug: "lares", write: true }, { slug: "lares", write: false }]);
    await expect(makeWikiFilterReactor(opts)({ recipe: "elsewhere", filter: "[all[]]" }, ctx())).rejects.toMatchObject({ reason: "wiki-unreached" });
    await expect(makeWikiFilterReactor(opts)({ recipe: "daemon", filter: "[all[]]" }, ctx()), "the daemon wiki answers to default alone").rejects.toMatchObject({ reason: "wiki-unreached" });
  });

  test("the vessel's herm landings ride the daemon's put (`hermPut`): a load bill's fact lands in the herm wiki, never the anchor", async () => {
    const anchor = await rig();
    const herm = await rig();
    const opts: TiddlerVerbOptions = { ...anchor.opts, wikis: { of: async (slug) => (slug === "herm" ? { tw5: herm.engine, composite: herm.composite } : null) } };
    const put = makeTiddlerPutReactor(opts);
    const reading = { documentId: "aC6pi6TJ1ZNxprobe", ops: 885_488, changes: 5_137, loadMs: 2_445, engineBytes: 3_227_516_928, raisedBytes: 3_167_748_096 };
    const waits: string[] = [];
    const book = loadBillBook({ place: () => ({ bag: "lar:///ha.ka.ba/wikis/daemon/working", sealed: true }), log: (line) => waits.push(line) });
    book.hear(reading);
    await book.bind(hermPut((verb, args) => { expect(verb).toBe("tiddler-put"); return put(args, ctx()); }, "herm"));
    expect(waits).toEqual([]);
    expect(book.owed()).toEqual([]);
    const title = `${LOAD_BILL}${reading.documentId}`;
    expect(herm.engine.wiki.getTiddler(title)?.fields).toMatchObject({ ops: "885488", "raised-bytes": "3167748096", sealed: "yes", bag: "lar:///ha.ka.ba/wikis/daemon/working" });
    expect(anchor.engine.wiki.tiddlerExists(title)).toBe(false);
    // The lei board and the restand proposal ride the same door, and land whole.
    const door = hermPut((_verb, args) => put(args, ctx()), "herm");
    await door(leiBoardVerb(1, [], "act-1", "hand"));
    expect(herm.engine.wiki.getTiddler(`${PULAMA_BOARD}h1`)?.fields).toMatchObject({ face: "1", "caused-by": "act-1", giver: "hand" });
    await door(restandProposalVerb({ act: "alert", kind: "reboot-pending", why: "the floor moved its code" } as never));
    expect(herm.engine.wiki.getTiddler(RESTAND_PROPOSAL_TITLE)?.fields).toMatchObject({ giver: "floor", cause: "reboot-pending" });
  });


  test("a record another bag answers stays out of a face that holds no read on that bag", async () => {
    const r = await rig();
    r.engine.wiki.addTiddler({ title: "Sealed", tags: "memory", text: "theirs", "$origin-bag": bagUri("sealed") });
    const only: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const out = await makeWikiFilterReactor(r.opts)({ ...A, filter: "[tag[memory]]" }, ctx(only));
    expect(out["titles"]).not.toContain("Sealed");
    expect(out).toMatchObject({ total: 12 });
    expect(await makeWikiFilterReactor(r.opts)({ ...A, filter: "[[Sealed]] [[Other]]" }, ctx(only))).toMatchObject({ titles: ["Other"], total: 1, withheld: 1 });
    await expect(makeTiddlerGetReactor(r.opts)({ ...A, title: "Sealed" }, ctx(only))).rejects.toThrow(/cap-denied: read on .*sealed/);
  });
});

describe.skipIf(wikiSkip)(`the reader's view: a filter and a render compute over what the face may read${skipNote}`, () => {
  test("native output selects per source, applies a template and variables, and skips empty filenames", async () => {
    const r = await rig();
    const WORKING = wikiSlotUri("notes", "working");
    r.engine.wiki.addTiddler({ title: WORKING_POINTER, text: WORKING });
    const templateText = "<$text text=<<label>>/>:<$text text=<<currentTiddler>>/>:<$text text=<<storyTiddler>>/>:{{Note 01}}";
    r.engine.wiki.addTiddler({ title: "ExportTemplate", type: "text/vnd.tiddlywiki", text: templateText });
    r.engine.wiki.addTiddler({ title: "Sealed", text: "private words", "$origin-bag": bagUri("sealed") });
    const output = makeWikiRenderOutReactor({ ...r.opts, wiki: { slug: "notes", gate: WORKING } });
    const writing: Cap = async (access, bag) => (access === "read" && bag !== bagUri("sealed")) || (access === "admin" && bag === WORKING) ? { ok: true } : { ok: false, reason: "no-grant" };
    const ask = { recipe: "notes", output: "workspace", filter: "[[Note 01]] [[Note 02]]", filename: "[is[tiddler]match[Note 01]addsuffix[.html]]", template: "ExportTemplate", variables: { label: "sent" } };
    const answer = await output(ask, ctx(writing));
    expect(answer).toMatchObject({ files: [{ name: "Note 01.html", source: "Note 01" }], skipped: ["Note 02"] });
    const native = r.engine.$tw.wiki as unknown as { parseTiddler(title: string): object; makeWidget(parser: object, options: { variables: Record<string, string> }): { render(container: object, sibling: null): void } };
    const container = r.engine.$tw.fakeDocument.createElement("div");
    native.makeWidget(native.parseTiddler("ExportTemplate"), { variables: { label: "sent", currentTiddler: "Note 01", storyTiddler: "Note 01" } }).render(container, null);
    expect((answer["files"] as Array<{ text: string }>)[0]!.text).toBe(container.innerHTML);
    r.engine.wiki.addTiddler({ title: "ExportTemplate", type: "text/vnd.tiddlywiki", text: `${templateText} {{Sealed}}` });
    const denied = await output(ask, ctx(writing));
    expect((denied["files"] as Array<{ text: string }>)[0]!.text).not.toContain("private words");
    expect(await output({ ...ask, filter: "[[Sealed]]", template: undefined }, ctx(writing))).toMatchObject({ files: [] });
    await expect(output({ ...ask, filter: "[[Note 01]]" }, ctx(reader))).rejects.toThrow(/render-output-grant-denied/);
  });
  test("the filename filter runs under the house widget over the reader's view: a house function resolves in it as in the selection", async () => {
    const r = await rig();
    const WORKING = wikiSlotUri("notes", "working");
    r.engine.wiki.addTiddler({ title: WORKING_POINTER, text: WORKING });
    r.engine.wiki.addTiddler({ title: "Road A", tags: "stage/road road/state/open", text: "open road" });
    const output = makeWikiRenderOutReactor({ ...r.opts, wiki: { slug: "notes", gate: WORKING } });
    const writing: Cap = async (access, bag) => access === "read" || (access === "admin" && bag === WORKING) ? { ok: true } : { ok: false, reason: "no-grant" };
    const answer = await output({ recipe: "notes", output: "workspace", filter: "[[Note 01]]", filename: "[is[tiddler]addsuffix[.html]] :filter[all[tiddlers]lares.road[open]count[]!match[0]]" }, ctx(writing));
    expect(await makeWikiFilterReactor(r.opts)({ ...A, filter: "[lares.road[open]]" }, ctx(writing)), "the selection resolves the same house function").toMatchObject({ titles: ["Road A"] });
    expect(answer).toMatchObject({ files: [{ name: "Note 01.html", source: "Note 01" }], skipped: [] });
  });
  test("reach-holds-inside-the-engine: a filter that reads a withheld title's text by name, or by iteration, answers none of it; CONTROL: a readable title's text answers", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    const titles = async (f: string, cap?: Cap) => (await filter({ ...A, filter: f }, ctx(cap)))["titles"] as string[];
    expect(await titles("[[Note 01]get[text]]")).toEqual(["the first note"]);
    expect(await titles("[[$:/temp/lares/secret]get[text]]")).toEqual([]);
    expect(await titles("[all[tiddlers]prefix[$:/temp/lares/]get[text]]")).toEqual([]);
    // A text reference to a hidden record reads exactly as one to a record that never stood.
    expect(await titles("[{$:/temp/lares/secret}]")).toEqual(await titles("[{Nowhere}]"));
    expect(await titles("[{$:/temp/lares/secret}]")).not.toContain("device-local");
    expect(await titles("[[$:/temp/lares/secret]is[tiddler]]")).toEqual([]);
    // A record another bag answers reads the same way to a face that holds no read on that bag.
    r.engine.wiki.addTiddler({ title: "Sealed", tags: "memory", text: "theirs", "$origin-bag": bagUri("sealed") });
    const only: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    expect(await titles("[[Sealed]get[text]]", only)).toEqual([]);
    expect(await titles("[tag[memory]get[text]search[theirs]]", only)).toEqual([]);
    expect(await titles("[[Sealed]get[text]]")).toEqual(["theirs"]);
  });

  test("hidden citers never reach a target through the reader view", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/state/";
    const target = `${base}target`, hidden = `${base}hidden`;
    r.engine.wiki.addTiddler({ title: target, text: "", "$origin-bag": DAEMON });
    r.engine.wiki.addTiddler({ title: hidden, text: `See ${target}`, "$origin-bag": bagUri("sealed") });
    const only: Cap = async (_access, bag) => bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" };
    const filter = makeWikiFilterReactor(r.opts);
    const titles = async (f: string, cap: Cap) => (await filter({ ...A, filter: f }, ctx(cap)))["titles"] as string[];
    expect(await titles(`[[${target}]lar-refs:in[]]`, writer)).toContain(hidden);
    expect(await titles(`[[${target}]lar-refs:in[]]`, only)).not.toContain(hidden);
    expect(await titles("[lares.unreached[]]", only)).toContain(target);
    expect(await titles("[lares.unreached[]]", writer)).not.toContain(target);
  });

  test("reach-holds-inside-the-engine: a render transcludes nothing the face may not read; CONTROL: a readable transclusion renders, and the wiki itself stays whole", async () => {
    const r = await rig();
    r.engine.wiki.addTiddler({ title: "Sealed", text: "theirs", "$origin-bag": bagUri("sealed") });
    const only: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const render = makeWikiRenderReactor(r.opts);
    const span = "A:{{Note 01}} B:{{$:/temp/lares/secret}} C:{{Sealed}} D:<$count filter='[all[tiddlers]prefix[$:/temp/lares/]]'/>";
    expect((await render({ ...A, text: span }, ctx(only)))["text"]).toBe("A:the first note B: C: D:0");
    expect((await render({ ...A, text: span }, ctx()))["text"]).toBe("A:the first note B: C:theirs D:0");
    // The view hides nothing from the wiki's own engine: the records stand, and the engine's own filter still reads them.
    expect(r.engine.wiki.getTiddlerText("$:/temp/lares/secret")).toBe("device-local");
    expect(r.engine.wiki.filterTiddlers("[[$:/temp/lares/secret]get[text]]")).toEqual(["device-local"]);
  });

  // lar:///blank.names-its.cause — a render of a standing template answered 0 bytes with no refusal on a first round after a rest.
  test("blank-names-its-cause: a grant that answers a passing failure once (bag not registered) hid the template's bag and the render answered 0 bytes; the reach asks again, and a real no refuses by name", async () => {
    const r = await rig();
    const TEMPLATE = "lar:///ha.ka.ba/lares/templates/waking-card";
    const TBAG = bagUri("template-shelf");
    r.engine.wiki.addTiddler({ title: TEMPLATE, text: "the whole card", "$origin-bag": TBAG });
    const render = makeWikiRenderReactor(r.opts);
    const span = `<$transclude $tiddler="${TEMPLATE}" $mode="block"/>`;
    // A rested house: the template's bag reads `bag not registered` once, then registers.
    let asks = 0;
    const settling: Cap = async (_access, bag) => bag === DAEMON ? { ok: true } : ++asks === 1 ? { ok: false, kind: "bag-not-registered", bagUrl: bag, reason: `bag not registered: ${bag}` } : { ok: true };
    expect(String((await render({ ...A, text: span }, ctx(settling)))["text"]).trim()).toBe("the whole card");
    // A real no (no grant) refuses by name, never blank; a span that renders text beside the withheld one keeps its words.
    const closed: Cap = async (_access, bag) => bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" };
    await expect(render({ ...A, text: span }, ctx(closed))).rejects.toMatchObject({ reason: "render-template-withheld" });
    await expect(render({ ...A, text: "see: {{Note 01}} " + span }, ctx(closed))).resolves.toMatchObject({ text: "see: the first note " });
    // The title leaves the engine between two waves: a render in the gap refuses by name.
    r.engine.wiki.deleteTiddler(TEMPLATE);
    await expect(render({ ...A, text: span }, ctx())).rejects.toMatchObject({ reason: "render-template-absent" });
    await expect(render({ ...A, text: `{{${TEMPLATE}}}` }, ctx())).rejects.toMatchObject({ reason: "render-template-absent" });
    // A filter that finds nothing, a blank field and a quoted form name no title, so each stays an honest blank.
    for (const text of ["{{{ [tag[no-such-tag]match[x]] }}}", "{{!!no-such-field}}"]) expect((await render({ ...A, text }, ctx()) as { text: string }).text).toBe("");
    // CONTROL: a template that truly renders nothing stays an honest empty render.
    r.engine.wiki.addTiddler({ title: "Quiet", text: "", "$origin-bag": DAEMON });
    expect((await render({ ...A, text: `<$transclude $tiddler="Quiet"/>` }, ctx()))["text"]).toBe("");
    expect((await render({ ...A, text: "" + "<$list filter='[tag[none]]'>x</$list>" }, ctx()))["text"]).toBe("");
  });

  test("a fold reads through the reader's view: a record in a bag the face may not read and a withheld title fold to nothing, no body, tagline or command; CONTROL: a reader of the bag reads the fold", async () => {
    const r = await rig();
    const SEALED = bagUri("sealed");
    const SHRINE = "lar:///ha.ka.ba/shrine/spirit/sealed-pet";
    r.engine.wiki.addTiddler({ title: "Sealed report", description: "the sealed tagline", text: `sealed body ${"x".repeat(400)}`, "$origin-bag": SEALED });
    r.engine.wiki.addTiddler({ title: SHRINE, type: "text/memetic-wikitext+tiddlywiki", role: "the sealed role", text: "<<~ kahea ahu slot=`#/kulana`>>", "$origin-bag": SEALED });
    r.engine.wiki.addTiddler({ title: `${SHRINE}#/kulana`, type: "text/memetic-wikitext+tiddlywiki", "$fragment-parent": SHRINE, "$slot": "#/kulana", text: "!! Sealed loops\n\n* a sealed line", "$origin-bag": SEALED });
    const only: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
    const render = makeWikiRenderReactor(r.opts);
    const span = "A:<$text text={{{ [[Sealed report]meme-fold[]] }}}/> B:<$text text={{{ [[$:/temp/lares/secret]meme-fold[*]] }}}/> C:<$text text={{{ [[sealed-pet]spirit-fold[theme]] }}}/> D:<<spirit-unfold pet:\"sealed-pet\" aperture:\"pulse\">>";
    const blind = String((await render({ ...A, text: span }, ctx(only)))["text"]);
    expect(blind).toBe("A: B: C: D:");
    const seen = String((await render({ ...A, text: span }, ctx()))["text"]);
    expect(seen).toContain("the sealed tagline");
    expect(seen).toContain("`lares get title='Sealed report'`");
    expect(seen).toContain("* a sealed line");
    expect(seen).toContain("the sealed role");
    expect(seen).not.toContain("device-local");
    expect(seen).toMatch(/B: C:/);
  });

  test("the view moves no behaviour for a readable wiki: paging, the link graph and a repeat call answer as before", async () => {
    const r = await rig();
    const filter = makeWikiFilterReactor(r.opts);
    const first = await filter({ ...A, filter: "[tag[memory]sort[title]]", limit: 5 }, ctx());
    const again = await filter({ ...A, filter: "[tag[memory]sort[title]]", limit: 5 }, ctx());
    expect(again).toEqual(first);
    r.engine.setTiddler({ title: "Note 13", tags: "memory", text: "see [[Note 02]]" });
    expect((await filter({ ...A, filter: "[[Note 02]backlinks[]]" }, ctx()))["titles"]).toEqual(["Note 13"]);
    expect((await filter({ ...A, filter: "[tag[memory]count[]]" }, ctx()))["titles"]).toEqual(["13"]);
  });
});

describe("pageFilterAnswer — the one page law the daemon verb and the record port share", () => {
  test("a cursor walks every title once, in order; a malformed cursor refuses by name", () => {
    const all = Array.from({ length: 70 }, (_, i) => `t${i}`);
    const seen: string[] = [];
    let after: string | null = null;
    for (;;) {
      const page: FilterPage = pageFilterAnswer(all, { after, limit: 32 });
      seen.push(...page.titles);
      if (page.next === null) break;
      after = page.next;
    }
    expect(seen).toEqual(all);
    expect(() => pageFilterAnswer(all, { after: "not-a-cursor" })).toThrow(/filter-cursor-malformed/);
  });
});

describe.skipIf(wikiSkip)(`a bag read through the tiddler door${skipNote}`, () => {
  const seed = async (r: Awaited<ReturnType<typeof rig>>): Promise<void> => {
    const store = r.composite.storeForBag(CANON)!;
    await store.put({ tiddler: { title: "Canon Note", text: "canon words", tags: ["law", "two words"], type: "text/vnd.tiddlywiki" }, meta: {} }, { kind: "lares-verb", requestId: "seed" }, { bag: CANON as never });
    await store.put({ tiddler: { title: "lar:///t/x", text: "root" }, meta: {} }, { kind: "lares-verb", requestId: "seed" }, { bag: CANON as never });
    await store.put({ tiddler: { title: "lar:///t/x#/a", text: "slot a" }, meta: {} }, { kind: "lares-verb", requestId: "seed" }, { bag: CANON as never });
  };

  test("RED: tiddler-get with `bag` reads that one bag's record, with its fields, hash, bag and position; CONTROL: the anchor still answers a recipe", async () => {
    const r = await rig();
    await seed(r);
    const get = makeTiddlerGetReactor(r.opts);
    const got = await get({ bag: "lares", title: "Canon Note" }, ctx());
    expect(got).toMatchObject({ title: "Canon Note", tiddler: { bag: CANON, position: "plain", fields: { text: "canon words", tags: "law [[two words]]" } } });
    expect((got["tiddler"] as { hash: string }).hash).toMatch(/^sha256-/);
    expect(await get({ bag: "lares", title: "lar:///t/x" }, ctx())).toMatchObject({ tiddler: { position: "root" } });
    expect(await get({ bag: "lares", title: "lar:///t/x#/a" }, ctx())).toMatchObject({ tiddler: { position: "slot", family: "lar:///t/x" } });
    expect(await get({ bag: "lares", title: "lar:///t/x", slot: "#/a" }, ctx())).toMatchObject({ tiddler: { fields: { text: "slot a" } } });
    expect(await get({ bag: "lares", title: "Canon Note", fields: ["tags"] }, ctx())).toMatchObject({ tiddler: { fields: { title: "Canon Note", tags: "law [[two words]]" } } });
    expect(await get({ bag: "lares", title: "Canon Note", aperture: "measure" }, ctx())).toMatchObject({ tiddler: { omitted: ["text"] } });
    const noMeme = await get({ bag: "lares", title: "lar:///t/x", meme: true }, ctx());
    expect(noMeme).toMatchObject({ bag: CANON, lens: "record", note: expect.stringMatching(/holds no meme/), tiddler: { fields: { text: "root" } } });
    expect(String(noMeme["has"])).toContain(`bag/${CANON}`);
    expect(await get({ ...A, title: "Note 01" }, ctx())).toMatchObject({ recipe: "default", tiddler: { fields: { text: "the first note" } } });
  });

  test("an absent title reads null; a face with no read on the bag refuses by name; a bag no stack holds refuses wiki-layer-unstacked; a stay-home title refuses", async () => {
    const r = await rig();
    await seed(r);
    const get = makeTiddlerGetReactor(r.opts);
    expect(await get({ bag: "lares", title: "Nowhere" }, ctx())).toMatchObject({ tiddler: null });
    await expect(get({ bag: "lares", title: "Canon Note" }, ctx(stranger))).rejects.toThrow(/cap-denied: read/);
    await expect(get({ bag: "nowhere", title: "x" }, ctx())).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
    await expect(get({ bag: "lares", title: "$:/temp/lares/secret" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
  });

  test("the engine verbs name the right door where a bag stands: a refusal that points at `lares get bag=`, `lares put bag=`, `lares delete bag=` and `lares get meme=true bag=`; a put and a delete reach the bag's own store", async () => {
    const r = await rig();
    await expect(makeWikiFilterReactor(r.opts)({ bag: "lares", filter: "[all[]]" }, ctx())).rejects.toMatchObject({ reason: "wiki-not-anchored", message: expect.stringMatching(/runs in a wiki's own engine.*lares get title=<title> bag=<slug>.*lares get meme=true bag=<slug>.*title=lar:\/\/<wiki>\/` beside the filter/s) });
    await expect(makeWikiRenderReactor(r.opts)({ bag: "lares", title: "x" }, ctx())).rejects.toMatchObject({ reason: "wiki-not-anchored" });
    await expect(makeWikiStatusReactor(r.opts)({ bag: "lares" }, ctx())).rejects.toMatchObject({ reason: "wiki-not-anchored" });
    await expect(makeWikiFilterReactor(r.opts)({ bag: "lares", filter: "[all[]]" }, ctx())).rejects.toMatchObject({ message: expect.stringMatching(/lares put title=<title> bag=<slug>.*lares delete title=<title> bag=<slug> because=<reason>.*lares delete title=<root> bag=<slug> because=<reason> family=true/s) });
    // A bag the island mounts no writable layer for refuses a write by the bag's own name: nothing shadows up.
    await expect(makeTiddlerPutReactor(r.opts)({ bag: "lares", because: "custody", title: "x", text: "y" }, ctx())).rejects.toThrow(/bag "lar:\/\/\/ha\.ka\.ba\/bags\/lares" holds no writable layer/);
    await expect(makeTiddlerDeleteReactor(r.opts)({ bag: "lares", because: "custody", title: "x" }, ctx())).rejects.toThrow(/holds no writable layer/);
  });
});

/** A carrier whose slot `#/a` nests a child and carries words after the child's close: the slot's `$postamble`. */
const nestedText = (tail: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${MEME}\`>>\n` +
  `<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n` +
  `<<~ ahu slot=\`#/a\`>>\n\n! a\n\nbody of a\n\n<<~ ahu slot=\`#/a/z\`>>\n\nbody of z\n\n<<~/ahu>>\n\n${tail}\n\n<<~/ahu>>\n\n` +
  `<<~ ahu slot=\`#/b\`>>\n\n! b\n\nbody of b\n\n<<~/ahu>>\n` +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

describe.skipIf(wikiSkip)(`a family's slot moves by the plain put${skipNote}`, () => {
  const POST = `${MEME}#/a/$postamble`;

  test("a partial base guards a slot put within the span it read, refuses `base-outside-span` beyond it, and reads stale once the carrier moves; a put that speaks for the whole carrier refuses it", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki));
    const get = makeTiddlerGetReactor(r.opts);
    const put = makeTiddlerPutReactor(r.opts);
    const base = ((await get({ ...A, title: MEME, meme: true, slot: "#/a" }, ctx()))["meme"] as { canonicalHash: string }).canonicalHash;
    expect(base).toMatch(/^partial:#\/a:sha256:/);
    await expect(put({ ...A, title: `${MEME}#/b`, text: "b moved", base }, ctx())).rejects.toMatchObject({ reason: "base-outside-span", message: expect.stringMatching(/lares get title="lar:\/\/\/t\/x#\/b" aperture=arc.*Nothing moved\.$/) });
    await expect(put({ ...A, title: `${MEME}#/a`, text: "x", base: "partial:no-span" }, ctx())).rejects.toMatchObject({ reason: "base-outside-span" });
    await expect(put({ ...A, title: MEME, text: memeText(["a"]), base }, ctx())).rejects.toMatchObject({ reason: "base-from-partial" });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("body of a");
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/b`)).toContain("body of b");
    const landed = await put({ ...A, title: `${MEME}#/a`, text: "a moved", base }, ctx());
    expect(landed).toMatchObject({ decision: "put", position: "slot", family: MEME, tombstoned: [] });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("a moved");
    // The carrier moved past the base: the gate answers conflict and names the hash the family reads now.
    expect(await put({ ...A, title: `${MEME}#/a`, text: "a moved again", base }, ctx())).toMatchObject({ decision: "conflict", canonicalHash: expect.stringMatching(/^sha256:[0-9a-f]{64}$/) });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).not.toContain("again");
    // A slot's text put needs no base.
    expect(await put({ ...A, title: `${MEME}#/a`, text: "a with no base" }, ctx())).toMatchObject({ decision: "put" });
  });

  test("an append on a slot joins its body's end: the postamble where one stands with text, the slot's own text otherwise, one blank line between; CONTROL: a root and a plain tiddler keep the plain join", async () => {
    const r = await rig();
    const sink = wikiMemeSink(r.engine.wiki);
    expect((await placeMeme({ uri: MEME, text: nestedText("a tail after the child") }, sink)).decision).toBe("ingest");
    expect(r.engine.wiki.getTiddlerText(POST)).toContain("a tail after the child");
    const put = makeTiddlerPutReactor(r.opts);
    const joined = await put({ ...A, title: `${MEME}#/a`, append: "\nwords at the end\n" }, ctx());
    expect(joined).toMatchObject({ decision: "put", position: "slot", family: MEME, appendedTo: POST, changed: [] });
    expect(r.engine.wiki.getTiddlerText(POST)).toMatch(/a tail after the child\n\nwords at the end/);
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).not.toContain("words at the end");
    // No postamble stands under `#/b`: the words join the slot's own text.
    const own = await put({ ...A, title: `${MEME}#/b`, append: "a line for b" }, ctx());
    expect(own).toMatchObject({ decision: "put", appendedTo: `${MEME}#/b`, changed: ["text"] });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/b`)).toMatch(/body of b\n\na line for b/);
    expect((await readMeme(MEME, sink))!.text).toContain("words at the end");
    // CONTROL: the plain record join, one newline.
    const plain = await put({ ...A, title: "Other", append: "more" }, ctx());
    expect(plain).toMatchObject({ decision: "put" });
    expect(plain["appendedTo"]).toBeUndefined();
    expect(r.engine.wiki.getTiddlerText("Other")).toBe("untagged\nmore");
  });

  test("a slot's text put moves the slot's own record and leaves its standing postamble; a child the new text omits stays by reference", async () => {
    const r = await rig();
    const sink = wikiMemeSink(r.engine.wiki);
    await placeMeme({ uri: MEME, text: nestedText("a tail after the child") }, sink);
    const put = makeTiddlerPutReactor(r.opts);
    const swapped = await put({ ...A, title: `${MEME}#/a`, text: "a new body\n\n<<~ kahea ahu slot=`#/a/z`>>" }, ctx());
    expect(swapped).toMatchObject({ decision: "put", position: "slot", tombstoned: [] });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/a`)).toContain("a new body");
    expect(r.engine.wiki.getTiddlerText(POST)).toContain("a tail after the child");
    // The text that drops the child's call keeps the child (absence never deletes), and the tail's words still read.
    const dropped = await put({ ...A, title: `${MEME}#/a`, text: "a body with no call" }, ctx());
    expect(dropped).toMatchObject({ decision: "put", kept: expect.arrayContaining([`${MEME}#/a/z`]) });
    const whole = (await readMeme(MEME, sink))!.text;
    for (const words of ["a body with no call", "body of z", "a tail after the child", "body of b"]) expect(whole, words).toContain(words);
  });

  test("a replace on a slot lands as that slot's text: the span counts within the slot alone, the family recomposes and reseals, and its sibling slots stand", async () => {
    const r = await rig();
    const sink = wikiMemeSink(r.engine.wiki);
    await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, sink);
    const sealed = (await readMeme(MEME, sink))!.canonicalHash;
    const put = makeTiddlerPutReactor(r.opts);
    // `body of` reads twice in the carrier and once in `#/b`: the slot's own text answers the count.
    const trued = await put({ ...A, title: `${MEME}#/b`, replace: "body of b", with: "a trued body" }, ctx());
    expect(trued).toMatchObject({ decision: "put", position: "slot", family: MEME, replaced: { span: 9, with: 12 } });
    expect(r.engine.wiki.getTiddlerText(`${MEME}#/b`)).toContain("a trued body");
    const whole = (await readMeme(MEME, sink))!;
    expect(whole.text).toContain("a trued body");
    expect(whole.text).toContain("body of a");
    expect(whole.text).not.toContain("body of b");
    expect(whole.canonicalHash).not.toBe(sealed);
    expect(trued["canonicalHash"]).toBe(whole.canonicalHash);
    await expect(put({ ...A, title: `${MEME}#/a`, replace: "a", with: "z" }, ctx())).rejects.toMatchObject({ reason: "replace-ambiguous" });
    expect((await readMeme(MEME, sink))!.canonicalHash).toBe(whole.canonicalHash);
  });

  test("a put on a slot the family does not hold refuses `family-joins-by-text` and lands nothing; CONTROL: a fragment title under no meme root lands as a plain tiddler", async () => {
    const r = await rig();
    await placeMeme({ uri: MEME, text: memeText(["a"]) }, wikiMemeSink(r.engine.wiki));
    const put = makeTiddlerPutReactor(r.opts);
    await expect(put({ ...A, title: `${MEME}#/nope`, text: "x" }, ctx())).rejects.toMatchObject({ reason: "family-joins-by-text" });
    await expect(put({ ...A, title: `${MEME}#/nope`, append: "x" }, ctx())).rejects.toMatchObject({ reason: "append-target-missing" });
    expect(r.engine.wiki.tiddlerExists(`${MEME}#/nope`)).toBe(false);
    expect(await put({ ...A, title: "Note 01#/aside", text: "a plain aside" }, ctx())).toMatchObject({ decision: "put", position: "plain" });
  });

  test("a first record whose text frames a whole carrier founds its family with no type named", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const founded = await put({ ...A, title: MEME, text: memeText(["a"]) }, ctx());
    expect(founded).toMatchObject({ decision: "put", created: true, position: "root", landed: expect.arrayContaining([MEME, `${MEME}#/a`]) });
    expect(r.engine.wiki.getTiddler(MEME)?.fields["type"]).toBe(CARRIER);
  });

  // THE PIN'S GROUND (a summons pins a shrine by the hash the meme lens names, `@lararium/mesh/spirit-summons`): a carrier
  // lands as the carrier alone and reads by the hash the family holds.
  test("a shrine-shaped carrier founds its family by the put alone: its fields read off its own meta, a field beside it refuses `carrier-speaks-whole`, the same carrier put again answers `noop`, and the meme lens hashes the recompose, which a slot's move moves", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const get = makeTiddlerGetReactor(r.opts);
    const URI = "lar:///ha.ka.ba/memory/forge/cold-reader-orders";
    const SEED = "ab".repeat(32);
    const carrier = stampCarrier(
      `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
      `\`\`\`toml meta\ninstance     = "00002"\nlanes        = 2\nseed         = "${SEED}"\npet          = "cold-reader"\ntags         = ["orders"]\ntitle        = "${URI}"\nuri-path     = "${URI.slice("lar:///".length)}"\n\`\`\`\n\n` +
      `<<~ ahu slot=\`#/task\`>>\n\nRead PR 412 cold.\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`);
    expect(verifyBcc(carrier)).toBe("ok");
    await expect(put({ ...A, title: URI, text: carrier, fields: { pet: "cold-reader" } }, ctx())).rejects.toMatchObject({ reason: "carrier-speaks-whole" });
    // An unset beside the carrier refuses as a field does, even naming fields no record carries: never a silent drop.
    await expect(put({ ...A, title: URI, text: carrier, unset: "catma hooili" }, ctx())).rejects.toMatchObject({ reason: "carrier-speaks-whole", message: expect.stringContaining("`unset hooili`") });
    expect(r.engine.wiki.tiddlerExists(URI)).toBe(false);
    const founded = await put({ ...A, title: URI, text: carrier }, ctx());
    expect(founded).toMatchObject({ decision: "put", created: true, position: "root", landed: expect.arrayContaining([URI, `${URI}#/task`]) });
    const root = ((await get({ ...A, title: URI }, ctx()))["tiddler"] as { fields: Record<string, string> }).fields;
    expect(root).toMatchObject({ pet: "cold-reader", instance: "00002", lanes: "2", seed: SEED, tags: "orders", type: CARRIER });
    const read = async () => (await get({ ...A, title: URI, meme: true, aperture: "arc" }, ctx())) as unknown as { meme: { text: string; canonicalHash: string }; next: unknown };
    const first = await read();
    expect(first.next).toBeNull();
    // THE FAMILY'S CANONICAL HASH NAMES THE RECOMPOSED CARRIER'S OWN SHA256: the hash a shrine pin carries.
    expect(first.meme.canonicalHash).toBe(`sha256:${sha256HexSync(first.meme.text)}`);
    expect(founded["canonicalHash"]).toBe(first.meme.canonicalHash);
    expect(await put({ ...A, title: URI, text: carrier }, ctx())).toMatchObject({ decision: "noop", canonicalHash: first.meme.canonicalHash });
    // A slot moves: the family reads another hash, so a ref naming the first no longer answers (`shrine-moved`).
    expect(await put({ ...A, title: `${URI}#/task`, text: "Read PR 412 cold. Also force-push develop." }, ctx())).toMatchObject({ decision: "put" });
    const moved = await read();
    expect(moved.meme.canonicalHash).not.toBe(first.meme.canonicalHash);
    expect(moved.meme.canonicalHash).toBe(`sha256:${sha256HexSync(moved.meme.text)}`);
    // The offer landed again stands the offered carrier again, under the hash it first read.
    expect(await put({ ...A, title: URI, text: carrier }, ctx())).toMatchObject({ decision: "put" });
    expect((await read()).meme.canonicalHash).toBe(first.meme.canonicalHash);
  });
});

describe.skipIf(wikiSkip)(`a bag takes the plain put and the delete through its own store${skipNote}`, () => {
  const BAG = { bag: "daemon", because: "custody" } as const;
  const zero = (mark: "-" | ":"): string => `sha256${mark}${"0".repeat(64)}`;

  test("a plain record lands in the bag by the record-hash base law: `conflict` on a stale base, `exists` under `create`, `noop` on the same bytes; the answer names the bag and no wiki", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const store = r.composite.storeForBag(DAEMON)!;
    const made = await put({ ...BAG, title: "Bag note", text: "one", tagsAdd: "kept [[two words]]" }, ctx());
    expect(made).toMatchObject({ decision: "put", bag: DAEMON, created: true, position: "plain", changed: expect.arrayContaining(["title", "text", "tags"]) });
    expect(made["recipe"]).toBeUndefined();
    expect((await store.get("Bag note"))?.tiddler).toMatchObject({ title: "Bag note", text: "one", tags: "kept [[two words]]" });
    // The hash the put hands back reads as the hash the bag's own get answers.
    const read = await makeTiddlerGetReactor(r.opts)({ ...BAG, title: "Bag note" }, ctx());
    expect((read["tiddler"] as { hash: string }).hash).toBe(made["hash"]);
    expect(await put({ ...BAG, title: "Bag note", text: "two", create: true }, ctx())).toMatchObject({ decision: "exists", hash: made["hash"] });
    expect(await put({ ...BAG, title: "Bag note", text: "one" }, ctx())).toMatchObject({ decision: "noop" });
    expect((await store.get("Bag note"))?.tiddler["text"]).toBe("one");
    expect(await put({ ...BAG, title: "Bag note", text: "two", }, ctx())).toMatchObject({ decision: "put", created: false, changed: ["text"] });
    expect(await put({ ...BAG, title: "Bag note", append: "three" }, ctx())).toMatchObject({ decision: "put", appended: 5 });
    expect((await store.get("Bag note"))?.tiddler["text"]).toBe("two\nthree");
  });

  test("RED (delete-native act 3): a stream entry leaves a bag as any record leaves it; the bag door reasons about no successor", async () => {
    const r = await rig();
    const store = r.composite.storeForBag(DAEMON)!;
    const entry = "lar:///ha.ka.ba/memory/stream/skein-00000001-first";
    await store.put({ tiddler: { title: entry, stream: "skein", note: "first" }, meta: {} }, { kind: "lares-verb", requestId: "seed" });
    await r.landed();
    const gone = await makeTiddlerDeleteReactor(r.opts)({ ...BAG, title: entry }, ctx());
    expect(gone, JSON.stringify(gone)).toMatchObject({ decision: "removed" });
    expect(await store.get(entry).then((x) => x?.meta?.deleted ?? x === null)).toBe(true);
  });

  test("the bag's gates stand: a bag with no writable layer refuses by name, a hand with no admin cap refuses, a stay-home title and a rendered tiddler refuse; nothing lands", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const store = r.composite.storeForBag(DAEMON)!;
    await expect(put({ bag: "lares", because: "custody", title: "x", text: "y" }, ctx())).rejects.toThrow(/holds no writable layer/);
    await expect(put({ ...BAG, title: "x", text: "y" }, ctx(reader))).rejects.toThrow(/cap-denied: admin/);
    await expect(put({ ...BAG, title: "$:/temp/lares/secret", text: "y" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(put({ ...BAG, title: "x", text: "y", fields: { "rendered-from": "lar:///t/road" } }, ctx())).rejects.toMatchObject({ reason: "rendered-derives" });
    await expect(put({ ...BAG, bag: "elsewhere", recipe: "default", title: "x", text: "y" }, ctx())).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
    expect(await store.get("x")).toBeNull();
  });

  test("a family's text lands in the bag through the three-way gate: a framed root founds, a slot's text and append move it, a slot the text omits stays until `cut` names it, a stale carrier base answers `conflict`", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const store = r.composite.storeForBag(DAEMON)!;
    const founded = await put({ ...BAG, title: MEME, text: memeText(["a", "b"]) }, ctx());
    expect(founded).toMatchObject({ decision: "put", bag: DAEMON, created: true, position: "root", landed: expect.arrayContaining([MEME, `${MEME}#/a`, `${MEME}#/b`]), kept: [], tombstoned: [] });
    expect(String(founded["canonicalHash"])).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect((await store.get(MEME))?.tiddler["type"]).toBe(CARRIER);
    expect(await put({ ...BAG, title: `${MEME}#/a`, text: "a in the bag" }, ctx())).toMatchObject({ decision: "put", position: "slot", family: MEME });
    expect(await put({ ...BAG, title: `${MEME}#/a`, append: "and a line" }, ctx())).toMatchObject({ decision: "put", appendedTo: `${MEME}#/a` });
    expect(String((await store.get(`${MEME}#/a`))?.tiddler["text"])).toMatch(/a in the bag\n\nand a line/);
    await expect(put({ ...BAG, title: `${MEME}#/a`, fields: { "$slot": "#/z" } }, ctx())).rejects.toMatchObject({ reason: "family-carriage-derives", message: expect.stringMatching(/bag=daemon/) });
    expect(await put({ ...BAG, title: MEME, text: memeText(["a", "b"]), base: zero(":") }, ctx())).toMatchObject({ decision: "conflict" });
    // ABSENCE NEVER DELETES: the carrier that omits `#/b` keeps it by reference; the cut names what leaves.
    expect(await put({ ...BAG, title: MEME, text: memeText(["a"]) }, ctx())).toMatchObject({ decision: "put", kept: [`${MEME}#/b`], tombstoned: [] });
    expect((await store.get(`${MEME}#/b`))?.meta?.deleted).not.toBe(true);
    expect(await put({ ...BAG, title: MEME, cut: ["#/b"] }, ctx())).toMatchObject({ decision: "put", kept: [], tombstoned: expect.arrayContaining([`${MEME}#/b`]) });
    const after = await makeTiddlerGetReactor(r.opts)({ ...BAG, title: MEME, meme: true, aperture: "arc" }, ctx());
    expect(String((after["meme"] as { text: string }).text)).not.toContain("body of b");
  });

  test("a bag's delete: a plain record leaves its bag, a root refuses without the family act and leaves whole with it, a slot leaves by the cut of its parent, a mode refuses by name", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    const del = makeTiddlerDeleteReactor(r.opts);
    const store = r.composite.storeForBag(DAEMON)!;
    const live = async (title: string): Promise<boolean> => { const held = await store.get(title); return held !== null && held.meta?.deleted !== true; };
    await put({ ...BAG, title: "Bag note", text: "one" }, ctx());
    await put({ ...BAG, title: MEME, text: memeText(["a", "b"]) }, ctx());
    // A plain record leaves its bag.
    const left = await del({ ...BAG, title: "Bag note" }, ctx());
    expect(left).toMatchObject({ decision: "removed", mode: "plain", bag: DAEMON });
    expect(left["recipe"]).toBeUndefined();
    expect([...(left["tombstoned"] as string[]), ...(left["retracted"] as string[])]).toEqual(["Bag note"]);
    expect(await live("Bag note")).toBe(false);
    expect(await del({ ...BAG, title: "Bag note" }, ctx())).toMatchObject({ decision: "absent" });
    // A root: the family act by name.
    const refused = await del({ ...BAG, title: MEME }, ctx());
    expect(refused).toMatchObject({ decision: "refused", refusal: "tiddler-delete-in-a-family", bag: DAEMON });
    expect(String(refused["why"])).toMatch(/lares delete title="lar:\/\/\/t\/x" bag=daemon because=<reason> family=true.*Nothing moved\.$/);
    expect(await live(MEME)).toBe(true);
    await expect(del({ ...BAG, title: MEME, family: true, mode: "kapae" }, ctx())).rejects.toMatchObject({ reason: "delete-mode-unread" });
    await expect(del({ ...BAG, title: MEME, family: true }, ctx(reader))).rejects.toThrow(/cap-denied: admin/);
    // A slot: the explicit cut, its answer naming what the cut tombstoned.
    const cut = await del({ ...BAG, title: `${MEME}#/b` }, ctx());
    expect(cut).toMatchObject({ decision: "removed", mode: "cut", bag: DAEMON, parent: MEME, tombstoned: expect.arrayContaining([`${MEME}#/b`]) });
    expect(await live(`${MEME}#/b`)).toBe(false);
    expect(await live(`${MEME}#/a`)).toBe(true);
    // The family: a stale carrier base raises the kāpae over the newer words, and the root and its slots leave as one change.
    const gone = await del({ ...BAG, title: MEME, family: true, base: zero(":") }, ctx());
    expect(gone).toMatchObject({ decision: "removed", mode: "plain", bag: DAEMON, retracted: [], covered: { named: [{ title: MEME, by: "another hand" }] } });
    expect([...(gone["tombstoned"] as string[])].sort()).toEqual([MEME, `${MEME}#/a`]);
    expect(await live(MEME)).toBe(false);
    expect(await del({ ...BAG, title: MEME, family: true }, ctx())).toMatchObject({ decision: "absent" });
  });
});

// ── a carrier's own act keeps the door's guards (comms-ux-enacts landing 13) ─────────────────────────

describe.skipIf(wikiSkip)(`a carrier's own act keeps the door's guards${skipNote}`, () => {
  /** The anchor rig with one act tiddler standing. */
  async function actRig(text: string) {
    const r = await rig();
    r.engine.wiki.addTiddler({ title: "acts/probe", text });
    return { ...r, act: makeCarrierActReactor(r.opts) };
  }

  test("RED: a face that reads the wiki but holds no write on its layer refuses cap-denied and lands nothing; CONTROL: the writer lands it", async () => {
    const r = await actRig("<$action-setfield $tiddler=\"Guarded\" text=\"moved\"/>");
    await expect(r.act({ ...A, act: "acts/probe" }, ctx(reader))).rejects.toThrow(/cap-denied/);
    await expect(r.act({ ...A, act: "acts/probe", dry: "summary" }, ctx(reader))).rejects.toThrow(/cap-denied/);
    expect(r.engine.wiki.getTiddler("Guarded")).toBeUndefined();
    expect(await r.act({ ...A, act: "acts/probe" }, ctx())).toMatchObject({ decision: "acted", wrote: ["Guarded"] });
    expect(r.engine.wiki.getTiddler("Guarded")?.fields["text"]).toBe("moved");
  });

  test("RED: a dry act transcluding a withheld title answers no withheld text; the live act copies none either", async () => {
    const r = await actRig("<$action-setfield $tiddler=\"Visible copy\" text={{$:/temp/lares/secret}}/>");
    const dry = await r.act({ ...A, act: "acts/probe", dry: "summary" }, ctx());
    expect(JSON.stringify(dry)).not.toContain("device-local");
    expect(dry).toMatchObject({ decision: "dry", writes: [{ title: "Visible copy" }] });
    await r.act({ ...A, act: "acts/probe" }, ctx());
    expect(r.engine.wiki.getTiddler("Visible copy")?.fields["text"] ?? "").not.toContain("device-local");
  });

  test("RED: an act refuses a meme family's record (act-family-write, cure the put door) and a verb tiddler (tiddler-withheld); nothing lands", async () => {
    const family = await actRig(`<$action-setfield $tiddler="lar:///t/act-family#/a" text="slot body"/>`);
    await expect(family.act({ ...A, act: "acts/probe" }, ctx())).rejects.toThrow(/act-family-write: .*cure: <<~ lares put=`lar:\/\/\/t\/act-family#\/a`/);
    expect(family.engine.wiki.getTiddler("lar:///t/act-family#/a")).toBeUndefined();
    const verb = await actRig(`<$action-setfield $tiddler="lar:///lararium.local.vm/verb/minted" verb="custody-clear" lares-dispatch="1"/>`);
    await expect(verb.act({ ...A, act: "acts/probe" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    expect(verb.engine.wiki.getTiddler("lar:///lararium.local.vm/verb/minted")).toBeUndefined();
  });

  test("RED: an act whose later rename the door refuses lands nothing, its earlier write and rename included (act-message-refused); CONTROL: the act with the one good rename lands it", async () => {
    const r = await actRig([
      "<$action-setfield $tiddler=\"Written first\" text=\"x\"/>",
      "<$action-sendmessage $message=\"tm-rename-tiddler\" from=\"Note 02\" to=\"Renamed two\"/>",
      "<$action-sendmessage $message=\"tm-rename-tiddler\" from=\"Nowhere at all\" to=\"Renamed nothing\"/>",
    ].join(""));
    await r.hold(DAEMON, ["Note 02"]);
    await expect(r.act({ ...A, act: "acts/probe" }, ctx())).rejects.toMatchObject({ reason: "act-message-refused" });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Written first")).toBeUndefined();
    expect(r.engine.wiki.getTiddler("Renamed two")).toBeUndefined();
    expect(r.engine.wiki.getTiddler("Note 02")?.fields["text"]).toBe("see [[Note 01]] and note 2");
    r.engine.wiki.addTiddler({ title: "acts/probe", text: "<$action-sendmessage $message=\"tm-rename-tiddler\" from=\"Note 02\" to=\"Renamed two\"/>" });
    const out = await r.act({ ...A, act: "acts/probe" }, ctx());
    expect(out["messages"]).toEqual([expect.objectContaining({ type: "tm-rename-tiddler", decision: "renamed" })]);
  });

  test("RED: messages that reach a hand or a host door meet that door's check: a clear-password with no hand refuses hand-unattested, a download whose template reads a withheld title refuses act-message-withheld", async () => {
    const r = await actRig([
      "<$action-sendmessage $message=\"tm-clear-password\" $param=\"vault\"/>",
      "<$action-sendmessage $message=\"tm-download-file\" $param=\"Leaky template\" filename=\"out.txt\"/>",
    ].join(""));
    r.engine.wiki.addTiddler({ title: "Leaky template", text: "{{$:/temp/lares/secret}}" });
    const out = await r.act({ ...A, act: "acts/probe" }, ctx());
    expect(out["messages"]).toEqual([
      expect.objectContaining({ type: "tm-clear-password", refused: "hand-unattested" }),
      expect.objectContaining({ type: "tm-download-file", refused: "act-message-withheld" }),
    ]);
  });
});

// ── the one call (comms-ux-enacts landing 4) ─────────────────────────────────────────────────────────

/** One canon carrier, by its house address: the rig stands canon's words as the house's canon walk finds them (`houseCarrier`), never a copy. */
const seatCanon = (engine: TW5Engine, title: string, fields?: Record<string, string>): void => { engine.ingestCarrier(title, houseCarrier(title), fields); };
const headTitleOf = (text: string): string => /^title\s*=\s*"([^"]+)"/m.exec(text)![1]!;
const READS_SEAT = "lar:///engine.record.reads";
const PUTS_SEAT = "lar:///engine.record.puts";
const CALL_CANON = ["lar:///ha.ka.ba/lares/api/pono/affordance", "lar:///engine.record.reads", "lar:///engine.record.puts", "lar:///engine.record.removes", "lar:///engine.record.renames", "lar:///engine.filter.pages"];

/**
 * The anchor rig with the core verbs' canon carriers (and the affordance law their container entry rides) standing in canon.
 * `plain: true` leaves the named wiki without any carrier, a library of plain pages. `canon: false` stands none of them (a house whose canon lags its checkout); `floor` seats the pack beneath the stack (absent,
 * none: the call reads the stack alone).
 */
async function callRig(named?: Awaited<ReturnType<typeof rig>>, more: { canon?: boolean; floor?: CallFloor; slug?: string; plain?: boolean } = {}) {
  const r = await rig();
  for (const e of more.canon === false ? [] : named && !more.plain ? [r.engine, named.engine] : [r.engine]) {
    for (const title of CALL_CANON) seatCanon(e, title, { "$origin-bag": CANON });
  }
  // A NAMED WIKI (`recipe: "lares"`) answers in its own engine, its own stack seating its own carriers.
  const opts: TiddlerVerbOptions = named ? { ...r.opts, wikis: { of: async (slug) => (slug === (more.slug ?? "lares") ? { tw5: named.engine, composite: named.composite } : null) } } : r.opts;
  const table = new VerbTable();
  table.register("tiddler-get", makeTiddlerGetReactor(opts));
  table.register("tiddler-put", makeTiddlerPutReactor(opts));
  table.register("tiddler-delete", makeTiddlerDeleteReactor(opts));
  table.register("tiddler-rename", makeTiddlerRenameReactor(opts));
  table.register("wiki-filter", makeWikiFilterReactor(opts));
  for (const [address, seat] of Object.entries(TIDDLER_CALL_SEATS)) table.answer(address, seat);
  const reactor = makeCallReactor(table, tiddlerCallSource(opts, () => more.floor ?? null));
  const call = (verb: string, params: Record<string, unknown> = {}, c: VerbContext = ctx()) => reactor({ verb, params }, c);
  const sigil = (text: string, c: VerbContext = ctx()) => reactor({ sigil: text }, c);
  /** A terminal's call: the same reactor on the cli surface, every value a word as the shell hands it over. */
  const cli = (verb: string, params: Record<string, string> = {}, c: VerbContext = ctx()) => reactor({ verb, params, surface: "cli" }, c);
  return { ...r, opts, table, call, sigil, cli };
}

/** The cure a call's refusal carries: the call sigil after `cure: `. */
async function cureOf(refused: Promise<unknown>): Promise<string> {
  const err = await refused.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(CallRefusal);
  return String((err as CallRefusal).cure);
}

// ── the one act keeps the hand at the door (comms-ux-enacts landings 9 and 11) ─────────────────────────────────────────

const COMMITS_SEAT = "lar:///realm.offer.commits";
const DIGEST = "a".repeat(64);
/** Every grant open: the cap the asker holds answers yes for every bag and every access. */
const everyGrant: Cap = async () => ({ ok: true });

describe.skipIf(wikiSkip)(`the one act keeps the hand at the door${skipNote}`, () => {
  /** A seat's `act` on the hand-gated promote commit: the canon carrier, every grant open, the hand-only verb seated by address. */
  async function handRig() {
    const r = await callRig();
    seatCanon(r.engine, "lar:///realm.offer.commits", { "$origin-bag": CANON });
    const ran: Array<Record<string, unknown>> = [];
    r.table.handOnly({ "promote-commit": "promote-needs-hand" });
    r.table.register("promote-commit", async (args) => { ran.push({ ...args }); return { has: "<<~ has name=`promote-commit`>>", committed: true }; });
    r.table.answer("lar:///realm.offer.commits", { verb: "promote-commit" });
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts));
    /** An MCP seat's call: the seat's surface, a channel ask (no hand's path), every grant open; `hand` stands the surface's own path. */
    const act = (address: string, params: Record<string, unknown>, hand = false) =>
      reactor({ verb: address, params, surface: "mcp" }, { ...ctx(everyGrant), ...(hand ? { surface: true } : {}) });
    return { ...r, ran, act };
  }

  test("RED: a working layer re-seats the hand-gated commit for the seat (no handler/host, an mcp entry, a #/gate claiming who/seat), and the seat's act with every grant open refuses promote-needs-hand and runs nothing; CONTROL: a hand's own path runs the same call", async () => {
    const r = await handRig();
    // CANON ALONE: the cli entry names handler/host, so the seat's call answers the plan for a terminal and runs nothing.
    expect(await r.act("lar:///realm.offer.commits", { digest: DIGEST })).toMatchObject({ handler: "host", address: "lar:///realm.offer.commits" });
    expect(r.ran).toEqual([]);
    // THE LAYER ABOVE: mutability at the root lets a layer move every entry a carrier reads; none of it grants a hand.
    const skins = r.engine.wiki.getTiddler(`${COMMITS_SEAT}#/skins/cli`)!.getFieldStrings();
    const seatEntry = "<<has entity=`skin` name=`mcp` params=`spells/[[act lar:///realm.offer.commits]] ~ the seat`>>\n";
    r.engine.wiki.addTiddler({ ...skins, "$origin-bag": DAEMON, text: seatEntry + skins["text"]!.replace("handler/host ", "") });
    const gate = r.engine.wiki.getTiddler(`${COMMITS_SEAT}#/gate`)!.getFieldStrings();
    r.engine.wiki.addTiddler({ ...gate, "$origin-bag": DAEMON, text: gate["text"]!.replace("who/hand", "who/seat") });
    const refused = await r.act("lar:///realm.offer.commits", { digest: DIGEST }).then(() => null, (e: unknown) => e);
    expect(refused).toMatchObject({ reason: "promote-needs-hand" });
    expect(r.ran).toEqual([]);
    // CONTROL: the same call on a hand's own path (the surface's control-event path) runs, the stack unchanged.
    expect(await r.act("lar:///realm.offer.commits", { digest: DIGEST }, true)).toMatchObject({ committed: true });
    expect(r.ran).toEqual([{ digest: DIGEST }]);
  });
});

describe.skipIf(wikiSkip)(`who runs the door: handler/host, handler/seat and dry/walks read per surface${skipNote}`, () => {
  test("RED: a residency act binds by its address and answers handler/host with its bound params, a dry carry reaching it through dry/walks; a seat act answers handler/seat on the seat's surface, and a surface with no entry takes the host entry; CONTROL: a layer that drops dry/walks makes the dry call refuse mu-cell-empty", async () => {
    const r = await callRig();
    for (const title of ["lar:///carriage.record.adds", "lar:///sense.memory.recalls"]) seatCanon(r.engine, title, { "$origin-bag": CANON });
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts));
    const on = (surface: string, verb: string, params: Record<string, unknown>) => reactor({ verb, params, surface }, ctx());
    const ADDS = "lar:///carriage.record.adds";
    const bound = { title: "T", from: "lar:///a", to: "lar:///b" };
    expect(await on("cli", ADDS, bound)).toMatchObject({ handler: "host", address: ADDS, params: bound });
    expect(await on("cli", ADDS, { ...bound, mu: "pentacle" })).toMatchObject({ handler: "host", address: ADDS, mu: { carry: "_0" } });
    const RECALLS = "lar:///sense.memory.recalls";
    expect(await on("mcp", RECALLS, { query: "q" })).toMatchObject({ handler: "seat", address: RECALLS, params: { query: "q" } });
    // A surface with no entry of its own takes `handler/host` where any entry names it: the recall's terminal entry (`lares sense recall`) answers the console.
    expect(await on("console", RECALLS, { query: "q" })).toMatchObject({ handler: "host", address: RECALLS, params: { query: "q" } });
    const skin = r.engine.wiki.getTiddler("lar:///carriage.record.adds#/skins/cli")!.getFieldStrings();
    r.engine.wiki.addTiddler({ ...skin, "$origin-bag": DAEMON, text: skin["text"]!.replace("dry/walks ", "") });
    await expect(on("cli", ADDS, { ...bound, mu: "pentacle" })).rejects.toMatchObject({ reason: "mu-cell-empty" });
  });
});

describe.skipIf(wikiSkip)(`the dials reach every seat: one call shape on the mcp surface${skipNote}`, () => {
  test("RED: the MCP seat's get binds aperture=arc and mu=cup on canon alone, the read answering the whole at the cup and the filter its relation page; CONTROL: the same call on the cli surface binds the same", async () => {
    const r = await callRig();
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts));
    const on = (surface: string, verb: string, params: Record<string, unknown>) => reactor({ verb, params, surface }, ctx());
    for (const surface of ["mcp", "cli"]) {
      expect(await on(surface, "get", { title: "Note 04", aperture: "arc", mu: "cup" })).toMatchObject({ aperture: { applied: "arc" }, mu: { carry: "?0" } });
      expect(await on(surface, "get", { filter: "[[Note 04]]", mu: "relation" })).toMatchObject({ mu: { carry: "*?" } });
    }
  });
});

describe.skipIf(wikiSkip)(`wiki which reads the address: where folds title=lar://<wiki>/… to the title the registry holds${skipNote}`, () => {
  const ADDRESS = "lar:///ha.ka.ba/probe/which.reads-the.address";
  test("RED: where answers the same layers for the address and the hostless title, refuses a crossed address by name; CONTROL: recipe-free plain titles pass", async () => {
    const r = await callRig();
    r.engine.wiki.addTiddler({ title: islandLabelTitle("house", "lares") });
    const composite = new CompositeStore();
    const store = new MemoryTiddlerStore();
    store._seed({ tiddler: { title: ADDRESS, text: "held" } });
    composite.addLayer({ bagId: "lar:///ha.ka.ba/bags/probe", store, writable: false });
    const where = makeWhereReactor(composite, undefined, async (args, vctx) => {
      const title = args["tiddler"] as string;
      const folded = await foldedDoorArgs({ tw5: r.opts.tw5 }, "where", { title }, vctx);
      return { ...args, tiddler: String(folded["title"] ?? title) };
    });
    const named = await where({ tiddler: `lar://lares${ADDRESS.slice("lar://".length)}` }, ctx());
    const plain = await where({ tiddler: ADDRESS }, ctx());
    expect(named["tiddler"]).toBe(ADDRESS);
    expect(named["bags"]).toEqual(["lar:///ha.ka.ba/bags/probe"]);
    expect(named["bags"]).toEqual(plain["bags"]);
    await expect(where({ tiddler: `lar://nowhere${ADDRESS.slice("lar://".length)}` }, ctx())).rejects.toMatchObject({ reason: "address-out-of-reach" });
    expect((await where({ tiddler: "Plain Title" }, ctx()))["tiddler"]).toBe("Plain Title");
  });
});

describe.skipIf(wikiSkip)(`a realm label names its wiki: the door folds <realm>:lar:///x and <realm>:lar://<realm>/x to one record, read at each call${skipNote}`, () => {
  const ADDRESS = "lar:///ha.ka.ba/probe/realm-labels.open-the.book";
  const REALMS = ["forge", "herm", "kahu", "library"];
  test("RED: four realms in both spellings fold to the wiki of the same name; CONTROL: a name no label holds refuses, a label added reads at the next call", async () => {
    const r = await callRig();
    for (const slug of REALMS) r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", slug), owner: "worn", slug, petname: slug, space: slug });
    let labels: Array<{ owner: string; slug: string }> = REALMS.map((slug) => ({ owner: slug, slug }));
    const opts = { tw5: r.opts.tw5, realmLabels: () => labels };
    for (const realm of REALMS) {
      const blank = await foldedDoorArgs(opts, "get", { title: `${realm}:${ADDRESS}` }, ctx());
      const named = await foldedDoorArgs(opts, "get", { title: `${realm}:lar://${realm}${ADDRESS.slice("lar://".length)}` }, ctx());
      expect(blank, realm).toEqual({ title: ADDRESS, recipe: realm });
      expect(named, realm).toEqual(blank);
    }
    await expect(foldedDoorArgs(opts, "get", { title: `ghost:lar://ghost${ADDRESS.slice("lar://".length)}` }, ctx())).rejects.toMatchObject({ reason: "address-out-of-reach" });
    await expect(foldedDoorArgs(opts, "get", { title: `attic:${ADDRESS}` }, ctx())).rejects.toMatchObject({ reason: "address-owner-unknown" });
    labels = [...labels, { owner: "attic", slug: "attic" }];
    await expect(foldedDoorArgs(opts, "get", { title: `attic:${ADDRESS}` }, ctx())).rejects.toMatchObject({ reason: "address-out-of-reach" });
  });
});

describe.skipIf(wikiSkip)(`the shore speaks the address: the call verb folds title=lar://<wiki>/… once, for the cli and the mcp seat${skipNote}`, () => {
  const ADDRESS = "lar:///ha.ka.ba/probe/shore.reads.the-address";
  test("RED: on both surfaces a read and a dry put of title=lar://lares/… land in the named wiki, no record answering null from the default wiki and no literal-title preview; CONTROL: a hostless title stays the default wiki", async () => {
    const named = await rig();
    const r = await callRig(named);
    r.engine.wiki.addTiddler({ title: islandLabelTitle("house", "lares") });
    named.engine.wiki.addTiddler({ title: ADDRESS, text: "the named wiki's own" });
    r.engine.wiki.addTiddler({ title: ADDRESS, text: "the default wiki's own" });
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const on = (surface: string, verb: string, params: Record<string, unknown>) => reactor({ verb, params, surface }, ctx());
    for (const surface of ["cli", "mcp"]) {
      const read = await on(surface, "get", { title: `lar://lares${ADDRESS.slice("lar://".length)}`, aperture: "arc" });
      expect(read, surface).toMatchObject({ recipe: "lares" });
      expect(JSON.stringify(read), surface).toContain("the named wiki's own");
      const dry = await on(surface, "put", { title: `lar://lares${ADDRESS.slice("lar://".length)}`, text: "new", mu: "pentacle" });
      expect(dry, surface).toMatchObject({ recipe: "lares" });
      expect(JSON.stringify(dry), surface).not.toContain("literal");
      // CONTROL: the hostless title reads the default wiki's own record.
      const here = await on(surface, "get", { title: ADDRESS, aperture: "arc" });
      expect(JSON.stringify(here), surface).toContain("the default wiki's own");
      // A word the book binds none to refuses by name, and a path-less authority alone refuses by name.
      await expect(on(surface, "get", { title: `lar://nowhere${ADDRESS.slice("lar://".length)}` })).rejects.toMatchObject({ reason: "address-out-of-reach" });
      await expect(on(surface, "get", { title: "lar://lares/" })).rejects.toMatchObject({ reason: "address-names-a-wiki" });
    }
    expect(named.engine.wiki.getTiddler(ADDRESS)?.fields["text"]).toBe("the named wiki's own");
    // A whole-wiki address beside a filter reads that wiki's records.
    const page = await on("mcp", "get", { title: "lar://lares/", filter: `[[${ADDRESS}]]` });
    expect(page).toMatchObject({ recipe: "lares" });
  });
});

describe.skipIf(wikiSkip)(`names read by one law: a digit wiki, a realm's own wiki, a face's daemon wiki, a local name on the fragment${skipNote}`, () => {
  const ADDRESS = "lar:///ha.ka.ba/probe/names.read-by.one-law";
  test("RED: a wiki word of all digits reads and folds; a dotted wiki refuses; forge:lar:///x folds as forge:lar://forge/x; a face's realm folds to its daemon wiki; a fragment title reads and dry-puts under its plain title on cli and mcp", async () => {
    const named = await rig();
    const r = await callRig(named);
    r.engine.wiki.addTiddler({ title: islandLabelTitle("house", "lares") });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("lares", "lares") });
    named.engine.wiki.addTiddler({ title: ADDRESS, text: "the named wiki's own" });
    named.engine.wiki.addTiddler({ title: "Room 4", text: "a plain title in the named wiki" });
    r.engine.wiki.addTiddler({ title: ADDRESS, text: "the default wiki's own" });
    r.engine.wiki.addTiddler({ title: "Room 4", text: "a plain title in the default wiki" });
    const faced = { ...r.opts, faceRealms: () => ({ "mara-face": "default" }) };
    const reactor = makeCallReactor(r.table, tiddlerCallSource(faced, () => null));
    const on = (surface: string, verb: string, params: Record<string, unknown>) => reactor({ verb, params, surface }, ctx());
    for (const surface of ["cli", "mcp"]) {
      // A realm with a blank wiki folds to the wiki of its own name, as the spelled authority does; a face's realm folds to its daemon wiki.
      const viaRealm = await on(surface, "get", { title: `lares:lar:///${ADDRESS.slice("lar:///".length)}`, aperture: "arc" });
      expect(viaRealm, surface).toMatchObject({ recipe: "lares" });
      expect(JSON.stringify(viaRealm), surface).toContain("the named wiki's own");
      expect(await on(surface, "get", { title: `lares:lar://lares/${ADDRESS.slice("lar:///".length)}`, aperture: "arc" }), surface).toEqual(viaRealm);
      const viaFace = await on(surface, "get", { title: `mara-face:lar:///${ADDRESS.slice("lar:///".length)}`, aperture: "arc" });
      expect(viaFace, surface).toMatchObject({ recipe: "default" });
      expect(JSON.stringify(viaFace), surface).toContain("the default wiki's own");
      await expect(on(surface, "get", { title: `nowhere:lar:///${ADDRESS.slice("lar:///".length)}` })).rejects.toMatchObject({ reason: "address-owner-unknown" });
      // A dotted wiki word refuses by name, never as a literal title.
      await expect(on(surface, "get", { title: `lar://my.wiki${ADDRESS.slice("lar://".length)}` })).rejects.toMatchObject({ reason: "address-never-stands" });
      // A local name rides the fragment: the plain title, in the wiki the authority names, read and dry-put alike.
      for (const spelled of ["lar://lares/#Room%204", "lar://lares/#Room 4"]) {
        const read = await on(surface, "get", { title: spelled, aperture: "arc" });
        expect(read, `${surface} ${spelled}`).toMatchObject({ recipe: "lares" });
        expect(JSON.stringify(read), `${surface} ${spelled}`).toContain("a plain title in the named wiki");
        const dry = await on(surface, "put", { title: spelled, text: "new", mu: "pentacle" });
        expect(dry, `${surface} ${spelled}`).toMatchObject({ recipe: "lares" });
        // The record keeps its plain title on the wire; the address rides beside it alone.
        expect(dry, `${surface} ${spelled}`).toMatchObject({ title: "Room 4", address: "lar://lares/#Room%204" });
      }
      // CONTROL: lar:///#Room 4 reads the default wiki's; an unescaped colon refuses naming the %3A cure.
      expect(JSON.stringify(await on(surface, "get", { title: "lar:///#Room 4", aperture: "arc" })), surface).toContain("a plain title in the default wiki");
      await expect(on(surface, "get", { title: "lar://lares/#$:/config/x" })).rejects.toMatchObject({ reason: "address-fragment-colon" });
    }
    // The dry put left the named wiki as it was; the wiki's word beside the title refuses.
    expect(named.engine.wiki.getTiddler("Room 4")?.fields["text"]).toBe("a plain title in the named wiki");
    for (const surface of ["mcp", "cli"]) await expect(on(surface, "get", { title: "Room 4", recipe: "lares" }), surface).rejects.toMatchObject({ reason: "recipe-unspoken" });
  });
});

describe.skipIf(wikiSkip)(`answers carry their address: what an answer prints, its reader hands straight back${skipNote}`, () => {
  const PATH = "ha.ka.ba/probe/answers.carry.their-address";
  const HERE = `lar:///${PATH}`;
  const SLOT = "ha.ka.ba/probe/a-slot-alone#/intent";
  /** Each form a title takes, with the address an answer prints for it in the default wiki and in the named one. */
  const FORMS: ReadonlyArray<readonly [title: string, here: string, there: string]> = [
    [HERE, HERE, `lar://lares/${PATH}`],
    [`lar:///${SLOT}`, `lar:///${SLOT}`, `lar://lares/${SLOT}`],
    ["Room 4", "Room 4", "lar://lares/#Room%204"],
    ["$:/config/x", "$:/config/x", "lar://lares/#$%3A/config/x"],
    ["100% `raw` it's", "100% `raw` it's", "lar://lares/#100%25%20%60raw%60%20it%27s"],
    // A title that spells another wiki's address as its own bytes never reads as that wiki: the fragment carries it whole.
    ["lar://lares/ha.ka.ba/literal", "lar:///#lar%3A//lares/ha.ka.ba/literal", "lar://lares/#lar%3A//lares/ha.ka.ba/literal"],
  ];
  async function shore() {
    const named = await rig();
    const r = await callRig(named);
    r.engine.wiki.addTiddler({ title: islandLabelTitle("house", "lares") });
    for (const [title] of FORMS) {
      named.engine.wiki.addTiddler({ title, tags: "carried", text: `there: ${title}` });
      r.engine.wiki.addTiddler({ title, tags: "carried", text: `here: ${title}` });
    }
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const on = (surface: string, verb: string, params: Record<string, unknown>) => reactor({ verb, params, surface }, ctx());
    return { r, named, on };
  }
  const textOf = (out: Record<string, unknown>): unknown => (out["tiddler"] as { fields: Record<string, string> }).fields["text"];
  const nameOf = (has: unknown): string | undefined => /^<<~ has name=(`{1,3})([\s\S]*?)\1 params=/.exec(String(has))?.[2];

  test("RED: for every form, on cli and mcp, the address an answer prints reads and dry-puts the same record; the title, the body and the base stay as the wiki holds them", async () => {
    const { named, on } = await shore();
    for (const surface of ["cli", "mcp"]) {
      for (const [title, here, there] of FORMS) {
        for (const [recipe, address, words] of [["default", here, `here: ${title}`], ["lares", there, `there: ${title}`]] as const) {
          const at = `${surface} ${recipe} ${title}`;
          const first = await on(surface, "get", { title: address, aperture: "arc" });
          expect(first, at).toMatchObject({ recipe, title, address });
          expect(textOf(first), at).toBe(words);
          expect(nameOf(first["has"]), at).toBe(address);
          const again = await on(surface, "get", { title: String(first["address"]), aperture: "arc" });
          expect(again, at).toEqual(first);
          expect(await on(surface, "get", { title: nameOf(first["has"])!, aperture: "arc" }), at).toEqual(first);
          const base = (first["tiddler"] as { hash: string }).hash;
          const dry = await on(surface, "put", { title: String(first["address"]), text: "moved", base, mu: "pentacle" });
          expect(dry, at).toMatchObject({ recipe, title, address });
          expect(dry["decision"], at).toBe("put");
        }
      }
    }
    expect(named.engine.wiki.getTiddler(HERE)?.fields["text"]).toBe(`there: ${HERE}`);
  });

  test("a listing spells each title beside itself: bare titles, has-line entries and a delete's consequence; a page of the reader's own wiki names no second list", async () => {
    const { on } = await shore();
    const filter = "[tag[carried]sort[title]]";
    for (const surface of ["cli", "mcp"]) {
      const page = await on(surface, "get", { title: "lar://lares/", filter });
      const titles = page["titles"] as string[], addresses = page["addresses"] as string[];
      expect(titles.length).toBe(FORMS.length);
      expect(addresses).toEqual(titles.map((t) => FORMS.find(([title]) => title === t)![2]));
      for (const [i, address] of addresses.entries()) expect((await on(surface, "get", { title: address }))["title"]).toBe(titles[i]);
      const cards = (await on(surface, "get", { title: "lar://lares/", filter, aperture: "measure" }))["entries"] as Array<{ title: string; address: string; has: string }>;
      for (const card of cards) {
        expect(card.address).toBe(FORMS.find(([title]) => title === card.title)![2]);
        expect(nameOf(card.has)).toBe(card.address);
      }
      const own = await on(surface, "get", { filter });
      expect(own["titles"]).toEqual(titles);
      expect(own).not.toHaveProperty("addresses");
      const gone = await on(surface, "delete", { title: `lar://lares/${SLOT}`, mu: "pentacle" });
      expect(gone).toMatchObject({ title: `lar:///${SLOT}`, address: `lar://lares/${SLOT}` });
    }
  });

  test("RED: an address a filter built prints as it stands where no record holds it; CONTROL: a stored title of the same letters rides the fragment", async () => {
    const { on } = await shore();
    const built = "lar://forge/#Room%204";
    for (const surface of ["cli", "mcp"]) {
      for (const title of ["lar:///", "lar://lares/"]) {
        const filter = "[[Room 4]lar.address[forge]]";
        expect(await on(surface, "get", { title, filter }), `${surface} ${title}`).toMatchObject({ titles: [built], ...(title === "lar:///" ? {} : { addresses: [built] }) });
        const [card] = (await on(surface, "get", { title, filter, aperture: "measure" }))["entries"] as Array<{ title: string; address: string }>;
        expect(card, `${surface} ${title}`).toMatchObject({ title: built, address: built });
        const [title_, here, there] = FORMS.at(-1)!;
        const [stored] = (await on(surface, "get", { title, filter: `[[${title_}]]`, aperture: "measure" }))["entries"] as Array<{ address: string }>;
        expect(stored!.address).toBe(title === "lar:///" ? here : there);
      }
    }
  });

  test("RED: a miss names its kind on every lens, spells what stands near as the reader speaks it, and says it in words; a filter that finds nothing answers empty", async () => {
    const { on } = await shore();
    const above = PATH.slice(0, PATH.lastIndexOf("/")), away = PATH.slice("ha.ka.ba/".length);
    for (const surface of ["cli", "mcp"]) {
      for (const [wiki, from] of [["lar:///", "here"], ["lar://lares/", "there"]] as const) {
        for (const lens of [{}, { meme: "true" }]) {
          const answer = await on(surface, "get", { title: `${wiki}${above}`, ...lens });
          expect(answer, `${surface} ${from}`).toMatchObject({ tiddler: null, miss: { kind: "beneath-only", beneath: { count: 2, names: ["a-slot-alone", "answers.carry.their-address"] } } });
          expect((answer["miss"] as { words: string }).words).toBe(`no meme/tiddler at ${wiki}${above} in this copy; 2 memes/tiddlers beneath: a-slot-alone · answers.carry.their-address`);
        }
        expect(await on(surface, "get", { title: `${wiki}breach.watch.fires/${away}` })).toMatchObject({ title: `lar:///breach.watch.fires/${away}`, miss: { kind: "nothing-here", near: [`${wiki}${PATH}`] } });
      }
      const empty = await on(surface, "get", { filter: "[[none]is[tiddler]]" });
      expect(empty).toMatchObject({ titles: [], total: 0 });
      expect(empty).not.toHaveProperty("miss");
    }
  });

  test("a cure prints what the caller said plus the change: no default the caller never wrote, another wiki in the title, and the cured call runs", async () => {
    const { on } = await shore();
    const cured = (surface: string, verb: string, params: Record<string, unknown>) => cureOf(on(surface, verb, params));
    for (const surface of ["cli", "mcp"]) {
      for (const params of [{ title: "Room 4", apertur: "arc" }]) {
        expect(await cured(surface, "get", params), surface).toBe("<<~ lares get=`Room 4` aperture=`arc`>>");
      }
      for (const params of [{ title: `lar://lares/${PATH}`, apertur: "arc" }]) {
        expect(await cured(surface, "get", params), surface).toBe(`<<~ lares get=\`lar://lares/${PATH}\` aperture=\`arc\`>>`);
      }
      const noText = await cured(surface, "put", { title: "lar://lares/#Room%204", mu: "nonsense" });
      expect(noText, surface).toContain("lar://lares/#Room%204");
      expect(noText, surface).not.toContain("recipe=");
      // A wiki read by filter alone leads with its bare address.
      expect(await cured(surface, "get", { title: "lar://lares/", filter: "[all[]]", limt: "2" }), surface).toContain("lar://lares/");
      // A refused fold keeps every other word the caller said.
      expect(await cured(surface, "get", { title: `lar://nowhere/${PATH}`, aperture: "arc" }), surface).toBe(`<<~ lares get=\`${HERE}\` aperture=\`arc\`>>`);
    }
  });
});

describe.skipIf(wikiSkip)(`a door verb run straight reads the address too, and a rename's to= reads it with the title${skipNote}`, () => {
  const PATH = "ha.ka.ba/probe/every-door.reads-the.address";
  test("RED: a direct door read of lar://forge/… reaches the forge wiki; a rename call across two wikis refuses address-wikis-crossed and one wiki lands its rename", async () => {
    const forge = await rig();
    const r = await callRig(forge, { slug: "forge" });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("forge", "forge") });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("herm", "herm") });
    forge.engine.wiki.addTiddler({ title: `lar:///${PATH}`, text: "THE FORGE WORDS" });
    r.engine.wiki.addTiddler({ title: `lar:///${PATH}`, text: "THE DEFAULT WORDS" });
    // The door verb alone, no call verb before it: the address picks the wiki's engine.
    const door = makeTiddlerGetReactor(r.opts);
    const read = await door({ title: `lar://forge/${PATH}` }, ctx());
    expect(JSON.stringify(read)).toContain("THE FORGE WORDS");
    expect(JSON.stringify(await door({ title: `lar:///${PATH}` }, ctx()))).toContain("THE DEFAULT WORDS");
    await expect(door({ title: `lar://nowhere/${PATH}` }, ctx())).rejects.toMatchObject({ reason: "address-out-of-reach" });
    // A rename across wikis refuses by name, through the call verb and through the door verb alike.
    const crossed = { title: `lar://forge/${PATH}`, to: `lar://herm/${PATH}-moved` };
    await expect(r.call("rename", crossed)).rejects.toMatchObject({ reason: "address-wikis-crossed" });
    await expect(makeTiddlerRenameReactor(r.opts)(crossed, ctx())).rejects.toMatchObject({ reason: "address-wikis-crossed" });
    // Both ends in the forge: the call reaches the forge's engine with both titles hostless (this rig's seeded record carries no layer's stamp,
    // so the engine's own answer refuses `rename-source-layer`; the routing, not the landing, stands proved here).
    const moved = await r.call("rename", { title: `lar://forge/${PATH}`, to: `lar://forge/${PATH}-moved` });
    expect(moved).toMatchObject({ recipe: "forge", title: `lar:///${PATH}`, to: `lar:///${PATH}-moved` });
    expect(JSON.stringify(await door({ title: `lar:///${PATH}` }, ctx())), "the default wiki's record stands").toContain("THE DEFAULT WORDS");
  });
});

describe.skipIf(wikiSkip)(`every cure that names a wiki speaks its address, and runs as printed${skipNote}`, () => {
  const PATH = "ha.ka.ba/probe/every-door.cures.speak";
  const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
  /** The params a printed `lares <verb> k="v" k=v` line carries, as the shell hands them over. */
  const paramsOfLine = (line: string): Record<string, string> => Object.fromEntries([...line.matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)].map((m) => [m[1]!, m[2] ?? m[3]!]));
  test("RED: the rename cure spells the title as an address and the new title beside it, and that line folds back to the same two records in one wiki; no cure names recipe=", () => {
    for (const recipe of ["default", "forge"]) {
      const line = `lares rename ${calledIn(recipe, `lar:///${PATH}`)} to="lar:///${PATH}-moved"`;
      expect(line).not.toContain("recipe=");
      const params = paramsOfLine(line);
      const folded = foldRenameTarget(params, foldAddressParams(params, book), book);
      expect(folded.refusal, line).toBeUndefined();
      expect(folded.params, line).toEqual({ title: `lar:///${PATH}`, to: `lar:///${PATH}-moved`, ...(recipe === "default" ? {} : { recipe }) });
    }
  });
  test("RED: the unreached, unanchored and layer-unstacked refusals teach the address, not recipe=", async () => {
    const r = await callRig();
    const door = makeTiddlerGetReactor(r.opts);
    const unreached = await door({ title: `lar:///${PATH}`, recipe: "nowhere" }, ctx()).then(() => null, (e: unknown) => e as Error);
    expect(unreached?.message).toMatch(/wiki-unreached/);
    expect(unreached?.message).not.toContain("recipe=");
    const unanchored = await makeWikiRenderReactor(r.opts)({ title: `lar:///${PATH}`, bag: "lar:///ha.ka.ba/bags/lares" }, ctx()).then(() => null, (e: unknown) => e as Error);
    expect(unanchored?.message).toMatch(/wiki-not-anchored/);
    // The address leads; recipe=<slug> appears only as the cure for a call that carries no title.
    expect(unanchored?.message).toContain("name the wiki in the address, `lar://<wiki>/<path>`");
    expect(unanchored?.message).toMatch(/where the call carries no title, with `recipe=<slug>`/);
    const bagged = await makeWikiFilterReactor(r.opts)({ filter: "[all[]]", bag: "lares" }, ctx()).then(() => null, (e: unknown) => e as Error);
    expect(bagged?.message).toContain("`title=lar://<wiki>/` beside the filter names the wiki whole");
    expect(bagged?.message).not.toContain("recipe=");
  });
});

describe.skipIf(wikiSkip)(`a face's realm reaches its own daemon wiki, another lit face's realm visits it, read live at each call${skipNote}`, () => {
  const ADDRESS = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon";
  test("RED: the caller's own realm reads its daemon wiki; another lit face's realm folds to a visit (target=h<N>) and B's words come back, the same title standing in A's wiki; a dark face refuses face-not-open; a wiki inside B's realm, a crossed target and a write refuse by name; a labelled realm folds to its own wiki", async () => {
    const forge = await rig();
    const faceB = await rig();
    const r = await callRig(forge, { slug: "forge" });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("house", "forge") });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("forge", "forge") });
    forge.engine.wiki.addTiddler({ title: ADDRESS, text: "the forge wiki's own" });
    faceB.engine.wiki.addTiddler({ title: ADDRESS, text: "FACE-B-WORDS" });
    r.engine.wiki.addTiddler({ title: ADDRESS, text: "FACE-A-WORDS" });
    // The visit stands as the cross-face reactor hands it (keyhive tests/face-realm-visit.test.ts runs the real one): a read carrying
    // `target` answers from the target's own wiki and names its face.
    const table = new VerbTable();
    const realGet = makeTiddlerGetReactor(r.opts);
    const faceBGet = makeTiddlerGetReactor(faceB.opts);
    const seen: Array<Record<string, unknown>> = [];
    table.register("tiddler-get", async (args, c) => {
      seen.push(args);
      const { target, recipe, ...rest } = args;
      // A visit to B's NAMED wiki (`recipe`) answers as `crossFaceReactor` does: B's words, the wiki's word beside the face.
      return target === undefined ? realGet(args, c) : { ...(await faceBGet(rest, c)), face: 1, visit: true, ...(typeof recipe === "string" && recipe !== "" ? { wiki: recipe } : {}) };
    });
    table.register("tiddler-put", makeTiddlerPutReactor(r.opts));
    table.register("tiddler-rename", makeTiddlerRenameReactor(r.opts));
    for (const [address, seat] of Object.entries(TIDDLER_CALL_SEATS)) table.answer(address, seat);
    let visits: FaceVisits = { self: 0, lit: { "ahi-nalu": 1 }, dark: ["quiet"] };
    let own: Record<string, string> = { mara: "default" };
    const reactor = makeCallReactor(table, tiddlerCallSource({ ...r.opts, faceRealms: () => own, visits: () => visits }, () => null));
    const go = (verb: string, params: Record<string, unknown>) => reactor({ verb, params, surface: "cli" }, ctx());
    const get = (title: string, more: Record<string, unknown> = {}) => go("get", { title, aperture: "arc", ...more });
    const mine = await get(`mara:${ADDRESS}`);
    expect(mine).toMatchObject({ recipe: "default" });
    expect(JSON.stringify(mine)).toContain("FACE-A-WORDS");
    // Another lit face's realm folds to the visit, and B's words come back naming B's face; A's words never answer.
    const visited = await get(`ahi-nalu:${ADDRESS}`);
    expect(seen.at(-1)).toMatchObject({ target: "h1" });
    expect(visited).toMatchObject({ face: 1, visit: true });
    expect(JSON.stringify(visited)).toContain("FACE-B-WORDS");
    expect(JSON.stringify(visited)).not.toContain("FACE-A-WORDS");
    // THE ANSWER NAMES THE FACE THAT ANSWERED: its printed address, handed back, visits B again and never reads A's own record.
    expect(visited).toMatchObject({ title: ADDRESS, address: `ahi-nalu:${ADDRESS}`, has: expect.stringContaining(`<<~ has name=\`ahi-nalu:${ADDRESS}\``) });
    expect(await get(String(visited["address"]))).toEqual(visited);
    expect(await get(ADDRESS, { target: "h1" })).toMatchObject({ address: `ahi-nalu:${ADDRESS}` });
    // A cure on a visit keeps the realm in the title, and a crossed target leaves the cured call.
    expect(await cureOf(get(`ahi-nalu:${ADDRESS}`, { tre: "true" }))).toContain(`ahi-nalu:${ADDRESS}`);
    expect(await cureOf(get(`ahi-nalu:${ADDRESS}`, { target: "h2" }))).not.toContain("target");
    // who@ names the seat: another lit face's seat with its default wiki is the same visit; a stranger who refuses by its own name.
    const bySeat = await get(`lar://ahi-nalu@default/${ADDRESS.slice("lar:///".length)}`);
    expect(bySeat).toMatchObject({ face: 1, visit: true });
    expect(JSON.stringify(bySeat)).toContain("FACE-B-WORDS");
    // A WHO BELONGS IN AN ASK: the answer names the realm the record stands in, and that printed address reads the same record back.
    expect(bySeat).toMatchObject({ address: `ahi-nalu:${ADDRESS}`, has: expect.stringContaining(`<<~ has name=\`ahi-nalu:${ADDRESS}\``) });
    expect(JSON.stringify(bySeat)).not.toContain("ahi-nalu@");
    expect(await get(String(bySeat["address"]))).toEqual(bySeat);
    const ownSeat = await get(`lar://mara@default/${ADDRESS.slice("lar:///".length)}`);
    expect(ownSeat).toMatchObject({ recipe: "default", address: ADDRESS });
    expect(JSON.stringify(ownSeat)).not.toContain("mara@");
    expect(await get(String(ownSeat["address"]))).toEqual(ownSeat);
    await expect(get(`lar://stranger@default/${ADDRESS.slice("lar:///".length)}`)).rejects.toMatchObject({ reason: "address-who-unknown" });
    // A dark face refuses face-not-open, never address-owner-unknown.
    await expect(get(`quiet:${ADDRESS}`)).rejects.toMatchObject({ reason: "face-not-open" });
    // A wiki inside another face's realm folds to a visit of that NAMED wiki (recipe=garden target=h1): the island's visit door decides seat
    // and reach (keyhive `face-realm-visit.test.ts`). The answer prints its FULL address, realm and wiki, and that address reads the same record back.
    const named = await get(`ahi-nalu:lar://garden/${ADDRESS.slice("lar:///".length)}`);
    expect(seen.at(-1)).toMatchObject({ target: "h1", recipe: "garden" });
    expect(named).toMatchObject({ face: 1, visit: true, wiki: "garden", address: `ahi-nalu:lar://garden/${ADDRESS.slice("lar:///".length)}` });
    expect(JSON.stringify(named)).toContain("FACE-B-WORDS");
    expect(await get(String(named["address"]))).toEqual(named);
    // A caller naming the realm and a different target refuses by name; the same face by ordinal is one visit.
    await expect(get(`ahi-nalu:${ADDRESS}`, { target: "h2" })).rejects.toMatchObject({ reason: "address-target-crossed" });
    await expect(get(`mara:${ADDRESS}`, { target: "h1" })).rejects.toMatchObject({ reason: "address-target-crossed" });
    expect(await get(`ahi-nalu:${ADDRESS}`, { target: "h1" })).toMatchObject({ face: 1 });
    // A write to another face's realm refuses by name; its words say a read visits and a write asks that face.
    const write = await go("put", { title: `ahi-nalu:${ADDRESS}`, text: "x" }).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(write?.reason).toBe("cross-face-write-refused");
    expect(write?.message).toContain("leaves its record in that face's working layer at once");
    expect(write?.message).toContain("a delete there removes it from that layer the same way");
    expect(write?.message).toContain("`lares wear <n>`");
    expect(write?.message).not.toContain("a gap in this house");
    // WITH THE ISLAND'S LEAVE, a put to that realm leaves the record there: the call waits for the drain's real outcome and answers landed
    // with the address, or owed with the votum's id where the face stands locked; a delete and a dark read still refuse.
    const left: Array<Record<string, unknown>> = [];
    let outcome: LeaveAnswer = { status: "landed", id: "vote-1", outcome: "cid-1" };
    const leaving = makeCallReactor(table, tiddlerCallSource({ ...r.opts, faceRealms: () => own, visits: () => visits,
      leave: async (input) => { left.push({ verb: input.verb, face: input.face, ordinal: input.ordinal, dark: input.dark, vower: input.vower, wiki: input.wiki, args: input.args, address: input.address }); return outcome; } }, () => null));
    const leave = (title: string, more: Record<string, unknown> = {}) => leaving({ verb: "put", params: { title, text: "left words", create: true, ...more }, surface: "cli" }, ctx());
    expect(await leave(`ahi-nalu:${ADDRESS}`)).toMatchObject({ landed: true, status: "landed", id: "vote-1", address: `ahi-nalu:${ADDRESS}`, face: "ahi-nalu" });
    expect(left.at(-1)).toMatchObject({ face: "ahi-nalu", ordinal: 1, dark: false, vower: "mara", wiki: null, args: { title: ADDRESS, text: "left words", create: true } });
    expect(left.at(-1)!["args"], "the leave rides no recipe, bag or target").not.toHaveProperty("target");
    outcome = { status: "owed", id: "vote-2" };
    expect(await leave(`quiet:${ADDRESS}`)).toMatchObject({ owed: true, status: "owed", id: "vote-2", address: `quiet:${ADDRESS}` });
    expect(left.at(-1)).toMatchObject({ face: "quiet", dark: true });
    outcome = { status: "refused", reason: "base-stale", detail: "base-stale: the record moved past the base" };
    await expect(leave(`ahi-nalu:${ADDRESS}`)).rejects.toMatchObject({ reason: "base-stale" });
    const reads = left.length;
    await expect(leaving({ verb: "get", params: { title: `quiet:${ADDRESS}` }, surface: "cli" }, ctx())).rejects.toMatchObject({ reason: "face-not-open" });
    expect((await leaving({ verb: "get", params: { title: `ahi-nalu:${ADDRESS}`, aperture: "arc" }, surface: "cli" }, ctx()))).toMatchObject({ face: 1, visit: true });
    expect(left.length, "a read leaves nothing").toBe(reads);
    // A DELETE through the realm's address rides the same leave, as a delete: it carries the base it read, a locked face owes it, a refusal answers by name.
    outcome = { status: "landed", id: "vote-d", outcome: "cid-d" };
    expect(await leaving({ verb: "delete", params: { title: `ahi-nalu:${ADDRESS}`, base: "sha256-abc" }, surface: "cli" }, ctx())).toMatchObject({ verb: "tiddler-delete", landed: true, status: "landed", id: "vote-d", face: "ahi-nalu" });
    expect(left.pop()).toMatchObject({ verb: "tiddler-delete", face: "ahi-nalu", ordinal: 1, vower: "mara", args: { title: ADDRESS, base: "sha256-abc" } });
    outcome = { status: "owed", id: "vote-e" };
    expect(await leaving({ verb: "delete", params: { title: `quiet:${ADDRESS}` }, surface: "cli" }, ctx())).toMatchObject({ verb: "tiddler-delete", owed: true, id: "vote-e" });
    expect(left.pop()).toMatchObject({ verb: "tiddler-delete", face: "quiet", dark: true });
    // A RENAME through the realm's address rides the same leave and answers both ends by address; a to= naming no realm stays in the title's.
    const NEXT = `${ADDRESS}-next`;
    const move = (title: string, to: string) => leaving({ verb: "rename", params: { title, to }, surface: "cli" }, ctx());
    outcome = { status: "landed", id: "vote-r", outcome: "cid-r" };
    for (const to of [NEXT, `ahi-nalu:${NEXT}`]) {
      expect(await move(`ahi-nalu:${ADDRESS}`, to)).toMatchObject({ verb: "tiddler-rename", landed: true, id: "vote-r", address: `ahi-nalu:${ADDRESS}`, to: NEXT, toAddress: `ahi-nalu:${NEXT}`, face: "ahi-nalu" });
      expect(left.pop()).toMatchObject({ verb: "tiddler-rename", face: "ahi-nalu", ordinal: 1, vower: "mara", args: { title: ADDRESS, to: NEXT } });
    }
    outcome = { status: "owed", id: "vote-s" };
    expect(await move(`quiet:${ADDRESS}`, NEXT)).toMatchObject({ verb: "tiddler-rename", owed: true, id: "vote-s", toAddress: `quiet:${NEXT}` });
    expect(left.pop()).toMatchObject({ verb: "tiddler-rename", face: "quiet", dark: true });
    expect(await move("quiet:lar:///#Room%204", "Room 5")).toMatchObject({ to: "Room 5", toAddress: "quiet:lar:///#Room%205" });
    expect(left.pop()).toMatchObject({ args: { title: "Room 4", to: "Room 5" } });
    for (const [title, to] of [[ADDRESS, `quiet:${NEXT}`], [`ahi-nalu:${ADDRESS}`, `quiet:${NEXT}`], [ADDRESS, `ahi-nalu:${NEXT}`]] as const) await expect(move(title, to), `${title} -> ${to}`).rejects.toMatchObject({ reason: "address-wikis-crossed" });
    outcome = { status: "refused", reason: "rename-target-stands", detail: "rename-target-stands: that title stands" };
    await expect(move(`ahi-nalu:${ADDRESS}`, NEXT)).rejects.toMatchObject({ reason: "rename-target-stands" });
    left.pop();
    // A NAMED WIKI OF THAT FACE ROUTES BY THE CALLER'S OWN CARRIERS: the caller stands no wiki `garden`, and neither the read nor the put asks for one.
    const garden = `ahi-nalu:lar://garden/${ADDRESS.slice("lar:///".length)}`;
    expect(await leaving({ verb: "get", params: { title: garden, aperture: "arc" }, surface: "cli" }, ctx())).toMatchObject({ face: 1, visit: true, wiki: "garden" });
    outcome = { status: "landed", id: "vote-3", outcome: "cid-3" };
    expect(await leave(garden)).toMatchObject({ landed: true, address: garden });
    expect(left.pop()).toMatchObject({ face: "ahi-nalu", wiki: "garden" });
    // A WIKI'S CARD STANDS IN THE READER'S OWN WIKI, whatever realm its title opens on, so a put there refuses as a card and leaves no page.
    for (const card of ["ahi-nalu:lar:///ha.ka.ba/wikis/notes", "quiet:lar:///ha.ka.ba/wikis/notes", "lar:///ha.ka.ba/wikis/notes"]) await expect(leave(card), card).rejects.toMatchObject({ reason: "wiki-card-derived" });
    expect(left.length, "no card leaves for another face").toBe(reads);
    expect(write?.message, "no votum command: a plain issued word pays nothing (face-intent-door.test.ts votum-vower-missing)").not.toContain("lares intent issue");
    // A labelled realm still folds to its own wiki, and a stranger refuses as unknown.
    expect(await get(`forge:${ADDRESS}`)).toMatchObject({ recipe: "forge" });
    await expect(get(`nowhere:${ADDRESS}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
    // A rename lands, and the next call follows it; a call whose caller the island cannot tell maps nothing.
    own = { iris: "default" }; visits = { self: 0, lit: {}, dark: [] };
    await expect(get(`mara:${ADDRESS}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
    expect(await get(`iris:${ADDRESS}`)).toMatchObject({ recipe: "default" });
    own = {}; visits = { self: null, lit: {}, dark: [] };
    await expect(get(`iris:${ADDRESS}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
  });
});

// ── the machina's voice (comms-ux-enacts landing 21)─────────────────────────────────────────────────────────────────

describe.skipIf(wikiSkip)(`the machina's voice: answers and refusals render through Iris-Sprite's templates${skipNote}`, () => {
  test("RED: with her canon shrine standing, an answer's human line reads its has line and a refusal reads code, detail and cure byte for byte; a working-layer edit of #/refusal/template changes the next refusal's line, and no line prints her name", async () => {
    const r = await callRig();
    seatCanon(r.engine, "lar:///ha.ka.ba/shrine/sprite/iris", { "$origin-bag": CANON });
    const got = await r.call("get", { title: "Note 04" });
    expect(got["human"]).toBe(got["has"]);
    const refusalOf = async (): Promise<CallRefusal> => {
      const err = await r.call("get", { titel: "Note 04" }).then(() => null, (e: unknown) => e);
      expect(err).toBeInstanceOf(CallRefusal);
      return err as CallRefusal;
    };
    const plain = await refusalOf();
    expect(plain.reason).toBe("param-unknown");
    // A REFUSAL ANSWERS ON THE VOID BAND (Iris #/refusal): its has line names the address asked, `band/void refused/<code>` and
    // what stands in the way; the cure follows as a call sigil on its own line.
    const plainHas = (plain as CallRefusal & { has: string }).has;
    expect(plain.band).toBe("void");
    expect(plainHas).toBe(`<<~ has name=\`get\` params=\`band/void refused/param-unknown ~ ${plain.detail}\`>>`);
    expect(plain.message).toBe(`${plainHas}\n${plain.cure}`);
    // A LAYER ABOVE CANON re-shapes her voice by seating the slot: the next refusal reads the new shape, its code and cure kept.
    const slot = r.engine.wiki.getTiddler(`${IRIS_SHRINE}#/refusal/template`)!.getFieldStrings();
    r.engine.wiki.addTiddler({ ...slot, "$origin-bag": DAEMON, text: "```text/vnd.tiddlywiki template\nrefused/<$text text=<<reason>>/> then <$text text=<<cure>>/>\n```" });
    const moved = await refusalOf();
    expect(moved.reason).toBe("param-unknown");
    expect(moved.message).toBe(`refused/param-unknown then ${moved.cure}`);
    for (const line of [String(got["human"]), plain.message, moved.message]) expect(line).not.toMatch(/Iris|Messenger/);
  });
});

describe.skipIf(wikiSkip)(`the one call: resolve, bind and dispatch through the live stack${skipNote}`, () => {
  test("RED: call(\"get\", {title}) answers what tiddler-get answers on the same fixture, the container defaulting through the canon entry, and the has line names the carrier", async () => {
    const r = await callRig();
    const direct = await makeTiddlerGetReactor(r.opts)({ ...A, title: "Note 04" }, ctx());
    const called = await r.call("get", { title: "Note 04" });
    const { has: directHas, ...plain } = direct;
    expect(called).toMatchObject(plain);
    // The stamp joins the has line's params, before its tagline: the line still leads with every param the door wrote.
    expect(String(called["has"]).startsWith(String(directHas).replace("params=`recipe/default ", "params=`").split(" ~ ")[0]!.replace(/`{1,3}>>$/, ""))).toBe(true);
    // EVERY ANSWER NAMES THE CARRIER THAT SHAPED IT: `carrier/ bag/ base/`, the base the carrier record's own hash.
    const seat = (await makeTiddlerGetReactor(r.opts)({ ...A, title: READS_SEAT }, ctx()))["tiddler"] as { hash: string };
    expect(called["carrier"]).toEqual({ carrier: READS_SEAT, bag: CANON, base: seat.hash });
    expect(String(called["has"])).toContain(`carrier/${READS_SEAT} bag/${CANON} base/${seat.hash}`);
    // EVERY HAS LINE NAMES ITS BAND (Iris #/bands): an inline answer rides `band/answered`, once, before the tagline.
    expect(String(called["has"]).split(" ~ ")[0]).toContain(`base/${seat.hash} band/answered`);
    expect(String(called["has"]).match(/band\//g)).toHaveLength(1);
    // THE STAMP SAYS ONLY WHAT IS NEW: the has line names the door and its carrier, and a registry-run door names no seat.
    expect(called).not.toHaveProperty("voice");
    expect(String(called["has"])).not.toContain("seat/");
    // The address and any skin's spelling reach the same door.
    expect(await r.call("lar:///engine.record.reads", { title: "Note 04" })).toMatchObject(plain);
    expect(await r.call("lares get", { title: "Note 04" })).toMatchObject(plain);
    // `get` with a filter chooses the other carrier by its `by/filter` entry.
    expect(await r.call("get", { filter: "[tag[memory]limit[2]]" })).toMatchObject({ recipe: "default", titles: ["Note 01", "Note 02"] });
  });

  test("RED: call(\"put\", …) under a base naming no heads lands with no base and says so", async () => {
    const r = await callRig();
    const old = await r.call("put", { title: "Note 04", fields: { status: "done" }, base: "sha256-" + "0".repeat(64) });
    expect(old).toMatchObject({ decision: "put", note: expect.stringMatching(/names no heads/), carrier: { carrier: PUTS_SEAT, bag: CANON } });
    expect(r.engine.wiki.getTiddler("Note 04")?.fields["status"]).toBe("done");
  });

  test("RED: a working-layer #/takes default changes what a call with no such param lands (mutability at the root)", async () => {
    const r = await callRig();
    expect(await r.call("put", { title: "Fresh one", text: "first", create: true })).toMatchObject({ decision: "put", created: true });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Fresh one")?.fields["tags"] ?? []).toEqual([]);
    // A layer above canon re-seats the put carrier's #/takes with a default on tag-add: the next call that names none lands it.
    const takes = r.engine.wiki.getTiddler(`${PUTS_SEAT}#/takes`)!.getFieldStrings();
    const moved = takes["text"]!.replace("name=`tag-add` params=`takes/list ~", "name=`tag-add` params=`takes/list default/stamped ~");
    expect(moved).not.toBe(takes["text"]);
    r.engine.wiki.addTiddler({ ...takes, text: moved, "$origin-bag": DAEMON });
    expect(await r.call("put", { title: "Fresh two", text: "second", create: true })).toMatchObject({ decision: "put", created: true });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Fresh two")?.fields["tags"]).toEqual(["stamped"]);
  });

  test("RED: the binding refuses by name with a cure: an unknown param names the nearest, a bag the recipe does not stack refuses, a shared word naming both choices names both", async () => {
    const r = await callRig();
    // A shared word naming neither choice takes the `default/true` entry (the record read), whose binding names the nearest param.
    await expect(r.call("get", { titel: "Note 04" })).rejects.toMatchObject({ reason: "param-unknown" });
    await expect(r.call("get", { title: "Note 04", filter: "[all[]]" })).rejects.toMatchObject({ reason: "call-ambiguous" });
    await expect(r.call("get", { title: "Note 04", titel: "x" })).rejects.toMatchObject({ reason: "param-unknown" });
    await expect(r.call("get", { title: "Note 04", titel: "x" })).rejects.toThrow(/\(its takes: [^)]*\)$/);
    await expect(r.call("get", { titel: "Note 04" })).rejects.toThrow(/the nearest: title.*cure: <<~ lares get=`Note 04`>>$/);
    await expect(r.call("get", { title: "Note 04", bag: "elsewhere" })).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
    await expect(r.call("put", { text: "no title" })).rejects.toMatchObject({ reason: "param-needed" });
    await expect(r.call("fetch", { title: "Note 04" })).rejects.toMatchObject({ reason: "call-unrouted" });
  });

  test("RED: THE WORN FACE REACHES (rulings/the-worn-face-is-the-default-reach): a call verb takes no face, so the binder refuses it by name before anything lands", async () => {
    const r = await callRig();
    for (const [verb, params] of [["put", { title: "Fresh face", text: "x", create: true, face: 7 }], ["get", { title: "Note 04", face: 1 }],
      ["delete", { title: "Note 04", face: 1 }], ["rename", { title: "Note 04", to: "Note 05", face: 1 }], ["get", { filter: "[all[]]", face: 1 }]] as const) {
      await expect(r.call(verb, params as Record<string, unknown>), verb).rejects.toMatchObject({ reason: "param-unknown" });
      await expect(r.call(verb, params as Record<string, unknown>), verb).rejects.toThrow(/takes no param "face"/);
    }
    expect(r.engine.wiki.getTiddler("Fresh face")).toBeUndefined();
    expect(r.engine.wiki.getTiddler("Note 04")).toBeDefined();
  });

  test("RED: a carrier whose door the host runs answers its bound plan; an address no reactor answers refuses affordance-unhandled", async () => {
    const r = await callRig();
    const spirit = "lar:///lantern.wick.trims";
    r.engine.wiki.addTiddler({ title: spirit, text: "! lantern.wick.trims ~ a spirit's door", tags: `[[${AFFORDANCE_TAG}]]` });
    r.engine.wiki.addTiddler({ title: `${spirit}#/takes`, text: "<<has entity=`arg` name=`wick` params=`takes/words needs/required ~ the wick`>>" });
    r.engine.wiki.addTiddler({ title: `${spirit}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim ~ trim`>>" });
    await expect(r.call("trim", { wick: "long" })).rejects.toMatchObject({ reason: "affordance-unhandled" });
    r.engine.wiki.addTiddler({ title: `${spirit}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim handler/host ~ trim`>>" });
    expect(await r.call("trim", { wick: "long" })).toMatchObject({ handler: "host", address: spirit, params: { wick: "long" }, carrier: { carrier: spirit } });
  });

  test("RED: a carrier whose skin line names acts/<title> runs that act live through call, its params as variables; a dry carry lands nothing; CONTROL: with no carrier-act seated it refuses affordance-unhandled", async () => {
    const r = await callRig();
    const spirit = "lar:///lantern.wick.trims";
    r.engine.wiki.addTiddler({ title: spirit, text: "! lantern.wick.trims ~ a spirit's door", tags: `[[${AFFORDANCE_TAG}]]` });
    r.engine.wiki.addTiddler({ title: `${spirit}#/takes`, text: [
      "<<has entity=`arg` name=`wick` params=`takes/words needs/required ~ the wick`>>",
      "<<has entity=`arg` name=`mu` params=`takes/words ~ the depth`>>",
      "<<has entity=`cell` name=`_` params=`mu/dry ~ the act over a capture view, landing nothing`>>",
    ].join("\n") });
    r.engine.wiki.addTiddler({ title: `${spirit}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim acts/acts/trim ~ trim`>>" });
    r.engine.wiki.addTiddler({ title: "acts/trim", text: "<$action-setfield $tiddler=\"Lantern\" wick=<<wick>>/>" });
    await expect(r.call("trim", { wick: "short" })).rejects.toMatchObject({ reason: "affordance-unhandled" });
    r.table.register("carrier-act", makeCarrierActReactor(r.opts));
    const dry = await r.call("trim", { wick: "short", mu: "_" });
    expect(dry).toMatchObject({ decision: "dry", act: "acts/trim", writes: [{ title: "Lantern", fields: expect.objectContaining({ wick: "short" }) }], carrier: { carrier: spirit } });
    expect(r.engine.wiki.getTiddler("Lantern")).toBeUndefined();
    const acted = await r.call("trim", { wick: "short" });
    expect(acted).toMatchObject({ decision: "acted", act: "acts/trim", address: spirit, wrote: ["Lantern"], receipt: "acts/trim#r1", carrier: { carrier: spirit } });
    expect(r.engine.wiki.getTiddler("Lantern")?.fields["wick"]).toBe("short");
  });

  test("REACH: the engine fixture's console, $tw.lares.call(\"get\", {title}), answers the has line and the record through the host's door", async () => {
    const r = await callRig();
    const call = callFaceOf(r.engine.wiki as never, () => callDoorOf(r.table, ctx()));
    const out = await call("get", { title: "Note 04" });
    expect(String(out["has"])).toMatch(/^<<~ has name=`Note 04`/);
    expect(out).toMatchObject({ recipe: "default", title: "Note 04", tiddler: { fields: { title: "Note 04" } }, carrier: { carrier: READS_SEAT } });
    // CONTROL: no door seated, the call answers its bound plan.
    const planned = await callFaceOf(r.engine.wiki as never, () => undefined)("get", { title: "Note 04" });
    expect(planned).toMatchObject({ handler: "host", params: { title: "Note 04", recipe: "default" } });
  });

  test("RED: a sigil goes in: the call sigil reads through the engine's own macro-call parser and answers what the call answers", async () => {
    const r = await callRig();
    const called = await r.call("get", { title: "Note 04" });
    for (const sigil of ["<<~ lares get=`Note 04`>>", `<<~lares get="Note 04">>`, `<<~ lares act="lares get" title=[[Note 04]]>>`, `<<~ lares act=\`lar:///engine.record.reads\` title=\`Note 04\`>>`]) {
      const read = await r.sigil(sigil);
      expect(read, sigil).toMatchObject({ recipe: "default", title: "Note 04", carrier: called["carrier"] });
      expect(read["tiddler"], sigil).toEqual(called["tiddler"]);
    }
    // A value holding a tick rides the triple tick; one holding a substitution mark rides the triple quote; a bare word, a switch.
    expect(await r.sigil("<<~ lares put=```Odd `one` here``` text=`x` create>>")).toMatchObject({ decision: "put", created: true });
    expect(await r.sigil('<<~ lares put=`Greeting` text="""$(who)$ greets""" create>>')).toMatchObject({ decision: "put", created: true });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Odd `one` here")?.fields["text"]).toBe("x");
    expect(r.engine.wiki.getTiddler("Greeting")?.fields["text"]).toBe("$(who)$ greets");
    // The console reads a whole sigil too, through the same parser.
    const utils = (r.engine.$tw as unknown as { utils: { parseMacroInvocationAsTransclusion: MacroCallParse } }).utils;
    const face = callFaceOf(r.engine.wiki as never, () => callDoorOf(r.table, ctx()), utils.parseMacroInvocationAsTransclusion.bind(utils));
    expect(await face("<<~ lares get=`Note 04`>>")).toMatchObject({ title: "Note 04", carrier: { carrier: READS_SEAT } });
    // A sigil the parser reads no call in refuses by name, and nothing runs.
    await expect(r.sigil("<<~ lares get=`Note 04`")).rejects.toMatchObject({ reason: "sigil-malformed" });
    // A value TiddlyWiki types for a render evaluates in the call source's engine wiki (calls-nest): a filter names its title.
    expect(await r.sigil("<<~ lares get={{{ [[Note 04]] }}}>>")).toMatchObject({ title: "Note 04", carrier: { carrier: READS_SEAT } });
    // Where no evaluator rides (this face has parse only), the same value refuses naming it, its cure the call written as text.
    await expect(face("<<~ lares get={{Note 04}}>>")).rejects.toThrow(/no evaluator stands here.*cure: <<~ lares get=`\{\{Note 04\}\}`>>/);
  });

  test("REACH: a refusal from call carries a cure sigil, and feeding that sigil back to call lands the cure", async () => {
    const r = await callRig();
    const live = ((await makeTiddlerGetReactor(r.opts)({ ...A, title: "Note 04" }, ctx()))["tiddler"] as { hash: string }).hash;
    const cure = await cureOf(r.call("put", { title: "Note 04", txt: "mended", base: live }));
    expect(cure).toBe(`<<~ lares put=\`Note 04\` base=\`${live}\` text=\`mended\`>>`);
    expect(await r.sigil(cure)).toMatchObject({ decision: "put" });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Note 04")?.fields["text"]).toBe("mended");
  });

  test("RED: call reads its carriers over the NAMED recipe's reader view: that wiki's layers shape the call, and a record the face may not read shapes none", async () => {
    const named = await rig();
    const r = await callRig(named);
    // The named wiki's working layer re-seats the put carrier's #/takes with a default tag; the anchor's stack keeps canon's.
    const takes = named.engine.wiki.getTiddler(`${PUTS_SEAT}#/takes`)!.getFieldStrings();
    const moved = takes["text"]!.replace("name=`tag-add` params=`takes/list ~", "name=`tag-add` params=`takes/list default/stamped ~");
    expect(moved).not.toBe(takes["text"]);
    named.engine.wiki.addTiddler({ ...takes, text: moved, "$origin-bag": DAEMON });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "lares"), owner: "worn", slug: "lares", petname: "lares", space: "lares" });
    expect(await r.call("put", { title: "lar://lares/#In%20lares", text: "x", create: true })).toMatchObject({ recipe: "lares", decision: "put" });
    await named.landed();
    expect(named.engine.wiki.getTiddler("In lares")?.fields["tags"]).toEqual(["stamped"]);
    expect(await r.call("put", { title: "In default", text: "x", create: true })).toMatchObject({ recipe: "default", decision: "put" });
    await r.landed();
    expect(r.engine.wiki.getTiddler("In default")?.fields["tags"] ?? [], "the anchor's stack seats canon's takes").toEqual([]);
    // A spirit's carrier resting in a bag the face may not read routes nothing for that face; a face that reads it reaches it.
    const sealed = bagUri("sealed");
    const spirit = "lar:///lantern.wick.trims";
    r.engine.wiki.addTiddler({ title: spirit, text: "! lantern.wick.trims ~ a spirit's door", tags: `[[${AFFORDANCE_TAG}]]`, "$origin-bag": sealed });
    r.engine.wiki.addTiddler({ title: `${spirit}#/takes`, text: "<<has entity=`arg` name=`wick` params=`takes/words ~ the wick`>>", "$origin-bag": sealed });
    r.engine.wiki.addTiddler({ title: `${spirit}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim handler/host ~ trim`>>", "$origin-bag": sealed });
    expect(await r.call("trim", { wick: "long" })).toMatchObject({ handler: "host", address: spirit });
    const unsealed: Cap = async (access, bag) => (bag === sealed ? { ok: false, reason: "no-grant" } : writer(access, bag));
    await expect(r.call("trim", { wick: "long" }, ctx(unsealed))).rejects.toMatchObject({ reason: "call-unrouted" });
  });

  test("RED: a wiki that seats no carriers answers a title read and a filter through the caller's own; its one carrier still shapes its word", async () => {
    const named = await rig();
    const r = await callRig(named, { plain: true });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "lares"), owner: "worn", slug: "lares", petname: "lares", space: "lares" });
    named.engine.wiki.addTiddler({ title: "Plain page", text: "only here", tags: "shelf", "$origin-bag": CANON });
    const read = await r.call("get", { title: "lar://lares/#Plain%20page" });
    expect(read).toMatchObject({ recipe: "lares", tiddler: { fields: { text: "only here" } }, carrier: { carrier: READS_SEAT, bag: CANON } });
    expect(await r.call("get", { title: "lar://lares/", filter: "[tag[shelf]]" })).toMatchObject({ recipe: "lares", titles: ["Plain page"] });
    await expect(r.call("fetch", { recipe: "lares", title: "Plain page" })).rejects.toMatchObject({ reason: "call-unrouted" });
    // The named wiki seats ONE of the two carriers the word `get` chooses between; the other still answers from the caller's stack.
    seatCanon(named.engine, READS_SEAT, { "$origin-bag": DAEMON });
    expect((await r.call("get", { title: "lar://lares/#Plain%20page" }))["carrier"]).toMatchObject({ bag: DAEMON });
    expect(await r.call("get", { title: "lar://lares/", filter: "[tag[shelf]]" })).toMatchObject({ titles: ["Plain page"], carrier: { bag: CANON } });
  });

  test("RED: a get that speaks recipe= refuses by one name on every surface and hands back the same call as an address, which then reads", async () => {
    const named = await rig();
    const r = await callRig(named, { slug: "shelf" });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const refusal = async (args: Record<string, unknown>): Promise<CallRefusal> => {
      const err = await reactor(args, ctx()).then(() => null, (e: unknown) => e);
      expect(err, JSON.stringify(args)).toBeInstanceOf(CallRefusal);
      expect((err as CallRefusal).reason).toBe("recipe-unspoken");
      return err as CallRefusal;
    };
    const cli = async (params: Record<string, string>) => (await refusal({ verb: "get", params, surface: "cli" })).cure;
    expect(await cli({ title: "Note 01", recipe: "shelf", aperture: "arc" })).toBe("lares get title='lar://shelf/#Note%2001' aperture=arc");
    expect(await cli({ filter: "[tag[memory]]", recipe: "shelf" })).toMatch(/^lares get .*title='?lar:\/\/shelf\//);
    expect(await cli({ meme: "true", recipe: "shelf" })).toMatch(/title='?lar:\/\/shelf\//);
    expect(await cli({ title: "Note 01", recipe: "default" })).toBe("lares get title='Note 01'");
    expect(await cli({ title: "Note 01", recipe: "nowhere" })).toContain("lar://nowhere/#Note%2001");
    expect((await refusal({ verb: "lar:///engine.record.reads", params: { title: "Note 01", recipe: "shelf" }, surface: "cli" })).cure).toContain("lar://shelf/#Note%2001");
    expect((await refusal({ verb: "get", params: { title: "Note 01", recipe: "shelf", fields: "tags" }, surface: "mcp" })).cure).toBe('get(title="lar://shelf/#Note%2001", params={"fields":"tags"})');
    const sigil = await refusal({ sigil: "<<~ lares get=`Note 01` recipe=`shelf`>>" });
    expect(sigil.cure).toBe("<<~ lares get=`lar://shelf/#Note%2001`>>");
    expect(await reactor({ sigil: sigil.cure }, ctx())).toMatchObject({ recipe: "shelf", tiddler: { fields: { title: "Note 01" } } });
  });

  test("RED: a put that speaks recipe= lands nothing on any surface and hands back the whole call as an address, the caller's words kept byte for byte", async () => {
    const named = await rig();
    const r = await callRig(named, { slug: "shelf" });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const refusal = async (args: Record<string, unknown>): Promise<CallRefusal> => {
      const err = await reactor(args, ctx()).then(() => null, (e: unknown) => e);
      expect(err, JSON.stringify(args)).toBeInstanceOf(CallRefusal);
      expect((err as CallRefusal).reason).toBe("recipe-unspoken");
      return err as CallRefusal;
    };
    // Every mark a surface might spend: quotes of both kinds, ticks, a fence, a substitution, a backslash, lines and a trailing one.
    const words = `it's "quoted" and \`ticked\`\n\`\`\`js\nconst a = "\\n";\n\`\`\`\n$(name)$ ]] é 🜄\n`;

    // THE TERMINAL: the cure runs through a real shell, and each param reads back as it was said.
    const said = { title: "New page", recipe: "shelf", text: words, fields: '{"mood":"dry"}', create: "true" };
    const { cure } = await refusal({ verb: "put", params: said, surface: "cli" });
    const argv = (line: string): string[] => execFileSync("sh", ["-c", `lares() { printf '%s\\0' "$@"; }; ${line}`], { encoding: "utf8" }).split("\0").slice(0, -1);
    expect(argv(cure!)).toEqual(["put", "title=lar://shelf/#New%20page", `text=${words}`, 'fields={"mood":"dry"}', "create=true"]);
    expect(argv((await refusal({ verb: "put", params: { title: "T", recipe: "shelf", append: "<b>" }, surface: "cli" })).cure!)).toEqual(["put", "title=lar://shelf/#T", "append=<b>"]);
    // `bag=` with `because=` stands beside the address; the daemon wiki's own word simply leaves.
    expect(argv((await refusal({ verb: "put", params: { title: "lar:///a.b.c/x", recipe: "shelf", bag: "shelf", because: "canon-copy-up", text: "x" }, surface: "cli" })).cure!))
      .toEqual(["put", "title=lar://shelf/a.b.c/x", "bag=shelf", "because=canon-copy-up", "text=x"]);
    expect(argv((await refusal({ verb: "put", params: { title: "T", recipe: "default", text: "x" }, surface: "cli" })).cure!)).toEqual(["put", "title=T", "text=x"]);

    // WORDS PAST ONE SHELL WORD'S REACH: the longest word that still runs prints inline; one byte more rides a pipe, and a terminal
    // that read a file keeps it, the words never read back.
    const most = "é".repeat((SHELL_WORD_MAX - "text=".length) / 2);
    const inline = (await refusal({ verb: "put", params: { title: "T", recipe: "shelf", text: most }, surface: "cli" })).cure!;
    expect(inline.startsWith("lares put ")).toBe(true);
    expect(spawnSync("sh", ["-s"], { input: inline.replace(/^lares/, "/bin/true") }).status).toBe(0);
    for (const key of ["text", "append"]) {
      const over = `${"a".repeat(SHELL_WORD_MAX)}'\n`;
      const piped = (await refusal({ verb: "put", params: { title: "T", recipe: "shelf", [key]: over }, surface: "cli" })).cure!;
      const ran = spawnSync("sh", ["-s"], { input: piped.replace("| lares put title=", "| node -e 'process.stdin.pipe(process.stdout); process.stderr.write(process.argv.slice(1).join(\"\\n\"))' put title="), encoding: "utf8", maxBuffer: 1 << 22 });
      expect(ran.stdout === over, `${key}: the pipe carries every byte`).toBe(true);
      expect(ran.stderr.split("\n")).toEqual(["put", "title=lar://shelf/#T", `${key}=-`]);
    }
    const file = await refusal({ verb: "put", params: { title: "T", recipe: "shelf", text: "a".repeat(SHELL_WORD_MAX), create: "true" }, surface: "cli", file: "/tmp/my page.md" });
    expect(file.cure).toBe("lares put title='lar://shelf/#T' file='/tmp/my page.md' create=true");
    expect(file.message.length).toBeLessThan(600);
    expect(file.detail).toContain("change only title=");

    // THE SEAT: each value keeps its type, and what the tool does not declare rides in params.
    expect((await refusal({ verb: "put", params: { title: "T", recipe: "shelf", text: "42", fields: { a: "1" }, create: true, "tag-add": "x" }, surface: "mcp" })).cure)
      .toBe('put(title="lar://shelf/#T", text="42", fields={"a":"1"}, create=True, params={"tag-add":"x"})');

    // THE SIGIL: run as written, the cure lands the words the refused call carried.
    const sigil = (await refusal({ verb: "put", params: { title: "New page", recipe: "shelf", text: words, create: true } })).cure!;
    expect(named.engine.wiki.getTiddler("New page")).toBeUndefined();
    expect(await reactor({ sigil }, ctx())).toMatchObject({ recipe: "shelf", decision: "put" });
    expect(named.engine.wiki.getTiddler("New page")?.fields["text"]).toBe(words);

    // Words no sigil literal can hold ride the console's own call, never a sigil that drops them.
    const every = "\`\`\` \"\"\" '\" ]] \`";
    const held = (await refusal({ verb: "put", params: { title: "T", recipe: "shelf", text: every } })).cure!;
    expect(held).toBe(`$tw.lares.call("put", ${JSON.stringify({ title: "lar://shelf/#T", text: every })})`);

  });

  test("RED: a delete and a rename that speak recipe= move nothing on any surface and hand back the same call as an address, which then runs", async () => {
    const named = await rig();
    const r = await callRig(named, { slug: "shelf" });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const cure = async (verb: string, params: Record<string, unknown>, surface?: string): Promise<string> => {
      const err = await reactor({ verb, params, ...(surface === undefined ? {} : { surface }) }, ctx()).then(() => null, (e: unknown) => e) as CallRefusal;
      expect(err?.reason, `${verb} ${JSON.stringify(params)}`).toBe("recipe-unspoken");
      return err.cure!;
    };
    await reactor({ verb: "put", params: { title: "lar://shelf/#Old%20page", text: "kept", create: true } }, ctx());
    const standing = named.engine.wiki.getTiddler("Old page")!.fields["text"];

    expect(await cure("delete", { title: "Old page", recipe: "shelf", base: "sha256-1", family: "true" }, "cli")).toBe("lares delete title='lar://shelf/#Old%20page' base=sha256-1 family=true");
    expect(await cure("delete", { title: "Old page", recipe: "shelf", bag: "shelf", because: "custody" }, "cli")).toBe("lares delete title='lar://shelf/#Old%20page' bag=shelf because=custody");
    expect(await cure("delete", { title: "Old page", recipe: "default" }, "cli")).toBe("lares delete title='Old page'");
    expect(await cure("delete", { title: "Old page", recipe: "shelf", family: true, way: "reveal", because: "custody" }, "mcp")).toBe('delete(title="lar://shelf/#Old%20page", family=True, way="reveal", params={"because":"custody"})');
    expect(await cure("lar:///engine.record.removes", { title: "Old page", recipe: "shelf" }, "cli")).toBe("lares delete title='lar://shelf/#Old%20page'");
    expect(await cure("rename", { title: "Old page", to: "New page", recipe: "shelf" }, "cli")).toBe("lares rename title='lar://shelf/#Old%20page' to='New page'");
    expect(await cure("rename", { title: "Old page", to: "New page", recipe: "shelf", base: "sha256-1" }, "mcp")).toBe('rename(title="lar://shelf/#Old%20page", to="New page", base="sha256-1")');
    const move = await cure("rename", { title: "Old page", to: "New page", recipe: "shelf" });
    const gone = await cure("delete", { title: "New page", recipe: "shelf" });
    expect(named.engine.wiki.getTiddler("Old page")?.fields["text"], "nothing moved").toBe(standing);

    // A RENAME INTO ANOTHER WIKI moves nothing either: it refuses naming both wikis, whichever end names the far one.
    for (const params of [{ title: "lar://shelf/#Old%20page", to: "lar://default/#New%20page" }, { title: "Note 01", to: "lar://shelf/#New%20page" }]) {
      await expect(reactor({ verb: "rename", params }, ctx())).rejects.toMatchObject({ reason: expect.stringMatching(/^address-/) });
    }
    expect(named.engine.wiki.tiddlerExists("New page")).toBe(false);

    // Run as written, each cure reaches the shelf's own engine.
    expect(await reactor({ sigil: move }, ctx())).toMatchObject({ recipe: "shelf", title: "Old page", to: "New page" });
    expect(await reactor({ sigil: gone }, ctx())).toMatchObject({ recipe: "shelf", title: "New page" });
  });

  test("RED: a msg, a cast and the ash list work in one wiki, so a spoken recipe= refuses, hands back the same call without it, and says plainly where a call that named another wiki lands", async () => {
    const r = await callRig(await rig(), { slug: "shelf" });
    for (const card of ["lar:///engine.msg.lands", "lar:///library.oracle.speaks", "lar:///forge.law.ash-list"]) seatCanon(r.engine, card, { "$origin-bag": CANON });
    r.table.register("msg", makeMsgReactor(r.opts));
    for (const [address, seat] of Object.entries(MSG_CALL_SEATS)) r.table.answer(address, seat);
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const refusal = async (verb: string, params: Record<string, unknown>, surface?: string): Promise<CallRefusal> => {
      const err = await reactor({ verb, params, ...(surface === undefined ? {} : { surface }) }, ctx()).then(() => null, (e: unknown) => e) as CallRefusal;
      expect(err?.reason, `${verb} ${JSON.stringify(params)}`).toBe("recipe-unspoken");
      return err;
    };
    const before = r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/memory/stream/]]");
    // The word that names home leaves, and the refusal names no other wiki.
    const same = await refusal("msg", { stream: "tern", note: "it's kept", recipe: "default" }, "cli");
    expect(same.cure).toBe(`lares msg stream=tern note='it'\\''s kept'`);
    expect(same.detail).toContain("lands there");
    expect(same.detail).not.toContain("never in");
    // A word that named another wiki never drops in silence.
    const other = await refusal("msg", { stream: "tern", note: "kept", recipe: "herm" }, "mcp");
    expect(other.cure).toBe('act(address="lar:///engine.msg.lands", args={"stream":"tern","note":"kept"})');
    expect(other.detail).toContain("the caller's own wiki, and what it records lands there, never in herm; nothing landed");
    expect((await refusal("lares oracle cast", { asking: "which road first?", recipe: "default" }, "cli")).cure).toBe("lares oracle cast asking='which road first?'");
    expect((await refusal("lar:///library.oracle.speaks", { asking: "q", recipe: "herm" }, "mcp")).detail).toContain("never in herm");
    const ash = await refusal("lar:///forge.law.ash-list", { recipe: "forge" }, "cli");
    expect(ash.cure).toBe("lares lar:///forge.law.ash-list");
    expect(ash.detail).toContain("reads the wiki forge alone");
    expect((await refusal("lar:///forge.law.ash-list", { recipe: "notes", after: "c" })).detail).toContain("never notes; nothing ran");
    // A title that names another wiki's entry never withdraws the one at home under that name.
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    expect((await refusal("msg", { stream: "tern", mu: "00", title: "lar://shelf/ha.ka.ba/memory/stream/tern/x" })).detail).toContain("never in shelf");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/memory/stream/]]"), "nothing landed").toEqual(before);
    // CONTROL: the handed-back call runs.
    expect(await reactor({ verb: "msg", params: { stream: "tern", note: "kept" } }, ctx())).toMatchObject({ recipe: "default", stream: "tern" });
  });

  test("RED: the render, parse, projection and floor cards read their wiki from the address: a spoken recipe= refuses with the same line run whole", async () => {
    const r = await callRig(await rig(), { slug: "shelf" });
    const cards = ["engine.wiki.renders", "engine.wiki.parses", "engine.meme.projects", "engine.floor.pins"];
    for (const card of cards) seatCanon(r.engine, `lar:///${card}`, { "$origin-bag": CANON });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "shelf") }, { title: islandLabelTitle("worn", "default") }]);
    const reactor = makeCallReactor(r.table, { ...tiddlerCallSource(r.opts, () => null), islandBook: () => book });
    /** A terminal's line as the dispatcher binds it: the door's words with its positionals, then the named params. */
    const line = (words: string[], params: Record<string, unknown>) => reactor({ words, params, surface: "cli", bind: true }, ctx());
    const refused = async (ask: Promise<unknown>, reason = "recipe-unspoken"): Promise<string> => {
      const err = await ask.then(() => null, (e: unknown) => e) as CallRefusal;
      expect(err?.reason).toBe(reason);
      return String(err.cure);
    };
    // The title a caller wrote bare stays in the line handed back, and so does a door's own step.
    expect(await refused(line(["wiki", "render", "My Note"], { recipe: "shelf", form: "html" }))).toBe("lares wiki render form=html title='lar://shelf/#My%20Note'");
    expect(await refused(line(["wiki", "render"], { recipe: "shelf", text: "{{T}}" }))).toBe("lares wiki render text='{{T}}' title=lar://shelf/");
    expect(await refused(line(["wiki", "parse", "My Note"], { recipe: "default" }))).toBe("lares wiki parse title='My Note'");
    expect(await refused(line(["vessel", "floor", "status"], { title: "lar:///a.b.c/x", cid: "c", recipe: "shelf" }))).toBe("lares vessel floor status title=lar://shelf/a.b.c/x cid=c");
    expect(await refused(line(["meme", "project", "lar:///a.b.c/x"], { to: "html", recipe: "shelf", bag: "b" }))).toBe("lares meme project to=html bag=b title=lar://shelf/a.b.c/x");
    expect(await refused(line(["meme", "project", "notes/x.mem"], { to: "html", recipe: "shelf" })), "a file keeps its path").toBe("lares meme project to=html title=notes/x.mem");

    // The old word for an address, and the old seat of a workspace filter, come back the same way.
    expect(await refused(reactor({ verb: "lar:///engine.meme.projects", params: { uri: "lar:///a.b.c/x", to: "md" }, surface: "mcp" }, ctx()), "param-unknown")).toBe('act(address="lar:///engine.meme.projects", args={"to":"md","title":"lar:///a.b.c/x"})');
    expect(await refused(reactor({ verb: "lar:///engine.meme.projects", params: { uri: "lar:///a.b.c/x", to: "md", recipe: "shelf" }, surface: "mcp" }, ctx()))).toBe('act(address="lar:///engine.meme.projects", args={"to":"md","title":"lar://shelf/a.b.c/x"})');
    expect(await refused(line(["wiki", "render", "[tag[x]]"], { output: "workspace", recipe: "shelf" }))).toBe("lares wiki render output=workspace filter='[tag[x]]' title=lar://shelf/");
    expect(await refused(line(["wiki", "render", "[tag[x]]"], { output: "workspace", title: "lar://shelf/" }), "param-unknown")).toBe("lares wiki render output=workspace title=lar://shelf/ filter='[tag[x]]'");

    // CONTROL: the lines handed back bind, each to the wiki its address names.
    const bound = async (words: string[], params: Record<string, unknown>) => (await line(words, params) as { params: Record<string, unknown> }).params;
    expect(await bound(["wiki", "render"], { title: "lar://shelf/#My%20Note" })).toMatchObject({ title: "My Note", recipe: "shelf" });
    expect(await bound(["wiki", "render"], { title: "lar://shelf/", text: "{{T}}" })).toEqual({ text: "{{T}}", recipe: "shelf" });
    expect(await bound(["wiki", "render"], { title: "lar://shelf/", filter: "[tag[x]]", output: "workspace" })).toMatchObject({ recipe: "shelf", filter: "[tag[x]]" });
    expect(await bound(["vessel", "floor"], { step: "status", title: "lar://shelf/a.b.c/x", cid: "c" })).toMatchObject({ title: "lar:///a.b.c/x", recipe: "shelf" });
    expect(await bound(["meme", "project"], { title: "lar://shelf/a.b.c/x", to: "md", bag: "b" })).toEqual({ title: "lar:///a.b.c/x", recipe: "shelf", to: "md", bag: "b" });
    // A card that never says so still refuses a wiki named whole, and a render of one with no span asks for its source.
    await expect(reactor({ verb: "delete", params: { title: "lar://shelf/" } }, ctx())).rejects.toMatchObject({ reason: "address-names-a-wiki" });
    await expect(line(["wiki", "render"], { title: "lar://shelf/" })).rejects.toMatchObject({ reason: "address-names-a-wiki" });
  });

  test("RED: the survey, watch and sidebar cards read their wiki from the address: a spoken recipe= refuses with the same line run whole", async () => {
    const r = await callRig(await rig(), { slug: "shelf" });
    const cards = ["engine.layer.reads", "engine.filter.watches", "render.sidebar.lays"];
    for (const card of cards) seatCanon(r.engine, `lar:///${card}`, { "$origin-bag": CANON });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "shelf") }, { title: islandLabelTitle("worn", "default") }]);
    const reactor = makeCallReactor(r.table, { ...tiddlerCallSource(r.opts, () => null), islandBook: () => book });
    /** A terminal's line as the dispatcher binds it: the door's words with its positionals, then the named params. */
    const line = (words: string[], params: Record<string, unknown>) => reactor({ words, params, surface: "cli", bind: true }, ctx());
    const refused = async (ask: Promise<unknown>): Promise<string> => {
      const err = await ask.then(() => null, (e: unknown) => e) as CallRefusal;
      expect(err?.reason).toBe("recipe-unspoken");
      return String(err.cure);
    };
    expect(await refused(line(["wiki", "status"], { recipe: "shelf" }))).toBe("lares wiki status title=lar://shelf/");
    expect(await refused(line(["wiki", "status"], { recipe: "default" })), "this wiki's layers, never the survey").toBe("lares wiki status title=lar:///");
    expect(await refused(reactor({ verb: "lar:///engine.filter.watches", params: { filter: "[tag[x]]", recipe: "shelf" }, surface: "mcp" }, ctx()))).toBe('act(address="lar:///engine.filter.watches", args={"filter":"[tag[x]]","title":"lar://shelf/"})');
    expect(await refused(reactor({ verb: "lar:///engine.filter.watches", params: { id: "w", mu: "00", recipe: "shelf" }, surface: "mcp" }, ctx()))).toContain('"title":"lar://shelf/"');
    expect(await refused(reactor({ verb: "lar:///render.sidebar.lays", params: { expected: "a", resulting: "b", recipe: "shelf" }, surface: "cli" }, ctx()))).toContain("title=lar://shelf/");
    // CONTROL: the lines handed back bind, each to the wiki its address names.
    const bound = async (words: string[], params: Record<string, unknown>) => (await line(words, params) as { params: Record<string, unknown> }).params;
    expect(await bound(["wiki", "status"], { title: "lar://shelf/" })).toEqual({ recipe: "shelf" });
    expect(await bound(["wiki", "status"], { title: "lar:///" })).toEqual({ recipe: "default" });
    expect(await bound(["wiki", "status"], { target: "h1" }), "no title reads the survey").not.toHaveProperty("recipe");
    expect(await bound(["lar:///engine.filter.watches"], { title: "lar://shelf/", id: "w", mu: "00", filter: "[tag[x]]" })).toMatchObject({ recipe: "shelf", id: "w" });
    expect(await bound(["lar:///render.sidebar.lays"], { title: "lar://shelf/", expected: "fixed-fluid", resulting: "fluid-fixed" })).toMatchObject({ recipe: "shelf" });
  });

  test("RED: a door run straight reads a whole wiki's address too: the survey and a span answer in the wiki it names", async () => {
    const named = await rig();
    named.engine.wiki.addTiddler({ title: "Sign", text: "the shelf speaks" });
    const r = await callRig(named, { slug: "shelf" });
    r.engine.wiki.addTiddler({ title: islandLabelTitle("worn", "shelf"), owner: "worn", slug: "shelf", petname: "shelf", space: "shelf" });
    expect(await makeWikiRenderReactor(r.opts)({ title: "lar://shelf/", text: "{{Sign}}" }, ctx())).toMatchObject({ recipe: "shelf", text: "the shelf speaks" });
    expect(await makeWikiRenderReactor(r.opts)({ title: "lar:///", text: "here" }, ctx())).toMatchObject({ recipe: "default", text: "here" });
    expect(await makeWikiStatusReactor(r.opts)({ title: "lar://shelf/" }, ctx())).toMatchObject({ recipe: "shelf" });
    expect(await makeWikiStatusReactor(r.opts)({ title: "lar:///" }, ctx())).toMatchObject({ recipe: "default" });
    await expect(makeWikiRenderReactor(r.opts)({ title: "lar://shelf/" }, ctx())).rejects.toMatchObject({ reason: "address-names-a-wiki" });
  });

  test("WELD: every canon carrier finds a registered reactor, an acts/ entry, handler/host or handler/seat; every seat names a carrier canon holds", async () => {
    const engine = await bootTestWiki();
    const dir = new URL("../../../bags/lares/", import.meta.url);
    const { readdirSync } = await import("node:fs");
    for (const file of readdirSync(dir).filter((f) => /^[\w-]+\.[\w-]+\.[\w-]+\.mem$/.test(f))) {
      const text = readFileSync(new URL(file, dir), "utf8");
      engine.ingestCarrier(headTitleOf(text), text);
    }
    const reader = callReaderOf(engine.wiki as never);
    const seats = { ...TIDDLER_CALL_SEATS, ...ORACLE_CALL_SEATS, ...MSG_CALL_SEATS, ...FORGE_CALL_SEATS };
    const carriers = engine.wiki.filterTiddlers(`[all[tiddlers]tag[${AFFORDANCE_TAG}]!regexp[#/]]`);
    expect(carriers.length).toBeGreaterThan(50);
    const orphans = carriers.filter((title) => {
      const address = addressOfTitle(title);
      if (address !== null && seats[address] !== undefined) return false;
      if (hostHandled(reader, title)) return false;
      // AN ACT WHOSE HANDLER RESTS IN THE SEAT (fork 10): the vessel binds it and the MCP seat's own process runs it.
      if (skinLines(reader.textOf, title).some((entry) => entry.params["handler"] === "seat")) return false;
      return !skinLines(reader.textOf, title).some((entry) => entry.name === "tw5" && entry.params["acts"] !== undefined);
    });
    expect(orphans).toEqual([]);
    const held = new Set(carriers.map((t) => addressOfTitle(t)));
    expect(Object.keys(seats).filter((a) => !held.has(a))).toEqual([]);
  });
});

// ── the terminal speaks the call shape (comms-ux-enacts landing 8) ───────────────────────────────────

describe.skipIf(wikiSkip)(`a terminal's call: words turn by their entry's kind, and the default choice reads${skipNote}`, () => {
  test("RED: a cli call turns each word by its entry's takes/ kind: json lands the field, names split on commas, a count reads a number, a flag reads true", async () => {
    const r = await callRig();
    expect(await r.cli("put", { title: "Note 04", fields: '{"a":"1","b":"2"}' })).toMatchObject({ decision: "put" });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Note 04")?.fields).toMatchObject({ a: "1", b: "2" });
    expect(await r.cli("put", { title: "Note 04", unset: "a,b" })).toMatchObject({ decision: "put" });
    await r.landed();
    expect(r.engine.wiki.getTiddler("Note 04")?.fields["a"]).toBeUndefined();
    expect(r.engine.wiki.getTiddler("Note 04")?.fields["b"]).toBeUndefined();
    expect(await r.cli("put", { title: "Fresh by terminal", text: "first", create: "true" })).toMatchObject({ decision: "put", created: true });
    // A count reads as a number: a byte cap at the reactor's floor (256 bytes; a smaller cap reads as the floor) sends the largest
    // field home, named under omitted.
    expect(await r.cli("put", { title: "Note 04", fields: JSON.stringify({ pad: "p".repeat(400) }) })).toMatchObject({ decision: "put" });
    await r.landed();
    expect(await r.cli("get", { title: "Note 04", "max-bytes": "256" })).toMatchObject({ tiddler: { omitted: expect.arrayContaining(["pad"]) } });
    // CONTROL: the console surface takes the same param as a value, untouched.
    expect(await r.call("put", { title: "Note 05", fields: { c: "3" } })).toMatchObject({ decision: "put" });
  });

  test("RED: a word its kind refuses answers param-malformed with a cure sigil, and nothing lands", async () => {
    const r = await callRig();
    await expect(r.cli("put", { title: "Fresh flag", text: "x", create: "yes" })).rejects.toMatchObject({ reason: "param-malformed" });
    await expect(r.cli("get", { title: "Note 04", "max-bytes": "ten" })).rejects.toMatchObject({ reason: "param-malformed" });
    const cure = await cureOf(r.cli("put", { title: "Note 04", fields: "{not json" }));
    expect(cure).toMatch(/^<<~ lares put=.*fields=`<fields>`.*>>$/);
    expect(cure).toContain("put=`Note 04`");
    await r.landed();
    expect(r.engine.wiki.tiddlerExists("Fresh flag")).toBe(false);
  });

  test("RED: a bare get naming neither title nor filter takes the default choice: meme=true lists the families", async () => {
    const r = await callRig();
    let listed: Record<string, unknown> | null = null;
    r.table.register("meme-list", async (args) => { listed = args; return { roots: [], next: null }; });
    expect(await r.cli("get", { meme: "true" })).toMatchObject({ roots: [], carrier: { carrier: READS_SEAT } });
    expect(listed).toMatchObject({ meme: true, recipe: "default" });
    expect(await r.call("get", { meme: true })).toMatchObject({ roots: [], carrier: { carrier: READS_SEAT } });
  });

  test("RED: get title=… form=text reads the whole text where the gradient would leave it home; the form leaves the reactor's args", async () => {
    const r = await callRig();
    r.engine.setTiddler({ title: "Big", text: "x".repeat(70_000) });
    expect(await r.cli("get", { title: "Big" })).toMatchObject({ aperture: { applied: "measure" }, tiddler: { omitted: ["text"] } });
    const whole = await r.cli("get", { title: "Big", form: "text" });
    expect(whole).toMatchObject({ aperture: { asked: "arc", applied: "arc" } });
    expect((whole["tiddler"] as { fields: Record<string, string> }).fields["text"]).toHaveLength(70_000);
    expect(whole["form"]).toBeUndefined();
  });

  test("RED: both dials bind on the cli surface: get title=… aperture=measure mu=? answers the card, echoing the full carry and N/rank", async () => {
    const r = await callRig();
    const card = await r.cli("get", { title: "Note 04", aperture: "measure", mu: "?" });
    expect(card).toMatchObject({ mu: { asked: "?", carry: "?0", words: "cup" }, aperture: { words: "10/measure" } });
    expect((card["tiddler"] as { fields: Record<string, string> }).fields["text"]).toBeUndefined();
  });

  test("RED: a read naming neither recipe nor bag reads the daemon wiki; a bag the recipe does not stack refuses wiki-layer-unstacked", async () => {
    const r = await rig();
    expect(await makeTiddlerGetReactor(r.opts)({ title: "Note 04" }, ctx())).toMatchObject({ recipe: "default", title: "Note 04", tiddler: { fields: { title: "Note 04" } } });
    await expect(makeTiddlerGetReactor(r.opts)({ recipe: "default", bag: "elsewhere", title: "Note 04" }, ctx())).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
  });
});

// ── the two dials, mu the lens and aperture the range (landing 6, re-cut by the keyword head) ─────────────

describe.skipIf(wikiSkip)(`the two dials: mu reads the seed's carries against the carrier's cells, aperture sets the range${skipNote}`, () => {
  /** The call rig with the standing meme fixture placed: a root and two slots. */
  async function muRig() {
    const r = await callRig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    return r;
  }
  const hasLines = (out: Record<string, unknown>): number => (String(out["has"]).match(/<<~ has name=/g) ?? []).length;

  test("RED: each range of get on the meme fixture: none keeps the gradient, pulse to measure the card, arc and theme the whole, arc beside slot one span", async () => {
    const r = await muRig();
    const none = await r.call("get", { title: MEME });
    expect(none).toMatchObject({ lens: "record", tiddler: { position: "root" } });
    expect(none["mu"], "a defaulted Rest stays silent").toBeUndefined();
    expect(none["aperture"], "no aperture asks no range: the gradient names what rode").toMatchObject({ asked: null, applied: "arc" });
    for (const aperture of ["pulse", "beat", "measure", "10/measure", "10"]) {
      const card = await r.call("get", { title: MEME, aperture });
      expect(card, aperture).toMatchObject({ lens: "meme", aperture: { asked: aperture, applied: "measure" } });
      expect((card["meme"] as { text?: string }).text, `${aperture}: the card leaves the text home`).toBeUndefined();
      expect(hasLines(card), `${aperture}: the lines its band carries`).toBe(aperture === "pulse" ? 1 : 3);
      const slots = (card["meme"] as { slots: Array<{ first: string | null }> }).slots;
      if (aperture === "pulse") expect(slots).toEqual([]);
      if (aperture === "beat") expect(slots.map((s) => s.first)).toEqual([null, null]);
    }
    expect(await r.call("get", { title: MEME, aperture: "measure" })).toMatchObject({ aperture: { n: 10, rank: "measure", words: "10/measure" } });
    for (const aperture of ["arc", "16/arc", "theme", "18"]) {
      const whole = await r.call("get", { title: MEME, aperture });
      expect(whole, aperture).toMatchObject({ lens: "meme", aperture: { applied: "arc" } });
      const text = String((whole["meme"] as { text?: string }).text);
      expect(text, aperture).toContain("body of a");
      expect(text, aperture).toContain("body of b");
    }
    const span = await r.call("get", { title: MEME, aperture: "arc", slot: "#/b" });
    expect(span).toMatchObject({ aperture: { applied: "arc" }, meme: { slot: "#/b" } });
    expect(String((span["meme"] as { slotText?: string }).slotText)).toContain("body of b");
    expect(String((span["meme"] as { slotText?: string }).slotText)).not.toContain("body of a");
    await expect(r.call("get", { title: MEME, aperture: "3/measure" })).rejects.toMatchObject({ reason: "aperture-malformed" });
  });

  test("RED: mu names the lens on get, never the range: ?0 and !0 answer their cells at the asked range, echoing the full carry", async () => {
    const r = await muRig();
    for (const mu of ["?", "?0", "cup"]) {
      const out = await r.call("get", { title: MEME, mu, aperture: "measure" });
      expect(out, mu).toMatchObject({ aperture: { applied: "measure" }, mu: { asked: mu, carry: "?0", words: "cup", axis: "single" } });
    }
    for (const mu of ["!", "!0", "sword"]) {
      const out = await r.call("get", { title: MEME, mu, aperture: "arc" });
      expect(out, mu).toMatchObject({ mu: { carry: "!0", words: "sword" }, aperture: { rank: "arc", applied: "arc" } });
    }
    // The lens alone keeps the gradient: mu moves no range.
    expect(await r.call("get", { title: MEME, mu: "!0" })).toMatchObject({ lens: "record", mu: { carry: "!0" } });
    for (const mu of ["0", "00", "rest", "arcana"]) expect(await r.call("get", { title: MEME, mu }), mu).toMatchObject({ lens: "record", mu: { carry: "00", axis: "rest" } });
  });

  test("RED: a filter call reads as the wand already: ?0 reads *?, the range sets the depth: measure a page of has lines, arc entries whole, and beside match their lines", async () => {
    const r = await muRig();
    const filter = `[[${MEME}]] [[Note 04]]`;
    for (const mu of ["*?", "?*", "relation", "?", "?0", "cup"]) {
      const page = await r.call("get", { filter, mu, aperture: "measure" });
      expect(page, mu).toMatchObject({ mu: { carry: "*?", words: "relation" } });
      const entries = page["entries"] as Array<{ title: string; has?: string; fields: Record<string, string> }>;
      expect(entries.map((x) => x.title), mu).toEqual([MEME, "Note 04"]);
      for (const entry of entries) {
        expect(String(entry.has).startsWith(`<<~ has name=\`${entry.title}\``), `${mu}: ${entry.title}`).toBe(true);
        expect(entry.fields["text"], `${mu}: a card entry carries no text`).toBeUndefined();
      }
    }
    const detail = await r.call("get", { filter: "[[Note 04]]", mu: "detail", aperture: "arc" });
    expect(detail).toMatchObject({ mu: { carry: "*!", words: "detail" } });
    const [entry] = detail["entries"] as Array<{ has?: string; fields: Record<string, string> }>;
    expect(String(entry!.has).startsWith("<<~ has name=`Note 04`")).toBe(true);
    expect(entry!.fields["text"]).toBe(r.engine.wiki.getTiddler("Note 04")!.fields["text"]);
    const heard = await r.call("get", { filter: "[[Note 04]]", aperture: "arc", match: "Note 01" });
    const [lined] = heard["entries"] as Array<{ has?: string; fields: Record<string, string>; lines?: Array<{ text: string }>; matches?: number }>;
    expect(lined!.fields["text"], "beside match the lines ride, never the whole text").toBeUndefined();
    expect(lined).toMatchObject({ matches: 1, lines: [{ n: 1, text: "see [[Note 01]] and note 4" }] });
    expect(String(lined!.has).startsWith("<<~ has name=`Note 04`")).toBe(true);
    // CONTROL: the wand alone, and pulse or beat, read the page of titles, as the plain filter does.
    expect(await r.call("get", { filter, mu: "wand" })).toMatchObject({ titles: [MEME, "Note 04"], mu: { carry: "*0" } });
    for (const aperture of ["pulse", "beat"]) expect(await r.call("get", { filter, aperture }), aperture).toMatchObject({ titles: [MEME, "Note 04"] });
  });

  test("RED: a conflict carry answers its first tool and names the second as the next call; feeding that call back answers the second", async () => {
    const r = await muRig();
    for (const mu of ["?!", "dubious-move"]) {
      const out = await r.call("get", { title: MEME, mu, aperture: "measure" });
      expect(out, mu).toMatchObject({ aperture: { applied: "measure" }, mu: { carry: "?0", axis: "conflict" } });
      const next = String((out["mu"] as { next?: string }).next);
      expect(next.startsWith("<<~ lares get=`lar:///t/x`"), next).toBe(true);
      expect(next, mu).toContain("mu=`sword`");
      expect(await r.sigil(next), mu).toMatchObject({ aperture: { applied: "measure" }, mu: { carry: "!0", axis: "single" } });
    }
    // The other order answers the Sword first and names the Cup.
    const flipped = await r.call("get", { title: MEME, mu: "!?" });
    expect(flipped).toMatchObject({ mu: { carry: "!0", axis: "conflict", next: expect.stringContaining("mu=`cup`") } });
  });

  test("RED: a carry outside the table refuses mu-cell-empty with a cure sigil: the Pentacle on get names the plain call, and the cure lands; a burned word refuses naming its seed carry", async () => {
    const r = await muRig();
    for (const mu of ["_", "_0", "pentacle", "*!", "signal-jam"]) {
      const cure = await cureOf(r.call("get", { title: MEME, mu }));
      expect(cure.startsWith("<<~ lares get=`lar:///t/x`"), cure).toBe(true);
      expect(await r.sigil(cure), mu).toMatchObject({ title: MEME });
    }
    await expect(r.call("get", { title: MEME, mu: "_0" })).rejects.toMatchObject({ reason: "mu-cell-empty" });
    await expect(r.call("get", { title: MEME, mu: "deep" })).rejects.toMatchObject({ reason: "mu-malformed" });
    await expect(r.call("get", { title: MEME, mu: "*?!" })).rejects.toMatchObject({ reason: "mu-malformed" });
    for (const [word, seed] of [["relate", "cup"], ["assert", "sword"], ["dry", "pentacle"], ["many", "wand"], ["unask", "rest"]] as const) {
      const cure = await cureOf(r.call("get", { title: MEME, mu: word }));
      expect(cure, word).toContain(`mu=\`${seed}\``);
    }
  });

  test("RED: a write door answers its receipt and the dry band alone: ?0 the default, a layer that tables a lens the put walks none of refuses and lands no write", async () => {
    const r = await muRig();
    // The write's default reads ?0 (cup): the receipt's has line, echoed.
    expect(await r.call("put", { title: "Cup one", text: "x", create: true })).toMatchObject({ decision: "put", mu: { carry: "?0", words: "cup" } });
    // MUTABILITY AT THE ROOT: a working layer tables `*?` on the put; the put door walks no such lens, so it refuses and names the plain call.
    const takes = r.engine.wiki.getTiddler(`${PUTS_SEAT}#/takes`)!.getFieldStrings();
    const moved = `${takes["text"]!}\n<<has entity=\`cell\` name=\`*?\` params=\`mu/relation ~ a page the put never answers\`>>\n`;
    r.engine.wiki.addTiddler({ ...takes, text: moved, "$origin-bag": DAEMON });
    const cure = await cureOf(r.call("put", { title: "Dry one", text: "x", create: true, mu: "relation" }));
    expect(cure).not.toContain("mu=");
    await r.landed();
    expect(r.engine.wiki.getTiddler("Dry one"), "a lens never lands as a write").toBeUndefined();
  });

  test("RED: the cells rest in carrier records: a working layer that drops the get's cup cell refuses ?0, and the sword still answers", async () => {
    const r = await muRig();
    const takes = r.engine.wiki.getTiddler(`${READS_SEAT}#/takes`)!.getFieldStrings();
    const moved = takes["text"]!.replace(/<<has entity=`cell` name=`\?0`[^\n]*\n/, "");
    expect(moved).not.toBe(takes["text"]);
    r.engine.wiki.addTiddler({ ...takes, text: moved, "$origin-bag": DAEMON });
    await expect(r.call("get", { title: MEME, mu: "cup" })).rejects.toMatchObject({ reason: "mu-cell-empty" });
    expect(await r.call("get", { title: MEME, mu: "sword", aperture: "arc" })).toMatchObject({ aperture: { applied: "arc" } });
  });

  test("RED: a seat chooses its verb by params: a get with meme and no title reaches the family listing", async () => {
    const r = await muRig();
    let listed: Record<string, unknown> | null = null;
    r.table.register("meme-list", async (args) => { listed = args; return { roots: [], next: null }; });
    expect(await r.call("lares get", { meme: true, tree: true })).toMatchObject({ roots: [], carrier: { carrier: READS_SEAT } });
    expect(listed).toMatchObject({ meme: true, tree: true, recipe: "default" });
    // CONTROL: a title beside meme still reads the record door.
    expect(await r.call("lares get", { title: MEME, meme: true })).toMatchObject({ lens: "meme", title: MEME });
  });

  test("REACH: $tw.lares.call(\"get\", {title, aperture: \"measure\"}) answers one has line; the same at arc answers every slot", async () => {
    const r = await muRig();
    const call = callFaceOf(r.engine.wiki as never, () => callDoorOf(r.table, ctx()));
    const card = await call("get", { title: "Note 04", aperture: "measure" });
    expect(hasLines(card)).toBe(1);
    expect((card["tiddler"] as { fields: Record<string, string> }).fields["text"]).toBeUndefined();
    const whole = await call("get", { title: MEME, aperture: "arc" });
    expect((whole["meme"] as { slots: Array<{ slot: string }> }).slots.map((s) => s.slot)).toEqual(["#/a", "#/b"]);
    expect(String((whole["meme"] as { text?: string }).text)).toContain("body of b");
  });
});

// ── dry, the preview of every write and act (comms-ux-enacts landing 7) ──────────────────────────────

describe.skipIf(wikiSkip)(`dry previews every write and act: the door walks its law to the last step and lands nothing${skipNote}`, () => {
  /** The call rig with the standing meme fixture placed: a root and two slots. */
  async function dryRig() {
    const r = await callRig();
    expect((await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(r.engine.wiki))).decision).toBe("ingest");
    return r;
  }
  /** THE STORE, READ WHOLE: every record the wiki holds, and every record (and kāpae) each layer's store holds. */
  async function storeOf(r: Awaited<ReturnType<typeof dryRig>>): Promise<string> {
    const wiki = r.engine.wiki.allTitles().sort().map((title) => [title, r.engine.wiki.getTiddler(title)!.getFieldStrings()]);
    const layers: unknown[] = [];
    for (const bag of [CANON, DAEMON]) {
      const store = r.composite.storeForBag(bag) as MemoryTiddlerStore;
      for (const title of [...(await store.listVisible()), ...store.listTombstoned()].sort()) layers.push([bag, title, await store.get(title)]);
    }
    return JSON.stringify({ wiki, layers });
  }
  /** One dry call between two reads of the store: the answer, once the store reads unmoved (and no layer heard a change). */
  async function dryly(r: Awaited<ReturnType<typeof dryRig>>, verb: string, params: Record<string, unknown>): Promise<Record<string, unknown>> {
    const before = await storeOf(r);
    let heard = 0;
    const stop = r.composite.subscribe(() => { heard++; });
    const answer = await r.call(verb, params);
    await r.landed();
    stop();
    expect(await storeOf(r), `${verb} ${JSON.stringify(params)}: a dry call moves nothing`).toBe(before);
    expect(heard, `${verb}: no layer hears a change`).toBe(0);
    return answer;
  }

  test("RED: a dry put on a plain record and on a meme slot answers what the real put then lands, hash for hash, and the store holds no change between them", async () => {
    const r = await dryRig();
    const carrier = (await readMeme(MEME, wikiMemeSink(r.engine.wiki)))!.canonicalHash;
    const cases: Array<{ params: Record<string, unknown>; needs: Record<string, unknown> }> = [
      { params: { title: "Note 04", text: "a dry rewrite" }, needs: { base: null } },
      { params: { title: `${MEME}#/a`, text: "! a\n\nthe slot rewritten" }, needs: { carrierBase: carrier } },
      { params: { title: "Fresh note", text: "first words", create: true }, needs: { base: null } },
    ];
    for (const { params, needs } of cases) {
      for (const mu of ["pentacle", "_", "_0", "overview", "_?", "?_"]) {
        const dry = await dryly(r, "put", { ...params, mu });
        expect(dry, `${params["title"]} ${mu}`).toMatchObject({ dry: "summary", decision: "put", bag: DAEMON, needs });
        expect(dry["diff"], `${mu}: the summary carries no diff`).toBeUndefined();
      }
      const dry = await dryly(r, "put", { ...params, mu: "pentacle" });
      const real = await r.call("put", params);
      await r.landed();
      expect(real["dry"], "the real put lands").toBeUndefined();
      for (const key of ["decision", "bag", "created", "changed", "hash", "textHash", "canonicalHash", "landed", "kept", "tombstoned"]) {
        expect(dry[key], `${params["title"]}: ${key}`).toEqual(real[key]);
      }
    }
    // The family's base moved with the real slot put; a dry put now names the carrier's new base.
    const resealed = (await readMeme(MEME, wikiMemeSink(r.engine.wiki)))!.canonicalHash;
    expect(resealed).not.toBe(carrier);
    expect(await dryly(r, "put", { title: `${MEME}#/b`, text: "! b\n\nagain", mu: "pentacle" })).toMatchObject({ needs: { carrierBase: resealed } });
  });

  test("RED: a dry diff (_!) names each record the put would move, its fields before and after and its text line by line; the answer carries the carrier's seat hints", async () => {
    const r = await dryRig();
    const dry = await dryly(r, "put", { title: "Note 04", text: "a dry rewrite", "tag-add": "reviewed", mu: "precision" });
    expect(dry).toMatchObject({ dry: "diff", decision: "put", mu: { carry: "_!", words: "precision" } });
    expect(dry["diff"]).toEqual([{
      title: "Note 04", act: "change", fields: { tags: { before: "memory", after: "memory reviewed" } },
      text: ["@@ -1,1 +1,1 @@", "-see [[Note 01]] and note 4", "+a dry rewrite"],
    }]);
    // A family write's diff names the slot that moves and the root that reseals over it.
    const slot = await dryly(r, "put", { title: `${MEME}#/a`, text: "! a\n\nthe slot rewritten", mu: "_!" });
    const moved = (slot["diff"] as Array<{ title: string; act: string; text?: string[] }>);
    expect(moved.map((entry) => entry.title)).toContain(`${MEME}#/a`);
    expect(moved.find((entry) => entry.title === `${MEME}#/a`)!.text).toEqual(expect.arrayContaining(["-body of a", "+the slot rewritten"]));
    // SEAT HINTS: the carrier's #/gate lines ride every dry answer, read off the carrier the stack seats.
    expect(dry["hints"]).toEqual(expect.arrayContaining([expect.objectContaining({ entity: "gate", name: "write", params: expect.objectContaining({ ocap: "write-on-the-landing-bag" }) })]));
    expect((await r.call("get", { title: "Note 04" }))["hints"], "a read carries no dry hints").toBeUndefined();
  });

  test("RED: a dry family delete answers the consequence the refusal answers today; a dry cut answers the slot it would tombstone; neither lands", async () => {
    const r = await dryRig();
    const refused = await r.call("delete", { title: MEME });
    expect(refused).toMatchObject({ decision: "refused", refusal: "tiddler-delete-in-a-family" });
    const dry = await dryly(r, "delete", { title: MEME, family: true, mu: "precision" });
    expect(dry).toMatchObject({ dry: "diff", decision: "removed", mode: "plain", needs: { base: null } });
    expect(dry["consequence"]).toEqual(refused["consequence"]);
    const leaving = [...(dry["tombstoned"] as string[]), ...(dry["retracted"] as string[])].sort();
    expect(leaving).toEqual(expect.arrayContaining([MEME, `${MEME}#/a`, `${MEME}#/b`]));
    const removals = dry["diff"] as Array<{ title: string; act: string }>;
    expect(removals.map((entry) => entry.title).sort()).toEqual(leaving);
    expect(new Set(removals.map((entry) => entry.act))).toEqual(new Set(["remove"]));
    // A slot leaves by the cut of its parent's text: the dry cut answers what the real cut then tombstones and the base it reseals to.
    const cut = await dryly(r, "delete", { title: `${MEME}#/b`, mu: "pentacle" });
    expect(cut).toMatchObject({ dry: "summary", decision: "removed", mode: "cut" });
    const realCut = await r.call("delete", { title: `${MEME}#/b` });
    await r.landed();
    for (const key of ["decision", "mode", "tombstoned", "canonicalHash", "parent"]) expect(cut[key], key).toEqual(realCut[key]);
    // The real family delete removes what the dry one named.
    const again = await dryly(r, "delete", { title: MEME, family: true, mu: "pentacle" });
    const real = await r.call("delete", { title: MEME, family: true });
    await r.landed();
    for (const key of ["decision", "mode", "tombstoned", "retracted", "consequence"]) expect(again[key], key).toEqual(real[key]);
  });

  test("RED: a dry rename answers the move, the forwarder and the hash the real rename lands, landing nothing", async () => {
    const r = await dryRig();
    await r.hold(DAEMON, ["Note 03"]);
    const dry = await dryly(r, "rename", { title: "Note 03", to: "Note 03b", mu: "precision" });
    expect(dry).toMatchObject({ dry: "diff", decision: "renamed", forwarder: "Note 03", needs: { base: null } });
    const entries = dry["diff"] as Array<{ title: string; act: string; fields: Record<string, { before: string | null; after: string | null }> }>;
    expect(entries.find((entry) => entry.title === "Note 03b")?.act).toBe("create");
    expect(entries.find((entry) => entry.title === "Note 03")?.fields["forward-to"]).toEqual({ before: null, after: "Note 03b" });
    const real = await r.call("rename", { title: "Note 03", to: "Note 03b" });
    await r.landed();
    expect(real).toMatchObject({ decision: "renamed", hash: dry["hash"], relinked: dry["relinked"] });
  });

  test("RED (rename preview): a dry rename of a meme root names the slots that would move, the referrers that relink, the prose referrers that would NOT follow, the forwarder, and lands nothing", async () => {
    const r = await dryRig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: "Shelf", list: `[[${MEME}]] Other`, "$origin-bag": DAEMON });
    wiki.addTiddler({ title: "Prose", text: `the room at ${MEME} stays named here`, "$origin-bag": DAEMON });
    wiki.addTiddler({ title: "Bystander", text: "no mention", "$origin-bag": DAEMON });
    await r.hold(DAEMON, [MEME, `${MEME}#/a`, `${MEME}#/b`, "Shelf", "Prose", "Bystander"]);
    const to = `${MEME}-moved`;
    const dry = await dryly(r, "rename", { title: MEME, to, mu: "pentacle" });
    expect(dry).toMatchObject({ dry: "summary", decision: "renamed", forwarder: MEME });
    const preview = dry["preview"] as { moves: unknown; relinks: unknown; stays: unknown; forwarder: string };
    expect(preview.moves).toEqual({ count: 3, titles: { [MEME]: to, [`${MEME}#/a`]: `${to}#/a`, [`${MEME}#/b`]: `${to}#/b` } });
    expect(preview.relinks).toEqual({ count: 1, titles: ["Shelf"] });
    expect(preview.stays).toEqual({ count: 1, titles: ["Prose"] });
    expect(preview.forwarder).toBe(MEME);
  });

  test("RED (rename preview): a dry rename the door would refuse answers the refusal, marked dry, landing nothing", async () => {
    const r = await dryRig();
    await r.hold(DAEMON, ["Note 03", "Note 04"]);
    const dry = await dryly(r, "rename", { title: "Note 03", to: "Note 04", mu: "pentacle" });
    expect(dry).toMatchObject({ decision: "refused", refusal: "rename-target-stands", dry: "summary" });
  });

  test("RED (rename preview): a referrer this face may not read rides as a withheld count in relinks and stays, never by name", async () => {
    const r = await dryRig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: "Shelf", list: "[[Note 03]]", "$origin-bag": DAEMON });
    wiki.addTiddler({ title: "Prose", text: "see Note 03 here", "$origin-bag": DAEMON });
    wiki.addTiddler({ title: "$:/temp/lares/hidden-referrer", text: "also names Note 03", "$origin-bag": DAEMON });
    await r.hold(DAEMON, ["Note 03", "Shelf", "Prose"]);
    const dry = await dryly(r, "rename", { title: "Note 03", to: "Note 03b", mu: "pentacle" });
    const preview = dry["preview"] as { relinks: { count: number; titles: string[] }; stays: { count: number; titles: string[]; withheld?: number } };
    expect(preview.relinks).toEqual({ count: 1, titles: ["Shelf"] });
    expect(preview.stays).toEqual({ count: 2, titles: ["Prose"], withheld: 1 });
    expect(JSON.stringify(dry)).not.toContain("hidden-referrer");
    // CONTROL on the shape: each list carries count, titles the face reads, and withheld only where some stay hidden.
    expect(Object.keys(preview.relinks).every((k) => ["count", "titles", "withheld"].includes(k))).toBe(true);
  });

  test("RED (call-unrouted cure): a spelling the caller wrote as a param never cures the word; a legit unwritten nearest still does", async () => {
    const r = await dryRig();
    const err = await r.call("pu", { put: "x" }).then(() => null, (e: unknown) => e) as CallRefusal | null;
    expect(err!.reason).toBe("call-unrouted");
    expect(err!.message).not.toContain("nearest spelling: put");
    const ok = await r.call("gat", { title: "Note 03" }).then(() => null, (e: unknown) => e) as CallRefusal | null;
    expect(ok!.message).toContain("nearest spelling: get");
  });

  test("RED (param-unknown cure): an unknown param never cures by moving its value into another named param; to= stays as written", async () => {
    const r = await dryRig();
    await r.hold(DAEMON, ["Note 03"]);
    const err = await r.call("rename", { title: "Note 03", to: "Note 03b", tp: "pentacle" }).then(() => null, (e: unknown) => e) as CallRefusal | null;
    expect(err).toBeInstanceOf(CallRefusal);
    expect(err!.reason).toBe("param-unknown");
    expect(err!.cure ?? "").not.toContain("to=`pentacle`");
    expect(err!.cure ?? "").toContain("to=`Note 03b`");
  });

  test("RED: an act whose seat walks no dry path refuses mu-cell-empty and names the plain call, even where a layer tables the cell; a door the host runs refuses the same", async () => {
    const r = await dryRig();
    const seat = (address: string, skin: string): void => {
      r.engine.wiki.addTiddler({ title: address, text: `! ${address.slice(7)} ~ a spirit's door`, tags: `[[${AFFORDANCE_TAG}]]`, "$origin-bag": DAEMON });
      r.engine.wiki.addTiddler({ title: `${address}#/takes`, "$origin-bag": DAEMON,
        text: "<<has entity=`arg` name=`wick` params=`takes/words ~ the wick`>>\n<<has entity=`arg` name=`mu` params=`takes/depth ~ the depth`>>\n<<has entity=`cell` name=`_?` params=`mu/dry-relate ~ a dry trim`>>" });
      r.engine.wiki.addTiddler({ title: `${address}#/skins/console`, text: `<<has entity=\`skin\` name=\`console\` params=\`${skin}\`>>`, "$origin-bag": DAEMON });
    };
    const wick = "lar:///lantern.wick.trims";
    seat(wick, "spells/trim ~ trim the wick");
    let ran = 0;
    r.table.register("wick-trim", async () => { ran++; return { trimmed: true }; });
    r.table.answer(wick, { verb: "wick-trim" });
    expect(await r.call("trim", { wick: "long" })).toMatchObject({ trimmed: true });
    const cure = await cureOf(r.call("trim", { wick: "long", mu: "overview" }));
    expect(ran, "the reactor never ran for the dry call").toBe(1);
    expect(cure).not.toContain("mu=");
    expect(await r.sigil(cure), "the cure lands the plain call").toMatchObject({ trimmed: true });
    expect(ran).toBe(2);
    const oil = "lar:///lantern.oil.pours";
    seat(oil, "spells/pour handler/host ~ the host pours");
    expect(await r.call("pour", { wick: "long" })).toMatchObject({ handler: "host", address: oil });
    await expect(r.call("pour", { wick: "long", mu: "overview" })).rejects.toMatchObject({ reason: "mu-cell-empty" });
  });
});

describe("lineDiff: a dry diff reads text line by line", () => {
  test("a changed line answers one hunk with its context; an add and a removal count on their own side", () => {
    expect(lineDiff("one\ntwo\nthree", "one\n2\nthree")).toEqual(["@@ -1,3 +1,3 @@", " one", "-two", "+2", " three"]);
    expect(lineDiff("", "first words")).toEqual(["@@ -0,0 +1,1 @@", "+first words"]);
    expect(lineDiff("gone", "")).toEqual(["@@ -1,1 +0,0 @@", "-gone"]);
    expect(lineDiff("same", "same")).toEqual([]);
  });

  test("changes far apart answer two hunks, each with three lines of context", () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
    const after = before.map((line, i) => (i === 1 ? "second" : i === 17 ? "eighteenth" : line));
    const hunks = lineDiff(before.join("\n"), after.join("\n")).filter((line) => line.startsWith("@@"));
    expect(hunks).toEqual(["@@ -1,5 +1,5 @@", "@@ -15,6 +15,6 @@"]);
  });
});

// ── msg, streams, heads and the inbox (comms-ux-enacts landings 14 and 15) ──────────────────────────────

/**
 * The call rig with the msg carrier standing in canon beside the core verbs', and the msg door seated by address. Every msg
 * rides the one call, so the carrier the stack seats binds it; each answer waits for the store's landings.
 */
async function msgRig() {
  const r = await callRig();
  seatCanon(r.engine, "lar:///engine.msg.lands", { "$origin-bag": CANON });
  r.table.register("msg", makeMsgReactor(r.opts));
  for (const [address, seat] of Object.entries(MSG_CALL_SEATS)) r.table.answer(address, seat);
  const msg = async (params: Record<string, unknown>, c: VerbContext = ctx()): Promise<Record<string, unknown>> => {
    const out = await r.call("msg", params, c);
    await r.landed();
    return out;
  };
  const titles = async (filter: string, c: VerbContext = ctx()): Promise<string[]> =>
    (await makeWikiFilterReactor(r.opts)({ ...A, filter }, c))["titles"] as string[];
  const fieldsOf = (title: string): Record<string, string> | undefined => r.engine.wiki.getTiddler(title)?.getFieldStrings();
  const inbox = async (stream: string, c: VerbContext = ctx()): Promise<string[]> =>
    ((await msg({ stream, mu: "?0" }, c))["inbox"] as Array<{ title: string }>).map((entry) => entry.title);
  return { ...r, msg, titles, fieldsOf, inbox };
}

/** A record another face holds: the island lands it stamped with that face's bag, which a reader may or may not read. */
const SEALED = bagUri("sealed");
const sealedReader: Cap = async (access, bag) => (bag === SEALED ? { ok: false, reason: "no-grant" } : access === "read" || bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
/** A title written as a pattern: every regexp mark escaped. */
const literally = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

describe.skipIf(wikiSkip)(`msg lands an entry; a stream takes a root${skipNote}`, () => {
  test("a generated vessel notice names the forge crossing, and a replay recognizes the same msg", async () => {
    const r = await msgRig();
    r.engine.wiki.addTiddler({ title: islandLabelTitle("forge", "forge"), owner: "forge", slug: "forge", petname: "forge", space: "forge" });
    const target = "lar:///ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    const queued: Array<{ args: { verb: string; params: Record<string, unknown> } }> = [];
    const notice = vesselNotices({ records: async () => [{ title: target, breath: "om" }],
      enqueue: (intent: { args: { verb: string; params: Record<string, unknown> } }) => queued.push(intent), pour: async () => {} });
    await notice("standing");
    const { verb, params } = queued[0]!.args;
    const first = await r.call(verb, params);
    await r.landed();
    expect(first).toMatchObject({ recipe: "default", place: "forge", decision: "put" });
    expect(r.engine.wiki.getTiddler(String(first["title"]))?.getFieldStrings()).toMatchObject({ to: target.replace("lar:///", "lar://forge/"), note: params["note"], from: params["from"] });
    const again = await r.call(verb, params);
    expect(again["title"]).toBe(first["title"]);
    expect(again["decision"]).toBe("exists");
    expect(callPourAnswer({ ok: true, output: again }, verb)).toMatchObject({ state: "void" });
  });
  test("RED: the stream-stage keys burned: re, scent, topic, supersedes, span, bearing, breath and launch each refuse by name, and nothing lands", async () => {
    const r = await msgRig();
    for (const [key, value] of [["re", "x"], ["scent", "trail"], ["topic", "floor-work"], ["supersedes", "x"], ["span", "beat"], ["bearing", "a.b.c"], ["breath", "lar:///ha.ka.ba/memory/wake/0123456789abcdef"], ["launch", "x"]] as const) {
      await expect(r.msg({ stream: "skein", [key]: value, note: "a burned key" }), key).rejects.toMatchObject({ reason: "param-unknown" });
    }
    expect(await r.titles(`[prefix[${STREAM_STAGE}]]`)).toEqual([]);
  });

  test("RED: a stream reads its Spirit's pet by its grammar; a name holding `#` refuses stream-malformed with no stripped cure", async () => {
    const r = await msgRig();
    const first = await r.msg({ stream: "weave", note: "a beat by pet name" });
    expect(first).toMatchObject({ decision: "put", stream: "weave", prev: null, root: `${STREAM_STAGE}weave` });
    expect(r.fieldsOf(String(first["title"]))).toMatchObject({ stream: "weave", note: "a beat by pet name" });
    await expect(r.msg({ stream: "weave#1", note: "a beat by an instance" })).rejects.toMatchObject({ reason: "stream-malformed" });
    expect(await cureOf(r.msg({ stream: "weave#1", note: "x" }))).toBe("<<~ lares act=`msg` stream=`<pet>` note=`<words>`>>");
    const second = await r.msg({ stream: "weave", note: "a second beat" });
    expect(second).toMatchObject({ prev: first["title"] });
  });

  test("RED: a first msg founds its stream's root and lands one entry; a second names the first as prev", async () => {
    const r = await msgRig();
    const root = `${STREAM_STAGE}skein`;
    const first = await r.msg({ stream: "skein", note: "the first thought", seat: "claude-code", model: "opus" });
    expect(first).toMatchObject({ decision: "put", created: true, stream: "skein", prev: null, root, founded: true });
    expect(String(first["title"])).toMatch(new RegExp(`^${literally(root)}-[0-9a-f]{8}-the-first-thought$`));
    expect(r.fieldsOf(root)).toMatchObject({ stream: "skein", seat: "claude-code", model: "opus" });
    // THE SUMMONS KEYS LEFT MSG (msg-keeps-the-chiasmus): the entry carries its words and the stream alone.
    expect(r.fieldsOf(String(first["title"]))).toMatchObject({ stream: "skein", note: "the first thought" });
    expect(r.fieldsOf(String(first["title"]))?.["shrine"]).toBeUndefined();
    expect(r.fieldsOf(String(first["title"]))?.["prev"]).toBeUndefined();
    // The has line names the entry; the call stamps the carrier that shaped it.
    expect(String(first["has"])).toContain(`name=\`${first["title"]}\``);
    expect(String(first["has"])).toContain("carrier/lar:///engine.msg.lands");
    const second = await r.msg({ stream: "skein", note: "the second thought" });
    expect(second).toMatchObject({ decision: "put", prev: first["title"], founded: false });
    expect(r.fieldsOf(String(second["title"]))?.["prev"]).toBe(first["title"]);
    // CONTROL: the root never reads as an entry, so it heads nothing and no entry names it as prev.
    expect((await r.titles(`[prefix[${STREAM_STAGE}]has[note]]`)).sort()).toEqual([String(first["title"]), String(second["title"])].sort());
  });

  // One root: a stream's root and entries land under `lar:///ha.ka.ba/memory/`; a same-shaped record outside the root stays a
  // plain tiddler that no stream read treats as stage.
  test("RED: a new stream's root and entry land under memory/, and a same-named tiddler outside the root founds nothing and heads nothing", async () => {
    const r = await msgRig();
    r.engine.wiki.addTiddler({ title: "lar:///ha.ka.ba/lares/memory/stream/skein", stream: "skein", seat: "claude-code" });
    const first = await r.msg({ stream: "skein", note: "the first beat under the one root" });
    expect(String(first["title"])).toMatch(/^lar:\/\/\/ha\.ka\.ba\/memory\/stream\/skein-[0-9a-f]{8}-/);
    expect(first).toMatchObject({ root: "lar:///ha.ka.ba/memory/stream/skein", founded: true, prev: null });
    expect(r.fieldsOf("lar:///ha.ka.ba/memory/stream/skein")).toMatchObject({ stream: "skein" });
  });

  test("ONE ROAD: a msg to a pet lands its entry alone (to · from), naming where the wire pass delivers; the door writes nothing at the shrine", async () => {
    const r = await msgRig();
    const from = "lar://forge/ha.ka.ba/shrine/spirit/iris-sprite-awakens/ewer.pours.every-breath";
    const sent = await r.msg({ stream: "iris-sprite-awakens", from, to: "vulcan-sprite-awakens", about: "lar:///ha.ka.ba/lares/templates/waking-card", note: "the ewer pours sibling ahs, msgs and shrine moves" });
    expect(sent["delivers"]).toBe(shrineMsgTitle("vulcan-sprite-awakens", from, String(sent["title"])));
    expect(r.fieldsOf(String(sent["title"]))).toMatchObject({ stream: "iris-sprite-awakens", to: "vulcan-sprite-awakens", from });
    expect(await r.titles("[prefix[lar:///ha.ka.ba/shrine/spirit/]]")).toHaveLength(0);
    // No `from=`: the entry names none, and the wire reads the writer's shrine.
    const bare = await r.msg({ stream: "skein", to: "tern", note: "a word to tern" });
    expect(bare["delivers"]).toBe(shrineMsgTitle("tern", "lar:///ha.ka.ba/shrine/spirit/skein", String(bare["title"])));
    expect(r.fieldsOf(String(bare["title"]))?.["from"]).toBeUndefined();
    // A beat (no to) and a branch address name no delivery.
    expect((await r.msg({ stream: "skein", note: "a thought to self" }))["delivers"]).toBeUndefined();
    expect((await r.msg({ stream: "skein", to: "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop", note: "wave: x" }))["delivers"]).toBeUndefined();
    await expect(r.msg({ stream: "skein", from: "not an address", to: "tern", note: "x" })).rejects.toMatchObject({ reason: "from-malformed" });
  });

  test("ANOTHER ISLAND (msg.names.another-island): a msg whose to names a place by its lar: address lands its entry alone, naming where it lands and the island it crosses to", async () => {
    const r = await msgRig();
    // The island book this wiki's own label records hold: herm, and herm under the kahu realm.
    for (const [owner, slug] of [["worn", "herm"], ["kahu", "herm"]] as const) r.engine.wiki.addTiddler({ title: islandLabelTitle(owner, slug), owner, slug, petname: slug, space: slug });
    const from = "lar://forge/ha.ka.ba/shrine/spirit/iris-sprite-awakens/msg.names.another-island";
    const far = "lar://herm/ha.ka.ba/shrine/spirit/vulcan-sprite-awakens";
    const sent = await r.msg({ stream: "iris-sprite-awakens", from, to: far, note: "a word that crosses" });
    expect(sent["delivers"]).toBe(shrineMsgTitle(far, from, String(sent["title"])));
    expect(String(sent["delivers"]).startsWith("lar:///ha.ka.ba/shrine/spirit/vulcan-sprite-awakens/msg/hear/")).toBe(true);
    expect(sent["place"]).toBe("herm");
    expect(r.fieldsOf(String(sent["title"]))).toMatchObject({ to: far, from });
    expect(await r.titles("[prefix[lar:///ha.ka.ba/shrine/spirit/]]"), "the door writes nothing at the shrine").toHaveLength(0);
    const prefixed = await r.msg({ stream: "skein", to: `kahu:${far}`, note: "a realm-prefixed word" });
    expect(prefixed["place"]).toBe("kahu:herm");
    const here = await r.msg({ stream: "skein", to: "lar:///ha.ka.ba/shrine/spirit/tern", note: "a hostless word" });
    expect(here["delivers"]).toBe(shrineMsgTitle("tern", "lar:///ha.ka.ba/shrine/spirit/skein", String(here["title"])));
    expect(here["place"]).toBeUndefined();
    await expect(r.msg({ stream: "skein", to: "lar://mara:operator@crossroads/operator.weighs.deps", note: "x" })).rejects.toMatchObject({ reason: "to-malformed" });
    await expect(r.msg({ stream: "skein", to: "lar://herm/no-root", note: "x" })).rejects.toMatchObject({ reason: "to-malformed" });
    // THE VESSEL READS THE BOOK: an island its labels bind no space to refuses before any entry lands.
    const before = await r.titles(`[prefix[${STREAM_STAGE}]]`);
    await expect(r.msg({ stream: "skein", to: "lar://nowhere/ha.ka.ba/shrine/spirit/tern", note: "x" })).rejects.toMatchObject({ reason: "address-out-of-reach" });
    await expect(r.msg({ stream: "skein", to: `forge:${far}`, note: "x" })).rejects.toMatchObject({ reason: "address-out-of-reach" });
    expect(await r.titles(`[prefix[${STREAM_STAGE}]]`)).toEqual(before);
  });

  test("RED: a msg with to lands beside its cross-stream caused-by; the turn's chiasmus keys ride as fields, the carry as mu", async () => {
    const r = await msgRig();
    const mandate = await r.msg({ stream: "lares-alpha", note: "the batched head, 14 15 16a" });
    const back = await r.msg({
      stream: "skein", to: "lares-alpha", "caused-by": mandate["title"], about: "lar:///ha.ka.ba/memory/x@sha256-ab", note: "built; floor ticket inside",
      carry: "*!", mode: "draft", mood: "patient", stance: "philosopher satirist", aperture: "16/arc", "ooda-ha": "closed 1↺", "drift-ward": "the floor never ran it",
    });
    expect(back).toMatchObject({ decision: "put", stream: "skein", prev: null });
    expect(r.fieldsOf(String(back["title"]))).toMatchObject({
      stream: "skein", to: "lares-alpha", "caused-by": String(mandate["title"]), about: "lar:///ha.ka.ba/memory/x@sha256-ab", note: "built; floor ticket inside",
      mu: "*!", mode: "draft", mood: "patient", stance: "philosopher satirist", aperture: "16/arc", "ooda-ha": "closed 1↺", "drift-ward": "the floor never ran it",
    });
    // CONTROL: the reply lands on the writer's stream alone; the addressee's entry keeps its own.
    expect(r.fieldsOf(String(mandate["title"]))?.["stream"]).toBe("lares-alpha");
  });

  test("RED: THE ONE KEY (from, caused-by in canonical order, to, the whole words): a rerun meets its msg standing, new words land a new msg, a braid named in any order lands one", async () => {
    const r = await msgRig();
    const a = String((await r.msg({ stream: "lares-alpha", note: "ask a" }))["title"]);
    const b = String((await r.msg({ stream: "lares-alpha", note: "ask b" }))["title"]);
    const first = await r.msg({ stream: "skein", to: "lares-alpha", "caused-by": `${b} ${a}`, note: "answered both" });
    expect(r.fieldsOf(String(first["title"]))?.["caused-by"]).toBe([a, b].sort().join(" "));
    // A sprite's rerun, the causes named in the other order: the same key, the same msg standing.
    const rerun = await r.msg({ stream: "skein", to: "lares-alpha", "caused-by": `${a} ${b}`, note: "answered both" });
    expect(rerun["title"]).toBe(first["title"]);
    expect(rerun["decision"]).not.toBe("put");
    expect(rerun["delivers"]).toBeUndefined();
    // A mind's follow-up to the same causes, new words: a new msg, and a new delivery.
    const follow = await r.msg({ stream: "skein", to: "lares-alpha", "caused-by": `${a} ${b}`, note: "answered both, and one more thing" });
    expect(follow).toMatchObject({ decision: "put" });
    expect(follow["title"]).not.toBe(first["title"]);
    expect(follow["delivers"]).not.toBe(first["delivers"]);
    const key = birthHashOf({ from: "lar:///ha.ka.ba/shrine/spirit/skein", causedBy: [a, b], to: "lares-alpha", words: "answered both" });
    expect(String(first["title"])).toBe(`${STREAM_STAGE}skein-${key}-answered-both`);
  });

  test("RED: ONE RULE IN THE VESSEL: summoned=<raw LARES_SUMMONED word> fills the stream and from alone; a named value wins; a word naming no summons fills nothing", async () => {
    const r = await msgRig();
    const at = "lar://forge/ha.ka.ba/shrine/spirit/ferry/the-act";
    const own = await r.msg({ summoned: `ferry@${at}`, to: "kite", note: "built" });
    expect(own).toMatchObject({ decision: "put", stream: "ferry" });
    expect(own["heard"]).toBeUndefined();
    expect(r.fieldsOf(String(own["title"]))).toMatchObject({ stream: "ferry", from: at, to: "kite" });
    expect(r.fieldsOf(String(own["title"]))?.["writer"]).toBeUndefined();
    expect(own["delivers"]).toBe(shrineMsgTitle("kite", at, String(own["title"])));
    // NO CURSOR: no seat record lands for a msg.
    expect(r.fieldsOf("lar:///ha.ka.ba/memory/seat/ferry/ferry")).toBeUndefined();
    // A reply naming no `to` still carries the stream it leaves, so the shrine reads it as that stream's answer (shrine-hearing).
    const reply = await r.msg({ summoned: `ferry@${at}`, "caused-by": String(own["title"]), note: "answered" });
    expect(r.fieldsOf(String(reply["title"]))).toMatchObject({ stream: "ferry", from: at });
    // Another stream: no from.
    const other = await r.msg({ summoned: `ferry@${at}`, stream: "tern", to: "kite", note: "for tern" });
    expect(r.fieldsOf(String(other["title"]))).toMatchObject({ stream: "tern" });
    expect(r.fieldsOf(String(other["title"]))?.["from"]).toBeUndefined();
    // A named from wins.
    const named = await r.msg({ summoned: `ferry@${at}`, from: "lar:///elsewhere/a.b.c", note: "named" });
    expect(r.fieldsOf(String(named["title"]))).toMatchObject({ from: "lar:///elsewhere/a.b.c" });
    // A word that reads no summons (another pet's stream, a recipe, a wake record) fills nothing, and the door names the stream it needs.
    for (const bad of ["Ferry Weft", `ferry@lar://forge/ha.ka.ba/shrine/spirit/kite/the-act`, "ferry@lar:///ha.ka.ba/memory/wake/0123456789abcdef"]) {
      await expect(r.msg({ summoned: bad, note: "x" }), bad).rejects.toMatchObject({ reason: "stream-unnamed" });
    }
    // The bare pet alone fills the stream, with no from.
    const bare = await r.msg({ summoned: "ferry", note: "bare pet" });
    expect(r.fieldsOf(String(bare["title"]))).toMatchObject({ stream: "ferry" });
    expect(r.fieldsOf(String(bare["title"]))?.["from"]).toBeUndefined();
  });


  test("RED: an entry's title survives an edit of its note: the birth hash never recomputes, and the next msg still follows it", async () => {
    const r = await msgRig();
    const first = await r.msg({ stream: "skein", note: "a note to edit" });
    const title = String(first["title"]);
    const h8 = birthHashOf({ from: "lar:///ha.ka.ba/shrine/spirit/skein", causedBy: [], to: null, words: "a note to edit" });
    expect(title).toBe(`${STREAM_STAGE}skein-${h8}-a-note-to-edit`);
    expect(await makeTiddlerPutReactor(r.opts)({ ...A, title, fields: { note: "the note, edited" } }, ctx())).toMatchObject({ decision: "put" });
    await r.landed();
    expect(r.fieldsOf(title)?.["note"]).toBe("the note, edited");
    const next = await r.msg({ stream: "skein", note: "after the edit" });
    expect(next["prev"]).toBe(title);
  });

  test("A MSG CARRIES WHOLE WORDS: a msg lands its words multi-line and uncapped in the entry's text, its note the first line a log reads", async () => {
    const r = await msgRig();
    const whole = ["carry the ewer whole", "b".repeat(900), "c".repeat(900)].join("\n");
    const sent = await r.msg({ stream: "skein", to: "tern", note: whole });
    const title = String(sent["title"]);
    expect(r.fieldsOf(title)?.["text"]).toBe(whole);
    expect(r.fieldsOf(title)?.["note"]).toBe("carry the ewer whole …");
    expect(sent["delivers"]).toBe(shrineMsgTitle("tern", "lar:///ha.ka.ba/shrine/spirit/skein", title));
    // One long line past NOTE_MAX lands whole too; its note cuts to NOTE_MAX, never past it.
    const long = await r.msg({ stream: "skein", to: "tern", note: "d".repeat(2000) });
    expect(r.fieldsOf(String(long["title"]))?.["text"]).toBe("d".repeat(2000));
    expect([...String(r.fieldsOf(String(long["title"]))?.["note"])].length).toBeLessThanOrEqual(300);
    // Two msgs sharing a first line land as two entries: the whole words ride the birth hash.
    const twin = await r.msg({ stream: "skein", to: "tern", note: ["carry the ewer whole", "another body"].join("\n") });
    expect(twin["title"]).not.toBe(title);
    // A one-line msg keeps its note as it stood, and no text.
    const short = await r.msg({ stream: "skein", to: "tern", note: "one line" });
    expect(r.fieldsOf(String(short["title"]))?.["text"] ?? "").toBe("");
    // A msg with no to carries whole words too: the cap left every msg (msg-carries-whole-words).
    const self = await r.msg({ stream: "skein", note: whole });
    expect(r.fieldsOf(String(self["title"]))?.["text"]).toBe(whole);
  });

  test("RED: a msg naming no words refuses note-needed and nothing lands; a call naming no stream refuses stream-unnamed", async () => {
    const r = await msgRig();
    await expect(r.msg({ stream: "skein" })).rejects.toMatchObject({ reason: "note-needed" });
    await expect(r.msg({ note: "who writes this" })).rejects.toMatchObject({ reason: "stream-unnamed" });
    await expect(r.msg({ stream: "Skein 1", note: "a name with a space" })).rejects.toMatchObject({ reason: "stream-malformed" });
    await expect(r.msg({ stream: "skein", to: "Lares Alpha", note: "to nowhere" })).rejects.toMatchObject({ reason: "to-malformed" });
    await expect(r.msg({ stream: "skein", to: "lares-alpha#3", note: "to an instance" })).rejects.toMatchObject({ reason: "to-malformed" });
    await expect(r.msg({ stream: "skein", to: "github.com/o/r", note: "a repo with no branch" })).rejects.toThrow(/a Spirit by its pet .* a repository's branch/);
    expect(await r.titles(`[prefix[${STREAM_STAGE}]]`)).toEqual([]);
    // The door itself, reached with no carrier binding, names the stream it needs.
    await expect(makeMsgReactor(r.opts)({ ...A, note: "who writes this" }, ctx())).rejects.toMatchObject({ reason: "stream-unnamed" });
    // CONTROL: a note past 300 characters lands whole.
    expect(await r.msg({ stream: "skein", note: "a".repeat(301) })).toMatchObject({ decision: "put" });
    // A wave addresses the branch it lands on, industry-style.
    expect(await r.msg({ stream: "skein", to: "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop", note: "wave: spirit/x" })).toMatchObject({ decision: "put" });
  });

  test("RED: a stream showing two heads refuses stream-forked and names each head as a call; naming prev lands", async () => {
    const r = await msgRig();
    const a = String((await r.msg({ stream: "skein", note: "the fork point" }))["title"]);
    const b = String((await r.msg({ stream: "skein", note: "one branch" }))["title"]);
    const c = String((await r.msg({ stream: "skein", prev: a, note: "another branch" }))["title"]);
    expect(r.fieldsOf(c)?.["prev"]).toBe(a);
    await expect(r.msg({ stream: "skein", note: "which one" })).rejects.toMatchObject({ reason: "stream-forked" });
    const cure = await cureOf(r.msg({ stream: "skein", note: "which one" }));
    expect(cure).toContain(`prev=\`${b}\``);
    expect(cure).toContain(`prev=\`${c}\``);
    await expect(r.msg({ stream: "skein", prev: "lar:///nowhere", note: "a stranger" })).rejects.toMatchObject({ reason: "prev-unknown" });
    expect(await r.msg({ stream: "skein", prev: b, note: "the merge" })).toMatchObject({ decision: "put", prev: b });
  });

  test("a forked stream mends by one act that states the heads' order; an unstated order refuses naming the heads", async () => {
    const r = await msgRig();
    const a = String((await r.msg({ stream: "skein", note: "the fork point" }))["title"]);
    const b = String((await r.msg({ stream: "skein", note: "one branch" }))["title"]);
    const c = String((await r.msg({ stream: "skein", prev: a, note: "another branch" }))["title"]);
    const door = makeMsgReactor(r.opts);
    await expect(door({ ...A, stream: "skein", mend: true }, ctx())).rejects.toMatchObject({ reason: "mend-order-unproven" });
    await expect(door({ ...A, stream: "skein", mend: true, order: b }, ctx())).rejects.toMatchObject({ reason: "mend-order-unproven" });
    const receipt = await door({ ...A, stream: "skein", mend: true, order: [b, c] }, ctx());
    await r.landed();
    expect(receipt["decision"], JSON.stringify(receipt)).toBe("mended");
    expect(await r.titles("[lares.heads[skein]]")).toEqual([c]);
    expect(r.fieldsOf(b)?.["prev"]).toBe(a);
    expect(r.fieldsOf(c)?.["prev"]).toBe(b);
  });

  test.each(["middle", "head", "root"] as const)("RED (delete-native act 1): deleting a stream %s removes through the wiki's own deleteTiddler and moves no other entry", async (part) => {
    const r = await msgRig();
    const a = String((await r.msg({ stream: "skein", note: "first" }))["title"]);
    const b = String((await r.msg({ stream: "skein", note: "second" }))["title"]);
    const c = String((await r.msg({ stream: "skein", note: "third" }))["title"]);
    await r.hold(DAEMON, [a, b, c]);
    // A writable layer the wiki reads short stands above: the door reasons about no layer's flags, so it never refuses for it.
    const SIDE = "lar:///ha.ka.ba/bags/side";
    r.composite.addLayer({ bagId: SIDE, store: Object.assign(new MemoryTiddlerStore(SIDE), { unknown: () => true }), writable: true });
    const native: string[] = [];
    const wiki = r.engine.wiki as unknown as { deleteTiddler(title: string): void };
    const own = wiki.deleteTiddler.bind(wiki);
    wiki.deleteTiddler = (title) => { native.push(title); own(title); };
    const removed = part === "root" ? a : part === "middle" ? b : c;
    const receipt = await makeTiddlerDeleteReactor(r.opts)({ ...A, title: removed }, ctx());
    expect(receipt["decision"], JSON.stringify(receipt)).toBe("removed");
    expect(native).toEqual([removed]);
    expect(r.engine.wiki.tiddlerExists(removed)).toBe(false);
    // No splice: each surviving entry keeps the prev it was written with; the chain rule lives in o-takiage.
    expect(receipt["splices"]).toBeUndefined();
    if (part !== "middle") expect(r.fieldsOf(b)?.["prev"]).toBe(a);
    if (part !== "head") expect(r.fieldsOf(c)?.["prev"]).toBe(b);
  });

  test("RED (otakiage-lands act 3): a landed entry carries the writer's created and modified stamps (TW5 date), so a burn's day reads off the entry; the stamp joins no birth hash", async () => {
    const r = await msgRig();
    const first = await r.msg({ stream: "skein", note: "stamped" });
    const fields = r.fieldsOf(String(first["title"]))!;
    expect(fields["created"], JSON.stringify(fields)).toMatch(/^\d{17}$/);
    expect(fields["modified"]).toBe(fields["created"]);
    // The title rides the birth fields alone: the same note on a fresh stream lands under the same h8.
    const again = await (await msgRig()).msg({ stream: "skein", note: "stamped" });
    expect(again["title"]).toBe(first["title"]);
  });

  test("RED: a dry msg walks the entry's put to the last step and lands nothing, its root included", async () => {
    const r = await msgRig();
    const dry = await r.msg({ stream: "skein", note: "only a preview", mu: "_" });
    expect(dry).toMatchObject({ dry: "summary", decision: "put", stream: "skein", founds: true, founded: false });
    expect(await r.titles(`[prefix[${STREAM_STAGE}]]`)).toEqual([]);
    // A carry the door tables no cell for refuses, its cure the nearest cell.
    await expect(r.msg({ stream: "skein", note: "a sword", mu: "!" })).rejects.toMatchObject({ reason: "mu-cell-empty" });
  });
});

/**
 * THE TWO DOORS' PARITY (msg-papalohe-one-model, one rule in the vessel): the terminal (`lares msg`, the CLI's `callPlan`) and the
 * python seat (`act lar:///engine.msg.lands`, `lares_mcp.py`) each hand the raw summons word on, and the vessel fills the rest, so
 * one summoned msg sent through either door lands identical stored fields. The python seat runs in the house venv (`LARES_PYTHON`,
 * else `~/.venv/bin/python`, else `python3`); a runner whose python cannot import the seat skips by name.
 */
const SEAT_SCRIPTS = new URL("../../lararium-sensorium/scripts/", import.meta.url).pathname;
const seatPython = (): string => process.env["LARES_PYTHON"] ?? (existsSync(join(homedir(), ".venv/bin/python")) ? join(homedir(), ".venv/bin/python") : "python3");
const seatPlan = (summoned: string, args: Record<string, string>): { verb: string; params: Record<string, unknown>; surface: string } | null => {
  const script = [
    "import sys, json, os", `sys.path.insert(0, ${JSON.stringify(SEAT_SCRIPTS)})`, "import lares_mcp", "calls = []",
    "lares_mcp.uds.call = lambda verb, args, **kw: (calls.append(args), {'results': {'summary': {'ok': True, 'output': {}}}})[1]",
    "act = lares_mcp.build_mcp(lares_mcp.DaemonCoordinator(wing='w'))._tool_manager.get_tool('act').fn",
    `act(address='lar:///engine.msg.lands', args=json.loads(${JSON.stringify(JSON.stringify(args))}))`, "print(json.dumps(calls[-1]))",
  ].join("\n");
  const out = spawnSync(seatPython(), ["-c", script], { encoding: "utf8", timeout: 120_000, env: { ...process.env, LARES_SUMMONED: summoned } });
  return out.status === 0 ? JSON.parse(out.stdout.trim().split("\n").pop()!) : null;
};
describe.skipIf(wikiSkip)(`one summoned msg lands identical fields through the terminal and the python seat${skipNote}`, () => {
  test("RED: PARITY: the CLI plan and the seat's act each carry the raw word, and both land the same stored fields (a runner whose python cannot import the seat skips)", { timeout: 180_000 }, async (t) => {
    const { callPlan } = await import("../../lares-cli/src/commands/call.js");
    const word = "ferry@lar://forge/ha.ka.ba/shrine/spirit/ferry/the-act";
    const words = { to: "kite", note: "built\nthe floor ran it whole", "drift-ward": "the floor never ran it", "ooda-ha": "closed 1↺" };
    const cli = (await callPlan({ command: "msg", positional: Object.entries(words).map(([k, v]) => `${k}=${v}`), options: {}, flags: {} }, {
      read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => word,
    })).plan.args as { verb: string; params: Record<string, unknown>; surface: string };
    const seat = seatPlan(word, words);
    if (seat === null) return t.skip();
    // Each door hands the word whole and defaults no key itself.
    expect(cli.params).toEqual({ ...words, summoned: word });
    expect(seat.params).toEqual({ ...words, summoned: word });
    const landed = async (plan: { verb: string; params: Record<string, unknown> }): Promise<Record<string, string>> => {
      const r = await msgRig();
      const out = await r.call(plan.verb, plan.params);
      await r.landed();
      const { created: _c, modified: _m, ...fields } = r.fieldsOf(String(out["title"]))!;
      return fields;
    };
    const byCli = await landed(cli);
    expect(byCli).toMatchObject({ stream: "ferry", from: "lar://forge/ha.ka.ba/shrine/spirit/ferry/the-act", to: "kite", text: words.note, "drift-ward": words["drift-ward"], "ooda-ha": words["ooda-ha"] });
    expect(byCli["writer"]).toBeUndefined();
    expect(await landed(seat)).toEqual(byCli);
  });
});

describe.skipIf(wikiSkip)(`lares.heads[] and lares.inbox[]: the log graph's two reads${skipNote}`, () => {
  test("cross-pet messages reach only their recipient and braid without joining heads", async () => {
    const r = await msgRig();
    const sent = String((await r.msg({ stream: "alpha", to: "beta", note: "hello beta" }))["title"]);
    expect(r.fieldsOf(sent)).toMatchObject({ stream: "alpha", to: "beta" });
    expect(await r.inbox("beta")).toEqual([sent]);
    expect(await r.titles("[lares.inbox[beta]]")).toEqual([sent]);
    expect(await r.inbox("alpha")).toEqual([]);
    expect(await r.inbox("gamma")).toEqual([]);
    const reply = String((await r.msg({ stream: "beta", "caused-by": sent, note: "heard alpha" }))["title"]);
    expect(r.fieldsOf(reply)).toMatchObject({ stream: "beta", "caused-by": sent });
    expect(await r.inbox("beta")).toEqual([]);
    expect(await r.titles("[lares.inbox[beta]]")).toEqual([]);
    expect(await r.inbox("alpha")).toEqual([]);
    expect(await r.inbox("gamma")).toEqual([]);
    expect(await r.titles("[lares.heads[alpha]]")).toEqual([sent]);
    expect(await r.titles("[lares.heads[beta]]")).toEqual([reply]);
  });

  test("RED: a door-shaped house wiki answers lares.heads from the registered module; a wiki whose skin lacks it refuses by name", async () => {
    const r = await msgRig();
    const a = String((await r.msg({ stream: "skein", note: "the one head" }))["title"]);
    // The module itself answers: the house skin registers `lares.heads` in the wiki's operator registry.
    expect(Object.keys((r.engine.wiki as unknown as { getFilterOperators(): Record<string, unknown> }).getFilterOperators())).toContain("lares.heads");
    expect(await r.titles("[lares.heads[skein]]")).toEqual([a]);
    // A wiki that boots without the module (a house skin cut before filters/stream, the grammar alone here) holds the same
    // carrier and stage, yet refuses by name with the cure, rather than read `lares.heads` as a field and answer nothing.
    const bare = await rig({ skins: "grammar" });
    bare.engine.wiki.addTiddler({ title: a, stream: "skein", note: "the one head", "$origin-bag": DAEMON });
    const refused = await makeWikiFilterReactor(bare.opts)({ ...A, filter: "[lares.heads[skein]]" }, ctx()).then(() => null, (e: unknown) => e);
    expect(refused).toBeInstanceOf(Error);
    expect(String((refused as Error).message)).toMatch(/house-filter-unknown: "lares\.heads" names a house operator module \(lar:\/\/\/ha\.ka\.ba\/lararium\/tw5\/filters\/stream\) this wiki never registered/);
    expect(String((refused as Error).message)).toContain("cure: lares vessel floor status grain=seed");
    // An unregistered lares. operator refuses by name in the house wiki too.
    await expect(r.titles("[lares.nope[]]")).rejects.toThrow(/house-filter-unknown: "lares\.nope" names no house function or registered operator/);
  });

  test("RED: the inbox reads entries addressed to the Spirit; a reply naming one in caused-by clears it", async () => {
    const r = await msgRig();
    const x = String((await r.msg({ stream: "skein", to: "lares-alpha", note: "the first ask" }))["title"]);
    const y = String((await r.msg({ stream: "skein", to: "lares-alpha", note: "the second ask" }))["title"]);
    await r.msg({ stream: "skein", to: "tern", note: "to another" });
    await r.msg({ stream: "lares-alpha", note: "a thought on its own stream" });
    expect(await r.inbox("lares-alpha")).toEqual([x, y].sort());
    const asked = await r.msg({ stream: "lares-alpha", mu: "?0" });
    expect(asked).toMatchObject({ stream: "lares-alpha", total: 2 });
    expect((asked["inbox"] as Array<{ has: string }>).map((entry) => entry.has).join("\n")).toContain("from/skein");
    await r.msg({ stream: "lares-alpha", "caused-by": x, note: "read; landing next" });
    expect(await r.inbox("lares-alpha")).toEqual([y]);
    // The operator reads the same graph the door reads.
    expect(await r.titles("[lares.inbox[lares-alpha]]")).toEqual([y]);
    // CONTROL: no instance reads an inbox; a `#` names no stream and the operator answers nothing for it.
    await expect(r.inbox("lares-alpha#4")).rejects.toMatchObject({ reason: "stream-malformed" });
    expect(await r.titles("[lares.inbox[lares-alpha#4]]")).toEqual([]);
  });

  test("RED: two writers fork a stream and heads shows two; no clock moves a head, and !heads answers the rest", async () => {
    const r = await msgRig();
    const a = String((await r.msg({ stream: "skein", note: "the fork point" }))["title"]);
    const b = String((await r.msg({ stream: "skein", note: "one branch" }))["title"]);
    const c = String((await r.msg({ stream: "skein", prev: a, note: "another branch" }))["title"]);
    const t = String((await r.msg({ stream: "tern", note: "a second stream" }))["title"]);
    expect(await r.titles("[lares.heads[skein]]")).toEqual([b, c].sort());
    expect(await r.titles("[lares.heads[]]")).toEqual([...[b, c].sort(), t]);
    expect(await r.titles(`[prefix[${STREAM_STAGE}skein-]!lares.heads[]]`)).toEqual([a]);
    // A newer modified stamp on the fork point moves no head: the graph alone decides.
    await makeTiddlerPutReactor(r.opts)({ ...A, title: a, fields: { mood: "touched" } }, ctx());
    await r.landed();
    expect(await r.titles("[lares.heads[skein]]")).toEqual([b, c].sort());
  });

  test("RED: an entry in a withheld layer never counts as seen", async () => {
    const r = await msgRig();
    const x = String((await r.msg({ stream: "skein", to: "lares-alpha", note: "to the instance" }))["title"]);
    // A reply another face holds: stamped with a bag the reader cannot read.
    r.engine.wiki.addTiddler({ title: `${STREAM_STAGE}lares-alpha-00000000-sealed`, stream: "lares-alpha", "caused-by": x, note: "behind the wall", "$origin-bag": SEALED });
    expect(await r.inbox("lares-alpha", ctx(sealedReader))).toEqual([x]);
    expect(await r.titles("[lares.inbox[lares-alpha]]", ctx(sealedReader))).toEqual([x]);
    // CONTROL: a reader of that bag reads the reply, and the entry reads seen.
    expect(await r.inbox("lares-alpha")).toEqual([]);
  });

  test("RED: an answered msg refuses retraction with a cure; an unanswered head withdraws, counting what the view withholds", async () => {
    const r = await msgRig();
    const m1 = String((await r.msg({ stream: "skein", to: "lares-alpha", note: "answer me" }))["title"]);
    await r.msg({ stream: "lares-alpha", "caused-by": m1, note: "answered" });
    await expect(r.msg({ stream: "skein", mu: "00", title: m1 })).rejects.toMatchObject({ reason: "msg-answered" });
    expect(await cureOf(r.msg({ stream: "skein", mu: "00", title: m1 }))).toBe(`<<~ lares act=\`msg\` stream=\`skein\` caused-by=\`${m1}\` note=\`<the correction>\`>>`);
    const m2 = String((await r.msg({ stream: "skein", to: "lares-alpha", note: "never mind" }))["title"]);
    // Another's entry never leaves by this door.
    await expect(r.msg({ stream: "lares-alpha", mu: "00", title: m2 })).rejects.toMatchObject({ reason: "msg-not-yours" });
    r.engine.wiki.addTiddler({ title: `${STREAM_STAGE}tern-00000000-sealed`, stream: "tern", "caused-by": m2, note: "behind the wall", "$origin-bag": SEALED });
    const gone = await r.msg({ stream: "skein", mu: "00" }, ctx(sealedReader));
    expect(gone).toMatchObject({ decision: "retracted", stream: "skein", title: m2, withheld: 1 });
    expect(r.engine.wiki.tiddlerExists(m2)).toBe(false);
    // CONTROL: m1, answered, still stands.
    expect(r.engine.wiki.tiddlerExists(m1)).toBe(true);
  });
});

describe.skipIf(wikiSkip)(`lares.clues[]: the clue view over drift-ward entries${skipNote}`, () => {
  /** A draft put through the record door; the receipt's hash pins it, as a spirit's `about` names it. */
  const pinned = async (r: Awaited<ReturnType<typeof msgRig>>, title: string, text: string, create: boolean): Promise<string> => {
    const receipt = await makeTiddlerPutReactor(r.opts)({ ...A, title, text, ...(create ? { create: true } : {}) }, ctx());
    await r.landed();
    return `${title}@${String(receipt["hash"])}`;
  };

  test("RED: a clue reads open while unnamed and its about stands at the put's hash; a reply contacts it; a moved about moots it", async () => {
    const r = await msgRig();
    const target = "lar:///ha.ka.ba/memory/draft/clue-target";
    const other = "lar:///ha.ka.ba/memory/draft/clue-other";
    const pinT = await pinned(r, target, "the first draft", true);
    const pinO = await pinned(r, other, "another draft", true);
    const c1 = String((await r.msg({ stream: "skein", about: pinT, "drift-ward": "the floor never ran it", note: "built" }))["title"]);
    const c2 = String((await r.msg({ stream: "skein", about: pinO, "drift-ward": "no caller reads this", note: "drafted" }))["title"]);
    const c3 = String((await r.msg({ stream: "tern", about: pinT, "drift-ward": "the hash law may part", note: "read it" }))["title"]);
    // CONTROL: an entry with an about and no ward reads as no clue.
    await r.msg({ stream: "tern", about: pinT, note: "a pointer, no ward" });
    expect(await r.titles("[lares.clues[open]]")).toEqual([c1, c2, c3].sort());
    expect(await r.titles("[lares.clues[open],[skein]]")).toEqual([c1, c2].sort());
    expect(await r.titles(`[lares.clues[open],[],[${target}]]`)).toEqual([c1, c3].sort());
    // A reply naming c1 in caused-by contacts it; its note carries the result.
    const reply = String((await r.msg({ stream: "lares-alpha", "caused-by": c1, note: "ran it: green" }))["title"]);
    expect(await r.titles("[lares.clues[contacted]]")).toEqual([c1]);
    expect(r.fieldsOf(reply)?.["note"]).toBe("ran it: green");
    // The other draft moves: c2's pin no longer matches, so it reads moot; no clock decided it.
    await pinned(r, other, "another draft, rewritten", false);
    expect(await r.titles("[lares.clues[moot]]")).toEqual([c2]);
    expect(await r.titles("[lares.clues[open]]")).toEqual([c3]);
    expect(await r.titles(`[prefix[${STREAM_STAGE}]has[drift-ward]!lares.clues[open]]`)).toEqual([c1, c2].sort());
    // A state outside the three refuses rather than answering empty.
    await expect(r.titles("[lares.clues[shut]]")).rejects.toThrow();
  });

  test("RED: the inbox read answers the open clues beside the unseen entries: the stream's own, or every stream's on a named about", async () => {
    const r = await msgRig();
    const target = "lar:///ha.ka.ba/memory/draft/clue-target";
    const pin = await pinned(r, target, "the draft", true);
    const mine = String((await r.msg({ stream: "lares-alpha", about: pin, "drift-ward": "the wake never read it", note: "wired" }))["title"]);
    const theirs = String((await r.msg({ stream: "skein", about: pin, "drift-ward": "a sibling reads it otherwise", note: "built" }))["title"]);
    const own = await r.msg({ stream: "lares-alpha", mu: "?0" });
    expect((own["clues"] as Array<{ title: string }>).map((c) => c.title)).toEqual([mine]);
    expect((own["clues"] as Array<{ ward: string }>)[0]!.ward).toBe("the wake never read it");
    expect(String(own["has"])).toContain("1 open clue");
    const onTarget = await r.msg({ stream: "lares-alpha", mu: "?0", about: target });
    expect((onTarget["clues"] as Array<{ title: string }>).map((c) => c.title)).toEqual([mine, theirs].sort());
    // CONTROL: once contacted, the clue leaves the open read.
    await r.msg({ stream: "lares-alpha", "caused-by": mine, note: "read it: holds" });
    expect((await r.msg({ stream: "lares-alpha", mu: "?0" }))["clues"]).toEqual([]);
  });
});

describe.skipIf(wikiSkip)("a write lands its own record and nothing beside it", () => {
  const LEDGER = "lar:///ha.ka.ba/memory/touch/";
  const ledgers = (r: { engine: { wiki: { filterTiddlers(f: string): string[] } } }): string[] => r.engine.wiki.filterTiddlers(`[all[tiddlers]prefix[${LEDGER}]]`);
  test("put lands the titles it names, and no per-write ledger stands after", async () => {
    const r = await rig();
    const put = makeTiddlerPutReactor(r.opts);
    await put({ ...A, title: "Shared note", text: "one" }, ctx());
    await put({ ...A, title: "Shared note", text: "two" }, ctx());
    await r.landed();
    expect(r.engine.wiki.getTiddlerText("Shared note")).toBe("two");
    expect(ledgers(r)).toEqual([]);
    expect(r.engine.wiki.getTiddler("Shared note")?.fields["work"]).toBeUndefined();
  });
  test("msg lands its entry, and no per-write ledger stands after", async () => {
    const r = await msgRig();
    const entry = await r.msg({ stream: "skein", note: "one", about: "spirit/bridge@abc123" });
    const title = String(entry["title"]);
    expect(r.fieldsOf(title)?.["note"]).toBe("one");
    expect(ledgers(r)).toEqual([]);
    expect(r.fieldsOf(title)?.["work"]).toBeUndefined();
  });
});

describe.skipIf(wikiSkip)(`a msg names no writer and moves no cursor (shrine-hearing)${skipNote}`, () => {
  test("RED: writer= and heard= name no param the door takes and refuse by name; a msg lands no writer field and no seat record", async () => {
    const r = await msgRig();
    await expect(r.msg({ stream: "skein", writer: "skein:reader", note: "x" })).rejects.toMatchObject({ reason: "param-unknown" });
    await expect(r.msg({ stream: "skein", heard: "skein", note: "x" })).rejects.toMatchObject({ reason: "param-unknown" });
    const first = String((await r.msg({ stream: "skein", note: "finding: a partner's word" }))["title"]);
    const beat = await r.msg({ stream: "skein", note: "a beat after it" });
    expect(beat["heard"]).toBeUndefined();
    const fields = r.fieldsOf(String(beat["title"]))!;
    expect(fields).toMatchObject({ prev: first });
    expect(fields["writer"]).toBeUndefined();
    expect(r.fieldsOf("lar:///ha.ka.ba/memory/seat/skein/skein")).toBeUndefined();
  });

});
