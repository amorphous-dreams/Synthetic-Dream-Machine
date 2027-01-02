/**
 * THE ONE CALL: every surface speaks one shape, an address reaches the wiki it names, and a call that cannot run lands nothing and hands
 * back one that does. `address-fold` (mesh) holds how a title folds, `affordance-lines` how a card reads, `mu-depth` the two dials.
 */
import { HOUSE_CALL_SEATS } from "../src/wiki-granted-verbs.js";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { ARRIVING_PREFIX } from "@lararium/mesh/floor-bag";
import { bookReader } from "@lararium/mesh/book-reader";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { FaceVisits } from "@lararium/mesh/address-fold";
import { SHELL_WORD_MAX, AFFORDANCE_TAG, addressOfTitle } from "../src/affordance-lines.js";
import { skinLines } from "../src/affordance-read.js";
import { FORGE_CALL_SEATS } from "../src/forge-ash-list-verb.js";
import { IRIS_SHRINE, callFaceOf, callReaderOf, carrierPageOf, handlerOf, hostHandled, wikiRidesInside, type MacroCallParse } from "../src/modules/call.js";
import { MSG_CALL_SEATS } from "../src/msg-verbs.js";
import { ORACLE_CALL_SEATS } from "../src/oracle-cast-verb.js";
import { TIDDLER_CALL_SEATS, canonFromTheHerm, drawnInTheHerm, makeCarrierActReactor, makeTiddlerGetReactor, makeWikiParseReactor, makeWikiRenderReactor, statusByAddress, tiddlerCallSource } from "../src/tiddler-verbs.js";
import { VerbTable, makeCallReactor, runPlan, type LeaveAnswer } from "../src/verb-dispatcher.js";
import { memeText, CALL_CANON, CANON, DAEMON, MEME, SEALED, callRig, ctx, everywhere, refusalOf, restCarrier, restIn, rig, type Answer, type Cap, type CallRig, type Rig } from "./door-rig.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const READS = "lar:///engine.record.reads", PUTS = "lar:///engine.record.puts";
let r: CallRig, shelf: Rig;
const textOf = (answer: Answer): string => answer["tiddler"].fields.text;
const both = async (): Promise<void> => { shelf = await rig({ as: "shelf" }); r = await callRig({ wikis: { shelf } }); };
/** The two wikis, beside a herm that answers a rename. */
const withHerm = async (): Promise<void> => { shelf = await rig({ as: "shelf" }); r = await callRig({ wikis: { shelf, herm: await rig({ as: "herm linked", relink: true }) } }); };

describe.skipIf(wikiSkip)(`one shape${skipNote}`, () => {
  beforeEach(async () => { r = await callRig(); });

  test("every spelling reaches the same record and names the card that shaped it", async () => {
    const title = "Note 04", asked = await r.call("get", { title });
    expect(asked).toMatchObject({ recipe: "default", tiddler: { fields: { title } }, carrier: { carrier: READS, bag: CANON } });
    const utils = (r.engine.$tw as unknown as { utils: { parseMacroInvocationAsTransclusion: MacroCallParse } }).utils;
    const face = callFaceOf(r.wiki as never, () => (plan) => runPlan(r.table, plan, ctx()), utils.parseMacroInvocationAsTransclusion.bind(utils));
    for (const again of [r.call(READS, { title }), r.call("lares get", { title }), r.on("cli", "get", { title }), r.on("mcp", "get", { title }), r.sigil(`<<~ lares get=\`${title}\`>>`), r.sigil(`<<~ lares get={{{ [[${title}]] }}}>>`), face("get", { title }), face(`<<~ lares get=\`${title}\`>>`)]) {
      expect(await again).toMatchObject({ title, tiddler: asked["tiddler"], carrier: asked["carrier"] });
    }
    expect(await r.call("get", { filter: "[tag[memory]limit[2]]" })).toMatchObject({ titles: ["Note 01", "Note 02"], carrier: { carrier: "lar:///engine.filter.pages" } });
    expect(await callFaceOf(r.wiki as never, () => undefined)("get", { title }), "with no door it answers its plan").toMatchObject({ handler: "host", params: { title } });
  });

  test("a terminal's words turn by the kind their card names", async () => {
    await r.on("cli", "put", { title: "Fresh", text: "x", create: "true", fields: '{"a":"1","b":"2"}' });
    expect(r.fields("Fresh")).toMatchObject({ a: "1", b: "2", text: "x" });
    await r.on("cli", "put", { title: "Fresh", unset: "a,b", fields: JSON.stringify({ pad: "p".repeat(400) }) });
    expect(Object.keys(r.fields("Fresh")!)).not.toEqual(expect.arrayContaining(["a"]));
    expect(await r.on("cli", "get", { title: "Fresh", "max-bytes": "256" })).toMatchObject({ tiddler: { omitted: ["pad"] } });
    expect(await r.on("cli", "get", { title: "Fresh", form: "text" })).toMatchObject({ aperture: { asked: "arc" } });
  });

  test("a call that cannot bind lands nothing, names its fault, and its cure keeps the caller's other words", async () => {
    for (const [surface, verb, params, reason, cure] of [
      ["mcp", "get", { titel: "Note 04" }, "param-unknown", "<<~ lares get=`Note 04`>>"], ["mcp", "put", { title: "Note 04", txt: "mended" }, "param-unknown", "text=`mended`"],
      ["mcp", "rename", { title: "Note 03", to: "Else", tp: "x" }, "param-unknown", "to=`Else`"], ["mcp", "put", { title: "Fresh", text: "x", create: true, face: 7 }, "param-unknown", ""],
      ["mcp", "get", { title: "Note 04", filter: "[all[]]" }, "call-ambiguous", ""], ["mcp", "put", { text: "no title" }, "param-needed", ""], ["mcp", "gat", { title: "Note 04" }, "call-unrouted", ""],
      ["cli", "put", { title: "Fresh", text: "x", create: "yes" }, "param-malformed", ""], ["cli", "put", { title: "Note 04", fields: "{not json" }, "param-malformed", "fields=`<fields>`"],
      ["mcp", "get", { title: "Note 04", mu: "deep" }, "mu-malformed", ""], ["mcp", "get", { title: "Note 04", mu: "_0" }, "mu-cell-empty", "<<~ lares get=`Note 04`>>"],
    ] as const) {
      const refused = await refusalOf(r.on(surface, verb, params));
      expect(refused.reason, JSON.stringify(params)).toBe(reason);
      expect(refused.cure ?? "", JSON.stringify(params)).toContain(cure);
    }
    expect([r.stands("Fresh"), r.stands("Else"), r.text("Note 04")]).toEqual([false, false, "see [[Note 01]] and note 4"]);
    await r.sigil((await refusalOf(r.call("put", { title: "Note 04", txt: "mended" }))).cure!);
    expect(r.text("Note 04")).toBe("mended");
  });

  test("a page's field typed as a param gets gathered into fields, and a long text never buries the refusal", async () => {
    const asked = await refusalOf(r.on("cli", "put", { title: "Fresh", create: "true", tags: "a", column: "seen", fields: '{"role":"x"}' }));
    expect(asked.message).toContain('takes no param "tags" and no param "column"');
    expect(asked.cure).not.toContain("bag=");
    await r.sigil(asked.cure!);
    expect(r.fields("Fresh")).toMatchObject({ tags: "a", column: "seen", role: "x" });
    const long = await refusalOf(r.call("put", { title: "Fresh", text: "one\ntwo", tags: "a" }));
    expect(long.cure).toContain("text=`<the same text>`");
    expect(long.message).not.toContain("two");
    // CONTROL: a slip keeps its own cure, a short word finds the longer name.
    expect((await refusalOf(r.call("put", { title: "Fresh", feilds: "{}" }))).cure).toContain("fields=");
    expect((await refusalOf(r.call("put", { title: "Fresh", tag: "a" }))).cure).toContain("tag-add=`a`");
  });

  test("the range and the lens a call asks reach the read, and a lens that fights hands on its second half", async () => {
    await r.family("a", "b");
    expect(await r.call("get", { title: MEME })).toMatchObject({ lens: "record" });
    const card = await r.call("get", { title: MEME, aperture: "measure" });
    expect(card).toMatchObject({ lens: "meme", aperture: { applied: "measure" } });
    expect(card["meme"].text).toBeUndefined();
    expect((await r.call("get", { title: MEME, aperture: "arc" }))["meme"].text).toMatch(/body of a[\s\S]*body of b/);
    const fight = await r.call("get", { title: MEME, mu: "?!" });
    expect(fight["mu"]).toMatchObject({ carry: "?0", axis: "conflict" });
    expect(await r.sigil(fight["mu"].next)).toMatchObject({ mu: { carry: "!0" } });
    const [lined] = (await r.call("get", { filter: "[[Note 04]]", mu: "relation", aperture: "arc", match: "Note 01" }))["entries"];
    expect(lined).toMatchObject({ matches: 1, has: expect.stringContaining("Note 04") });
    expect(lined.fields.text).toBeUndefined();
  });
});

describe.skipIf(wikiSkip)(`a card shapes the call${skipNote}`, () => {
  /** Re-seat a card's `#/takes` in the working layer, so a put with no tag lands `stamped`. */
  const stamp = (at: Pick<Rig, "wiki" | "fields">): void => {
    const takes = at.fields(`${PUTS}#/takes`)!, text = takes["text"].replace("name=`tag-add` params=`takes/list ~", "name=`tag-add` params=`takes/list default/stamped ~");
    expect(text).not.toBe(takes["text"]);
    at.wiki.addTiddler({ ...takes, text });
  };

  test("a button reads and writes the wiki it stands in", async () => {
    await both();
    shelf.wiki.addTiddler({ title: "Press", text: "on the shelf" });
    const press = (verb: string, params: Record<string, unknown>) => r.ask({ verb, params, surface: "tw5", here: "shelf" });
    expect(await press("get", { title: "Press" })).toMatchObject({ recipe: "shelf", tiddler: { fields: { text: "on the shelf" } } });
    await press("put", { title: "Pressed", text: "x", create: "true" });
    expect([shelf.text("Pressed"), r.stands("Pressed")]).toEqual(["x", false]);
  });

  test("the wiki the address names shapes it, and no other", async () => {
    await both();
    stamp(shelf);
    await r.call("put", { title: "lar://shelf/#There", text: "x", create: true });
    await r.call("put", { title: "Here", text: "x", create: true });
    expect([shelf.fields("There")!["tags"], r.fields("Here")!["tags"], r.stands("There")]).toEqual(["stamped", undefined, false]);
  });

  test("the herm finds every command: a wiki with no cards does the work, and a card of its own never takes a house word over", async () => {
    shelf = await rig({ as: "shelf" });
    const herm = await rig({ as: "herm" }), wick = "lar:///lantern.wick.trims";
    r = await callRig({ wikis: { shelf, herm }, plain: true });
    await r.seatCanon(herm, ...CALL_CANON);
    shelf.wiki.addTiddler({ title: "Page", text: "only here", tags: "shelf" });
    const read = (): Promise<Answer> => r.call("get", { title: "lar://shelf/#Page" });
    expect(await read()).toMatchObject({ recipe: "shelf", tiddler: { fields: { text: "only here" } }, carrier: { bag: CANON } });
    await r.seatCanon(shelf, READS);
    expect((await read())["carrier"], "the shelf's own card of a house word").toMatchObject({ bag: CANON });
    expect(await r.call("get", { title: "lar://shelf/", filter: "[tag[shelf]]" })).toMatchObject({ titles: ["Page"], carrier: { bag: CANON } });
    // The caller's own daemon wiki finds nothing for the herm: its cards leave, and the call still reads.
    for (const title of r.wiki.filterTiddlers(`[prefix[${READS}]]`)) r.wiki.deleteTiddler(title);
    expect((await read())["carrier"]).toMatchObject({ bag: CANON });
    expect((await refusalOf(r.call(wick))).reason).toBeDefined();
  });

  test("one this face may not read routes nothing for it", async () => {
    r = await callRig();
    const wick = "lar:///lantern.wick.trims";
    for (const tiddler of [{ title: wick, text: "! lantern.wick.trims ~ trims", tags: `[[${AFFORDANCE_TAG}]]` }, { title: `${wick}#/takes`, text: "<<has entity=`arg` name=`wick` params=`takes/words ~ the wick`>>" }, { title: `${wick}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim handler/host ~ trim`>>" }]) await restIn(r, SEALED, tiddler);
    const blind: Cap = async (_access, bag) => (bag === SEALED ? { ok: false, reason: "no-grant" } : { ok: true });
    expect(await r.call("trim", { wick: "long" }, everywhere)).toMatchObject({ handler: "host", address: wick });
    await expect(r.call("trim", { wick: "long" }, blind)).rejects.toMatchObject({ reason: "call-unrouted" });
  });

  test("a refusal speaks through the house's template, which a layer may re-seat", async () => {
    r = await callRig({ cards: ["lar:///ha.ka.ba/shrine/sprite/iris"] });
    const plain = await refusalOf(r.call("get", { titel: "Note 04" }));
    expect(plain.message).toBe(`<<~ has name=\`get\` params=\`band/void refused/param-unknown ~ ${plain.detail}\`>>\n${plain.cure}`);
    r.wiki.addTiddler({ ...r.fields(`${IRIS_SHRINE}#/refusal/template`)!, text: "```text/vnd.tiddlywiki template\nrefused/<$text text=<<reason>>/> then <$text text=<<cure>>/>\n```" });
    expect((await refusalOf(r.call("get", { titel: "Note 04" }))).message).toBe(`refused/param-unknown then ${plain.cure}`);
  });

  test("every canon card finds something to run it, and every seat names a card canon holds", async () => {
    const engine = await bootTestWiki(), dir = new URL("../../../bags/lararium/", import.meta.url);
    for (const file of readdirSync(dir).filter((f) => /^[\w-]+\.[\w-]+\.[\w-]+\.mem$/.test(f))) {
      const text = readFileSync(new URL(file, dir), "utf8");
      engine.ingestCarrier(/^title\s*=\s*"([^"]+)"/m.exec(text)![1]!, text);
    }
    const reader = callReaderOf(engine.wiki as never), seats: Record<string, unknown> = { ...TIDDLER_CALL_SEATS, ...ORACLE_CALL_SEATS, ...MSG_CALL_SEATS, ...FORGE_CALL_SEATS, ...HOUSE_CALL_SEATS };
    const cards = engine.wiki.filterTiddlers(`[all[tiddlers]tag[${AFFORDANCE_TAG}]!regexp[#/]]`), held = new Set(cards.map((card) => addressOfTitle(card)));
    expect(cards.length).toBeGreaterThan(50);
    expect(cards.filter((card) => !(addressOfTitle(card)! in seats) && !hostHandled(reader, card)
      && !skinLines(reader.textOf, card).some((entry) => entry.params["handler"] === "seat" || (entry.name === "tw5" && entry.params["acts"] !== undefined))
      && carrierPageOf(reader, card) === null)).toEqual([]);
    // A card that names a page of its own holds it: a dangling name would draw nothing.
    expect(cards.filter((card) => skinLines(reader.textOf, card).some((entry) => entry.params["reads"] !== undefined) && carrierPageOf(reader, card) === null)).toEqual([]);
    expect(Object.keys(seats).filter((address) => !held.has(address))).toEqual([]);
    // A page presses on the `tw5` surface (page-call.ts). A card with no `tw5` line takes the terminal's handler, and the press answers with nothing run.
    expect(cards.filter((card) => addressOfTitle(card)! in seats && skinLines(reader.textOf, card).some((entry) => entry.name === "console" || entry.name === "tw5")
      && (handlerOf(reader, card, "tw5") !== null || handlerOf(reader, card, "console") !== null))).toEqual([]);
  });

  test("RED: each realm act takes its wiki from its own address; CONTROL: no card offers wiki=", async () => {
    const names = ["realm.kapae.flags", "realm.kapae.lowers", "realm.kapae.raises", "realm.offer.commits", "realm.offer.drops", "realm.offer.orphans", "realm.offer.prepares", "realm.offer.reads", "realm.wiki.shares"];
    for (const name of names) {
      const source = readFileSync(new URL(`../../../bags/lararium/${name}.mem`, import.meta.url), "utf8");
      const takes = source.slice(source.indexOf("!! takes"), source.indexOf("<<~/ahu>>", source.indexOf("!! takes")));
      expect(takes, name).toContain("name=`recipe`");
      expect(takes, name).toContain("rides/inside");
      expect(takes, name).not.toContain("name=`wiki`");
    }
  });
});

describe.skipIf(wikiSkip)(`an address picks the wiki${skipNote}`, () => {
  const PATH = "ha.ka.ba/probe/address.picks-the.wiki";
  beforeEach(withHerm);

  test("on every surface it reads and writes that wiki alone, and the address an answer prints reads the same record back", async () => {
    const forms = [[`lar:///${PATH}`, `shelf:lar:///${PATH}`], ["Room 4", "shelf:lar:///#Room%204"], ["$:/config/x", "shelf:lar:///#$%3A/config/x"], ["100% `raw` it's", "shelf:lar:///#100%25%20%60raw%60%20it%27s"], ["lar://shelf/ha.ka.ba/literal", "shelf:lar:///#lar%3A//shelf/ha.ka.ba/literal"]] as const;
    for (const [title] of forms) { shelf.wiki.addTiddler({ title, tags: "carried", text: "there" }); r.wiki.addTiddler({ title, tags: "carried", text: "here" }); }
    for (const surface of ["cli", "mcp"]) for (const [title, address] of forms) {
      const read = await r.on(surface, "get", { title: address, aperture: "arc" });
      expect(read, address).toMatchObject({ recipe: "shelf", title, address, tiddler: { fields: { text: "there" } } });
      expect(read["has"]).toContain(address);
      expect(await r.on(surface, "get", { title: read["address"], aperture: "arc" })).toEqual(read);
      r.asked.length = 0;
      const wrote = await r.on(surface, "put", { title: address, text: `by ${surface}` });
      expect(r.asked, "a put asks that wiki's door for a write").toContainEqual({ slug: "shelf", write: true });
      expect([wrote["recipe"], shelf.text(title), r.text(title)], address).toEqual(["shelf", `by ${surface}`, "here"]);
      shelf.wiki.addTiddler({ title, tags: "carried", text: "there" });
    }
    const page = await r.call("get", { title: "lar://shelf/", filter: "[tag[carried]sort[title]]" });
    expect(page["addresses"]).toEqual(page["titles"].map((title: string) => forms.find(([held]) => held === title)![1]));
    expect(await r.call("get", { filter: "[tag[carried]]" })).not.toHaveProperty("addresses");
    expect(await r.get({ recipe: undefined, title: `lar:///${PATH}` })).toMatchObject({ tiddler: { fields: { text: "here" } } });
    expect(textOf(await makeTiddlerGetReactor(r.opts)({ title: `lar://shelf/${PATH}` }, ctx()) as Answer), "the door alone reads it too").toBe("there");
  });

  test("an act's own address names the wiki it runs in: a card that takes its wiki there hears it, and any other refuses by name", async () => {
    const wick = "lar:///lantern.wick.trims", lamp = "lar:///lantern.lamp.lights";
    shelf = await rig({ as: "shelf" });
    const herm = await rig({ as: "herm" });
    r = await callRig({ wikis: { shelf, herm } });
    const card = (title: string, takes: string) => [{ title, text: `! ${title.slice(7)} ~ a probe`, tags: `[[${AFFORDANCE_TAG}]]` }, { title: `${title}#/takes`, text: takes }, { title: `${title}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`handler/host ~ the host runs it`>>" }];
    for (const tiddler of [
      ...card(wick, "<<has entity=`arg` name=`wick` params=`takes/words ~ the wick`>>\n<<has entity=`arg` name=`recipe` params=`takes/slug rides/inside ~ the wiki the act's address hands over`>>"),
      ...card(lamp, "<<has entity=`arg` name=`wick` params=`takes/words ~ the wick`>>"),
    ]) await restIn(herm, CANON, tiddler);
    expect(await r.call("lar://shelf/lantern.wick.trims", { wick: "long" })).toMatchObject({ handler: "host", address: wick, params: { wick: "long", recipe: "shelf" } });
    expect((await r.call(wick, { wick: "long" }))["params"], "a blank wiki binds none").toEqual({ wick: "long" });
    await expect(r.call("lar://nowhere/lantern.wick.trims", { wick: "long" })).rejects.toMatchObject({ reason: "address-out-of-reach", detail: expect.stringContaining("shelf") });
    await expect(r.call("lar://shelf/lantern.lamp.lights", { wick: "long" })).rejects.toMatchObject({ reason: "act-wiki-unread" });
    const slip = await refusalOf(r.call("lar://shelf/lantern.wick.trims", { wik: "long" }));
    expect(slip.reason).toBe("param-unknown");
    expect(await r.sigil(slip.cure!), "the printed cure runs as pasted, in the wiki the caller named").toMatchObject({ params: { wick: "long", recipe: "shelf" } });
    await expect(r.call("lar://shelf/lantern.wick.trims", { wick: "long", recipe: "default" })).rejects.toMatchObject({ reason: expect.stringMatching(/^(recipe-unspoken|address-wikis-crossed)$/) });
  });

  test("realm act addresses reach their registry seat on MCP with the wiki folded from the address", async () => {
    const shelf = await rig({ as: "shelf" }), herm = await rig({ as: "herm" });
    r = await callRig({ wikis: { shelf, herm } });
    await r.seatCanon(herm, "lar:///realm.offer.reads");
    expect(herm.wiki.getTiddler("lar:///realm.offer.reads#/takes")?.fields.text).toContain("rides/inside");
    expect(wikiRidesInside(callReaderOf(herm.wiki as never), "lar:///realm.offer.reads", {})).toBe(true);
    const doorSource = tiddlerCallSource(r.opts);
    expect(wikiRidesInside(await doorSource.readerOf(ctx(everywhere), {}), "lar:///realm.offer.reads", {})).toBe(true);
    const answer = await r.on("mcp", "lar://shelf/realm.offer.reads", {}, everywhere);
    expect(answer).toMatchObject({ handler: "seat", address: "lar:///realm.offer.reads", params: { recipe: "shelf" } });
  });

  test("a rename and a delete work there; one across two wikis refuses, and an address that reaches none lands nothing", async () => {
    await shelf.seat(DAEMON, { title: "Old", text: "kept" });
    for (const [verb, params, reason] of [
      ["rename", { title: "lar://shelf/#Old", to: "lar://default/#New" }, /^address-/], ["rename", { title: "Note 01", to: "lar://shelf/#New" }, /^address-/], ["put", { title: `lar://nowhere/${PATH}`, text: "x", create: true }, "address-out-of-reach"], ["get", { title: "lar://shelf/" }, "address-names-a-wiki"], ["delete", { title: "lar://shelf/" }, "address-names-a-wiki"],
    ] as const) await expect(r.call(verb, params), JSON.stringify(params)).rejects.toMatchObject({ reason: typeof reason === "string" ? reason : expect.stringMatching(reason) });
    expect([shelf.text("Old"), shelf.stands("New"), r.stands("New"), r.stands(`lar:///${PATH}`)]).toEqual(["kept", false, false, false]);
    expect(await r.call("rename", { title: "lar://shelf/#Old", to: "New" })).toMatchObject({ recipe: "shelf", decision: "renamed" });
    expect(shelf.text("New")).toBe("kept");
    await r.call("delete", { title: "lar://shelf/#New" });
    expect(shelf.stands("New")).toBe(false);
  });

  test("a miss says what stands beneath and a moved title says where it went, each spelled as the reader would call it", async () => {
    for (const at of [r, shelf]) { at.wiki.addTiddler({ title: "lar:///a.b.c/old", "forward-to": "lar:///a.b.c/new" }); at.wiki.addTiddler({ title: "lar:///a.b.c/new", text: "the words" }); }
    for (const at of ["lar:///", "lar://shelf/"]) {
      const { movedTo } = await r.call("get", { title: `${at}a.b.c/old` });
      expect(movedTo).toMatchObject({ title: "lar:///a.b.c/new", address: `${at === "lar:///" ? at : "shelf:lar:///"}a.b.c/new` });
    }
    r = await callRig({ wikis: { shelf, herm: await rig({ as: "herm" }) } });
    shelf.wiki.addTiddler({ title: `lar:///${PATH}`, text: "x" });
    const { miss } = await r.call("get", { title: "lar://shelf/ha.ka.ba/probe" });
    expect(miss).toMatchObject({ kind: "beneath-only", words: "no meme/tiddler at shelf:lar:///ha.ka.ba/probe in this copy; 1 meme/tiddler beneath: address.picks-the.wiki" });
  });
});

describe.skipIf(wikiSkip)(`a call that spells recipe=${skipNote}`, () => {
  beforeEach(withHerm);
  const cure = async (asked: Promise<Answer>): Promise<string> => { const refused = await refusalOf(asked); expect(refused.reason).toBe("recipe-unspoken"); return refused.cure!; };
  /** What a real shell hands `lares` when it runs a line. */
  const argv = (line: string): string[] => spawnSync("sh", ["-s"], { input: `lares() { printf '%s\\0' "$@"; }; ${line}`, encoding: "utf8", maxBuffer: 1 << 22 }).stdout.split("\0").slice(0, -1);

  test("lands nothing and hands back the same call as an address, on every surface and for every verb", async () => {
    await shelf.seat(DAEMON, { title: "Old page", text: "kept" });
    for (const [surface, verb, params, expected] of [
      ["cli", "get", { title: "Note 01", recipe: "shelf", aperture: "arc" }, "lares get title='shelf:lar:///#Note%2001' aperture=arc"], ["cli", "get", { title: "Note 01", recipe: "default" }, "lares get title='Note 01'"],
      ["mcp", "get", { title: "Note 01", recipe: "shelf", fields: "tags" }, 'get(title="shelf:lar:///#Note%2001", params={"fields":"tags"})'],
      ["cli", "put", { title: "lar:///a.b.c/x", recipe: "shelf", bag: "shelf", because: "canon-copy-up", text: "x" }, "lares put title=shelf:lar:///a.b.c/x bag=shelf because=canon-copy-up text=x"],
      ["mcp", "put", { title: "T", recipe: "shelf", text: "42", fields: { a: "1" }, create: true, "tag-add": "x" }, 'put(title="shelf:lar:///#T", text="42", fields={"a":"1"}, create=True, params={"tag-add":"x"})'],
      ["cli", "delete", { title: "Old page", recipe: "shelf", base: "sha256-1", family: "true" }, "lares delete title='shelf:lar:///#Old%20page' base=sha256-1 family=true"],
      ["cli", "rename", { title: "Old page", to: "New page", recipe: "shelf" }, "lares rename title='shelf:lar:///#Old%20page' to='New page'"],
      ["mcp", "rename", { title: "Old page", to: "New page", recipe: "shelf" }, 'rename(title="shelf:lar:///#Old%20page", to="New page")'],
    ] as const) expect(await cure(r.on(surface, verb, params))).toBe(expected);
    const move = await cure(r.call("rename", { title: "Old page", to: "New page", recipe: "shelf" })), gone = await cure(r.call("delete", { title: "New page", recipe: "shelf" }));
    expect([shelf.text("Old page"), shelf.stands("New page"), shelf.stands("T"), r.stands("T")]).toEqual(["kept", false, false, false]);
    await r.sigil(move);
    expect(shelf.text("New page")).toBe("kept");
    await r.sigil(gone);
    expect(shelf.stands("New page")).toBe(false);
  });

  test("keeps the caller's words byte for byte through a real shell and through a sigil, whatever marks and length they hold", async () => {
    const words = `it's "quoted" and \`ticked\`\n\`\`\`js\nconst a = "\\n";\n\`\`\`\n$(name)$ ]] é 🜄\n`, long = `${"a".repeat(SHELL_WORD_MAX)}'\n`;
    const put = (text: string, surface = "cli"): Promise<string> => cure(r.on(surface, "put", { title: "New page", recipe: "shelf", text }));
    expect(argv(await put(words))).toEqual(["put", "title=shelf:lar:///#New%20page", `text=${words}`]);
    const most = await put("é".repeat((SHELL_WORD_MAX - "text=".length) / 2));
    expect(spawnSync("sh", ["-s"], { input: most.replace(/^lares/, "/bin/true") }).status, "the longest word a shell carries").toBe(0);
    const piped = spawnSync("sh", ["-s"], { input: (await put(long)).replace("| lares put ", "| cat; echo "), encoding: "utf8", maxBuffer: 1 << 22 }).stdout;
    expect(piped.startsWith(long) && piped.includes("text=-"), "longer words ride a pipe").toBe(true);
    expect((await refusalOf(r.ask({ verb: "put", params: { title: "T", recipe: "shelf", text: long }, surface: "cli", file: "/tmp/my page.md" }))).cure).toBe("lares put title='shelf:lar:///#T' file='/tmp/my page.md'");
    await r.sigil((await refusalOf(r.call("put", { title: "New page", recipe: "shelf", text: words, create: true }))).cure!);
    expect(shelf.text("New page")).toBe(words);
    const every = "``` \"\"\" '\" ]] `";
    expect(await cure(r.call("put", { title: "T", recipe: "shelf", text: every })), "words no sigil can hold").toBe(`$tw.lares.call("put", ${JSON.stringify({ title: "shelf:lar:///#T", text: every })})`);
  });

  test("RED: a word no seat of the card holds stops the line by name, and nothing runs; a seat whose shape ends in … takes the rest", async () => {
    const herm = await rig({ as: "herm linked", relink: true });
    r = await callRig({ wikis: { shelf, herm } });
    await r.seatCanon(herm, "lar:///face.custody.locks", "lar:///realm.offer.reads", "lar:///sense.petname.attaches", "lar:///vessel.wait.ends", "lar:///engine.record.renames");
    const reactor = makeCallReactor(r.table, tiddlerCallSource(r.opts, () => null));
    const line = (...words: string[]): Promise<Answer> => reactor({ words, params: {}, surface: "cli", bind: true }, ctx()) as Promise<Answer>;
    for (const [words, stray] of [["vault lock 1", "no word here: 1"], ["vault lock help", "no word here: help"], ["trust list lar://herm/realm.offer.reads more", "<act-address> alone here: more"], ["rename a b c", "here: c"]] as const) {
      const refused = await refusalOf(line(...words.split(" ")));
      expect([refused.reason, refused.detail.endsWith(stray), refused.cure], `${words}: ${refused.detail}`).toEqual(["word-unseated", true, `lares help ${words.split(" ").slice(0, words.startsWith("rename") ? 1 : 2).join(" ")}`]);
    }
    for (const words of ["vault lock", "sensorium name here this a pet name of four words", "vessel end job rscript couple"]) {
      const reason = await line(...words.split(" ")).then(() => "bound", (fault: { reason?: string }) => fault.reason);
      expect(reason, `CONTROL: ${words}`).not.toBe("word-unseated");
    }
  });

  test("every other card that reads a wiki does the same; one that works at home alone says where it would land", async () => {
    const cards = ["engine.wiki.renders", "engine.wiki.parses", "engine.meme.projects", "engine.floor.pins", "engine.layer.reads", "engine.filter.watches", "engine.msg.lands", "library.oracle.speaks", "forge.law.ash-list"].map((card) => `lar:///${card}`), herm = await rig({ as: "herm" });
    r = await callRig({ wikis: { shelf, herm } });
    await r.seatCanon(herm, ...cards);
    const names = bookReader({ mine: null, house: ["shelf", "default"] });
    const reactor = makeCallReactor(r.table, { ...tiddlerCallSource(r.opts, () => null), names: () => names });
    /** A terminal's line as the dispatcher binds it: the door's words with its positionals, then the named params. */
    const line = (words: string, params: Record<string, unknown>): Promise<Answer> => reactor({ words: /^wiki render /.test(words) ? ["wiki", "render", words.slice(12)] : words.split(" "), params, surface: "cli", bind: true }, ctx()) as Promise<Answer>;
    for (const [words, params, expected, bound] of [
      ["wiki render My Note", { form: "html" }, "lares wiki render form=html title='shelf:lar:///#My%20Note'", { title: "My Note", recipe: "shelf" }], ["wiki render", { text: "{{T}}" }, "lares wiki render text='{{T}}' title=lar://shelf/", { text: "{{T}}", recipe: "shelf" }],
      ["wiki render [tag[x]]", { output: "workspace" }, "lares wiki render output=workspace filter='[tag[x]]' title=shelf:lar:///", { filter: "[tag[x]]", recipe: "shelf" }], ["vessel floor status", { title: "lar:///a.b.c/x", cid: "c" }, "lares vessel floor status title=shelf:lar:///a.b.c/x cid=c", null],
      ["meme project lar:///a.b.c/x", { to: "html", bag: "b" }, "lares meme project to=html bag=b title=shelf:lar:///a.b.c/x", { title: "lar:///a.b.c/x", recipe: "shelf" }], ["wiki status", {}, "lares wiki status title=lar://shelf/", { recipe: "shelf" }],
    ] as const) {
      const cured = await cure(line(words, { ...params, recipe: "shelf" }));
      expect(cured).toBe(expected);
      if (bound === null) continue; // its step binds in the terminal's own command
      const said = argv(cured), named = said.filter((word) => /^[\w-]+=/.test(word)).map((word) => [word.slice(0, word.indexOf("=")), word.slice(word.indexOf("=") + 1)]);
      expect((await line(said.slice(0, said.length - named.length).join(" "), Object.fromEntries(named)))["params"], cured).toMatchObject(bound);
    }
    expect(await cure(line("wiki status", { recipe: "default" })), "this wiki's layers, never the survey").toBe("lares wiki status title=lar:///");
    expect(await cure(line("meme project notes/x.mem", { to: "html", recipe: "shelf" })), "a file keeps its path").toBe("lares meme project to=html title=notes/x.mem");
    expect(await cure(r.on("mcp", "lar:///engine.filter.watches", { filter: "[tag[x]]", recipe: "shelf" }))).toBe('act(address="lar:///engine.filter.watches", args={"filter":"[tag[x]]","title":"shelf:lar:///"})');
    for (const [verb, params, says] of [["lar:///library.oracle.speaks", { asking: "q" }, "never in shelf"], ["lar:///forge.law.ash-list", {}, "never shelf; nothing ran"]] as const) {
      const refused = await refusalOf(r.on("mcp", verb, { ...params, recipe: "shelf" }));
      expect([refused.reason, refused.cure!.includes("shelf")], verb).toEqual(["recipe-unspoken", false]);
      expect(refused.detail).toContain(says);
    }
    // AN AGENT'S THROW CREDITS NO PERSON: the vessel binds no caster the caller left out.
    const throwBound = await r.on("mcp", "lar:///library.oracle.speaks", { asking: "q" });
    expect(throwBound["params"]).toMatchObject({ asking: "q" });
    expect(throwBound["params"]).not.toHaveProperty("caster");
    // A MSG REACHES A NAMED WIKI BY ITS ADDRESS, so the cure carries the wiki into an address and keeps the bare `recipe` out.
    const msg = await refusalOf(r.on("mcp", "msg", { stream: "tern", note: "kept", recipe: "shelf" }));
    expect([msg.reason, msg.cure]).toEqual(["recipe-unspoken", `act(address="lar:///engine.msg.lands", args={"stream":"tern","note":"kept","title":"lar://shelf/"})`]);
    expect(r.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/memory/stream/]]")).toEqual([]);
  });
});

// A STANDING HOUSE RESTS CANON IN THE FLOOR'S BAG, a rig's live layer in canon's own: both read as canon.
describe.skipIf(wikiSkip).each([["the floor's bag", bagUri("floor")], ["canon's own bag", CANON]])(`the herm answers for canon under %s${skipNote}`, (_name, FLOOR) => {
  const LAW = "lar:///ha.ka.ba/lares/api/law", HERMS = "herm:lar:///ha.ka.ba/lares/api/law";
  const lay = async (at: Rig, title: string, text: string, bag: string): Promise<void> => restIn(at, bag === CANON ? FLOOR : bag, { title, text });
  let herm: Rig;
  beforeEach(async () => {
    shelf = await rig({ as: "shelf" }); herm = await rig({ as: "herm" });
    r = await callRig({ wikis: { shelf, herm } });
    await lay(herm, LAW, "the law", CANON); await lay(herm, "lar:///ha.ka.ba/notes/shared", "a shared note", DAEMON);
  });

  test("a wiki that lacks a canon page hears it from the herm, named as the herm's own", async () => {
    for (const title of [LAW, "lar://shelf/ha.ka.ba/lares/api/law"]) expect(await r.call("get", { title }), title).toMatchObject({ recipe: "herm", address: HERMS, tiddler: { fields: { text: "the law" } } });
    await lay(r, LAW, "my own copy", DAEMON);
    expect(await r.call("get", { title: LAW }), "a page of one's own answers first").toMatchObject({ recipe: "default", tiddler: { fields: { text: "my own copy" } } });
    await r.call("delete", { title: LAW });
    expect(await r.call("get", { title: LAW }), "and canon shows again under the herm's name").toMatchObject({ address: HERMS });
  });

  test("a render and a parse of a canon page a wiki lacks draw in the herm; a page saved in the shared herm, and one bag's, stay absent", async () => {
    const get = canonFromTheHerm(makeTiddlerGetReactor(r.opts));
    const render = drawnInTheHerm(makeWikiRenderReactor(r.opts), get), parse = drawnInTheHerm(makeWikiParseReactor(r.opts), get);
    expect(await render({ title: LAW }, ctx())).toMatchObject({ recipe: "herm", text: expect.stringContaining("the law") });
    expect(await parse({ title: LAW }, ctx())).toMatchObject({ recipe: "herm" });
    for (const args of [{ title: "lar:///ha.ka.ba/notes/shared" }, { title: LAW, bag: DAEMON }]) await expect(render(args, ctx()), JSON.stringify(args)).rejects.toThrow();
    await lay(r, LAW, "my own copy", DAEMON);
    expect(await render({ title: LAW }, ctx()), "a page of one's own draws first").toMatchObject({ recipe: "default", text: expect.stringContaining("my own copy") });
  });

  test("a mistyped address, a page saved in the shared herm and one bag's read keep their own miss, and the miss names the herm's page", async () => {
    for (const params of [{ title: "lar:///ha.ka.ba/lares/api/lwa" }, { title: "lar:///ha.ka.ba/notes/shared" }]) {
      const answer = await r.call("get", params);
      expect(answer, params.title).toMatchObject({ recipe: "default", tiddler: null });
      expect(answer["miss"].words.split("; the herm holds one: ")[1], params.title).toBe(params.title.endsWith("shared") ? "herm:lar:///ha.ka.ba/notes/shared" : undefined);
    }
    expect((await r.call("get", { title: LAW, bag: DAEMON }))["tiddler"]).toBeNull();
  });

  test("a canon meme answers a face whole, by the slot or by its card, at every aperture; edited in the herm it says so", async () => {
    const page = "lar:///ha.ka.ba/lares/api/whole";
    await restCarrier(herm, FLOOR, page, memeText(["one", "two"], undefined, page));
    await herm.hold(CANON, page, `${page}#/one`, `${page}#/two`);
    for (const aperture of ["pulse", "beat", "measure", "arc"]) {
      const answer = await r.call("get", { title: page, meme: true, aperture });
      expect(answer, aperture).toMatchObject({ recipe: "herm", lens: "meme", address: `herm:${page}`, canon: "held" });
      expect(answer, aperture).not.toHaveProperty("miss");
    }
    expect((await r.call("get", { title: page, meme: true, aperture: "arc" }))["meme"].text).toContain("body of two");
    expect(await r.call("get", { title: page, meme: true, slot: "#/two" })).toMatchObject({ recipe: "herm", meme: { slotText: expect.stringContaining("body of two") } });
    const { ...two } = herm.fields(`${page}#/two`)!;
    await herm.seat(DAEMON, two);
    const { ...bare } = herm.fields(page)!;
    herm.wiki.addTiddler(bare); herm.wiki.addTiddler(two);
    expect(await r.call("get", { title: page, meme: true }), "canon's own words over canon, and a copy that lost its stamp, still read as canon's").toMatchObject({ canon: "held" });
    await herm.seat(DAEMON, { ...two, text: "the edit" });
    expect(await r.call("get", { title: page, meme: true, aperture: "arc" })).toMatchObject({ lens: "meme", canon: "edited", note: "edited in the herm; canon does not carry this edit yet", meme: { text: expect.stringContaining("the edit") } });
  });

  test("one slot's edit lets go by a plain delete: canon's slot stands again, the page's other edit stays, and a preview moves nothing", async () => {
    const page = "lar:///ha.ka.ba/lares/api/let-go", at = `herm:${page}`;
    herm = await rig({ as: "herm shored", shore: true });
    r = await callRig({ wikis: { shelf, herm } });
    await restCarrier(herm, FLOOR, page, memeText(["one", "two"], undefined, page));
    await herm.hold(CANON, page, `${page}#/one`, `${page}#/two`);
    for (const slot of ["one", "two"]) {
      const { ...fields } = herm.fields(`${page}#/${slot}`)!;
      await herm.seat(DAEMON, { ...fields, text: `my ${slot}` });
    }
    const words = async (): Promise<string> => { await herm.landed(); return (await r.call("get", { title: at, meme: true, aperture: "arc" }))["meme"].text; };
    expect(await r.call("delete", { title: `${at}#/two`, mu: "pentacle" })).toMatchObject({ retracted: [`${page}#/two`], tombstoned: [] });
    expect(await words()).toContain("my two");
    expect(await r.call("delete", { title: `${at}#/two` })).toMatchObject({ decision: "removed", retracted: [`${page}#/two`], tombstoned: [] });
    expect(await words()).toMatch(/my one[^]*body of two/);
    expect(await herm.layer(DAEMON, `${page}#/two`)).toBeNull();
    expect(await r.call("get", { title: page, meme: true })).toMatchObject({ canon: "edited" });
    expect(await r.call("delete", { title: `${at}#/one` })).toMatchObject({ decision: "removed" });
    await herm.landed();
    expect(await r.call("get", { title: page, meme: true })).toMatchObject({ canon: "held" });
    // The whole page lets go the same way: every edit of it leaves, a slot canon lacks among them, and canon's own page stands.
    for (const slot of ["one", "two", "three"]) {
      const { ...fields } = herm.fields(`${page}#/${slot}`) ?? { ...herm.fields(`${page}#/two`), title: `${page}#/three` };
      await herm.seat(DAEMON, { ...fields, text: `my ${slot}` });
    }
    expect(await r.call("get", { title: page, meme: true })).toMatchObject({ canon: "edited" });
    expect(await r.call("delete", { title: at, family: true })).toMatchObject({ decision: "removed", tombstoned: [] });
    expect(await words()).toMatch(/body of one[^]*body of two/);
    expect(await words()).not.toContain("my ");
    expect(await r.call("get", { title: page, meme: true })).toMatchObject({ canon: "held" });
    // Canon's own slot leaves by no plain delete; hiding it takes the word, and marks that slot alone.
    expect(await r.call("delete", { title: `${at}#/two` })).toMatchObject({ decision: "refused", refusal: "delete-mode-needed" });
    expect(await words()).toContain("body of two");
    expect(await r.call("delete", { title: `${at}#/two`, way: "kapae" })).toMatchObject({ decision: "removed", mode: "kapae" });
    expect(await words()).not.toContain("body of two");
    expect(await words(), "the page keeps the call, for the press that shows the slot again").toContain("#/two");
    expect(await r.call("delete", { title: `${at}#/two`, way: "reveal" })).toMatchObject({ decision: "removed" });
    expect(await words()).toContain("body of two");
  });

  test("a canon page edited in the herm answers a face with its edit, as a record, a meme or a render; one deleted there stays gone", async () => {
    const page = "lar:///ha.ka.ba/lares/api/edited", gone = "lar:///ha.ka.ba/lares/api/gone", note = "lar:///ha.ka.ba/notes/ours";
    await herm.seat(CANON, { title: page, text: "canon's words" }, { title: `${page}#/part`, text: "canon's part" }, { title: gone, text: "canon's older words" });
    await herm.seat(DAEMON, { title: page, text: "the edit" }, { title: `${page}#/new`, text: "a slot canon lacks" }, { title: note, text: "ours" });
    await herm.composite.storeForBag(DAEMON)!.tombstone(gone, herm.ORIGIN);
    await herm.landed();
    const words = "edited in the herm; canon does not carry this edit yet";
    expect(await r.call("get", { title: page })).toMatchObject({ recipe: "herm", tiddler: { fields: { text: "the edit" } }, note: words });
    expect(await r.call("get", { title: `${page}#/new` })).toMatchObject({ recipe: "herm", tiddler: { fields: { text: "a slot canon lacks" } }, note: words });
    expect(await r.call("get", { title: page, meme: true })).toMatchObject({ recipe: "herm", note: expect.stringContaining(words) });
    const get = canonFromTheHerm(makeTiddlerGetReactor(r.opts));
    expect(await drawnInTheHerm(makeWikiRenderReactor(r.opts), get)({ title: page }, ctx())).toMatchObject({ recipe: "herm", text: expect.stringContaining("the edit") });
    const missing = await r.call("get", { title: gone });
    expect(missing["tiddler"], "a page deleted in the herm").toBeNull();
    expect(JSON.stringify(missing)).not.toContain("older words");
    expect(await r.call("get", { title: note }), "a plain shared note keeps its address").toMatchObject({ tiddler: null, miss: { hermHolds: `herm:${note}` } });
  });

  test("a search answers its own wiki's pages and says what the herm finds by the same words; a listing, the herm's own search and a later page say nothing", async () => {
    await lay(r, "lar:///ha.ka.ba/notes/law", "my note on the law", DAEMON);
    const filter = "[!is[system]search:title[law]sort[title]]";
    const answer = await r.call("get", { filter });
    expect(answer["titles"]).toEqual(["lar:///ha.ka.ba/notes/law"]);
    const held = (await r.call("get", { title: "herm:lar:///", filter }))["total"];
    expect(held).toBeGreaterThan(0);
    expect(answer["note"]).toBe(`the herm finds ${held} by the same words: lares get title=lar://herm/ filter='${filter}'`);
    for (const params of [{ filter: "[title[lar:///ha.ka.ba/notes/law]]" }, { title: "herm:lar:///", filter }, { filter: "[search:title[no-page-anywhere-by-this]]" }]) {
      expect(await r.call("get", params), JSON.stringify(params)).not.toHaveProperty("note");
    }
    r = await callRig({ wikis: { shelf } });
    expect((await r.call("get", { filter }))["note"]).toBe("the herm gave no answer, so canon went unsearched");
  });

  test("a silent herm leaves the miss and says so", async () => {
    r = await callRig({ wikis: { shelf } });
    expect((await r.call("get", { title: LAW }))["miss"].words).toContain("the herm gave no answer, and its canon may hold this");
    await r.seat(DAEMON, { title: "Leaves", text: "x" }, { title: "Moves", text: "x" });
    expect(JSON.stringify(await r.call("get", { title: "Filters" }))).not.toMatch(/herm/);
    for (const mu of [{ mu: "pentacle" }, {}]) {
      expect(await r.call("put", { title: LAW, "tag-add": "mine", ...mu })).toMatchObject({ decision: "put", note: expect.stringContaining("the herm gave no answer") });
      expect(await r.call("delete", { title: "Leaves", ...mu })).toMatchObject({ decision: "removed", note: expect.stringContaining("the herm gave no answer") });
    }
    expect([r.stands(LAW), r.stands("Leaves")]).toEqual([true, false]);
  });

  test("a rename the herm leaves unanswered refuses with nothing landed, by the door or an act; a herm that lacks Relink gives no answer either, and the herm's own rename asks nothing", async () => {
    for (const wikis of [{ shelf }, { shelf, herm }]) {
      r = await callRig({ relink: true, wikis });
      r.table.register("carrier-act", makeCarrierActReactor(r.opts));
      await r.seat(DAEMON, { title: "Moves", text: "x" });
      const words = 'the herm gave no answer, so nobody knows whether canon links "Moves"; ask again';
      for (const mu of [{ mu: "pentacle" }, {}]) expect(await r.call("rename", { title: "Moves", to: "Moved", ...mu })).toMatchObject({ decision: "refused", refusal: "herm-unanswered", why: expect.stringContaining(words) });
      const text = '<$action-setfield $tiddler="First" text="x"/><$action-sendmessage $message="tm-rename-tiddler" from="Moves" to="Moved"/>';
      await expect(runPlan(r.table, { address: "acts/moves", carrier: "acts/moves", surface: "console", params: {}, host: false, act: { title: "acts/moves", text } } as never, ctx())).rejects.toMatchObject({ reason: "act-message-refused", message: expect.stringContaining(words) });
      await r.landed();
      expect([r.stands("Moves"), r.stands("Moved"), r.stands("First")]).toEqual([true, false, false]);
    }
    await herm.seat(DAEMON, { title: "Herm's own", text: "x" });
    expect(await r.call("rename", { title: "herm:lar:///#Herm%27s%20own", to: "herm:lar:///#Herm%27s%20next" })).toMatchObject({ decision: "renamed" });
  });

  test("a herm whose canon still arrives gives a rename no answer, by the door or an act; a put and a delete land and say what it could not count; the manual on its way stops nothing", async () => {
    herm = await rig({ as: "herm linked", relink: true });
    r = await callRig({ relink: true, wikis: { shelf, herm } });
    r.table.register("carrier-act", makeCarrierActReactor(r.opts));
    await r.seat(DAEMON, { title: "Moves", text: "x" }, { title: "Leaves", text: "x" });
    herm.wiki.addTiddler({ title: `${ARRIVING_PREFIX}${CANON}`, list: [LAW] });
    const still = "canon still arrives in the herm, so nobody knows whether ", words = `${still}canon links "Moves"; ask again`;
    expect(await r.call("get", { title: "herm:lar:///", filter: "[title[Moves]]" })).toMatchObject({ arriving: [CANON] });
    for (const mu of [{ mu: "pentacle" }, {}]) {
      expect(await r.call("rename", { title: "Moves", to: "Moved", ...mu })).toMatchObject({ decision: "refused", refusal: "herm-unanswered", why: expect.stringContaining(words) });
      expect(await r.call("put", { title: LAW, text: "mine", ...mu })).toMatchObject({ decision: "put", note: expect.stringContaining(`${still}it holds a page by this name`) });
      expect(await r.call("delete", { title: "Leaves", ...mu })).toMatchObject({ decision: "removed", note: expect.stringContaining("canon still arrives in the herm, so pages there that name this title may go uncounted") });
    }
    const text = '<$action-setfield $tiddler="First" text="x"/><$action-sendmessage $message="tm-rename-tiddler" from="Moves" to="Moved"/>';
    await expect(runPlan(r.table, { address: "acts/moves", carrier: "acts/moves", surface: "console", params: {}, host: false, act: { title: "acts/moves", text } } as never, ctx())).rejects.toMatchObject({ reason: "act-message-refused", message: expect.stringContaining(words) });
    await r.landed();
    expect([r.stands("Moves"), r.stands("Moved"), r.stands("First"), r.text(LAW), r.stands("Leaves")]).toEqual([true, false, false, "mine", false]);
    herm.wiki.deleteTiddler(`${ARRIVING_PREFIX}${CANON}`);
    herm.wiki.addTiddler({ title: `${ARRIVING_PREFIX}${bagUri("tw5-docs")}`, list: ["Filters"] });
    const moved = await r.call("rename", { title: "Moves", to: "Moved" });
    expect(moved).toMatchObject({ decision: "renamed" });
    expect(moved).not.toHaveProperty("note");
  });

  test("a plain title this wiki lacks hears the herm's address for it, never the page, and that address reads", async () => {
    await lay(herm, "Filters", "the manual's page", CANON); await lay(herm, "Filter Operators", "another", CANON);
    for (const [title, at] of [["Filters", "herm:lar:///#Filters"], ["Filter Operators", "herm:lar:///#Filter%20Operators"], ["lar://shelf/#Filters", "herm:lar:///#Filters"]] as const) {
      const answer = await r.call("get", { title });
      expect(answer, title).toMatchObject({ tiddler: null, miss: { hermHolds: at, words: expect.stringContaining(`the herm holds one: ${at}`) } });
      expect((await r.call("get", { title: at }))["tiddler"].fields.title, at).toBe(title.includes("Operators") ? "Filter Operators" : "Filters");
    }
    expect((await r.call("get", { title: "Filterz" }))["miss"].words).not.toContain("herm");
    await lay(r, "Filters", "my own", DAEMON);
    expect(await r.call("get", { title: "Filters" })).toMatchObject({ recipe: "default", tiddler: { fields: { text: "my own" } } });
  });

  test("a put on a title the herm alone holds lands here, dry or live, and names the herm's page; a page that stands here hears nothing", async () => {
    for (const [title, at] of [[LAW, HERMS], ["lar://shelf/ha.ka.ba/lares/api/law", HERMS]] as const) {
      for (const mu of [{ mu: "pentacle" }, {}]) {
        const answer = await r.call("put", { title, "tag-add": "mine", ...mu });
        expect(answer, title).toMatchObject({ decision: "put", created: true, note: expect.stringContaining(`put to ${at}`) });
      }
    }
    expect([r.fields(LAW)!["tags"], shelf.fields(LAW)!["tags"], herm.fields(LAW)!["tags"]]).toEqual(["mine", "mine", undefined]);
    expect(await r.call("put", { title: LAW, "tag-add": "again" })).not.toHaveProperty("note");
    expect(await r.call("put", { title: "Nobody holds this", text: "x" })).not.toHaveProperty("note");
  });

  test("a delete counts the herm's pages that name the title beside this wiki's own, each at its address; a copy stacked here counts once", async () => {
    const GONE = "lar:///ha.ka.ba/notes/gone", OTHER = "lar:///ha.ka.ba/lares/api/other";
    const says = `see [[${GONE}]]`;
    await lay(herm, LAW, says, CANON); await lay(herm, OTHER, says, CANON); await lay(herm, "Manual [page]", says, CANON);
    await lay(r, OTHER, says, CANON);
    await r.seat(DAEMON, { title: GONE, text: "x" }, { title: "Mine", text: says });
    const mentions = { count: 4, named: [OTHER, "Mine"].sort(), herm: ["herm:lar:///#Manual%20%5Bpage%5D", HERMS].sort((a, b) => Number(a.includes("#")) - Number(b.includes("#"))) };
    for (const mu of [{ mu: "pentacle" }, {}]) {
      const answer = await r.call("delete", { title: GONE, ...mu });
      expect({ ...answer["mentions"], named: [...answer["mentions"].named].sort() }).toMatchObject({ ...mentions, herm: expect.arrayContaining(mentions.herm), words: expect.stringContaining(HERMS) });
    }
    await shelf.seat(DAEMON, { title: GONE, text: "x" });
    expect((await r.call("delete", { title: "lar://shelf/ha.ka.ba/notes/gone" }))["mentions"]).toMatchObject({ count: 3, named: [], herm: expect.arrayContaining([HERMS]) });
  });

  test("a delete that finds no copy here names where the page rests: the herm's address for canon, the plugin for a shipped page, and nothing for nobody's", async () => {
    await lay(herm, LAW, "law", CANON);
    const shipped = String(r.wiki.allShadowTitles()[0]), plugin = String(r.wiki.getShadowSource(shipped));
    for (const way of [{}, { way: "kapae", family: "true" }]) {
      expect(await r.call("delete", { title: LAW, ...way })).toMatchObject({ decision: "absent", miss: { hermHolds: HERMS, words: expect.stringContaining(`${HERMS} (a delete there reaches every face in this house)`) } });
      expect(await r.call("delete", { title: shipped, ...way })).toMatchObject({ decision: "absent", miss: { shipped: plugin, words: expect.stringContaining(plugin) } });
      expect(await r.call("delete", { title: "Nobody holds this", ...way })).not.toMatchObject({ miss: { hermHolds: expect.anything() } });
    }
    expect(herm.stands(LAW), "the herm keeps its page").toBe(true);
  });

  test("a rename refuses while canon links the old title, in the herm alone or stacked here; a page that only speaks of it rides the answer", async () => {
    herm = await rig({ as: "herm linked", relink: true });
    r = await callRig({ relink: true, wikis: { shelf, herm } });
    const OLD = "lar:///ha.ka.ba/notes/old", TO = "lar:///ha.ka.ba/notes/new", refused = { decision: "refused", refusal: "rename-referrers-unreachable", unreachable: 1 };
    const link = { title: LAW, type: "text/vnd.tiddlywiki", text: `see [[${OLD}]]` };
    await restIn(herm, CANON, link);
    await r.seat(DAEMON, { title: OLD, text: "x" });
    for (const mu of [{ mu: "pentacle" }, {}]) expect(await r.call("rename", { title: OLD, to: TO, ...mu })).toMatchObject({ ...refused, why: expect.stringContaining(`In the herm: ${HERMS}.`) });
    await restIn(r, CANON, link);
    const stacked = await r.call("rename", { title: OLD, to: TO });
    expect(stacked).toMatchObject(refused);
    expect(stacked["why"]).not.toContain("In the herm");
    expect([r.stands(OLD), r.stands(TO)]).toEqual([true, false]);
    // The herm's own notes are no canon: a rename passes them, and says who still names the title it left.
    const SPOKEN = "lar:///ha.ka.ba/notes/spoken", shared = "lar:///ha.ka.ba/notes/shared";
    await lay(herm, shared, `see [[${SPOKEN}]]`, DAEMON);
    await r.seat(DAEMON, { title: SPOKEN, text: "x" });
    for (const mu of [{ mu: "pentacle" }, {}]) expect(await r.call("rename", { title: SPOKEN, to: TO, ...mu })).toMatchObject({ decision: "renamed", mentions: { count: 1, named: [], herm: [`herm:${shared}`] } });
  });

  test("a rename onto a title the herm alone holds lands here for any asker and names the herm's page; one a layer of this wiki holds waits for a hand", async () => {
    herm = await rig({ as: "herm linked", relink: true });
    r = await callRig({ wikis: { shelf, herm } });
    await lay(herm, LAW, "the law", CANON);
    await r.seat(DAEMON, { title: "Mine", text: "x" }, { title: "Other of mine", text: "x" }, { title: "Third of mine", text: "x" });
    for (const mu of [{ mu: "pentacle" }, {}]) expect(await r.call("rename", { title: "Mine", to: LAW, ...mu })).toMatchObject({ decision: "renamed", note: expect.stringContaining(`put to ${HERMS}`) });
    expect([r.text(LAW), herm.text(LAW)]).toEqual(["x", "the law"]);
    expect((await r.call("rename", { title: "Other of mine", to: "Nobody holds this" }))["note"]).toBeUndefined();
    const HELD = "lar:///ha.ka.ba/lares/api/held";
    await r.seat(CANON, { title: HELD, text: "canon stacked here" });
    await expect(r.call("rename", { title: "Third of mine", to: HELD })).rejects.toMatchObject({ reason: "hand-unattested" });
  });

  test("a rename an act sends meets the herm as the rename door does: one canon links refuses the whole act, dry or live, and one that lands names the herm's page", async () => {
    herm = await rig({ as: "herm linked", relink: true });
    r = await callRig({ relink: true, wikis: { shelf, herm } });
    r.table.register("carrier-act", makeCarrierActReactor(r.opts));
    const OLD = "lar:///ha.ka.ba/notes/old", FREE = "lar:///ha.ka.ba/notes/free", ELSE = "lar:///ha.ka.ba/lares/api/else";
    await restIn(herm, CANON, { title: LAW, type: "text/vnd.tiddlywiki", text: `see [[${OLD}]]` });
    for (const [at, recipe] of [[r, {}], [shelf, { recipe: "shelf" }]] as const) {
      await at.seat(DAEMON, { title: OLD, text: "x" }, { title: FREE, text: "free" });
      const send = (from: string, to: string): string => `<$action-sendmessage $message="tm-rename-tiddler" from="${from}" to="${to}"/>`;
      const act = async (text: string, more: Answer = {}): Promise<Answer> => {
        const answer = await runPlan(r.table, { address: "acts/moves", carrier: "acts/moves", surface: "console", params: recipe, host: false, act: { title: "acts/moves", text }, ...more } as never, ctx());
        await at.landed();
        return answer;
      };
      const first = '<$action-setfield $tiddler="First" text="x"/>';
      for (const more of [{ mu: { carry: "_0" } }, {}]) await expect(act(first + send(FREE, LAW) + send(OLD, ELSE), more)).rejects.toMatchObject({ reason: "act-message-refused", message: expect.stringContaining("rename-referrers-unreachable") });
      expect([at.stands("First"), at.stands(LAW), at.stands(ELSE), at.stands(OLD)]).toEqual([false, false, false, true]);
      expect(await act(first + send(FREE, LAW))).toMatchObject({ decision: "acted", wrote: ["First"], messages: [{ decision: "renamed", note: expect.stringContaining(`put to ${HERMS}`) }] });
      expect(at.text(LAW)).toBe("free");
    }
  });
});

describe.skipIf(wikiSkip)(`another face's realm${skipNote}`, () => {
  const T = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon", THERE = `ahi-nalu:${T}`, GARDEN = `ahi-nalu:lar://garden/${T.slice("lar:///".length)}`;
  let seen: Answer[], left: Answer[], outcome: LeaveAnswer, visits: FaceVisits, own: Record<string, string>;
  let go: (verb: string, params: Record<string, unknown>, leaves?: boolean) => Promise<Answer>;
  /** The house whose herm the call door asks. */
  let house: CallRig;
  beforeEach(async () => {
    const other = await rig({ as: "other face" });
    r = await callRig({ wikis: { herm: await rig({ as: "herm linked", relink: true }) } });
    other.wiki.addTiddler({ title: T, text: "their words" });
    r.wiki.addTiddler({ title: T, text: "my words" });
    seen = []; left = []; own = { mara: "default" }; visits = { self: 0, lit: { "ahi-nalu": 1 }, dark: ["quiet"] };
    // A read carrying `target` answers from that face's wiki, as the cross-face door hands it back.
    const table = new VerbTable(), mine = makeTiddlerGetReactor(r.opts), theirs = makeTiddlerGetReactor(other.opts);
    table.register("tiddler-get", async (args, c) => {
      const { target, recipe, ...rest } = args;
      seen.push(args);
      return target === undefined ? mine(args, c) : { ...(await theirs({ recipe: "default", ...rest }, c)), face: 1, visit: true, ...(recipe ? { wiki: recipe } : {}) };
    });
    for (const verb of ["tiddler-put", "tiddler-delete", "tiddler-rename"]) table.register(verb, r.table.get(verb)!);
    house = r;
    table.register("wiki-filter", (args, c) => house.table.get("wiki-filter")!(args, c));
    for (const [address, seat] of Object.entries(TIDDLER_CALL_SEATS)) table.answer(address, seat);
    go = (verb, params, leaves = true) => makeCallReactor(table, tiddlerCallSource({ ...r.opts, faceRealms: () => own, visits: () => visits,
      ...(leaves ? { leave: async (input) => { left.push(input as never); return outcome; } } : {}) }, () => null))({ verb, params, surface: "cli" }, ctx()) as Promise<Answer>;
  });
  const get = (title: string, more: Record<string, unknown> = {}): Promise<Answer> => go("get", { title, aperture: "arc", ...more });

  test("a read visits it and answers its words under its own address; a face's own realm reads at home", async () => {
    for (const [title, address, target] of [[THERE, THERE, { target: "h1" }], [`lar://ahi-nalu@default/${T.slice(7)}`, THERE, { target: "h1" }], [GARDEN, GARDEN, { target: "h1", recipe: "garden" }]] as const) {
      const read = await get(title);
      expect(read, title).toMatchObject({ face: 1, visit: true, title: T, address, tiddler: { fields: { text: "their words" } }, has: expect.stringContaining(address) });
      expect(seen.at(-1)).toMatchObject(target);
      expect(await get(read["address"])).toEqual(read);
    }
    for (const title of [`mara:${T}`, `lar://mara@default/${T.slice(7)}`]) expect(await get(title), title).toMatchObject({ recipe: "default", address: T, tiddler: { fields: { text: "my words" } } });
    expect(left).toEqual([]);
  });

  test("one that stands dark or unknown refuses by name, and so does a spoken `target`; a face renamed answers under its new name at the next call", async () => {
    for (const [title, more, reason] of [[`quiet:${T}`, {}, "face-not-open"], [`nowhere:${T}`, {}, "address-owner-unknown"], [`lar://stranger@default/${T.slice(7)}`, {}, "address-who-unknown"], [THERE, { target: "h1" }, "param-unknown"], [T, { target: "h1" }, "param-unknown"]] as const) await expect(get(title, more), title).rejects.toMatchObject({ reason });
    own = { iris: "default" };
    await expect(get(`mara:${T}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
    expect(await get(`iris:${T}`)).toMatchObject({ recipe: "default" });
  });

  test("six reads reach another face by the address alone: a vessel's read carries the visit, a terminal's keeps the address whole, and a shut face refuses each", async () => {
    const herm = await rig({ as: "herm" }), at = await callRig({ wikis: { herm } });
    await at.seatCanon(herm, "lar:///engine.wiki.renders", "lar:///engine.wiki.parses", "lar:///engine.meme.projects", "lar:///engine.layer.reads");
    const FACE = "ahi-nalu:lar:///", filter = "[tag[memory]]", asked: Array<[string, Answer]> = [];
    const table = new VerbTable();
    let marked = true;
    for (const verb of ["tiddler-get", "wiki-filter", "wiki-parse", "wiki-status", "wiki-survey"]) table.register(verb, async (args) => { asked.push([verb, args]); return { face: 1, ...(marked ? { visit: true } : {}), recipe: "default", titles: [], layers: [] }; });
    const drawnIn: unknown[] = [];
    table.register("wiki-render", async (args) => { drawnIn.push(args["recipe"]); return { text: "" }; });
    for (const [address, seat] of Object.entries(TIDDLER_CALL_SEATS)) table.answer(address, seat);
    table.answer("lar:///engine.wiki.parses", { verb: "wiki-parse" });
    const call = makeCallReactor(table, tiddlerCallSource({ ...at.opts, faceRealms: () => own, visits: () => visits }, () => null));
    const ask = (args: Record<string, unknown>) => call({ surface: "cli", ...args }, ctx()) as Promise<Answer>;
    for (const [verb, params, reads, heard] of [
      ["lar:///engine.record.reads", { title: THERE }, "tiddler-get", { title: T, target: "h1" }],
      ["lar:///engine.filter.pages", { title: FACE, filter }, "wiki-filter", { filter, target: "h1" }],
      ["lar:///engine.wiki.parses", { title: THERE }, "wiki-parse", { title: T, target: "h1" }],
      ["lar:///engine.wiki.parses", { title: FACE, text: "''x''" }, "wiki-parse", { text: "''x''", target: "h1" }],
      ["lar:///engine.layer.reads", { title: FACE }, "wiki-status", { target: "h1" }],
      ["lar:///engine.layer.reads", { title: "ahi-nalu:lar://garden/" }, "wiki-status", { target: "h1", recipe: "garden" }],
    ] as const) {
      expect(await ask({ verb, params }), `${verb} says whose face it read, which the vessel's door checks before the answer leaves`).toMatchObject({ visit: true, face: 1 });
      expect(asked.at(-1), verb).toEqual([reads, expect.objectContaining(heard)]);
      await expect(ask({ verb, params: { ...params, title: params.title.replace("ahi-nalu", "quiet") } }), verb).rejects.toMatchObject({ reason: "face-not-open" });
      await expect(ask({ verb, params: { ...params, title: params.title.replace("ahi-nalu", "nowhere") } }), verb).rejects.toMatchObject({ reason: expect.stringMatching(/^address-(owner-unknown|out-of-reach)$/) });
      await expect(ask({ verb, params: { ...params, target: "h1" } }), verb).rejects.toMatchObject({ reason: "param-unknown" });
    }
    marked = false;
    await expect(ask({ verb: "lar:///engine.layer.reads", params: { title: FACE } }), "a visit whose answer lost its mark").rejects.toMatchObject({ reason: "visit-face-unknown" });
    expect(new Set(drawnIn), "each page draws at home").toEqual(new Set(["default"]));
    const ran = asked.length;
    for (const [words, params] of [[["wiki", "render"], { title: THERE }], [["wiki", "render"], { title: FACE, text: "x" }], [["meme", "project"], { title: THERE, to: "md" }]] as const) {
      const bound = await ask({ bind: true, words, params });
      expect(bound, words.join(" ")).toMatchObject({ bound: true, params });
      for (const word of ["target", "recipe"]) expect(bound["params"]).not.toHaveProperty(word);
      await expect(ask({ bind: true, words, params: { ...params, title: `quiet:${T}` } })).rejects.toMatchObject({ reason: "face-not-open" });
      await expect(ask({ bind: true, words, params: { ...params, target: "h1" } })).rejects.toMatchObject({ reason: "param-unknown" });
    }
    expect(asked).toHaveLength(ran);
  });

  test("a rename left there refuses while canon in the herm links the title, the herm gives no answer or its canon still arrives, lit or dark, and nothing leaves", async () => {
    const herm = await rig({ as: "herm linked", relink: true }), LAW = "lar:///ha.ka.ba/lares/api/law";
    house = await callRig({ wikis: { herm } });
    outcome = { status: "landed", id: "v1", outcome: "cid" };
    const rename = (title: string): Promise<Answer> => go("rename", { title, to: `${T}-next` });
    const answering = house;
    house = await callRig();
    for (const title of [THERE, `quiet:${T}`]) await expect(rename(title), title).rejects.toMatchObject({ reason: "herm-unanswered", message: expect.stringContaining("ask again") });
    house = answering;
    herm.wiki.addTiddler({ title: `${ARRIVING_PREFIX}${CANON}`, list: [LAW] });
    for (const title of [THERE, `quiet:${T}`]) await expect(rename(title), title).rejects.toMatchObject({ reason: "herm-unanswered", message: expect.stringContaining("canon still arrives in the herm") });
    herm.wiki.deleteTiddler(`${ARRIVING_PREFIX}${CANON}`);
    expect(left).toEqual([]);
    await rename(THERE);
    expect(left.splice(0)).toMatchObject([{ args: { title: T, to: `${T}-next` } }]);
    await restIn(herm, CANON, { title: LAW, type: "text/vnd.tiddlywiki", text: `see [[${T}]]` });
    for (const title of [THERE, `quiet:${T}`]) await expect(rename(title), title).rejects.toMatchObject({ reason: "rename-referrers-unreachable", message: expect.stringContaining(`herm:${LAW}`) });
    expect(left).toEqual([]);
  });

  test("a write leaves its record in that face's own layer, or waits for it to open, or answers its refusal; nothing runs at home", async () => {
    const NEXT = `${T}-next`;
    for (const [verb, params, args, more] of [
      ["put", { text: "left", create: true }, { text: "left", create: true }, {}], ["delete", { base: "sha256-abc" }, { base: "sha256-abc" }, {}], ["rename", { to: NEXT }, { to: NEXT }, { to: NEXT, toAddress: `ahi-nalu:${NEXT}` }], ["rename", { to: `ahi-nalu:${NEXT}` }, { to: NEXT }, { toAddress: `ahi-nalu:${NEXT}` }],
    ] as const) {
      outcome = { status: "landed", id: "v1", outcome: "cid" };
      expect(await go(verb, { title: THERE, ...params }), verb).toMatchObject({ landed: true, id: "v1", address: THERE, face: "ahi-nalu", ...more });
      expect(left.pop()).toMatchObject({ verb: `tiddler-${verb}`, face: "ahi-nalu", ordinal: 1, dark: false, vower: "mara", wiki: null, args: { title: T, ...args } });
      outcome = { status: "owed", id: "v2" };
      expect(await go(verb, { title: `quiet:${T}`, ...params, ...(verb === "rename" ? { to: NEXT } : {}) })).toMatchObject({ owed: true, id: "v2", address: `quiet:${T}` });
      expect(left.pop()).toMatchObject({ face: "quiet", dark: true });
      outcome = { status: "refused", reason: "base-stale", detail: "base-stale: it moved" };
      await expect(go(verb, { title: THERE, ...params })).rejects.toMatchObject({ reason: "base-stale" });
      left.pop();
    }
    outcome = { status: "landed", id: "v3", outcome: "cid" };
    await go("put", { title: GARDEN, text: "x", create: true });
    expect(left.pop()).toMatchObject({ face: "ahi-nalu", wiki: "garden" });
    for (const [title, to] of [[T, `ahi-nalu:${NEXT}`], [THERE, `quiet:${NEXT}`]]) await expect(go("rename", { title, to })).rejects.toMatchObject({ reason: "address-wikis-crossed" });
    await expect(go("put", { title: "ahi-nalu:lar:///ha.ka.ba/wikis/notes", text: "x" })).rejects.toMatchObject({ reason: "wiki-card-derived" });
    await expect(go("put", { title: THERE, text: "x" }, false), "an island with no road to leave by").rejects.toMatchObject({ reason: "cross-face-write-refused" });
    expect([left, r.text(T), r.stands(NEXT)]).toEqual([[], "my words", false]);
  });

  test("a status names whose wiki answered, at the address that reads it again", async () => {
    const address = async (answer: Answer): Promise<unknown> => (await statusByAddress({ tw5: r.engine, faceRealms: () => own, visits: () => visits }, async () => answer)({}, ctx()))["address"];
    expect(await Promise.all([{}, { face: 1, visit: true }, { face: 1, visit: true, wiki: "garden" }, { face: 7, visit: true }].map((more) => address({ recipe: "default", ...more })))).toEqual(["mara:lar:///", "ahi-nalu:lar:///", "ahi-nalu:lar://garden/", undefined]);
  });
});
