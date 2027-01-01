/** A PUT: a write lands once, in the wiki or the bag it names, or refuses by name and moves nothing. */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { verifyBcc } from "@lararium/memetic-frame";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { evaluateMeme, readMeme, wikiMemeSink } from "../src/place-meme.js";
import { CANON, DAEMON, MEME, PERSONAL, SECRET, historyRig, memeText, reader, rig, type Answer, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { doorOver, everywhere } from "./door-rig.js";
import { seatShore } from "../src/island-recipe.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { coveredMsgOf } from "../src/msg-verbs.js";
import { shore, stopShores, workingBag } from "./wiki-shore-rig.js";

let r: Rig;
const A_DATE = expect.stringMatching(/^\d{17}$/);
const A_SLOT = `${MEME}#/a`, B_SLOT = `${MEME}#/b`, TAIL = `${A_SLOT}/$postamble`;
const refuses = (ask: Promise<unknown>, reason: string): Promise<void> => expect(ask).rejects.toMatchObject({ reason });

describe.skipIf(wikiSkip)(`a put on a plain tiddler${skipNote}`, () => {
  beforeEach(async () => { r = await rig(); });

  test("moves the fields it names and no others; the answer names what moved", async () => {
    const before = (await r.get({ title: "Note 03" }))["tiddler"];
    const patched = await r.put({ title: "Note 03", fields: { status: "done" }, tagsAdd: "reviewed [[two words]]", tagsRemove: "memory" });
    expect(patched).toMatchObject({ decision: "put", bag: DAEMON, created: false, textHash: before.textHash });
    expect([...patched["changed"]].sort()).toEqual(["status", "tags"]);
    expect(await r.put({ title: "Note 03", text: "rewritten", unset: "priority absent" })).toMatchObject({ decision: "put" });
    expect(r.fields("Note 03")).toEqual({ title: "Note 03", type: "text/vnd.tiddlywiki", tags: "reviewed [[two words]]", status: "done", text: "rewritten", modified: A_DATE });
    expect(await r.put({ title: "Note 03", fields: { status: "done" } })).toMatchObject({ decision: "noop", changed: [] });
  });

  test("`create` never overwrites a standing record", async () => {
    const made = await r.put({ title: "Room 4", create: true, text: "bed by the window", fields: { todo: "open" } });
    expect(made).toMatchObject({ decision: "put", created: true });
    expect(await r.put({ title: "Room 4", create: true, text: "again" })).toMatchObject({ decision: "exists", hash: made["hash"] });
    expect(r.fields("Room 4")).toEqual({ title: "Room 4", todo: "open", text: "bed by the window", created: A_DATE, modified: A_DATE });
  });

  test("a card's base moves no text by any road; a base no layer holds lands and says so", async () => {
    const card = `card:heads:${"ab".repeat(32)}`;
    for (const move of [{ text: "blind" }, { fields: { text: "blind" } }, { unset: ["text"] }]) {
      await expect(r.put({ title: "Note 04", base: card, ...move })).rejects.toMatchObject({ reason: "base-from-card" });
    }
    expect(r.text("Note 04")).toBe("see [[Note 01]] and note 4");
    expect(await r.put({ title: "Note 04", fields: { status: "seen" }, base: card })).toMatchObject({ decision: "put" });
    expect(await r.put({ title: "Note 04", fields: { status: "done" }, base: `sha256-${"0".repeat(64)}` })).toMatchObject({ decision: "put", note: expect.stringMatching(/names no heads/) });
  });

  test("a stream's bench and breath marks: a ready bench names what lands, and a finished stream owed again sheds its old placement", async () => {
    const stream = "lar:///ha.ka.ba/shrine/spirit/owl/hand.ready.writes", bench = `${stream}#/bench/node/repo`;
    await r.put({ title: bench, fields: { state: "ready", tree: "tree1" } });
    expect(r.fields(bench)).toMatchObject({ build: "landing", staged: "tree1" });
    await refuses(r.put({ title: bench, fields: { state: "ready", build: "0" } }), "bench-marks-required");
    await refuses(r.put({ title: bench, fields: { state: "ready" }, unset: "build" }), "bench-marks-required");
    for (const [breath, place] of [["hum", undefined], ["refused", undefined], ["cut", undefined], ["owed", "live"]] as const) {
      r.wiki.addTiddler({ title: stream, breath, place: "live", "need-shell": "yes" });
      await r.put({ title: stream, fields: { breath: "owed", note: "again" } });
      expect(r.fields(stream), breath).toMatchObject({ breath: "owed", "need-shell": "yes" });
      expect(r.fields(stream)!["place"], breath).toBe(place);
    }
  });
});

describe.skipIf(wikiSkip)(`a put on a meme's family${skipNote}`, () => {
  /** The family's carrier, sealed and a clean noop at its own gate. */
  const carrier = async (): Promise<{ text: string; canonicalHash: string }> => {
    const sink = wikiMemeSink(r.wiki), now = (await readMeme(MEME, sink))!;
    expect(verifyBcc(now.text)).toMatch(/^(ok|head-unbound)$/);
    expect(await evaluateMeme({ uri: MEME, text: now.text, baseHash: now.canonicalHash }, sink)).toMatchObject({ decision: "noop", grade: "clean" });
    return now;
  };
  beforeEach(async () => { r = await rig(); });

  test("a framed carrier founds the family whole and speaks for its own fields; the same bytes again write nothing", async () => {
    for (const beside of [{ fields: { pet: "x" } }, { unset: "catma" }]) await refuses(r.put({ title: MEME, text: memeText(["a"]), ...beside }), "carrier-speaks-whole");
    expect(r.stands(MEME)).toBe(false);
    const founded = await r.put({ title: MEME, text: memeText(["a", "b"]) });
    expect(founded).toMatchObject({ decision: "put", created: true, position: "root", landed: expect.arrayContaining([MEME, A_SLOT, B_SLOT]) });
    const { text, canonicalHash } = await carrier();
    expect([founded["canonicalHash"], canonicalHash]).toEqual([canonicalHash, `sha256:${sha256HexSync(text)}`]);
    expect(await r.put({ title: MEME, text: memeText(["a", "b"]) })).toMatchObject({ decision: "noop", canonicalHash });
  });

  test.each([["page", MEME], ["section", A_SLOT]])("RED a draft of a meme's %s lands whole under its own title and saves again, unfinished words and all; CONTROL: the meme itself stands unmoved", async (_, of) => {
    await r.family("a", "b");
    const stood = (await carrier()).text, title = `Draft of '${of}'`, text = of === MEME ? stood : r.text(of), type = String(r.fields(MEME)!["type"]);
    expect(await r.put({ title, text, fields: { type, "draft.of": of, "draft.title": of } })).toMatchObject({ decision: "put", created: true });
    expect(r.fields(title)).toMatchObject({ text, type, "draft.of": of });
    expect(await r.put({ title, text: `${text}\n<<~ ahu slot=\`#/half` })).toMatchObject({ decision: "put" });
    expect(r.text(title)).toBe(`${text}\n<<~ ahu slot=\`#/half`);
    expect(r.wiki.allTitles().filter((t: string) => t.startsWith(title))).toEqual([title]);
    expect((await carrier()).text).toBe(stood);
  });

  test("a slot's text and field each reseal the carrier and leave its siblings", async () => {
    await r.family("a", "b");
    for (const move of [{ text: "a new body" }, { fields: { text: "a newer body" } }, { fields: { status: "ripe" } }]) {
      expect(await r.put({ title: A_SLOT, ...move })).toMatchObject({ decision: "put", position: "slot", family: MEME });
      expect((await carrier()).text).toContain("body of b");
    }
    expect(r.text(A_SLOT)).toMatch(/a newer body/);
    await refuses(r.put({ title: A_SLOT, fields: { type: "text/plain" } }), "family-carriage-derives");
    await refuses(r.put({ title: `${MEME}#/c`, text: "x" }), "family-joins-by-text");
    expect(r.stands(`${MEME}#/c`)).toBe(false);
  });

  test("a section its page calls and nobody wrote yet takes its first words, whatever fields they carry", async () => {
    await r.family("a");
    const c = `${MEME}#/c`;
    expect(await r.put({ title: MEME, text: `${r.text(MEME)}\n\n<<~ kahea ahu slot=\`${c}\`>>` })).toMatchObject({ decision: "put" });
    expect(r.text(c) ?? null).toBeNull();
    expect(await r.put({ title: c, text: "first words", fields: { type: "text/memetic-wikitext+tiddlywiki", caption: "Third" }, create: true })).toMatchObject({ decision: "put", created: true, position: "slot", family: MEME });
    expect(r.text(c)).toMatch(/first words/);
    expect((await carrier()).text).toMatch(/body of a[\s\S]*first words/);
    await refuses(r.put({ title: `${MEME}#/d`, text: "x" }), "family-joins-by-text");
  });

  test("a slot's new text leaves the words after its child standing", async () => {
    const nested = memeText(["a", "b"]).replace("body of a\n", "body of a\n\n<<~ ahu slot=`#/a/z`>>\n\nbody of z\n\n<<~/ahu>>\n\na tail after the child\n");
    await r.put({ title: MEME, text: nested });
    expect(r.text(TAIL)).toMatch(/a tail after the child/);
    expect(await r.put({ title: A_SLOT, text: "a body with no call" })).toMatchObject({ decision: "put", kept: expect.arrayContaining([`${A_SLOT}/z`]) });
    for (const words of ["a body with no call", "body of z", "a tail after the child", "body of b"]) expect((await carrier()).text).toContain(words);
  });

  test("a slot leaves by name alone: text that omits it keeps it, `cut` drops it, and a cut that names nothing refuses", async () => {
    await r.family("a", "b");
    expect(await r.put({ title: MEME, text: "bare" })).toMatchObject({ decision: "put", kept: [A_SLOT, B_SLOT], tombstoned: [] });
    expect((await carrier()).text).toMatch(/bare[\s\S]*body of a[\s\S]*body of b/);
    for (const [ask, reason] of [[{ title: MEME, cut: ["#/nope"] }, "cut-not-omitted"], [{ title: MEME, cut: ["a"] }, "cut-malformed"], [{ title: "Note 05", cut: ["#/a"] }, "cut-not-omitted"]] as const) await refuses(r.put(ask), reason);
    expect(await r.put({ title: MEME, cut: ["#/a"] })).toMatchObject({ decision: "put", tombstoned: expect.arrayContaining([A_SLOT]) });
    expect((await carrier()).text).not.toContain("body of a");
    expect(await r.put({ title: MEME, text: memeText([]), cut: ["#/b"] })).toMatchObject({ decision: "put", kept: [] });
    expect([r.stands(A_SLOT), r.stands(B_SLOT)]).toEqual([false, false]);
  });

  test("a slot's base reaches no other slot, and a hash of a carrier that moved refuses nothing", async () => {
    await r.family("a", "b");
    const whole = (await carrier()).canonicalHash;
    const base = (await r.get({ title: MEME, meme: true, slot: "#/a" }))["meme"].canonicalHash;
    expect(base).toMatch(/^partial:#\/a:sha256:/);
    await refuses(r.put({ title: B_SLOT, text: "b moved", base }), "base-outside-span");
    await refuses(r.put({ title: A_SLOT, text: "x", base: "partial:no-span" }), "base-outside-span");
    await refuses(r.put({ title: MEME, text: memeText(["a"]), base }), "base-from-partial");
    expect(await r.put({ title: A_SLOT, text: "a moved", base })).toMatchObject({ decision: "put" });
    const newer = (await carrier()).canonicalHash;
    for (const ask of [{ title: A_SLOT, text: "stale", base }, { title: MEME, text: memeText(["a", "b"]), base: whole }]) expect(await r.put(ask)).toMatchObject({ decision: "put", note: expect.stringMatching(/names no heads/) });
    expect((await carrier()).canonicalHash).not.toBe(newer);
  });
});

describe.skipIf(wikiSkip)(`a put into one bag's own store${skipNote}`, () => {
  const BAG = { bag: "daemon", because: "custody" };
  beforeEach(async () => { r = await rig(); });

  test("names why it stands below the wiki, passes the bag's gates, and refuses with nothing landed", async () => {
    for (const because of [undefined, "whim"]) await refuses(r.put({ bag: "daemon", because, title: "x", text: "y" }), "bag-put-unreasoned");
    await expect(r.put({ ...BAG, title: "x", text: "y" }, reader)).rejects.toThrow(/cap-denied: edit/);
    await expect(r.put({ ...BAG, bag: "lararium", title: "x", text: "y" })).rejects.toThrow(/canon-rests-in-git/);
    await refuses(r.put({ ...BAG, bag: "elsewhere", title: "x", text: "y" }), "wiki-layer-unstacked");
    await refuses(r.put({ ...BAG, title: SECRET, text: "y" }), "tiddler-withheld");
    await refuses(r.put({ ...BAG, title: "x", text: "y", fields: { "rendered-from": "lar:///t/road" } }), "rendered-derives");
    expect([await r.layer(DAEMON, "x"), await r.layer(CANON, "x")]).toEqual([null, null]);
  });

  test("reads the wiki's own law over the bag alone: create, noop, a whole text, and a family through its gate", async () => {
    const made = await r.put({ ...BAG, title: "Bag note", text: "one", tagsAdd: "[[two words]]" });
    expect(made).toMatchObject({ decision: "put", bag: DAEMON, because: "custody", created: true });
    expect((await r.get({ bag: "daemon", title: "Bag note" }))["tiddler"].hash).toBe(made["hash"]);
    expect(await r.put({ ...BAG, title: "Bag note", text: "two", create: true })).toMatchObject({ decision: "exists" });
    expect(await r.put({ ...BAG, title: "Bag note", text: "one" })).toMatchObject({ decision: "noop" });
    await r.put({ ...BAG, title: "Bag note", text: "one\nthree" });
    expect(await r.layer(DAEMON, "Bag note")).toBe("one\nthree");
    await r.put({ ...BAG, title: MEME, text: memeText(["a", "b"]) });
    await r.put({ ...BAG, title: A_SLOT, text: "a in the bag" });
    expect(await r.put({ ...BAG, title: MEME, text: memeText(["a", "b"]), base: `sha256:${"0".repeat(64)}` })).toMatchObject({ decision: "put", note: expect.stringMatching(/names no heads/) });
    await r.put({ ...BAG, title: A_SLOT, text: "a in the bag" });
    expect(await r.put({ ...BAG, title: MEME, text: "bare", cut: ["#/b"] })).toMatchObject({ decision: "put", kept: [A_SLOT] });
    const read: Answer = await r.get({ bag: "daemon", title: MEME, meme: true, aperture: "arc" });
    expect(read["meme"].text).toMatch(/bare[\s\S]*a in the bag/);
    expect(read["meme"].text).not.toContain("body of b");
  });
});

describe.skipIf(wikiSkip)(`a put into a layer of the wiki's own${skipNote}`, () => {
  const WORDS = "lar:///t/aside";
  beforeEach(async () => { r = await rig({ personal: true }); });

  test("bag=personal asks no reason: the words land in the private layer alone, read back there, and leave by the same word", async () => {
    await r.seat(DAEMON, { title: WORDS, text: "shared" });
    const put = await r.put({ bag: "personal", title: WORDS, text: "kept close" }, everywhere);
    expect(put, "a private page over a shared one says what it covers").toMatchObject({ decision: "put", bag: PERSONAL, layer: "personal", covers: DAEMON });
    expect(await r.put({ bag: "personal", title: `${WORDS} alone`, text: "nobody shared this", create: true }, everywhere)).not.toHaveProperty("covers");
    expect(await r.put({ bag: DAEMON, because: "genesis", title: WORDS, text: "shared" }, everywhere)).not.toHaveProperty("covers");
    expect(put).not.toHaveProperty("because");
    expect([await r.layer(PERSONAL, WORDS), await r.layer(DAEMON, WORDS)]).toEqual(["kept close", "shared"]);
    expect((await r.get({ bag: "personal", title: WORDS }, everywhere))["tiddler"].fields).toMatchObject({ text: "kept close" });
    expect(await r.del({ bag: "personal", title: WORDS }, everywhere)).toMatchObject({ decision: "removed", bag: PERSONAL });
    expect(await r.layer(DAEMON, WORDS)).toBe("shared");
    expect(await r.layer(PERSONAL, WORDS)).toBeNull();
  });

  test("a private copy begins as the page shows, and a later put with no layer names the layer it lands in", async () => {
    r = await rig({ personal: true, shore: true });
    await r.seat(DAEMON, { title: WORDS, text: "shared", caption: "ours" });
    expect(await r.put({ bag: "personal", title: WORDS, fields: { status: "mine" } }, everywhere)).toMatchObject({ decision: "put", covers: DAEMON });
    expect((await r.get({ title: WORDS }, everywhere))["tiddler"].fields, "one field never blanks the page").toMatchObject({ text: "shared", caption: "ours", status: "mine" });
    expect(await r.put({ title: WORDS, text: "finished" }, everywhere)).toMatchObject({ decision: "put", bag: PERSONAL });
    expect([await r.layer(PERSONAL, WORDS), await r.layer(DAEMON, WORDS)]).toEqual(["finished", "shared"]);
  });

  test("a realm renamed by its caption keeps its tags and its proof", async () => {
    r = await rig({ personal: true, shore: true });
    const title = "$:/lares/names/id-abcdefghijklmnopqrstuvwxyz", page = { title, names: "realm", caption: "work", seed: "s1", "found-by": "id-f", tags: "$:/lares/names/id-g [[my own]]", text: "" };
    await r.seat(PERSONAL, page);
    expect(await r.put({ recipe: "default", bag: "personal", title, fields: { caption: "atelier" } }, everywhere)).toMatchObject({ decision: "put" });
    const held = (await r.get({ bag: "personal", title }, everywhere))["tiddler"].fields as Record<string, unknown>;
    expect(held).toMatchObject({ names: "realm", caption: "atelier", seed: "s1", "found-by": "id-f" }); expect([held["tags"]].flat().join(" ")).toMatch(/id-g.*my own/);
  });

  test("a daemon wiki still waiting for its private layer says so, and nothing lands", async () => {
    r = await rig();
    await refuses(r.put({ bag: "personal", title: WORDS, text: "x" }, everywhere), "wiki-layer-unstacked");
    (r.opts as { recipeOf?: unknown }).recipeOf = async () => ({ tiddler: { title: "lar:///ha.ka.ba/recipes/daemon" } });
    await refuses(r.put({ bag: "personal", title: WORDS, text: "x" }, everywhere), "layer-unlaid");
  });

  test("the gates still stand: a reader lands nothing, an unread word names the layers, and temp answers that no door reaches it", async () => {
    await expect(r.put({ bag: "personal", title: WORDS, text: "x" }, reader)).rejects.toThrow(/cap-denied: edit/);
    await expect(r.put({ bag: "private", title: WORDS, text: "x" })).rejects.toThrow(/wiki-layer-unstacked.*bag=personal, bag=working/);
    const TEMP = "lar:///ha.ka.ba/wikis/daemon/temp";
    r.composite.addLayer({ bagId: TEMP, store: new MemoryTiddlerStore(TEMP), writable: true, defaultWritable: false });
    await refuses(r.put({ bag: TEMP, title: WORDS, text: "x" }), "layer-in-one-engine");
    await refuses(r.put({ bag: "personal", because: "whim", title: WORDS, text: "x" }), "bag-put-unreasoned");
    await expect(r.put({ bag: "daemon", title: WORDS, text: "x" })).rejects.toThrow(/bag-put-unreasoned.*carriage\.bag\.moves/);
    expect(await r.layer(PERSONAL, WORDS)).toBeNull();
  });
});

describe("a put at an older version", () => {
  const title = "lar:///t/page";

  test("moves only what its hand wrote: newer words stand, and a field sent back unchanged writes nothing", async () => {
    const h = await historyRig();
    const base = (await h.put({ title, text: "read", fields: { a: "1" }, create: true }))["base"];
    await h.put({ title, text: "the newer words" });
    expect(await h.put({ title, text: "read", fields: { b: "2" }, base })).toMatchObject({ decision: "put", changed: ["b"] });
    expect((await h.store.get(title))?.tiddler).toMatchObject({ text: "the newer words", a: "1", b: "2" });
    expect(await h.put({ title, fields: { c: "3" }, base }), "a field alone names itself, never the words that moved since").toMatchObject({ decision: "put", changed: ["c"] });
    const settled = h.heads();
    expect(await h.put({ title, fields: { a: "1" }, base })).toMatchObject({ decision: "noop", changed: [] });
    expect(h.heads()).toBe(settled);
  });

  test("that crosses another hand's words names whose, and the read that shows them; a write that crosses none says nothing", async () => {
    const h = await historyRig({ engine: (await rig()).engine });
    const first = await h.put({ title, text: "read", fields: { tags: "a" }, create: true }), base = first["base"];
    const met = await h.put({ title, text: "theirs", fields: { modifier: "mara" }, base });
    for (const uncrossed of [first, met, await h.put({ title, fields: { b: "2", tags: "a c" }, base })]) expect(uncrossed).not.toHaveProperty("covered");
    const crossed = await h.put({ title, text: "mine", base });
    expect(crossed).toMatchObject({ decision: "put", covered: { named: [{ title, by: "mara" }], words: expect.stringMatching(/(your text reads live, and mara's rests whole as the draft "Draft of 'lar:\/\/\/t\/page' by mara\b.*whoever reads that layer may open it.*lares get .* at=heads:|mara's text reads live, and yours rests whole as the draft "Draft of 'lar:\/\/\/t\/page'.*whoever reads that layer may open it)/) } });
    expect((await h.get({ title, at: crossed["covered"].at }))["tiddler"].fields.text).toBe("theirs");
  });

  test("that names no copy it started from lands, and says how many lines it covered, whose, and the read that shows them", async () => {
    const h = await historyRig({ engine: (await rig()).engine });
    const page = await h.put({ title, text: "one\ntwo", create: true });
    const fresh = await h.put({ title, text: "one\ntwo\na new line\nand another", fields: { modifier: "mara" }, base: page["base"] });
    // The later save comes from a copy read before the new lines, and names none.
    const late = await h.put({ title, text: "one\ntwo\nmine" });
    expect(late).toMatchObject({ decision: "put", covered: { named: [{ title, by: "mara" }], at: fresh["base"], words: expect.stringMatching(/^covers 2 lines that stood here, .*lares get .* at=heads:/) } });
    expect((await h.get({ title, at: late["covered"].at }))["tiddler"].fields.text).toContain("a new line");
    // A line added covers nothing, a field patch reads no text, and a base that names the page's own moment stays silent.
    for (const silent of [{ text: "one\ntwo\nmine\nmore" }, { fields: { color: "red" } }]) expect(await h.put({ title, ...silent })).not.toHaveProperty("covered");
    expect(await h.put({ title, text: "all new", base: (await h.get({ title }))["tiddler"].base })).not.toHaveProperty("covered");
    // A hash names no moment, so it reads as no base.
    expect(await h.put({ title, text: "newer", base: `sha256-${"0".repeat(64)}` })).toMatchObject({ note: expect.any(String), covered: { words: expect.stringMatching(/^covers 1 line /) } });
    // A line said twice stands twice: a save that keeps one of them covers the other.
    await h.put({ title, text: "- salt\nbread\n- salt", base: (await h.get({ title }))["tiddler"].base });
    expect(await h.put({ title, text: "- salt\nbread" })).toMatchObject({ covered: { words: expect.stringMatching(/^covers 1 line /) } });
    expect(await h.put({ title, text: "bread\n- salt" })).not.toHaveProperty("covered");
  });

  test("left by another face tells the page's owner once their words stepped down, and stays silent where they read live or the same hand wrote them", async () => {
    const h = await historyRig(), msg = (answer: Answer): Record<string, unknown> | null => coveredMsgOf("steward", "mara", title, answer["covered"]);
    const base = (await h.put({ title, text: "read", create: true, leftBy: "steward" }))["base"];
    await h.put({ title, text: "the owner's newer words" });
    // Within one document the later write reads live, so the owner's words step down here.
    const crossed = await h.put({ title, text: "late", base, leftBy: "steward" }), told = msg(crossed);
    expect(crossed["covered"]).toMatchObject({ stepped: true, named: [{ title, by: "another hand" }] });
    expect(told, "an owner who names no modifier still hears").toMatchObject({ stream: "steward", to: "mara", note: expect.stringMatching(/saved over by steward.*rest whole as a draft: lares get title="Draft of 'lar:\/\/\/t\/page' by .*"; the page as it stood: lares get title="lar:\/\/\/t\/page" at=heads:/) });
    expect(String(told!["note"])).not.toMatch(/delete/);
    expect(coveredMsgOf("steward", "mara", title, { ...crossed["covered"], stepped: false }), "words that still read live ring nobody").toBeNull();
    const own = await historyRig(), read = (await own.put({ title, text: "read", create: true }))["base"];
    await own.put({ title, text: "the visitor's first", base: read, leftBy: "steward" });
    const second = await own.put({ title, text: "the visitor's second", base: read, leftBy: "steward" });
    expect(second["covered"]).toMatchObject({ stepped: true, named: [{ by: "another hand" }] });
  });

  test("a visitor who saves twice over their own words hears their own name, and rings nobody; another writer's key reads short", async () => {
    const steward = { leftBy: "steward", leftAs: "123456789abc" }, h = await historyRig({ bag: "lar:///ha.ka.ba/wikis/daemon/working" });
    const base = (await h.put({ title, text: "read", create: true }))["base"];
    const first = (await h.put({ title, text: "the visitor's first", base, ...steward }))["base"];
    const second = await h.put({ title, text: "the visitor's second", base, ...steward });
    expect(second["covered"]).toMatchObject({ stepped: true, named: [{ by: "steward" }] });
    expect(coveredMsgOf("steward", "mara", title, second["covered"])).toBeNull();
    await h.put({ title, text: "a referee's words", base: first, leftBy: "referee", leftAs: "abcdefabcdef" });
    expect((await h.put({ title, text: "late", base: first, ...steward }))["covered"]).toMatchObject({ named: [{ by: "abcdefab" }] });
  });

  test("a faceless save drops the visitor's name; an explicit name stands and an unmoved save writes nothing", async () => {
    const h = await historyRig({ engine: (await rig()).engine }), name = async (t: string): Promise<unknown> => ((await h.store.get(t))?.tiddler as Record<string, unknown> | undefined)?.["modifier"];
    await h.put({ title, text: "read", create: true });
    await h.put({ title, text: "left here", leftBy: "steward" });
    expect(await name(title)).toBeUndefined();
    const settled = h.heads();
    expect(await h.put({ title, text: "left here" })).toMatchObject({ decision: "noop" });
    expect([await name(title), h.heads()]).toEqual([undefined, settled]);
    expect(await h.put({ title, text: "mine again" })).toMatchObject({ decision: "put", changed: ["text"] });
    expect(await name(title)).toBeUndefined();
    await h.put({ title, text: "signed", fields: { modifier: "mara" } });
    expect(await name(title)).toBe("mara");
    await h.put({ title: MEME, text: memeText(["a", "b"]) });
    await h.put({ title: A_SLOT, text: "a left here", leftBy: "steward" });
    expect(await name(A_SLOT)).toBeUndefined();
    await h.put({ title: A_SLOT, text: "a mine again" });
    expect([await name(A_SLOT), (await h.held(A_SLOT))?.["text"]]).toEqual([undefined, "a mine again"]);
  });

  test("a structured page merges section by section: only a section both hands moved leaves a draft", async () => {
    const h = await historyRig({ engine: (await rig()).engine }), page = (a: string, b: string): string => memeText(["a", "b"], (s) => s === "a" ? a : b);
    const read = async (more: Record<string, unknown> = {}): Promise<string> => (await h.get({ title: MEME, meme: true, ...more }))["meme"].base;
    const held = async (t: string): Promise<string> => String((await h.held(t))?.text ?? "");
    const drafts = async (): Promise<string[]> => (await h.store.listVisible()).filter((t) => t.startsWith("Draft of"));
    await h.put({ title: MEME, text: page("a one", "b one") });
    let base = await read({ slot: "#/a" });
    expect(base).toBe(`partial:#/a:heads:${h.heads()}`);
    await h.put({ title: B_SLOT, text: "! b\n\nb moved" });
    expect(await h.put({ title: A_SLOT, text: "a moved", base })).not.toHaveProperty("covered");
    expect([await held(A_SLOT), await held(B_SLOT), await drafts()]).toEqual(["a moved", "! b\n\nb moved", []]);
    base = await read({ aperture: "arc" });
    await h.put({ title: B_SLOT, text: "b again" });
    expect(await h.put({ title: MEME, text: page("a whole", "b moved"), base })).toMatchObject({ decision: "put" });
    expect(await held(A_SLOT)).toContain("a whole");
    expect([await held(B_SLOT), await drafts()]).toEqual(["b again", []]);
    base = await read({ aperture: "arc" });
    const met: string[] = [];
    h.store.onParallelDrafts?.((change) => { for (const d of change.drafts) met.push(`${String(d.tiddler["draft.of"])}: ${String(d.tiddler.text)}`); });
    await h.put({ title: A_SLOT, text: "the first hand" });
    expect(await h.put({ title: A_SLOT, text: "the later hand", base })).toMatchObject({ decision: "put", covered: { named: [{ title: A_SLOT }] } });
    expect([await held(A_SLOT), ...met].join(" | ")).toMatch(/the first hand/);
    expect([await held(A_SLOT), ...met].join(" | ")).toMatch(/the later hand/);
  });

  test("a leave lands once by its own mark, whatever landed since: no page overwritten", async () => {
    const h = await historyRig({ lane: true });
    const base = (await h.put({ title, text: "read", create: true }))["base"];
    const left = [{ title, text: "first", base, leftId: "1" }, { title, text: "second", base, leftId: "2" }, { title: `${title}/new`, create: true, text: "made", leftId: "4" }, { title: A_SLOT, text: "tail", leftId: "5" }];
    await h.put({ title, text: "moved" });
    await h.put({ title: MEME, text: memeText(["a"]) });
    for (const leave of left) expect(await h.put({ ...leave, leftBy: "steward" })).toMatchObject({ decision: "put" });
    await h.put({ title, text: "newest" });
    const settled = h.heads();
    for (const leave of left) expect(await h.put({ ...leave, leftBy: "steward" })).toMatchObject({ decision: "noop", already: `votum:${leave.leftId}` });
    expect(h.heads()).toBe(settled);
    expect(await h.held(title)).toEqual({ text: "newest", deleted: false });
  });
});

describe.skipIf(wikiSkip)(`a put on a draft${skipNote}`, () => {
  test("lands at the version its hand read, beside its page: a later hand's field stands beside the words", async () => {
    const s = await shore({ working: [{ title: "Page", text: "old" }] });
    seatShore(s.engine, s.adaptor);
    try {
      const draft = await s.draftOf("Page", "first words"), door = doorOver({ composite: s.composite, tw5: s.engine } as never);
      const base = (await door.get({ title: draft }, everywhere))["tiddler"].base;
      expect(base).toMatch(/^heads:/);
      s.type(draft, { caption: "a later hand" }); await s.rest();
      const put = await door.put({ title: draft, text: "second words", base }, everywhere);
      expect(put).toMatchObject({ decision: "put", bag: workingBag });
      expect(put["note"]).toBeUndefined();
      await s.rest();
      expect([s.held("working", draft), s.fields(draft)["caption"]]).toEqual(["second words", "a later hand"]);
    } finally { await stopShores(); }
  });
});

describe.skipIf(wikiSkip)(`two hands on one canon page${skipNote}`, () => {
  afterEach(stopShores);
  /** The canon page stands in a layer no write enters; each hand reads it whole, then both save in the wiki's own layer. */
  const stand = async (canon: Record<string, string>[]) => {
    const s = await shore({ canon: canon as never });
    seatShore(s.engine, s.adaptor);
    const door = doorOver({ composite: s.composite, tw5: s.engine } as never);
    return { s, get: (ask: Answer) => door.get(ask, everywhere) as Promise<Answer>, put: async (ask: Answer) => { const put = await door.put(ask, everywhere) as Answer; await s.rest(); return put; } };
  };
  /** The family as canon stores it: the records the house's own split makes of the framed page. */
  const canonMeme = async (): Promise<Record<string, string>[]> => {
    const { s, put } = await stand([]);
    await put({ title: MEME, text: memeText(["a", "b"]) });
    const held = Object.values(s.doc(workingBag).tiddlers).map((one) => { const { created: _c, modified: _m, ...fields } = one.tiddler as Record<string, string>; return fields; });
    await stopShores();
    return held;
  };
  const words = (s: Awaited<ReturnType<typeof shore>>, title: string): string[] =>
    s.engine.wiki.allTitles().filter((name: string) => name === title || s.fields(name)["draft.of"] === title).map((name: string) => s.fields(name)["text"] as string).sort();

  test("a plain page keeps both hands' words, and the fields nobody touched", async () => {
    const { s, get, put } = await stand([{ title: "Page", text: "canon", caption: "a caption" }]);
    const base = (await get({ title: "Page", aperture: "arc" }))["tiddler"].base;
    expect(base).toMatch(/^heads:/);
    expect(await put({ title: "Page", text: "one hand", base })).toMatchObject({ decision: "put", changed: ["text"] });
    const second = await put({ title: "Page", text: "another hand", base });
    expect(second).toMatchObject({ decision: "put", covered: expect.anything() });
    expect(second["note"]).toBeUndefined();
    expect(words(s, "Page")).toEqual(["another hand", "one hand"]);
    expect(s.fields("Page")["caption"]).toBe("a caption");
  });

  test("a meme keeps a section each hand moved, and both sets of words where they moved the same one", async () => {
    const { s, get, put } = await stand(await canonMeme());
    const meme = (await get({ title: MEME, meme: true, aperture: "arc" }))["meme"];
    expect(meme.base).toMatch(/^heads:/);
    expect(await put({ title: A_SLOT, fields: { caption: "one hand" }, base: meme.base })).toMatchObject({ decision: "put" });
    expect(await put({ title: B_SLOT, text: "another hand", base: meme.base })).toMatchObject({ decision: "put" });
    expect([s.fields(A_SLOT)["caption"], s.fields(B_SLOT)["text"]]).toEqual(["one hand", expect.stringMatching(/another hand/)]);
    expect(s.held("working", MEME)).toBeNull();
    expect(await put({ title: B_SLOT, text: "a third hand", base: meme.base })).toMatchObject({ decision: "put", covered: expect.anything() });
    expect(words(s, B_SLOT).map((text) => text.trim())).toEqual(["a third hand", "another hand"]);
    // The whole carrier from the same read: the sections this hand never moved keep the words that stand.
    expect(await put({ title: MEME, text: meme.text.replace("body of a", "a fourth hand"), base: meme.base })).toMatchObject({ decision: "put" });
    expect(words(s, B_SLOT)).toHaveLength(2);
    // Two first edits of one canon section share no copy in this layer: what one alone said joins the page, and words both said wait beside it.
    const copies = s.engine.wiki.allTitles().filter((name: string) => name === A_SLOT || s.fields(name)["draft.of"] === A_SLOT).map((name: string) => s.fields(name));
    expect(s.fields(A_SLOT)["caption"]).toBe("one hand");
    expect(copies.filter((f) => String(f["text"]).includes("a fourth hand"))).toHaveLength(1);
  });

  test("a section read and put back carries its fields as fields, however often a hand adds a line", async () => {
    const { s, get, put } = await stand([]);
    await put({ title: MEME, text: memeText(["a", "b"]) });
    await put({ title: A_SLOT, fields: { caption: "said once" } });
    const read = async (): Promise<{ body: string; base: string }> => {
      const { slotText, base } = (await get({ title: MEME, slot: "#/a", meme: true, aperture: "arc" }))["meme"];
      return { body: slotText.split("\n").slice(1).join("\n").replace(/<<~\/ahu>>\s*$/, ""), base };
    };
    for (const line of ["one line", "another line"]) {
      const { body, base } = await read();
      expect(body).toContain("toml meta");
      const landed = await put({ title: A_SLOT, text: `${body.trim()}\n${line}`, base });
      expect(landed).toMatchObject({ decision: "put", base: expect.stringMatching(/^heads:/) });
      expect(landed["covered"]).toBeUndefined();
    }
    expect(s.fields(A_SLOT)["text"]).toMatch(/one line\nanother line/);
    expect(s.fields(A_SLOT)["text"]).not.toContain("toml meta");
    // Words put back as they stand move nothing, and the answer still names where the next write begins.
    const same = await read();
    expect(await put({ title: A_SLOT, text: same.body.trim(), base: same.base })).toMatchObject({ decision: "noop", base: expect.stringMatching(/^heads:/) });
    // A field the hand changed in the fence moves; fences of stamps already sitting in the words leave with the next save.
    const { body, base } = await read();
    const stamp = '```toml meta\nmodified = "20261227000000000"\n```\n\n';
    await put({ title: A_SLOT, text: body.trim().replace("said once", "said anew").replace("one line", "a first line").replace(/(```\n)/, `$1\n${stamp}${stamp}`), base });
    expect(s.fields(A_SLOT)).toMatchObject({ caption: "said anew", text: expect.stringMatching(/a first line/) });
    expect(s.fields(A_SLOT)["text"]).not.toContain("toml meta");
  });

  test("a hash of the words names no beginning: the save lands and says so", async () => {
    const { get, put } = await stand(await canonMeme());
    const { canonicalHash } = (await get({ title: MEME, meme: true, aperture: "arc" }))["meme"];
    await put({ title: MEME, fields: { caption: "moved" } });
    expect(await put({ title: MEME, fields: { caption: "again" }, base: canonicalHash })).toMatchObject({ decision: "put", note: expect.stringMatching(/names no heads/) });
  });
});

describe.skipIf(wikiSkip)(`a put of a stream that owes a wake${skipNote}`, () => {
  const STREAM = "lar:///ha.ka.ba/shrine/spirit/reader/a.b.c";
  const owed = (more: Record<string, unknown> = {}): Promise<Answer> => r.put({ title: STREAM, text: "read these", create: true, fields: { breath: "owed" }, ...more });
  beforeEach(async () => { r = await rig(); });

  test("lands, and says so where this wiki places no work, naming the herm", async () => {
    expect(await owed()).toMatchObject({ decision: "put", note: expect.stringContaining("lar://herm/ha.ka.ba/shrine/spirit/reader/a.b.c") });
    r.wiki.addTiddler({ title: KILO_POINTER, passes: "aftermath" });
    expect(await owed({ create: false, text: "again" })).toMatchObject({ decision: "put", note: expect.stringContaining("nobody places work") });
  });

  test("CONTROL: a wiki whose pointer names placement, and a stream that owes nothing, hear no note", async () => {
    expect((await owed({ fields: { breath: "om" } }))["note"]).toBeUndefined();
    r.wiki.addTiddler({ title: KILO_POINTER, passes: "placement talos" });
    expect((await owed({ create: false, text: "again" }))["note"]).toBeUndefined();
  });
});
