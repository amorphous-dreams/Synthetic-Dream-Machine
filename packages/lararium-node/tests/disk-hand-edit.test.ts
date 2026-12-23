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

function house(kind: Kind, options: Partial<LarDiskProjectorOptions> & { door?: ((real: Door) => Door) | null } = {}) {
  const root = mkdtempSync(join(tmpdir(), "disk-hand-"));
  roots.push(root);
  const { frame, read } = KINDS[kind];
  const { door = (d: Door) => d, ...rest } = options;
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
    return { ext: kind, body: frame(String(f["text"])), defaultRelPath: `x${kind}`, ...(kind === ".txt" ? { metaBody: `title: ${uri}\ncaption: ${String(f["caption"])}\n` } : {}) };
  };
  const capture = diskCapture({
    wiki: {
      get: (t) => wiki.get(t),
      titles: () => [...wiki.keys()],
      act: async (write) => { const seen: string[] = []; write((f) => { put(f); seen.push(String(f["title"])); }, (t) => { wiki.delete(t); seen.push(t); }); await dispatched(seen); },
    },
    land: (uri, text) => text.includes("<<broken") ? { why: "the grade refuses it" } : { records: [{ title: uri, text }] },
    landNative: (uri, _ext, body, meta) => ({ records: [{ title: uri, text: read(body), ...(meta !== undefined ? { caption: /caption: (.*)/.exec(meta)?.[1] } : {}) }] }),
    saveBag: bagOf,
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

  test("edited while the records moved keeps every word: the records on the page, each edit in a draft of its own", async () => {
    const h = await agreed(kind);
    for (const n of [1, 2]) {
      await h.down();
      h.hand(`hand ${n}`);
      h.records(`records ${n}`);
      await h.up();
      expect([h.says(), h.onDisk()]).toEqual([`records ${n}`, `records ${n}`]);
    }
    expect(h.drafts()).toEqual(["hand 1", "hand 2"]);
    expect(h.draftFiles()).toEqual(["hand 1", "hand 2"]);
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
  test("edited after such a crash still keeps the hand's words", async () => {
    const h = await cut("the hand's words");
    expect([h.onDisk(), h.says(), h.drafts()]).toEqual(["v1", "v1", ["the hand's words"]]);
    await h.down();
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

  test("a draft follows the file while the file still moves on from it", async () => {
    const h = await agreed(".mem", { door: (real) => async (moved) => {
      const outcome = await real(moved);
      if (readFileSync(h.file, "utf8") === "<<broken") writeFileSync(h.file, "<<broken, and more");
      return outcome;
    } });
    h.hand("<<broken");
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v0", "v0", ["<<broken, and more"]]);
    await h.down();
  });

  test("a slot the file no longer says stays, with a removal draft beside it", async () => {
    const h = await agreed(".mem");
    h.wiki.set(SLOT, { title: SLOT, text: "a slot", "$origin-bag": CANON });
    h.hand("the page alone");
    await h.look();
    expect([h.says(), h.wiki.get(SLOT)!["text"]]).toEqual(["the page alone", "a slot"]);
    expect(h.wiki.get(`Draft of '${SLOT}' by disk`)).toMatchObject({ "draft.of": SLOT, "lar-conflict-removed": "*" });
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
