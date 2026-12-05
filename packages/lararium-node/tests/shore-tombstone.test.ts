/**
 * THE SHORE'S TOMBSTONE. A pending removal whose source file a commit on develop deleted leaves its bag with no hand: the
 * removal follows canon's own history. Any other pending row waits on `lares shore remove`.
 *
 * Hermetic: a scratch git checkout under the temp dir stands for the canon source; no house, vessel or live store.
 */
import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MEME_EXT } from "@lararium/mesh/mirror-paths";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree } from "../src/synced-tree.js";
import { answerShore, shoreHandCode } from "../src/shore-verb.js";
import { deletedOnDevelop } from "../src/shore-tombstone.js";
import type { TW5Engine } from "@lararium/tw5";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const BAG = "lar:///ha.ka.ba/bags/lares";
const GONE = "lar:///engine.wiki.keeps";
const KEPT = "lar:///engine.wiki.unkeeps";
const git = (...args: string[]): string => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { PATH: process.env["PATH"] ?? "", HOME: root } }).trim();
const fileOf = (uri: string): string => join(root, `${uri.slice("lar:///".length)}${MEME_EXT}`);

/** A checkout on `develop` holding both carriers' files; `deleteOnDevelop` names the carriers a commit there deletes. */
async function stand(deleteOnDevelop: readonly string[], opts: { feature?: boolean } = {}) {
  root = mkdtempSync(join(tmpdir(), "lar-tombstone-"));
  git("init", "-q", "-b", "develop");
  for (const uri of [GONE, KEPT]) { mkdirSync(join(fileOf(uri), ".."), { recursive: true }); writeFileSync(fileOf(uri), `title: ${uri}\n\nTHE RECORDS\n`); }
  git("add", "-A"); git("commit", "-q", "-m", "carriers");
  if (opts.feature) git("checkout", "-q", "-b", "feature");
  for (const uri of deleteOnDevelop) git("rm", "-q", "--", `${uri.slice("lar:///".length)}${MEME_EXT}`);
  if (deleteOnDevelop.length > 0) git("commit", "-q", "-m", "the carriers burn");
  const live = new Map([[GONE, BAG], [KEPT, BAG]]);
  const asked: string[] = [];
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: root }],
    carrierFileFn: async (uri: string) => ({ ext: MEME_EXT, body: `title: ${uri}\n\nTHE RECORDS\n`, encoding: "utf8" }),
    syncedTree: new SyncedTree(join(root, ".projection", "synced-tree")),
    removeCarrier: (uri: string) => { asked.push(uri); live.delete(uri); },
  });
  projector.start({ $tw: { wiki: {
    getTiddler: (title: string) => (live.has(title) ? { fields: { title, "$origin-bag": live.get(title) } } : undefined),
    allTitles: () => [...live.keys()],
    addEventListener: () => {}, removeEventListener: () => {},
  } } } as unknown as TW5Engine);
  await projector.idle();
  for (const uri of [GONE, KEPT]) rmSync(fileOf(uri), { force: true });
  expect((await answerShore(projector, { op: "list" }))["pendingCount"]).toBe(2);
  const ports = { deleted: (paths: readonly string[]) => deletedOnDevelop(paths, [root]) };
  return { projector, asked, ports };
}

describe("tombstone: a pending removal follows a delete canon's history holds", () => {
  test("a seat may tombstone each carrier a commit on develop deleted, with a lei named", async () => {
    const s = await stand([GONE, KEPT]);
    const answer = await answerShore(s.projector, { op: "tombstone", bag: BAG, all: true, count: 2, lei: "spirit/lei-licenses-tombstones" }, "seat", undefined, s.ports);
    expect(answer).toMatchObject({ ok: true, op: "tombstone", done: expect.arrayContaining([GONE, KEPT]), doneCount: 2 });
    expect(s.asked.sort()).toEqual([GONE, KEPT]);
    expect(s.projector.pendingRemovals()).toEqual([]);
  });

  test("the socket leaves the op open to a seat, and still refuses its remove", () => {
    expect(shoreHandCode("shore", { op: "tombstone" })).toBeNull();
    expect(shoreHandCode("wiki-act", { verb: "shore", args: { op: "tombstone" } })).toBeNull();
    expect(shoreHandCode("shore", { op: "remove" })).toBe("hand-act-only");
  });

  test("a removal with no git delete needs the hand: nothing leaves, and the answer names the hand's line", async () => {
    const s = await stand([]);
    const answer = await answerShore(s.projector, { op: "tombstone", bag: BAG, all: true, lei: "b" }, "seat", undefined, s.ports);
    expect(answer).toMatchObject({ ok: false, refusal: "tombstone-needs-hand", needHandCount: 2 });
    expect(String(answer["why"])).toContain(`lares shore remove`);
    expect(s.asked).toEqual([]);
    expect(s.projector.pendingRemovals()).toHaveLength(2);
  });

  test("a delete only a feature branch holds licenses nothing: develop's history decides", async () => {
    const s = await stand([GONE], { feature: true });
    expect(await answerShore(s.projector, { op: "tombstone", bag: BAG, uris: [GONE], lei: "b" }, "seat", undefined, s.ports)).toMatchObject({ ok: false, refusal: "tombstone-needs-hand" });
    expect(s.asked).toEqual([]);
  });

  test("a mixed set tombstones the deleted carrier and leaves the other pending, naming it", async () => {
    const s = await stand([GONE]);
    const answer = await answerShore(s.projector, { op: "tombstone", bag: BAG, all: true, count: 2, lei: "b" }, "seat", undefined, s.ports);
    expect(answer).toMatchObject({ ok: false, refusal: "tombstone-needs-hand", done: [GONE], needHand: [KEPT] });
    expect(s.asked).toEqual([GONE]);
    expect(s.projector.pendingRemovals().map((p) => p.uri)).toEqual([KEPT]);
  });

  test("no lei named, no bag named, or a stale count refuses before anything leaves", async () => {
    const s = await stand([GONE, KEPT]);
    expect(await answerShore(s.projector, { op: "tombstone", bag: BAG, all: true }, "seat", undefined, s.ports)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    expect(await answerShore(s.projector, { op: "tombstone", all: true, lei: "b" }, "seat", undefined, s.ports)).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    expect(await answerShore(s.projector, { op: "tombstone", bag: BAG, all: true, count: 5, lei: "b" }, "seat", undefined, s.ports)).toMatchObject({ ok: false, refusal: "count-mismatch" });
    expect(s.asked).toEqual([]);
  });

  test("a file outside every named checkout reads as no delete", async () => {
    const s = await stand([GONE, KEPT]);
    expect(deletedOnDevelop([fileOf(GONE)], [join(tmpdir(), "no-such-root-for-tombstones")]).size).toBe(0);
    expect(deletedOnDevelop([fileOf(GONE)], [root]).size).toBe(1);
    void s;
  });
});
