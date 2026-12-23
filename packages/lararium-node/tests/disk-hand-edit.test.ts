/**
 * disk-hand-edit — a person edits a projected file by hand: the edit comes back as that edit, two sides moved at once keep
 * both words, and a write a crash cut finishes as the house's own. Each table walks every shape a carrier takes on disk.
 *
 * One house plays the world: a title map stands for the wiki, the real projector and the real capture door run over a temp
 * mirror and one Synced tree on disk, and `down`/`up` play a restart.
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import type { CarrierFile } from "@lararium/tw5";
import { LarDiskProjector, type LarDiskProjectorOptions } from "../src/disk-projector.js";
import { diskCapture } from "../src/disk-capture.js";
import { SyncedTree } from "../src/synced-tree.js";

type Fields = Record<string, unknown>;
type Door = NonNullable<LarDiskProjectorOptions["capture"]>;
const CANON = "lar:///ha.ka.ba/bags/lararium";
const DRAFT = "lar:///ha.ka.ba/wikis/notes/draft";
const URI = "lar:///ha.ka.ba/lararium/api/page";
const SLOT = `${URI}#notes`;
/** A temp of a process that never lives: the pid stands past the kernel's own ceiling. */
const DEAD = ".lar-tmp-99999999.1";

const roots: string[] = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

const KINDS = {
  ".mem": { frame: (t: string) => t, read: (b: string) => b },
  ".tid": { frame: (t: string) => `title: ${URI}\n\n${t}`, read: (b: string) => b.slice(b.indexOf("\n\n") + 2) },
  ".txt": { frame: (t: string) => t, read: (b: string) => b },
} as const;
type Kind = keyof typeof KINDS;

function house(kind: Kind, options: Partial<LarDiskProjectorOptions> & { door?: ((real: Door) => Door) | null; hearth?: string } = {}) {
  const root = mkdtempSync(join(tmpdir(), "disk-hand-"));
  roots.push(root);
  const { frame, read } = KINDS[kind];
  const { door = (d: Door) => d, hearth, ...rest } = options;
  const wiki = new Map<string, Fields>();
  const listeners = new Set<(c: Fields) => void>();
  const bagOf = (title: string): string => title.startsWith("Draft of ") ? DRAFT : CANON;
  const put = (f: Fields): void => { wiki.set(String(f["title"]), { ...f, "$origin-bag": bagOf(String(f["title"])) }); };
  /** The wiki's own dispatch, a turn after the write. */
  const dispatched = (titles: string[]): Promise<void> => new Promise((done) => setTimeout(() => { for (const l of listeners) l(Object.fromEntries(titles.map((t) => [t, {}]))); done(); }, 0));
  const render = (uri: string): CarrierFile | null => {
    const f = wiki.get(uri);
    if (f === undefined) return null;
    if (uri.startsWith("Draft of ")) return { ext: ".tid", body: `title: ${uri}\n\n${String(f["text"])}`, defaultRelPath: `${encodeURIComponent(uri)}.tid` };
    const slot = wiki.get(SLOT);
    return { ext: kind, body: frame(String(f["text"]) + (kind === ".mem" && slot !== undefined ? `|${String(slot["text"])}` : "")), defaultRelPath: `x${kind}`, ...(kind === ".txt" ? { metaBody: `title: ${uri}\ncaption: ${String(f["caption"])}\n` } : {}) };
  };
  const capture = diskCapture({
    wiki: {
      get: (t) => wiki.get(t),
      titles: () => [...wiki.keys()],
      act: async (write) => { const seen: string[] = []; write((f) => { put(f); seen.push(String(f["title"])); }, (t) => { wiki.delete(t); seen.push(t); }); await dispatched(seen); },
    },
    // A `|` parts a page from its slot.
    land: (uri, text) => text.includes("<<broken") ? { why: "the grade refuses it" } : { records: text.split("|").map((t, i) => ({ title: i === 0 ? uri : SLOT, text: t })) },
    landNative: (uri, _ext, body, meta) => ({ records: [{ title: uri, text: read(body), ...Object.fromEntries([...(meta ?? "").matchAll(/^(caption|note): (.*)$/gm)].map((m) => [m[1], m[2]])) }] }),
    saveBag: bagOf,
    ...(hearth === undefined ? {} : { hearth }),
    grants: () => true,
  });
  const refusals: string[] = [];
  const file = join(root, "canon", "ha.ka.ba", "lararium", "api", `page${kind}`);
  let projector!: LarDiskProjector;
  let halt: () => Promise<void> = async () => {};
  const settle = async (): Promise<void> => { await projector.idle(); await projector.idle(); };
  const h = {
    wiki, file, refusals,
    up: async () => {
      projector = new LarDiskProjector({
        mirrors: [{ bagId: CANON, mirrorRoot: join(root, "canon") }, { bagId: DRAFT, mirrorRoot: join(root, "draft") }],
        carrierFileFn: async (uri) => render(uri),
        bagsHolding: async (uri) => wiki.has(uri) ? [bagOf(uri)] : [],
        syncedTree: new SyncedTree(join(root, "synced-tree")),
        lineageOf: () => ({ heads: ["h"], holds: () => true }),
        onRefusal: (info) => { refusals.push(info.reason); },
        ...(door === null ? {} : { capture: door(capture) }),
        ...rest,
      });
      halt = projector.start({ $tw: { wiki: {
        getTiddler: (t: string) => wiki.has(t) ? { fields: wiki.get(t) } : undefined,
        allTitles: () => [...wiki.keys()],
        addEventListener: (_: string, l: (c: Fields) => void) => { listeners.add(l); },
        removeEventListener: (_: string, l: (c: Fields) => void) => { listeners.delete(l); },
      } } } as never);
      await settle();
    },
    down: () => halt(),
    /** Both sides move while the house rests. */
    apart: async (hand: string, records: () => void) => { await halt(); h.hand(hand); records(); await h.up(); },
    /** The records move without a word to the projector (a house at rest), or `write` them under its eye. */
    records: (text: string, more: Fields = {}) => { put({ caption: "c0", ...wiki.get(URI), title: URI, text, ...more }); },
    write: async (text: string) => { h.records(text); await dispatched([URI]); await settle(); },
    hand: (text: string) => { writeFileSync(file, frame(text)); },
    look: async () => { await projector.sense([URI]); await settle(); },
    says: () => wiki.get(URI)?.["text"],
    onDisk: () => existsSync(file) ? read(readFileSync(file, "utf8")) : null,
    drafts: () => [...wiki.values()].filter((f) => f["draft.of"] !== undefined).map((f) => f["text"]),
    draftFiles: () => existsSync(join(root, "draft")) ? readdirSync(join(root, "draft")).map((f) => readFileSync(join(root, "draft", f), "utf8").split("\n\n")[1]).sort() : [],
    forgetAgreements: () => { rmSync(join(root, "synced-tree"), { recursive: true, force: true }); },
    strays: () => readdirSync(dirname(file)).filter((f) => f.includes(".lar-tmp-")),
  };
  return h;
}

/** A house whose file and records agree on `v0`. */
async function agreed(kind: Kind, options: Parameters<typeof house>[1] = {}) {
  const h = house(kind, options);
  h.records("v0");
  await h.up();
  expect(h.onDisk()).toBe("v0");
  return h;
}

describe.each(Object.keys(KINDS) as Kind[])("a %s file", (kind) => {
  test("edited by hand comes back as that edit, awake or at rest, and the next save lands over it", async () => {
    const h = await agreed(kind);
    h.hand("awake");
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["awake", "awake", []]);
    await h.down();
    h.hand("at rest");
    await h.up();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["at rest", "at rest", []]);
    await h.write("v1");
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v1", "v1", []]);
    await h.down();
  });

  test("edited from the page while the records moved keeps every word: the records on the page, each edit in a draft of its own", async () => {
    const h = await agreed(kind);
    await h.write("The page reads thus.");
    // The records move far past the page the second edit began from, and that edit still counts as a fresh one.
    for (const [n, text] of [[1, "The page reads so."], [2, "Other words altogether, and many more of them."]] as const) {
      await h.apart(`${String(h.onDisk())} Hand ${n}.`, () => h.records(text));
      expect([h.says(), h.onDisk()]).toEqual([text, text]);
    }
    expect(h.drafts()).toEqual(["The page reads thus. Hand 1.", "The page reads so. Hand 2."]);
    expect(h.draftFiles()).toEqual(["The page reads so. Hand 2.", "The page reads thus. Hand 1."]);
    await h.down();
  });

  test("edited after its record left keeps the words as a draft", async () => {
    const h = await agreed(kind);
    await h.down();
    h.hand("late words");
    h.wiki.delete(URI);
    await h.up();
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual([undefined, null, ["late words"]]);
    await h.down();
  });

  test("written whole just before a crash reads as the house's own write", async () => {
    const h = await agreed(kind);
    await h.down();
    h.records("v1");
    h.hand("v1");
    await h.up();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v1", "v1", []]);
    await h.down();
  });

  test("that stands where no agreement covers it keeps its words beside the records", async () => {
    const h = await agreed(kind);
    await h.down();
    h.forgetAgreements();
    h.hand("a stranger's words");
    await h.up();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v0", "v0", ["a stranger's words"]]);
    await h.down();
  });
});

describe("a body beside its sidecar", () => {
  const meta = (h: { file: string }): string => readFileSync(`${h.file}.meta`, "utf8");
  test("takes a hand's edit of the sidecar alone", async () => {
    const h = await agreed(".txt");
    writeFileSync(`${h.file}.meta`, `title: ${URI}\ncaption: by hand\n`);
    await h.look();
    expect([h.says(), h.wiki.get(URI)!["caption"], h.drafts()]).toEqual(["v0", "by hand", []]);
    await h.down();
  });

  /** The crash left the fresh body landed, the old sidecar standing and the fresh one staged. */
  const cut = async (body: string) => {
    const h = await agreed(".txt");
    await h.down();
    h.records("v1", { caption: "c1" });
    h.hand(body);
    writeFileSync(`${h.file}.meta${DEAD}`, `title: ${URI}\ncaption: c1\n`);
    await h.up();
    return h;
  };
  test("cut by a crash between the two finishes the write, and no draft claims a hand wrote it", async () => {
    const h = await cut("v1");
    expect([h.onDisk(), h.says(), h.drafts(), h.strays()]).toEqual(["v1", "v1", [], []]);
    expect(meta(h)).toContain("caption: c1");
    await h.down();
  });
  test("whose sidecar a hand edited after the crash, at rest or awake, never goes under the house's write", async () => {
    const byHand = `title: ${URI}\ncaption: by hand\n`;
    for (const awake of [false, true]) {
      const h = await agreed(".txt");
      if (!awake) await h.down();
      h.records("v1", { caption: "c1" });
      h.hand("v1");
      writeFileSync(`${h.file}.meta${DEAD}`, `title: ${URI}\ncaption: c1\n`);
      writeFileSync(`${h.file}.meta`, byHand);
      await (awake ? h.look() : h.up());
      expect([awake, h.says(), [...h.wiki.values()].map((f) => f["caption"]).sort()]).toEqual([awake, "v1", ["by hand", "c1"]]);
      await h.down();
    }
  });
  test("edited after such a crash still keeps the hand's words", async () => {
    const h = await cut("the hand's words");
    expect([h.onDisk(), h.says(), h.drafts()]).toEqual(["v1", "v1", ["the hand's words"]]);
    await h.down();
  });
});

describe("a hand's next words beside its standing draft", () => {
  /** Each save lands while the records moved too, so each stands as a draft or goes on from one. */
  const saves = async (texts: readonly string[], sidecars: readonly string[] = []) => {
    const h = await agreed(".txt");
    for (const [n, text] of texts.entries()) {
      await h.down();
      h.hand(text);
      writeFileSync(`${h.file}.meta`, `title: ${URI}\n${sidecars[n] ?? "caption: c0"}\n`);
      h.records(`records ${n}`);
      await h.up();
    }
    await h.down();
    return [...h.wiki.values()].filter((f) => f["draft.of"] !== undefined).map((f) => [f["text"], f["note"]].filter(Boolean).join(" / ")).sort();
  };
  test.each([
    ["typed on at the end", ["- buy", "- buy milk"], ["- buy milk"]],
    ["typed on at the start", ["milk", "- buy milk"], ["- buy milk"]],
    ["typed into the middle", ["call Dan", "call Ann and Dan"], ["call Ann and Dan"]],
    ["saved as they stood", ["call Ann", "call Ann"], ["call Ann"]],
    ["another line in its place", ["- buy milk", "- buy eggs"], ["- buy eggs", "- buy milk"]],
    ["another name in its place", ["call Ann", "call Dan"], ["call Ann", "call Dan"]],
    ["one letter mended in a long line", ["a long line of words, wiht one slip", "a long line of words, with one slip"], ["a long line of words, wiht one slip", "a long line of words, with one slip"]],
    ["typed on in two places at once", ["buy milk", "do buy milk now"], ["buy milk", "do buy milk now"]],
    ["a number grown by a digit", ["100", "1000"], ["100", "1000"]],
    ["a word grown into another", ["egg", "eggplant"], ["egg", "eggplant"]],
    ["a word grown at its front", ["plant a tree", "eggplant a tree"], ["eggplant a tree", "plant a tree"]],
    ["a word split in two", ["eggplant", "egg plant"], ["egg plant", "eggplant"]],
    ["a word doubled", ["Do ship it", "Do ship ship it"], ["Do ship ship it"]],
    ["a word put in before another", ["Do ship it", "Do not ship it"], ["Do not ship it"]],
    ["one word cut", ["call Ann today", "call Ann"], ["call Ann", "call Ann today"]],
    ["typed on past two drafts, from the second", ["call Ann", "call Dan", "call Dan now"], ["call Ann", "call Dan now"]],
  ] as const)("%s", async (_name, texts, stand) => { expect(await saves(texts)).toEqual([...stand].sort()); });

  test.each([
    ["dropped", "caption: c0"],
    ["changed", "caption: c0\nnote: gate code 9"],
  ] as const)("with a field the draft holds %s stand in a draft of their own", async (_name, later) => {
    expect((await saves(["the gate", "the gate"], ["caption: c0\nnote: gate code 4417", later]))).toContain("the gate / gate code 4417");
    expect((await saves(["the gate", "the gate stands open"], ["caption: c0\nnote: gate code 4417", later]))).toContain("the gate / gate code 4417");
  });
  test("with a field the draft had dropped stand in a draft of their own", async () => {
    expect(await saves(["the gate", "the gate stands open"], ["caption: c0", "caption: c0\nnote: gate code 4417"])).toEqual(["the gate", "the gate stands open / gate code 4417"]);
  });
});

describe("the door between the file and the records", () => {
  test("a file no door takes stays whole, and says so once for each state of the file", async () => {
    const h = await agreed(".mem", { door: null });
    for (const [words, spoken] of [["one", 1], ["one", 1], ["two", 2]] as const) {
      h.hand(words);
      await h.look();
      expect([h.says(), h.onDisk(), h.refusals.length]).toEqual(["v0", words, spoken]);
    }
    await h.write("v1");
    expect(h.onDisk()).toBe("two");
    await h.down();
  });

  test("a file that changes under the reading lands whole at the next one, never the words between", async () => {
    let raced = false;
    const h = await agreed(".mem", { door: (real) => async (moved) => { if (!raced) { raced = true; writeFileSync(h.file, "second"); } return real(moved); } });
    h.hand("first");
    await h.look();
    expect([h.says(), h.onDisk(), h.refusals.length]).toEqual(["v0", "second", 1]);
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["second", "second", []]);
    await h.down();
  });

  test("words the grade cannot read stand raw in a draft, and the records stay", async () => {
    const h = await agreed(".mem");
    h.hand("<<broken");
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v0", "v0", ["<<broken"]]);
    await h.down();
  });

  const PAGE = "A page that stands, with words of its own.";
  test("one stretch of typing the grade refuses makes one draft with its last words; an edit from the page stands beside it", async () => {
    const h = await agreed(".mem");
    await h.write(PAGE);
    const typed = "<<broken" + " and still more words".repeat(8), upTo = (n: number): string => typed.split(" ").slice(0, n).join(" ");
    for (let n = 1; n <= 25; n++) { h.hand(`${PAGE} ${upTo(n)}`); await h.look(); }
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual([PAGE, PAGE, [`${PAGE} ${upTo(25)}`]]);
    h.hand(`<<broken elsewhere ${PAGE}`);
    await h.look();
    expect(h.drafts()).toEqual([`${PAGE} ${upTo(25)}`, `<<broken elsewhere ${PAGE}`]);
    // The person goes back to the first stretch, and its own draft follows.
    h.hand(`${PAGE} ${typed}`);
    await h.look();
    expect(h.drafts()).toEqual([`${PAGE} ${typed}`, `<<broken elsewhere ${PAGE}`]);
    await h.down();
  });

  test("two records in one file each keep their own drafts, whichever of them the file moved on for", async () => {
    const h = await agreed(".mem");
    h.wiki.set(SLOT, { title: SLOT, text: "The slot stands.", "$origin-bag": CANON });
    await h.write("The page stands.");
    await h.apart("The page stands. One.|The slot stands. Two.", () => h.records("The page stood."));
    // The page's typing goes on from its draft; the slot's edit begins from the page again.
    await h.apart("The page stands. One. And more.|The slot stands. Another.", () => h.records("The page stood up."));
    expect(h.drafts().sort()).toEqual(["The page stands. One. And more.", "The slot stands. Another.", "The slot stands. Two."]);
    await h.down();
  });

  test("two hearths that stood apart each name their own drafts, so both hands' words stand when their records meet", async () => {
    const met = new Map<string, Fields>();
    for (const hearth of ["home", "studio"]) {
      const h = await agreed(".mem", { hearth });
      for (const n of [1, 2]) await h.apart(`${String(h.onDisk())} ${n} at ${hearth}.`, () => h.records(`Records ${n}, moved on.`));
      for (const [title, fields] of h.wiki) if (fields["draft.of"] === URI) met.set(title, fields);
      await h.down();
    }
    expect([...met.values()].map((f) => f["text"])).toEqual(["v0 1 at home.", "Records 1, moved on. 2 at home.", "v0 1 at studio.", "Records 1, moved on. 2 at studio."]);
  });

  test("a slot the file no longer says stays, with a removal draft beside it", async () => {
    const h = await agreed(".mem");
    h.wiki.set(SLOT, { title: SLOT, text: "a slot", "$origin-bag": CANON });
    await h.write("v0");
    h.hand("the page alone");
    await h.look();
    expect([h.says(), h.wiki.get(SLOT)!["text"]]).toEqual(["the page alone", "a slot"]);
    expect(h.wiki.get(`Draft of '${SLOT}' by disk`)).toMatchObject({ "draft.of": SLOT, "lar-conflict-removed": "*" });
    // The slot comes back in the file with words of its own: they stand beside the removal, never in its place.
    await h.apart("the page alone|a slot again", () => h.records("the page moved"));
    expect(h.drafts().sort()).toEqual(["", "a slot again", "the page alone"]);
    await h.down();
  });

  // The projector asks a view whether two texts say one thing; with no view a moved file goes to the door, never under a write.
  const trim = (t: string): string => t.trim();
  test.each([
    ["a memetic view", ".mem", { canonicalizeFn: (_: string, t: string) => trim(t) }, 0],
    ["a native view", ".tid", { canonicalizeNativeFn: (_: string, _e: string, b: string) => ({ body: trim(b) }) }, 0],
    ["no view", ".mem", {}, 1],
    ["a memetic view over a native file", ".tid", { canonicalizeFn: (_: string, t: string) => trim(t) }, 1],
  ] as const)("a file framed another way under %s", async (_name, kind, view, refused) => {
    const h = await agreed(kind, { ...view, door: null });
    h.hand("v0  \n");
    await h.look();
    expect([h.onDisk(), h.refusals.length]).toEqual(["v0  \n", refused]);
    // Agreed as framed, the next save lands; a file the door never took stays under the hand's words.
    await h.write("v1");
    expect(h.onDisk()).toBe(refused === 0 ? "v1" : "v0  \n");
    await h.down();
  });

  test("a file agreed as a hand framed it still lands that hand's next edit in the records", async () => {
    const h = await agreed(".mem", { canonicalizeFn: (_, t) => trim(t) });
    for (const words of ["v0  \n", "v1  \n"]) { h.hand(words); await h.look(); }
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v1  \n", "v1  \n", []]);
    await h.down();
  });
});
