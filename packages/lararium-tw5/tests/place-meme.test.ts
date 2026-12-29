/**
 * PLACE A MEME — one function, every skin.
 *
 * A meme arrives as TEXT (a PUT body, an MCP argument, a CLI stdin) and lands as its records: the
 * root and its ahu children, stale children tombstoned, the three-way gate deciding. The plain
 * TW5 server route and the island's INGEST verb both call this one function through a sink; the
 * tests here drive it over an in-memory sink so the placement law reads without a wiki beneath it.
 */
import { describe, test, expect } from "vitest";
import {
  placeMeme, wikiMemeSink, removeMeme, listMemes, readMeme, stageMemeTitle, STAGE_MEME_PREFIX,
  STAGE_PATH_SHAPE_CODE, type MemeSink,
} from "../src/place-meme.js";
import type { TiddlerFields } from "../src/deserializer.js";

const URI = "lar:///t/x";

const meme = (slots: readonly string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n` +
  `<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n` +
  slots.map((s) => `<<~ ahu slot=\`#/${s}\`>>\n\n! ${s}\n\n<<~/ahu>>\n`).join("\n") +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

/** An in-memory sink: the smallest thing that holds tiddlers by title. */
function memorySink(): MemeSink & { store: Map<string, TiddlerFields> } {
  const store = new Map<string, TiddlerFields>();
  return {
    store,
    titles: () => [...store.keys()],
    read: (t) => store.get(t),
    land: (f) => { store.set(String(f.title), f); },
    tombstone: (t) => { store.delete(t); },
  };
}

describe("★ placeMeme lands a meme from text alone ★", () => {
  test("a fresh meme adopts: the root and every ahu child land", async () => {
    const sink = memorySink();
    const r = await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    expect(r.decision).toBe("ingest");
    expect([...r.landed].sort()).toEqual([URI, `${URI}#/a`, `${URI}#/b`]);
    expect(r.tombstoned).toEqual([]);
    expect(sink.store.has(`${URI}#/b`)).toBe(true);
  });

  test("a copy takes the address it arrives at, sections and all, and a standing page refuses a stranger's title by both names", async () => {
    const sink = memorySink(), COPY = "lar:///t/y", text = meme(["a", "b"]);
    await placeMeme({ uri: URI, text }, sink);
    const before = JSON.stringify([...sink.store]);
    const r = await placeMeme({ uri: COPY, text, unattended: true }, sink);
    expect([r.decision, [...r.landed].sort()]).toEqual(["ingest", [COPY, `${COPY}#/a`, `${COPY}#/b`]]);
    expect(sink.store.get(COPY)).toMatchObject({ "uri-path": "t/y" });
    expect(JSON.stringify([...sink.store.values()].filter((f) => String(f.title).startsWith(COPY)))).not.toContain(URI);
    expect(JSON.stringify([...sink.store].filter(([title]) => title.startsWith(URI)))).toBe(before);
    // The page stands and the file still says the title it came from: a second reader finds every word already held.
    expect((await placeMeme({ uri: COPY, text }, sink)).decision).toBe("noop");
    const over = await placeMeme({ uri: COPY, text: text.replace("! a", "! a, edited") }, sink);
    expect(over.decision).toBe("refuse");
    expect(over.warnings.join()).toContain(`the title inside names ${URI}`);
  });

  test("a changed slot lands alone", async () => {
    const sink = memorySink(), lands: string[] = [];
    await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    const r = await placeMeme({ uri: URI, text: meme(["a", "b"]).replace("! b", "! b, edited") }, { ...sink, land: (f) => { lands.push(String(f.title)); return sink.land(f); } });
    expect(r.decision).toBe("ingest");
    expect(lands).toEqual([`${URI}#/b`]);
  });

  test("a default caller against a hung first write is answered `owed` at the pace; the write stays queued and lands on release", async () => {
    const sink = memorySink();
    const root = URI;
    let release!: () => void;
    const hung = placeMeme({ uri: root, text: meme(["a"]), vet: () => new Promise<void>((resolve) => { release = resolve; }) }, sink);
    const notes: string[] = [];
    // No signal passed: the door still hears the held note, and the pace only times the answer.
    const answer = await placeMeme({ uri: root, text: meme(["a", "b"]), heldNoticeMs: 20, onHeld: (n) => notes.push(n) }, sink);
    if (answer.decision !== "owed") throw new Error(`expected owed, read ${answer.decision}`);
    expect(answer.root).toBe(root);
    expect(answer.reason).toBe("the family's turn is held; the write stays owed");
    expect(notes).toEqual([answer.reason]);
    expect(sink.store.has(`${root}#/b`)).toBe(false);
    // A third write queues behind the owed one rather than skipping it.
    const third = placeMeme({ uri: root, text: meme(["a", "b", "c"]), holdAnswer: true }, sink);
    release();
    expect((await hung).decision).toBe("ingest");
    expect((await answer.settled)!.decision).toBe("ingest");
    expect((await third).decision).toBe("ingest");
    expect(sink.store.has(`${root}#/b`)).toBe(true);
    expect(sink.store.has(`${root}#/c`)).toBe(true);
  });

  test("a clock skewed far changes nothing: the pace never reached, the second write waits and lands with its own receipt", async () => {
    const sink = memorySink();
    let release!: () => void;
    const hung = placeMeme({ uri: URI, text: meme(["a"]), vet: () => new Promise<void>((resolve) => { release = resolve; }) }, sink);
    const second = placeMeme({ uri: URI, text: meme(["a", "b"]), heldNoticeMs: 2 ** 30 }, sink);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(sink.store.has(`${URI}#/b`)).toBe(false);
    release();
    await hung;
    expect((await second).decision).toBe("ingest");
    expect(sink.store.has(`${URI}#/b`)).toBe(true);
  });

  test("a caller that holds its answer (`holdAnswer`) waits for the settle and never hears owed", async () => {
    const sink = memorySink();
    let release!: () => void;
    const hung = placeMeme({ uri: URI, text: meme(["a"]), vet: () => new Promise<void>((resolve) => { release = resolve; }) }, sink);
    const held = placeMeme({ uri: URI, text: meme(["a", "b"]), heldNoticeMs: 10, holdAnswer: true }, sink);
    await new Promise((resolve) => setTimeout(resolve, 50));
    release();
    await hung;
    expect((await held).decision).toBe("ingest");
  });

  test("an interrupt ends a held wait by name and moves nothing; the root stays held behind the first turn", async () => {
    const sink = memorySink();
    const root = URI;
    let release!: () => void;
    const hung = placeMeme({ uri: root, text: meme(["a"]), vet: () => new Promise<void>((resolve) => { release = resolve; }) }, sink);
    const stop = new AbortController();
    const second = placeMeme({ uri: root, text: meme(["b"]), signal: stop.signal }, sink);
    stop.abort();
    await expect(second).rejects.toMatchObject({ name: "VerbRefusal", reason: "family-turn-interrupted" });
    expect(sink.store.has(`${root}#/b`)).toBe(false);
    const third = placeMeme({ uri: root, text: meme(["a", "c"]) }, sink);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(sink.store.has(`${root}#/c`)).toBe(false);
    release();
    expect((await hung).decision).toBe("ingest");
    expect((await third).decision).toBe("ingest");
    expect(sink.store.has(`${root}#/c`)).toBe(true);
  });

  test("a first write that refuses by name hands the root on: the second reads the sink as it stands and lands", async () => {
    const sink = memorySink();
    const first = placeMeme({ uri: URI, text: meme(["a"]), vet: () => { throw Object.assign(new Error("wall"), { name: "VerbRefusal", reason: "door-wall" }); } }, sink);
    const second = placeMeme({ uri: URI, text: meme(["b"]) }, sink);
    await expect(first).rejects.toMatchObject({ reason: "door-wall" });
    expect((await second).decision).toBe("ingest");
    expect(sink.store.has(`${URI}#/b`)).toBe(true);
  });

  test("the same text again reads canonical-equivalent: a noop, nothing moves", async () => {
    const sink = memorySink();
    await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    const r = await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    expect(r.decision).toBe("noop");
    expect(sink.store.size).toBe(2);
  });

  test("★ a slot the new text drops gets tombstoned; a slot it adds gets born ★", async () => {
    const sink = memorySink();
    await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    const r = await placeMeme({ uri: URI, text: meme(["a", "c"]) }, sink);
    expect(r.decision).toBe("ingest");
    expect(r.tombstoned).toEqual([`${URI}#/b`]);
    expect(sink.store.has(`${URI}#/b`)).toBe(false);
    expect(sink.store.has(`${URI}#/c`)).toBe(true);
  });

  test("★ a stale base hash surfaces a CONFLICT and lands nothing ★", async () => {
    const sink = memorySink();
    const first = await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    // A second writer moves the records past the base the first writer read.
    await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    const r = await placeMeme({ uri: URI, text: meme(["a", "z"]), baseHash: first.canonicalHash! }, sink);
    expect(r.decision).toBe("conflict");
    expect(sink.store.has(`${URI}#/z`)).toBe(false);
    expect(sink.store.has(`${URI}#/b`)).toBe(true);
  });

  test("a current base hash lets the write through", async () => {
    const sink = memorySink();
    const first = await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    const r = await placeMeme({ uri: URI, text: meme(["a", "z"]), baseHash: first.canonicalHash! }, sink);
    expect(r.decision).toBe("ingest");
    expect(sink.store.has(`${URI}#/z`)).toBe(true);
  });

  test("CONTROL: content stranded past ETX refuses, and the sink stays untouched", async () => {
    const sink = memorySink();
    const stranded = meme(["a"]).replace("<<^ code=`&#x0003;`>>\n", "<<^ code=`&#x0003;`>>\n<<~ ahu slot=`#edges`>>\n\n* a link\n\n<<~/ahu>>\n");
    const r = await placeMeme({ uri: URI, text: stranded }, sink);
    expect(r.decision).toBe("refuse");
    expect(r.grade).toBe("error");
    expect(sink.store.size).toBe(0);
  });

  test("the family law: the root and its slots belong to the meme; a /path title and a neighbour stay", async () => {
    const sink = memorySink();
    await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    for (const title of [`${URI}/wires/1`, `${URI}-other`, "lar:///t/y"]) sink.store.set(title, { title, text: "stands apart" });
    const removed = await removeMeme({ uri: URI }, sink);
    expect([...removed.tombstoned].sort()).toEqual([URI, `${URI}#/a`]);
    expect([...sink.store.keys()].sort()).toEqual(["lar:///t/x-other", `${URI}/wires/1`, "lar:///t/y"].sort());
  });
});

/**
 * ENTRY 16 (bags/lararium/ha.ka.ba/lares/docs/pono/child-grade-decision.mem:355) — a `lar:` URI never
 * carries a second raw `#`. Placing text AT A SLOT CHILD'S OWN ADDRESS would have to mint `#/a#/z`;
 * a fragment address never founds a meme, so the placement refuses and lands nothing (the doors
 * suite, fragment-doors.test.ts, holds every skin).
 */
describe("★ ENTRY 16 — a slot address never founds a meme ★", () => {
  test("placing text at a slot URI refuses, lands nothing, and never mints `#/a#/z`", async () => {
    const sink = memorySink();
    await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    const before = [...sink.store.keys()].sort();
    const child = `${URI}#/a`;
    const r = await placeMeme({ uri: child, text: meme(["z"]).replace(`to=${URI}`, `to=${child}`) }, sink);
    expect(r.decision).toBe("refuse");
    expect(r.landed).toEqual([]);
    expect([...sink.store.keys()].sort()).toEqual(before);
    expect(sink.store.has(`${URI}#/a#/z`)).toBe(false);
  });

  test("CONTROL: a slot child of a ROOT still lands with one '#'", async () => {
    const sink = memorySink();
    const r = await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    expect(r.decision).toBe("ingest");
    expect(sink.store.has(`${URI}#/a`)).toBe(true);
    for (const title of r.landed) {
      expect(title.match(/#/g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
  });
});

describe("the $tw.wiki skin", () => {
  test("wikiMemeSink lands through addTiddler and tombstones through deleteTiddler", async () => {
    const store = new Map<string, TiddlerFields>();
    const wiki = {
      allTitles: () => [...store.keys()],
      getTiddler: (t: string) => (store.has(t) ? { fields: store.get(t)! } : undefined),
      addTiddler: (f: TiddlerFields) => { store.set(String(f.title), f); },
      deleteTiddler: (t: string) => { store.delete(t); },
    };
    const sink = wikiMemeSink(wiki as never);
    await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    const r = await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    expect(r.tombstoned).toEqual([`${URI}#/b`]);
    expect([...store.keys()].sort()).toEqual([URI, `${URI}#/a`]);
  });
});

describe("the read half", () => {
  test("readMeme returns the recomposed text and the hash a writer hands back as its base", async () => {
    const { readMeme } = await import("../src/place-meme.js");
    const sink = memorySink();
    expect(await readMeme(URI, sink)).toBeNull();
    const placed = await placeMeme({ uri: URI, text: meme(["a"]) }, sink);
    const read = await readMeme(URI, sink);
    expect(read?.canonicalHash).toBe(placed.canonicalHash);
    const r = await placeMeme({ uri: URI, text: meme(["a", "b"]), baseHash: read!.canonicalHash }, sink);
    expect(r.decision).toBe("ingest");
  });
});

/**
 * THE LISTING — RULED 2026-09-12: roots + the canonical hash by default; `tree` nests the slot tree
 * under each root. A root reads as a carrier-typed record whose title names no section; a slot child, a
 * carriage part (`$preamble` · `$postamble`) and a plain tiddler never list as roots.
 */
describe("★ listMemes — roots by default, the slot tree on request ★", () => {
  const other = (path: string, slots: readonly string[]): string =>
    meme(slots).replaceAll("t/x", path);

  test("every root lists with the hash a writer hands back as its base; CONTROL: a plain tiddler never lists", async () => {
    const sink = memorySink();
    const a = await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    const y = await placeMeme({ uri: "lar:///t/y", text: other("t/y", ["c"]) }, sink);
    sink.store.set("plain", { title: "plain", text: "prose" });
    sink.store.set("lar:///t/prose", { title: "lar:///t/prose", text: "a lar-titled plain tiddler, no carrier type" });
    const listed = await listMemes(sink);
    expect(listed.map((r) => r.uri)).toEqual([URI, "lar:///t/y"]);
    expect(listed.map((r) => r.canonicalHash)).toEqual([a.canonicalHash, y.canonicalHash]);
    expect(listed.every((r) => r.slots === undefined)).toBe(true);
  });

  test("★ `tree` nests `uri#/slot` children under their OWN root only ★", async () => {
    const sink = memorySink();
    await placeMeme({ uri: URI, text: meme(["a", "b"]) }, sink);
    await placeMeme({ uri: "lar:///t/y", text: other("t/y", ["c"]) }, sink);
    // A nested slot: `#/d` holds `#/d/e` — canon: a nested open carries its WHOLE path from the
    // carrier root, a strict descendant of its enclosing slot, never a bare relative leaf.
    const nested = other("t/z", []).replace("<<^ code=`&#x0002;`>>\n\n", "<<^ code=`&#x0002;`>>\n\n<<~ ahu slot=`#/d`>>\n\n! d\n\n<<~ ahu slot=`#/d/e`>>\n\n! e\n\n<<~/ahu>>\n\n<<~/ahu>>\n");
    const z = await placeMeme({ uri: "lar:///t/z", text: nested }, sink);
    expect(z.decision, z.warnings.join()).toBe("ingest");
    const listed = await listMemes(sink, { tree: true });
    const byUri = Object.fromEntries(listed.map((r) => [r.uri, r.slots]));
    expect(byUri[URI]).toEqual([
      { slot: "#/a", uri: `${URI}#/a`, slots: [] },
      { slot: "#/b", uri: `${URI}#/b`, slots: [] },
    ]);
    expect(byUri["lar:///t/y"]).toEqual([{ slot: "#/c", uri: "lar:///t/y#/c", slots: [] }]);
    expect(byUri["lar:///t/z"]).toEqual([
      { slot: "#/d", uri: "lar:///t/z#/d", slots: [{ slot: "#/d/e", uri: "lar:///t/z#/d/e", slots: [] }] },
    ]);
    // CONTROL: no slot child, and no carriage part, lists as a root.
    expect(listed.map((r) => r.uri)).toEqual([URI, "lar:///t/y", "lar:///t/z"]);
  });
});

/** A stage meme: the memory stage's carrier, its `uri-path` in the meta, at whatever title the writer names. */
const stageMeme = (uri: string, body = "The memory crosses a re-stand by its stage path."): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
  `\`\`\`toml meta\nuri-path = "${uri.slice("lar:///".length)}"\nkind = "memory"\n\`\`\`\n\n` +
  `! A stage meme\n\n${body}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

describe("★ L9: a stage meme's title carries its stage path, never a clock or a counter ★", () => {
  test("the title reads the stage prefix and the stage path, the same path always the same title", () => {
    expect(STAGE_MEME_PREFIX).toBe("lar:///ha.ka.ba/memory/");
    expect(STAGE_PATH_SHAPE_CODE).toBe("stage-path-shape");
    expect(stageMemeTitle("l9-catfood-proof")).toBe("lar:///ha.ka.ba/memory/l9-catfood-proof");
    expect(stageMemeTitle("feedback/never-stash")).toBe("lar:///ha.ka.ba/memory/feedback/never-stash");
    expect(stageMemeTitle("l9-catfood-proof")).toBe(stageMemeTitle("l9-catfood-proof"));
  });

  test("CONTROL: a changed stage path derives a different title", () => {
    expect(stageMemeTitle("l9-catfood-proof-changed")).not.toBe(stageMemeTitle("l9-catfood-proof"));
  });

  test.each([
    ["", "empty"], ["L9", "uppercase"],
    ["../x", "dot segment"], ["a/", "empty segment"], ["-a", "leading hyphen"], ["a b", "space"], ["a#b", "fragment"],
  ])("a stage path that reads no path refuses by name: %j (%s)", (path) => {
    expect(() => stageMemeTitle(path)).toThrow(/^stage-path-shape: /);
  });

  test("a stage path reads as deep as its memory's place: three segments derive a title", () => {
    expect(stageMemeTitle("claude/feedback/never-stash")).toBe(`${STAGE_MEME_PREFIX}claude/feedback/never-stash`);
  });

  test("★ a stage meme lands at its title ★", async () => {
    const sink = memorySink();
    const uri = stageMemeTitle("feedback/never-stash");
    const r = await placeMeme({ uri, text: stageMeme(uri) }, sink);
    expect(r.diagnostics.map((d) => d.code)).toEqual([]);
    expect(r.decision).toBe("ingest");
    expect(sink.store.get(uri)).toBeDefined();
  });

  test.each(["L9", "a/", "../x", "a_b"])("★ a stage meme at a malformed stage path refuses `stage-path-shape`, and nothing lands: %j ★", async (tail) => {
    const sink = memorySink();
    const uri = `${STAGE_MEME_PREFIX}${tail}`;
    const r = await placeMeme({ uri, text: stageMeme(uri) }, sink);
    expect(r.decision).toBe("refuse");
    expect(r.diagnostics.map((d) => d.code)).toEqual([STAGE_PATH_SHAPE_CODE]);
    expect(sink.store.size).toBe(0);
  });

  // The stage-path law reads the stage root alone: a memory segment nested under another branch stands outside it.
  test("a title nesting memory/ below another branch stands outside the stage-path law", async () => {
    const uri = "lar:///ha.ka.ba/lares/memory/L9";
    expect((await placeMeme({ uri, text: stageMeme(uri) }, memorySink())).decision).toBe("ingest");
  });

  test("a meme outside the stage stands under no stage-path law", async () => {
    const sink = memorySink();
    const r = await placeMeme({ uri: "lar:///t/X9", text: stageMeme("lar:///t/X9") }, sink);
    expect(r.decision).toBe("ingest");
  });

  test("★ RED (L9): one export poured onto two fresh sinks reproduces the same tiddlers, title, fields and text ★", async () => {
    const first = memorySink();
    const uri = stageMemeTitle("l9-catfood-proof");
    await placeMeme({ uri, text: stageMeme(uri) }, first);
    const exported = (await readMeme(uri, first))!.text;
    const a = memorySink();
    const b = memorySink();
    expect((await placeMeme({ uri, text: exported }, a)).decision).toBe("ingest");
    expect((await placeMeme({ uri, text: exported }, b)).decision).toBe("ingest");
    expect([...a.store.entries()]).toEqual([...b.store.entries()]);
    expect([...a.store.entries()]).toEqual([...first.store.entries()]);
    expect((await readMeme(uri, b))!.text).toBe(exported);
  });
});
