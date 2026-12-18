/**
 * keep-trees — the trees the keep carries off the machine, read off `.git` as files, and the restore that clones them back.
 *
 *   T1  every `faces/<pet>/` and `realms/<pet>/` holding a history reads as one tree: its branch, its commit, its `origin`
 *       (null where it names none) and the commit its tracking ref holds; a folder with no history reads as none;
 *   T2  a commit packed into `packed-refs` reads the same as a loose one;
 *   T3  the keep's cut moves when a backed tree commits, and stays when only an unbacked one does;
 *   T4  a tree stands pushed once its tracking ref holds its commit; every backed tree pushed, the keep owes nothing;
 *   T6  a realm's offerings fold rides the cut: a fold the origin has not heard moves the cut and leaves the tree unpushed, and the
 *       peer's last-heard fold (`refs/remotes/origin/offerings`) holding it stands the tree pushed again;
 *   T5  THE RESTORE: the backed trees cloned out of their bare remotes into a fresh house root read every leaf the pour reads
 *       (`wikiLeavesOf`), and a fresh house mints each of them at the pour (`mintsAtPour`).
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { keepCutOf, keepTreesOf, treesStandPushed } from "../src/keep-trees.js";
import { foldOfferings, heardOfferingsRef, offerBody } from "../src/offering.js";
import { wikiLeavesOf } from "../src/wiki-leaves.js";
import { mintsAtPour } from "../src/founding-pour.js";
import { commitFile, git, ownerTree } from "./support/keep-trees-rig.js";

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "keep-trees-")); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe("the keep's trees", () => {
  test("T1 RED: each owner root holding a history reads as one tree with its branch, commit and origin; CONTROL: a folder with no history reads as none", () => {
    const steward = ownerTree(root, "faces/steward", { origin: true });
    ownerTree(root, "faces/wanderer");
    const herm = ownerTree(root, "realms/herm", { origin: true });
    mkdirSync(join(root, "realms", "bare-folder", "wikis"), { recursive: true });
    const trees = keepTreesOf(root);
    expect(trees.map((t) => t.rel)).toEqual(["faces/steward", "faces/wanderer", "realms/herm"]);
    expect(trees[0]).toMatchObject({ dir: steward.dir, branch: "main", head: git(steward.dir, "rev-parse", "HEAD"), origin: steward.url, pushed: null });
    expect(trees[1]).toMatchObject({ origin: null, pushed: null });
    expect(trees[2]!.origin).toBe(herm.url);
  });

  test("T2 RED: a branch packed into packed-refs reads its commit as a loose one does", () => {
    const t = ownerTree(root, "realms/kahu");
    const head = git(t.dir, "rev-parse", "HEAD");
    git(t.dir, "pack-refs", "--all");
    expect(existsSync(join(t.dir, ".git", "refs", "heads", "main"))).toBe(false);
    expect(keepTreesOf(root)[0]!.head).toBe(head);
  });

  test("T3 RED: the cut moves when a backed tree commits; CONTROL: a commit in an unbacked tree leaves it", () => {
    const backed = ownerTree(root, "faces/steward", { origin: true });
    const unbacked = ownerTree(root, "realms/herm");
    const first = keepCutOf(keepTreesOf(root));
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    commitFile(unbacked.dir, "wikis/herm-notes/more.tid", "title: more\n\nmore\n");
    expect(keepCutOf(keepTreesOf(root))).toBe(first);
    commitFile(backed.dir, "wikis/steward-notes/more.tid", "title: more\n\nmore\n");
    expect(keepCutOf(keepTreesOf(root))).not.toBe(first);
  });

  test("T4 RED: a pushed tree's tracking ref holds its commit, and with every backed tree pushed the keep owes nothing; CONTROL: an unbacked tree owes no push", () => {
    const a = ownerTree(root, "faces/steward", { origin: true });
    ownerTree(root, "realms/herm");
    expect(treesStandPushed(keepTreesOf(root))).toBe(false);
    git(a.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
    const after = keepTreesOf(root);
    expect(after[0]!.pushed).toBe(after[0]!.head);
    expect(treesStandPushed(after)).toBe(true);
    commitFile(a.dir, "wikis/steward-notes/next.tid", "title: next\n\nnext\n");
    expect(treesStandPushed(keepTreesOf(root))).toBe(false);
  });

  test("T6 RED: a fold the origin has not heard moves the cut and owes a push; CONTROL: the heard fold stands pushed", () => {
    const herm = ownerTree(root, "realms/herm", { origin: true });
    git(herm.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
    git(herm.dir, "update-ref", "refs/remotes/origin/main", git(herm.dir, "rev-parse", "HEAD"));
    expect(treesStandPushed(keepTreesOf(root))).toBe(true);
    const before = keepCutOf(keepTreesOf(root));
    offerBody(herm.dir, new TextEncoder().encode("a body on offer"));
    const fold = foldOfferings(herm.dir).commit!;
    const trees = keepTreesOf(root);
    expect(trees[0]).toMatchObject({ offerings: fold, offeringsHeard: null });
    expect(keepCutOf(trees)).not.toBe(before);
    expect(treesStandPushed(trees)).toBe(false);
    git(herm.dir, "update-ref", heardOfferingsRef("origin"), fold);
    expect(treesStandPushed(keepTreesOf(root))).toBe(true);
  });

  test("T5 RED: the backed trees cloned into a fresh root read every leaf the pour reads, and a fresh house mints each", () => {
    const steward = ownerTree(root, "faces/steward", { origin: true, slug: "garden" });
    const herm = ownerTree(root, "realms/herm", { origin: true, slug: "hall" });
    commitFile(herm.dir, "wikis/tavern/tavern.tid", "title: tavern\n\nthe tavern\n");
    for (const t of [steward, herm]) git(t.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
    const before = wikiLeavesOf(root, "steward").map((l) => `${l.owner}/${l.pet}/${l.slug}`);
    expect(before).toEqual(["face/steward/garden", "realm/herm/hall", "realm/herm/tavern"]);

    const fresh = mkdtempSync(join(tmpdir(), "keep-restore-"));
    try {
      for (const [rel, url] of [["faces/steward", steward.url!], ["realms/herm", herm.url!]] as const) {
        mkdirSync(join(fresh, rel.split("/")[0]!), { recursive: true });
        git(join(fresh, rel.split("/")[0]!), "clone", "-q", url, rel.split("/")[1]!);
      }
      const leaves = wikiLeavesOf(fresh, "steward");
      expect(leaves.map((l) => `${l.owner}/${l.pet}/${l.slug}`)).toEqual(before);
      // A fresh house lists no wiki and binds none: the pour mints every leaf the clone holds.
      expect(leaves.every((l) => mintsAtPour({ owner: l.owner, pet: l.pet, slug: l.slug, listed: false, bound: [], label: null }))).toBe(true);
      // The clone keeps its origin, so the restored house's keep pushes where the first one did.
      expect(keepTreesOf(fresh).map((t) => t.origin)).toEqual([steward.url, herm.url]);
    } finally { rmSync(fresh, { recursive: true, force: true }); }
  });
});
