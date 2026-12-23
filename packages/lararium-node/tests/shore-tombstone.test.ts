/**
 * THE SHORE'S TOMBSTONE. A pending removal whose source file a commit on develop deleted leaves its bag with no hand: the
 * removal follows canon's own history. Any other pending entry waits on `lares shore remove`.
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

const BAG = "lar:///ha.ka.ba/bags/lararium";
const GONE = "lar:///engine.example.gone";
const KEPT = "lar:///engine.example.stays";
const git = (...args: string[]): string => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { PATH: process.env["PATH"] ?? "", HOME: root } }).trim();
const fileOf = (uri: string): string => join(root, `bags/${uri.slice("lar:///".length)}${MEME_EXT}`);

/** A checkout on `develop` holding both carriers' files; `deleteOnDevelop` names the carriers a commit there deletes. */
async function stand(deleteOnDevelop: readonly string[], opts: { feature?: boolean } = {}) {
  root = mkdtempSync(join(tmpdir(), "lar-tombstone-"));
  git("init", "-q", "-b", "develop");
  for (const uri of [GONE, KEPT]) { mkdirSync(join(fileOf(uri), ".."), { recursive: true }); writeFileSync(fileOf(uri), `title: ${uri}\n\nTHE RECORDS\n`); }
  git("add", "-A"); git("commit", "-q", "-m", "carriers");
  if (opts.feature) git("checkout", "-q", "-b", "feature");
  for (const uri of deleteOnDevelop) git("rm", "-q", "--", `bags/${uri.slice("lar:///".length)}${MEME_EXT}`);
  if (deleteOnDevelop.length > 0) git("commit", "-q", "-m", "the carriers burn");
  git("update-ref", "refs/remotes/origin/develop", "refs/heads/develop");
  const live = new Map([[GONE, BAG], [KEPT, BAG]]);
  const asked: string[] = [];
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: join(root, "bags") }],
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
  const ports = { deleted: (entries: ReadonlyArray<{ uri: string; path: string }>) => deletedOnDevelop(entries, [root]) };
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
    expect(deletedOnDevelop([{ uri: GONE, path: fileOf(GONE) }], [join(tmpdir(), "no-such-root-for-tombstones")]).size).toBe(0);
    expect(deletedOnDevelop([{ uri: GONE, path: fileOf(GONE) }], [root]).size).toBe(1);
    void s;
  });

  test("a rename keeps the carrier on develop: the old path stands absent, yet the title stands, so nothing tombstones", async () => {
    const s = await stand([]);
    // develop moves the carrier's file: same title, new path.
    writeFileSync(join(root, "bags", "renamed.mem"), `title: ${GONE}\n\nTHE RECORDS\n`);
    git("rm", "-q", "--", `bags/${GONE.slice("lar:///".length)}${MEME_EXT}`);
    git("add", "-A"); git("commit", "-q", "-m", "rename the file");
    const answer = await answerShore(s.projector, { op: "tombstone", bag: BAG, uris: [GONE], lei: "b" }, "seat", undefined, s.ports);
    expect(answer).toMatchObject({ ok: false, refusal: "tombstone-needs-hand" });
    expect(s.asked).toEqual([]);
  });

  test("a stale remote: origin/develop deleted the file, local develop holds it again, so nothing tombstones", async () => {
    const s = await stand([GONE]);
    git("update-ref", "refs/remotes/origin/develop", "HEAD");
    git("checkout", "-q", "HEAD~1", "--", `bags/${GONE.slice("lar:///".length)}${MEME_EXT}`);
    git("commit", "-q", "-m", "local develop restores it");
    rmSync(fileOf(GONE), { force: true });
    expect(deletedOnDevelop([{ uri: GONE, path: fileOf(GONE) }], [root]).size).toBe(0);
    // CONTROL: both refs agreeing on the delete licenses it.
    git("rm", "-q", "--", `bags/${GONE.slice("lar:///".length)}${MEME_EXT}`); git("commit", "-q", "-m", "gone again");
    git("update-ref", "refs/remotes/origin/develop", "HEAD");
    expect(deletedOnDevelop([{ uri: GONE, path: fileOf(GONE) }], [root]).size).toBe(1);
  });

  test("a shallow clone cannot show a deletion: it refuses", async () => {
    await stand([GONE]);
    const shallow = mkdtempSync(join(tmpdir(), "lar-tombstone-shallow-"));
    try {
      execFileSync("git", ["clone", "-q", "--depth", "1", `file://${root}`, join(shallow, "c")], { stdio: "ignore", env: { PATH: process.env["PATH"] ?? "", HOME: shallow } });
      const c = join(shallow, "c");
      expect(deletedOnDevelop([{ uri: GONE, path: join(c, `bags/${GONE.slice("lar:///".length)}${MEME_EXT}`) }], [c]).size).toBe(0);
    } finally { rmSync(shallow, { recursive: true, force: true }); }
  });

  test("a JSON-titled carrier on develop keeps the removal: the address stands in the tree under any shape", async () => {
    const s = await stand([GONE]);
    writeFileSync(join(root, "bags", "moved.json"), JSON.stringify({ title: GONE }));
    git("add", "-A"); git("commit", "-q", "-m", "the carrier lives on as JSON");
    git("update-ref", "refs/remotes/origin/develop", "HEAD");
    expect(await answerShore(s.projector, { op: "tombstone", bag: BAG, uris: [GONE], lei: "b" }, "seat", undefined, s.ports)).toMatchObject({ ok: false, refusal: "tombstone-needs-hand" });
    expect(s.asked).toEqual([]);
  });

  test("a checkout holding one develop ref alone refuses", async () => {
    await stand([GONE]);
    git("update-ref", "-d", "refs/remotes/origin/develop");
    expect(deletedOnDevelop([{ uri: GONE, path: fileOf(GONE) }], [root]).size).toBe(0);
    git("update-ref", "refs/remotes/origin/develop", "HEAD");
    expect(deletedOnDevelop([{ uri: GONE, path: fileOf(GONE) }], [root]).size).toBe(1);
  });
});
