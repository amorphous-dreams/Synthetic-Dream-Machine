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
import { type LarDiskProjectorOptions } from "../src/disk-projector.js";
import { LarDiskProjector } from "./view-projector.js";
import { carrierHash } from "@lararium/mesh/crypto";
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
  const put = (f: Fields): void => { wiki.set(String(f["title"]), { ...f, "rig-bag": bagOf(String(f["title"])) }); };
  /** The wiki's own dispatch, a turn after the write. */
  const dispatched = (titles: string[]): Promise<void> => new Promise((done) => setTimeout(() => { for (const l of listeners) l(Object.fromEntries(titles.map((t) => [t, {}]))); done(); }, 0));
  const render = (uri: string): CarrierFile | null => {
    const f = wiki.get(uri);
    if (f === undefined) return null;
    if (uri.startsWith("Draft of ")) return { ext: ".tid", body: `title: ${uri}\n\n${String(f["text"])}`, defaultRelPath: `${encodeURIComponent(uri)}.tid` };
    const slot = wiki.get(SLOT);
    return { ext: kind, body: frame(String(f["text"]) + (kind === ".mem" && slot !== undefined ? `|${String(slot["text"])}` : "")), defaultRelPath: `x${kind}`, ...(kind === ".txt" ? { metaBody: `title: ${uri}\ncaption: ${String(f["caption"])}\n` } : {}) };
  };
  // A `|` parts a page from its slot.
  const land = (uri: string, text: string): ReturnType<Parameters<typeof diskCapture>[0]["land"]> => text.includes("<<broken") ? { why: "the grade refuses it" }
    // The words' own title names the page this file got copied from.
    : text.startsWith("<<from>>") ? { why: "the title inside names another page", records: records(uri, text.slice(8)).map((r) => ({ caption: "c0", ...r })) } : { records: records(uri, text) };
  const records = (uri: string, text: string) => text.split("|").map((t, i) => ({ title: i === 0 ? uri : SLOT, text: t }));
  const landNative = (uri: string, _ext: string, body: string, meta: string | undefined) => ({ records: [{ title: uri, text: read(body), ...Object.fromEntries([...(meta ?? "").matchAll(/^(caption|note): (.*)$/gm)].map((m) => [m[1], m[2]])) }] });
  /** The pour's answer over the title map: a page that parted from the file's agreement conflicts, and a hand's file adopts, cutting nothing. */
  const pours: Parameters<typeof diskCapture>[0]["pours"] = async (_bag, file, attended) => {
    const said = kind === ".mem" ? land(file.uri, file.text!) : landNative(file.uri, file.ext!, file.text!, file.meta), now = render(file.uri), at = now === null ? null : carrierHash(now.body, now.metaBody);
    if (!("records" in said)) return { decision: "refuse" };
    const titles = said.records.map((r) => String(r["title"])), left = kind === ".mem" && wiki.has(SLOT) && !titles.includes(SLOT) ? [SLOT] : [];
    const same = left.length === 0 && said.records.every((r) => Object.entries(r).every(([name, value]) => wiki.get(String(r["title"]))?.[name] === value));
    if (at === file.diskHash || same) return { decision: "noop" };
    if (!attended && at !== file.syncedHash) return { decision: "conflict" };
    for (const r of said.records) put(r);
    if (file.syncedHash !== null) for (const t of left) wiki.delete(t);
    await dispatched([...titles, ...left]);
    return { decision: "ingest", ...(file.syncedHash === null && left.length > 0 ? { kept: left } : {}) };
  };
  const capture = diskCapture({
    wiki: {
      get: (t) => { const held = wiki.get(t); return held === undefined ? undefined : Object.fromEntries(Object.entries(held).filter(([k]) => k !== "rig-bag")); },
      titles: () => [...wiki.keys()],
      act: async (write) => { const seen: string[] = []; write((f) => { put(f); seen.push(String(f["title"])); }, (t) => { wiki.delete(t); seen.push(t); }); await dispatched(seen); },
    },
    land, landNative, pours,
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

  test("edited while the records moved, over a base that names no heads, keeps every word: the file on the page, the records it covers in a draft", async () => {
    const h = await agreed(kind);
    await h.write("The page reads thus.");
    // The records move far past the page the second edit began from, and that edit still counts as a fresh one.
    for (const [n, text] of [[1, "The page reads so."], [2, "Other words altogether, and many more of them."]] as const) {
      const saved = `${String(h.onDisk())} Hand ${n}.`;
      await h.apart(saved, () => h.records(text));
      expect([h.says(), h.onDisk()]).toEqual([saved, saved]);
    }
    expect(h.drafts()).toEqual(["The page reads so.", "Other words altogether, and many more of them."]);
    expect(h.draftFiles()).toEqual(["Other words altogether, and many more of them.", "The page reads so."]);
    await h.down();
  });

  test("edited after its record left brings the page back with those words", async () => {
    const h = await agreed(kind);
    await h.down();
    h.hand("late words");
    h.wiki.delete(URI);
    await h.up();
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["late words", "late words", []]);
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

  test("that stands where no agreement covers it shows its words, and the records' own wait beside", async () => {
    const h = await agreed(kind);
    await h.down();
    h.forgetAgreements();
    h.hand("a stranger's words");
    await h.up();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["a stranger's words", "a stranger's words", ["v0"]]);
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
    expect([h.onDisk(), h.says(), h.drafts()]).toEqual(["the hand's words", "the hand's words", ["v1"]]);
    await h.down();
  });
});

describe("a hand saves again and again while the records move", () => {
  /** Each save lands while the records moved too, so each begins from another version of the page. */
  const saves = async (texts: readonly string[]) => {
    const h = await agreed(".txt");
    for (const [n, text] of texts.entries()) {
      await h.down();
      h.hand(text);
      writeFileSync(`${h.file}.meta`, `title: ${URI}\ncaption: c0\n`);
      h.records(`records ${n}`);
      await h.up();
    }
    await h.down();
    return [...h.wiki.values()].filter((f) => f["draft.of"] !== undefined).map((f) => [f["text"], f["note"]].filter(Boolean).join(" / ")).sort();
  };
  test("each save covers another version of the page, and each covered version waits as a draft of its own", async () => {
    expect(await saves(["- buy", "- buy milk", "call Dan"])).toEqual(["records 0", "records 1", "records 2"]);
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
    const [draft] = [...h.wiki.values()].filter((f) => f["draft.of"] !== undefined);
    expect(String(draft!["lar-conflict-why"])).not.toBe("");
    await h.down();
  });

  const PAGE = "A page that stands, with words of its own.";
  test("a copied file whose words its own page already holds takes that page's title; one with a word of its own waits as a draft", async () => {
    const h = await agreed(".mem");
    h.hand("<<from>>v0");
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts(), h.refusals]).toEqual(["v0", "v0", [], []]);
    h.hand("<<from>>v0 and more");
    await h.look();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["v0", "v0", ["v0 and more"]]);
    await h.down();
  });

  test("a hand still saving over one version keeps one draft with its last words; a new version of the page starts another", async () => {
    const h = await agreed(".mem");
    await h.write(PAGE);
    for (const words of ["<<broken", "<<broken and more", "<<broken elsewhere"]) { h.hand(`${PAGE} ${words}`); await h.look(); }
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual([PAGE, PAGE, [`${PAGE} <<broken elsewhere`]]);
    await h.write("The page moved on.");
    h.hand("The page moved on. <<broken");
    await h.look();
    expect(h.drafts()).toEqual([`${PAGE} <<broken elsewhere`, "The page moved on. <<broken"]);
    await h.down();
  });

  test("two records in one file each keep their own drafts", async () => {
    const h = await agreed(".mem");
    h.wiki.set(SLOT, { title: SLOT, text: "The slot stands.", "rig-bag": CANON });
    await h.write("The page stands.");
    await h.apart("The page stands. One.|The slot stands. Two.", () => h.records("The page stood."));
    await h.apart("The page stands. One. And more.|The slot stands. Another.", () => h.records("The page stood up."));
    expect(h.drafts().sort()).toEqual(["The page stood up.", "The page stood.", "The slot stands.", "The slot stands. Two."]);
    await h.down();
  });

  test("two hearths that stood apart each name their own drafts, so every covered word stands when their records meet", async () => {
    const met = new Map<string, Fields>();
    for (const hearth of ["home", "studio"]) {
      const h = await agreed(".mem", { hearth });
      for (const n of [1, 2]) await h.apart(`${String(h.onDisk())} ${n} at ${hearth}.`, () => h.records(`Records ${n}, moved on.`));
      for (const [title, fields] of h.wiki) if (fields["draft.of"] === URI) met.set(title, fields);
      await h.down();
    }
    expect([...met.values()].map((f) => f["text"])).toEqual(["Records 1, moved on.", "Records 2, moved on.", "Records 1, moved on.", "Records 2, moved on."]);
  });

  test("a slot the hand took out of the file it was drawn in leaves the page, with no draft", async () => {
    const h = await agreed(".mem");
    h.wiki.set(SLOT, { title: SLOT, text: "a slot", "rig-bag": CANON });
    await h.write("v0");
    h.hand("the page alone");
    await h.look();
    expect([h.says(), h.wiki.has(SLOT), h.drafts(), h.onDisk()]).toEqual(["the page alone", false, [], "the page alone"]);
    await h.down();
  });

  test("a slot missing from a file no agreement covers stays, with a removal draft beside it", async () => {
    const h = await agreed(".mem");
    h.wiki.set(SLOT, { title: SLOT, text: "a slot", "rig-bag": CANON });
    await h.write("v0");
    await h.apart("the page alone", h.forgetAgreements);
    expect([h.says(), h.wiki.get(SLOT)!["text"]]).toEqual(["the page alone", "a slot"]);
    expect(h.wiki.get(`Draft of '${SLOT}' by disk`)).toMatchObject({ "draft.of": SLOT, "lar-conflict-removed": "*" });
    // The slot comes back in the file with words of its own: they show, and the words they cover stand beside the removal.
    await h.apart("the page alone|a slot again", () => { h.forgetAgreements(); h.records("the page moved"); });
    expect(h.drafts()).toEqual(expect.arrayContaining(["", "a slot", "the page moved"]));
    await h.down();
  });

  test("a file in another layout gets drawn again, once, and nothing enters the records", async () => {
    const h = await agreed(".tid");
    writeFileSync(h.file, `title:   ${URI}\n\nv0`);
    await h.look();
    expect(readFileSync(h.file, "utf8")).toBe(KINDS[".tid"].frame("v0"));
    expect([h.says(), h.drafts(), h.refusals]).toEqual(["v0", [], []]);
    await h.down();
  });

  test("a stop between the words coming in and the drawing costs one more reading: the words stand once, with no draft", async () => {
    let cut = true;
    const h = await agreed(".tid", { door: (real) => async (moved) => { const outcome = await real(moved); if (cut) throw new Error("the house stopped here"); return outcome; } });
    writeFileSync(h.file, `title:   ${URI}\n\na hand's words`);
    await h.look();
    expect([h.says(), readFileSync(h.file, "utf8")]).toEqual(["a hand's words", `title:   ${URI}\n\na hand's words`]);
    await h.down();
    cut = false;
    await h.up();
    expect([h.says(), h.drafts(), readFileSync(h.file, "utf8")]).toEqual(["a hand's words", [], KINDS[".tid"].frame("a hand's words")]);
    await h.down();
  });

  test("words that came in, then a newer save, then a stop: the file shows again, and the newer save waits as a draft", async () => {
    let cut = true;
    const h = await agreed(".tid", { door: (real) => async (moved) => { const outcome = await real(moved); if (cut) throw new Error("the house stopped here"); return outcome; } });
    // Another layout, so no reading finds the file already drawn and pins it before the stop.
    writeFileSync(h.file, `title:   ${URI}\n\na hand's words`);
    await h.look();
    expect(h.says()).toBe("a hand's words");
    await h.down();
    h.records("a newer save");
    cut = false;
    await h.up();
    expect([h.says(), h.onDisk(), h.drafts()]).toEqual(["a hand's words", "a hand's words", ["a newer save"]]);
    await h.down();
  });

  test("a file that vanished once its words came in, then stands again: its words read as a new hand's, never as already held", async () => {
    let gone = false;
    const h = await agreed(".tid", { door: (real) => async (moved) => { const outcome = await real(moved); if (!gone) { gone = true; rmSync(moved.path); } return outcome; } });
    const words = `title:   ${URI}\n\na hand's words`;
    writeFileSync(h.file, words);
    await h.look();
    expect([gone, h.says(), h.onDisk()]).toEqual([true, "a hand's words", null]);
    await h.write("a newer save");
    writeFileSync(h.file, words);
    await h.look();
    expect([h.says(), h.drafts()]).toEqual(["a hand's words", ["a newer save"]]);
    await h.down();
  });

  test("words the house could not take in stay as the hand left them, through later saves and a restart", async () => {
    const h = await agreed(".mem", { door: null });
    h.hand("words no door takes");
    await h.look();
    await h.write("v1");
    await h.down(); await h.up();
    expect([h.onDisk(), h.says(), h.refusals.length > 0]).toEqual(["words no door takes", "v1", true]);
    await h.down();
  });
});
