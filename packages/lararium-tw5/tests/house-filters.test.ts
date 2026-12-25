/**
 * house-filters — the house's named filters: every reader runs the canon carrier's text, a layer above re-seats a function, and
 * nothing else moves one. The floor copy answers name by name where no carrier stands.
 *
 * Meme: lar:///ha.ka.ba/lares/api/filters
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { carrierFiles } from "../src/carrier-files.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiFilterReactor, makeWikiRenderReactor, makeTiddlerGetReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { HOUSE_FILTERS_TITLE, HOUSE_FILTERS_FLOOR, HOUSE_FUNCTION_NAMES, functionPragmasOf, houseBlocksOf, houseNamesOf, refuseUnknownHouseOperators, registeredHouseOperatorsOf } from "../src/house-filters.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const WORKING = "lar:///ha.ka.ba/wikis/daemon/working";
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
/** Two stage tiddlers a filter reads back: the function every test here asks for. */
const SEAM = ["lar:///ha.ka.ba/memory/seam/one", "lar:///ha.ka.ba/memory/seam/two"];
const ASK = "[lares.stage[seam]]";
const PLANTED = "lar:///planted/everything";
const OVERRIDE = `\\function lares.stage(name)\n[[${PLANTED}]]\n\\end\n`;

type Cap = VerbContext["cap"];
const writer: Cap = async (access, bag) => (bag === DAEMON || access === "read" ? { ok: true } : { ok: false, reason: "no-grant" });
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: writer });

/** Load a declared canon carrier for execution in the test wiki. */
const canonCarrier = (suffix: string): string => {
  const repo = new URL("../../..", import.meta.url).pathname;
  const listed = carrierFiles(repo).find((f) => f.endsWith(suffix));
  if (!listed) throw new Error(`no carrier ends ${suffix}`);
  return readFileSync(listed.startsWith("/") ? listed : `${repo}${listed}`, "utf8");
};
const CARRIER_TEXT = canonCarrier("api/filters.mem");

async function rig(carrier: boolean | string = true) {
  const engine = await bootTestWiki({ tiddlers: [{ title: WORKING_POINTER, text: DAEMON }] });
  const composite = new CompositeStore();
  const floor = new MemoryTiddlerStore(FLOOR_BAG);
  if (carrier) await floor.put({ tiddler: { title: HOUSE_FILTERS_TITLE, text: typeof carrier === "string" ? carrier : CARRIER_TEXT, type: "text/vnd.tiddlywiki" } }, { kind: "boot" } as never);
  composite.addLayer({ bagId: FLOOR_BAG, store: floor, writable: false });
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  const render = async (text: string): Promise<string> => String((await makeWikiRenderReactor(opts)({ recipe: "default", text }, ctx()))["text"]).trim();
  const filter = async (f: string): Promise<string[]> => (await makeWikiFilterReactor(opts)({ recipe: "default", filter: f }, ctx()))["titles"] as string[];
  /** A record a face writes: it lands in the working layer, its stamp naming that layer. */
  const write = (title: string, fields: Record<string, string> = {}): void => { engine.wiki.addTiddler({ title, text: "", ...fields, "$origin-bag": WORKING }); };
  return { engine, opts, floor, filter, render, write };
}

/** A rig that holds the two seam tiddlers. */
async function seam(carrier: boolean | string = true) {
  const r = await rig(carrier);
  for (const title of SEAM) r.write(title);
  return r;
}

describe("the house's function text, with no wiki booted", () => {
  test("the floor stands welded to the canon carrier byte for byte, every house name", () => {
    const carrier = houseBlocksOf(CARRIER_TEXT);
    const floor = houseBlocksOf(HOUSE_FILTERS_FLOOR);
    for (const name of HOUSE_FUNCTION_NAMES) {
      expect(carrier.has(name), `${name} parses from the carrier`).toBe(true);
      expect(floor.get(name)).toBe(carrier.get(name));
    }
    expect(functionPragmasOf(CARRIER_TEXT)).toBe(functionPragmasOf(HOUSE_FILTERS_FLOOR));
  });

  test("three spellings parse (multi-line, one-line, sigil), CRLF reads as LF, and a dropped name reads from the floor", () => {
    const canonical = "\\function lares.course(standing)\n[tag[x]]\n\\end";
    const forms = [canonical, "\\function lares.course(standing) [tag[x]]", "<<~ function name=`lares.course(standing)`>>[tag[x]]<<~/function>>", "\\function lares.course(standing)\r\n[tag[x]]\r\n\\end\r\n"];
    for (const form of forms) expect(houseBlocksOf(form).get("lares.course")).toBe(canonical);
    const pragmas = functionPragmasOf(forms[1]!);
    expect(pragmas).toContain(houseBlocksOf(HOUSE_FILTERS_FLOOR).get("lares.stage")!);
    expect(pragmas).toContain(canonical);
  });

  test("a lares. operator outside the house set refuses by name; a house name and a title naming lares. pass", () => {
    expect(() => refuseUnknownHouseOperators("[lares.nope[]]")).toThrow(/house-filter-unknown/);
    expect(() => refuseUnknownHouseOperators("[tag[a]] +[lares.stagex[]]")).toThrow(/house-filter-unknown/);
    for (const ok of ["[lares.course[open]]", "[lares.stage[state]!regexp[#]]", "[[lar:///ha.ka.ba/lares.x]]", "[prefix[lar:///ha.ka.ba/lares/api]]"]) expect(() => refuseUnknownHouseOperators(ok)).not.toThrow();
  });

  test("an operator module counts only where the wiki registers it, never by a declared name; its refusal names the cure", () => {
    expect(() => refuseUnknownHouseOperators("[lares.heads[]]")).toThrow(/names a house operator module .* this wiki never registered.*cure: lares vessel floor status grain=seed/);
    const wiki = { getFilterOperators: () => ({ "lares.heads": () => [], "lares.inbox": () => [], tag: () => [], "lares.odd": "not a function" }) };
    expect(registeredHouseOperatorsOf(wiki)).toEqual(["lares.heads", "lares.inbox"]);
    expect(registeredHouseOperatorsOf({})).toEqual([]);
    const known = houseNamesOf(CARRIER_TEXT, registeredHouseOperatorsOf(wiki));
    for (const ok of ["[lares.heads[]]", "[lares.inbox[skein]]"]) expect(() => refuseUnknownHouseOperators(ok, known)).not.toThrow();
    expect(houseNamesOf(CARRIER_TEXT)).not.toContain("lares.heads");
  });
});

describe.skipIf(wikiSkip)(`the house's functions resolve through the stack${skipNote}`, () => {
  test("RED: a working-layer carrier at the filters title re-seats lares.stage (mutability at the root); the names it leaves out read from the floor", async () => {
    const r = await seam();
    const before = await r.filter(ASK);
    expect(before).toEqual(SEAM);
    r.write(HOUSE_FILTERS_TITLE, { text: OVERRIDE });
    expect(await r.filter(ASK)).toEqual([PLANTED]);
    // lares.course, left out, reads from the floor.
    expect(await r.filter("[lares.course[open]]")).toEqual([]);
  });

  test("RED: a carrier seated above adds a lares. function beside the house set, and a filter reaches it by name", async () => {
    const r = await seam();
    await expect(r.filter("[lares.mine[]]")).rejects.toThrow(/house-filter-unknown/);
    r.write(HOUSE_FILTERS_TITLE, { text: `${CARRIER_TEXT}\n\\function lares.mine()\n[[lar:///a/mine]]\n\\end\n` });
    expect(await r.filter("[lares.mine[]]")).toEqual(["lar:///a/mine"]);
    // CONTROL: the house set still reads as the canon carrier wrote it.
    expect(await r.filter(ASK)).toEqual(SEAM);
  });

  test("a $:/tags/Global tiddler at another title defines no house function: the house reads the carrier's title alone", async () => {
    const r = await seam();
    const before = await r.filter(ASK);
    r.write("lar:///ha.ka.ba/wikis/daemon/working/mine", { text: OVERRIDE, tags: "$:/tags/Global", type: "text/vnd.tiddlywiki" });
    r.write("$:/config/lares/mine", { text: OVERRIDE, tags: "$:/tags/Global", type: "text/vnd.tiddlywiki" });
    expect(await r.filter(ASK)).toEqual(before);
    expect(await r.filter("[lares.stage[seam]match[lar:///planted/everything]]")).toEqual([]);
  });

  test("a carrier in a layer the reader may not read seats nothing for that reader", async () => {
    const r = await seam();
    const before = await r.filter(ASK);
    const sealed = bagUri("sealed");
    r.engine.wiki.addTiddler({ title: HOUSE_FILTERS_TITLE, text: OVERRIDE, "$origin-bag": sealed });
    const only: Cap = async (access, bag) => access === "read" && bag !== sealed ? { ok: true } : { ok: false, reason: "no-grant" };
    const filter = makeWikiFilterReactor(r.opts);
    expect((await filter({ recipe: "default", filter: ASK }, { ...ctx(), cap: only }))["titles"]).toEqual(before);
    // CONTROL: a reader of that layer reads the carrier it seats.
    expect(await r.filter(ASK)).toEqual([PLANTED]);
  });

  test("RED: a render of a span holds the house's functions from the carrier too: a $:/tags/Global redefinition at another title never shadows one", async () => {
    const r = await seam();
    const canon = await r.render("{{{ [lares.stage[seam]count[]] }}}");
    expect(canon).toBe(String(SEAM.length));
    r.write("lar:///ha.ka.ba/wikis/daemon/working/mine", { text: OVERRIDE, tags: "$:/tags/Global", type: "text/vnd.tiddlywiki" });
    expect(await r.render("{{{ [lares.stage[seam]count[]] }}}")).toBe(canon);
    expect(await r.render("{{{ [lares.stage[seam]match[lar:///planted/everything]] }}}")).toBe("");
  });

  test("a vessel whose stack holds no carrier answers from the floor, and a $:/tags/Global definition at another title still changes nothing", async () => {
    const r = await seam(false);
    const answer = SEAM;
    expect(await r.filter(ASK)).toEqual(answer);
    r.write("lar:///ha.ka.ba/wikis/daemon/working/mine", { text: OVERRIDE, tags: "$:/tags/Global", type: "text/vnd.tiddlywiki" });
    expect(await r.filter(ASK)).toEqual(answer);
    expect(await r.render("{{{ [lares.stage[seam]count[]] }}}")).toBe(String(answer.length));
  });

  // ONE BOOT PER VARIANT. These once ran in one test body, seven wiki boots in series under vitest's per-test timer, and the sum
  // crossed it once under a whole-suite load (5167ms). Each variant now stands as its own test over its own one boot, so no
  // timer reads a sum of boots; the carrier rides the floor store, so the wiki's whole count reads the same in each.
  test.each([
    ["drops lares.stage", () => CARRIER_TEXT.replace(/\\function lares\.stage\(name\)[\s\S]*?\\end/, "")],
    ["renames lares.stage", () => CARRIER_TEXT.replace("\\function lares.stage(name)", "\\function lares.stages(name)")],
    ["spells lares.stage on one line", () => CARRIER_TEXT.replace(/\\function lares\.stage\(name\)\n(.*)\n\\end/, "\\function lares.stage(name) $1")],
    ["spells lares.stage as a sigil", () => CARRIER_TEXT.replace(/\\function lares\.stage\(name\)\n(.*)\n\\end/, "<<~ function name=`lares.stage(name)`>>$1<<~/function>>")],
    ["rides CRLF", () => CARRIER_TEXT.replace(/\n/g, "\r\n")],
    ["holds garbage", () => "garbage"],
  ])("H1: a carrier that stands but %s reads each house name from the floor, never the field fallback", async (_, variant) => {
    const answer = SEAM;
    const r = await seam(variant());
    const all = r.engine.wiki.filterTiddlers("[all[tiddlers]]").length;
    expect(await r.filter(ASK)).toEqual(answer);
    expect((await r.filter(ASK)).length).toBeLessThan(all);
    expect(await r.filter("[lares.stage[state]!regexp[#]]")).toEqual(await r.filter("[prefix[lar:///ha.ka.ba/memory/state/]!regexp[#]]"));
  });

  test("H1b: a lares. operator the house leaves unresolved refuses by name and never answers the store", async () => {
    const r = await seam();
    await expect(r.filter("[lares.nope[]]")).rejects.toThrow(/house-filter-unknown/);
  });

  test("M2: a filter reached by indirection runs under the house widget too", async () => {
    const r = await seam();
    r.engine.wiki.addTiddler({ title: "$:/x", text: ASK, "$origin-bag": WORKING });
    expect(await r.filter("[subfilter{$:/x}]")).toEqual(SEAM);
  });

  test("L1: the wiki's own record serves whatever layer stamps it, a canon layer's or a working layer's, over the store's canon copy", async () => {
    const variant = "\\function lares.course(standing)\n[[lar:///seam/course]]\n\\end\n";
    const canonStamped = await seam(false);
    canonStamped.engine.wiki.addTiddler({ title: HOUSE_FILTERS_TITLE, text: variant, "$origin-bag": FLOOR_BAG });
    expect(await canonStamped.filter("[lares.course[open]]")).toEqual(["lar:///seam/course"]);
    const working = await seam(false);
    working.engine.wiki.addTiddler({ title: HOUSE_FILTERS_TITLE, text: variant, "$origin-bag": WORKING });
    expect(await working.filter("[lares.course[open]]")).toEqual(["lar:///seam/course"]);
    // The cascade's top answers over a canon copy the store still holds beneath it.
    const above = await seam();
    above.engine.wiki.addTiddler({ title: HOUSE_FILTERS_TITLE, text: variant, "$origin-bag": WORKING });
    expect(await above.filter("[lares.course[open]]")).toEqual(["lar:///seam/course"]);
  });

  test("M1: a stamped-canon global carrying the Global tag and a raw span define cannot move a render of a title or the filter", async () => {
    const r = await seam();
    r.write("lar:///ha.ka.ba/wikis/daemon/working/forged", { text: OVERRIDE, tags: "$:/tags/Global", type: "text/vnd.tiddlywiki" });
    r.engine.wiki.addTiddler({ title: "lar:///ha.ka.ba/wikis/daemon/working/page", text: "{{{ [lares.stage[seam]count[]] }}}", type: "text/vnd.tiddlywiki", "$origin-bag": WORKING });
    const n = String(SEAM.length);
    const rendered = String((await makeWikiRenderReactor(r.opts)({ recipe: "default", title: "lar:///ha.ka.ba/wikis/daemon/working/page" }, ctx()))["text"]);
    expect(rendered).toContain(n);
  });

  test("course standings derive from proof and other stage citations; waves list their tag", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/";
    const open = `${base}course/open.one.waits`;
    const closed = `${base}course/closed.one.waits`;
    const ready = `${base}course/ready.one.waits`;
    const wave = `${base}wave/first`;
    r.write(open, { tags: "stage/course", proof: "  " });
    r.write(closed, { tags: "stage/course", proof: "git:abc" });
    r.write(ready, { tags: "stage/course", proof: "git:def", text: ready });
    r.write(`${base}state/reader`, { tags: "stage/state", text: `A bare cite ${closed}` });
    r.write(wave, { tags: "stage/wave", list: `${open} ${closed} ${ready}` });
    expect(await r.filter("[lares.course[open]]")).toEqual([open]);
    expect(await r.filter("[lares.course[closed]]")).toEqual([closed, ready].sort());
    expect(await r.filter("[lares.course[ash-ready]]")).toEqual([ready]);
    expect(await r.filter("[lares.course[unknown]]")).toEqual([]);
    expect(await r.filter("[lares.waves[]]")).toEqual([wave]);
  });

  test("road remains readable during migration", async () => {
    const r = await rig();
    r.write("road-open", { tags: "stage/road road/state/open" });
    r.write("road-set-down", { tags: "stage/road road/state/set-down" });
    expect(await r.filter("[lares.road[open]]")).toEqual(["road-open"]);
    expect(await r.filter("[lares.road[set-down]]")).toEqual(["road-set-down"]);
  });

  test("only whole, case-sensitive citations from other stage records block ash", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/";
    const item = (name: string) => `${base}course/${name}.one.waits`;
    for (const name of ["linked", "self", "external", "slot", "prefix", "case"]) r.write(item(name), { tags: "stage/course", proof: "git:abc" });
    r.write(`${base}state/linker`, { text: `[[${item("linked")}]]` });
    r.write(item("self"), { tags: "stage/course", proof: "git:abc", text: `[[${item("self")}]]` });
    r.write("outside", { text: `[[${item("external")}]] ${item("external")}` });
    r.write(`${item("slot")}#/entry`, { tags: "stage/course", proof: "git:abc", text: `[[${item("slot")}]] ${item("slot")}` });
    r.write(`${base}state/prefix`, { text: `${item("prefix")}-two` });
    r.write(`${base}state/case`, { text: item("case").toUpperCase() });
    expect(await r.filter("[lares.course[ash-ready]]")).toEqual(["self", "external", "slot", "prefix", "case"].map(item).sort());
    expect(await r.filter("[lares.course[closed]]")).not.toContain(`${item("slot")}#/entry`);
  });

  test("a burned title's mentions answer every page that names it whole, linked or plain, its own slots aside", async () => {
    const r = await rig();
    const burned = "lar:///ha.ka.ba/kina/a-page-burns";
    r.write("linked", { text: `[[${burned}]]` });
    r.write("lar:///ha.ka.ba/memory/state/plain", { text: `see ${burned}, gone now` });
    r.write("slotted", { text: `${burned}#/entry` });
    r.write("longer", { text: `${burned}-again` });
    r.write(`${burned}#/entry`, { text: burned });
    expect((await r.filter(`[lares.mentions[${burned}]sort[title]]`))).toEqual(["lar:///ha.ka.ba/memory/state/plain", "linked", "slotted"]);
    expect(await r.filter("[lares.mentions[lar:///ha.ka.ba/kina/nobody-names-this]count[]]")).toEqual(["0"]);
  });

  test("a sentence-ending period cites a course item without matching a longer dotted title", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/";
    const cited = `${base}course/period.one.lands`;
    const longer = `${base}course/dotted.one.lands`;
    for (const title of [cited, longer]) r.write(title, { tags: "stage/course", proof: "git:abc" });
    r.write(`${base}state/period-reader`, { text: `Proof lands at ${cited}.` });
    r.write(`${base}state/dotted-reader`, { text: `Proof lands at ${longer}.more` });
    expect(await r.filter("[lares.course[ash-ready]]")).toEqual([longer]);
  });

  test("another stage record citing a slot holds its carrier", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/";
    const direct = `${base}course/slot.one.lands`;
    const loulou = `${base}course/loulou.one.lands`;
    for (const title of [direct, loulou]) r.write(title, { tags: "stage/course", proof: "git:abc" });
    r.write(`${base}state/slot-reader`, { text: `Read ${direct}#/entry` });
    r.write(`${base}state/loulou-reader`, { text: `<<~ loulou uri=\`${loulou}#/entry\`>>` });
    expect(await r.filter("[lares.course[ash-ready]]")).toEqual([]);
  });

  test("the course board renders the chosen wave and each standing", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/";
    const wave = `${base}wave/first`;
    const item = `${base}course/open.one.waits`;
    const ready = `${base}course/ready.one.waits`;
    const other = `${base}course/other.one.waits`;
    const cited = `${base}course/cited.one.waits`;
    const template = "lar:///ha.ka.ba/lares/api/course-board";
    const source = canonCarrier("api/course-board.mem");
    await r.floor.put({ tiddler: { title: template, text: source, type: "text/memetic-wikitext+tiddlywiki" } }, { kind: "boot" } as never);
    r.engine.wiki.addTiddler({ title: template, text: source, type: "text/memetic-wikitext+tiddlywiki", "$origin-bag": FLOOR_BAG });
    r.write(item, { tags: "stage/course", question: "What comes next?", answer: "build" });
    r.write(ready, { tags: "stage/course", proof: "git:abc", question: "What landed?", answer: "decision" });
    r.write(cited, { tags: "stage/course", proof: "git:cited" });
    r.write(`${base}state/citer`, { text: `[[${cited}]]` });
    r.write(other, { tags: "stage/course", question: "Outside wave" });
    r.write(wave, { tags: "stage/wave", list: `${item} ${ready} ${cited}` });
    r.write(`${base}board`, { waves: "[lares.waves[]]", text: `{{||${template}}}`, type: "text/vnd.tiddlywiki" });
    const rendered = String((await makeWikiRenderReactor(r.opts)({ recipe: "default", title: `${base}board`, form: "html" }, ctx()))["text"]);
    for (const value of [wave, "open", "closed", "ash-ready", item, "What comes next?", "build", ready, "What landed?", "decision"]) expect(rendered).toContain(value);
    expect(rendered).not.toContain(other);
    const columns = [...rendered.matchAll(/<section class="course-column"[^>]*>([\s\S]*?)<\/section>/g)].map((m) => m[1]!);
    expect(columns).toHaveLength(3);
    for (const [i, expected] of [[0, [item]], [1, [ready, cited]], [2, [ready]]] as const) {
      for (const title of [item, ready, cited]) {
        expect(columns[i]!.includes(title), `${title} in column ${i}`).toBe((expected as readonly string[]).includes(title));
      }
    }
  });

  test("attractor stores follow convention order, and a carrier seated above re-seats the function", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/reference/";
    const titles = ["discordian-catmas", "pattern-integrities", "practices"].map((name) => base + name);
    expect(await r.filter("[lares.attractors[]]")).toEqual([]);
    for (const title of [...titles].reverse()) r.write(title);
    r.write(base + "other");
    expect(await r.filter("[lares.attractors[]]")).toEqual(titles);
    r.write(HOUSE_FILTERS_TITLE, { text: "\\function lares.attractors()\n[[planted]]\n\\end" });
    expect(await r.filter("[lares.attractors[]]")).toEqual(["planted"]);
  });

  test("attractor stores exclude a store hidden from the reader view", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/reference/";
    const visible = base + "discordian-catmas", hidden = base + "practices";
    const sealed = bagUri("sealed");
    r.write(visible);
    r.engine.wiki.addTiddler({ title: hidden, text: "private", "$origin-bag": sealed });
    const only: Cap = async (access, bag) => access === "read" && bag !== sealed ? { ok: true } : { ok: false, reason: "no-grant" };
    const filter = makeWikiFilterReactor(r.opts);
    expect((await filter({ recipe: "default", filter: "[lares.attractors[]]" }, ctx()))["titles"]).toEqual([visible, hidden]);
    expect((await filter({ recipe: "default", filter: "[lares.attractors[]]" }, { ...ctx(), cap: only }))["titles"]).toEqual([visible]);
  });

  test("[lares.stage[state]] lists the stage's titles, root memes with !regexp[#]", async () => {
    const r = await rig();
    const stage = "lar:///ha.ka.ba/memory";
    for (const t of [`${stage}/state/handoff`, `${stage}/state/other`, `${stage}/state/other#/entry`, `${stage}/statement/x`, `${stage}/index/y`]) r.engine.wiki.addTiddler({ title: t, text: "", tags: "stage/index" });
    expect(await r.filter("[lares.stage[state]!regexp[#]]")).toEqual(await r.filter(`[prefix[${stage}/state/]!regexp[#]]`));
    expect(await r.filter("[lares.stage[state]!regexp[#]]")).toEqual([`${stage}/state/handoff`, `${stage}/state/other`].sort());
    expect(await r.filter("[lares.stage[state]]")).toContain(`${stage}/state/other#/entry`);
    expect(await r.filter("[lares.stage[index]!regexp[#]]")).toEqual([`${stage}/index/y`]);
    expect(await r.filter("[tag[stage/index]] -[lares.stage[state]]")).toEqual(await r.filter(`[tag[stage/index]!prefix[${stage}/state/]]`));
  });
});

describe.skipIf(wikiSkip)(`stage reference reaches${skipNote}`, () => {
  test("broken references retain fragments and trim punctuation", async () => {
    const r = await rig();
    const source = "lar:///ha.ka.ba/memory/state/source";
    const missing = "lar:///ha.ka.ba/memory/state/missing#/slot";
    r.write(source, { text: `See ${missing}.` });
    expect(await r.filter("[lares.broken[]]")).toContain(missing);
  });
  test("broken considers only targets and sources inside memory", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/state/";
    r.write(`${base}source`, { text: `See ${base}missing and lar:///x.y.z/outside` });
    r.write("lar:///x.y.z/source", { text: `See ${base}from-outside` });
    const result = await r.filter("[lares.broken[]]");
    expect(result).toContain(`${base}missing`);
    expect(result).not.toContain("lar:///x.y.z/outside");
    expect(result).not.toContain(`${base}from-outside`);
  });
  test("bare prose and tags reach stage roots, while another root stays unreached", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/state/";
    r.write(`${base}source`, { text: `See ${base}target#/slot,`, tags: `[[${base}tagged]]` });
    r.write(`${base}target`);
    r.write(`${base}tagged`);
    r.write(`${base}alone`);
    const result = await r.filter("[lares.unreached[]]");
    expect(result).not.toContain(`${base}target`);
    expect(result).not.toContain(`${base}tagged`);
    expect(result).toContain(`${base}alone`);
  });
  test("unreached scans 1500 records within a practical bound", async () => {
    const r = await rig();
    const base = "lar:///ha.ka.ba/memory/benchmark/";
    for (let i = 0; i < 1500; i++) r.write(base + i, { text: "lorem ipsum dolor ".repeat(150) + ` ${base}${(i + 1) % 1500}` });
    const start = performance.now();
    const result = await r.filter("[lares.unreached[]]");
    const elapsed = performance.now() - start;
    expect(result.filter((title: string) => title.startsWith(base))).toEqual([]);
    expect(elapsed).toBeLessThan(1500);
  }, 20_000);
  test("a carrier seated above re-seats the reach functions, and a $:/tags/Global tiddler at another title moves neither", async () => {
    const r = await rig();
    const title = "lar:///ha.ka.ba/memory/state/alone";
    r.write(title);
    const reseat = "\\function lares.unreached()\n[[reseated]]\n\\end\n\\function lares.broken()\n[[reseated]]\n\\end";
    r.write("lar:///ha.ka.ba/wikis/daemon/working/mine", { text: reseat, tags: "$:/tags/Global", type: "text/vnd.tiddlywiki" });
    expect(await r.filter("[lares.unreached[]]")).toContain(title);
    expect(await r.filter("[lares.broken[]]")).not.toContain("reseated");
    r.write(HOUSE_FILTERS_TITLE, { text: reseat });
    expect(await r.filter("[lares.unreached[]]")).toEqual(["reseated"]);
    expect(await r.filter("[lares.broken[]]")).toEqual(["reseated"]);
  });
});
