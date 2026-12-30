/**
 * A START LOOKS AT WHAT MOVED (`settled-mark.ts`): the closing commit names the document heads its files settled at, and the next
 * start looks at the titles moved since. Each story runs a real document, real files and the folder's real git.
 */
// @ts-expect-error the tool ships no types
import { exportEntry, importOf } from "../../../tools/exports-map.mjs";
import { afterEach, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import type { TW5Engine } from "@lararium/tw5";
import { LarDiskProjector } from "./view-projector.js";
import { SyncedTree } from "../src/synced-tree.js";
import { shoreFlush } from "../src/shore-verb.js";
import { workspaceCommitSeam, runGit } from "../src/watch-core.js";
import { codeDigest } from "../src/code-digest.js";
import type { ProjectorCore } from "../src/disk-projector/core.js";
import { settledMarks } from "../src/disk-projector/settled.js";
import { canonDrawnOver, settledAt } from "../src/settled-mark.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const BAG = "wikis/home";
const page = (n: number): string => `lar:///ha.ka.ba/probe/page-${n}`;
const PAGES = [1, 2, 3, 4, 5, 6].map(page);
const made: string[] = [];
afterEach(() => { for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true }); });

async function house() {
  const dir = mkdtempSync(join(tmpdir(), "lar-last-commit-"));
  const synced = mkdtempSync(join(tmpdir(), "lar-last-commit-bases-"));
  made.push(dir, synced);
  for (const args of [["init", "-q"], ["config", "user.name", "probe"], ["config", "user.email", "probe@probe.invalid"]]) runGit(args, dir);
  const repo = openRepo({ backend: new MemoryBackend() });
  const newStore = async () => new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), BAG);
  const state = { store: await newStore(), render: "drawn-one-way", lag: null as readonly string[] | null, queued: 0, floor: {} as Record<string, Record<string, unknown>> };
  const put = (title: string, text: string, more: Record<string, string> = {}) => state.store.put({ tiddler: { title, text, ...more } }, { kind: "crdt-remote", edgeIsland: "last-commit" });

  type Write = (title: string, text: string) => Promise<void>;
  /**
   * One sitting: the start, its looks, then a close that flushes and commits. `leave` closes before the looks end. `atOnce` writes
   * before the start's looks run, and `later` once they rest.
   */
  async function sit(opts: { readonly leave?: boolean; readonly fails?: string; readonly midway?: () => void; readonly atOnce?: (write: Write) => Promise<void>; readonly later?: (write: Write) => Promise<void> } = {}): Promise<string[]> {
    const looked = new Set<string>();
    const { store } = state;
    const records = new Map<string, Record<string, unknown>>(Object.entries(state.floor));
    for (const title of await store.listVisible()) records.set(title, { ...(await store.get(title))!.tiddler, "rig-bag": BAG });
    let told: Record<string, unknown> = {}, hear: (changes: Record<string, unknown>) => void = () => {};
    const queue = (title: string): void => { told[title] = { modified: true }; };
    const dispatch = (): void => { const changes = told; told = {}; hear(changes); };
    const write: Write = async (title, text) => { await put(title, text); records.set(title, { title, text, "rig-bag": BAG }); queue(title); };
    const fileOf = async (uri: string) => {
    looked.add(uri);
    if (uri === opts.fails) throw new Error("the render fell over");
    const text = records.get(uri)?.["text"];
    return text === undefined ? null : { ext: ".tid", body: `title: ${uri}\n\n${String(text)}`, encoding: "utf8" as const };
    };
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: dir }],
      carrierFileFn: (uri) => fileOf(uri),
      composition: {
        resolve: async (title) => { const bag = records.get(title)?.["rig-bag"]; return typeof bag === "string" ? { bagId: bag } : null; },
        draw: async (uri) => {
          const family = [...records.keys()].filter((title) => title === uri || title.startsWith(`${uri}#`));
          return records.has(uri) ? { file: await fileOf(uri), bags: new Map(family.map((title) => [title, String(records.get(title)!["rig-bag"])])) } : null;
        },
      },
      bagStore: (bag) => bag === BAG ? store : bag === FLOOR_BAG ? { get: async (title: string) => state.floor[title] ?? null } as never : null,
      syncedTree: new SyncedTree(synced),
      documentOf: () => (store as unknown as { documentId: string }).documentId,
      lineageOf: () => ({ heads: store.headsNow(), holds: (named) => store.holdsHeads(named) }),
      viewHeads: () => state.lag ?? store.headsNow(),
      renderDigest: () => state.render,
      movedSince: (_bag, heads) => store.titlesMovedSince(heads),
    });
    projector.start({ $tw: { wiki: {
      allTitles: () => [...records.keys()], getSizeOfTiddlerEventQueue: () => state.queued, addEventListener: (_type: string, fn: typeof hear) => { hear = fn; }, removeEventListener: () => {},
      getTiddler: (title: string) => { const fields = records.get(title); return fields && { fields }; },
    } } } as unknown as TW5Engine);
    if (opts.atOnce) { await opts.atOnce(write); dispatch(); }
    if (opts.leave !== true) await projector.idle();
    if (opts.later) { await opts.later(write); dispatch(); await projector.idle(); }
    opts.midway?.();
    const { settled } = await shoreFlush(projector, { leaving: true });
    await workspaceCommitSeam(dir, "lock", runGit, dir, settled ?? []);
    await projector.stop();
    return [...looked].sort();
  }
  const fileOf = (title: string): string => join(dir, `${title.slice("lar:///".length)}.tid`);
  return { dir, state, put, sit, fileOf, newStore, repo };
}

describe("a start reads its folder's last closing commit", () => {
  test("a phone writes one page while the house sleeps: the next start looks at that page alone", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    expect(await h.sit()).toEqual(PAGES);
    expect(await h.sit()).toEqual([]);
    await h.put(page(3), "words from the train");
    expect(await h.sit()).toEqual([page(3)]);
    // The commit names the document by digest: its own id opens it.
    const log = runGit(["log", "--format=%B"], h.dir).stdout;
    expect(log).toContain(`Lares-Settled: ${BAG} `);
    expect(log).not.toContain((h.state.store as unknown as { documentId: string }).documentId);
  });

  test("a stop that left looks unmade, or a page that would not draw, names nothing: the older commit still serves", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit({ leave: true });
    expect(await h.sit()).toEqual(PAGES);
    await h.put(page(2), "a page that will not draw");
    await h.put(page(5), "a page that draws");
    expect(await h.sit({ fails: page(2) })).toEqual([page(2), page(5)]);
    expect(await h.sit()).toEqual([page(2), page(5)]);
    expect(await h.sit()).toEqual([]);
  });

  test("new drawing code, another document, or git gone: every page gets a look", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit();
    h.state.render = "drawn-another-way";
    await h.put(page(1), "one more word");
    expect(await h.sit()).toEqual(PAGES);
    expect(await h.sit()).toEqual([]);
    // The files already said it, so that close moved none: one commit names the bag, and a second close adds nothing.
    const commits = () => runGit(["rev-list", "--count", "HEAD"], h.dir).stdout.trim();
    h.state.render = "drawn-a-third-way";
    const before = Number(commits());
    expect(await h.sit()).toEqual(PAGES);
    expect(await h.sit()).toEqual([]);
    expect(Number(commits())).toBe(before + 1);
    h.state.store = await h.newStore();
    for (const title of PAGES) await h.put(title, "a refounded house");
    expect((await h.sit()).length).toBe(PAGES.length);
    expect(await h.sit()).toEqual([]);
    rmSync(join(h.dir, ".git"), { recursive: true });
    expect(await h.sit()).toEqual(PAGES);
  });

  test("a file removed while the house slept, and a page the floor half answers, still get their look", async () => {
    const h = await house();
    const partly = "lar:///ha.ka.ba/probe/partly-mine";
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit();
    expect(existsSync(h.fileOf(page(4)))).toBe(true);
    unlinkSync(h.fileOf(page(4)));
    expect(await h.sit()).toEqual([page(4)]);
    writeFileSync(h.fileOf(page(4)), `title: ${page(4)}\n\nfirst words`);
    h.state.floor = { [partly]: { title: partly, text: "the release's words", "rig-bag": FLOOR_BAG } };
    await h.put(`${partly}#/mine`, "my slot");
    await h.sit();
    expect(await h.sit()).toContain(partly);
  });

  test("a wiki behind its document names what it landed, and the next start looks at the rest", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit();
    h.state.lag = h.state.store.headsNow();
    await h.put(page(6), "landed in the document alone");
    await h.sit();
    h.state.lag = null;
    expect(await h.sit()).toEqual([page(6)]);
  });

  test("a setting that moves midway, or a change not yet told: the close names nothing", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit({ midway: () => { h.state.render = "a-rule-moved-midway"; } });
    expect(await h.sit({ midway: () => { h.state.queued = 1; } })).toEqual(PAGES);
    h.state.queued = 0;
    expect(await h.sit()).toEqual(PAGES);
    expect(await h.sit()).toEqual([]);
  });

  test("a hand's edit, a checkout or a revert while the house slept: each file that left the marked commit gets its look", async () => {
    const h = await house();
    const git = (...args: string[]) => { const r = runGit(["-c", "user.name=probe", "-c", "user.email=probe@probe.invalid", ...args], h.dir); expect(r.code, r.stderr).toBe(0); return r.stdout.trim(); };
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit();
    const first = git("rev-parse", "HEAD");
    await h.put(page(2), "second words");
    await h.put(page(5), "second words");
    await h.sit();
    // The hand puts both old files back and commits them: the marked commit still holds what the last sitting left.
    git("checkout", "-q", first, "--", ".");
    git("commit", "-q", "-m", "a hand steps back");
    expect(await h.sit()).toEqual([page(2), page(5)]);
    // This rig stands no capture door, so both files refuse their write: no later close calls the folder settled, and each start looks again.
    writeFileSync(h.fileOf(page(1)), `title: ${page(1)}\n\na hand's words`);
    expect(await h.sit()).toEqual([page(1), page(2), page(5)]);
    expect(await h.sit()).toEqual([page(1), page(2), page(5)]);
  });

  test("a write made as the start stands reaches disk, and so does one made later; their neighbours get no look", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit();
    expect(await h.sit({ atOnce: (write) => write(page(3), "written while the house loads") })).toEqual([page(3)]);
    expect(readFileSync(h.fileOf(page(3)), "utf8")).toContain("written while the house loads");
    expect(await h.sit({ later: (write) => write(page(4), "written once the house stands") })).toEqual([page(4)]);
    expect(readFileSync(h.fileOf(page(4)), "utf8")).toContain("written once the house stands");
    expect(await h.sit()).toEqual([]);
  });

  test("a bag no commit vouches for looks at its own bases too: a page another bag answers now gives its file back", async () => {
    const h = await house();
    for (const title of PAGES) await h.put(title, "first words");
    await h.sit();
    await h.state.store.tombstone(page(1), { kind: "crdt-remote", edgeIsland: "last-commit" });
    h.state.floor = { [page(1)]: { title: page(1), text: "the release's words", "rig-bag": FLOOR_BAG } };
    h.state.render = "drawn-another-way";
    await h.sit();
    expect(existsSync(h.fileOf(page(1)))).toBe(false);
    expect(existsSync(h.fileOf(page(2)))).toBe(true);
  });

  test("the code digest moves with any module the render loads, and answers null for a module it cannot read", () => {
    const dir = mkdtempSync(join(tmpdir(), "lar-code-digest-"));
    made.push(dir);
    const at = (name: string) => pathToFileURL(join(dir, name));
    writeFileSync(join(dir, "draw.js"), '/** a comment may export words like "the wiki\'s own word" */\nimport { b } from "./deep.js";\nexport { b };\n');
    writeFileSync(join(dir, "deep.js"), "export const b = 1;\n");
    writeFileSync(join(dir, "aside.js"), "export const c = 1;\n");
    const read = () => codeDigest([at("draw.js")], (name) => { throw new Error(name); });
    const first = read();
    writeFileSync(join(dir, "aside.js"), "export const c = 2;\n");
    expect(read()).toBe(first);
    writeFileSync(join(dir, "deep.js"), "export const b = 2;\n");
    expect(read()).not.toBe(first);
    unlinkSync(join(dir, "deep.js"));
    expect(read()).toBeNull();
    // The render as it ships: every module it loads reads, so a close can name what it settled.
    const shipped = (path: string) => new URL(`../${path}`, import.meta.url);
    expect(codeDigest([shipped("../lararium-tw5/dist/meme-write.js"), shipped("dist/src/disk-projector/siting.js")], (name) => {
      const [, pkg, ...sub] = name.split("/");
      const { exports } = createRequire(import.meta.url)(`../../lararium-${pkg}/package.json`) as { exports: Record<string, unknown> };
      return shipped(`../lararium-${pkg}/${importOf(exportEntry(exports, [".", ...sub].join("/")))}`).href;
    })).not.toBeNull();
  });
});

test("a closing line names the canon its files lay over, and a house whose documents all stand anew still reads that name", async () => {
  const { dir } = await house(), canon = "c".repeat(64), mark = { root: dir, doc: "sha256:one", heads: ["ab".repeat(32)], render: "drawn-one-way" };
  writeFileSync(join(dir, "page.tid"), "title: page\n\nwords");
  await workspaceCommitSeam(dir, "lock", runGit, dir, [{ ...mark, bagId: BAG, canon }, { ...mark, bagId: `${BAG}-beside` }]);
  expect([canonDrawnOver(dir, BAG), canonDrawnOver(dir, `${BAG}-beside`), canonDrawnOver(dir, "wikis/unheard")]).toEqual([canon, null, null]);
  expect(settledAt(dir, { ...mark, bagId: BAG })).toMatchObject({ heads: mark.heads });
});

test("a close names the floor beneath every layer a wiki saves in, and beneath no other bag", () => {
  const canon = "c".repeat(64), bags = ["herm/working", "garden/working", "garden/personal"].map((one) => `lar:///ha.ka.ba/wikis/${one}`);
  const core = { renderDigest: () => "drawn-one-way", drawnBy: "drawn-one-way", failedRoots: new Set(), refusedAt: new Map(), mirrors: bags.map((bagId) => ({ bagId, mirrorRoot: "/nowhere" })),
    documentOf: (bag: string) => bag, viewHeads: () => ["ab".repeat(32)], canonFloor: () => canon } as unknown as ProjectorCore;
  expect(settledMarks(core, false).map((mark) => mark.canon)).toEqual([canon, canon, undefined]);
});
